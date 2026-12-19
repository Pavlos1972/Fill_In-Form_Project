/* Studio 3.10.51, a FREEZE FIX (WR Skills Fixes 1, Paul's yes 16/12 08:57): the Save writes ONE 'Client decisions (Overview <date>)' line per Fact Find box (pa_actions, pr_life_cm). A new line replaces any earlier
   Studio-written decisions line in place; a box already holding two or more is cleaned to the newest with one history line; unchanged decisions with only a new date write nothing; typed text is never touched.
   Invented client (the Daniel Marsh fixture), invented CP numbers. Each test fails on 3.10.50. */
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
const ffWith = (f) => { const ff = JSON.parse(JSON.stringify(DM.FF)); ff.f = Object.assign(ff.f || {}, f); return JSON.stringify(ff); };
const save = (s, text, day) => { const r = store.ffWriteBack(s, text, day); return { text: r.text || text, changes: r.changes }; };
const lines = (text, box) => String((JSON.parse(text).f[box] || {}).v || '').split('\n');
const decOf = (text, box) => lines(text, box).filter(l => DEC.test(l));

function accepted() { const s = marsh(); calc.quotes(s, 'fna')[0].status = 'accepted'; return s; }

test('3.10.51 (1)(3): two Saves on different days leave ONE decisions line in each box; unchanged decisions keep the first line and date, no write, no history line', () => {
  const s = accepted();
  const a = save(s, ffWith({ pa_actions: { v: PA, st: 'confirmed' } }), '14/12/2026');
  assert.equal(decOf(a.text, 'pa_actions').length, 1); assert.equal(decOf(a.text, 'pr_life_cm').length, 1);
  const b = save(s, a.text, '16/12/2026');
  assert.deepStrictEqual(decOf(b.text, 'pa_actions'), decOf(a.text, 'pa_actions'), 'one action point, still the 14/12 line');
  assert.deepStrictEqual(decOf(b.text, 'pr_life_cm'), decOf(a.text, 'pr_life_cm'), 'one comments line, still the 14/12 line');
  assert.ok(!b.changes.some(c => /Client decisions|Action points for Sitamah|Personal risk comments/.test(c.what)), 'no history line for an unchanged decision');
});

test('3.10.51 (1): changed decisions REPLACE the earlier line in place, under 2. Personal risk; the typed points stay', () => {
  const s = accepted();
  const a = save(s, ffWith({ pa_actions: { v: PA, st: 'confirmed' }, pr_life_cm: { v: 'Client wants to keep the premium under R 900.', st: 'confirmed' } }), '14/12/2026');
  const fna = calc.quotes(s, 'fna')[0]; fna.status = 'notaccepted';
  const b = save(s, a.text, '16/12/2026'), pa = lines(b.text, 'pa_actions'), cm = lines(b.text, 'pr_life_cm');
  assert.equal(decOf(b.text, 'pa_actions').length, 1, pa.join(' | ')); assert.equal(decOf(b.text, 'pr_life_cm').length, 1, cm.join(' | '));
  assert.ok(/Overview 16\/12\/2026/.test(decOf(b.text, 'pa_actions')[0]) && /not taken up/.test(decOf(b.text, 'pa_actions')[0]));
  const at = pa.findIndex(l => DEC.test(l));
  assert.ok(at > pa.indexOf('2. Personal risk') && at < pa.indexOf('10. Next meeting'), 'in place under 2. Personal risk');
  ['1. Paperwork', '- Send the LOA.', '- Request the BrightRock schedule.', '- Book it.'].forEach(l => assert.ok(pa.includes(l), l));
  assert.equal(cm[0], 'Client wants to keep the premium under R 900.', 'typed comments untouched');
  assert.ok(b.changes.some(c => c.what === 'Client decisions line replaced: 14/12/2026 -> 16/12/2026 (Action points for Sitamah)'), JSON.stringify(b.changes.map(c => c.what)));
});

test('3.10.51 (2)(4): a Fact Find already holding two dated lines in pa_actions and pr_life_cm is cleaned to one on the next Save, with one history line per box; typed text kept', () => {
  const s = accepted();
  const first = save(s, ffWith({ pa_actions: { v: PA, st: 'confirmed' } }), '16/12/2026');
  const now = decOf(first.text, 'pr_life_cm')[0].replace(/^Client decisions \(Overview [^)]*\): /, '');
  const old = 'BrightRock Servicing FNA CP 111 not taken up; BrightRock Servicing change CP 222 accepted.';
  const pa = PA.replace('- Request the BrightRock schedule.', '- Request the BrightRock schedule.\n- Client decisions (Overview 14/12/2026): ' + old + '\n- Client decisions (Overview 15/12/2026): ' + now);
  const cm = 'Typed by Paul: keep the life cover.\nClient decisions (Overview 14/12/2026): ' + old + '\nClient decisions (Overview 15/12/2026): ' + now;
  const b = save(s, ffWith({ pa_actions: { v: pa, st: 'confirmed' }, pr_life_cm: { v: cm, st: 'verify' } }), '16/12/2026');
  assert.deepStrictEqual(decOf(b.text, 'pa_actions'), ['- Client decisions (Overview 15/12/2026): ' + now], 'the newest kept as it is (same decisions)');
  assert.deepStrictEqual(decOf(b.text, 'pr_life_cm'), ['Client decisions (Overview 15/12/2026): ' + now]);
  assert.equal(lines(b.text, 'pr_life_cm')[0], 'Typed by Paul: keep the life cover.');
  assert.ok(lines(b.text, 'pa_actions').includes('- Request the BrightRock schedule.'));
  const h = b.changes.filter(c => /^Client decisions line replaced: 15\/12\/2026 -> 15\/12\/2026|^Client decisions lines cleaned to one, the 15\/12\/2026 line kept/.test(c.what));          // Studio 3.10.66 (cosmetic 6): the wording without the same date twice
  assert.equal(h.length, 2, 'one history line per box: ' + JSON.stringify(b.changes.map(c => c.what)));
});

test('3.10.51 (4): a typed line that only mentions client decisions mid-sentence is never touched', () => {
  const r = store.decPut('Discussed the Client decisions (Overview pack) with Sitamah.\nClient decisions (Overview 14/12/2026): A accepted.', 'Client decisions (Overview 16/12/2026): B accepted.', false);
  assert.deepStrictEqual(r.v.split('\n'), ['Discussed the Client decisions (Overview pack) with Sitamah.', 'Client decisions (Overview 16/12/2026): B accepted.']);
});
