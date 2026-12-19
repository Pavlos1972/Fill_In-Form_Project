'use strict';
/* Fact Find 6.4 with Client Overview Studio 3.10.1 (Paul's GO 08/12 11:29, option A, relayed by the Fix Skills chat): the Capital Legacy (estate protection) plan is its OWN block on the
   Personal & group risk cover page, never a row of the personal risk list; its figures enter no total; voice routes a legacy plan there; the will at Capital Legacy with the block unanswered
   is an amber check; the Studio fills its Capital Legacy card from the block and its Save writes a newer schedule back. INVENTED clients and numbers only. Fails on the released Fact Find 6.3. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global.window || global;
const util = require(APP + '/js/util.js'); global.FF = global.FF || {}; global.FF.util = util;
const schema = require(APP + '/js/schema.js'), calc = require(APP + '/js/calc.js'), store = require(APP + '/js/store.js'), validate = require(APP + '/js/validate.js');
require(APP + '/js/tax.js'); require(APP + '/js/summary.js'); require(APP + '/js/actions.js'); require(APP + '/js/worked.js');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
const set = (s, id, v) => store.setField(s, id, v);
const IDS = ['has_legacy', 'leg_prov', 'leg_no', 'leg_prod', 'leg_start', 'leg_prem', 'leg_val', 'leg_broker', 'n_legacy'];

function ffClient(withPlan) {
  const s = store.blank();
  set(s, 'fname', 'Daniel'); set(s, 'sname', 'Marsh'); set(s, 'date', '01/12/2026'); set(s, 'gross', 'R 50 000.00'); set(s, 'net', 'R 38 000.00'); set(s, 'exp', 'R 30 000.00');
  set(s, 'has_risk', 'Yes'); store.addRow(s, 'risk', { prov: 'BrightRock', spend: 'R 2 300.00' });
  if (withPlan) { set(s, 'has_legacy', 'Yes'); set(s, 'leg_no', 'PN90001234'); set(s, 'leg_prod', 'Platinum Legacy Protection Plan'); set(s, 'leg_start', '01/03/2023'); set(s, 'leg_prem', 'R 612.40'); set(s, 'leg_val', 'R 590 000.00'); }
  return s;
}

test('6.4: the Estate protection (Capital Legacy) block is its own block after the personal risk list, with new ids only; details only when Yes', () => {
  assert.match(schema.version, /^6\.([45678]|7\.[12]|8\.1)$/); assert.strictEqual(require(APP + '/js/build.js').BUILD, schema.version);          // 6.4, or 6.5 which followed it
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.ok(app(f).includes('<meta name="wr-build" content="' + schema.version + '">'), f));
  /* 6.6 (Paul 09/12 12:38): the block moved, with the same ids, to Medical, will & short-term, after the Will and before Short-term insurance */
  const blocks = schema.sections.find(x => x.id === 'other').blocks, i = blocks.findIndex(b => b.title === 'Estate protection (Capital Legacy)');
  assert.ok(i === blocks.findIndex(b => b.title === 'Will') + 1 && i + 1 === blocks.findIndex(b => b.title === 'Short-term insurance'), 'after the Will, before Short-term insurance');
  assert.ok(!schema.sections.find(x => x.id === 'cover').blocks.some(b => b.title === 'Estate protection (Capital Legacy)'), 'gone from the risk page');
  assert.deepStrictEqual(blocks[i].fields.map(f => f.id), IDS);
  assert.ok(!schema.lists.risk.cols.some(c => /legacy/i.test(c.k)), 'not a column of the personal risk list');
  assert.deepStrictEqual(schema.fieldsById.has_legacy.o, ['Yes', 'No', 'Not sure']);
  assert.deepStrictEqual(schema.fieldsById.leg_broker.o, schema.fieldsById.will_broker.o, 'the same broker choices');
  assert.strictEqual(schema.fieldsById.leg_prov.preset, 'Capital Legacy'); assert.ok(schema.fieldsById.leg_start.cal);
  const s = store.blank(), ctx = () => store.ctxFor(s), shown = id => calc.showIf(schema.fieldsById[id].cond, ctx());
  assert.ok(!shown('leg_no')); set(s, 'has_legacy', 'Not sure'); assert.ok(!shown('leg_no')); set(s, 'has_legacy', 'Yes'); assert.ok(shown('leg_no') && shown('leg_prem'));
});

