'use strict';
/* Client Overview Studio 3.5.2 (Fix Skills chat, 2 December, after Paul tested 3.5.1 on his real client at 17:22). On the INVENTED model client Daniel Marsh.
   Every test fails on the released 3.5.1 (run with OV_APP pointing at a copy of 3.5.1's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];

test('item 1: a drawing begun before a turn (or zoom) is thrown away when it finishes, so the old sideways picture never lands in the turned page; a picture file is turned in its pixels on a canvas', () => {
  const v = app('js/ov-view.js');
  assert.ok(/p\.gen = \(p\.gen \|\| 0\) \+ 1;/.test(v), 'every layout starts a new turn token');
  assert.ok(/gen = p\.gen;[\s\S]{0,120}task\.promise\.then\(function \(\) \{ if \(gen !== p\.gen\) return;/.test(v), 'a finished drawing of an old turn is dropped');
  assert.ok(/g\.rotate\(ctl\.rot \* Math\.PI \/ 180\); g\.drawImage\(im,/.test(v), 'a picture is drawn turned onto a canvas');
  assert.ok(!/ctl\.img\.style\.transform = ctl\.rot/.test(v), 'no CSS turn of the picture any more');
});

test('item 2: a page counts only the checks that sit on a row it shows; such a row gets an amber chip even when its tick is green, and the count opens a list that goes to each row', () => {
  const u = app('js/ov-ui.js');
  assert.ok(/function pageChecks\(pid\)[\s\S]{0,200}store\.problemRows\(state, probs\)[\s\S]{0,80}return rows\.filter\(function \(r\) \{ return r\.path; \}\);/.test(u), 'only checks with a row on the page are counted');
  assert.ok(/n: pageChecks\(pid\)\.length/.test(u), 'the menu count is that number');
  assert.ok(/function chkChip\(path, o, short\)/.test(u) && /if \(st !== 'verify'\) \{ var cc = chkChip\(path, o, short\);/.test(u), 'a row a check names gets its amber chip whatever its tick');
  assert.ok(/data-chkgo=/.test(u) && /function goChkRow\(path\)/.test(u), 'the list goes to each row');
  /* the checks of the invented client's Retirement funds and Investments all name a row */
  const s = marsh(), probs = check.realOnes(check.run(s, { ran: true, done: Object.keys(OV.schema.blocksById) }).problems), rows = store.problemRows(s, probs.filter(p => p.block === 'investments' || p.block === 'group'));
  assert.ok(rows.length >= 3 && rows.every(r => r.path), 'each check of these pages names the row it is about (' + rows.length + ')');
});

