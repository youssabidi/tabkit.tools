// Tool: timesheet-calculator. The sums are in utils.js (work-hours block).
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['timesheet-calculator'] = Object.assign(window.TOOLS_REGISTRY['timesheet-calculator'] || {}, {
  id: 'timesheet-calculator',
  name: 'Timesheet Calculator with Lunch & Overtime',
  category: 'Productivity & Math',
  standaloneUrl: '/timesheet-calculator',
  description: 'Add up one or two weeks of hours with lunch breaks and overtime, then download Excel or print.',
  render: (toolId) => `
    <div class="wh">
      <div class="wh-options">
        <label>Weeks<select id="${toolId}_weeks"><option value="2">Two weeks</option><option value="1">One week</option></select></label>
        <label>First day of the workweek<input type="date" id="${toolId}_first"></label>
        <label>Overtime<select id="${toolId}_rule">
          <option value="federal">US federal: over 40 hours a week</option>
          <option value="california">California: daily and weekly</option>
          <option value="none">No overtime</option>
        </select></label>
        <label>Hourly pay, $ (optional)<input type="number" id="${toolId}_rate" inputmode="decimal" min="0" step="0.01" placeholder="20.00"></label>
      </div>
      <p><button type="button" class="wh-btn" id="${toolId}_fill">Copy the first filled day to every weekday</button></p>
      <div id="${toolId}_days"></div>
      <div class="wh-result" id="${toolId}_result" role="status"></div>
      <div class="wh-actions">
        <button type="button" class="wh-btn main" id="${toolId}_excel">Download Excel</button>
        <button type="button" class="wh-btn" id="${toolId}_print">Print</button>
        <button type="button" class="wh-btn" id="${toolId}_clear">Clear</button>
      </div>
      <p>This timesheet stays in this browser until you press Clear. On a shared computer, clear it when you are done.</p>
    </div>
  `,
  init: (toolId) => {
    const $ = (name) => document.getElementById(`${toolId}_${name}`);
    const pad = (n) => String(n).padStart(2, '0');
    const today = new Date();
    // Two weeks ending with this one, starting on a Monday unless another weekday was in use
    const firstDay = (weekday) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() - weekday + 7) % 7 - 7);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const defaultFirst = firstDay(1);
    const rows = Array.from({ length: 14 }, () => ({ start: '', finish: '', rest: '' }));
    $('first').value = defaultFirst;

    // Kept on this device only. Storage can be blocked or full: the page then works without it.
    const KEY = 'tabkit_timesheet';
    try {
      const saved = readSavedTimesheet(localStorage.getItem(KEY));
      if (saved) {
        saved.rows.forEach((r, i) => Object.assign(rows[i], r));
        ['weeks', 'rule', 'rate'].forEach((name) => { $(name).value = saved[name]; });
        $('first').value = saved.first || defaultFirst;
      }
    } catch (e) {}
    function save() {
      try {
        if (!$('rate').value && !rows.some((r) => r.start || r.finish || r.rest)) return localStorage.removeItem(KEY);
        localStorage.setItem(KEY, JSON.stringify({ weeks: $('weeks').value, first: $('first').value, rule: $('rule').value, rate: $('rate').value, rows }));
      } catch (e) {}
    }

    const weekCount = () => Number($('weeks').value);
    const dayDate = (i) => {
      const [y, m, d] = ($('first').value || defaultFirst).split('-').map(Number);
      return new Date(y, m - 1, d + i);
    };
    const dayName = (i) => dayDate(i).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    function drawDays() {
      $('days').innerHTML = Array.from({ length: weekCount() }, (_, w) => `
        <table class="wh-days">
          <caption>Week ${w + 1}</caption>
          <thead><tr><th scope="col">Day</th><th scope="col">Start</th><th scope="col">Finish</th><th scope="col">Unpaid break (min)</th><th scope="col">Hours</th></tr></thead>
          <tbody>${Array.from({ length: 7 }, (_, d) => {
            const i = w * 7 + d, name = dayName(i), r = rows[i];
            return `<tr>
              <th scope="row">${name}</th>
              <td data-label="Start"><input type="time" data-day="${i}" data-field="start" value="${escapeHtml(r.start)}" aria-label="${name}, start"></td>
              <td data-label="Finish"><input type="time" data-day="${i}" data-field="finish" value="${escapeHtml(r.finish)}" aria-label="${name}, finish"></td>
              <td data-label="Break, min"><input type="number" inputmode="numeric" min="0" step="1" placeholder="0" data-day="${i}" data-field="rest" value="${escapeHtml(r.rest)}" aria-label="${name}, unpaid break in minutes"></td>
              <td class="wh-total" id="${toolId}_t${i}"></td>
            </tr>`;
          }).join('')}</tbody>
        </table>`).join('');
      update();
    }

    const NIGHT_NOTE = 'A shift that passes midnight counts on the day it started. If your workday ends at midnight, overtime can differ.';

    function read() {
      const rateText = $('rate').value.trim();
      const rate = Number(rateText);
      const rateBad = $('rate').validity.badInput || rate < 0;
      // A half-typed time or number reads as empty in the browser, so ask the boxes themselves
      const unfinished = new Set(Array.from($('days').querySelectorAll('[data-field]')).filter((e) => e.validity.badInput).map((e) => Number(e.dataset.day)));
      const days = rows.slice(0, weekCount() * 7).map((r, i) => unfinished.has(i) ? { minutes: 0, error: 'Finish the entry (times need AM or PM)' } : shiftMinutes(r.start, r.finish, r.rest));
      const weeks = [];
      for (let w = 0; w < weekCount(); w++) {
        const split = splitWeekMinutes(days.slice(w * 7, w * 7 + 7).map((d) => d.minutes), $('rule').value);
        weeks.push({ ...split, pay: rate > 0 && !rateBad ? splitPay(split, rate) : null });
      }
      const sum = (key) => weeks.reduce((n, w) => n + w[key], 0);
      const all = { total: sum('total'), regular: sum('regular'), overtime: sum('overtime'), double: sum('double'), pay: weeks[0].pay ? { total: roundMoney(weeks.reduce((n, w) => n + w.pay.total, 0)) } : null };
      return { days, weeks, all, rate, rateBad, errors: days.filter((d) => d.error).length, note: $('rule').value !== 'none' && days.some((d) => d.overnight) ? NIGHT_NOTE : '' };
    }

    // One table for the screen and for print
    function resultTable(r) {
      const doubles = $('rule').value === 'california';
      const line = (label, x) => `<tr><th scope="row">${label}</th><td>${clockHours(x.total)}</td><td>${decimalHours(x.total)}</td><td>${decimalHours(x.regular)}</td><td>${decimalHours(x.overtime)}</td>${doubles ? `<td>${decimalHours(x.double)}</td>` : ''}${x.pay ? `<td>${usd(x.pay.total)}</td>` : ''}</tr>`;
      return `<table class="wh-sums"><thead><tr><td></td><th scope="col">Hours</th><th scope="col">Decimal</th><th scope="col">Regular</th><th scope="col">Overtime</th>${doubles ? '<th scope="col">Double</th>' : ''}${r.all.pay ? '<th scope="col">Gross pay</th>' : ''}</tr></thead>
        <tbody>${r.weeks.length > 1 ? r.weeks.map((w, i) => line('Week ' + (i + 1), w)).join('') : ''}${line('Total', r.all)}</tbody></table>`;
    }

    function update() {
      const r = read();
      r.days.forEach((d, i) => {
        const cell = $('t' + i);
        cell.textContent = d.error || (d.empty ? '' : clockHours(d.minutes) + (d.overnight ? ' (ends next day)' : '') + (d.check ? '. ' + d.check : ''));
        cell.classList.toggle('wh-error', Boolean(d.error || d.check));
      });
      const checks = r.days.filter((d) => d.check).length;
      $('result').innerHTML =
        (checks ? `<p class="wh-error">${checks === 1 ? 'One day looks' : checks + ' days look'} unusual. See the note in the Hours column.</p>` : '') +
        (r.errors ? `<p class="wh-error">${r.errors === 1 ? 'One day is' : r.errors + ' days are'} not counted yet. See the note in the Hours column.</p>` : '') +
        (r.rateBad ? '<p class="wh-error">Hourly pay must be a number of 0 or more.</p>' : '') +
        `<p class="wh-answer"><span>Total hours</span> <strong>${clockHours(r.all.total)}</strong></p>` +
        ($('rule').value === 'none' ? '' : `<p class="wh-answer"><span>Overtime${r.all.double ? ' and double time' : ''}</span> <strong>${clockHours(r.all.overtime + r.all.double)}</strong></p>`) +
        (r.all.pay ? `<p class="wh-answer"><span>Gross pay</span> <strong>${usd(r.all.pay.total)}</strong></p>` : '') +
        `<div class="wh-scroll">${resultTable(r)}</div>` +
        (r.note ? `<p>${r.note}</p>` : '');
    }

    // Only complete timesheets leave the page, so a missing day is never exported as zero.
    function ready() {
      const r = read();
      if (r.errors || r.rateBad) { showToast('Fix the marked entries first.', 'error'); return null; }
      if (!r.all.total) { showToast('Fill in at least one day first.', 'error'); return null; }
      return r;
    }

    $('days').addEventListener('input', (e) => {
      const { day, field } = e.target.dataset;
      if (!field) return;
      rows[day][field] = e.target.value;
      update();
      save();
    });
    // Half-typed times send no input event
    $('days').addEventListener('focusout', update);
    $('weeks').addEventListener('change', () => { drawDays(); save(); });
    $('first').addEventListener('change', () => { drawDays(); save(); });
    $('rule').addEventListener('change', () => { update(); save(); });
    $('rate').addEventListener('input', () => { update(); save(); });

    $('fill').addEventListener('click', () => {
      const first = rows.slice(0, weekCount() * 7).find((r) => { const s = shiftMinutes(r.start, r.finish, r.rest); return !s.empty && !s.error; });
      if (!first) return showToast('Fill in one day first.', 'error');
      for (let i = 0; i < weekCount() * 7; i++) {
        const isWeekday = dayDate(i).getDay() % 6 !== 0;
        if (isWeekday && !rows[i].start && !rows[i].finish) rows[i] = { ...first };
      }
      drawDays();
      save();
    });
    $('clear').addEventListener('click', () => {
      if (($('rate').value || rows.some((r) => r.start || r.finish || r.rest)) && !confirm('Clear all the days and the hourly pay?')) return;
      rows.forEach((r) => Object.assign(r, { start: '', finish: '', rest: '' }));
      $('rate').value = '';
      $('first').value = firstDay(dayDate(0).getDay());
      drawDays();
      save();
    });

    $('excel').addEventListener('click', async () => {
      const r = ready();
      if (!r) return;
      try {
        if (!window.XLSX) await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = '/xlsx.full.min.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('check your connection'));
          document.head.appendChild(script);
        });
        const sheet = XLSX.utils.aoa_to_sheet(timesheetCells({
          days: r.days.map((d, i) => { const day = dayDate(i); return { ...rows[i], ...d, date: [day.getFullYear(), day.getMonth() + 1, day.getDate()] }; }),
          weeks: r.weeks, rule: $('rule').value, rate: r.rate, note: r.note
        }));
        sheet['!cols'] = [18, 12, 12, 20, 14, 14, 12, 12].map((wch) => ({ wch }));
        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, sheet, 'Timesheet');
        XLSX.writeFile(book, `timesheet-${$('first').value || defaultFirst}.xlsx`);
      } catch (err) {
        showToast('The Excel file could not be made: ' + err.message, 'error');
      }
    });

    $('print').addEventListener('click', () => {
      const r = ready();
      if (!r) return;
      document.querySelectorAll('.wh-print').forEach((n) => n.remove());
      const page = document.createElement('div');
      page.className = 'wh-print';
      page.innerHTML = `<h1>Timesheet</h1><p>${dayName(0)} to ${dayName(r.days.length - 1)}, ${dayDate(r.days.length - 1).getFullYear()}</p>
        <table><thead><tr><th>Day</th><th>Start</th><th>Finish</th><th>Break (min)</th><th>Hours</th></tr></thead><tbody>${r.days.map((d, i) => `<tr><td>${dayName(i)}</td><td>${clockTime(rows[i].start)}</td><td>${clockTime(rows[i].finish)}</td><td>${d.empty ? '' : Math.round(Number(rows[i].rest) || 0)}</td><td>${d.empty ? '' : clockHours(d.minutes)}</td></tr>`).join('')}</tbody></table>
        ${resultTable(r)}${r.note ? `<p>${r.note}</p>` : ''}<p class="wh-sign">Name</p><p class="wh-sign">Signature</p>`;
      document.body.append(page);
      document.body.classList.add('wh-printing');
      window.addEventListener('afterprint', () => { page.remove(); document.body.classList.remove('wh-printing'); }, { once: true });
      window.print();
    });

    drawDays();
  }
});
