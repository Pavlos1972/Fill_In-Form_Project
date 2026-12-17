'use strict';
/* Client Overview Studio 3.10.58, the rule changed after WR Skills Fixes 1's retest (NOT PASSED on 49edc7f, Paul's yes 17/12 14:23): on the real file the Fact Find's bond BALANCE is lower than every quote's cover (the
   client covers extra), so cover = balance cannot be the test. A quote's generic debt line ('Bond', 'Home loan', 'Vehicle', 'Credit card') takes the Fact Find debt's description and bank when (a) exactly ONE Fact Find
   debt of that kind has the same monthly instalment, or (b) an earlier quote of this review already matched a line with the same cover and instalment to that debt; term and cover as printed; two candidates: no guess,
   one amber line (debt.twin). On the INVENTED client Lena Voss with invented figures (balance R900,000, cover R1,500,000, instalment R12,400). The tests marked so fail on 49edc7f (OV_APP = a copy of its app folder). */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const probs = s => check.run(s, { ran: true }).problems;
const HOME = { type: 'Home loan', prov: 'Absa', desc: 'Elmwood Home', bal: 'R 900 000.00', inst: 'R 12 400.00', term: '144 months', payer: 'Client' };
const debtLine = q => calc.activeLines(q).filter(l => l.type === 'debt')[0];
/* first = the FNA's own words ('Elmwood Home', 144 months) or, when firstName is given, that name; the two later quotes print 'Bond, Maximum term'; every quote covers R1,500,000 at R12,400 a month */
function client(debts, firstName) {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts = debts.map(d => ({ d: Object.assign({}, d) }));
  const s = LV.build(OV, ff), qs = calc.allQuotes(s).filter(q => debtLine(q));
  qs.forEach((q, i) => { const l = debtLine(q); delete l.docDebt; delete l.via; delete l.oldsrc; delete l.typed; l.bank = '';
    l.life.lump = 1500000; l.lsd.lump = 1500000; l.life.monthly = 12400; l.lsd.monthly = 12400;
    if (i === 0) { l.debt = firstName || 'Elmwood Home'; l.term = '144 months'; } else { l.debt = 'Bond'; l.term = 'Maximum term'; } });
  check.settleAll(s); return { s, qs };
}
const shown = (s, q) => { const r = calc.stdTable(q, s).rows.filter(x => x.type === 'debt')[0]; return { need: [r.need, r.sub].filter(Boolean).join(' '), bankNA: r.bankNA }; };

test('the real-file shape: Fact Find balance R900,000 LOWER than the quotes\' cover R1,500,000, same instalment: all three quotes show Elmwood Home (Absa); term and cover as printed (fails on 49edc7f)', () => {
  const { s, qs } = client([HOME]);
  assert.strictEqual(qs.length, 3);
  qs.forEach((q, i) => {
    const l = debtLine(q);
    assert.strictEqual(l.debt, 'Elmwood Home', q.number + ': the Fact Find\'s description');
    assert.strictEqual(l.bank, 'Absa', q.number + ': the Fact Find\'s bank');
    assert.strictEqual(calc.lineVal(l, 'life', 'lump'), 1500000, q.number + ': the cover as printed');
    if (i) { assert.strictEqual(l.term, 'Maximum term', q.number + ': the term as printed'); assert.strictEqual(l.docDebt, 'Bond'); }
    const t = shown(s, q); assert.match(t.need, /Elmwood Home/); assert.strictEqual(t.bankNA, false, q.number + ': no "Bank not known"');
  });
  assert.strictEqual(probs(s).filter(x => x.id === 'debt.twin').length, 0);
  const s2 = store.fromJSON(store.toJSON(s)); check.settleAll(s2);
  calc.allQuotes(s2).filter(q => debtLine(q)).forEach(q => { assert.strictEqual(debtLine(q).debt, 'Elmwood Home'); assert.strictEqual(debtLine(q).bank, 'Absa'); });
});

