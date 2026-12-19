'use strict';
/* Client Overview Studio 3.10.54, QUOTES IN DATE ORDER (WR Skills Fixes 1, Paul's word 16/12 16:38; rule 50): 'it needs to be done in order of date. The oldest date first, then the second oldest date, and then the third oldest
   date... the most recent date must be at the bottom so that there's a nice order of progression'. Every quote list oldest first, newest last, by the quote's own date; servicing grouped by policy, date order inside each group;
   the same date: the lower CP / quote number first; undated last; display order only (no status, acceptance, total, saved key or figure changes; the saved file keeps its own order until Paul saves).
   INVENTED client (Sam Sample), numbers and figures only. Every test fails on the released 3.10.53 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const P1 = '701234567', P2 = '702345678';
function sam() {
  const s = store.blank(); s.header.overviewDate = '15/12/2026'; s.header.meetingDate = '15/11/2026'; s.header.name = 'Sam Sample';
  const pol = no => store.addItem(s, 'policies', { id: 'pol-' + no, insurer: 'BrightRock', product: 'Life Cover', policyNo: no, lines: [], src: { kind: 'schedule', file: 'BR Policy Schedule - ' + no + '.pdf' } });
  const a = pol(P1), b = pol(P2);
  const mk = (kind, p, no, prem, date) => { const q = store.addQuote(s, kind); Object.assign(q, { insurer: 'BrightRock', number: no, premium: prem, date, onPolicy: { id: p.id, insurer: 'BrightRock', number: p.policyNo } }); return q; };
  /* policy 1: a signed reduced quote 20/11, a reduced quote 01/12 and a further one 11/12, STORED as 01/12, 11/12, 20/11 */
  const q2 = mk('svreduced', a, '311000002', 2380, '01/12/2026'), q3 = mk('svreduced', a, '311000003', 2360, '11/12/2026'), q1 = mk('svreduced', a, '311000001', 2400, '20/11/2026');
  q1.status = 'accepted'; q1.statusBy = 'signed';
  /* policy 2: stored newest first; two on the same date (the higher number stored first); an increase quote on 26/11 in another block */
  const r3 = mk('svreduced', b, '322000009', 1890, '09/12/2026'), r2b = mk('svreduced', b, '322000005', 1910, '03/12/2026'), r2a = mk('svreduced', b, '322000004', 1920, '03/12/2026');
  const r1 = mk('svincrease', b, '322000001', 2100, '26/11/2026');
  /* new policy quotes: one undated stored first, then 10/12, then 02/12 (two blocks) */
  const nu = store.addQuote(s, 'reduced'); Object.assign(nu, { insurer: 'BrightRock', number: '333000099', premium: 900, date: '' });
  const n2 = store.addQuote(s, 'reduced'); Object.assign(n2, { insurer: 'BrightRock', number: '333000002', premium: 950, date: '10/12/2026' });
  const n1 = store.addQuote(s, 'comparative'); Object.assign(n1, { insurer: 'Other Life', number: '333000001', premium: 990, date: '02/12/2026' });
  return { s, a, b, q1, q2, q3, r1, r2a, r2b, r3, nu, n1, n2 };
}
const nums = l => l.map(q => q.number).join(',');
const dates = l => l.map(q => q.date || '-').join(',');

test('(1, 4) one policy: shown 20/11, 01/12, 11/12 (stored 01/12, 11/12, 20/11); the same date: the lower number first; undated last', () => {
  const x = sam();
  assert.strictEqual(dates(calc.reviewQuotes(x.s, 'svReduced').filter(q => q.onPolicy.number === P1)), '20/11/2026,01/12/2026,11/12/2026');
  assert.strictEqual(nums(calc.reviewQuotes(x.s, 'svReduced').filter(q => q.onPolicy.number === P2)), '322000004,322000005,322000009', 'the same date 03/12: 322000004 before 322000005');
  assert.strictEqual(nums(calc.reviewQuotes(x.s, 'reduced')), '333000002,333000099', 'the undated quote last');
});

test('(1) investment proposals: oldest first', () => {
  const x = sam(), it = d => { const p = store.newProposed(); Object.assign(p, { type: 'Retirement annuity', provider: 'Example Invest', quote: 'Q' + d.replace(/\D/g, ''), date: d, monthly: 1000, st: 'verify', src: { kind: 'quote', file: 'Example Invest Quote ' + d.replace(/\D/g, '') + '.pdf' } }); x.s.blocks.proposed.items.push(p); return p; };
  it('12/12/2026'); it('28/11/2026'); it('05/12/2026');
  assert.strictEqual(calc.shownProposed(x.s).map(p => p.date).join(','), '28/11/2026,05/12/2026,12/12/2026');
});

