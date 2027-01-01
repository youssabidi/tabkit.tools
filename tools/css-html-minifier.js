// Tool: css-html-minifier (Client-Side CSS & HTML Minifier and Beautifier)

function detectCodeType(code) {
  const trimmed = code.trim();
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || /<\s*[a-z][a-z0-9]*\b[^<>]*>/i.test(trimmed)) {
    return 'html';
  }
  return 'css';
}

// CSS is read token by token (comments, strings, unquoted url(), escapes), so a quote inside a comment
// or a "/*" inside a string is never mistaken for the real thing.
const CSS_TOKENS = /\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"\\\n]|\\[\s\S])*"?|'(?:[^'\\\n]|\\[\s\S])*'?|url\(\s*(?![\s"'])(?:[^)\\]|\\[\s\S])*\)|\\[\s\S]/gi;

// Replaces strings and url() with placeholders and hands each comment to onComment.
function maskCss(css, onComment) {
  const saved = [];
  const masked = css.replace(CSS_TOKENS, m => m.startsWith('/*') ? onComment(m) : '\u0000' + (saved.push(m) - 1) + '\u0000');
  return { masked, restore: (out) => out.replace(/\u0000(\d+)\u0000/g, (_, i) => saved[i]) };
}

function minifyCss(css) {
  const { masked, restore } = maskCss(css, () => '');
  return restore(masked
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    // Remove space around braces and separators. The space before a colon stays (".a :hover" is not
    // ".a:hover"), and so do the spaces around a plus sign, which calc() needs.
    .replace(/\s*([{};,>~])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    // Remove trailing semicolons before closing brace
    .replace(/;}/g, '}')
    // Remove empty rules
    .replace(/[^{};]+\{\}/g, '')
    .trim());
}

function beautifyCss(css) {
  const comments = [];
  const { masked, restore } = maskCss(css, m => '\n\u0002' + (comments.push(m) - 1) + '\u0002\n');
  let clean = masked
    .replace(/\s+/g, ' ')
    .replace(/\s*\{\s*/g, ' {\n  ')
    .replace(/\s*;\s*/g, ';\n  ')
    .replace(/\s*\}\s*/g, '\n}\n\n')
    .replace(/\n\s*\n/g, '\n');

  // Fix lines ending with extra spaces or indented closing braces
  return restore(clean
    .split('\n')
    .map(l => l.trimRight())
    .join('\n')
    .replace(/\n\s*;\n/g, ';\n')
    .replace(/\n\s*\}/g, '\n}')
    .trim())
    .replace(/\u0002(\d+)\u0002/g, (_, i) => comments[i]);
}

// A tag, with "<" and ">" allowed inside quoted attribute values. A bare "<" ends the attempt, so a
// run of unclosed tags is not scanned again from each one.
const HTML_TAG = /<\/?[a-z](?:=\s*(?:"[^"]*"|'[^']*'|(?![\s"']))|[^<>=])*>/iy;
const HTML_RAW_NAMES = /^(pre|textarea|script|style)$/;
const HTML_VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const HTML_BLOCK = new Set(('address article aside base blockquote body caption col colgroup dd details dialog div dl dt fieldset figcaption figure footer form ' +
  'h1 h2 h3 h4 h5 h6 head header hr html li link main menu meta nav ol optgroup option p pre section summary table tbody td tfoot th thead title tr ul').split(' '));

// Splits HTML into text, comment, decl and tag tokens. <pre>, <textarea>, <script>, <style> and elements
// styled with white-space: pre come out as one "raw" token, which is never changed.
function tokenizeHtml(html) {
  const tokens = [];
  let textStart = 0;
  let i = html.indexOf('<');
  const push = (type, end, name) => {
    if (i > textStart) tokens.push({ type: 'text', text: html.slice(textStart, i) });
    tokens.push({ type, text: html.slice(i, end), name: name || '' });
    textStart = end;
  };
  // Once a closer is missing it is missing for the rest of the text, so it is searched for only once.
  const missing = {};
  const find = (closer, from) => {
    if (missing[closer]) return -1;
    const at = html.indexOf(closer, from);
    if (at === -1) missing[closer] = true;
    return at;
  };
  const stickyEnd = (re, from) => { re.lastIndex = from; return re.test(html) ? re.lastIndex : -1; };
  while (i !== -1) {
    let end = -1;
    if (html.startsWith('<!--', i)) {
      const close = find('-->', i + 4);
      if (close !== -1) push('comment', end = close + 3);
    } else if (html[i + 1] === '!' || html[i + 1] === '?') {
      const close = find('>', i);
      if (close !== -1) push('decl', end = close + 1);
    } else if ((end = stickyEnd(HTML_TAG, i)) !== -1) {
      const tag = html.slice(i, end);
      const closing = tag[1] === '/';
      const name = tag.match(/^<\/?([^\s\/>]+)/)[1].toLowerCase();
      const opens = !closing && !tag.endsWith('/>') && !HTML_VOID.has(name);
      let raw = -1;
      if (opens && HTML_RAW_NAMES.test(name)) {
        const re = new RegExp('</' + name + '\\s*>', 'ig');
        re.lastIndex = end;
        raw = re.test(html) ? re.lastIndex : html.length;
      } else if (opens && /\sstyle\s*=\s*("[^"]*|'[^']*)white-space\s*:\s*(pre|break-spaces)/i.test(tag)) {
        const re = new RegExp('<(/?)' + name + '(?![\\w-])', 'ig');
        re.lastIndex = end;
        let depth = 1, m;
        while (depth && (m = re.exec(html))) depth += m[1] ? -1 : 1;
        const gt = depth ? -1 : find('>', re.lastIndex);
        raw = gt === -1 ? html.length : gt + 1;
      }
      if (raw !== -1) push('raw', end = raw, name);
      else push(closing ? 'close' : opens ? 'open' : 'void', end, name);
    }
    i = html.indexOf('<', end === -1 ? i + 1 : end);
  }
  if (textStart < html.length) tokens.push({ type: 'text', text: html.slice(textStart) });
  return tokens;
}

