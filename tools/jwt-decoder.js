// Tool: jwt-decoder (Client-Side JWT Token Inspector & Expiry Checker)
function b64UrlDecode(str) {
  let output = str.replace(/-/g, '+').replace(/_/g, '/');
  switch (output.length % 4) {
    case 0: break;
    case 2: output += '=='; break;
    case 3: output += '='; break;
    default: throw new Error('Illegal base64url string');
  }
  const bin = atob(output);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function decodeJwtTool(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  const headerOut = document.getElementById(`${toolId}_header`);
  const payloadOut = document.getElementById(`${toolId}_payload`);
  const statusBadge = document.getElementById(`${toolId}_status`);

  if (!input || !headerOut || !payloadOut || !statusBadge) return;
  // A token copied from a request header or a wrapped log line still decodes.
  const token = input.value.replace(/^\s*Bearer\s+/i, '').replace(/\s+/g, '');
  headerOut.textContent = payloadOut.textContent = ''; // never the previous token's content
  if (!token) {
    statusBadge.textContent = 'Paste a token to inspect';
    statusBadge.className = 'text-workspace-muted text-xs';
    return;
  }

  const parts = token.split('.');
  if (parts.length < 2) {
    statusBadge.textContent = 'Invalid JWT format (needs header.payload.signature)';
    statusBadge.className = 'text-xs font-mono text-workspace-danger';
    return;
  }

  const badge = (text, kind) => {
    statusBadge.textContent = text;
    statusBadge.className = `text-xs font-mono ${kind}`;
  };
  try {
    const [headerText, payloadText] = [parts[0], parts[1]].map(b64UrlDecode);
    const headerObj = JSON.parse(headerText);
    const payloadObj = JSON.parse(payloadText);
    if (!headerObj || !payloadObj || typeof headerObj !== 'object' || typeof payloadObj !== 'object') throw new Error('not an object');

    // Shown from the original text, so a 19-digit ID keeps every digit.
    headerOut.textContent = formatJsonKeepingBigNumbers(headerText, false);
    payloadOut.textContent = formatJsonKeepingBigNumbers(payloadText, false);

    // Check the time claims
    const { exp, nbf } = payloadObj;
    const now = Date.now();
    const when = (seconds) => {
      const date = new Date(seconds * 1000);
      return isNaN(date.getTime()) ? '' : `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
    };
    if (exp !== undefined && !Number.isFinite(Number(exp))) {
      badge('The exp claim is not a number', 'text-workspace-danger font-semibold');
    } else if (exp !== undefined && exp * 1000 <= now) {
      badge(`Expired${when(exp) ? ` on ${when(exp)}` : ''}`, 'text-workspace-danger font-semibold');
    } else if (nbf * 1000 > now) {
      badge(`Not valid yet${when(nbf) ? ` (starts ${when(nbf)})` : ''}`, 'text-workspace-danger font-semibold');
    } else if (exp === undefined) {
      badge('Valid payload (No exp claim)', 'text-workspace-accent');
    } else if (!when(exp)) {
      badge('Valid (expiry is later than any calendar date)', 'text-workspace-accent font-semibold');
    } else {
      const diffMins = Math.round((exp * 1000 - now) / 60000);
      badge(`Valid (Expires in ${diffMins} min${diffMins === 1 ? '' : 's'})`, 'text-workspace-accent font-semibold');
    }
  } catch (err) {
    badge('Not a readable JWT: the header or payload is not Base64URL-encoded JSON', 'text-workspace-danger');
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['jwt-decoder'] = Object.assign(window.TOOLS_REGISTRY['jwt-decoder'] || {}, {
  id: 'jwt-decoder',
  name: 'JSON Web Token (JWT) Decoder',
  category: 'Text and code',
  standaloneUrl: '/jwt-decoder',
  description: 'Decode and inspect JWT header and payload claims with expiration validation.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <textarea id="${toolId}_input" aria-label="JWT to decode" class="w-full h-16 bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" placeholder="Paste your jwt token (eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...)"></textarea>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-h-[140px]">
        <div class="flex flex-col">
          <span class="text-xs font-mono text-workspace-muted mb-0.5">Header (Algorithm)</span>
          <pre id="${toolId}_header" class="flex-1 overflow-auto bg-workspace-surface/50 border border-workspace-border rounded-lg p-2 text-xs font-mono text-sky-400 select-text leading-tight"></pre>
        </div>
        <div class="flex flex-col">
          <span class="text-xs font-mono text-workspace-muted mb-0.5">Payload (Claims)</span>
          <pre id="${toolId}_payload" class="flex-1 overflow-auto bg-workspace-surface/50 border border-workspace-border rounded-lg p-2 text-xs font-mono text-emerald-400 select-text leading-tight"></pre>
        </div>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted text-xs">Paste a token to inspect</span>
        <button onclick="copyOutputTool('${toolId}')" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg text-xs font-mono transition">Copy</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    if (input) {
      input.addEventListener('input', () => decodeJwtTool(toolId));
      if (!input.value) {
        input.value = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsZXggRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE5OTk5OTk5OTl9.4z6';
        decodeJwtTool(toolId);
      }
    }
  }
});
