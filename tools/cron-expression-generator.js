// Tool: cron-expression-generator
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['cron-expression-generator'] = Object.assign(window.TOOLS_REGISTRY['cron-expression-generator'] || {}, {
  id: 'cron-expression-generator',
  name: 'Cron Expression Generator & Explainer',
  category: 'Text and code',
  description: 'Interactive visual crontab generator and human-readable cron expression explainer with upcoming run schedule preview.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-3 font-sans text-xs">
      <!-- Quick Presets -->
      <div class="flex items-center gap-2">
        <select id="${toolId}_preset" aria-label="Common schedules" class="flex-1 bg-workspace-bg border border-workspace-border rounded-xl p-2 text-xs font-mono text-workspace-text focus:border-workspace-accent focus:outline-none">
          <option value="">Quick Presets...</option>
          <option value="* * * * *">Every minute (* * * * *)</option>
          <option value="*/5 * * * *">Every 5 minutes (*/5 * * * *)</option>
          <option value="0 * * * *">Every hour at minute 0 (0 * * * *)</option>
          <option value="0 0 * * *">Daily at midnight (0 0 * * *)</option>
          <option value="0 9 * * 1-5">Monday through Friday at 9:00 AM (0 9 * * 1-5)</option>
          <option value="0 0 * * 0">Every Sunday at midnight (0 0 * * 0)</option>
          <option value="0 0 1 * *">First day of every month at midnight (0 0 1 * *)</option>
        </select>
        <button id="${toolId}_btnCopy" type="button" class="btn-tactile px-3 py-2 rounded-xl bg-workspace-accent hover:bg-workspace-accentHover text-black font-semibold font-mono text-xs shrink-0 flex items-center gap-1 shadow-xs">
          <span>Copy</span>
        </button>
      </div>

      <!-- 5-Field Cron Inputs -->
      <div class="grid grid-cols-5 gap-1.5 bg-workspace-bg/60 p-2.5 rounded-2xl border border-workspace-border text-center">
        <div>
          <label for="${toolId}_min" class="block text-xs font-mono text-workspace-muted mb-1">Minute</label>
          <input id="${toolId}_min" type="text" value="*/5" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-1.5 text-center font-mono font-semibold text-workspace-accent text-xs focus:border-workspace-accent focus:outline-none" aria-label="min" />
          <span class="text-xs text-workspace-muted font-mono">0-59</span>
        </div>
        <div>
          <label for="${toolId}_hour" class="block text-xs font-mono text-workspace-muted mb-1">Hour</label>
          <input id="${toolId}_hour" type="text" value="*" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-1.5 text-center font-mono font-semibold text-workspace-accent text-xs focus:border-workspace-accent focus:outline-none" aria-label="hour" />
          <span class="text-xs text-workspace-muted font-mono">0-23</span>
        </div>
        <div>
          <label for="${toolId}_dom" class="block text-xs font-mono text-workspace-muted mb-1">Day/Mo</label>
          <input id="${toolId}_dom" type="text" value="*" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-1.5 text-center font-mono font-semibold text-workspace-accent text-xs focus:border-workspace-accent focus:outline-none" aria-label="dom" />
          <span class="text-xs text-workspace-muted font-mono">1-31</span>
        </div>
        <div>
          <label for="${toolId}_month" class="block text-xs font-mono text-workspace-muted mb-1">Month</label>
          <input id="${toolId}_month" type="text" value="*" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-1.5 text-center font-mono font-semibold text-workspace-accent text-xs focus:border-workspace-accent focus:outline-none" aria-label="month" />
          <span class="text-xs text-workspace-muted font-mono">1-12</span>
        </div>
        <div>
          <label for="${toolId}_dow" class="block text-xs font-mono text-workspace-muted mb-1">Day/Wk</label>
          <input id="${toolId}_dow" type="text" value="*" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-1.5 text-center font-mono font-semibold text-workspace-accent text-xs focus:border-workspace-accent focus:outline-none" aria-label="dow" />
          <span class="text-xs text-workspace-muted font-mono">0-6 (Sun-Sat)</span>
        </div>
      </div>

      <!-- Human Readable Output & Cron Expression -->
      <div class="space-y-2 bg-workspace-surface/80 p-3 rounded-2xl border border-workspace-border">
        <div class="flex items-center justify-between">
          <span class="text-xs font-mono text-workspace-muted">Crontab Expression:</span>
          <span id="${toolId}_cronDisplay" class="tk-code font-mono text-sm font-semibold text-white bg-workspace-bg px-2.5 py-0.5 rounded-lg border border-workspace-borderLight select-all">*/5 * * * *</span>
        </div>
        <div class="text-xs text-emerald-400 font-medium flex items-start gap-1.5 pt-1 border-t border-workspace-border/50">
          
          <span id="${toolId}_explanation" class="leading-snug">Every 5 minutes</span>
        </div>
      </div>

      <!-- Next Runs -->
      <div class="space-y-1">
        <div class="text-xs font-mono text-workspace-muted flex items-center justify-between">
          <span>Upcoming Execution Estimates:</span>
          <span class="text-xs text-workspace-accent font-mono">Local Timezone</span>
        </div>
        <div id="${toolId}_nextRuns" class="space-y-1 text-xs font-mono text-workspace-muted">
          <!-- calculated dynamically -->
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const elMin = document.getElementById(`${toolId}_min`);
    const elHour = document.getElementById(`${toolId}_hour`);
    const elDom = document.getElementById(`${toolId}_dom`);
    const elMonth = document.getElementById(`${toolId}_month`);
    const elDow = document.getElementById(`${toolId}_dow`);
    const elPreset = document.getElementById(`${toolId}_preset`);
    const elDisplay = document.getElementById(`${toolId}_cronDisplay`);
    const elExplain = document.getElementById(`${toolId}_explanation`);
    const elNext = document.getElementById(`${toolId}_nextRuns`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);

    if (!elMin || !elDisplay) return;

    const FIELDS = [[0, 59], [0, 23], [1, 31], [1, 12, ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']], [0, 7, ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']]];
    const FIELD_NAMES = ['minute', 'hour', 'day-of-month', 'month', 'day-of-week'];

    // "1,3-5" -> "Monday and Wednesday through Friday"; "1-5/2" -> "every 2 from Monday through Friday".
    function explainValues(expr, name) {
      const parts = expr.split(',').map(p => p.trim()).filter(Boolean).map((part) => {
        const [range, step] = part.split('/');
        const ends = range.split('-');
        const text = range === '*' ? '' : ends.map(name).join(' through ');
        if (!step) return text;
        return `every ${step}${text ? (ends.length > 1 ? ' from ' : ' starting at ') + text : ''}`;
      });
      return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] || expr;
    }

    function explainCron(m, h, dom, mon, dow) {
      let parts = [];
      
      // Minute
      if (m === '*') parts.push('Every minute');
      else if (m.startsWith('*/')) parts.push(`Every ${m.slice(2)} minutes`);
      else parts.push(`At minute ${explainValues(m, v => v)}`);

      // Hour
      if (h === '*') {
        // all hours
      } else if (h.startsWith('*/')) {
        parts.push(`every ${h.slice(2)} hours`);
      } else {
        parts.push(`past hour ${explainValues(h, v => v + ':00')}`);
      }

      const dows = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      let weekday = '';
      if (dow === '1-5') {
        weekday = 'Monday through Friday';
      } else if (dow !== '*') {
        const text = explainValues(dow, v => dows[parseInt(v, 10)] || v);
        weekday = text.startsWith('every ') ? text.replace(/^every (\d+)/, 'every $1 days') + (/[A-Z]/.test(text) ? '' : ' of the week') : `on ${text}`;
      }

      // Day of month. With a day of week as well, cron runs when EITHER one matches.
      if (dom !== '*') {
        const text = explainValues(dom, v => v);
        const day = text.startsWith('every ') ? text.replace(/^every (\d+)/, 'every $1 days') : `day ${text}`;
        parts.push(`on ${day} of the month${weekday ? ` or ${weekday}` : ''}`);
        weekday = '';
      }

      // Month
      const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (mon !== '*') {
        parts.push(`in ${explainValues(mon, v => months[parseInt(v, 10)] || v)}`);
      }

      if (weekday) parts.push(weekday);

      return parts.join(', ');
    }

    // Returns the matching values, null for "*", or false if the field is not valid cron.
    function parseCronField(expr, min, max, names = []) {
      const number = (token) => /^\d+$/.test(token) ? Number(token) : names.includes(token.toLowerCase()) ? names.indexOf(token.toLowerCase()) + min : NaN;
      const allowed = new Set();
      for (const part of expr.split(',')) {
        const match = /^(\*|[a-z\d]+(?:-[a-z\d]+)?)(?:\/(\d+))?$/i.exec(part);
        if (!match) return false;
        const [, range, stepStr] = match;
        const step = stepStr === undefined ? 1 : Number(stepStr);
        let start = min, end = max;
        if (range !== '*') {
          const [a, b] = range.split('-');
          start = number(a);
          end = b !== undefined ? number(b) : stepStr !== undefined ? max : start;
          if (max === 7 && b && b.toLowerCase() === 'sun') end = 7; // FRI-SUN
        }
        if (!(start >= min && start <= end && end <= max && step >= 1)) return false;
        for (let i = start; i <= end; i += step) {
          allowed.add(max === 7 && i === 7 ? 0 : i);
        }
      }
      return expr === '*' ? null : allowed;
    }

    // Names become numbers, and a step wider than the field ("*/90" minutes) becomes its only value.
    function plain(expr, min, max, names = []) {
      return expr
        .replace(/[a-z]{3}/gi, name => names.indexOf(name.toLowerCase()) + min)
        .replace(/^\*\/(\d+)$/, (all, step) => Number(step) > max - min ? String(min) : all);
    }

    function calculateNextRuns(m, h, dom, mon, dow) {
      const [mSet, hSet, domSet, monSet, dowSet] = [m, h, dom, mon, dow].map((expr, i) => parseCronField(expr, ...FIELDS[i]));

      const results = [];
      const cur = new Date();
      cur.setSeconds(0, 0);
      cur.setMinutes(cur.getMinutes() + 1);

      // Scan far enough for three leap days, skipping non-matching days/hours quickly
      const limit = cur.getTime() + 13 * 366 * 24 * 60 * 60000;
      const thisYear = cur.getFullYear();
      while (results.length < 3 && cur.getTime() <= limit) {
        if (monSet && !monSet.has(cur.getMonth() + 1)) {
          cur.setMonth(cur.getMonth() + 1, 1);
          cur.setHours(0, 0, 0, 0);
          continue;
        }
        const domMatch = !domSet || domSet.has(cur.getDate());
        const dowMatch = !dowSet || dowSet.has(cur.getDay());
        // Standard Vixie cron: if both DOM and DOW are restricted, match if EITHER matches
        const dayMatch = (domSet && dowSet) ? (domMatch || dowMatch) : (domMatch && dowMatch);
        if (!dayMatch) {
          cur.setDate(cur.getDate() + 1);
          cur.setHours(0, 0, 0, 0);
          continue;
        }
        if (hSet && !hSet.has(cur.getHours())) {
          cur.setHours(cur.getHours() + 1, 0, 0, 0);
          continue;
        }
        if (mSet && !mSet.has(cur.getMinutes())) {
          cur.setMinutes(cur.getMinutes() + 1, 0, 0);
          continue;
        }
        results.push(cur.toLocaleString(undefined, {
          weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          year: cur.getFullYear() === thisYear ? undefined : 'numeric'
        }));
        cur.setMinutes(cur.getMinutes() + 1, 0, 0);
      }

      if (results.length === 0) {
        return ['No matching run: this date never happens'];
      }
      return results;
    }

    let invalid = false;

    function update() {
      const m = elMin.value.trim() || '*';
      const h = elHour.value.trim() || '*';
      const dom = elDom.value.trim() || '*';
      const mon = elMonth.value.trim() || '*';
      const dow = elDow.value.trim() || '*';

      const cronStr = `${m} ${h} ${dom} ${mon} ${dow}`;
      elDisplay.textContent = cronStr;

      const fields = [m, h, dom, mon, dow];
      const bad = fields.findIndex((expr, i) => parseCronField(expr, ...FIELDS[i]) === false);
      invalid = bad !== -1;
      if (invalid) {
        const [min, max] = FIELDS[bad];
        elExplain.textContent = `Invalid ${FIELD_NAMES[bad]} field: use ${min}-${max}, *, lists, ranges or steps`;
        elNext.innerHTML = '';
        return;
      }
      elExplain.textContent = explainCron(...fields.map((expr, i) => plain(expr, FIELDS[i][0], i === 4 ? 6 : FIELDS[i][1], FIELDS[i][2])));

      const runs = calculateNextRuns(...fields);
      elNext.innerHTML = runs.map((r, idx) => `
        <div class="flex items-center justify-between py-0.5 px-2 rounded-lg bg-workspace-bg/40 border border-workspace-border/40">
          <span>${idx + 1}. ${r}</span>
          <span class="text-xs text-emerald-400 font-mono">Scheduled</span>
        </div>
      `).join('');
    }

    [elMin, elHour, elDom, elMonth, elDow].forEach(input => {
      input.addEventListener('input', () => {
        elPreset.value = '';
        update();
      });
    });

    elPreset.addEventListener('change', () => {
      if (!elPreset.value) return;
      const parts = elPreset.value.split(' ');
      if (parts.length === 5) {
        elMin.value = parts[0];
        elHour.value = parts[1];
        elDom.value = parts[2];
        elMonth.value = parts[3];
        elDow.value = parts[4];
        update();
      }
    });

    btnCopy.addEventListener('click', () => {
      if (invalid) {
        if (typeof showToast === 'function') showToast('Fix the invalid field before copying.', 'error');
        return;
      }
      const str = elDisplay.textContent;
      const label = btnCopy.querySelector('span') || btnCopy;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(str).then(() => {
          if (typeof showToast === 'function') showToast(`Copied: ${str}`);
          label.textContent = 'Copied!';
          setTimeout(() => { label.textContent = 'Copy'; }, 2000);
        });
      }
    });

    update();
  }
});
