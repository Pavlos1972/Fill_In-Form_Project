/* Release 5.9 (1 December 2026, Paul: "build", after one table for three changes relayed by the Fix Skills chat):
   - the purpose of the next appointment goes into the follow-up action point (option A: no new box). The page keeps what was said ("... to go through the quotes") as state.apptPurpose;
   - the action points come under headings the page builds in fixed words and order (Paul, 13:11: the Client priorities page between Paperwork and Next meeting: 1 Paperwork, 2 Personal risk, 3 Business assurance,
     4 Retirement, 5 Investments, 6 Education, 7 Medical aid and gap, 8 Will, 9 Short-term, 10 Next meeting); a heading for every area covered, "Not a priority" under a declined one; one schedule request per insurer naming each product (the business assurance policies included); no "await client response" in a to-do; no duplicate quote lines (an education
     quote names the child);
   - Business Assurance is priority 2 on Client priorities and quotes needed, with a client decision and a comments box of its own (new ids pr_biz and pr_biz_cm); the areas after it are one number on.
   Faults A and B of the 5.8 test are parked (Paul) and not in this release. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/schema.js');
const store = require('../app/js/store.js');
const A = require('../app/js/actions.js');
const AI = require('../app/js/voice-ai.js');
const V = require('../app/js/voice.js');
const util = require('../app/js/util.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const fresh = () => store.blank();
const set = (s, id, v) => store.setField(s, id, v);

/* An invented client: Jacob Pretorius, two children, a business with an existing keyman policy, Old Mutual life cover, an Old Mutual endowment and an Old Mutual retirement annuity. */
function jacob() {
  const s = fresh();
  set(s, 'fname', 'Jacob'); set(s, 'sname', 'Pretorius'); set(s, 'loa', 'Yes');
  set(s, 'has_risk', 'Yes'); store.addRow(s, 'risk', { prov: 'Old Mutual' }); set(s, 'ps_risk', schema.psClient.risk);
  set(s, 'has_inv', 'Yes'); store.addRow(s, 'inv', { type: 'Endowment', prov: 'Old Mutual' }); set(s, 'ps_inv', schema.psClient.inv);
  set(s, 'has_ra', 'Yes'); store.addRow(s, 'ret_ra', { prov: 'Old Mutual' }); set(s, 'ps_ra', schema.psClient.ra);
  set(s, 'bizowner', 'Yes'); set(s, 'biz_assur', 'Yes'); store.addRow(s, 'bizpol', { type: 'Keyman', prov: 'Old Mutual' });
  set(s, 'biz_partners', 'Yes'); set(s, 'bs_req', 'Request a quote');
  set(s, 'bf_fna_req', 'Request a quote'); set(s, 'bf_fna_type', 'New Business');
  set(s, 'rgar_req', 'Request an RGAR');
  set(s, 'has_kids', 'Yes'); store.addRow(s, 'kids', { name: 'Mia' }); store.addRow(s, 'kids', { name: 'Luke' });
  store.addRow(s, 'invq', { req: 'Request a quote', purpose: 'Children\'s education', product: 'Tax-free savings' });
  store.addRow(s, 'invq', { req: 'Request a quote', purpose: 'Children\'s education', product: 'Tax-free savings' });
  set(s, 'next_appt', '08/12/2026'); set(s, 'next_time', '10:00');
  return s;
}

test('the version is 5.9 and the changed scripts have a new tag', () => {
  assert.match(schema.version, /^(?:5\.9|6\.[012345678](?:\.[12])?)$/);
  assert.match(app('js/build.js'), /var BUILD = '(?:5\.9|6\.[012345678](?:\.[12])?)'/);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /name="wr-build" content="(?:5\.9|6\.[012345678](?:\.[12])?)"/, f));
  ['schema.js', 'store.js', 'actions.js', 'voice.js', 'voice-ai.js', 'ui.js', 'util.js', 'build.js'].forEach(f => assert.match(app('index.html'), new RegExp('js/' + f.replace('.', '\\.') + '\\?v=(?:20261201c|20261201h|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdefghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[bc]))))'), f));
});

