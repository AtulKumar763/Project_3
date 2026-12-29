const $ = id => document.getElementById(id);
const I = Infinity;
const noTax = ['Alaska','Florida','Nevada','New Hampshire','South Dakota','Tennessee','Texas','Washington','Wyoming'];

// Each slab is [upper limit of taxable income, rate %]
const slabTax = (x, slabs) => slabs.reduce((s, [hi, r], i) =>
  s + Math.max(0, Math.min(x, hi) - (i ? slabs[i-1][0] : 0)) * r / 100, 0);

function india(salary) {
  const x = Math.max(0, salary - 75000);
  const slabs = [[4e5,0],[8e5,5],[12e5,10],[16e5,15],[20e5,20],[24e5,25],[I,30]];
  let tax = slabTax(x, slabs);
  if (x <= 12e5) tax = 0;
  else tax = Math.min(tax, x - 12e5);            // marginal relief on rebate
  let total = tax, below = 0;
  for (const [limit, r] of [[50e5,.10],[1e7,.15],[2e7,.25]]) {
    if (x > limit) total = Math.min(tax * (1 + r), slabTax(limit, slabs) * (1 + below) + x - limit);
    below = r;
  }
  return [['Taxable income', x], ['Income tax', tax], ['Surcharge', total - tax], ['Cess 4%', total * .04]];
}
function us(salary, joint) {
  const k = joint ? 2 : 1;
  const x = Math.max(0, salary - 16100 * k);
  const slabs = joint
    ? [[24800,10],[100800,12],[211400,22],[403550,24],[512450,32],[768700,35],[I,37]]
    : [[12400,10],[50400,12],[105700,22],[201775,24],[256225,32],[640600,35],[I,37]];
  const rows = [['Taxable income', x], ['Federal income tax', slabTax(x, slabs)]];
  if (!noTax.includes($('region').value)) rows.push(['State tax (your rate)', x * (Number($('rate').value) || 0) / 100]);
  return rows;
}
function uk(salary, slabs) {
  const allow = Math.max(0, 12570 - Math.max(0, salary - 100000) / 2);
  const x = Math.max(0, salary - allow);
  return [['Taxable income', x], ['Income tax', slabTax(x, slabs)]];
}
function custom(salary) {
  const slabs = $('slabs').value.trim().split('\n').map(line => {
    const [hi, r, extra] = line.split(',').map(s => s.trim());
    if (extra !== undefined || !r || !(Number(r) >= 0 && Number(r) <= 100)) throw new Error('Each line needs a limit, a comma and a rate from 0 to 100.');
    return [hi ? Number(hi) : I, Number(r)];
  });
  if (slabs.some(([hi], i) => !(hi > (i ? slabs[i-1][0] : 0))) || slabs.at(-1)[0] !== I)
    throw new Error('Limits must increase, and the last limit must be empty.');
  const x = Math.max(0, salary - (Number($('allow').value) || 0));
  return [['Taxable income', x], ['Tax', slabTax(x, slabs)]];
}

const data = {
  'India': {cur:'INR', note:'Tax year 2026-27, new regime, resident salaried person. Salary income tax is the same in every state; professional tax is not included.',
    regions:{'All states and union territories': india}},
  'United States': {cur:'USD', note:'Tax year 2026, standard deduction. State tax uses the flat rate you enter, applied to federal taxable income. Many states use different rules.',
    regions: Object.fromEntries([...noTax.map(n => [n, s => us(s, $('status').value === 'joint')]),
      ['Other state', s => us(s, $('status').value === 'joint')]])},
  'United Kingdom': {cur:'GBP', note:'Tax year 2026-27.',
    regions:{'England, Wales, Northern Ireland': s => uk(s, [[37700,20],[125140,40],[I,45]]),
      'Scotland': s => uk(s, [[3967,19],[16956,20],[31092,21],[62430,42],[125140,45],[I,48]])}},
  'United Arab Emirates': {cur:'AED', note:'No personal income tax on salary.',
    regions:{'All emirates': s => [['Taxable income', s], ['Income tax', 0]]}},
  'Other country or state': {cur:'', note:'Enter the official slabs for your location. The sample numbers are not real rates.',
    regions:{'Custom slabs': custom}}
};

$('region').parentElement.insertAdjacentHTML('afterend',
  '<label id="statusBox">Filing status <select id="status"><option value="single">Single</option><option value="joint">Married filing jointly</option></select></label>');

function updateFields() {
  const c = $('country').value;
  $('rateBox').hidden = !(c === 'United States' && $('region').value === 'Other state');
  $('statusBox').hidden = c !== 'United States';
  $('custom').hidden = !data[c].cur ? false : true;
  $('note').textContent = data[c].note;
  $('out').replaceChildren();
}
$('country').append(...Object.keys(data).map(n => new Option(n)));
$('country').onchange = () => {
  $('region').replaceChildren(...Object.keys(data[$('country').value].regions).map(n => new Option(n)));
  updateFields();
};
$('region').onchange = updateFields;
$('form').oninput = e => { if (e.target.tagName !== 'SELECT') $('out').replaceChildren(); };
$('status').onchange = () => $('out').replaceChildren();

$('form').onsubmit = e => {
  e.preventDefault();
  const {cur, regions} = data[$('country').value];
  const salary = Number($('income').value);
  let rows;
  try { rows = regions[$('region').value](salary); }
  catch (err) { $('out').textContent = err.message; return; }
  const total = rows.slice(1).reduce((s, r) => s + r[1], 0);
  rows.push(['Total yearly tax', total], ['Take-home per month', (salary - total) / 12], ['Take-home per year', salary - total]);
  const money = n => n.toLocaleString(cur === 'INR' ? 'en-IN' : 'en', {maximumFractionDigits: 0}) + (cur && ' ' + cur);
  const table = document.createElement('table');
  for (const [k, v] of rows) { const tr = table.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = money(v); }
  $('out').replaceChildren(table);
};
$('country').onchange();
