// Tool: case-converter
// Case Converter
function transformCase(toolId, type) {
  const input = document.getElementById(`${toolId}_input`);
  if (!input || !input.value.trim()) {
    showToast('Please enter text first.', 'error');
    return;
  }

  const result = convertCase(input.value, type); // utils.js
  showToast(result.message);
  input.value = result.text;
  input.dispatchEvent(new Event('input'));
}

function copyTextTool(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  if (input && input.value) {
    navigator.clipboard.writeText(input.value);
    showToast('Text copied to clipboard!');
  } else {
    showToast('Nothing to copy.', 'error');
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['case-converter'] = Object.assign(window.TOOLS_REGISTRY['case-converter'] || {}, {
    id: 'case-converter',
    name: 'Case Converter & Word Counter',
    category: 'Text and code',
    standaloneUrl: '/case-converter',
    description: 'Deduplicate lines, toggle cases, and count words and characters without uploads.',
    render: (toolId) => `
      <div class="flex flex-col h-full space-y-2.5 font-sans">
        <div class="grid grid-cols-2 xs:grid-cols-3 gap-1.5 text-xs">
          <button onclick="transformCase('${toolId}', 'upper')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">UPPER</button>
          <button onclick="transformCase('${toolId}', 'lower')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">lower</button>
          <button onclick="transformCase('${toolId}', 'title')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">Title</button>
          <button onclick="transformCase('${toolId}', 'sentence')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">Sentence</button>
          <button onclick="transformCase('${toolId}', 'camel')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">camelCase</button>
          <button onclick="transformCase('${toolId}', 'pascal')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">PascalCase</button>
          <button onclick="transformCase('${toolId}', 'snake')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">snake_case</button>
          <button onclick="transformCase('${toolId}', 'kebab')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">kebab-case</button>
          <button onclick="transformCase('${toolId}', 'constant')" class="py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">CONSTANT</button>
          <button onclick="transformCase('${toolId}', 'dedupe')" class="xs:col-span-3 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight rounded text-workspace-text">Dedupe</button>
        </div>
        <textarea id="${toolId}_input" aria-label="Text to reformat" class="w-full h-36 bg-workspace-bg border border-workspace-border rounded-lg p-2.5 text-base sm:text-xs font-mono text-workspace-text placeholder-workspace-muted focus:outline-none resize-none" placeholder="Paste text to reformat..."></textarea>
        <div class="flex items-center justify-between text-xs font-mono text-workspace-muted">
          <div class="flex gap-2">
            <span id="${toolId}_statsWords">0 words</span>
            <span>•</span>
            <span id="${toolId}_statsChars">0 chars</span>
          </div>
          <button onclick="copyTextTool('${toolId}')" class="px-2.5 py-0.5 bg-workspace-bg border border-workspace-border hover:border-workspace-accent text-workspace-text rounded text-xs transition">Copy Text</button>
        </div>
      </div>
    `,
    init: (toolId) => {
      const input = document.getElementById(`${toolId}_input`);
      const words = document.getElementById(`${toolId}_statsWords`);
      const chars = document.getElementById(`${toolId}_statsChars`);
      if (input) {
        input.addEventListener('input', () => {
          const val = input.value;
          if (chars) chars.textContent = `${[...val].length} chars`;
          const wordCount = val.trim() ? val.trim().split(/\s+/).length : 0;
          if (words) words.textContent = `${wordCount} words`;
        });
      }
    }
  });