test('Business Assurance is priority 2, with a client decision and a comments box; the others are one number on', () => {
  const P = schema.panelsById.biz;
  assert.strictEqual(P.n, 2); assert.strictEqual(P.dec, 'pr_biz'); assert.strictEqual(P.cm, 'pr_biz_cm');
  assert.strictEqual(schema.areaTitle(P), '2. Business Assurance');
  assert.deepStrictEqual(schema.fieldsById.pr_biz.o, [schema.PRIORITY, schema.UNSURE, schema.BUDGET, schema.NOT_PRIORITY]);
  assert.strictEqual(schema.fieldsById.pr_biz_cm.t, 'area');
  assert.deepStrictEqual(schema.panels.map(p => p.n + ' ' + p.id), ['1 life', '2 biz', '3 ra', '4 rgar', '5 inv', '6 egar', '7 med', '8 will', '9 st']);
  const prio = schema.sections.find(x => x.id === 'prio'), order = prio.blocks.map(b => b.pri).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  assert.deepStrictEqual(order, ['life', 'biz', 'ra', 'rgar', 'inv', 'egar', 'med', 'will', 'st'], 'on the page right after Personal Risk Covers');
  assert.ok(P.cond.any && P.cond.any.some(c => c.f === 'bizowner') && P.cond.any.some(c => c.rows === 'bizpol') && P.cond.any.some(c => c.f === 'km_req'), 'shown for a business owner, or when business assurance is held or asked for (Paul, 12:31)');
  const idx = V.buildIndex(schema);
  assert.strictEqual(V.interpret(idx.byId.pr_biz, 'yes').value, schema.PRIORITY);
  assert.strictEqual(V.interpret(idx.byId.pr_biz, 'let me think about it').value, schema.UNSURE);
});

test('not a priority switches the business assurance quotes off and leaves them out of the action points; a green Business Assurance is in the Priorities box', () => {
  const s = jacob();
  assert.ok(A.local(s).some(l => /buy & sell quote/i.test(l)));
  set(s, 'pr_biz', schema.PRIORITY);
  assert.ok(A.focusFacts(s).areas.some(a => a.number === 2 && a.area === 'Business Assurance' && (a.quotes_to_request || []).some(q => /buy & sell/i.test(q))));
  set(s, 'pr_biz', schema.NOT_PRIORITY);
  assert.ok(!A.local(s).some(l => /buy & sell/i.test(l)), 'a declined area asks for nothing');
  assert.ok(!(A.facts(s).business_policies), 'and its policies are not chased');
});

test('one schedule request per insurer, naming every product, the business assurance policy included', () => {
  const pts = A.local(jacob()), om = pts.filter(l => /Old Mutual policy schedule/.test(l));
  assert.deepStrictEqual(om, ['Follow up with the client Jacob for the Old Mutual policy schedules, asked for in the meeting: personal risk policy, retirement annuity, endowment and keyman policy.'], pts.join(' | '));
  assert.ok(!pts.some(l => /await client response/i.test(l)));
});

test('the points come under the fixed headings, each under its heading, in Paul\'s order, with the group numbers kept', () => {
  const s = jacob(), box = A.text(A.local(s), s).split('\n');
  assert.strictEqual(box[0], 'Sitamah, please action these for the client Jacob Pretorius:');
  const heads = box.filter(l => /^\d{1,2}\. /.test(l));
  assert.deepStrictEqual(heads, ['1. Paperwork', '2. Personal risk', '3. Business assurance', '4. Retirement', '6. Education', '10. Next meeting']);
  const under = h => { const i = box.indexOf(h), out = []; for (let j = i + 1; j < box.length && /^- /.test(box[j]); j++) out.push(box[j]); return out; };
  assert.ok(under('1. Paperwork').some(l => /LOA/.test(l)) && under('1. Paperwork').some(l => /Old Mutual policy schedules/.test(l)));
  assert.ok(under('2. Personal risk').every(l => /FNA/.test(l)));
  assert.deepStrictEqual(under('3. Business assurance'), ['- Once the existing business assurance schedules are in, request a Buy & sell quote (still needed: the insurer, the agreed cover value and the basis of the value)']);       // a point ending in a bracket takes no full stop (as before)
  assert.ok(under('4. Retirement').some(l => /RGAR/.test(l)));
  assert.deepStrictEqual(under('6. Education'), ['- Request an investment quote (tax-free savings) for Mia\'s education.', '- Request an investment quote (tax-free savings) for Luke\'s education.']);
  assert.deepStrictEqual(under('10. Next meeting'), ['- Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00.']);
  heads.forEach(h => assert.ok(util.headingKind('pa', h), h + ' is bold on the screen and in the PDF'));
  assert.ok(!util.headingKind('pa', '- 1. Paperwork') && !util.headingKind('pa', '8. Other') && !util.headingKind('pa', '11. Will'));
});

