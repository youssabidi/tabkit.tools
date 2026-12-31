// Tool: blended-overtime-calculator. The sums are in utils.js (work-hours block).
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['blended-overtime-calculator'] = Object.assign(window.TOOLS_REGISTRY['blended-overtime-calculator'] || {}, {
  id: 'blended-overtime-calculator',
  name: 'Blended Overtime Rate Calculator',
  category: 'Productivity & Math',
  standaloneUrl: '/blended-overtime-calculator',
  description: 'Work out overtime for a week worked at two or more hourly rates, using the weighted average.',
  render: (toolId) => `
    <div class="wh">
      <p>Enter one workweek. Add a line for each pay rate. Type hours as 7.5 or 7:30.</p>
      <div id="${toolId}_jobs" class="wh-jobs"></div>
      <p><button type="button" class="wh-btn" id="${toolId}_add">Add a rate</button></p>
      <div class="wh-result" id="${toolId}_result" role="status"></div>
    </div>
  `,
  init: (toolId) => {
    const $ = (name) => document.getElementById(`${toolId}_${name}`);
    const jobs = [{ hours: '30', rate: '20' }, { hours: '20', rate: '15' }];

    function drawJobs() {
      $('jobs').innerHTML = jobs.map((job, i) => `
        <div class="wh-job" role="group" aria-label="Rate ${i + 1}">
          <label>Hours at rate ${i + 1}<input type="text" autocomplete="off" data-job="${i}" data-field="hours" value="${escapeHtml(job.hours)}"></label>
          <label>Hourly pay, $<input type="number" inputmode="decimal" min="0" step="0.01" data-job="${i}" data-field="rate" value="${escapeHtml(job.rate)}"></label>
          ${jobs.length > 1 ? `<button type="button" class="wh-btn" data-remove="${i}" aria-label="Remove rate ${i + 1}">Remove</button>` : ''}
        </div>`).join('');
      update();
    }

    function update() {
      const parsed = jobs.map((j) => ({ minutes: hoursToMinutes(j.hours), rate: Number(j.rate) }));
      const used = parsed.filter((j) => j.minutes !== 0);
      const problem = used.some((j) => j.minutes === null) ? 'Type hours as 7.5 or 7:30.'
        : used.some((j) => !(j.rate > 0)) ? 'Type an hourly pay above 0 for each line with hours.'
        : !used.length ? 'Type the hours worked at each rate.' : '';
      if (problem) { $('result').innerHTML = `<p class="wh-error">${problem}</p>`; return; }
      const r = blendedOvertime(used);
      if (r.total > 168 * 60) { $('result').innerHTML = '<p class="wh-error">A week has 168 hours. Enter one workweek at a time.</p>'; return; }
      const line = (label, value) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`;
      $('result').innerHTML = `
        <p class="wh-answer"><span>Gross pay for the week</span> <strong>${usd(r.pay)}</strong></p>
        <table class="wh-sums"><tbody>
          ${line('Total hours', decimalHours(r.total))}
          ${line('Pay at each rate', usd(r.straight))}
          ${line('Blended regular rate', '$' + r.regularRate.toFixed(4).replace(/0{1,2}$/, '') + ' an hour')}
          ${line('Hours over 40', decimalHours(r.overtime))}
          ${line('Extra half for those hours', usd(r.premium))}
        </tbody></table>`;
    }

    $('jobs').addEventListener('input', (e) => {
      const { job, field } = e.target.dataset;
      if (!field) return;
      jobs[job][field] = e.target.value;
      update();
    });
    $('jobs').addEventListener('click', (e) => {
      const button = e.target.closest('[data-remove]');
      if (!button) return;
      jobs.splice(Number(button.dataset.remove), 1);
      drawJobs();
      $('add').focus();
    });
    $('add').addEventListener('click', () => {
      jobs.push({ hours: '', rate: '' });
      drawJobs();
      $('jobs').querySelector(`[data-job="${jobs.length - 1}"]`).focus();
    });
    drawJobs();
  }
});