// HTML whitespace only: a non-breaking space is content and stays.
const collapseHtmlSpace = (s) => s.replace(/[ \t\r\n\f]+/g, ' ');
const collapseTag = (tag) => tag.replace(/(=\s*(?:"[^"]*"|'[^']*'))|[ \t\r\n\f]+/g, (m, value) => value || ' ');

function stripHtmlComments(html) {
  return tokenizeHtml(html).filter(t => t.type !== 'comment').map(t => t.text).join('');
}

function minifyHtml(html) {
  let out = '';
  let text = '';
  const flush = () => { out += collapseHtmlSpace(text); text = ''; };
  tokenizeHtml(html).forEach(t => {
    if (t.type === 'text') { text += t.text; return; }
    // Remove standard comments (keep conditional comments)
    if (t.type === 'comment' && !/^<!--\s*(\[if|<!\[endif)/.test(t.text)) return;
    flush();
    out += t.type === 'raw' || t.type === 'comment' ? t.text : collapseTag(t.text);
  });
  flush();
  return out.replace(/^[ \t\r\n\f]+|[ \t\r\n\f]+$/g, '');
}

// New lines are added around block tags only. Text and inline tags stay together as written, because
// a line break between them would show on the page as a space.
function beautifyHtml(html) {
  const lines = [];
  let level = 0;
  let inline = '';
  let space = false;
  const add = (s) => lines.push('  '.repeat(level) + s);
  const flush = () => { if (inline) add(inline); inline = ''; space = false; };
  const join = (s) => { inline += (inline && space ? ' ' : '') + s; space = false; };

  tokenizeHtml(html).forEach(t => {
    if (t.type === 'text') {
      const s = collapseHtmlSpace(t.text);
      const core = s.replace(/^ | $/g, '');
      if (s.startsWith(' ')) space = true;
      if (core) { join(core); space = s.endsWith(' '); }
    } else if (t.type === 'decl') {
      flush();
      lines.push(t.text);
    } else if (HTML_BLOCK.has(t.name)) {
      flush();
      if (t.type === 'close') level = Math.max(0, level - 1);
      add(t.text);
      if (t.type === 'open') level++;
    } else {
      join(t.text);
    }
  });
  flush();
  return lines.join('\n');
}

function processMinifier(toolId, action) {
  const inputEl = document.getElementById(`${toolId}_input`);
  const typeSelect = document.getElementById(`${toolId}_mode`);
  const statsEl = document.getElementById(`${toolId}_stats`);
  if (!inputEl) return;

  const raw = inputEl.value;
  if (!raw.trim()) {
    if (typeof showToast !== 'undefined') showToast('Please enter some HTML or CSS code first', 'error');
    return;
  }

  let selectedMode = typeSelect ? typeSelect.value : 'auto';
  // The dropdown stays on Auto-Detect, so the next paste is detected again.
  let detected = '';
  if (selectedMode === 'auto') {
    selectedMode = detectCodeType(raw);
    detected = `<span class="text-workspace-muted">Detected: ${selectedMode.toUpperCase()}</span>`;
  }

  let result = '';
  const originalBytes = new Blob([raw]).size;

  if (action === 'minify') {
    result = selectedMode === 'html' ? minifyHtml(raw) : minifyCss(raw);
    inputEl.value = result;
    const minifiedBytes = new Blob([result]).size;
    const diff = originalBytes - minifiedBytes;
    const pct = originalBytes > 0 ? ((diff / originalBytes) * 100).toFixed(1) : 0;
    
    if (statsEl) {
      statsEl.innerHTML = `${detected}
        <span class="text-workspace-accent font-semibold">${originalBytes.toLocaleString()} B → ${minifiedBytes.toLocaleString()} B</span>
        <span class="text-emerald-400">(-${pct}% / -${diff.toLocaleString()} B)</span>
      `;
    }
    if (typeof showToast !== 'undefined') showToast(`${selectedMode.toUpperCase()} Minified! Saved ${pct}%`);
  } else if (action === 'beautify') {
    result = selectedMode === 'html' ? beautifyHtml(raw) : beautifyCss(raw);
    inputEl.value = result;
    if (statsEl) {
      statsEl.innerHTML = `${detected}<span class="text-workspace-muted font-normal">${new Blob([result]).size.toLocaleString()} Bytes formatted</span>`;
    }
    if (typeof showToast !== 'undefined') showToast(`${selectedMode.toUpperCase()} Beautified!`);
  } else if (action === 'comments') {
    result = selectedMode === 'html' ? stripHtmlComments(raw) : raw.replace(CSS_TOKENS, m => m.startsWith('/*') ? '' : m);
    inputEl.value = result;
    if (statsEl) statsEl.innerHTML = detected;
    if (typeof showToast !== 'undefined') showToast('Comments stripped!');
  }
}

function chainMinifierTo(toolId, targetTool) {
  const inputEl = document.getElementById(`${toolId}_input`);
  if (!inputEl || !inputEl.value.trim()) {
    if (typeof showToast !== 'undefined') showToast('No code to transfer', 'error');
    return;
  }
  if (typeof sendToTool === 'function') {
    sendToTool(targetTool, inputEl.value);
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['css-html-minifier'] = Object.assign(window.TOOLS_REGISTRY['css-html-minifier'] || {}, {
  id: 'css-html-minifier',
  name: 'CSS & HTML Minifier & Beautifier',
  category: 'Text and code',
  standaloneUrl: '/css-html-minifier',
  description: 'Minify, compress, or beautify CSS styles and HTML markup client-side with real-time compression metrics.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-workspace-border text-xs font-mono">
        <div class="flex items-center gap-2">
          <label for="${toolId}_mode" class="text-workspace-muted">Language:</label>
          <select id="${toolId}_mode" class="bg-workspace-bg border border-workspace-border rounded px-2 py-0.5 text-workspace-text focus:outline-none focus:border-workspace-accent">
            <option value="auto">Auto-Detect</option>
            <option value="css">CSS</option>
            <option value="html">HTML</option>
          </select>
        </div>
        <div id="${toolId}_stats" class="text-xs text-workspace-muted font-mono flex items-center gap-1">
          <span>Ready to compress</span>
        </div>
      </div>

      <textarea id="${toolId}_input" aria-label="CSS or HTML code" class="flex-1 w-full min-h-[180px] bg-workspace-bg border border-workspace-border rounded-lg p-2.5 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed select-text" placeholder="/* Paste CSS or HTML markup here */&#10;.header { display: flex; align-items: center; padding: 16px 24px; color: #ffffff; }"></textarea>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-workspace-border text-xs font-mono">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button onclick="processMinifier('${toolId}', 'minify')" class="px-3 py-1 bg-workspace-accent text-black font-semibold rounded-lg hover:bg-workspace-accentHover transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Minify</button>
          <button onclick="processMinifier('${toolId}', 'beautify')" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg transition">Beautify</button>
          <button onclick="processMinifier('${toolId}', 'comments')" class="px-2 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-muted hover:text-workspace-text rounded-lg transition">Strip Comments</button>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="chainMinifierTo('${toolId}', 'text-diff-checker')" title="Send code to Text Diff" class="px-2 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-accent hover:text-workspace-accent text-workspace-muted rounded-lg transition flex items-center gap-1">
            <span>Diff &rarr;</span>
          </button>
          <button onclick="copyTextTool('${toolId}')" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg transition">Copy</button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    const mode = document.getElementById(`${toolId}_mode`);
    if (input && mode) {
      input.addEventListener('input', () => {
        if (mode.value === 'auto' && input.value.trim().length > 5) {
          const detected = detectCodeType(input.value);
          // Don't change dropdown value so user preference is preserved, but we know it's detected
        }
      });
    }
  }
});
