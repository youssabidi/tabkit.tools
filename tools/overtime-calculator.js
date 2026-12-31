// Tool: overtime-calculator. The sums are in utils.js (work-hours block).
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['overtime-calculator'] = Object.assign(window.TOOLS_REGISTRY['overtime-calculator'] || {}, {
  id: 'overtime-calculator',
  name: 'Overtime & Time and a Half Calculator',
  category: 'Productivity & Math',
  standaloneUrl: '/overtime-calculator',
  description: 'Work out time and a half, double time and gross pay from an hourly rate and hours worked.',
  render: (toolId) => `
    <div class="wh">
      <div class="wh-options">
        <label>Hourly pay, $<input type="number" id="${toolId}_rate" inputmode="decimal" min="0" step="0.01" value="20"></label>
        <label>Regular hours<input type="text" id="${toolId}_regular" inputmode="text" autocomplete="off" value="40"></label>
        <label>Overtime hours (1.5x)<input type="text" id="${toolId}_overtime" autocomplete="off" value="5"></label>
        <label>Double time hours (2x)<input type="text" id="${toolId}_double" autocomplete="off" value="0"></label>
      </div>
      <p>Type hours as 7.5 or 7:30.</p>
      <div class="wh-result" id="${toolId}_result" role="status"></div>
      <p id="${toolId}_move" hidden><button type="button" class="wh-btn">Count the hours over 40 as overtime</button></p>
    </div>
  `,
  init: (toolId) => {
    const $ = (name) => document.getElementById(`${toolId}_${name}`);
    const fields = ['rate', 'regular', 'overtime', 'double'];
    function update() {
      const rate = Number($('rate').value);
      const split = {};
      $('move').hidden = true;
      for (const key of fields.slice(1)) split[key] = hoursToMinutes($(key).value);
      const wrongHours = fields.slice(1).some((key) => split[key] === null);
      if ($('rate').validity.badInput || !(rate > 0) || wrongHours) {
        $('result').innerHTML = `<p class="wh-error">${wrongHours ? 'Type hours as 7.5 or 7:30.' : 'Type an hourly pay above 0.'}</p>`;
        return;
      }
      if (split.regular + split.overtime + split.double > 168 * 60) {
        $('result').innerHTML = '<p class="wh-error">A week has 168 hours. Enter one workweek at a time.</p>';
        return;
      }
      const over = split.regular > 2400;
      $('move').hidden = !over;
      const pay = splitPay(split, rate);
      const line = (label, times, minutes, amount) => `<tr><th scope="row">${label}</th><td>${usd(roundMoney(rate * times))}</td><td>${decimalHours(minutes)}</td><td>${usd(amount)}</td></tr>`;
      $('result').innerHTML = `
        ${over ? `<p class="wh-error">You typed ${decimalHours(split.regular)} regular hours. Under US federal rules, hours over 40 in one workweek are normally overtime.</p>` : ''}
        <p class="wh-answer"><span>Time and a half</span> <strong>${usd(roundMoney(rate * 1.5))} an hour</strong></p>
        <p class="wh-answer"><span>Gross pay</span> <strong>${usd(pay.total)}</strong></p>
        <div class="wh-scroll"><table class="wh-sums"><thead><tr><td></td><th scope="col">Rate</th><th scope="col">Hours</th><th scope="col">Pay</th></tr></thead><tbody>
          ${line('Regular', 1, split.regular, pay.regular)}${line('Time and a half', 1.5, split.overtime, pay.overtime)}${line('Double time', 2, split.double, pay.double)}
        </tbody></table></div>`;
    }
    $('move').addEventListener('click', (e) => {
      if (!e.target.closest('button')) return;
      const extra = hoursToMinutes($('regular').value) - 2400;
      $('overtime').value = clockHours(hoursToMinutes($('overtime').value) + extra);
      $('regular').value = '40';
      update();
      $('overtime').focus();
    });
    fields.forEach((key) => $(key).addEventListener('input', update));
    update();
  }
});
