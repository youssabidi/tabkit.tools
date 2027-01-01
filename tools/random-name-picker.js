// Tool: random-name-picker
// Random Picker
function rollNumber(toolId) {
  const out = document.getElementById(`${toolId}_numRes`);
  const a = document.getElementById(`${toolId}_min`).value.trim();
  const b = document.getElementById(`${toolId}_max`).value.trim();
  let min = Number(a), max = Number(b);
  if (!a || !b || !Number.isSafeInteger(min) || !Number.isSafeInteger(max)) { out.textContent = 'Whole numbers only'; return; }
  // Entered the wrong way round (min 9, max 3): roll between them anyway.
  if (min > max) [min, max] = [max, min];
  if (max - min >= 0x100000000) { out.textContent = 'Range too large'; return; }
  const res = Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / (0xffffffff + 1)) * (max - min + 1)) + min;
  out.textContent = res;
}

function pickRandom(toolId) {
  const listEl = document.getElementById(`${toolId}_list`);
  const resEl = document.getElementById(`${toolId}_listRes`);
  if (!listEl || !resEl) return;

  const items = listEl.value.split('\n').filter(x => x.trim().length > 0);
  if (!items.length) {
    resEl.textContent = 'List is empty';
    return;
  }
  resEl.textContent = items[Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / (0xffffffff + 1)) * items.length)];
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['random-name-picker'] = Object.assign(window.TOOLS_REGISTRY['random-name-picker'] || {}, {
    id: 'random-name-picker',
    name: 'Random Name Picker & Number Generator',
    category: 'Work and money',
    standaloneUrl: '/random-name-picker',
    description: 'Pick a random name from a list or generate a random number.',
    render: (toolId) => `
      <div class="flex flex-col h-full space-y-3 font-sans text-xs">
        <div class="p-2.5 bg-workspace-bg border border-workspace-border rounded-lg flex items-center gap-2" style="flex-wrap:wrap">
          <input id="${toolId}_min" type="number" inputmode="numeric" pattern="[0-9]*" value="1" class="w-16 bg-workspace-surface border border-workspace-border rounded p-1.5 text-workspace-text focus:outline-none" placeholder="Min" aria-label="Min">
          <span class="text-workspace-muted">to</span>
          <input id="${toolId}_max" type="number" inputmode="numeric" pattern="[0-9]*" value="100" class="w-20 bg-workspace-surface border border-workspace-border rounded p-1.5 text-workspace-text focus:outline-none" placeholder="Max" aria-label="Max">
          <button onclick="rollNumber('${toolId}')" class="flex-1 bg-workspace-surface border border-workspace-border py-1.5 rounded hover:text-workspace-accent transition-colors">Roll</button>
          <div id="${toolId}_numRes" class="text-center font-mono text-base font-semibold text-workspace-accent" style="min-width:3rem;overflow-wrap:anywhere">--</div>
        </div>
        
        <div class="flex-1 flex flex-col space-y-2">
          <textarea id="${toolId}_list" aria-label="Names, one per line" class="w-full h-24 bg-workspace-bg border border-workspace-border rounded-lg p-2.5 text-workspace-text focus:outline-none resize-none" placeholder="Paste a list of names or items (one per line)..."></textarea>
          <button onclick="pickRandom('${toolId}')" class="w-full py-2 bg-workspace-accent/10 border border-workspace-accent/30 hover:bg-workspace-accent/20 text-workspace-accent font-medium rounded-lg transition">Pick Random Item</button>
          <div id="${toolId}_listRes" class="text-center font-semibold text-workspace-accent py-1 text-sm" style="overflow-wrap:anywhere">--</div>
        </div>
      </div>
    `,
    init: () => {}
  });
