'use strict';
/* Client Overview Studio 3.10.6 (the Fix Skills chat, Paul's screenshots 09/12 on 3.10.5). INVENTED client Lena Voss, invented plan number and figures.
   (1) a Capital Legacy plan the Fact Find lists as a PERSONAL RISK row is never a personal risk policy: not on that page, not in Total covers or the total premium, no "waiting for schedule";
       it is merged into the Legacy protection plan under Medical aid, will & short-term; opening the file again does not bring it back.
   (2) the Will row carries the legacy plan's schedule buttons (the browser test t-overview-studio3106.js clicks them). Every test fails on 08d5f58 (3.10.5). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const clone = x => JSON.parse(JSON.stringify(x));

function ffWithLegacyRow() {
  const ff = clone(LV.FF);
  ff.l.risk.push({ d: { prov: 'Capital Legacy', spend: 'R 412.50', broker: 'Other broker', notes: '' } });
  return ff;
}
const isCL = it => /capital\s*legacy/i.test([it.insurer, it.product].join(' '));

test('(1) a Capital Legacy personal risk row of the Fact Find is not a personal risk policy and never in Total covers or the total premium', () => {
  const s = LV.build(OV, ffWithLegacyRow()); check.settleAll(s);
  assert.ok(!calc.policies(s).some(e => isCL(e.item)), 'not on Personal risk policies');
  assert.ok(!calc.businessPolicies(s).some(isCL), 'not under Business cover either');
  const base = LV.build(OV); check.settleAll(base);
  assert.deepStrictEqual(calc.policySummaryTotals(s), calc.policySummaryTotals(base), 'Total covers unchanged');
  assert.strictEqual(calc.policyTotals(s).premium.all, calc.policyTotals(base).premium.all, 'the total premium does not count the plan');
  const probs = check.run(s).problems.filter(p => p.block === 'policies' && /capital legacy/i.test(String(p.where || '') + ' ' + String(p.text || '')));
  assert.strictEqual(probs.length, 0, 'no policy check names the plan: ' + JSON.stringify(probs));
});

test('(1) the row is merged into the Legacy protection plan under Medical aid, will & short-term (empty boxes only)', () => {
  const s = LV.build(OV, ffWithLegacyRow()); check.settleAll(s);
  const lg = s.blocks.other.items.filter(i => i.key === 'legacy' && !i.removed)[0];
  assert.ok(lg, 'the legacy plan item');
  assert.strictEqual(lg.company, 'Capital Legacy');
  assert.strictEqual(lg.premium, 412.5);
});

test('(1) opening the saved file again and filling from the Fact Find again does not bring the plan back on Personal risk policies', () => {
  const s = LV.build(OV, ffWithLegacyRow()); check.settleAll(s);
  const t = store.toJSON(s), s2 = store.fromJSON(typeof t === 'string' ? t : JSON.stringify(t));
  check.settleAll(s2); store.fillFromFactFind(s2, JSON.stringify(ffWithLegacyRow()), LV.FILE); check.settleAll(s2);
  assert.ok(!calc.policies(s2).some(e => isCL(e.item)), 'still not on Personal risk policies');
});

test('(1) a file saved by 3.10.5 that already holds the Fact Find item for the plan shows it nowhere on Personal risk policies', () => {
  const s = LV.build(OV); check.settleAll(s);
  s.blocks.policies.items.push({ id: 'ff-risk-2', ffKey: 'risk:2', wr: false, insurer: 'Capital Legacy', product: '', policyNo: '', doc: null, broker: 'Other broker', premium: 412.5, lines: [], benefits: {}, st: 'ff', src: { kind: 'factfind' }, by: 'page', removed: false });
  assert.ok(!calc.policies(s).some(e => isCL(e.item)));
  assert.ok(calc.isLegacyItem({ insurer: 'Capital Legacy' }) && calc.isLegacyItem({ product: 'Legacy Protection Plan' }) && !calc.isLegacyItem({ insurer: 'BrightRock' }));
});

test('(2) the Will row draws the legacy plan\'s schedule buttons itself (no See more)', () => {
  const src = fs.readFileSync(path.join(APP, 'js/ov-ui.js'), 'utf8');
  assert.ok(/function legRowBtns\(lg\)/.test(src) && /legRowBtns\(r\.leg\)/.test(src), 'the row carries Upload / View / Remove policy schedule');
  assert.ok(/^3\.10\.(?:[6789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/.test(schema.pageVersion));
});
