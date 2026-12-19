/* Studio 3.10.67 + Fact Find 6.8.1 (freeze fix, WR Skills Fixes 1's brief 19/12 21:40, Paul's 'build'): a 6.8 Fact Find saved by Studio 3.10.65 or earlier still held the old
   'Client decisions (Overview dd/mm/yyyy): ...' line in pa_actions (with '- ') and pr_life_cm, and in 6.8 it landed inside a meeting held before the decision. The Studio's Save and the
   Fact Find's opening now MOVE each decision to a status line on its quote card (by CP / policy number, else the first card of the kind and lane, else area.life; the line's own date;
   by 'studio') and take the line out; typed text stays; a step already there is not written again. Invented client (the Daniel Marsh fixture), invented CP numbers. Each test fails on
   Studio 3.10.66 / Fact Find 6.8. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
globalThis.FF = globalThis.FF || {};
require(APP + '/js/review.js');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const DM = require('./fixtures/daniel-marsh.js');
const marsh = () => { const s = DM.build(OV); OV.check.settleAll(s); return s; };
const DEC = /Client decisions \(Overview/;
const OLD = 'Client decisions (Overview 17/12/2026): BrightRock Servicing FNA CP 7100111 not taken up; BrightRock Servicing change CP 7100222 accepted.';
const PA = '1. Paperwork\n- Send the LOA.\n2. Personal risk\n- Request the BrightRock schedule.\n- ' + OLD + '\n10. Next meeting\n- Book it.';
const PA_CLEAN = '1. Paperwork\n- Send the LOA.\n2. Personal risk\n- Request the BrightRock schedule.\n10. Next meeting\n- Book it.';
const CM = 'The client wants to keep the premium under budget.\n' + OLD;
const card = (key, kind, pol) => ({ key, rid: 'r' + key.length, kind, lane: 'br', ins: 'BrightRock Fractured', pol: pol || '', type: 'Servicing', size: '', amt: '', what: '' });
const CARDS = [card('life.bf_fna', 'fna'), card('life.bf_chg', 'chg', '7100222')];
const ff68 = () => { const ff = JSON.parse(JSON.stringify(DM.FF)); ff.schema = '6.8'; ff.l = ff.l || {}; ff.l.rq = CARDS.map(d => ({ d, st: 'confirmed' })); ff.f = Object.assign(ff.f || {}, { pa_actions: { v: PA, st: 'confirmed' }, pr_life_cm: { v: CM, st: 'confirmed' } }); return ff; };
const mine = (st, key) => ((st || {})[key] || []).filter(e => /7100/.test(e.text));
const expectMoved = (j, where) => {
  assert.strictEqual(String((j.f.pa_actions || {}).v || ''), PA_CLEAN, where + ': the action points keep only their typed points');
  assert.strictEqual(String((j.f.pr_life_cm || {}).v || ''), 'The client wants to keep the premium under budget.', where + ': the comment keeps its typed text');
  const a = mine(j.status, 'life.bf_fna'), b = mine(j.status, 'life.bf_chg');
  assert.deepStrictEqual(a.map(e => [e.step, e.date, e.text, e.by]), [['Not taken', '17/12/2026', 'BrightRock Servicing FNA CP 7100111', 'studio']], where + ': the FNA card (kind and lane): ' + JSON.stringify(j.status));
  assert.deepStrictEqual(b.map(e => [e.step, e.date, e.text, e.by]), [['Accepted', '17/12/2026', 'BrightRock Servicing change CP 7100222', 'studio']], where + ': the change card (its CP number)');
  assert.ok(!mine(j.status, 'area.life').length, where + ': nothing on the area');
};

test('3.10.67: the Studio\'s Save moves an old Client decisions line in pa_actions and pr_life_cm to the cards\' status lines and takes it out', () => {
  const s = marsh(); const r = OV.store.ffWriteBack(s, JSON.stringify(ff68()), '19/12/2026');
  const j = JSON.parse(r.text);
  expectMoved(j, 'Studio Save');
  assert.ok((j.history || []).some(h => /Old Client decisions line moved/.test(h.what)), 'one history line');
  const again = JSON.parse(OV.store.ffWriteBack(s, r.text, '20/12/2026').text || r.text);
  assert.strictEqual(mine(again.status, 'life.bf_chg').length, 1, 'a second Save writes nothing again');
});

test('6.8.1: the shared mover leaves a line it cannot read, an older file without cards, and typed text alone', () => {
  const R = globalThis.FF.review;
  const bad = { f: { pa_actions: { v: '- Client decisions (Overview 17/12/2026): something the client said.', st: 'confirmed' } }, l: { rq: CARDS.map(d => ({ d })) } };
  const r = R.moveOldDecisions(bad);
  assert.strictEqual(bad.f.pa_actions.v, '- Client decisions (Overview 17/12/2026): something the client said.');
  assert.strictEqual(r.kept.length, 1); assert.strictEqual(r.moved.length, 0);
  const old = { f: { pa_actions: { v: '- ' + OLD, st: 'confirmed' } }, l: {} };
  R.moveOldDecisions(old); assert.strictEqual(old.f.pa_actions.v, '- ' + OLD, 'a file without quote cards keeps its line (the 3.10.51 rule)');
  const mtg = { f: {}, l: { rq: CARDS.map(d => ({ d })), mtg: [{ d: { date: '11/11/2026', pa: '2. Personal risk\n- ' + OLD + '\n- Call the insurer.' } }] } };
  R.moveOldDecisions(mtg); assert.strictEqual(mtg.l.mtg[0].d.pa, '2. Personal risk\n- Call the insurer.', 'the meeting notes\' action points lose the line too');
});

test('6.8.1: the Fact Find form moves the line on opening a 6.8 file, out of the boxes and the meeting notes', () => {
  const base = process.env.FF_APP || APP;
  require(base + '/js/util.js'); const schema = require(base + '/js/schema.js'); require(base + '/js/calc.js'); const store = require(base + '/js/store.js');
  const s0 = store.blank(); store.setField(s0, 'pr_life', schema.PRIORITY); store.setField(s0, 'has_group', 'Yes');
  const j = JSON.parse(store.toJSON(s0));
  j.l.rq = CARDS.map(d => ({ d, st: 'confirmed' }));
  Object.assign(j.f, { bf_fna_req: { v: 'Request a quote', st: 'confirmed' }, bf_chg_req: { v: 'Request a quote', st: 'confirmed' }, bf_chg_pol: { v: '7100222', st: 'confirmed' } });          // a real 6.8 file: the first card of each kind mirrored in its boxes
  j.f.pa_actions = { v: PA, st: 'confirmed' }; j.f.pr_life_cm = { v: CM, st: 'confirmed' };
  j.l.mtg = [{ d: { date: '11/11/2026', time: '', type: 'Teams', length: '', kind: '', source: '', gist: '', notes: '', pa: PA, pa_state: '' }, st: 'confirmed' }];
  const s = store.fromJSON(JSON.stringify(j));
  expectMoved({ f: s.f, status: s.status }, 'Fact Find opening');
  assert.ok(!DEC.test(s.l.mtg[0].d.pa), 'the November meeting no longer holds the December decision');
  assert.strictEqual(s.l.mtg[0].d.pa, PA_CLEAN);
  assert.ok((s.history || []).some(h => /Old Client decisions line moved/.test(h.what)), 'one history line');
});
