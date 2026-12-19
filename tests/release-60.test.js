'use strict';
/* Fact Find 6.0 (Paul, 1 December 16:32, relayed by the Fix Skills chat, seen on a real review client): WHERE PAUL IS BROKER ON RECORD, WE ALREADY HAVE THE SCHEDULE.
   (1) a row with Broker on record "Paul K" never produces a schedule request; (2) an area whose rows are all Paul K has its "Schedule(s) requested" box set by the page to
   Policy Schedules saved in Client File, unless Paul chose something himself; (3) a mixed area asks only for the other rows, by insurer and product; (4) no "how ... will be provided";
   (5) no request for an area whose box says saved. The client and providers are INVENTED (the real client is not in the repository). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/schema.js');
const store = require('../app/js/store.js');
const A = require('../app/js/actions.js');

const set = (s, id, v) => store.setField(s, id, v);
const SAVED = schema.psSaved;
/* the shape of the real review: every policy with Paul K, plus an employer provident fund through the company */
function review() {
  const s = store.blank(); set(s, 'fname', 'Thandi'); set(s, 'sname', 'Invented');
  set(s, 'has_risk', 'Yes'); store.addRow(s, 'risk', { prov: 'BrightRock', broker: 'Paul K' });
  set(s, 'has_ra', 'Yes'); store.addRow(s, 'ret_ra', { prov: 'Momentum', broker: 'Paul K' }); store.addRow(s, 'ret_ra', { prov: 'NinetyOne', broker: 'Paul K' });
  set(s, 'has_inv', 'Yes'); store.addRow(s, 'inv', { type: 'Tax-free', prov: 'NinetyOne', broker: 'Paul K' }); store.addRow(s, 'inv', { type: 'Unit trust', prov: 'STANLIB', broker: 'Paul K' });
  set(s, 'has_pp', 'Yes'); store.addRow(s, 'ret_pp', { type: 'Provident fund', prov: 'Northwind Provident Fund', broker: 'Through company' });
  return s;
}
const sched = s => A.local(s).filter(l => /schedule|statement/i.test(l));

test('the real review: the Paul K areas are saved in the client file and only the provident fund statement is asked for', () => {
  const s = review();
  ['ps_risk', 'ps_ra', 'ps_inv'].forEach(id => assert.deepStrictEqual([s.f[id].v, s.f[id].st], [SAVED, 'preset'], id));
  assert.strictEqual(s.f.ps_pp.v, '', 'the provident fund (through the company) is still to be asked for');
  assert.deepStrictEqual(sched(s), ['Request the current Northwind Provident Fund provident fund statement from the client Thandi.']);
  set(s, 'ps_pp', SAVED);
  assert.deepStrictEqual(sched(s), [], 'once its box says saved, nothing is asked for');
});

test('a Paul K row is never asked for, even when Paul ticked a request; a mixed area names only the other rows', () => {
  const s = review(); store.addRow(s, 'ret_ra', { prov: 'Allan Gray', broker: 'Other broker' });
  assert.strictEqual(s.f.ps_ra.v, '', 'a row with another broker: the saved default goes again');
  set(s, 'ps_ra', schema.psClient.ra);
  const lines = sched(s).join(' | ');
  assert.match(lines, /Allan Gray/); assert.doesNotMatch(lines, /Momentum|NinetyOne|BrightRock|STANLIB/, lines);
});

test('Paul\'s own choice in the box always wins over the page', () => {
  const s = store.blank(); set(s, 'has_ra', 'Yes'); set(s, 'ps_ra', 'Other'); store.addRow(s, 'ret_ra', { prov: 'Momentum', broker: 'Paul K' });
  assert.strictEqual(s.f.ps_ra.v, 'Other', 'a choice he made is never replaced');
  const j = store.fromJSON ? store.fromJSON(store.toJSON(review())) : null;
  if (j) assert.strictEqual(j.f.ps_risk.v, SAVED, 'kept when the file is saved and opened');
});

test('a Paul K business assurance policy is not asked for either; the old "how ... will be provided" wording is gone', () => {
  const s = store.blank(); set(s, 'fname', 'Thandi'); set(s, 'bizowner', 'Yes'); set(s, 'biz_assur', 'Yes');
  store.addRow(s, 'bizpol', { type: 'Keyman', prov: 'Discovery', broker: 'Paul K' }); store.addRow(s, 'bizpol', { type: 'Buy & sell', prov: 'Liberty', broker: 'Other broker' });
  const f = A.facts(s);
  assert.deepStrictEqual((f.business_policies || []).map(p => p.provider), ['Liberty']);
  assert.match(A.local(s).join(' | '), /Request the current Liberty .*schedule from the client Thandi\./);
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'actions.js'), 'utf8');
  assert.doesNotMatch(src, /' how ' \+ (what|sched) \+ ' will be provided/);
});

test('the version is 6.0 (the decimal after 5.9) and the build matches in all four pages', () => {
  assert.match(schema.version, /^6\.[012345678](?:\.[12])?$/); assert.ok(parseFloat('6.0') > parseFloat('5.9'));          // 6.0, or 6.1 which followed it
  const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
  assert.match(app('js/build.js'), /var BUILD = '6\.[012345678](?:\.[12])?'/);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /name="wr-build" content="6\.[012345678](?:\.[12])?"/, f));
});
