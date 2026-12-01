/* The action points on the Admin page are orders to Sitamah, the personal assistant: the box opens with a line to her, the client is always "the client <name>" (never the first name alone, which could be taken for hers),
   no point is addressed to her, and Claude is told the same. Whatever Claude writes is straightened by the form. */
const test = require('node:test');
const assert = require('node:assert');
const store = require('../app/js/store.js');
const A = require('../app/js/actions.js');
const AI = require('../app/js/voice-ai.js');

const fresh = () => store.blank();
const set = (s, id, v) => store.setField(s, id, v);

test('the box opens with a line to Sitamah, naming the client in full with the role', () => {
  const s = fresh(); set(s, 'fname', 'Thandi'); set(s, 'sname', 'Dlamini');
  assert.strictEqual(A.header(s), 'Sitamah, please action these for the client Thandi Dlamini:');
  assert.strictEqual(A.text(['Send the LOA.'], s), 'Sitamah, please action these for the client Thandi Dlamini:\n1. Paperwork\n- Send the LOA.');       // 5.9: under the heading of its group
  assert.strictEqual(A.text(['Send the LOA.']), '- Send the LOA.', 'with no form, only the points');
  assert.strictEqual(A.header(fresh()), 'Sitamah, please action these for the client:');
  const t = fresh(); set(t, 'fname', 'Thandi'); assert.strictEqual(A.header(t), 'Sitamah, please action these for the client Thandi:');
});

test('the client is never named without the role, even when the name is the assistant\'s own', () => {
  const s = fresh(); set(s, 'fname', 'Sitimah'); set(s, 'sname', 'Nathoo'); set(s, 'loa', 'Yes'); set(s, 'next_appt', '06/11/2026'); set(s, 'next_time', '14:30');
  set(s, 'ref_med', 'Valerie to contact for both');
  const pts = A.local(s);
  assert.ok(pts.length >= 3);
  pts.forEach(p => assert.ok(!/(?<!the client )\bSitimah\b/.test(p), 'bare name in: ' + p));
  assert.ok(pts.every(p => !/^\s*Sitamah\b/i.test(p)), 'no point is addressed to Sitamah');
  assert.ok(pts.every(p => /^[A-Z]/.test(p)), 'every point is a sentence');
  assert.ok(pts.includes('Send the client Sitimah the LOA to sign.') || pts.some(p => /^Send the client Sitimah the LOA to sign/.test(p)));
  assert.ok(pts.includes('Set up a follow-up appointment with the client Sitimah for Friday 06/11/2026 at 14:30.'));
});

test('every point is an order: it starts with a verb, not with a report about the client', () => {
  const s = fresh(); set(s, 'fname', 'Thandi'); set(s, 'loa', 'Not now'); set(s, 'pref_spend', 'R 1 000.00'); set(s, 'fna_req', 'Request a quote'); set(s, 'ps_grp', 'Other'); set(s, 'ps_grp_ot', 'Employer will send'); set(s, 'has_group', 'Yes'); store.addRow(s, 'grp', { prov: 'Old Mutual' });
  const lines = A.local(s);
  assert.ok(lines.some(l => /^Do not send the LOA to the client Thandi yet: not ready to sign\./.test(l)));
  assert.ok(lines.some(l => /^Get the Old Mutual policy schedule \(Employer will send\): group risk benefits\./.test(l)), lines.join(' | '));       // 5.9: one request per insurer, naming the product
  assert.ok(lines.some(l => /^Note for the life quotes that the client Thandi prefers to spend R 1 000 p\.m\./.test(l)));
  const firstWords = lines.map(l => l.split(' ')[0]);
  const verbs = ['Send', 'Do', 'Ask', 'Follow', 'Draw', 'Await', 'Get', 'Request', 'Note', 'Set', 'Once'];
  firstWords.forEach(w => assert.ok(verbs.includes(w), 'not an order: ' + w));
});

test('Claude is told the points are orders to Sitamah, to name the client with the role, and not to write her name', () => {
  assert.match(AI.ACTIONS_SYSTEM, /every point is an instruction TO her/);
  assert.match(AI.ACTIONS_SYSTEM, /"the client" followed by the first name, for example "the client Thandi"/);
  assert.match(AI.ACTIONS_SYSTEM, /Never write "Sitamah" in a point/);
  assert.match(AI.ACTIONS_SYSTEM, /do not write one/, 'the line that addresses her is added by the form');
});

test('the client is never given the role twice, whatever capital Claude used (a real meeting wrote "The client the client Thandi")', async () => {
  const d = (p, c) => AI.directToSitamah(p, c);
  assert.strictEqual(d('The client Thandi agreed to look at her covers.', 'Thandi'), 'The client Thandi agreed to look at her covers.', 'a line that already begins with the role (capital T) is left alone');
  assert.strictEqual(d('the client Thandi agreed to look at her covers.', 'Thandi'), 'The client Thandi agreed to look at her covers.', 'the first letter is made a capital');
  assert.strictEqual(d('The client the client Thandi wants this sorted.', 'Thandi'), 'The client Thandi wants this sorted.', 'a role Claude doubled itself is made one');
  assert.strictEqual(d('Thandi wants this sorted.', 'Thandi'), 'The client Thandi wants this sorted.', 'a line that begins with the name begins with a capital after the role is added');
  assert.strictEqual(d('Ask Thandi and The client Thandi about it', 'Thandi'), 'Ask the client Thandi and The client Thandi about it');
  assert.strictEqual(d('The will is held with Liberty', 'Will'), 'The will is held with Liberty', 'a name that is also a word is changed only where it is written as the name');
  assert.strictEqual(d('Will agreed to the quote', 'Will'), 'The client Will agreed to the quote');
  const f = { client: 'Thandi', areas: [{ number: 1 }] };
  const by = await AI.focusPoints({ ask: () => Promise.resolve('{"areas": {"1": {"recommend": "Request a quote", "client": "The client Thandi agreed to look at her personal risk covers.", "back": ["The client Thandi will send the schedules"]}}}'), model: 'm', facts: f });
  assert.strictEqual(by[1].client, 'The client Thandi agreed to look at her personal risk covers.');
  assert.strictEqual(by[1].back[0], 'The client Thandi will send the schedules');
});

