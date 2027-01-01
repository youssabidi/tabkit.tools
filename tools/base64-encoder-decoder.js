// Tool: base64-encoder-decoder
// Base64
function convertBase64(toolId, action) {
  const input = document.getElementById(`${toolId}_input`);
  if (!input || !input.value.trim()) {
    showToast('Please enter text first.', 'error');
    return;
  }
  try {
    if (action === 'encode') {
      const bytes = new TextEncoder().encode(input.value);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      input.value = btoa(bin);
      showToast('Encoded to Base64');
    } else {
      const bin = atob(input.value);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      input.value = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
      showToast('Decoded from Base64');
    }
  } catch (e) {
    showToast('Invalid Base64 string', 'error');
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['base64-encoder-decoder'] = Object.assign(window.TOOLS_REGISTRY['base64-encoder-decoder'] || {}, {
    id: 'base64-encoder-decoder',
    name: 'Base64 Encoder / Decoder',
    category: 'Text and code',
    standaloneUrl: '/base64-encoder-decoder',
    description: 'Encode or decode text to Base64 format locally.',
    render: (toolId) => `
      <div class="flex flex-col h-full space-y-2.5 font-sans">
        <textarea id="${toolId}_input" aria-label="Text or Base64 to convert" class="w-full h-40 bg-workspace-bg border border-workspace-border rounded-lg p-2.5 text-base sm:text-xs font-mono text-workspace-text placeholder-workspace-muted focus:outline-none resize-none" placeholder="Paste text or Base64 string here..."></textarea>
        <div class="flex items-center gap-2">
          <button onclick="convertBase64('${toolId}', 'encode')" class="flex-1 py-1.5 bg-workspace-accent/10 border border-workspace-accent/30 hover:bg-workspace-accent/20 text-workspace-accent rounded-lg text-xs font-medium transition">Encode to Base64</button>
          <button onclick="convertBase64('${toolId}', 'decode')" class="flex-1 py-1.5 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg text-xs font-medium transition">Decode Base64</button>
        </div>
      </div>
    `,
    init: () => {}
  });