test('a point Claude wrote is placed in the group Claude gave, else by its words; waiting is taken off any point; the same point is never twice', () => {
  const s = jacob();
  const t = A.text(['Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00.', 'Ask Valerie to contact the client Jacob about medical aid.', 'Follow up with the client Jacob for the Liberty policy schedule: await client response.', 'Request a keyman quote.', 'Request a keyman quote.', 'Check the note.'], s, [0, 0, 0, 0, 0, 4]).split('\n');
  assert.deepStrictEqual(t.slice(1), ['1. Paperwork', '- Follow up with the client Jacob for the Liberty policy schedule.', '3. Business assurance', '- Request a keyman quote.', '4. Retirement', '- Check the note.', '7. Medical aid and gap', '- Ask Valerie to contact the client Jacob about medical aid.', '10. Next meeting', '- Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00.']);
  const moved = A.text(['Request a keyman quote.'], s, [8]).split('\n');
  assert.deepStrictEqual(moved.slice(1), ['3. Business assurance', '- Request a keyman quote.'], 'a point Claude put under the wrong heading is moved to the heading its words belong to');
  assert.strictEqual(A.noAwait('Request the schedule (pending).'), 'Request the schedule.');
  assert.strictEqual(A.noAwait('Pending: the schedules.'), '', 'a line that is only a status is dropped');
  assert.strictEqual(A.noAwait('Follow up with the client Jacob for the schedules, await the client\'s response.'), 'Follow up with the client Jacob for the schedules.');
  assert.strictEqual(A.noAwait('Draw the schedules from Astute.'), 'Draw the schedules from Astute.');
  [['Request a BrightRock Fractured FNA quote.', 2], ['Ask the client whether there is credit life with Absa on the vehicle finance.', 2], ['Request a contingent liability quote from Nedbank.', 3],
   ['Ask the client for the Old Mutual policy schedule: keyman policy.', 1], ['Request a retirement annuity quote from Sanlam.', 4], ['Request an education goal analysis (EGAR).', 6],
   ['Ask Capital Legacy to contact the client about the will.', 8], ['Ask Cameron to contact the client about short-term insurance.', 9], ['Ask Valerie to contact the client about gap cover.', 7], ['Request an investment quote (endowment) from Allan Gray.', 5],
   ['Follow up with the client on Retirement Planning: needs to check the budget before deciding.', 4], ['Follow up with the client on Will: needs to think about it before deciding.', 8], ['Send the client the LOA to sign.', 1]].forEach(([l, g]) => assert.strictEqual(A.groupOf(l), g, l));
});

test('education quotes: one per child, named when there is one quote for each child; otherwise each says which of them it is; never two identical lines', () => {
  const s = jacob(); store.addRow(s, 'kids', { name: 'Ava' });
  const edu = A.local(s).filter(l => /education/.test(l));
  assert.deepStrictEqual(edu, ['Request an investment quote (tax-free savings, education quote 1 of 2)', 'Request an investment quote (tax-free savings, education quote 2 of 2)']);
});