test('item 3: a policy\'s row in the policies summary has N/A under Income protector when its income protector is R0 or none (never "R0 p.m."), and the Total row too when no policy has one', () => {
  const s = marsh(), p = policy(s);
  p.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip.monthly = 0; });
  const su = calc.policySummary(p);
  assert.strictEqual(su.ip, 'N/A');
  assert.ok(calc.isNum(su.life) && su.life > 0, 'the other pillars keep their figures');
  calc.policies(s).forEach(e => e.item.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip.monthly = 0; else l.ip = 'N/A'; }));
  assert.strictEqual(calc.policySummaryTotals(s).ip, 'N/A', 'no policy has an income protector: N/A in the Total row');
  ['js/ov-ui.js', 'js/ov-present.js'].forEach(f => assert.ok(/policySummary\(/.test(app(f)) && /policySummaryTotals\(/.test(app(f)), f + ' draws the summary from it'));
  /* Studio 3.10.9: the PDF prints no policies summary table any more (each policy is a card); its TOTAL COVERS row is still drawn from policySummaryTotals */
  assert.ok(/policySummaryTotals\(/.test(app('js/ov-pdf.js')), 'js/ov-pdf.js draws the Total covers row from it');
});

test('item 4: a Death-related line with a lump sum and no income portion (blank or R0) is labelled "Income portion p.m. needed" in red, on the screen, in the PDF and in the Presentation', () => {
  const s = marsh(), p = policy(s);
  /* Studio 3.10.15 (item B, the Fix Skills chat's audit): the red "needed" is a QUOTE rule (kind fna); on a current POLICY (no kind) the same line shows its income portion as N/A, never red */
  const mk = (m, pol) => { const q = { insurer: 'BrightRock', kind: pol ? undefined : 'fna', lines: [store.newLine('death', { life: { lump: 250000, monthly: m } })] }; return calc.stdTable(q, s).rows[0]; };
  [null, 0].forEach(m => { const r = mk(m, true); assert.ok(!r.mneed && r.mlabel === 'Income portion p.m.' && r.cells.life.monthly === 'N/A', 'a policy: N/A, no red, monthly ' + m); });
  [null, 0, calc.NO_INFO].forEach(m => { const r = mk(m); assert.ok(r.mneed, 'monthly ' + m); assert.strictEqual(r.mlabel, 'Income portion p.m. needed'); });
  assert.ok(!mk(1500).mneed && mk(1500).mlabel === 'Income portion p.m.', 'an income portion there: the plain label');
  assert.ok(/small class="sm' \+ \(r\.mneed && pid === 'life' \? ' need'/.test(app('js/ov-ui.js')));
  assert.ok(/need: r\.mneed && pid === 'life'/.test(app('js/ov-pdf.js')) && /o\.need \? RED : MUTED/.test(app('js/ov-pdf.js')));
  assert.ok(/<small class="need">/.test(app('js/ov-present.js')));
  assert.ok(/small\.sm\.need \{ color: var\(--bad\)/.test(app('css/overview.css')) && /\.ptbl small\.need \{ color: var\(--red\)/.test(app('css/present.css')));
  assert.ok(p, 'the invented policy is there');
});

test('item 5: when a line\'s Income protector is N/A its Waiting period is N/A too', () => {
  const s = marsh(), p = policy(s), h = p.lines.filter(l => l.type === 'household')[0];
  h.ip = 'N/A'; h.waiting = '1 month';
  const r = calc.stdTable(p, s).rows.filter(x => x.type === 'household')[0];
  assert.ok(r.cells.ip.na && r.wait.na, 'income protector N/A, waiting N/A');
  const q = { insurer: 'BrightRock', lines: [store.newLine('household', { life: { lump: 1000000, monthly: 20000 }, lsd: { lump: 1000000, monthly: 20000 }, ip: { monthly: 20000 }, waiting: '1 month' })] };
  assert.ok(!calc.stdTable(q, s).rows[0].wait.na, 'with an income protector the waiting period stays');
});

test('item 6: the key points know whose table it is on every Presentation page (all policies, Needs & shortfall, Servicing quotes): the table clicked, else the first BrightRock table', () => {
  const pr = app('js/ov-present.js');
  assert.ok(/drawn\.push\(\{ item: c, quote: !isPolicy \}\)/.test(pr), 'every standard table on a slide is recorded');
  assert.ok(/data-std="' \+ \(drawn\.length - 1\) \+ '"/.test(pr), 'on its wrapper, never on the quote table itself (the golden is untouched)');
  assert.ok(/var br = drawn\.filter\(function \(d\) \{ return ofDrawn\(d\) && \/bright\/i\.test\(d\.item\.insurer\); \}\)\[0\]/.test(pr), 'no click yet: the first BrightRock table');
  assert.ok(/quote: ctx\.quote \|\| ctx\.src \}\)/.test(pr), 'a policy\'s ACI card too');
});

test('the page is 3.5.2 or later, the layout stays 0.1, no key is added; the changed files carry new tags', () => {
  assert.ok(/^3\.(5\.[23456]|6(?:\.1)?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15))?)$/.test(OV.schema.pageVersion)); assert.strictEqual(OV.schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-pres', 'ov-view'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261202[fgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|20261210[abcde]))').test(html), f));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:20261202[fgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|20261210[abcde]))').test(html), f + '.css'));
});
