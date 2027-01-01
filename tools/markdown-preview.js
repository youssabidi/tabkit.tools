// Tool: markdown-preview (Offline Markdown Live Editor & HTML Renderer)
// Block parser: fenced code, headings, blockquotes, GFM tables, task lists, ordered/unordered lists,
// horizontal rules and paragraphs. Inline: code, links (safe protocols only), bold, italic, strikethrough.
function parseMarkdownToHtml(md) {
  if (!md) return '';
  const stash = [];
  const keep = (html) => `\u0000${stash.push(html) - 1}\u0000`;
  const restore = (s) => s.replace(/\u0000(\d+)\u0000/g, (m, i) => stash[i]);
  const codeText = {};
  // Inside a link address or title a code span stays plain text, never the HTML it stands for.
  const asText = (s) => s.replace(/\u0000(\d+)\u0000/g, (m, i) => '`' + (codeText[i] || '') + '`');

  const inline = (text) => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, (m, c) => { codeText[stash.length] = c; return keep(`<code class="px-1.5 py-0.5 rounded bg-workspace-bg border border-workspace-border text-emerald-400 font-mono text-xs">${c}</code>`); });
    // Links: the URL may contain balanced parentheses, e.g. https://en.wikipedia.org/wiki/Foo_(bar)
    // A title in quotes may follow the URL.
    s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+(?:&quot;(.*?)&quot;|&#0?39;(.*?)&#0?39;))?\s*\)/g, (m, label, href, t1, t2) => {
      if (/^(https?:\/\/|mailto:|#|\/)/i.test(href)) {
        const title = t1 || t2 ? ` title="${asText(t1 || t2)}"` : '';
        return keep(`<a href="${asText(href)}"${title} target="_blank" rel="noopener noreferrer" class="text-workspace-accent underline hover:text-workspace-accentHover">`) + label + keep('</a>');
      }
      return label;
    });
    s = s.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (m, a, b) => `<strong class="font-semibold text-workspace-text">${a || b}</strong>`);
    s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em class="italic">$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del class="line-through text-workspace-muted">$1</del>');
    return s;
  };

  const lines = md.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  // "\|" is a pipe inside a cell, not the edge of one.
  const cells = (row) => row.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  const isTableSep = (row) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(row || '');
  const listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  let para = [];
  const flushPara = () => { if (para.length) { out.push(`<p class="my-2 leading-relaxed">${para.map(inline).join('<br>')}</p>`); para = []; } };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Anything may follow the opening fence: "c#", "js title=app.js".
    const fence = line.match(/^\s*(`{3,}(?=[^`]*$)|~{3,})/);
    if (fence) {
      flushPara();
      const code = [];
      const close = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      while (++i < lines.length && !close.test(lines[i])) code.push(lines[i]);
      out.push(keep(`<pre class="bg-workspace-bg p-3 rounded-lg border border-workspace-border overflow-x-auto text-xs font-mono text-emerald-400 my-2"><code>${escapeHtml(code.join('\n'))}</code></pre>`));
      continue;
    }
    if (!line.trim()) { flushPara(); continue; }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      flushPara();
      const lvl = h[1].length;
      const cls = lvl === 1 ? 'text-lg font-semibold text-workspace-text mt-4 mb-2 border-b border-workspace-border pb-1'
        : lvl === 2 ? 'text-base font-semibold text-workspace-text mt-4 mb-1.5 border-b border-workspace-border pb-1'
        : 'text-sm font-semibold text-workspace-text mt-3 mb-1';
      out.push(`<h${lvl} class="${cls}">${inline(h[2])}</h${lvl}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(); out.push('<hr class="my-3 border-workspace-border">'); continue; }
    if (/^\s*>/.test(line)) {
      flushPara();
      const q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
      i--;
      out.push(`<blockquote class="border-l-2 border-workspace-accent pl-3 my-2 text-workspace-muted italic">${keep(parseMarkdownToHtml(q.join('\n')))}</blockquote>`);
      continue;
    }
    if (line.includes('|') && isTableSep(lines[i + 1])) {
      flushPara();
      const head = cells(line);
      const aligns = cells(lines[i + 1]).map(c => c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left');
      const th = head.map((c, k) => `<th class="px-2 py-1 border border-workspace-border font-semibold" style="text-align:${aligns[k] || 'left'}">${inline(c)}</th>`).join('');
      const body = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        const r = cells(lines[i++]);
        body.push('<tr>' + head.map((_, k) => `<td class="px-2 py-1 border border-workspace-border" style="text-align:${aligns[k] || 'left'}">${inline(r[k] || '')}</td>`).join('') + '</tr>');
      }
      i--;
      out.push(`<table class="my-2 border-collapse text-xs"><thead><tr>${th}</tr></thead><tbody>${body.join('')}</tbody></table>`);
      continue;
    }
    if (listRe.test(line)) {
      flushPara();
      const ordered = /^\s*\d/.test(line);
      const first = ordered ? parseInt(line.trim(), 10) : 1;
      const items = [];
      while (i < lines.length && listRe.test(lines[i]) && /^\s*\d/.test(lines[i]) === ordered) {
        let text = lines[i++].match(listRe)[3];
        // Indented lines under an item are part of that item.
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !listRe.test(lines[i]) && !/^\s*(```|~~~|>|#)/.test(lines[i])) text += ' ' + lines[i++].trim();
        const task = text.match(/^\[([ xX])\]\s+(.*)$/);
        items.push(task
          ? `<li class="list-none -ml-4"><input type="checkbox" disabled ${task[1] !== ' ' ? 'checked' : ''} class="mr-1.5 align-middle" aria-label="Toggle option">${inline(task[2])}</li>`
          : `<li>${inline(text)}</li>`);
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}${first !== 1 ? ` start="${first}"` : ''} class="ml-5 my-2 ${ordered ? 'list-decimal' : 'list-disc'} text-workspace-text space-y-0.5">${items.join('')}</${tag}>`);
      continue;
    }
    para.push(line.trim());
  }
  flushPara();
  return restore(out.join('\n'));
}

function updateMarkdownView(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  const preview = document.getElementById(`${toolId}_preview`);
  if (!input || !preview) return;
  preview.innerHTML = parseMarkdownToHtml(input.value) || '<span class="text-workspace-muted italic text-xs">Formatted preview will appear here...</span>';
}

// The HTML to hand on: without the classes that only style this preview. Empty when nothing is typed.
function markdownExportHtml(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  if (!input || !input.value.trim()) return '';
  return parseMarkdownToHtml(input.value).replace(/ class="[^"]*"/g, '');
}

function copyMarkdownHtml(toolId) {
  const html = markdownExportHtml(toolId);
  if (!html) {
    if (typeof showToast !== 'undefined') showToast('Nothing to copy', 'error');
    return;
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(html);
    if (typeof showToast !== 'undefined') showToast('Rendered HTML copied!');
  }
}

function chainMarkdownHtmlTo(toolId, targetTool) {
  const html = markdownExportHtml(toolId);
  if (!html) {
    if (typeof showToast !== 'undefined') showToast('No HTML to send', 'error');
    return;
  }
  if (typeof sendToTool === 'function') {
    sendToTool(targetTool, html);
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['markdown-preview'] = Object.assign(window.TOOLS_REGISTRY['markdown-preview'] || {}, {
  id: 'markdown-preview',
  name: 'Markdown Live Editor & HTML Preview',
  category: 'Text and code',
  standaloneUrl: '/markdown-preview',
  description: 'Write, preview, and convert GitHub Flavored Markdown into clean HTML with live dual-view rendering.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-h-[180px]">
        <textarea id="${toolId}_input" aria-label="Markdown text" class="w-full h-full min-h-[160px] bg-workspace-bg border border-workspace-border rounded-lg p-2.5 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" placeholder="# Project Title&#10;&#10;Write **bold text**, \`inline code\`, or lists:&#10;- Feature 1&#10;- Feature 2&#10;&#10;> Blockquote note"></textarea>
        <div id="${toolId}_preview" class="w-full h-full min-h-[160px] bg-workspace-surface/50 border border-workspace-border rounded-lg p-2.5 overflow-y-auto leading-relaxed select-text">
          <span class="text-workspace-muted italic text-xs">Formatted preview will appear here...</span>
        </div>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span class="text-workspace-muted text-xs">Live HTML Generator</span>
        <div class="flex items-center gap-1.5">
          <button onclick="chainMarkdownHtmlTo('${toolId}', 'css-html-minifier')" title="Send rendered HTML to Minifier" class="px-2 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-accent hover:text-workspace-accent text-workspace-muted rounded-lg transition">&rarr; Minify</button>
          <button onclick="copyMarkdownHtml('${toolId}')" class="px-2.5 py-1 bg-workspace-accent/15 border border-workspace-accent/40 text-workspace-accent hover:bg-workspace-accent hover:text-black rounded-lg transition font-semibold">Copy HTML</button>
          <button onclick="copyTextTool('${toolId}')" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg transition">Copy MD</button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    if (input) {
      input.addEventListener('input', () => updateMarkdownView(toolId));
      if (!input.value) {
        input.value = `## Welcome to TabKit Markdown\n\nA **fast**, private editor.\n\n- Write GitHub flavored lists\n- Add \`code snippets\`\n- Export clean HTML\n\n> Zero cloud uploads.`;
        updateMarkdownView(toolId);
      }
    }
  }
});