test('a BrightRock reduced quote is not "based on the shortfall quote if applicable" when no shortfall quote is asked for', () => {
  const s = fresh(); set(s, 'has_group', 'Yes'); set(s, 'bf_fna_req', 'Request a quote'); store.addRow(s, 'bfred', { req: 'Request a quote', amt: 'R 1 500.00' });          // group risk Yes: a shortfall quote can be asked for (Paul 19/12 20:07)
  assert.ok(A.local(s).some(l => /reduced quote at R 1 500 p\.m\.: BR Reduced Quote based on BR FNA Quote\.$/.test(l)), A.local(s).join(' | '));
  set(s, 'bf_sf_req', 'Request a quote');
  assert.ok(A.local(s).some(l => l.endsWith(schema.brBasis.red + '.')), 'with a shortfall quote the basis is as before');
});

test('the purpose of the next appointment: heard, kept in the saved file, in the point, and gone when that appointment has passed', () => {
  assert.strictEqual(V.apptPurpose('We\'ll meet again next Tuesday at ten to go through the quotes.'), 'go through the quotes');
  assert.strictEqual(V.apptPurpose('Let us set up the next meeting so we can go over your options, okay'), 'go over the options');
  assert.strictEqual(V.apptPurpose('Great, and we will walk you through the proposals', 'When can we meet again?'), 'walk the client through the proposals', 'the line after the appointment line');
  assert.strictEqual(V.apptPurpose('I want to go through your debts now'), '', 'no appointment in the talk: not a purpose');
  assert.strictEqual(V.apptPurpose('Next appointment is Friday.'), '', 'no purpose said');
  const s = jacob(); s.apptPurpose = { text: 'go through the quotes', said: 'We\'ll meet again next Tuesday at ten to go through the quotes.', at: '2026-12-01T10:00:00Z' };
  assert.strictEqual(A.facts(s).appointment_purpose, 'go through the quotes');
  assert.ok(A.local(s).includes('Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00 to go through the quotes.'));
  const back = store.fromJSON(store.toJSON(s));
  assert.strictEqual(back.apptPurpose.text, 'go through the quotes', 'kept when the file is saved and opened');
  assert.ok(!('apptPurpose' in JSON.parse(store.toJSON(fresh()))), 'a file with no purpose has no new key');
  store.recordAppt(back, 'Completed');
  assert.ok(!back.apptPurpose && !A.facts(back).appointment_purpose, 'the purpose was that appointment\'s');
  const n = fresh(); n.apptPurpose = { text: 'sign the forms' };
  assert.strictEqual(A.local(n).pop(), 'Set up a follow-up appointment with the client (date and time to be agreed).', 'no appointment held: the purpose waits for one');
});

test('Claude is told the groups, one request per insurer, no waiting, no duplicates and the purpose; its groups come back; the plain appointment point carries the purpose', async () => {
  const sys = AI.ACTIONS_SYSTEM || '';
  ['"group"', 'ONE SCHEDULE REQUEST PER INSURER', 'never write "await client response"', 'NO DUPLICATES', 'appointment_purpose', '"business_policies"'].forEach(w => assert.ok(sys.includes(w) || require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'js', 'voice-ai.js'), 'utf8').includes(w), w));
  const s = jacob(); s.apptPurpose = { text: 'go through the quotes' };
  const f = A.facts(s);
  const r = await AI.actionPointsFull({ ask: () => Promise.resolve('{"points": [{"text": "Send the client Jacob the LOA to sign.", "group": 1, "from": "loa"}, {"text": "Request a BrightRock Fractured FNA quote (New Business): BR FNA Quote based on Fact Find.", "group": 9, "from": "quotes"}]}'), model: 'm', facts: f });
  assert.deepStrictEqual(r.groups, [1, 9, 10], 'the groups Claude gave (the page checks them against the words)');
  assert.strictEqual(r.points[2], 'Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00 to go through the quotes.');
  const box = A.text(r.points, s, r.groups).split('\n');
  assert.deepStrictEqual(box.slice(1), ['1. Paperwork', '- Send the client Jacob the LOA to sign.', '2. Personal risk', '- Request a BrightRock Fractured FNA quote (New Business): BR FNA Quote based on Fact Find.', '10. Next meeting', '- Set up a follow-up appointment with the client Jacob for Tuesday 08/12/2026 at 10:00 to go through the quotes.'], 'the FNA quote Claude put under 9 is moved to Personal risk');
  const ok = await AI.actionPointsFull({ ask: () => Promise.resolve('{"points": [{"text": "Ask the client Jacob for the Old Mutual policy schedule: keyman policy.", "group": 1, "from": "business_policies"}]}'), model: 'm', facts: f });
  assert.ok(ok.points[0].includes('keyman policy'), 'a point from the business policies keeps its source');
});

