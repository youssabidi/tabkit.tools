// Tool: svg-optimizer
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['svg-optimizer'] = Object.assign(window.TOOLS_REGISTRY['svg-optimizer'] || {}, {
  id: 'svg-optimizer',
  name: 'SVG Optimizer & React / CSS Exporter',
  category: 'Media & Design',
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
    // 1.500000 -> 1.5, 0.12345678 -> 0.123, 3.0 -> 3, -0.000 -> 0
    const trimNumbers = (v) => v.replace(/-?\d*\.\d+(?:e-?\d+)?/gi, (n) => {
      const x = parseFloat(n);
      if (!isFinite(x)) return n;
      const r = Math.round(x * 1000) / 1000;
      return String(Object.is(r, -0) ? 0 : r).replace(/^(-?)0\./, '$1.');
    });

    function optimizeDom(raw) {
      const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
      const svg = doc.documentElement;
      if (!svg || svg.nodeName !== 'svg' || doc.getElementsByTagName('parsererror').length) return null;
      const editorPrefixes = new Set();
      for (const a of [...svg.attributes]) {
        if (a.name.startsWith('xmlns:') && EDITOR_NS.test(a.value)) { editorPrefixes.add(a.name.slice(6)); svg.removeAttribute(a.name); }
      }
      const isEditor = (name) => name.includes(':') && (editorPrefixes.has(name.split(':')[0]) || /^(sodipodi|inkscape|sketch|figma|i|x|graph)$/.test(name.split(':')[0]));
      const walk = (el) => {
        for (const child of [...el.childNodes]) {
          if (child.nodeType === 8 || child.nodeType === 7) { child.remove(); continue; }
          if (child.nodeType !== 1) continue;
          if (child.localName === 'metadata' || isEditor(child.nodeName)) { child.remove(); continue; }
          for (const a of [...child.attributes]) {
            if (isEditor(a.name)) child.removeAttribute(a.name);
            else if (NUMERIC_ATTRS.test(a.name)) child.setAttribute(a.name, trimNumbers(a.value));
          }
          walk(child);
          // Drop empty groups and <defs>; a plain <g> with no attributes is just a wrapper.
          if ((child.localName === 'g' || child.localName === 'defs') && !child.children.length && !child.textContent.trim()) child.remove();
          else if (child.localName === 'g' && !child.attributes.length) { while (child.firstChild) el.insertBefore(child.firstChild, child); child.remove(); }
        }
      };
      for (const a of [...svg.attributes]) {
        if (isEditor(a.name)) svg.removeAttribute(a.name);
        else if (NUMERIC_ATTRS.test(a.name)) svg.setAttribute(a.name, trimNumbers(a.value));
      }
      walk(svg);
      // Remove xmlns:prefix declarations nothing uses any more.
      const text = new XMLSerializer().serializeToString(svg);
      for (const a of [...svg.attributes]) {
        if (!a.name.startsWith('xmlns:')) continue;
        const p = a.name.slice(6);
        if (!new RegExp(`[<\\s]${p}:`).test(text.replace(/xmlns:[\w-]+="[^"]*"/g, ''))) svg.removeAttribute(a.name);
      }
      return new XMLSerializer().serializeToString(svg);
    }

    function cleanSvg(raw) {
      if (!raw) return '';
      let s = raw.trim();
      try { s = optimizeDom(s) || s; } catch (e) { /* fall back to the text-only cleanup below */ }
      // Remove xml header and doctype
      s = s.replace(/<\?xml[\s\S]*?\?>/gi, '');
      s = s.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
      s = s.replace(/<!--[\s\S]*?-->/g, '');
      s = s.replace(/\s+/g, ' ');
      s = s.replace(/>\s+</g, '><');
      return s.trim();
    }

    function toDataUri(minSvg) {
      const encoded = encodeURIComponent(minSvg)
        .replace(/'/g, '%27')
        .replace(/"/g, '%22');
      return `background-image: url("data:image/svg+xml,${encoded}");`;
    }

    function toJsx(minSvg) {
      let jsx = minSvg
        .replace(/class=/g, 'className=')
 .replace(/stroke-width=/g, 'strokeWidth=')
        .replace(/stroke-linecap=/g, 'strokeLinecap=')
        .replace(/stroke-linejoin=/g, 'strokeLinejoin=')
        .replace(/fill-rule=/g, 'fillRule=')
        .replace(/clip-rule=/g, 'clipRule=')
        .replace(/<svg\s*/, '<svg aria-hidden="true" {...props} ');
      return `import React from 'react';\n\nexport function SvgIcon(props) {\n  return (\n    ${jsx}\n  );\n}`;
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
        input.value = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;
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
