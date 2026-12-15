'use strict';
/* Paul's QUOTE RULES (approved 12/12; standing rules every release must keep, docs/STATE.md), proved on ONE invented guard client (Lena Voss of tests/fixtures/lena-voss.js, review of December 2026, BrightRock
   policy 110000001; every number and figure made up). Tests only: no app change. WR Skills Fixes 1 asked for it after the Studio 3.10.25 release. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');

/* The guard client: her 2026 servicing quotes (from the fixture, 20/11/2026), and beside them everything the rules are about. */
function guard() {
  const s = LV.build(OV), pol = s.blocks.svShortfall.quotes[0].onPolicy;
  const add = (kind, o) => Object.assign(store.addQuote(s, kind), { insurer: 'BrightRock', onPolicy: pol }, o);
  const q = {
    fna25: Object.assign(store.addQuote(s, 'fna'), { insurer: 'BrightRock', number: '120000009', date: '15/10/2025', src: { file: 'BR FNA - 120000009 - 15.10.25.pdf' } }),
    sf25: add('svshortfall', { number: '120000001', date: '10/10/2025' }),
    rd25: add('svreduced', { number: '120000002', date: '10/10/2025' }),
    sfAmended: add('svshortfall', { number: '130000011', date: '28/11/2026', src: { file: 'BR Serv Shortfall - 130000011 - 28.11.26.pdf' } }),
    rdAmended: add('svreduced', { number: '130000012', date: '28/11/2026', src: { file: 'BR Serv Reduced - 130000012 - 28.11.26.pdf' } })
  };
  q.sf26 = calc.rawAll(s).filter(x => x.number === LV.CP.shortfall)[0]; q.sf26.src = { file: 'BR Serv Shortfall - 130000001 - 20.11.26.pdf' };
  q.rd26 = calc.rawAll(s).filter(x => x.number === LV.CP.reduced)[0]; q.rd26.src = { file: 'BR Serv Reduced - 130000002 - 20.11.26.pdf' };
  return { s, q };
}
const shown = (s, b) => calc.clientQuotes(s, b).map(x => x.number);

test('rule 1: only a 2025 FNA on file shows as the 2025 FNA under Needs (never hidden, never called this year\'s)', () => {
  const { s, q } = guard();
  assert.deepStrictEqual(shown(s, 'fna'), ['120000009']);
  assert.strictEqual(calc.quoteRole(s, q.fna25).role, 'background');
  assert.match(calc.earlierFna(s, 'fna').text, /^No 2026 FNA on file - the latest FNA is from 2025 \(15\/10\/2025\)$/);
});

test('rule 2 (changed by Studio 3.10.45, Paul 15/12 07:22): an amended 2026 set beside an earlier 2026 set: both show while the earlier files are in the folder; once they are gone only the newest set shows', () => {
  const { s, q } = guard();
  /* Studio 3.10.45 (Paul's rule 15/12 07:22: every recent quote in the folder is presented; the newest-only rule is gone) */ assert.ok(shown(s, 'svShortfall').indexOf('130000011') >= 0 && shown(s, 'svShortfall').length === 2); assert.ok(shown(s, 'svReduced').indexOf('130000012') >= 0 && shown(s, 'svReduced').length === 2);
  docs.goneQuotes(s, { 'BR Serv Shortfall - 130000011 - 28.11.26.pdf': true, 'BR Serv Reduced - 130000012 - 28.11.26.pdf': true });
  assert.ok(q.sf26.removed && q.rd26.removed, 'the earlier set whose files are gone is not shown');
  assert.ok(s.blocks.svShortfall.quotes.indexOf(q.sf26) >= 0, 'kept in the file');
  assert.deepStrictEqual(shown(s, 'svShortfall'), ['130000011']); assert.deepStrictEqual(shown(s, 'svReduced'), ['130000012']);
});

test('rule 3: a shortfall and a reduced quote of an earlier year are never shown (History, from an earlier review)', () => {
  const { s, q } = guard();
  [q.sf25, q.rd25].forEach(x => { assert.strictEqual(calc.quoteRole(s, x).role, 'history'); assert.match(calc.quoteRole(s, x).why, /From 2025, an earlier review/); });
  assert.ok(shown(s, 'svShortfall').indexOf('120000001') < 0 && shown(s, 'svReduced').indexOf('120000002') < 0);
});

test('rule 4: a counter offer from before this review is history: never tied to this review\'s quote on Load, untied on Open', () => {
  const { s, q } = guard();
  const pl = docs.counterPlan(s, [{ name: 'BR COL - 130000001 - 15.03.21.pdf', rel: ['BrightRock Personal Cover - ' + LV.POLICY, 'Counter Offer Letter', '2021'] }], {});
  assert.strictEqual(pl.plans.length, 0);
  const c = store.addCounterOffer(s, 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q.fna25), {});
  c.offer = Object.assign(c.offer || {}, { letter: 'Counter Offer Letter\\2021\\BR COL - 120000555 - 15.03.21.pdf', expires: '15/04/2021' }); c.date = '15/03/2021';
  check.settleAll(s);
  assert.strictEqual(calc.replacedBy(s, q.fna25), null); assert.ok(c.removed && c.oldCounterOf);
  assert.deepStrictEqual(shown(s, 'fna'), ['120000009'], 'the FNA shows itself');
});

test('rule 5: the newest document wins for a policy schedule, a group statement, an investment, a fund and other cover', () => {
  const pick = names => F.newestOf(names.map(n => ({ name: n, rel: [] }))).file.name;
  assert.strictEqual(pick(['BR Personal Cover - 110000001 - Policy Schedule - 01.02.21.pdf', 'BR Personal Cover - 110000001 - Policy Schedule - 05.06.25.pdf']), 'BR Personal Cover - 110000001 - Policy Schedule - 05.06.25.pdf');
  assert.strictEqual(pick(['Group Risk Benefits Statement - 01.03.24.pdf', 'Group Risk Benefits Statement - 01.03.26.pdf']), 'Group Risk Benefits Statement - 01.03.26.pdf');
  assert.strictEqual(pick(['Kestrel Invest Statement - 30.06.26.pdf', 'Kestrel Invest Statement - 30.11.26.pdf']), 'Kestrel Invest Statement - 30.11.26.pdf');
  assert.strictEqual(pick(['Hartwell Pension Fund Benefit Statement - 28.02.25.pdf', 'Hartwell Pension Fund Benefit Statement - 28.02.26.pdf']), 'Hartwell Pension Fund Benefit Statement - 28.02.26.pdf');
  assert.strictEqual(pick(['Capital Legacy Policy Schedule - 01.03.19.pdf', 'Capital Legacy Policy Schedule - 01.03.24.pdf']), 'Capital Legacy Policy Schedule - 01.03.24.pdf');
  assert.strictEqual(pick(['BR Personal Cover - 110000001 - Policy Schedule - 05.06.25.pdf', 'BR Personal Cover - 110000001 - Anniversary Letter - 01.02.26.pdf']), 'BR Personal Cover - 110000001 - Policy Schedule - 05.06.25.pdf', 'a newer letter is never a newer schedule');
});
