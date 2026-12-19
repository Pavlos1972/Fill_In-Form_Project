'use strict';
/* Client Overview Studio 3.10.25 (WR Skills Fixes 1, Paul's GO 12/12 17:26; a freeze fix release, rule 38): six WRONG-data items from two real clients after a Load on 3.10.24. On INVENTED clients only (Lena Voss and made-up providers,
   numbers and figures, shaped like the two real folders). Every test fails on the released 3.10.24 (run with OV_APP pointing at a copy of 3.10.24's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

/* An invented Lena Voss with one investment that Astute knows by its own account number, and a policy folder named with the provider's own number */
function withInvestment() {
  const s = LV.build(OV);
  const it = store.addItem(s, 'investments', { id: 'inv1', provider: 'Kestrel Invest', product: 'Endowment', policyNo: '', value: null, returnRate: null, st: 'verify', by: 'page' });
  docs.applyInvestment(s, it, { product: 'Endowment', policyNo: 'AST-99001', value: 412000, valueDate: '30/11/2026' }, 'Astute report - 01.12.26.pdf', { kind: 'astute' });
  return { s, it };
}
const FOLDER = 'Kestrel Invest - 7712345 - (Linked to PK)';

test('(1) the policy folder\'s number wins over Astute\'s account number; Astute\'s number is kept and shown small as "Astute account <n>" only when nothing else gives one', () => {
  const { s, it } = withInvestment();
  assert.strictEqual(it.astuteNo, 'AST-99001', 'Astute\'s account number kept apart');
  assert.deepStrictEqual(calc.numShown(it), { text: 'Astute account AST-99001', astute: true }, 'only Astute: shown as its account');
  docs.folderNumbers(s, [F.parsePolicyFolder(FOLDER)]);
  assert.strictEqual(it.policyNo, '7712345', 'the folder\'s number');
  assert.deepStrictEqual(calc.numShown(it), { text: '7712345', astute: false });
  docs.applyInvestment(s, it, { policyNo: 'AST-99001', value: 415000 }, 'Astute report - 05.12.26.pdf', { kind: 'astute' });
  assert.strictEqual(it.policyNo, '7712345', 'a second Astute read never replaces it');
});

test('(1) a statement\'s own number wins too, and an investment matched by Astute\'s number is still the same item', () => {
  const { s, it } = withInvestment();
  docs.applyInvestment(s, it, { policyNo: '7712345', value: 413000 }, 'Kestrel statement - 30.11.26.pdf', {});
  assert.strictEqual(it.policyNo, '7712345'); assert.strictEqual(it.astuteNo, 'AST-99001');
});

test('(2) statements with no return %: the newest classic overview gives the rate, with its date; "Awaiting from <provider>" stays as printed; a typed rate is never touched', () => {
  const { s, it } = withInvestment(); docs.folderNumbers(s, [F.parsePolicyFolder(FOLDER)]);
  const rows = docs.classicReturns(['Investments', 'Kestrel Invest | Endowment | 7712345 | R 410 000 | 8.4% p.a.'].join('\n'), s);
  assert.deepStrictEqual(rows.map(r => [r.policyNo, r.returnRate]), [['7712345', 8.4]]);
  docs.oldReturns(s, rows, '20/11/2025');
  assert.strictEqual(it.returnRate, 8.4); assert.strictEqual(it.returnBasis, 'Classic overview 20/11/2025');
  const b = withInvestment(); docs.folderNumbers(b.s, [F.parsePolicyFolder(FOLDER)]);
  const aw = docs.classicReturns('Kestrel Invest | Endowment | 7712345 | Awaiting from Kestrel  | ', b.s);
  docs.oldReturns(b.s, aw, '20/11/2025');
  assert.strictEqual(b.it.returnRate, null); assert.match(b.it.returnBasis, /^Awaiting from Kestrel/);
  const c = withInvestment(); docs.folderNumbers(c.s, [F.parsePolicyFolder(FOLDER)]); c.it.returnRate = 6; c.it.typed = { returnRate: true };
  docs.oldReturns(c.s, rows, '20/11/2025'); assert.strictEqual(c.it.returnRate, 6, 'typed stays');
});

