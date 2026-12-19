'use strict';
/* Client Overview Studio 3.10.61 (WR Skills Fixes 1, Paul's yes 17/12 17:42; a WRONG figure, the freeze lifted for this one item): a death-related line with a lump sum and no income portion of its own takes it from a
   MATCHING source, the same rule for EVERY quote kind (FNA, shortfall, reduced, comparative, servicing of any kind, COL, reduced COL). Order: the quote it comes from (a COL: the signed quote; a reduced COL: its COL, then the
   signed quote), then any other quote of this review or the current policy with EXACTLY the same death-related lump sum. R0 is never a figure; two sources with different figures: no guess, one amber line naming both.
   The cause: the 3.10.24 rule borrowed only from a current BrightRock policy and the 3.10.36 rule only from the FNA, never for a counter offer. Invented client, names, numbers and figures only. Fails on 3.10.60. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, docs, check, schema } = OV;
const LV = require('./fixtures/lena-voss.js');

const SIGNED = '130000070', REV = '130000071', RED = '130000072';
const REL = ['Voss L - New business risk 2026', 'Counter Offer Letter'];
const LETTER_NAME = 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf';
const QUOTE_NAME = 'BR COL Quote - ' + REV + ' - R1811.40 - 10.12.26 - (L Voss).pdf';
const SIGNED_NAME = 'BrightRock - Reduced Quote - ' + SIGNED + ' - R1700.00 - 25.11.26 - (L Voss).pdf';
const LUMP = 640000, INC = 2950;          // invented
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const HH = () => L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 0, monthly: 0 }, sev: { lump: 200000 }, lsd: { lump: 500000, monthly: 4000 }, ip: { monthly: 14000 }, waiting: '3 months' });
const DR = (lump, monthly) => L('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump, monthly } });
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 1700, revPremium: 1811.40, expires: '31/12/2026',
  cells: [{ need: 'needs', column: 'recover', loading: 25, exclusions: [] }], exclusions: [] };
const income = (s, q) => calc.totals(q).life.monthly;
const deathOf = q => calc.activeLines(q).filter(l => l.type === 'death')[0];

function setup(opts) {
  opts = opts || {};
  const s = LV.build(OV);
  const root = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 1700, lines: [HH(), DR(LUMP, null)] }, SIGNED_NAME).quote;
  const rl = deathOf(root); rl.life.monthly = opts.rootInc === undefined ? INC : opts.rootInc; rl.oldsrc = { 'life.monthly': { file: 'Voss L - Overview 2026.xlsx', date: '01/12/2026', kind: 'overview' } };          // the classic overview's line of its CP
  root.status = 'accepted'; root.signedDate = '28/11/2026';
  docs.counterPlan(s, [{ name: LETTER_NAME, rel: REL, handle: {} }, { name: QUOTE_NAME, rel: REL, handle: {} }], { policyOf: () => '' });
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 1811.40, lines: [HH(), DR(opts.colLump || LUMP, null)] }, QUOTE_NAME, { counterOf: root.id });
  const col = calc.counterOffers(s, root)[0];
  check.settleAll(s);
  return { s, root, col };
}

test('a NEW-BUSINESS counter offer (COL) with the signed quote\'s death lump sum takes its income portion; Total income protected follows', () => {
  const { s, col } = setup();
  assert.ok(col && col.counterOf && !calc.isServicing(col));
  const l = deathOf(col);
  assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), INC);
  assert.strictEqual(l.via['life.monthly'], 'from CP ' + SIGNED + ', same lump sum');
  assert.strictEqual(income(s, col), INC, 'Total income protected under life cover = the death-related income portion');
  const v = calc.stdTable ? calc.stdTable(col, s) : null;
  if (v && v.rows) { const r = v.rows.filter(x => x.type === 'death')[0]; if (r && r.mlabel) assert.notStrictEqual(r.mlabel, 'Income portion p.m. needed'); }
  /* stable: a second settle changes nothing */
  assert.strictEqual(check.settleAll(s) >= 0, true); assert.strictEqual(calc.lineVal(deathOf(col), 'life', 'monthly'), INC);
});

