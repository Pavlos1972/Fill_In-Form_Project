'use strict';
/* Fact Find 6.7 (Paul 14/12, F1-F16 and the voice-log faults): each test fails on 6.6. Invented clients only. */
const test = require('node:test'), assert = require('node:assert');
const base = process.env.FF_APP || require('path').join(__dirname, '..', 'app');
global.window = global.window || {};
const schema = require(base + '/js/schema.js'), calc = require(base + '/js/calc.js'), store = require(base + '/js/store.js');
const fresh = () => store.blank();
const set = (s, id, v, st) => store.setField(s, id, v, st || 'typed');
const v = (s, id) => s.f[id] && s.f[id].v;

test('F15: the policy ACI fills EMPTY ACI value boxes whatever their status, and the Dread cover follows', () => {
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  ['lc_f_aciv', 'pd_f_aciv', 'ip_aciv', 'dd_aciv'].forEach(id => { s.f[id] = { v: '', st: 'empty' }; });
  s.f.dd_cover = { v: '', st: 'empty' };
  set(s, 'br_aci', '10%', 'confirmed'); set(s, 'br_dd_cover', 'R 640 250.00', 'confirmed');
  ['lc_f_aciv', 'pd_f_aciv', 'ip_aciv', 'dd_aciv'].forEach(id => assert.strictEqual(v(s, id), '10%', id));
  assert.strictEqual(v(s, 'dd_cover'), 'R 640 250.00');
  const t = fresh(); store.addRow(t, 'risk', { prov: 'BrightRock' }); t.f.br_aci = { v: '10%', st: 'confirmed' }; t.f.lc_f_aciv = { v: '7%', st: 'typed' }; store.brFollow(t);
  assert.strictEqual(v(t, 'lc_f_aciv'), '7%', 'a typed figure is never written over by the follow');
});
test('F15: a saved file with empty ACI boxes is filled when it is opened', () => {
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  const j = JSON.parse(store.toJSON(s)); j.f.br_aci = { v: '9%', st: 'confirmed' }; j.f.lc_f_aciv = { v: '', st: 'empty' }; j.f.ip_aciv = { v: '', st: 'empty' };
  const o = store.fromJSON(JSON.stringify(j)); assert.strictEqual(v(o, 'lc_f_aciv'), '9%'); assert.strictEqual(v(o, 'ip_aciv'), '9%');
});
test('F16: the Current BrightRock policy block is never shown, its ids are kept', () => {
  const b = schema.sections.find(x => x.id === 'calc').blocks.find(x => /Current BrightRock policy/.test(x.title || ''));
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  assert.strictEqual(calc.showIf(b.cond, store.ctxFor(s)), false);
  assert.ok(schema.fieldsById.br_aci && schema.fieldsById.br_dd_cover);
});
test('F14: Short-term (Cameron) has the broker-on-record choice, set by itself when Cameron is the broker, and no referral is made', () => {
  assert.ok(schema.fieldsById.ref_sti.o.includes('Already with Cameron (broker on record)'));
  const s = fresh(); set(s, 'sti', 'Yes'); set(s, 'sti_broker', 'Cameron Maritz');
  assert.strictEqual(v(s, 'ref_sti'), 'Already with Cameron (broker on record)');
  const actions = require(base + '/js/actions.js'); const f = actions.facts ? actions.facts(s) : null;
  if (f && f.referrals) assert.ok(!f.referrals.some(r => r.who === 'Cameron'), 'no Cameron referral');
  set(s, 'sti_broker', 'Other broker'); assert.notStrictEqual(v(s, 'ref_sti'), 'Already with Cameron (broker on record)', 'another broker: the default goes');
  const t = fresh(); set(t, 'ref_sti', 'Not required'); set(t, 'sti', 'Yes'); set(t, 'sti_broker', 'Cameron Maritz'); assert.strictEqual(v(t, 'ref_sti'), 'Not required', 'a typed answer stays');
});