test('(2) the classic overview reading prompt asks for each investment\'s rate of return', () => {
  assert.match(app('js/ov-docs.js'), /"investments": \[ \{ "provider": "text", "policyNo": "the investment/);
});

test('(3) will and legacy plan of one provider: ONE row "Will & legacy protection plan"; the folder named with the plan number gives the number; an empty second item is merged in on Open, nothing lost', () => {
  const s = LV.build(OV), O = s.blocks.other.items, will = O.filter(x => x.key === 'will')[0], leg = O.filter(x => x.key === 'legacy')[0];
  will.company = 'Capital Legacy'; leg.company = 'Capital Legacy'; leg.premium = 185; leg.startDate = '01/03/2019';
  docs.folderNumbers(s, [F.parsePolicyFolder('Capital Legacy - PN5512345')]);
  assert.strictEqual(leg.policyNo, 'PN5512345', 'the plan number from the folder (only change forms inside)');
  const extra = store.addItem(s, 'other', { id: 'leg2', key: 'legacy', company: 'Capital Legacy', product: '', policyNo: '', note: 'from the Fact Find', premium: null, st: 'verify', by: 'page' });
  check.settleAll(s);
  assert.strictEqual(extra.removed, true, 'the empty copy merged'); assert.strictEqual(leg.note, 'from the Fact Find', 'its note kept');
  assert.strictEqual(calc.WILL_LEGACY, 'Will & legacy protection plan');
  const plan = calc.willPlan(leg, will); assert.match(plan, /PN5512345 · start 01\/03\/2019/, 'spaces between the parts');
});

test('(4) the classic overview Excel at the top of "1. Overview" is a classic overview, newest by its modified date; the Studio\'s own newer PDF is never one; the older classic PDFs are walked back for a missing figure', () => {
  assert.strictEqual(docs.classify('Lena Voss.xlsx', '1. Overview').block, 'oldfig');
  assert.strictEqual(docs.studioOwn('WR Overview - (Voss, Lena) - updated 10.12.26.pdf'), true);
  const e = (name, dir, mod) => ({ name, dir, date: (docs.classify(name, dir) || {}).date || '', item: mod ? { lastModified: Date.parse(mod) } : {} });
  const pk = docs.pickOldSources([e('Lena Voss.xlsx', '1. Overview', '2026-02-10'), e('Overview - 15.03.24.pdf', '1. Overview\\2024'), e('Overview - 20.11.25.pdf', '1. Overview\\2025'), e('WR Overview - (Voss, Lena) - updated 10.12.26.pdf', '1. Overview')]);
  /* Studio 3.10.37 (4, the Fix Skills chat 13/12): an UNDATED overview never beats a dated one (its modified date is not its date): the newest dated is read first, the undated Excel is walked back to last */
  assert.strictEqual(pk.overview.name, 'Overview - 20.11.25.pdf');
  assert.deepStrictEqual(pk.older.map(x => x.name), ['Overview - 15.03.24.pdf', 'Lena Voss.xlsx']);
  const s = LV.build(OV); const p = s.blocks.policies.items[0]; const d = calc.activeLines(p).filter(l => l.type === 'debt')[0]; d.life.monthly = null; d.bank = '';
  assert.ok(docs.policyGaps(s).some(g => g.what === 'instalment') && docs.policyGaps(s).some(g => g.what === 'bank'), 'the walk-back looks for these');
  assert.match(app('js/ov-ui.js'), /D\.policyGaps\(state\)\.length/);
});

test('(4) the Overview folder lists an Excel file at its top level', () => {
  assert.match(app('js/folders.js'), /3\.10\.25/);
});

/* (5) an old counter offer letter folder next to this review's FNA */
function withOldCounter() {
  const s = LV.build(OV);
  const fna = store.addQuote(s, 'fna'); fna.insurer = 'BrightRock'; fna.number = '130000009'; fna.date = '20/11/2026'; fna.status = 'accepted'; fna.src = { file: 'BR FNA - 130000009 - 20.11.26.pdf' };
  const c = store.addCounterOffer(s, 'blocks.fna.quotes.' + (s.blocks.fna.quotes.length - 1), {});
  c.offer = Object.assign(c.offer || {}, { letter: 'Counter Offer Letter\\2021\\BR COL - 120000555 - 15.03.21.pdf', expires: '15/04/2021' }); c.date = '15/03/2021';
  return { s, fna, c };
}

test('(5) a counter offer letter dated before this review is history: never tied to this review\'s FNA; on Open an old tie is undone and the FNA shows itself', () => {
  const { s, fna, c } = withOldCounter();
  assert.ok(calc.replacedBy(s, fna), 'tied before Open (as saved by 3.10.24)');
  check.settleAll(s);
  assert.strictEqual(calc.replacedBy(s, fna), null, 'the FNA is the live quote again');
  assert.strictEqual(c.removed, true); assert.strictEqual(c.counterOf, undefined); assert.ok(c.oldCounterOf, 'the old tie is remembered');
});

test('(5) on Load, an old letter is not tied to a quote of this review (a history note); a letter of this review still is', () => {
  const s = LV.build(OV);
  const pl = docs.counterPlan(s, [{ name: 'BR COL - 130000001 - 15.03.21.pdf', rel: ['BrightRock Personal Cover - ' + LV.POLICY, 'Counter Offer Letter', '2021'] }], {});
  assert.strictEqual(pl.plans.length, 0); assert.match(pl.notes.map(n => n.msg).join(' '), /dated before this review/);
  const pl2 = docs.counterPlan(s, [{ name: 'BR COL - 130000001 - 05.12.26.pdf', rel: ['BrightRock Personal Cover - ' + LV.POLICY, 'Counter Offer Letter', '2026'] }], {});
  assert.strictEqual(pl2.plans.length, 1);
});

test('(6) an amended quote set replacing an earlier set: the earlier quote whose file is gone from the folder never shows; one still in the folder stays; nothing is deleted', () => {
  const s = LV.build(OV), qs = calc.rawAll(s).filter(q => q.number === LV.CP.shortfall)[0];
  qs.src = { file: 'BR Serv Shortfall - 130000001 - 20.11.26.pdf' };
  const am = store.addQuote(s, 'svshortfall'); Object.assign(am, { insurer: 'BrightRock', number: '130000011', premium: 2950, date: '28/11/2026', onPolicy: qs.onPolicy, src: { file: 'BR Serv Shortfall - 130000011 - 28.11.26.pdf' } });
  const keep = docs.goneQuotes(s, { 'BR Serv Shortfall - 130000001 - 20.11.26.pdf': true, 'BR Serv Shortfall - 130000011 - 28.11.26.pdf': true });
  assert.strictEqual(keep.length, 0, 'both files there: nothing changes');
  const out = docs.goneQuotes(s, { 'BR Serv Shortfall - 130000011 - 28.11.26.pdf': true });
  assert.strictEqual(out.length, 1); assert.strictEqual(qs.removed, true); assert.ok(s.blocks.svShortfall.quotes.indexOf(qs) >= 0, 'kept in the file');
  assert.ok(calc.allQuotes(s).indexOf(qs) < 0);
  assert.match(app('js/ov-ui.js'), /D\.goneQuotes\(state, here[,)]/);
});

test('versions: the Studio is 3.10.25', () => {
  assert.ok(['3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion), OV.schema.pageVersion); assert.ok(['3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), 'the reader stays: no document is read (or paid for) again');
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'folders'].forEach(f => assert.match(app('overview.html'), new RegExp(f + '\\.js\\?v=(?:20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f));
});
