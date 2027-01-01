// Tool: regex-tester (Interactive Live Regular Expression Sandbox)
// The pattern runs in a throwaway Web Worker with a 1 s limit: a pattern like (a+)+$ can backtrack
// for minutes, and on the main thread that froze the whole tab on every keystroke.
const REGEX_WORKER_SRC = `onmessage = (e) => {
  const { p, f, t } = e.data;
  try {
    const re = new RegExp(p, f.includes('g') ? f : f + 'g');
    const out = [];
    let m;
    while ((m = re.exec(t)) !== null) {
      out.push([m.index, m[0].length]);
      if (m[0].length === 0) re.lastIndex += /[uv]/.test(f) && t.codePointAt(re.lastIndex) > 0xFFFF ? 2 : 1;
      if (out.length >= 10000) break;
    }
    postMessage({ ok: true, out });
  } catch (err) {
    postMessage({ ok: false });
  }
};`;
const _regexRuns = {};

function testRegexTool(toolId) {
  const patternInput = document.getElementById(`${toolId}_pattern`);
  const flagsInput = document.getElementById(`${toolId}_flags`);
  const textInput = document.getElementById(`${toolId}_text`);
  const highlight = document.getElementById(`${toolId}_highlight`);
  const matchCount = document.getElementById(`${toolId}_matchCount`);

  if (!patternInput || !textInput || !highlight || !matchCount) return;

  const rawPattern = patternInput.value;
  const flags = flagsInput ? flagsInput.value : 'g';
  const text = textInput.value;

  // Stop the previous run for this tool before starting a new one.
  const prev = _regexRuns[toolId];
  if (prev) { clearTimeout(prev.timer); prev.worker.terminate(); delete _regexRuns[toolId]; }

  // The highlight layer lies under the text box and must stay scrolled to the same place.
  const follow = () => {
    // A final line break takes no height in the layer unless something follows it.
    if (text.endsWith('\n')) highlight.appendChild(document.createTextNode('\u200B'));
    highlight.scrollLeft = textInput.scrollLeft;
    highlight.scrollTop = textInput.scrollTop;
  };

  if (!rawPattern || !text) {
    highlight.textContent = text;
    follow();
    matchCount.textContent = '0 matches';
    matchCount.className = 'text-workspace-muted';
    return;
  }

  const showMatches = (ranges) => {
    const frag = document.createDocumentFragment();
    let lastIndex = 0;
    ranges.forEach(([index, length]) => {
      if (index > lastIndex) frag.appendChild(document.createTextNode(text.substring(lastIndex, index)));
      const mark = document.createElement('mark');
      mark.className = 'tk-mark';
      mark.textContent = text.substr(index, length);
      frag.appendChild(mark);
      lastIndex = index + length;
    });
    if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.substring(lastIndex)));
    highlight.replaceChildren();
    highlight.appendChild(frag);
    follow();
    const n = ranges.length;
    matchCount.textContent = `${n >= 10000 ? '10,000+' : n} match${n === 1 ? '' : 'es'}`;
    matchCount.className = n > 0 ? 'text-workspace-accent font-semibold' : 'text-workspace-muted';
  };

  const fail = (message) => {
    matchCount.textContent = message;
    matchCount.className = 'text-workspace-danger font-semibold';
    highlight.textContent = text;
    follow();
  };

  let worker;
  try {
    const url = URL.createObjectURL(new Blob([REGEX_WORKER_SRC], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
  } catch (e) {
    return fail('Regex engine unavailable');
  }

  const run = { worker, timer: null };
  _regexRuns[toolId] = run;
  run.timer = setTimeout(() => {
    worker.terminate();
    if (_regexRuns[toolId] === run) delete _regexRuns[toolId];
    fail('Pattern too slow (stopped after 1 s)');
  }, 1000);
  worker.onmessage = (e) => {
    clearTimeout(run.timer);
    worker.terminate();
    if (_regexRuns[toolId] !== run) return;
    delete _regexRuns[toolId];
    if (e.data.ok) showMatches(e.data.out); else fail('Invalid regex');
  };
  worker.postMessage({ p: rawPattern, f: flags, t: text });
}

function loadRegexPreset(toolId, pattern) {
  const patternInput = document.getElementById(`${toolId}_pattern`);
  if (patternInput) {
    patternInput.value = pattern;
    testRegexTool(toolId);
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['regex-tester'] = Object.assign(window.TOOLS_REGISTRY['regex-tester'] || {}, {
  id: 'regex-tester',
  name: 'Regular Expression (Regex) Live Tester',
  category: 'Text and code',
  standaloneUrl: '/regex-tester',
  description: 'Test regular expressions against sample text with live match highlighting and ready-made patterns.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <div class="flex items-center gap-1.5 bg-workspace-bg border border-workspace-border rounded-lg px-2.5 py-1">
        <span class="tk-code text-workspace-muted font-mono text-xs">/</span>
        <input id="${toolId}_pattern" type="text" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}" class="flex-1 min-w-0 bg-transparent font-mono text-xs text-workspace-text focus:outline-none placeholder-workspace-muted" aria-label="Regular expression pattern" />
        <span class="tk-code text-workspace-muted font-mono text-xs">/</span>
        <input id="${toolId}_flags" type="text" value="g" autocorrect="off" autocapitalize="none" spellcheck="false" title="Flags (g, i, m, s)" class="w-14 shrink-0 text-center bg-workspace-surface border border-workspace-border rounded text-xs font-mono text-workspace-accent focus:outline-none" aria-label="Regex flags (g, i, m, s)" />
      </div>

      <div class="relative flex-1 min-h-[140px]">
        <div id="${toolId}_highlight" class="tk-code absolute inset-0 p-2.5 border border-transparent font-mono text-base sm:text-xs leading-relaxed overflow-y-auto whitespace-pre-wrap break-words pointer-events-none text-workspace-text"></div>
        <textarea id="${toolId}_text" aria-label="Sample text for regex matching" autocorrect="off" autocapitalize="none" spellcheck="false" class="absolute inset-0 w-full h-full bg-transparent border border-workspace-border rounded-lg p-2.5 font-mono text-base sm:text-xs text-transparent caret-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed select-text" placeholder="Paste sample text here to test against regex pattern..."></textarea>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-workspace-border text-xs font-mono">
        <div class="flex items-center gap-1 text-workspace-muted">
          <span>Presets:</span>
          <button onclick="loadRegexPreset('${toolId}', '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\\\.[a-zA-Z]{2,}')" class="hover:text-workspace-accent underline">Email</button>
          <span>•</span>
          <button onclick="loadRegexPreset('${toolId}', 'https?:\\\\/\\\\/[\\\\w\\\\.-]+(\\\\.[\\\\w\\\\.-]+)+[\\\\w\\\\-\\\\._~:/?#[\\\\]@!\\\\$&\\'()*+,;=.]+')" class="hover:text-workspace-accent underline">URL</button>
          <span>•</span>
          <button onclick="loadRegexPreset('${toolId}', '\\\\b(?:\\\\d{1,3}\\\\.){3}\\\\d{1,3}\\\\b')" class="hover:text-workspace-accent underline">IP</button>
        </div>
        <span id="${toolId}_matchCount" class="text-workspace-muted">0 matches</span>
      </div>
    </div>
  `,
  init: (toolId) => {
    const patternInput = document.getElementById(`${toolId}_pattern`);
    const flagsInput = document.getElementById(`${toolId}_flags`);
    const textInput = document.getElementById(`${toolId}_text`);
    const highlight = document.getElementById(`${toolId}_highlight`);

    if (textInput && highlight) {
      textInput.addEventListener('scroll', () => {
        highlight.scrollTop = textInput.scrollTop;
      });
      textInput.addEventListener('input', () => testRegexTool(toolId));
    }
    if (patternInput) patternInput.addEventListener('input', () => testRegexTool(toolId));
    if (flagsInput) flagsInput.addEventListener('input', () => testRegexTool(toolId));

    if (textInput && !textInput.value) {
      patternInput.value = '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}';
      textInput.value = 'Contact contact@tabkit.tools or dev.team@company.org for assistance.';
      testRegexTool(toolId);
    }
  }
});
