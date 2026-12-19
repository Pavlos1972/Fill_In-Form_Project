'use strict';
/* Client Overview Studio 3.10.58 (WR Skills Fixes 1, Paul's GO 17/12 13:53; a freeze fix, WRONG data): the FNA and the first reduced quote showed a debt with the Fact Find's description and bank; two later reduced
   quotes printed the SAME debt in generic words ('Bond') over another term ('Maximum term') and showed 'Bond / Bank not known'. A quote debt line whose cover lump sum AND monthly instalment equal exactly ONE current
   Fact Find debt is that debt (its description and bank); the printed term stays; two Fact Find debts with the same figures: no guess, one amber Checks line. On the INVENTED client Lena Voss with invented figures.
   Every test fails on the released 3.10.57 (run with OV_APP pointing at a copy of 3.10.57's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const probs = s => check.run(s, { ran: true }).problems;
const HOME = { type: 'Home loan', prov: 'Absa', desc: 'Elmwood Home', bal: 'R 1 250 000.00', inst: 'R 12 400.00', term: '144 months', payer: 'Client' };
const debtLine = q => calc.activeLines(q).filter(l => l.type === 'debt')[0];
/* the FNA-like first quote prints the Fact Find's own words and term; the two later reduced quotes print 'Bond' over another term, the same cover and instalment */
function client(later, extra) {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts = [{ d: Object.assign({}, HOME) }].concat((extra || []).map(d => ({ d })));
  const s = LV.build(OV, ff), qs = calc.allQuotes(s).filter(q => debtLine(q));
  qs.forEach((q, i) => { const l = debtLine(q); delete l.docDebt; delete l.via; delete l.oldsrc; l.bank = ''; l.life.monthly = 12400; l.lsd.monthly = 12400;
    if (i === 0) { l.debt = 'Elmwood Home'; l.term = '144 months'; } else { l.debt = 'Bond'; l.term = later; } });
  check.settleAll(s); return { s, qs };
}
const shown = (s, q) => { const r = calc.stdTable(q, s).rows.filter(x => x.type === 'debt')[0]; return { need: [r.need, r.sub].filter(Boolean).join(' '), bankNA: r.bankNA }; };

['Maximum term (to age 70)', 'To age 65', 'Maximum term'].forEach(term => {
  test((term === 'Maximum term' ? '(guard: already right on 3.10.57, the term has no figure) ' : '') + 'every quote shows the Fact Find\'s description and bank: the later quotes print "Bond, ' + term + '" with the same cover and instalment', () => {
    const { s, qs } = client(term);
    assert.strictEqual(qs.length, 3, 'the FNA-like quote and two later ones');
    qs.forEach((q, i) => { const l = debtLine(q);
      assert.strictEqual(l.debt, 'Elmwood Home', q.number + ': the Fact Find\'s description'); assert.strictEqual(l.bank, 'Absa', q.number + ': the Fact Find\'s bank');
      assert.strictEqual(l.term, i ? term : '144 months', q.number + ': the term as the quote prints it');
      const t = shown(s, q); assert.match(t.need, /Elmwood Home/, 'the table (Studio, PDF, Presentation) shows it'); assert.strictEqual(t.bankNA, false, 'never "Bank not known"'); });
    assert.ok(!probs(s).some(x => x.id === 'debt.twin'));
  });
});

test('stable: settled again (a reopened file, a second Load) the later quotes keep the Fact Find\'s debt; the printed "Bond" is kept in docDebt', () => {
  const { s, qs } = client('Maximum term (to age 70)');
  const j = store.toJSON(s), s2 = store.fromJSON(typeof j === 'string' ? j : JSON.stringify(j)); check.settleAll(s2); check.settleAll(s2);
  calc.allQuotes(s2).filter(q => debtLine(q)).forEach(q => { assert.strictEqual(debtLine(q).debt, 'Elmwood Home'); assert.strictEqual(debtLine(q).bank, 'Absa'); });
  assert.strictEqual(debtLine(qs[1]).docDebt, 'Bond', 'what the quote printed, named in Checks only');
});

test('two Fact Find debts with the same cover and instalment: no guess (the line keeps "Bond", no bank) and one amber Checks line per such line', () => {
  const { s, qs } = client('Maximum term (to age 70)', [{ type: 'Home loan', prov: 'Nedbank', desc: 'Ridge Flat', bal: 'R 1 250 000.00', inst: 'R 12 400.00', term: '144 months', payer: 'Client' }]);
  [qs[1], qs[2]].forEach(q => { const l = debtLine(q); assert.strictEqual(l.debt, 'Bond', q.number); assert.ok(!String(l.bank || '').trim(), q.number + ': no bank guessed'); });
  const tw = probs(s).filter(x => x.id === 'debt.twin');
  assert.strictEqual(tw.length, 2, 'one line for each later quote'); tw.forEach(x => { assert.strictEqual(x.severity, 'amber'); assert.match(x.message, /2 Fact Find debts fit this line \(cover R1,250,000\.00, instalment R12,400\.00\): Elmwood Home \(Absa\), Ridge Flat \(Nedbank\)\. Not guessed/); });
});

test('the cover alone is not enough: a "Bond" line with the same cover but another instalment and term stays as printed', () => {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts = [{ d: Object.assign({}, HOME) }];
  const s = LV.build(OV, ff), q = calc.allQuotes(s).filter(x => debtLine(x))[1], l = debtLine(q);
  delete l.docDebt; delete l.via; delete l.oldsrc; l.bank = ''; l.debt = 'Bond'; l.term = 'To age 65'; l.life.monthly = 9900; l.lsd.monthly = 9900; l.typed = { 'life.monthly': true, 'lsd.monthly': true };
  check.settleAll(s); assert.strictEqual(debtLine(q).debt, 'Bond');
});

test('guard: a quote naming its own place ("House - Hilltop") over another term is not taken for the Fact Find\'s debt (it may be a new bond, 3.10.24)', () => {
  const { s, qs } = client('Maximum term (to age 70)'); const l = debtLine(qs[1]);
  l.debt = 'House - Hilltop'; l.term = '300 months'; l.bank = ''; delete l.docDebt; delete l.via; check.settleAll(s);
  assert.strictEqual(debtLine(qs[1]).debt, 'House - Hilltop');
});

test('guard: a current policy schedule keeps its printed debt ("Bond"), never the current Fact Find\'s name or bank (3.10.24 item 1)', () => {
  const { s } = client('Maximum term (to age 70)'); const pol = s.blocks.policies.items.filter(i => !i.removed && i.policyNo === LV.POLICY)[0], l = debtLine(pol);
  l.debt = 'Bond'; l.term = 'To age 65'; l.bank = ''; l.life.monthly = 12400; delete l.via; delete l.docDebt; check.settleAll(s);
  assert.strictEqual(debtLine(pol).debt, 'Bond'); assert.notStrictEqual(debtLine(pol).bank, 'Absa');
});

test('the page says 3.10.58', () => {
  assert.match(require('fs').readFileSync(path.join(APP, 'js/ov-schema.js'), 'utf8'), /PAGE_VERSION = '3\.10\.(?:5[89]|6[01234567])'/);
});