test('the follow-up appointment the form holds is always in the list, even when Claude\'s own point for it was thrown away (a real meeting lost it)', async () => {
  const facts = { client: 'Thandi', appointment: 'Wednesday 09/12/2026 at 09:00', letter_of_authority: 'Yes', schedules: [], credit_life: [], quotes: [], referrals: [], undecided: [], instructions: [], notes: [] };
  const ask = text => () => Promise.resolve(text);
  // Claude's appointment point holds a time that is not in the facts as Claude was given them: it is dropped as made up
  let r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign.", "from": "loa"}, {"text": "Set up a follow-up appointment with Thandi for Wednesday 09/12/2026 at 09:00 sharp, 10:30 latest.", "from": "appointment"}]}'), model: 'm', facts: Object.assign({}, facts, { appointment: 'Wednesday 09/12/2026 (time to be agreed)' }) });
  assert.ok(r.dropped.some(d => /appointment/i.test(d.text)), 'the made-up time is still thrown away');
  assert.strictEqual(r.points[r.points.length - 1], 'Set up a follow-up appointment with the client Thandi for Wednesday 09/12/2026 (time to be agreed).', 'the form\'s own point, from what it holds, is put in its place');
  // Claude wrote its own appointment point: no second one
  r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign.", "from": "loa"}, {"text": "Set up a follow-up appointment with Thandi for Wednesday 09/12/2026 at 09:00.", "from": "appointment"}]}'), model: 'm', facts });
  assert.strictEqual(r.points.filter(p => /follow-up appointment/.test(p)).length, 1);
  // no appointment on the form: nothing is added; no points from Claude: nothing is added (the page keeps its plain list)
  r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign.", "from": "loa"}]}'), model: 'm', facts: Object.assign({}, facts, { appointment: '' }) });
  assert.deepStrictEqual(r.points, ['Send the client Thandi the LOA to sign.']);
  r = await AI.actionPointsFull({ ask: ask('not json at all'), model: 'm', facts });
  assert.deepStrictEqual(r.points, []);
  // Claude names the appointment under another (grounded) kind: its point is kept and the form adds no second one
  r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign.", "from": "loa"}, {"text": "Book the follow-up appointment with Thandi.", "from": "loa"}]}'), model: 'm', facts });
  assert.strictEqual(r.points.filter(p => /appointment/i.test(p)).length, 1, JSON.stringify(r.points));
  // an appointment named in passing is not the booking: the form's own point is still added
  r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign before the appointment.", "from": "loa"}]}'), model: 'm', facts });
  assert.strictEqual(r.points.length, 2, JSON.stringify(r.points));
  assert.match(r.points[1], /^Set up a follow-up appointment with the client Thandi for Wednesday 09\/12\/2026 at 09:00\.$/);
  // a time said as "at 09:00" only (no date yet) reads as a sentence
  r = await AI.actionPointsFull({ ask: ask('{"points": [{"text": "Send Thandi the LOA to sign.", "from": "loa"}]}'), model: 'm', facts: Object.assign({}, facts, { appointment: 'at 09:00 (date to be agreed)' }) });
  assert.strictEqual(r.points[1], 'Set up a follow-up appointment with the client Thandi at 09:00 (date to be agreed).');
});

test('whatever Claude writes is straightened: no point addressed to Sitamah, and the client always with the role', async () => {
  const d = (p, c) => AI.directToSitamah(p, c);
  assert.strictEqual(d('Follow up with Thandi for the schedules: await client response.', 'Thandi'), 'Follow up with the client Thandi for the schedules: await client response.');
  assert.strictEqual(d('Sitamah, please send Thandi the LOA to sign.', 'Thandi'), 'Send the client Thandi the LOA to sign.');
  assert.strictEqual(d('Sitamah to ask Sitimah about credit life', 'Sitimah'), 'Ask the client Sitimah about credit life');
  assert.strictEqual(d('Ask Sitamah whether there is credit life', 'Sitamah'), 'Ask the client Sitamah whether there is credit life', 'a client who really is called Sitamah is still "the client Sitamah"');
  assert.strictEqual(d('Send the LOA to the client Thandi', 'Thandi'), 'Send the LOA to the client Thandi', 'already right: left alone');
  assert.strictEqual(d('Request an RGAR.', 'the client'), 'Request an RGAR.', 'no first name on the form: nothing to add');
  const out = await AI.actionPoints({ ask: () => Promise.resolve('{"points": [{"text": "- Sitamah: follow up with Thandi for the schedules.", "from": "appointment"}, {"text": "Ask Valerie to contact Thandi about medical aid.", "from": "appointment"}]}'), model: 'm', facts: { client: 'Thandi' } });
  assert.deepStrictEqual(out, ['Follow up with the client Thandi for the schedules.', 'Ask Valerie to contact the client Thandi about medical aid.']);
});
