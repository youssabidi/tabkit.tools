// Tool: password-strength (Client-Side Cryptographic Password Strength & Entropy Meter)

// Passwords and words attackers try first. A match is scored as one guess from a list,
// not as random characters ("password" is not 38 bits, "aaaaaaaaaaaaaaaa" is not 75).
const PW_COMMON_WORDS = ['password', 'passw0rd', 'qwerty', 'qwertz', 'azerty', 'asdf', 'zxcv', 'letmein', 'welcome', 'admin', 'login', 'master', 'monkey', 'dragon', 'football', 'baseball', 'soccer', 'hockey', 'iloveyou', 'love', 'princess', 'sunshine', 'shadow', 'superman', 'batman', 'trustno1', 'starwars', 'pokemon', 'secret', 'hello', 'freedom', 'whatever', 'computer', 'internet', 'charlie', 'michael', 'jordan', 'jennifer', 'summer', 'winter', 'spring', 'autumn', 'abc', 'test', 'user', 'guest', 'root', 'access', 'changeme', 'default', 'flower', 'cookie', 'cheese', 'pepper', 'ninja', 'mustang', 'harley', 'ranger', 'killer', 'hunter', 'tigger', 'buster', 'thomas', 'robert', 'daniel', 'matrix', 'google', 'apple', 'samsung', 'facebook', 'twitter', 'company', 'office'];
const PW_LEET = { '0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i' };

// Four in a row along the digits, the alphabet or a keyboard row, forwards or backwards.
const PW_RUNS = ['01234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function hasSimpleRun(pwd) {
  const forwards = pwd.toLowerCase();
  return [forwards, [...forwards].reverse().join('')].some(text =>
    PW_RUNS.some(run => [...run].some((_, i) => i + 4 <= run.length && text.includes(run.slice(i, i + 4)))));
}

function hasWeakPattern(pwd) {
  const norm = pwd.toLowerCase().replace(/[0134578@$!]/g, c => PW_LEET[c]);
  return /(.)\1\1/u.test(pwd) || hasSimpleRun(pwd)
    || PW_COMMON_WORDS.some(w => w.length >= 4 && norm.includes(w));
}