test('a REDUCED COL with the same lump sum takes it too (its COL first, else the signed quote)', () => {
  const { s, root, col } = setup();
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: RED, date: '14/12/2026', premium: 1650, lines: [HH(), DR(LUMP, null)] }, 'BR Reduced COL Quote - ' + RED + ' - R1650.00 - 14.12.26 - (L Voss).pdf', { counterOf: root.id });
  const red = calc.counterOffers(s, root).filter(x => x.number === RED)[0]; assert.ok(red);
  red.reducedFrom = col.id;
  check.settleAll(s);
  assert.strictEqual(calc.lineVal(deathOf(red), 'life', 'monthly'), INC);
  assert.ok(/^from CP 13000007[01], same lump sum$/.test(deathOf(red).via['life.monthly']));
});

test('a quote with a DIFFERENT death lump sum does not take it (needed stays)', () => {
  const { col } = setup({ colLump: 500000 });
  const m = calc.lineVal(deathOf(col), 'life', 'monthly');
  assert.ok(!(calc.isNum(m) && m > 0), 'no figure: ' + m);
});

test('a source with R0.00 is never used', () => {
  const { col } = setup({ rootInc: 0 });
  const m = calc.lineVal(deathOf(col), 'life', 'monthly');
  assert.ok(!(calc.isNum(m) && m > 0), 'no figure: ' + m);
});

test('two OTHER sources with different figures: no guess, one amber line naming both', () => {
  const s = LV.build(OV);
  const a = docs.applyQuote(s, schema.blockOfQuote.reduced, { insurer: 'BrightRock', number: '130000081', date: '02/12/2026', premium: 1500, lines: [HH(), DR(LUMP, 2950)] }, 'BrightRock - Reduced Quote - 130000081 - R1500.00 - 02.12.26 - (L Voss).pdf').quote;
  const b = docs.applyQuote(s, schema.blockOfQuote.shortfall, { insurer: 'BrightRock', number: '130000082', date: '03/12/2026', premium: 1550, lines: [HH(), DR(LUMP, 3150)] }, 'BrightRock - Shortfall Quote - 130000082 - R1550.00 - 03.12.26 - (L Voss).pdf').quote;
  const c = docs.applyQuote(s, schema.blockOfQuote.comparative, { insurer: 'BrightRock', number: '130000083', date: '04/12/2026', premium: 1600, lines: [HH(), DR(LUMP, null)] }, 'BrightRock - Quote - 130000083 - R1600.00 - 04.12.26 - (L Voss).pdf').quote;
  assert.ok(a && b && c);
  check.settleAll(s);
  const m = calc.lineVal(deathOf(c), 'life', 'monthly');
  assert.ok(!(calc.isNum(m) && m > 0), 'not guessed: ' + m);
  const tw = check.run(s, { ran: true }).problems.filter(x => x.id === 'death.twin');
  assert.strictEqual(tw.length, 1, JSON.stringify(tw.map(x => x.message)));
  assert.ok(/130000081/.test(tw[0].message) && /130000082/.test(tw[0].message), tw[0].message);
  assert.strictEqual(tw[0].severity, 'amber');
});

test('the quote\'s own figure always wins: a typed figure is never touched', () => {
  const { s, col } = setup();
  const l = deathOf(col); l.life.monthly = 2800; delete l.via['life.monthly']; l.typed = { 'life.monthly': true };
  check.settleAll(s);
  assert.strictEqual(calc.lineVal(deathOf(col), 'life', 'monthly'), 2800);
});

test('version 3.10.61 and tags 20261217f', () => {
  assert.ok(['3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const html = require('fs').readFileSync(APP + '/overview.html', 'utf8');
  ['ov-schema.js', 'ov-calc.js', 'ov-check.js', 'ov-docs.js'].forEach(f => assert.ok(html.indexOf(f + '?v=20261217f') >= 0 || (html.indexOf(f + '?v=20261218a') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)) || (html.indexOf(f + '?v=20261218b') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)) || (html.indexOf(f + '?v=20261218c') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)), f));
});
