'use strict';
/* Fact Find 6.5 (Paul 09/12 11:58, relayed by the Fix Skills chat): a Capital Legacy legacy protection plan is NEVER a row of Existing personal risk policies. A file that holds
   one there (a Fact Find saved before 6.5, or a file a skill wrote) moves it ONCE into the Estate protection (Capital Legacy) boxes when it opens: the boxes are filled amber,
   nothing typed by Paul is overwritten (a clash is amber with both values), the row leaves the list (the risk spend total drops by its premium), the move is in the history;
   a second open changes nothing. INVENTED client and numbers only. Fails on the released Fact Find 6.4. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global.window || global;
const util = require(APP + '/js/util.js'); global.FF = global.FF || {}; global.FF.util = util;
const schema = require(APP + '/js/schema.js'), calc = require(APP + '/js/calc.js'), store = require(APP + '/js/store.js');
global.FF.review = require(APP + '/js/review.js');
require(APP + '/js/tax.js'); require(APP + '/js/summary.js'); require(APP + '/js/actions.js'); require(APP + '/js/worked.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const set = (s, id, v) => store.setField(s, id, v);

/* A Fact Find as 6.4 saved it: a BrightRock policy and a Capital Legacy plan in the personal risk list. */
function oldFile(extra) {
  const s = store.blank();
  set(s, 'fname', 'Lena'); set(s, 'sname', 'Voss'); set(s, 'date', '01/12/2026');
  set(s, 'has_risk', 'Yes');
  store.addRow(s, 'risk', { prov: 'BrightRock', spend: 'R 2 300.00', broker: 'Paul K' });
  store.addRow(s, 'risk', { prov: 'Capital Legacy', spend: 'R 640.00', broker: 'Other broker', notes: 'Platinum Legacy Protection Plan PN90004321' });
  if (extra) extra(s);
  const j = JSON.parse(store.toJSON(s)); j.schema = '6.4';
  return JSON.stringify(j);
}
const riskTotal = j => { const t = (j.worked.totals.lists.risk || []).find(x => x.col === 'spend'); return t ? util.num(t.value) : 0; };

test('6.5: opening a file with a Capital Legacy row moves it to the legacy boxes and out of the risk list', () => {
  const before = JSON.parse(oldFile());
  assert.strictEqual(riskTotal(before), 2940, 'the 6.4 file counted the plan in the risk spend');
  const s = store.fromJSON(oldFile());
  assert.deepStrictEqual(s.l.risk.map(r => r.d.prov), ['BrightRock'], 'only the BrightRock policy is left');
  assert.deepStrictEqual({ has: s.f.has_legacy.v, prov: s.f.leg_prov.v, no: s.f.leg_no.v, prem: s.f.leg_prem.v, broker: s.f.leg_broker.v }, { has: 'Yes', prov: 'Capital Legacy', no: 'PN90004321', prem: 'R 640.00', broker: 'Other broker' });
  ['has_legacy', 'leg_prov', 'leg_no', 'leg_prem'].forEach(id => assert.strictEqual(s.f[id].st, 'verify', id + ' is amber'));
  assert.match(s.f.n_legacy.v, /From the personal risk list: Platinum Legacy Protection Plan PN90004321/);
  assert.ok(s.history.some(h => /Moved the Capital Legacy plan from Existing personal risk policies/.test(h.what)), 'the move is in the history');
  const after = JSON.parse(store.toJSON(s));
  assert.strictEqual(riskTotal(after), 2300, 'the risk spend total dropped by the plan premium');
});

test('6.5: a second open changes nothing', () => {
  const once = store.toJSON(store.fromJSON(oldFile()));
  const twice = store.fromJSON(once), j1 = JSON.parse(once), j2 = JSON.parse(store.toJSON(twice));
  assert.deepStrictEqual(j2.l.risk, j1.l.risk); assert.deepStrictEqual(j2.f, j1.f);
  assert.strictEqual(j2.history.filter(h => /Moved the Capital Legacy plan/.test(h.what)).length, 1, 'told once');
});

test('6.5: a value Paul typed is never overwritten: a clash is amber and both values are shown', () => {
  const s = store.fromJSON(oldFile(x => { set(x, 'has_legacy', 'Yes'); set(x, 'leg_prem', 'R 655.00'); }));
  assert.strictEqual(s.f.leg_prem.v, 'R 655.00'); assert.strictEqual(s.f.leg_prem.st, 'verify');
  assert.match(s.f.n_legacy.v, /Monthly premium in the personal risk list: R 640\.00 \(the box holds R 655\.00\)/);
  assert.strictEqual(s.l.risk.length, 1);
});

test('6.5: a plain life policy stays; the only row being the plan turns Personal risk cover amber', () => {
  const s = store.blank(); set(s, 'has_risk', 'Yes');
  store.addRow(s, 'risk', { prov: 'Liberty', spend: 'R 900.00', notes: 'Life cover only' });
  assert.deepStrictEqual(store.legacyFromRisk(s, 'test'), []); assert.strictEqual(s.l.risk.length, 1);
  const t = store.blank(); set(t, 'has_risk', 'Yes'); store.addRow(t, 'risk', { notes: 'Capital Legacy legacy protection plan', spend: 'R 400.00' });
  assert.strictEqual(store.legacyFromRisk(t, 'test').length, 1); assert.strictEqual(t.l.risk.length, 0);
  assert.deepStrictEqual(t.f.has_risk, { v: 'Yes', st: 'verify' }, 'the answer stays, amber');
});

test('6.5: typing and voice move a Capital Legacy row too; the version and tags', () => {
  const ui = app('js/ui.js');
  assert.match(ui, /key === 'risk' && \(k === 'prov' \|\| k === 'notes'\) && riskLegacyMove\('typed'\)/);
  assert.match(ui, /c\.list === 'risk'\) setTimeout\(function \(\) \{ riskLegacyMove\('voice'\)/);
  assert.match(schema.version, /^6\.([5678]|7\.[12]|8\.1)$/); assert.strictEqual(require(APP + '/js/build.js').BUILD, schema.version);          // 6.6 followed
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.ok(app(f).includes('<meta name="wr-build" content="' + schema.version + '">'), f));
  assert.match(app('index.html'), /js\/store\.js\?v=(?:20261209c|20261214b|20261215c|20261216a|20261219b|20261219c)/); assert.match(app('index.html'), /js\/ui\.js\?v=(?:20261209[cdfghijk]|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9b))/);
});