test('the Priorities box prompt counts nine areas', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'voice-ai.js'), 'utf8'), /nine priority areas, numbered 1 to 9/);
});

/* Found by a review of the finished build (all fixed before the report). */
test('review: Business Assurance asks for nothing for a client who is not a business owner, even with a decision left in the file', () => {
  const s = fresh(); set(s, 'pr_biz', schema.PRIORITY); set(s, 'pr_biz_cm', 'Look at keyman cover');
  assert.ok(!A.focusFacts(s).areas.some(a => a.number === 2), 'not in the Priorities box');
  assert.ok(!A.facts(s).instructions.some(i => i.id === 'pr_biz_cm'), 'its comment is not an instruction');
  const prio = schema.sections.find(x => x.id === 'prio'), head = prio.blocks.find(b => b.pri === 'biz' && b.head);
  assert.deepStrictEqual(head.cond, schema.panelsById.biz.cond, 'the decision block follows the area');
});
test('review: a point that only mentions the follow-up appointment is not the booking (the LOA "Not now" stays in Paperwork)', () => {
  const s = fresh(); set(s, 'fname', 'Jacob'); set(s, 'loa', 'Not now');
  const box = A.text(A.local(s), s).split('\n');
  assert.deepStrictEqual(box.slice(1, 3), ['1. Paperwork', '- Do not send the LOA to the client Jacob yet: not ready to sign. Raise it again at the follow-up appointment.']);
  assert.strictEqual(A.groupOf('Remind the adviser to review the will at the next meeting.'), 8);
});
test('review: ordinary talk is not the purpose of the next appointment', () => {
  assert.strictEqual(V.apptPurpose('I will come back to you and discuss it with my wife'), '', 'the client putting a decision off');
  assert.strictEqual(V.apptPurpose('Your next appointment with your doctor, and review your medication'), '');
  assert.strictEqual(V.apptPurpose('I want to review my budget first', 'Let us book the next appointment for Tuesday'), '', 'a bare "to" in the line after an appointment line');
});
test('review: a different appointment date drops the purpose of the old one; the same date keeps it', () => {
  const t = fresh(); t.apptPurpose = { text: 'go through the quotes', date: '08/12/2027' };
  store.setField(t, 'next_appt', '08/12/2027'); assert.ok(t.apptPurpose);
  store.setField(t, 'next_appt', '09/12/2027'); assert.ok(!t.apptPurpose);
  const u = store.fromJSON(store.toJSON(Object.assign(fresh(), { apptPurpose: { text: 'sign the forms', date: '08/12/2027' } })));
  assert.strictEqual(u.apptPurpose.date, '08/12/2027', 'the date it belongs to is kept in the file');
});
test('review: waiting is taken off without breaking the sentence, and a point that is only waiting is dropped', () => {
  assert.strictEqual(A.noAwait('Follow up for schedules, then await the client\'s reply.'), 'Follow up for schedules.');
  assert.strictEqual(A.noAwait('Await client response before booking the meeting.'), '');
  assert.strictEqual(A.noAwait('Draw them. Await client response.'), 'Draw them.');
});