function estimateEntropy(pwd, pool) {
  if (!pool) return 0;
  const perChar = Math.log2(pool);
  let bits = 0;
  // Whole characters: an emoji is one, not two halves.
  const codes = Array.from(pwd, ch => ch.codePointAt(0));
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i], p = codes[i - 1], pp = codes[i - 2];
    // A repeated character or the next step of a run (abc, 123, 987) adds almost nothing.
    const repeat = i > 0 && c === p;
    const step = i > 0 && Math.abs(c - p) === 1 && (i < 2 || c - p === p - pp);
    bits += repeat || step ? 1 : perChar;
  }
  const norm = pwd.toLowerCase().replace(/[0134578@$!]/g, ch => PW_LEET[ch]);
  for (const w of PW_COMMON_WORDS) {
    if (w.length < 4 || !norm.includes(w)) continue;
    // The word costs ~log2(list size) + leet/case variants instead of a random string of its length.
    bits -= Math.max(0, w.length * perChar - 12);
    if (norm === w) { bits = Math.min(bits, 10); break; }
  }
  return Math.max(bits, Math.min(codes.length, 4));
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['password-strength'] = Object.assign(window.TOOLS_REGISTRY['password-strength'] || {}, {
  id: 'password-strength',
  name: 'Password Strength & Entropy Meter',
  category: 'Text and code',
  standaloneUrl: '/password-strength',
  description: 'Evaluate cryptographic password strength, entropy bits, and brute force crack duration.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-4 font-sans text-xs">
      <!-- Input Section -->
      <div class="space-y-2">
        <label class="text-workspace-muted text-xs font-mono flex items-center justify-between">
          <span>Enter or Paste Password to Audit:</span>
          <span class="text-emerald-400 flex items-center gap-1 text-xs">
            <svg aria-hidden="true" class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            Checked in your browser, not sent
          </span>
        </label>
        <div class="relative flex items-center">
          <input type="password" id="${toolId}_input" placeholder="Your password" class="w-full bg-workspace-bg border border-workspace-border rounded-xl px-3.5 py-3 font-mono text-sm text-workspace-text focus:outline-none focus:border-workspace-accent pr-36 sm:pr-28" autocomplete="off" spellcheck="false" aria-label="Type or paste password" />
          <div class="absolute right-2.5 flex items-center gap-1">
            <button id="${toolId}_toggleVis" class="p-1.5 rounded hover:bg-workspace-surface text-workspace-muted hover:text-workspace-text" title="Toggle Visibility">
              <svg aria-hidden="true" id="${toolId}_eyeIcon" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </button>
            <button id="${toolId}_genSample" class="text-xs font-mono px-2 py-1 rounded bg-workspace-surface border border-workspace-border text-workspace-accent hover:bg-workspace-border" title="Generate Sample Password">Sample</button>
          </div>
        </div>

        <!-- Dynamic Strength Bar -->
        <div class="space-y-1 pt-1">
          <div class="h-2 w-full bg-workspace-bg rounded-full overflow-hidden border border-workspace-border/50">
            <div id="${toolId}_bar" class="h-full w-0 transition duration-300 bg-rose-500"></div>
          </div>
          <div class="flex items-center justify-between font-mono text-xs">
            <span id="${toolId}_scoreLabel" class="font-semibold text-rose-400">Empty</span>
            <span id="${toolId}_entropyBits" class="text-workspace-muted">0 bits of entropy</span>
          </div>
        </div>
      </div>

      <!-- Metrics Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <!-- Metric 1: Character Pool -->
        <div class="bg-workspace-bg p-3 rounded-xl border border-workspace-border space-y-1">
          <span class="text-workspace-muted text-xs font-mono block">Character Variety:</span>
          <span id="${toolId}_poolText" class="text-xs font-semibold text-white font-mono">0 possible chars</span>
          <div class="flex gap-1 pt-1 text-xs font-mono" id="${toolId}_poolChips">
            <span id="${toolId}_chipLower" class="px-1.5 py-0.5 rounded bg-workspace-surface text-workspace-muted border border-workspace-border">a-z</span>
            <span id="${toolId}_chipUpper" class="px-1.5 py-0.5 rounded bg-workspace-surface text-workspace-muted border border-workspace-border">A-Z</span>
            <span id="${toolId}_chipNum" class="px-1.5 py-0.5 rounded bg-workspace-surface text-workspace-muted border border-workspace-border">0-9</span>
            <span id="${toolId}_chipSym" class="px-1.5 py-0.5 rounded bg-workspace-surface text-workspace-muted border border-workspace-border">#$&</span>
          </div>
        </div>

        <!-- Metric 2: Online Crack Time -->
        <div class="bg-workspace-bg p-3 rounded-xl border border-workspace-border space-y-1">
          <span class="text-workspace-muted text-xs font-mono block">Online Attack (Throttled):</span>
          <span id="${toolId}_onlineTime" class="text-xs font-semibold text-emerald-400 font-mono">Instant</span>
          <span class="text-xs text-workspace-muted block">at 1,000 attempts / sec</span>
        </div>

        <!-- Metric 3: Offline GPU Crack Time -->
        <div class="bg-workspace-bg p-3 rounded-xl border border-workspace-border space-y-1">
          <span class="text-workspace-muted text-xs font-mono block">Offline Hash Attack (Rig):</span>
          <span id="${toolId}_offlineTime" class="text-xs font-semibold text-rose-400 font-mono">Instant</span>
          <span class="text-xs text-workspace-muted block">at 100 Billion hashes / sec</span>
        </div>
      </div>

      <!-- Checklist & Analysis -->
      <div class="bg-workspace-bg/60 p-3.5 rounded-xl border border-workspace-border space-y-2">
        <div class="text-xs font-semibold text-white font-mono flex items-center justify-between">
          <span>Password checklist:</span>
          <span id="${toolId}_checklistStatus" class="text-xs text-workspace-muted">0 / 4 Met</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
          <div id="${toolId}_checkLen" class="flex items-center gap-1.5 text-workspace-muted">
            <span class="w-3.5 h-3.5 rounded-full border border-workspace-border flex items-center justify-center text-xs">&times;</span>
            <span>At least 12 characters</span>
          </div>
          <div id="${toolId}_checkVariety" class="flex items-center gap-1.5 text-workspace-muted">
            <span class="w-3.5 h-3.5 rounded-full border border-workspace-border flex items-center justify-center text-xs">&times;</span>
            <span>Mix of Letters &amp; Numbers</span>
          </div>
          <div id="${toolId}_checkSymbols" class="flex items-center gap-1.5 text-workspace-muted">
            <span class="w-3.5 h-3.5 rounded-full border border-workspace-border flex items-center justify-center text-xs">&times;</span>
            <span>Contains Symbols or Spaces</span>
          </div>
          <div id="${toolId}_checkPatterns" class="flex items-center gap-1.5 text-workspace-muted">
            <span class="w-3.5 h-3.5 rounded-full border border-workspace-border flex items-center justify-center text-xs">&times;</span>
            <span>No Simple Sequences (e.g. 1234, qwerty)</span>
          </div>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    const toggleVis = document.getElementById(`${toolId}_toggleVis`);
    const genSample = document.getElementById(`${toolId}_genSample`);
    const bar = document.getElementById(`${toolId}_bar`);
    const scoreLabel = document.getElementById(`${toolId}_scoreLabel`);
    const entropyBits = document.getElementById(`${toolId}_entropyBits`);
    const poolText = document.getElementById(`${toolId}_poolText`);
    const chipLower = document.getElementById(`${toolId}_chipLower`);
    const chipUpper = document.getElementById(`${toolId}_chipUpper`);
    const chipNum = document.getElementById(`${toolId}_chipNum`);
    const chipSym = document.getElementById(`${toolId}_chipSym`);
    const onlineTime = document.getElementById(`${toolId}_onlineTime`);
    const offlineTime = document.getElementById(`${toolId}_offlineTime`);
    const checklistStatus = document.getElementById(`${toolId}_checklistStatus`);
    const checkLen = document.getElementById(`${toolId}_checkLen`);
    const checkVariety = document.getElementById(`${toolId}_checkVariety`);
    const checkSymbols = document.getElementById(`${toolId}_checkSymbols`);
    const checkPatterns = document.getElementById(`${toolId}_checkPatterns`);

    let isVisible = false;
    toggleVis.addEventListener('click', () => {
      isVisible = !isVisible;
      input.type = isVisible ? 'text' : 'password';
    });

    genSample.addEventListener('click', () => {
      const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+~";
      let res = '';
      const arr = new Uint32Array(16);
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < 16; i++) {
        res += chars[arr[i] % chars.length];
      }
      input.value = res;
      auditPassword();
    });

    input.addEventListener('input', auditPassword);

    function auditPassword() {
      const pwd = input.value;
      if (!pwd) {
        bar.style.width = '0%';
        scoreLabel.textContent = 'Empty';
        scoreLabel.className = 'font-semibold text-rose-400';
        entropyBits.textContent = '0 bits of entropy';
        poolText.textContent = '0 possible chars';
        onlineTime.textContent = 'Instant';
        offlineTime.textContent = 'Instant';
        checklistStatus.textContent = '0 / 4 Met';
        resetChips();
        resetChecklist();
        return;
      }

      let pool = 0;
      const hasLower = /[a-z]/.test(pwd);
      const hasUpper = /[A-Z]/.test(pwd);
      const hasNum = /[0-9]/.test(pwd);
      const hasSym = /[^a-zA-Z0-9]/.test(pwd);

      if (hasLower) pool += 26;
      if (hasUpper) pool += 26;
      if (hasNum) pool += 10;
      if (hasSym) pool += 33;

      updateChip(chipLower, hasLower);
      updateChip(chipUpper, hasUpper);
      updateChip(chipNum, hasNum);
      updateChip(chipSym, hasSym);
      poolText.textContent = `${pool} character pool`;

      const rawEntropy = estimateEntropy(pwd, pool);
      const entropy = Math.round(rawEntropy);
      entropyBits.textContent = `${entropy} bits of entropy`;

      // Crack time calculations
      // Total combinations = pool ^ length
      // At 100 Billion (1e11) hashes/sec for offline
      // At 1,000 / sec for online
      const log10Combos = rawEntropy * Math.log10(2);

      offlineTime.textContent = formatCrackTime(log10Combos - 11);
      onlineTime.textContent = formatCrackTime(log10Combos - 3);

      // Score evaluation
      let scorePercent = Math.min(100, Math.round((entropy / 90) * 100));
      bar.style.width = `${scorePercent}%`;

      if (entropy < 40) {
        bar.className = 'h-full transition duration-300 bg-rose-500';
        scoreLabel.textContent = 'Very Weak';
        scoreLabel.className = 'font-semibold text-rose-500';
      } else if (entropy < 60) {
        bar.className = 'h-full transition duration-300 bg-amber-500';
        scoreLabel.textContent = 'Moderate';
        scoreLabel.className = 'font-semibold text-amber-500';
      } else if (entropy < 80) {
        bar.className = 'h-full transition duration-300 bg-indigo-400';
        scoreLabel.textContent = 'Strong';
        scoreLabel.className = 'font-semibold text-indigo-400';
      } else {
        bar.className = 'h-full transition duration-300 bg-workspace-accent';
        scoreLabel.textContent = 'Very strong (80+ bits)';
        scoreLabel.className = 'font-semibold text-emerald-400';
      }

      // Checklist
      const lenPass = [...pwd].length >= 12;
      const varPass = (hasLower || hasUpper) && hasNum;
      const symPass = hasSym;
      const seqPattern = hasWeakPattern(pwd);
      const patPass = !seqPattern;

      updateChecklistItem(checkLen, lenPass);
      updateChecklistItem(checkVariety, varPass);
      updateChecklistItem(checkSymbols, symPass);
      updateChecklistItem(checkPatterns, patPass);

      const passedCount = [lenPass, varPass, symPass, patPass].filter(Boolean).length;
      checklistStatus.textContent = `${passedCount} / 4 Met`;
    }

    function updateChip(el, active) {
      if (active) {
        el.className = 'px-1.5 py-0.5 rounded bg-workspace-accent/10 text-emerald-400 border border-workspace-accent/20 font-semibold';
      } else {
        el.className = 'px-1.5 py-0.5 rounded bg-workspace-surface text-workspace-muted border border-workspace-border';
      }
    }

    function resetChips() {
      [chipLower, chipUpper, chipNum, chipSym].forEach(c => updateChip(c, false));
    }

    function updateChecklistItem(el, pass) {
      const icon = el.querySelector('span:first-child');
      if (pass) {
        el.className = 'flex items-center gap-1.5 text-emerald-400';
        icon.className = 'w-3.5 h-3.5 rounded-full bg-workspace-accent/20 border border-workspace-accent/40 flex items-center justify-center text-xs text-emerald-400';
        icon.innerHTML = '&#10003;';
      } else {
        el.className = 'flex items-center gap-1.5 text-workspace-muted';
        icon.className = 'w-3.5 h-3.5 rounded-full border border-workspace-border flex items-center justify-center text-xs';
        icon.innerHTML = '&times;';
      }
    }

    function resetChecklist() {
      [checkLen, checkVariety, checkSymbols, checkPatterns].forEach(el => updateChecklistItem(el, false));
    }

    function formatCrackTime(log10Seconds) {
      if (log10Seconds <= 0) return 'Instant (< 1 sec)';
      const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
      if (log10Seconds < 1.78) return count(Math.round(Math.pow(10, log10Seconds)), 'second');
      if (log10Seconds < 3.55) return count(Math.round(Math.pow(10, log10Seconds) / 60), 'minute');
      if (log10Seconds < 4.93) return count(Math.round(Math.pow(10, log10Seconds) / 3600), 'hour');
      if (log10Seconds < 7.50) return count(Math.round(Math.pow(10, log10Seconds) / 86400), 'day');
      if (log10Seconds < 9.50) return count(Math.round(Math.pow(10, log10Seconds) / 31536000), 'year');
      const log10Years = log10Seconds - Math.log10(31536000);
      if (log10Years >= 12) return 'Trillions of years';
      // Two figures are enough: "210,000 years", "17 million years".
      const [size, word] = log10Years >= 9 ? [9, ' billion'] : log10Years >= 6 ? [6, ' million'] : [0, ''];
      return Number(Math.pow(10, log10Years - size).toPrecision(2)).toLocaleString('en-US') + word + ' years';
    }
  }
});
