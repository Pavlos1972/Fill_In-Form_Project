/* Studio 3.10.66 with Fact Find 6.8 (WR Skills Fixes 1's brief, Paul's approval 19/12; item I1): on a 6.8 Fact Find (it has the quote cards, l.rq) the Save writes the quote decisions as STATUS LINES on the quote
   card they belong to (Fact Find 'From the meeting notes'), never as 'Client decisions (Overview <date>)' lines; the card by its Policy / CP number, else the first card of the same kind and lane, else the Personal
   risk area; an unchanged decision is not written again. The Studio reads each card's Policy / CP number and What to change. An older Fact Find keeps the 3.10.51 lines. Invented client (the Daniel Marsh fixture),
   invented numbers. Each test fails on 3.10.65. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const DEC = /Client decisions \(Overview/;
const PA = '1. Paperwork\n- Send the LOA.\n2. Personal risk\n- Request the BrightRock schedule.\n10. Next meeting\n- Book it.';
const ff68 = (cards, f) => { const ff = JSON.parse(JSON.stringify(DM.FF)); ff.schema = '6.8'; ff.l = ff.l || {}; ff.l.rq = cards.map(d => ({ d, st: 'confirmed' })); ff.f = Object.assign(ff.f || {}, f || {}); return JSON.stringify(ff); };
const card = (key, kind, lane, pol) => ({ key, rid: 'r' + key.length, kind, lane, ins: lane === 'br' ? 'BrightRock Fractured' : 'Discovery', pol: pol || '', type: 'Servicing', size: '', amt: '', what: '' });
const save = (s, text, day) => { const r = store.ffWriteBack(s, text, day); return { text: r.text || text, changes: r.changes }; };

test('3.10.66 (I1): a 6.8 Fact Find gets status lines on the quote card, no decisions line in pa_actions or pr_life_cm', () => {
  const s = marsh(); const q = calc.quotes(s, 'fna')[0]; q.status = 'accepted';
  const a = save(s, ff68([card('life.bf_fna', 'fna', 'br'), card('life.fna', 'fna', 'std')], { pa_actions: { v: PA, st: 'confirmed' } }), '16/12/2026');
  const j = JSON.parse(a.text);
  assert.ok(!DEC.test(String((j.f.pa_actions || {}).v || '')) && !DEC.test(String((j.f.pr_life_cm || {}).v || '')), 'no Client decisions line');
  assert.strictEqual((j.f.pa_actions || {}).v, PA, 'the action points untouched');
  const st = (j.status || {})['life.bf_fna'] || [];
  assert.strictEqual(st.length, 1, JSON.stringify(j.status));
  assert.deepStrictEqual([st[0].step, st[0].date, st[0].by], ['Accepted', '16/12/2026', 'studio']);
  assert.ok(!(j.status || {})['life.fna'], 'the BrightRock quote is the BrightRock Fractured card');
});

test('3.10.66 (I1): the card with the quote\'s CP number wins; an unchanged decision is not written again; a changed one adds its step', () => {
  const s = marsh(); const q = calc.quotes(s, 'fna')[0]; q.status = 'accepted'; q.number = q.number || '7004321';
  const no = String(q.number);
  const a = save(s, ff68([card('life.bf_fna', 'fna', 'br'), card('life.bf_fna.r2', 'fna', 'br', no)]), '14/12/2026');
  let j = JSON.parse(a.text);
  assert.ok(j.status['life.bf_fna.r2'] && !j.status['life.bf_fna'], JSON.stringify(j.status));
  const b = save(s, a.text, '16/12/2026'); j = JSON.parse(b.text);
  assert.strictEqual(j.status['life.bf_fna.r2'].length, 1, 'the same decision on a later Save: no second line');
  q.status = 'notaccepted';
  const c = save(s, b.text, '17/12/2026'); j = JSON.parse(c.text);
  assert.deepStrictEqual(j.status['life.bf_fna.r2'].map(e => e.step + ' ' + e.date), ['Accepted 14/12/2026', 'Not taken 17/12/2026']);
});

test('3.10.66 (I1): no matching card: the Personal risk area\'s status lines; an older Fact Find keeps the 3.10.51 line', () => {
  const s = marsh(); calc.quotes(s, 'fna')[0].status = 'accepted';
  const j = JSON.parse(save(s, ff68([]), '16/12/2026').text);
  const al = (j.status || {})['area.life'] || [];
  assert.ok(al.length >= 1 && al.some(e => e.step === 'Accepted') && al.every(e => /^(?:Accepted|Not taken)$/.test(e.step)), JSON.stringify(al));
  const old = JSON.parse(save(s, JSON.stringify(DM.FF), '16/12/2026').text);
  assert.ok(DEC.test(String((old.f.pr_life_cm || {}).v || '')), 'a 6.7 file: as before');
  assert.ok(!old.status, 'no status key written into an older file');
});

test('3.10.66 (I1): the Studio reads each card\'s Policy / CP number and What to change, and the business quote\'s insurer, kind and number', () => {
  const ff = JSON.parse(ff68([Object.assign(card('life.bf_chg', 'chg', 'br', '7001234'), { what: 'Life cover: remove the extra R 200 000' })], { bf_chg_req: { v: 'Request a quote', st: 'confirmed' }, bf_chg_type: { v: 'Servicing', st: 'confirmed' }, bf_chg_what: { v: 'Life cover: remove the extra R 200 000', st: 'confirmed' }, km_req: { v: 'Request a quote', st: 'confirmed' }, km_ins: { v: 'Old Mutual', st: 'confirmed' }, km_qkind: { v: 'New business', st: 'confirmed' }, km_pol: { v: '8800111', st: 'confirmed' } }));
  const facts = store.factsFrom(ff);
  assert.deepStrictEqual(facts.cards.map(c => [c.kind, c.lane, c.policy, c.what]), [['chg', 'br', '7001234', 'Life cover: remove the extra R 200 000']]);
  assert.ok(facts.asked.blocks.svChange, 'a removal written as text is a servicing change');
  const km = facts.business.quotes.find(x => x.type === 'Keyman');
  assert.deepStrictEqual([km.insurer, km.kind, km.policy], ['Old Mutual', 'New business', '8800111']);
});
