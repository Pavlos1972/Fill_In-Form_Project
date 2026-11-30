/* Client Overview Studio 2.4 (30 November, Paul's changes relayed at 12:47, approved on mock-ups): the unit tests of what has no screen. The quote table itself is guarded by tests/browser/t-overview-golden.js.
   (1) each section shows only its own quote and the FNA is always the LATEST one (one function, calc.shownQuotes, that the screen, the PDF, the Presentation, the shortfall and the checklist all ask); an FNA of an
   earlier review is still used and says so. Invented clients and numbers only. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.FF = { util: require('../app/js/util.js') };
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

const fresh = date => { const s = store.blank(); s.header.overviewDate = date || '05/01/2027'; return s; };
const fna = (s, no, date, kind) => { const q = store.addQuote(s, kind || 'fna'); q.number = no; q.date = date; q.premium = 1000; return q; };
const nums = qs => qs.map(q => q.number).join();

/* ---------- 1. the latest FNA ---------- */
test('only the latest FNA is shown: by its date; an undated one loses to a dated one; on the same date the one added last wins', () => {
  const s = fresh(); const a = fna(s, '100770001', '12/12/2025'), b = fna(s, '100770002', '03/02/2026'), c = fna(s, '100770003', '20/11/2024');
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770002', 'the newest date');
  assert.strictEqual(nums(calc.hiddenQuotes(s, 'fna')), '100770001,100770003', 'the others stay in the file but are not shown');
  const u = fna(s, '100770004', null); assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770002', 'an undated FNA loses to a dated one');
  const d = fna(s, '100770005', '03/02/2026'); assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770005', 'the same date: the one added last');
  assert.strictEqual(calc.quotes(s, 'fna').length, 5, 'nothing is deleted'); assert.strictEqual(JSON.parse(store.toJSON(s)).blocks.fna.quotes.length, 5, 'and all five are saved');
  const only = fresh(); fna(only, '100770006', null); assert.strictEqual(nums(calc.shownQuotes(only, 'fna')), '100770006', 'a lone undated FNA is shown');
});

test('a counter offer goes with its quote; the shortfall, the checklist and the menu count follow what is shown', () => {
  const s = fresh(); const old = fna(s, '100770011', '12/12/2025'), cur = fna(s, '100770012', '04/01/2027');
  const co = store.addQuote(s, 'fna'); co.number = '100770013'; co.counterOf = cur.id; co.date = '04/01/2027';
  const oc = store.addQuote(s, 'fna'); oc.number = '100770014'; oc.counterOf = old.id; oc.date = '12/12/2025';
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770012,100770013', 'the latest quote and its counter offer; the older quote and ITS counter offer are not shown');
  assert.strictEqual(calc.checklist(s).rows.fna.n, 2, 'the checklist counts what is shown');
  const line = q => { const l = q.lines.filter(x => x.type === 'household')[0]; l.life.lump = 900000; return q; };
  line(cur); old.lines.filter(x => x.type === 'household')[0].life.lump = 100000;
  assert.strictEqual(calc.shortfall(s).quote, cur, 'the shortfall is worked out from the latest FNA, never from an older one');
});

test('a servicing FNA: the latest of EACH policy it is tied to; the other blocks show every quote as before', () => {
  const s = fresh(); const a1 = fna(s, '100770021', '01/06/2026', 'svfna'), a2 = fna(s, '100770022', '01/09/2026', 'svfna'), b1 = fna(s, '100770023', '01/03/2026', 'svfna');
  a1.onPolicy = { id: 'p1', number: '900100200' }; a2.onPolicy = { id: 'p1', number: '900100200' }; b1.onPolicy = { id: 'p2', number: '900100300' };
  assert.strictEqual(nums(calc.shownQuotes(s, 'svFna')), '100770022,100770023', 'one for each policy, the newest of each');
  const r1 = fna(s, '100770024', '01/06/2026', 'reduced'), r2 = fna(s, '100770025', '01/09/2026', 'reduced');
  assert.strictEqual(nums(calc.shownQuotes(s, 'reduced')), '100770024,100770025', 'reduced quotes are not an FNA: every one is shown');
  const c1 = fna(s, '100770026', '01/06/2026', 'comparative'), c2 = fna(s, '100770027', '01/09/2026', 'comparative'); c1.insurer = 'Other Co'; c2.insurer = 'Other Co';
  assert.strictEqual(nums(calc.shownQuotes(s, 'comparative')), '100770026,100770027');
});

/* ---------- 2. an FNA of an earlier review ---------- */
test('an FNA dated in an earlier year than the overview is still used, says so, and the menu line says "<year> · earlier review"', () => {
  const s = fresh('05/01/2027'); const q = fna(s, '100770031', '12/12/2025');
  const e = calc.earlierOf(s, q); assert.deepStrictEqual([e.year, e.thisYear], [2025, 2027]);
  assert.strictEqual(e.text, '2025 FNA, from an earlier review - not redone in 2027'); assert.strictEqual(e.short, '2025 · earlier review');
  const row = calc.checklist(s).rows.fna; assert.strictEqual(row.n, 1, 'it still counts as loaded'); assert.strictEqual(row.text, '2025 · earlier review'); assert.strictEqual(row.earlier, true);
  assert.strictEqual(calc.earlierFna(s, 'fna').year, 2025);
  const t = fresh('05/01/2027'); const q2 = fna(t, '100770032', '04/01/2027'); assert.strictEqual(calc.earlierOf(t, q2), null, 'an FNA of this year says nothing'); assert.strictEqual(calc.checklist(t).rows.fna.earlier, false);
  assert.strictEqual(calc.earlierOf(t, fna(t, '100770033', null)), null, 'an undated FNA makes no claim');
  const rd = fna(fresh(), '100770034', '12/12/2025', 'reduced'); assert.strictEqual(calc.earlierOf(fresh(), rd), null, 'only an FNA carries the note');
});

test('the screen, the PDF and the Presentation all ask the one function; the note is drawn in all three', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js'), c = app('js/ov-calc.js');
  assert.ok(/live = calc\.shownQuotes\(state, b\.id\)/.test(ui) && /calc\.hiddenQuotes\(state, b\.id\)/.test(ui) && /calc\.earlierOf\(state, q\)/.test(ui), 'the screen');
  assert.ok(/qs = calc\.shownQuotes\(state, b\.id\)/.test(pdf) && /calc\.earlierOf\(state, q\)/.test(pdf), 'the PDF');
  assert.ok(/var qs = calc\.shownQuotes\(state\(\), b\.id\)/.test(pr) && /calc\.earlierOf\(state\(\), q\)/.test(pr), 'the Presentation');
  assert.ok(/shownQuotes\(state, 'fna'\)\.filter/.test(c), 'the shortfall');
});
