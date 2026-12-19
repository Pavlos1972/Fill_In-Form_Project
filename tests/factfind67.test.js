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

/* ---- F11 (Paul 14/12 11:10): the benefit-led Benefit change quote, in both lanes ---- */
const A = require(base + '/js/actions.js'), SUM = require(base + '/js/summary.js'), VAL = require(base + '/js/validate.js');
const REQ = 'Request a quote';
const chgClient = () => { const s = fresh(); set(s, 'fname', 'Nomsa'); set(s, 'pr_life', schema.PRIORITY); store.addRow(s, 'risk', { prov: 'BrightRock' }); return s; };

test('F11: a Benefit change quote in both lanes: request, type, policy number (insurer on the standard side), and a What to change list', () => {
  const life = schema.sections.find(x => x.id === 'prio').blocks.filter(b => b.pri === 'life' && b.row === 'chg');
  assert.deepStrictEqual(life.map(b => b.lane), ['br', 'std']);
  assert.deepStrictEqual(life.map(b => b.fields.map(f => f.id).join() + '|' + b.list), ['bf_chg_req,bf_chg_type,bf_chg_pol,bf_chg_what|bfchg', 'chg_req,chg_type,chg_ins,chg_pol,chg_what|chgq']);          // 6.8: What to change as text; the lists stay in the file, off screen
  assert.ok(life.every(b => b.listCond && b.listCond.never));
  ['bfchg', 'chgq'].forEach(k => {
    assert.deepStrictEqual(schema.lists[k].cols.map(c => c.k), ['ben', 'chg', 'amt', 'note']);
    assert.deepStrictEqual(schema.lists[k].cols[1].o.filter(o => !/^Decrease/.test(o)), ['Add', 'Increase to', 'Increase by', 'Remove', 'Keep as is']);      // 6.7.2 added Decrease to / Decrease by (tests/factfind672.test.js)
    assert.ok(schema.lists[k].cols[0].o.includes('Severe illness') && schema.lists[k].cols[0].o.includes('Income protector'));
  });
  assert.ok(!life.some(b => b.fields.some(f => /monthly|amount/i.test(f.l))), 'no monthly amount is asked');
});

test('F11: the action point names the policy and each change; no "monthly amount is missing"; never a reduced quote', () => {
  const s = chgClient();
  set(s, 'bf_chg_req', REQ); set(s, 'bf_chg_type', 'Servicing'); set(s, 'bf_chg_pol', '40012345');
  store.addRow(s, 'bfchg', { ben: 'Severe illness', chg: 'Add', amt: 'R 500 000.00' });
  store.addRow(s, 'bfchg', { ben: 'Life cover', chg: 'Increase to', amt: 'R 2 000 000.00' });
  store.addRow(s, 'bfchg', { ben: 'Income protector', chg: 'Keep as is' });
  const pts = A.local(s).join('\n');
  assert.match(pts, /Request a BrightRock servicing benefit change quote on policy 40012345: add severe illness of R ?500 000(?:\.00)?, increase life cover to R ?2 000 000(?:\.00)?, keep income protector as is\./);
  assert.ok(!/reduced quote/i.test(pts));
  const q = A.facts(s).quotes.find(x => x.quote === 'Benefit change quote');
  assert.ok(q && !q.monthly_amount && q.changes.length === 3);
  const w = JSON.stringify(VAL.check(store.ctxFor(s)));
  assert.ok(!/monthly amount is missing/.test(w));
  set(s, 'chg_req', REQ); set(s, 'chg_type', 'New Business'); set(s, 'chg_ins', 'Old Mutual');
  store.addRow(s, 'chgq', { ben: 'Lump sum disability', chg: 'Remove' });
  assert.match(A.local(s).join('\n'), /Request a standard new business benefit change quote from Old Mutual: remove lump sum disability\./);
});