test('(5) a counter offer chain stays behind its quote, in its own order (signed, COL, Reduced COL), and the root takes its place by date', () => {
  const x = sam();
  const col = store.addQuote(x.s, 'svreduced'); Object.assign(col, { insurer: 'BrightRock', number: '311000010', premium: 2500, date: '05/12/2026', counterOf: x.q1.id, onPolicy: Object.assign({}, x.q2.onPolicy) });
  const red = store.addQuote(x.s, 'svreduced'); Object.assign(red, { insurer: 'BrightRock', number: '311000011', premium: 2450, date: '08/12/2026', counterOf: x.q1.id, reducedFrom: col.id, onPolicy: Object.assign({}, x.q2.onPolicy) });
  const all = calc.shownQuotes(x.s, 'svReduced').filter(q => q.onPolicy.number === P1);
  assert.strictEqual(nums(all), '311000001,311000010,311000011,311000002,311000003', 'the signed quote of 20/11, its COL and Reduced COL, then 01/12 and 11/12');
  assert.deepStrictEqual(calc.clientChain(x.s, x.q1).map(q => q.number), ['311000001', '311000010', '311000011']);
});

test('(6) display order only: the saved file keeps its order, every status and figure the same, the checks the same', () => {
  const x = sam(), before = JSON.stringify(x.s.blocks.svReduced.quotes.map(q => [q.number, q.status, q.premium]));
  const st = calc.reviewQuotes(x.s, 'svReduced').map(q => [q.number, q.status]);
  assert.strictEqual(nums(calc.reviewQuotes(x.s, 'svReduced').filter(q => q.onPolicy.number === P1)), '311000001,311000002,311000003', 'shown in date order');
  assert.strictEqual(JSON.stringify(x.s.blocks.svReduced.quotes.map(q => [q.number, q.status, q.premium])), before, 'the stored quotes untouched');
  const saved = JSON.parse(store.toJSON(x.s));
  assert.deepStrictEqual(saved.blocks.svReduced.quotes.map(q => q.number), ['311000002', '311000003', '311000001', '322000009', '322000005', '322000004'], 'the saved file keeps the stored order');
  assert.strictEqual(st.filter(r => r[0] === '311000001')[0][1], 'accepted', 'the signed quote stays Accepted');
  assert.ok(Array.isArray(check.run(x.s).problems));
});

test('(3) the Studio, the PDF and the Presentation all draw from the one date order', () => {
  assert.ok(/function byDate\(/.test(app('js/ov-calc.js')), 'calc.byDate');
  assert.ok(/calc\.byDate\(out\)/.test(app('js/ov-pdf.js')) && /calc\.byDate\(g\.qs\)/.test(app('js/ov-pdf.js')), 'the PDF: new policy quotes and each servicing policy group');
  assert.ok(/e\.quotes = calc\.byDate\(e\.quotes/.test(app('js/ov-ui.js')) && /return calc\.byDate\(out, function \(x\) \{ return x\.q; \}\)/.test(app('js/ov-ui.js')), 'the Studio: each servicing group and the new policy quotes');
  assert.ok(/var roots = calc\.byDate\(/.test(app('js/ov-present.js')), 'the Presentation: the quote tabs in date order');
});

test('version 3.10.54, the layout stays 0.1, no saved key; the changed scripts carry the new tag 20261216e', () => {
  assert.ok(['3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion || OV.schema.PAGE_VERSION));
  assert.strictEqual(OV.schema.VERSION || OV.schema.version || '0.1', '0.1');
  const h = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(n => assert.ok((h.indexOf('js/' + n + '.js?v=20261216e') >= 0 || (h.indexOf('js/' + n + '.js?v=20261216f') >= 0 || (h.indexOf('js/' + n + '.js?v=20261216g') >= 0 || h.indexOf('js/' + n + '.js?v=20261217a') >= 0 || h.indexOf('js/' + n + '.js?v=20261217b') >= 0 || h.indexOf('js/' + n + '.js?v=20261217c') >= 0 || h.indexOf('js/' + n + '.js?v=20261217d') >= 0 || h.indexOf('js/' + n + '.js?v=20261217e') >= 0 || h.indexOf('js/' + n + '.js?v=20261217f') >= 0 || (h.indexOf('js/' + n + '.js?v=20261218a') >= 0 || (h.indexOf('js/' + n + '.js?v=20261219a') >= 0 || h.indexOf('js/' + n + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + n + '.js?v=20261218b') >= 0 || (h.indexOf('js/' + n + '.js?v=20261219a') >= 0 || h.indexOf('js/' + n + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + n + '.js?v=20261218c') >= 0 || (h.indexOf('js/' + n + '.js?v=20261219a') >= 0 || h.indexOf('js/' + n + '.js?v=20261219b') >= 0))))), n));
});
