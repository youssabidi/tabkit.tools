// Tool: url-link-cleaner
// URL Cleaner
// Click IDs and campaign tags from the big ad, email and social platforms. Only names that are
// tracking-only everywhere; generic names like "ref" or "source" are left alone so links keep working.
const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'ttclid', 'twclid', 'yclid',
  'li_fat_id', 'epik', 'igshid', 'igsh', 'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'hsctatracking',
  'mkt_tok', 'oly_anon_id', 'oly_enc_id', 'vero_id', 'wickedid', 'rb_clickid', 's_cid',
  'srsltid', 'ga_source', 'ga_medium', 'ga_campaign', '_ga', '_gl', '_bta_tid', '_bta_c',
  'trk', 'trkcampaign', 'sc_campaign', 'sc_channel', 'sc_content', 'sc_medium', 'sc_outcome',
  'sc_geo', 'sc_country', 'cmpid', 'icid', 'ncid', 'spm', 'scm', 'xtor', 'zanpid'
]);
function isTrackingParam(key) {
  const k = key.toLowerCase();
  return k.startsWith('utm_') || k.startsWith('pk_') || k.startsWith('mtm_') || TRACKING_PARAMS.has(k);
}

function cleanUrls(toolId) {
  const input = document.getElementById(`${toolId}_input`);
  const output = document.getElementById(`${toolId}_output`);
  const count = document.getElementById(`${toolId}_count`);

  if (!input || !input.value.trim()) {
    showToast('Please paste links or text first.', 'error');
    return;
  }

  const urlRegex = /(https?:\/\/[^\s"',]+)/g;
  let match;
  const cleanSet = new Set();
  let totalFound = 0;

  while ((match = urlRegex.exec(input.value)) !== null) {
    totalFound++;
    try {
      const u = new URL(match[0]);
      const paramsToDelete = [];
      for (const key of u.searchParams.keys()) {
        if (isTrackingParam(key)) {
          paramsToDelete.push(key);
        }
      }
      paramsToDelete.forEach(k => u.searchParams.delete(k));
      cleanSet.add(u.toString());
    } catch (e) {}
  }

  const outArray = Array.from(cleanSet);
  if (output) output.value = outArray.join('\n');
  if (count) count.textContent = `${outArray.length} link${outArray.length === 1 ? '' : 's'}`;

  if (totalFound > 0) {
    showToast(`Sanitized ${outArray.length} link(s)!`);
  } else {
    showToast('No valid HTTP/HTTPS URLs found.', 'error');
  }
}

function openAllCleanUrls(toolId) {
  const output = document.getElementById(`${toolId}_output`);
  if (!output || !output.value.trim()) {
    showToast('No clean links to open.', 'error');
    return;
  }
  const links = output.value.split('\n').filter(l => l.trim().startsWith('http'));
  if (links.length > 8 && !confirm(`Open ${links.length} tabs simultaneously?`)) {
    return;
  }
  links.forEach(link => window.open(link, '_blank', 'noopener,noreferrer'));
}

function copyCleanUrls(toolId) {
  const output = document.getElementById(`${toolId}_output`);
  if (output && output.value.trim()) {
    navigator.clipboard.writeText(output.value);
    showToast('Copied clean links to clipboard!');
  } else {
    showToast('Nothing to copy.', 'error');
  }
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['url-link-cleaner'] = Object.assign(window.TOOLS_REGISTRY['url-link-cleaner'] || {}, {
    id: 'url-link-cleaner',
    name: 'URL Tracking Link Cleaner',
    category: 'Privacy & Security',
    standaloneUrl: '/url-link-cleaner',
    description: 'Extract URLs, strip tracking tags (UTM, fbclid, gclid), and copy clean links.',
    render: (toolId) => `
      <div class="flex flex-col h-full space-y-2.5 font-sans">
        <textarea id="${toolId}_input" class="w-full h-24 bg-workspace-bg border border-workspace-border rounded-lg p-2.5 text-base sm:text-xs font-mono text-workspace-text placeholder-workspace-muted focus:outline-none resize-none" placeholder="Paste messy text with URLs or links with ?utm_ params..."></textarea>
        <div class="flex items-center gap-2">
          <button onclick="cleanUrls('${toolId}')" class="flex-1 py-1.5 bg-workspace-accent/10 border border-workspace-accent/30 hover:bg-workspace-accent/20 text-workspace-accent rounded-lg text-xs font-medium transition-all">Sanitize URLs</button>
          <button onclick="openAllCleanUrls('${toolId}')" class="px-3 py-1.5 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg text-xs font-mono transition-all">Open All</button>
          <button onclick="copyCleanUrls('${toolId}')" class="px-3 py-1.5 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg text-xs font-mono transition-all">Copy</button>
        </div>
        <div class="flex-1">
          <div class="text-xs font-mono text-workspace-muted mb-1 flex justify-between">
            <span>Sanitized Output:</span>
            <span id="${toolId}_count">0 links</span>
          </div>
          <textarea id="${toolId}_output" readonly class="w-full h-24 bg-workspace-bg/50 border border-workspace-border rounded-lg p-2.5 text-base sm:text-xs font-mono text-workspace-text/80 focus:outline-none resize-none" placeholder="Clean links appear here..."></textarea>
        </div>
      </div>
    `,
    init: () => {}
  });