test('F11: the PDF prints the request and What to change; the area summary names the changes', () => {
  const s = chgClient(); set(s, 'bf_chg_req', REQ); set(s, 'bf_chg_type', 'Servicing'); store.addRow(s, 'bfchg', { ben: 'Household protector', chg: 'Increase by', amt: 'R 1 000.00' });
  const pdfSrc = require('fs').readFileSync(base + '/js/pdf.js', 'utf8');
  assert.match(pdfSrc, /'chg'\) items\.push\(\{ label: 'What to change'/, '6.8: the card prints its What to change text');          // the change rows open as that text (store.chgText)
  assert.match(store.chgText(s.l.bfchg), /Household protector/);
  const lines = SUM.local ? SUM.local(s, 'life') : null;
  const txt = JSON.stringify(lines || SUM.areaData(s, 'life'));
  assert.match(txt, /benefit change quote|bfchg/i);
});

/* ---- F13 (Paul 14/12): the spouse is also a client: her or his own Fact Find pre-fills the spouse's details ---- */
const spouseFile = o => JSON.stringify({ app: 'wr-fact-find', schema: '6.7', f: Object.fromEntries(Object.entries(Object.assign({ fname: 'Lerato', sname: 'Mokoena', cell: '082 555 0199', occ: 'Teacher', marr_date: '14/03/2010' }, o || {})).map(([k, v]) => [k, { v: v, st: 'confirmed' }])), l: {} });
test('F13: the spouse\'s telephone, occupation and date of marriage come from the spouse\'s own Fact Find, amber, empty boxes only', () => {
  const s = fresh(); set(s, 'fname', 'Sipho'); set(s, 'sname', 'Mokoena'); set(s, 'marital', 'Married in community of property'); set(s, 'sp_name', 'Lerato');
  assert.deepStrictEqual(store.spouseWho(s), { fname: 'Lerato', sname: 'Mokoena' });
  set(s, 'sp_occ', 'Nurse', 'confirmed');
  const got = store.spouseFill(s, spouseFile());
  assert.deepStrictEqual(got.sort(), ['marr_date', 'sp_tel']);
  assert.deepStrictEqual([v(s, 'sp_tel'), s.f.sp_tel.st, v(s, 'marr_date'), s.f.marr_date.st], ['082 555 0199', 'verify', '14/03/2010', 'verify']);
  assert.strictEqual(v(s, 'sp_occ'), 'Nurse', 'a confirmed answer is never written over');
  const t = fresh(); set(t, 'fname', 'Sipho'); set(t, 'sname', 'Mokoena'); set(t, 'marital', 'Married in community of property'); set(t, 'sp_name', 'Lerato');
  assert.deepStrictEqual(store.spouseFill(t, spouseFile({ fname: 'Thabo' })), [], 'another person\'s file fills nothing');
  assert.deepStrictEqual(store.spouseFill(t, spouseFile({ fname: 'Sipho' })), [], 'the client\'s own file is never the spouse\'s');
  const ui = require('fs').readFileSync(base + '/js/ui.js', 'utf8');
  assert.match(ui, /function spouseSoon\(\)/); assert.match(ui, /FU\.factFindFile\(\{ sname: who\.sname, fname: who\.fname \}, false\)/);
});

/* ---- the voice faults of a real meeting (F1-F10, M1-M10, D1): invented words and figures only ---- */
const V = require(base + '/js/voice.js'), L = require(base + '/js/listen.js'), AI = require(base + '/js/voice-ai.js');
const fs = require('fs'), UI = fs.readFileSync(base + '/js/ui.js', 'utf8'), LSN = fs.readFileSync(base + '/js/listen.js', 'utf8');
const guard = (acts, text, prev, who) => V.guardLine(acts, { text, who: who || 'client', prev: prev ? [{ text: prev, who: 'adviser' }] : [], value: () => 'R 1 000.00' });

test('F1: a removal matches a row by its own words; quote talk never edits the Debts list; a removal waits for a yes, with undo', () => {
  const rows = [{ type: 'Home loan', prov: 'Bank A', desc: 'Flat in Riverbend' }, { type: 'Vehicle finance', prov: 'Bank B' }];
  assert.ok(V.removeDebtRef('remove the bond on the Seaview property', rows, -1).error, 'a place no row names removes nothing');
  assert.deepStrictEqual(V.removeDebtRef('remove the bond on the Riverbend flat', rows, -1).is, [0]);
  assert.strictEqual(V.removalAllowed('take the bond out of the reduced quote', 'prio'), false);
  assert.strictEqual(V.removalAllowed('remove debt 2', 'debts'), true);
  assert.match(UI, /function vmAskRemove\(/); assert.match(UI, /vm\.removeAsk && vmRemoveAnswer\(text\)/); assert.match(UI, /return void vmAskRemove\(a\.list, \[rri\]\)/);
});
test('F2: a no to "employed by <name>?" corrects the employer, never Employed or Business owner', () => {
  const r = guard([{ do: 'fill', field: 'employed', value: 'No' }, { do: 'fill', field: 'bizowner', value: 'Yes' }, { do: 'fill', field: 'employer', value: 'Delta Works' }], 'No, it is Delta Works now', 'You are employed by Gamma Traders?');
  assert.deepStrictEqual(r.map(a => a.field), ['employer']);
});
test('F3: "leave it as before" keeps the stored values', () => {
  assert.strictEqual(guard([{ do: 'fill', field: 'd_supo', value: '20' }], 'Leave it as before, maybe 20 percent supervising').length, 0);
});
test('F4: a servicing quote on the current BrightRock policy is the BrightRock lane, never the standard FNA', () => {
  const r = guard([{ do: 'fill', field: 'fna_req', value: 'Request a quote' }, { do: 'fill', field: 'fna_ins', value: 'BrightRock (standard)' }], 'We need a servicing quote on the current BrightRock policy to add severe illness', null, 'adviser');
  assert.deepStrictEqual(r.map(a => a.field + '=' + a.value), ['bf_chg_req=Request a quote', 'bf_chg_type=Servicing']);
});
test('F5: a date or a time is never an amount; a made-up time is still caught as a time', () => {
  const src = '{"appointment":"Thursday 17/12/2026 at 14:00"}';
  assert.strictEqual(AI.ungroundedAmount('Set up a follow-up appointment for Thursday 17/12/2026 at 14:00.', '{"appointment":"Thursday 17/12"}'), false);
  assert.strictEqual(AI.ungroundedTime('... Thursday 17/12/2026 at 14h00.', src), false);
  assert.strictEqual(AI.ungroundedTime('... Thursday 17/12/2026 at 15:30.', src), true);
});
test('F6 / M6: an unplaced point keeps its "not" and "only"; a line cut at the clip limit is marked and read with the next one', () => {
  assert.match(AI.SYSTEM, /keeps the meaning exactly, above all a "not"/);
  assert.match(UI, /continues: vmContinues\(entry, recent\)/); assert.match(fs.readFileSync(base + '/js/voice-ai.js', 'utf8'), /body\.newest\.continues/);
  const RATE = 16000, seg = L.segmenter(), sp = s => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => 0.2 * Math.sin(i * 0.3)), nz = s => new Float32Array(Math.round(s * RATE));
  let out = []; [nz(0.5), sp(20), nz(1.5)].forEach(x => { out = out.concat(seg.push(x)); });
  assert.ok(out[0].cut === true && out[0].length / RATE > 14.5, 'the old cut at 14 s is gone; the cut-off line is marked');
});
test('F7: half an e-mail address is held, never written', () => {
  assert.match(UI, /half an address \(no @, or no domain after it\) is never written/);
  assert.ok(!/no @ yet\): put in the box as heard/.test(UI));
});
test('F8: "Yeah, 0411" after the read-back agrees, it never starts the number again', () => {
  assert.match(UI, /a confirming repeat|repeats part of it to agree/);
});
test('F9: a no answer leaves a telephone box empty', () => {
  assert.strictEqual(guard([{ do: 'fill', field: 'work_cell', value: 'None' }], 'At all.').length, 0);
  assert.strictEqual(guard([{ do: 'fill', field: 'home', value: 'None' }], 'so no home number', null, 'adviser').length, 0);
  assert.strictEqual(guard([{ do: 'fill', field: 'home', value: 'None' }], 'I don\'t have a home number').length, 1);
});
test('F10 / M9: only the adviser moves the screen, and a question never does', () => {
  assert.strictEqual(guard([{ do: 'section', section: 'kids' }], 'the children').length, 0);
  assert.strictEqual(guard([{ do: 'cmd', cmd: { type: 'goto' } }], 'So no investment?', null, 'adviser').length, 0);
  assert.strictEqual(guard([{ do: 'section', section: 'kids' }], 'Let\'s talk about the children', null, 'adviser').length, 1);
});
test('M1 / M2: a bare yes to a negative question, or to "let\'s talk about ...", confirms nothing', () => {
  assert.strictEqual(guard([{ do: 'confirm', field: 'bizowner' }], 'Yes', 'So you\'re not a business owner?').length, 0);
  assert.strictEqual(guard([{ do: 'confirm', field: 'gross' }], 'Sure', 'Let\'s talk about your income').length, 0);
  assert.strictEqual(guard([{ do: 'confirm', field: 'gross' }], 'Yes', 'Is your gross income still R50 000?').length, 1);
});
test('M3: two figures said together never become one figure', () => {
  assert.strictEqual(guard([{ do: 'cell', list: 'kids', col: 'cost', value: 'R 6 250.00' }], '62 and 5').length, 0);
  assert.strictEqual(guard([{ do: 'cell', list: 'kids', col: 'cost', value: 'R 6 250.00' }], 'about 6 250 a month').length, 1);
});
test('M4 / M5: an echo the sound could not hold is dropped; a repeated phrase is kept once, never the whole line', () => {
  assert.strictEqual(L.isRepeatEcho('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen', '', 1.35), true);
  assert.strictEqual(L.cleanTranscript('Ja, ja, ja, ja. And we had a conversation about the flat'), 'Ja. And we had a conversation about the flat');
  assert.strictEqual(L.cleanTranscript('This Friday, this Friday, this Friday.'), 'This Friday.');
});
test('M7 / M8 / M10: the box holds it, so never "not placed"; "not a priority right now" reaches the area talked about; agreeing confirms only the line just before', () => {
  assert.match(UI, /\(M7\): the box already holds it/);
  assert.deepStrictEqual(V.priorityFor('So that\'s not a priority right now', ['The short-term insurance is with another broker'], schema), { field: 'pr_st', value: schema.NOT_PRIORITY });
  assert.match(UI, /\(M10, a real meeting\)/);
});
test('D1: a clip with no answer after 5 s is sent once more; the first good answer wins', () => {
  assert.match(LSN, /clip sent again/); assert.match(LSN, /o\.resendMs \|\| 5000/);
});