test('Paul 13:11: a heading for every area covered, in the page\'s order; a declined area has ONE line "Not a priority"; an area not covered has no heading', () => {
  const s = fresh(); set(s, 'fname', 'Thandi'); set(s, 'sname', 'Dlamini');
  set(s, 'pr_life', schema.PRIORITY); set(s, 'pr_rgar', schema.PRIORITY); set(s, 'pr_will', schema.NOT_PRIORITY); set(s, 'pr_st', schema.PRIORITY);
  set(s, 'bf_fna_req', 'Request a quote'); set(s, 'ref_sti', 'Cameron to contact client');
  const box = A.text(A.local(s), s).split('\n');
  assert.deepStrictEqual(box, ['Sitamah, please action these for the client Thandi Dlamini:', '2. Personal risk', '- Request a BrightRock Fractured FNA quote: BR FNA Quote based on Fact Find.', '4. Retirement', '- Nothing asked for yet.', '8. Will', '- Not a priority.', '9. Short-term', '- Ask Cameron to contact the client Thandi about short-term insurance.', '10. Next meeting', '- Set up a follow-up appointment with the client Thandi (date and time to be agreed).']);
  assert.deepStrictEqual(A.GROUPS.slice(1), ['Paperwork', 'Personal risk', 'Business assurance', 'Retirement', 'Investments', 'Education', 'Medical aid and gap', 'Will', 'Short-term', 'Next meeting'], 'the fixed words, in the fixed order');
  set(s, 'pr_ra', schema.PRIORITY); set(s, 'pr_rgar', schema.NOT_PRIORITY);
  assert.ok(!A.text(A.local(s), s).includes('4. Retirement\n- Not a priority.'), 'a heading with two areas says Not a priority only when both are declined');
  set(s, 'pr_ra', schema.NOT_PRIORITY);
  assert.ok(A.text(A.local(s), s).includes('4. Retirement\n- Not a priority.'));
  const n = fresh(); set(n, 'pr_biz', schema.NOT_PRIORITY);
  assert.ok(!/Business assurance/.test(A.text(A.local(n), n)), 'Business Assurance for a client with no business is not covered');
});

test('option A (Paul, 13:52): a like-for-like quote next to FNA, Shortfall and Reduced; a reduced quote sized at the current spend or at a specific spend', () => {
  assert.ok(schema.fieldsById.bf_lfl_req && schema.fieldsById.lfl_req && schema.fieldsById.lfl_ins, 'the like-for-like lines exist in both columns');
  assert.ok(schema.lists.bfred.cols.some(c => c.k === 'size') && schema.lists.redq.cols.some(c => c.k === 'size'), 'the reduced lines have "Sized at"');
  const s = fresh(); set(s, 'fname', 'Thandi'); set(s, 'sname', 'Dlamini'); set(s, 'pr_life', schema.PRIORITY); set(s, 'has_risk', 'Yes');
  store.addRow(s, 'risk'); s.l.risk[0].d.prov = 'Discovery';
  set(s, 'bf_lfl_req', 'Request a quote'); set(s, 'bf_lfl_type', 'Servicing');
  store.addRow(s, 'bfred'); Object.assign(s.l.bfred[0].d, { req: 'Request a quote', size: "The client's current spend" });
  store.addRow(s, 'bfred'); Object.assign(s.l.bfred[1].d, { req: 'Request a quote', size: 'A specific spend', amt: 'R 2 500.00' });
  const pts = A.local(s).join('\n');
  assert.match(pts, /like-for-like quote \(Servicing\) based on the current Discovery policy schedule \(still needed: the schedule\)/);
  assert.match(pts, /reduced quote at the current spend[^\n]*\(still needed: the current premium from the schedule\)/);
  assert.match(pts, /reduced quote at R 2 500(?:\.00)? p\.m\./);
  s.l.risk[0].d.spend = 'R 1 800.00';
  assert.match(A.local(s).join('\n'), /reduced quote at the current spend of R 1 800(?:\.00)? p\.m\./, 'a known spend is used');
});

test('Paul 12:31: Business Assurance shows when business assurance is held or asked for, not only for a business owner', () => {
  const calc = require('../app/js/calc.js'), on = s => calc.showIf(schema.panelsById.biz.cond, store.ctxFor(s));
  const b = fresh(); assert.ok(!on(b), 'not for a blank client');
  const k = fresh(); set(k, 'km_req', 'Request a quote'); assert.ok(on(k), 'a keyman quote asked for');
  const a = fresh(); set(a, 'biz_assur', 'Yes'); assert.ok(on(a), 'business assurance in place');
  const p = fresh(); store.addRow(p, 'bizpol'); p.l.bizpol[0].d.prov = 'Sanlam'; assert.ok(on(p), 'a business policy on the form');
});
