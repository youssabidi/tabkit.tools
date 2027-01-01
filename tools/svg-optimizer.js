// Tool: svg-optimizer
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['svg-optimizer'] = Object.assign(window.TOOLS_REGISTRY['svg-optimizer'] || {}, {
  id: 'svg-optimizer',
  name: 'SVG Optimizer & React / CSS Exporter',
  category: 'Images',
  description: 'Clean and minify SVG markup, convert to CSS Data URIs, and export to React JSX components.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div class="flex gap-2 items-center">
        <textarea id="${toolId}_input" rows="3" class="flex-1 bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-text focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" aria-label="SVG code to optimize" placeholder="Paste SVG code here, starting with &lt;svg"></textarea>
        <!-- Live preview box -->
        <div id="${toolId}_preview" class="w-16 h-16 rounded-xl border border-workspace-border bg-white flex items-center justify-center p-1 overflow-hidden shrink-0 shadow-inner">
          <span class="text-xs font-mono text-slate-600">Preview</span>
        </div>
      </div>

      <div class="flex items-center justify-between border-b border-workspace-border pb-1">
        <div class="flex gap-1" id="${toolId}_tabs">
          <button data-type="svg" class="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent">Minified</button>
          <button data-type="datauri" class="px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">CSS URI</button>
          <button data-type="jsx" class="px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">React JSX</button>
        </div>
        <button id="${toolId}_btnSample" class="text-xs font-mono text-workspace-accent hover:underline">Sample</button>
      </div>

      <div class="flex-1 relative min-h-[90px]">
        <textarea id="${toolId}_output" aria-label="Optimized SVG" readonly class="w-full h-full bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-accent focus:outline-none resize-none leading-relaxed"></textarea>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_stats" class="text-workspace-muted">0 bytes</span>
        <button id="${toolId}_btnCopy" class="px-3 py-1 bg-workspace-surface hover:bg-workspace-borderLight border border-workspace-border text-workspace-text rounded-lg transition-colors">Copy Result</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    const output = document.getElementById(`${toolId}_output`);
    const preview = document.getElementById(`${toolId}_preview`);
    const btnSample = document.getElementById(`${toolId}_btnSample`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);
    const tabsContainer = document.getElementById(`${toolId}_tabs`);
    const stats = document.getElementById(`${toolId}_stats`);

    let activeType = 'svg';

    // Editor namespaces that never affect rendering (Inkscape, Sodipodi, Illustrator, Sketch, Figma...).
    const EDITOR_NS = /inkscape|sodipodi|adobe|illustrator|sketch|figma|serif|vectornator|bohemiancoding|\/ns\/(?:extend|ai|graphs|vars|imrep|sfw|pgf)/i;
    const NUMERIC_ATTRS = /^(d|points|viewBox|transform|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|offset|stroke-width|font-size|opacity|fill-opacity|stroke-opacity)$/;
    // audit-f:numbers-start
    // lossy: 0.12345 -> .123. Lossless: only trailing zeros go (1.500 -> 1.5), so nothing can move.
    const formatNumber = (n, lossy) => {
      let s = n;
      if (lossy) {
        const x = parseFloat(n);
        if (!isFinite(x)) return n;
        const r = Math.round(x * 1000) / 1000;
        s = String(Object.is(r, -0) ? 0 : r);
      } else if (/[eE]/.test(n)) return n;
      else if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
      s = s.replace(/^([-+]?)0\./, '$1.');
      return s === '' || s === '-' || s === '+' ? '0' : s;
    };
    const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
    // Numbers in a list such as points or transform. "5-.0001" must not turn into "50".
    const trimNumbers = (v, lossy) => v.replace(NUMBER, (n, at, all) => {
      const out = formatNumber(n, lossy);
      return at > 0 && /[\d.]/.test(all[at - 1]) && /^[\d.]/.test(out) ? ' ' + out : out;
    });
    // Path data, read token by token: the two arc flags are single characters ("a1 1 0 01.7.3").
    // Anything unexpected returns the path untouched.
    const trimPath = (d, lossy) => {
      let i = 0, out = '', cmd = '', count = 0, afterNumber = false;
      const read = (re) => { re.lastIndex = i; const m = re.exec(d); if (m) i = re.lastIndex; return m && m[0]; };
      while (true) {
        read(/[\s,]*/y);
        if (i >= d.length) return out;
        const letter = read(/[MmZzLlHhVvCcSsQqTtAa]/y);
        if (letter) { cmd = letter; out += letter; count = 0; afterNumber = false; continue; }
        if (!cmd || cmd === 'z' || cmd === 'Z') return d;
        const isFlag = (cmd === 'a' || cmd === 'A') && (count % 7 === 3 || count % 7 === 4);
        const token = read(isFlag ? /[01]/y : new RegExp(NUMBER.source, 'y'));
        if (token === null) return d;
        const value = isFlag ? token : formatNumber(token, lossy);
        out += (afterNumber && value[0] !== '-' ? ' ' : '') + value;
        afterNumber = true;
        count++;
      }
    };
    // Rounding to three decimals is invisible only when one unit is not blown up on screen.
    const canRound = (raw) => !/transform|scale|objectBoundingBox/i.test(raw) &&
      [...raw.matchAll(/viewBox\s*=\s*["']([^"']*)["']/g)].every((m) => {
        const p = m[1].trim().split(/[\s,]+/).map(Number);
        return p[2] >= 16 && p[3] >= 16;
      });
    // audit-f:numbers-end

    function optimizeDom(raw) {
      const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
      const svg = doc.documentElement;
      if (!svg || svg.nodeName !== 'svg' || doc.getElementsByTagName('parsererror').length) return null;
      const lossy = canRound(raw);
      // Style sheets and scripts can depend on the group structure, so it is left as it is then.
      const keepGroups = svg.getElementsByTagName('style').length > 0 || svg.getElementsByTagName('script').length > 0;
      const editorPrefixes = new Set();
      for (const a of [...svg.attributes]) {
        if (a.name.startsWith('xmlns:') && EDITOR_NS.test(a.value)) { editorPrefixes.add(a.name.slice(6)); svg.removeAttribute(a.name); }
      }
      const isEditor = (name) => name.includes(':') && (editorPrefixes.has(name.split(':')[0]) || /^(sodipodi|inkscape|sketch|figma|i|x|graph)$/.test(name.split(':')[0]));
      const trimAttributes = (el) => {
        for (const a of [...el.attributes]) {
          if (isEditor(a.name)) el.removeAttribute(a.name);
          else if (!NUMERIC_ATTRS.test(a.name)) continue;
          else if (a.name === 'd') el.setAttribute(a.name, trimPath(a.value, lossy));
          else el.setAttribute(a.name, trimNumbers(a.value, lossy && a.name !== 'transform'));
        }
      };
      // Spaces and line breaks are kept inside text, styles and scripts: there they can be seen or read.
      const walk = (el, keepSpace) => {
        for (const child of [...el.childNodes]) {
          if (child.nodeType === 8 || child.nodeType === 7) { child.remove(); continue; }
          if (child.nodeType === 3 && !keepSpace && !child.nodeValue.trim()) { child.remove(); continue; }
          if (child.nodeType !== 1) continue;
          if (child.localName === 'metadata' || isEditor(child.nodeName)) { child.remove(); continue; }
          trimAttributes(child);
          walk(child, keepSpace || /^(text|style|script|foreignObject|title|desc)$/.test(child.localName));
          if (keepGroups || el.localName === 'switch') continue;
          // Drop empty <defs> and bare empty groups (a filter can paint an empty group);
          // a plain <g> with no attributes is just a wrapper.
          if (child.localName === 'defs' && !child.children.length && !child.textContent.trim()) child.remove();
          else if (child.localName === 'g' && !child.attributes.length) { while (child.firstChild) el.insertBefore(child.firstChild, child); child.remove(); }
        }
      };
      trimAttributes(svg);
      walk(svg, false);
      // Remove xmlns:prefix declarations nothing uses any more.
      const text = new XMLSerializer().serializeToString(svg);
      for (const a of [...svg.attributes]) {
        if (!a.name.startsWith('xmlns:')) continue;
        const p = a.name.slice(6);
        if (!new RegExp(`[<\\s]${p}:`).test(text.replace(/xmlns:[\w-]+="[^"]*"/g, ''))) svg.removeAttribute(a.name);
      }
      return new XMLSerializer().serializeToString(svg);
    }

    // Returns null when the input is not valid SVG.
    function cleanSvg(raw) {
      if (!raw) return '';
      try { return optimizeDom(raw.trim()); } catch (e) { return null; }
    }

    function toDataUri(minSvg) {
      const encoded = encodeURIComponent(minSvg)
        .replace(/'/g, '%27')
        .replace(/"/g, '%22');
      return `background-image: url("data:image/svg+xml,${encoded}");`;
    }

    // React needs camelCase names, a style object and no raw braces in text.
    function toJsx(minSvg) {
      const camel = (s) => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
      const attrName = (n) => {
        if (n === 'class') return 'className';
        if (n === 'for') return 'htmlFor';
        if (/^(data|aria)-/.test(n)) return n;
        if (/^(xlink|xml|xmlns):/.test(n)) return camel(n.replace(/:(.)/, (m, c) => c.toUpperCase()));
        return n.includes(':') ? null : camel(n);
      };
      const styleObject = (css) => {
        const entries = css.replace(/\/\*[\s\S]*?\*\//g, '').split(/;(?![^(]*\))/).map((rule) => {
          const at = rule.indexOf(':');
          if (at < 0) return null;
          const prop = rule.slice(0, at).trim();
          const value = rule.slice(at + 1).replace(/!important/i, '').trim();
          const key = prop.startsWith('--') ? prop : camel(prop.toLowerCase().replace(/^-ms-/, 'ms-'));
          return `${JSON.stringify(key)}: ${JSON.stringify(value)}`;
        }).filter(Boolean);
        return `{{${entries.join(', ')}}}`;
      };
      const write = (el, isRoot) => {
        if (el.prefix && el.prefix !== 'svg') return '';
        let attrs = isRoot ? ' aria-hidden="true" {...props}' : '';
        for (const a of [...el.attributes]) {
          const name = attrName(a.name);
          if (!name || (isRoot && a.name === 'aria-hidden')) continue;
          const value = name === 'style' ? styleObject(a.value) : /["&\\\n\r]/.test(a.value) ? `{${JSON.stringify(a.value)}}` : `"${a.value}"`;
          attrs += ` ${name}=${value}`;
        }
        const children = [...el.childNodes].map((c) => {
          if (c.nodeType === 1) return write(c);
          if (c.nodeType !== 3 && c.nodeType !== 4) return '';
          const t = c.nodeValue;
          return /[{}<>&\n\r]|^\s|\s$/.test(t) || /^(style|script)$/.test(el.localName) ? `{${JSON.stringify(t)}}` : t;
        }).join('');
        return children ? `<${el.localName}${attrs}>${children}</${el.localName}>` : `<${el.localName}${attrs} />`;
      };
      const root = new DOMParser().parseFromString(minSvg, 'image/svg+xml').documentElement;
      return `import React from 'react';\n\nexport function SvgIcon(props) {\n  return (\n    ${write(root, true)}\n  );\n}`;
    }

    function process() {
      const raw = input.value.trim();
      if (!raw) {
        output.value = '';
        preview.innerHTML = '<span class="text-xs font-mono text-slate-600">Preview</span>';
        stats.textContent = '0 bytes';
        return;
      }

      const minified = cleanSvg(raw);

      if (minified === null) {
        output.value = '';
        preview.innerHTML = '<span class="text-xs font-mono text-slate-600">Preview</span>';
        stats.textContent = 'Not valid SVG';
        return;
      }

      // Update visual preview safely (using <img> tag to sandbox script execution)
      if (minified.includes('<svg')) {
        preview.replaceChildren();
        const img = document.createElement('img');
        img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(minified);
        img.className = 'w-full h-full object-contain';
        img.alt = 'SVG Preview';
        preview.appendChild(img);
      }

      if (activeType === 'svg') {
        output.value = minified;
      } else if (activeType === 'datauri') {
        output.value = toDataUri(minified);
      } else if (activeType === 'jsx') {
        output.value = toJsx(minified);
      }

      const origBytes = new Blob([raw]).size;
      const newBytes = new Blob([minified]).size;
      const saved = Math.max(0, Math.round(((origBytes - newBytes) / origBytes) * 100));
      stats.textContent = `${newBytes} B (Saved ${saved}%)`;
    }

    if (btnSample) {
      btnSample.onclick = () => {
        input.value = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0B6E75" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;
        process();
      };
    }

    if (input) input.addEventListener('input', process);

    if (tabsContainer) {
      tabsContainer.querySelectorAll('button').forEach(btn => {
        btn.onclick = () => {
          tabsContainer.querySelectorAll('button').forEach(b => {
            b.className = "px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text";
          });
          btn.className = "px-2 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent";
          activeType = btn.dataset.type;
          process();
        };
      });
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        if (output && output.value) {
          navigator.clipboard.writeText(output.value);
          if (typeof showToast !== 'undefined') showToast('Copied result!');
        }
      };
    }

    process();
  }
});