test('rule (a) alone: no quote names the place, the ONE Fact Find home loan with this instalment gives "Bond" its description and bank (fails on 49edc7f)', () => {
  const { qs } = client([HOME], 'Home loan');
  qs.forEach(q => { assert.strictEqual(debtLine(q).debt, 'Elmwood Home', q.number); assert.strictEqual(debtLine(q).bank, 'Absa', q.number); });
});

test('rule (a) by kind: a vehicle loan with the same instalment is not a bond; the bond line takes the one home loan (fails on 49edc7f)', () => {
  const car = { type: 'Vehicle finance', prov: 'Wesbank', desc: 'Family car', bal: 'R 300 000.00', inst: 'R 12 400.00', term: '60 months', payer: 'Client' };
  const { qs } = client([HOME, car], 'Home loan');
  qs.forEach(q => { assert.strictEqual(debtLine(q).debt, 'Elmwood Home', q.number); assert.strictEqual(debtLine(q).bank, 'Absa', q.number); });
});

test('rule (b): two Fact Find home loans with the same instalment, but the FNA matched its line (same cover and instalment) to Elmwood Home by its own name: the later "Bond" lines take Elmwood Home (fails on 49edc7f)', () => {
  const flat = { type: 'Home loan', prov: 'Nedbank', desc: 'Ridge Flat', bal: 'R 450 000.00', inst: 'R 12 400.00', term: '240 months', payer: 'Client' };
  const { s, qs } = client([HOME, flat]);
  qs.forEach(q => { assert.strictEqual(debtLine(q).debt, 'Elmwood Home', q.number); assert.strictEqual(debtLine(q).bank, 'Absa', q.number); });
  assert.strictEqual(probs(s).filter(x => x.id === 'debt.twin').length, 0);
});

test('two candidates and nothing to choose by: two home loans with this instalment and no quote naming either: no guess, "Bond" stays with no bank, one amber debt.twin line per line', () => {
  const flat = { type: 'Home loan', prov: 'Nedbank', desc: 'Ridge Flat', bal: 'R 450 000.00', inst: 'R 12 400.00', term: '240 months', payer: 'Client' };
  const { s, qs } = client([HOME, flat], 'Bond');
  qs.forEach(q => { assert.strictEqual(debtLine(q).debt, 'Bond', q.number); assert.ok(!String(debtLine(q).bank || '').trim(), q.number + ': no bank guessed'); });
  const tw = probs(s).filter(x => x.id === 'debt.twin');
  assert.strictEqual(tw.length, 3, 'one line for each quote'); tw.forEach(x => { assert.strictEqual(x.severity, 'amber'); assert.match(x.message, /2 Fact Find debts fit this line \(cover R1,500,000\.00, instalment R12,400\.00\): Elmwood Home \(Absa\), Ridge Flat \(Nedbank\)\. Not guessed/); });
});

test('guard: another instalment is not the debt: a "Bond" line at R9,900 a month stays as printed', () => {
  const { s, qs } = client([HOME], 'Bond');
  const l = debtLine(qs[1]); l.life.monthly = 9900; l.lsd.monthly = 9900; l.typed = { 'life.monthly': true, 'lsd.monthly': true }; delete l.via; delete l.docDebt; l.debt = 'Bond'; l.bank = '';
  check.settleAll(s); assert.strictEqual(debtLine(qs[1]).debt, 'Bond'); assert.ok(!String(debtLine(qs[1]).bank || '').trim());
});

test('guard: a current policy schedule\'s generic "Bond" line is never renamed or given the Fact Find\'s bank (3.10.24)', () => {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts = [{ d: Object.assign({}, HOME) }];
  const s = LV.build(OV, ff), pol = calc.active(s.blocks.policies.items).filter(it => debtLine(it))[0];
  if (!pol) return;
  const l = debtLine(pol); delete l.via; delete l.docDebt; l.debt = 'Bond'; l.bank = ''; l.life.lump = 1500000; l.life.monthly = 12400;
  check.settleAll(s); assert.strictEqual(debtLine(pol).debt, 'Bond'); assert.ok(!/Absa/.test(String(debtLine(pol).bank || '')));
});