test('6.4: its figures enter no total: take-home, expenses, risk spend and the worked block are the same with and without the plan', () => {
  const a = ffClient(false), b = ffClient(true), wa = JSON.parse(store.toJSON(a)).worked, wb = JSON.parse(store.toJSON(b)).worked;
  delete wa.at; delete wb.at;
  assert.deepStrictEqual(wb, wa, 'the worked block (every figure the form works out) is unchanged');
  assert.ok(!/leg_/.test(app('js/calc.js')) && !/leg_/.test(app('js/actions.js')) && !/leg_/.test(app('js/autoprio.js')) && !/leg_/.test(app('js/summary.js')), 'no sum, Priority, action point or quote request reads it');
});

test('6.4: the will held at Capital Legacy with the block unanswered is an amber check that suggests asking', () => {
  const s = ffClient(false); set(s, 'will', 'Yes'); set(s, 'will_where', 'Capital Legacy');
  const w = () => validate.check(store.ctxFor(s)).filter(x => x.id === 'has_legacy');
  assert.strictEqual(w().length, 1); assert.match(w()[0].msg, /Capital Legacy/);
  set(s, 'has_legacy', 'No'); assert.strictEqual(w().length, 0, 'answered: no check');
});

test('6.4: voice routes a legacy plan to the block, never the personal risk list', () => {
  const ui = app('js/ui.js'), v = app('js/voice.js'), ai = app('js/voice-ai.js');
  assert.ok(/var LEGACY_RE = /.test(ui) && /function vmToLegacy\(values\)/.test(ui) && /nr\.list === 'legacy'/.test(ui), 'a risk row naming Capital Legacy goes to the block');
  const re = new Function(ui.match(/var LEGACY_RE = ([^;]+);/)[0] + '; return LEGACY_RE;')();
  ['Capital Legacy', 'a legacy plan', 'legacy protection', 'the executor\'s fees cover'].forEach(t => assert.ok(re.test(t), t));
  assert.ok(!re.test('Discovery life plan'), 'a life plan stays personal risk');
  assert.ok(/has_legacy: \[/.test(v), 'the page\'s own voice words'); assert.ok(/A Capital Legacy plan .* is NEVER a list row/.test(ai), 'Claude is told');
});

test('6.4: the Studio fills its Capital Legacy card from the block; a newer plan schedule is written back (number, start, premium, plan value, one From Overview note)', () => {
  const ff = clone(DM.FF);
  Object.assign(ff.f, { has_legacy: { v: 'Yes', st: 'confirmed' }, leg_prov: { v: 'Capital Legacy', st: 'preset' }, leg_no: { v: 'PN90001234', st: 'confirmed' }, leg_prod: { v: 'Platinum Legacy Protection Plan', st: 'confirmed' }, leg_start: { v: '01/03/2023', st: 'confirmed' }, leg_prem: { v: 'R 600.00', st: 'heard' }, leg_val: { v: 'R 580 000.00', st: 'heard' } });
  const s = DM.build(OV); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json'); OV.check.settleAll(s);
  const c = OV.calc.legacyCard(s);
  assert.ok(c, 'the card shows from the Fact Find'); assert.strictEqual(c.item.policyNo, 'PN90001234'); assert.strictEqual(c.premium, 600); assert.strictEqual(c.planValue, 580000);
  const plain = DM.build(OV); OV.check.settleAll(plain);
  assert.deepStrictEqual(OV.calc.policyTotals(s), OV.calc.policyTotals(plain), 'never in the personal totals');
  const it = s.blocks.other.items.filter(x => x.key === 'legacy')[0];
  OV.docs.applyOther(s, it, { insurer: 'Capital Legacy', product: 'Platinum Legacy Protection Plan', policyNo: 'PN90001234', doc: '01/03/2023', scheduleDate: '05/12/2026', premium: 612.4, plan: [{ name: 'Immediate Liquidity', amount: 250000 }], planValue: 590000 }, 'CL PS - PN90001234 - 05.12.26 - (D Marsh).pdf');
  const r = OV.store.ffWriteBack(s, JSON.stringify(ff), '08/12/2026'), j = JSON.parse(r.text);
  assert.strictEqual(j.f.leg_prem.v, 'R 612.40'); assert.strictEqual(j.f.leg_val.v, 'R 590 000.00'); assert.strictEqual(j.f.leg_prem.st, 'verify');
  assert.match(j.f.n_legacy.v, /^From Overview 08\/12: plan number PN90001234; start 01\/03\/2023; premium R612\.40; plan value R590,000\.00 \(Schedule 05\/12\/2026\)\.$/);
  assert.ok(!j.l.risk.some(r0 => /legacy/i.test(JSON.stringify(r0.d))), 'never a personal risk row');
  const again = OV.store.ffWriteBack(s, r.text, '09/12/2026'); assert.strictEqual(again.text, null, 'written once');
});