/* ---- S1-S4 (Paul 14/12: the meeting's Fact Find was not found saved): nothing unsaved is replaced without a question or a backup ---- */
test('S1-S4: Open asks first; a replaced unsaved form is kept as a backup per client (Recover…); the red "Meeting not saved" bar after listening stops', () => {
  const FSY = require(base + '/js/filesync.js');
  assert.strictEqual(typeof FSY.backupAdd, 'function');
  let list = []; for (let i = 0; i < 5; i++) list = FSY.backupAdd(list, { who: { fname: 'Ayanda', sname: 'Khumalo' }, text: 't' + i });
  list = FSY.backupAdd(list, { who: { fname: 'Pieter', sname: 'Botha' }, text: 'p' });
  assert.deepStrictEqual(list.map(x => x.text), ['p', 't4', 't3', 't2'], 'the last three of each client, newest first');
  assert.match(UI, /function chooseFile\(\) \{\n    if \(dirty && !onDisk\) return askUnsaved\(/);
  assert.match(UI, /backupNow\('replaced by Open'\)/); assert.match(UI, /backupNow\('replaced by Reload/); assert.match(UI, /FS\.keepBackup\(store\.toJSON\(stale\)/);
  assert.match(UI, /<b>Meeting not saved<\/b>/); assert.match(UI, /l\.stop\(\); unsavedBar\(\);/);
  assert.match(fs.readFileSync(base + '/index.html', 'utf8'), /id="btnRecover"/);
});
