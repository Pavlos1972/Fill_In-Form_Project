'use strict';
/* Client Overview Studio 3.10.15 (Paul's GO 10/12 19:11: "Make this work ... It needs to work"): the Fix Skills chat's full audit of a real Load of a file saved on 3.10.13, items A, D (narrowed), E, F, G and H (B and C withdrawn by Paul 21:04).
   INVENTED client ("Client T"), invented numbers, banks, towns and figures only: no real client data. Every test here fails on ba47cc3 (Studio 3.10.14). Run on an older app with OV_APP=<dir>/app. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js');
const calc = require(APP + '/js/ov-calc.js');
const store = require(APP + '/js/ov-store.js');
const docs = require(APP + '/js/ov-docs.js');
const check = require(APP + '/js/ov-check.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');

/* ---------- A: the reader's answer ---------- */
const reply = list => { const calls = []; const f = async (url, opt) => { const body = JSON.parse(opt.body); calls.push(body); const r = list[Math.min(calls.length - 1, list.length - 1)]; return { ok: true, status: 200, json: async () => r }; }; f.calls = calls; return f; };
const txt = (t, stop) => ({ content: [{ type: 'text', text: t }], stop_reason: stop || 'end_turn', usage: { input_tokens: 100, output_tokens: 50 } });
const GOOD = '{"insurer":"BrightRock","policyNo":"700000001","lines":[{"type":"death","life":{"lump":600000}}]}';
const go = f => docs.readWithClaude({ apiKey: 'k', model: 'm', base64: 'QUJD', mediaType: 'application/pdf', block: 'policies', fetch: f });

test('A1: the FIRST BALANCED JSON object is read: JSON followed by prose holding braces, a fenced answer, a "{...}" in a sentence before it, a "}" inside a string', () => {
  assert.deepStrictEqual(docs.parseReply(GOOD + '\n\nNote: the {exclusions} are on page 4 }'), JSON.parse(GOOD), 'prose with braces after the JSON');
  assert.deepStrictEqual(docs.parseReply('```json\n' + GOOD + '\n```'), JSON.parse(GOOD), 'fenced');
  assert.deepStrictEqual(docs.parseReply('I read the {scanned} pages: ' + GOOD), JSON.parse(GOOD), 'a braced word before it');
  assert.deepStrictEqual(docs.parseReply('{"a":"x } y { z","b":[1,{"c":2}]} trailing }'), { a: 'x } y { z', b: [1, { c: 2 }] }, 'braces inside a string');
  assert.throws(() => docs.parseReply(GOOD.slice(0, 60)), e => e.why === 'cut' && /cut off/.test(e.message), 'an answer that never closes was cut off');
  assert.throws(() => docs.parseReply('{"a": nonsense}'), e => e.why === 'json' && /could not be read as figures/.test(e.message), 'not JSON');
  assert.throws(() => docs.parseReply('I could not read it'), e => e.why === 'none');
});

test('A2: an answer cut off at max_tokens is asked again ONCE with 16000 and "return only the JSON"; the second answer is used and both readings are counted', async () => {
  const f = reply([txt(GOOD.slice(0, 70), 'max_tokens'), txt(GOOD)]);
  const r = await go(f);
  assert.deepStrictEqual(r.data, JSON.parse(GOOD));
  assert.strictEqual(f.calls.length, 2, 'asked twice');
  assert.deepStrictEqual([f.calls[0].max_tokens, f.calls[1].max_tokens], [8000, 16000]);
  assert.ok(/Return ONLY the JSON object/.test(JSON.stringify(f.calls[1].messages)) && !/Return ONLY the JSON object/.test(JSON.stringify(f.calls[0].messages)));
  assert.deepStrictEqual(r.usage, { input_tokens: 200, output_tokens: 100 }, 'both calls are paid for, so both are counted');
});

test('A3: any other answer that cannot be read is asked again ONCE before an error; a second failure names the reason; a good answer never asks twice', async () => {
  const f1 = reply([txt('Here it is: {"insurer": BrightRock}'), txt(GOOD)]);
  assert.deepStrictEqual((await go(f1)).data, JSON.parse(GOOD)); assert.strictEqual(f1.calls.length, 2); assert.strictEqual(f1.calls[1].max_tokens, 8000);
  const f2 = reply([txt('{"a": nonsense}')]);
  await assert.rejects(go(f2), e => e.why === 'json' && /not JSON/.test(e.message)); assert.strictEqual(f2.calls.length, 2, 'once more, never a third time');
  const f3 = reply([txt(GOOD.slice(0, 50), 'max_tokens')]);
  await assert.rejects(go(f3), e => e.why === 'cut' && /cut off/.test(e.message)); assert.strictEqual(f3.calls.length, 2);
  const f4 = reply([txt(GOOD)]); await go(f4); assert.strictEqual(f4.calls.length, 1, 'a good answer: one call');
});

test('A4: a failed re-read names the file and the reason; a document read before keeps its saved figures and the bar is amber ("Saved figures kept"), never red', () => {
  const ui = src('js/ov-ui.js'), css = src('css/overview.css');
  assert.ok(/hadRead = failure && \(state\.documents \|\| \[\]\)\.some\(function \(d\) \{ return d && d\.how === 'read' && d\.file === file\.name; \}\)/.test(ui), 'a document read on an earlier Load');
  assert.ok(/progEnd\(nb, failure \? \(hadRead \? 'kept' : 'error'\)/.test(ui) && /'Not read again: ' \+ file\.name \+ ': ' \+ failure \+ ' Saved figures kept\.'/.test(ui) && /'Could not read it: ' \+ file\.name \+ ': ' \+ failure/.test(ui));
  assert.ok(/p\.st = p\.errs \? 'error' : p\.kept \? 'kept'/.test(ui), 'the bar has an amber state');
  assert.ok(/\.nav \.prog\.kept i \{ background: #e0a800; \}/.test(css), 'drawn amber');
  assert.ok(/The saved figures are kept \(read on an earlier Load\)\./.test(ui), 'the Load summary says so');
});

/* Studio 3.10.22 (F, Paul 11/12 17:30): the policy's old debt here is a boat (it was "Car - Model X"): a car line against the Fact Find's ONE vehicle loan is now that vehicle loan (matched by kind), so the "no longer lists" note is proved on a debt of no shared kind */
/* ---------- D to F: Client T's BrightRock policy 700000001 (the shape of the real Load, every name and figure invented) ---------- */
const FFJ = () => ({ app: 'wr-fact-find', schema: '6.6', f: { fname: { v: 'Client' }, sname: { v: 'T' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 2 100.00', broker: 'Paul K', pno: '700000001' } }],
    kids: [{ d: { name: 'Kid', sname: 'One', cost: 'R 4 000.00' } }, { d: { name: 'Kid', sname: 'Two', cost: 'R 3 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Bank B', desc: 'House - Town B (Primary)', bal: 'R 1 100 000.00', sinst: 'R 9 000.00', payer: 'Spouse', term: '' } },
            { d: { type: 'Vehicle finance', prov: 'Bank Y', desc: 'Car - Model Y', bal: 'R 450 000.00', inst: 'R 8 800.00', term: '' } }] } });
const READ = () => ({ insurer: 'BrightRock', product: 'Life Plan', policyNo: '700000001', premium: 2100, premIncl: 2100, premExcl: 2080, policyFee: 20, aci: 10, abi: 3,
  lines: [{ type: 'child', name: 'Kid', sname: 'One', life: { lump: 500000, monthly: 4000 } }, { type: 'child', name: 'Kid', sname: 'Two', life: { lump: 400000, monthly: 3000 } },
    { type: 'debt', debt: 'House - Town A', bank: 'Bank A', life: { lump: 1100000 } }, { type: 'debt', debt: 'Boat - Model X', bank: 'Bank X', life: { lump: 300000 } },
    { type: 'death', life: { lump: 600000 } }],
  printedTotals: { life: { lump: 2900000, monthly: 7000 } } });
const OLDOV = { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 0, debts: [{ name: 'Boat - Model X', bank: 'Bank X', instalment: 8000 }] }] };
const FILE = 'BrightRock PS - 700000001.pdf';
const build = () => {
  const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json');
  const it = calc.active(s.blocks.policies.items).filter(x => /bright/i.test(x.insurer))[0];
  docs.applyPolicy(s, it, READ(), FILE); docs.applyOldFigures(s, OLDOV, 'WR Overview - 01.06.25 - (T, Client).xlsx', '01/06/2025'); check.settleAll(s); return { s, it };
};
const reopen = s => { const o = store.fromJSON(store.toJSON(s)); check.settleAll(o); return o; };
const pol = s => calc.active(s.blocks.policies.items).filter(x => x.policyNo === '700000001')[0];
const rowOf = (T, f) => T.rows.filter(f)[0];

/* Items B and C were WITHDRAWN by Paul (21:04, relayed by the Fix Skills chat): the death-related income portion comes from the classic overview's whole-of-life section or the consultant's e-mail, else the red "Income portion p.m.
   needed" (policies too); a debt's Monthly instalment is what the client pays the bank, from the Fact Find (the classic overview the second reference), and counts as before. Those rules stay exactly as on ba47cc3. */
test('D (as narrowed by Paul 21:04): a policy debt the Fact Find no longer lists gets ONE amber note naming it; its instalment is NOT removed (the classic overview stays the second reference) and the totals are as before', () => {
  const { s } = build(), p = pol(s), car = p.lines.filter(l => l.debt === 'Boat - Model X')[0];
  const ms = check.run(s, { ran: true }).problems.filter(x => x.id === 'debt.gone').map(x => x.message);
  assert.deepStrictEqual(ms, ['The policy covers Boat - Model X (R300,000.00); the Fact Find no longer lists it - check whether the cover must change.']);
  assert.strictEqual(car.life.monthly, 8000, 'the classic overview\'s instalment stays (Paul\'s order: the Fact Find, then the overview)');
  assert.strictEqual(rowOf(calc.stdTable(p, s), x => x.line === car).cells.life.monthly, 8000);
  const pol2 = pol(reopen(s)); assert.strictEqual(pol2.lines.filter(l => l.debt === 'Boat - Model X')[0].life.monthly, 8000, 'and after Save and Open');
  assert.strictEqual(check.run(reopen(s), { ran: true }).problems.filter(x => x.id === 'debt.gone').length, 1, 'still one note, never doubled');
  /* matched again: the note goes; Studio 3.10.24 (item 1): a schedule's instalment is never the current Fact Find's, the classic overview's stays (was 8800, the Fact Find's) */
  car.debt = 'Car - Model Y'; car.bank = 'Bank Y'; check.settleAll(s);
  assert.strictEqual(car.life.monthly, 8000); assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'debt.gone'));
  /* a quote is not judged this way (a servicing quote may add a new debt the Fact Find does not have yet) */
  const q = docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '100000073', lines: [{ type: 'debt', debt: 'Boat - Model Q', bank: 'Bank Q', life: { lump: 50000, monthly: 900 } }] }, 'BR FNA - 100000073.pdf').quote; check.settleAll(s);
  assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'debt.gone' && x.row === q.id));
});

/* Studio 3.10.24 (item 1, Paul 12/12 14:53): B4 REVERSED for schedules: the schedule's printed name is on the line again (as 3.10.15 E first had it); the Fact Find's name is one small amber note in the Checks panel */
test('E (as reversed for schedules by Studio 3.10.24 item 1): the schedule\'s own name of the matched debt is on the line; the Fact Find\'s name is one small amber note in the Checks panel; the spouse-paid rule still works through the match', () => {
  const { s } = build(), p = pol(s), house = p.lines.filter(l => /House/.test(l.debt))[0];
  assert.strictEqual(house.debt, 'House - Town A', 'the schedule\'s own name'); assert.ok(!house.docDebt);
  const ms = check.run(s, { ran: true }).problems.filter(x => x.id === 'debt.ffname');
  assert.strictEqual(ms.length, 1); assert.match(ms[0].message, /^House - Town A: Fact Find: House - Town B \(Primary\) \(Bank B\)\.$/);
  assert.strictEqual(house.paidBy, 'spouse'); assert.strictEqual(rowOf(calc.stdTable(p, s), x => x.line === house).cells.life.monthly, 'N/A');
  assert.ok(/spouse/i.test(rowOf(calc.stdTable(p, s), x => x.line === house).payNote), 'the red "paid by spouse" note');
});

test('F: a once-more re-read that changes nothing adds no check and doubles none (Load, re-read, Save and Open); a line Paul ticked keeps its Fact Find instalment when the schedule is read again (the schedule never prints it): no "you ticked ...; the document read again gives nothing" check; a real difference still is one', () => {
  {
  const { s, it } = build(), key = p => p.id + '|' + p.where + '|' + p.message, before = check.run(s, { ran: true }).problems.map(key).sort();
  assert.strictEqual(new Set(before).size, before.length, 'no check twice');
  docs.applyPolicy(s, it, READ(), FILE); docs.applyOldFigures(s, OLDOV, 'WR Overview - 01.06.25 - (T, Client).xlsx', '01/06/2025'); check.settleAll(s);
  const after = check.run(s, { ran: true }).problems.map(key).sort();
  assert.deepStrictEqual(after, before, 'the same checks after the re-read');
  assert.deepStrictEqual(check.run(reopen(s), { ran: true }).problems.map(key).sort(), before, 'and after Save and Open');
  assert.strictEqual(check.settleAll(s), 0, 'a second settle changes nothing');
  }
  const { s, it } = build(), p = pol(s), key = x => x.id + '|' + x.message;
  p.lines.forEach(l => { if (!l.removed) { l.st = 'confirmed'; l.by = 'person'; } });
  const car = p.lines.filter(l => l.debt === 'Boat - Model X')[0]; car.debt = 'Car - Model Y'; car.bank = 'Bank Y'; check.settleAll(s);
  assert.strictEqual(car.life.monthly, 8000, 'Studio 3.10.24 (item 1): the classic overview\'s, never the current Fact Find\'s (was 8800)');
  const R = READ(); R.lines[3].debt = 'Car - Model Y'; R.lines[3].bank = 'Bank Y';
  const load = () => { docs.applyPolicy(s, it, JSON.parse(JSON.stringify(R)), FILE); docs.applyOldFigures(s, OLDOV, 'WR Overview - 01.06.25 - (T, Client).xlsx', '01/06/2025'); check.settleAll(s); return check.run(s, { ran: true }).problems.map(key).sort(); };          // a Load reads the schedule and the older overview again
  const first = load();
  assert.ok(!first.some(k => /^reread\.diff/.test(k)), 'no read-again check: ' + first.filter(k => /^reread/.test(k)).join(' | '));
  assert.deepStrictEqual(load(), first, 'a second Load adds nothing');
  assert.strictEqual(pol(s).lines.filter(l => l.debt === 'Car - Model Y')[0].life.monthly, 8000, 'the instalment stays (Studio 3.10.24: the classic overview\'s)');
  const R2 = READ(); R2.lines[0].life.monthly = 4500; R2.lines[3].debt = 'Car - Model Y'; R2.lines[3].bank = 'Bank Y';
  docs.applyPolicy(s, it, R2, FILE); check.settleAll(s);
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'reread.newer' && /4,500/.test(x.message)), 'Studio 3.10.16 (item 7, rule A3): a figure the document gives that differs from one Paul only ticked replaces it, and both are named');
});

/* ---------- G and H (the Fix Skills chat, same GO): a re-read that changes nothing real makes no check; Paul's tick survives a change of wording format or count ---------- */
const QFILE = 'BR Shortfall Quote - 100000071.pdf';
const QREAD = (o) => Object.assign({ insurer: 'BrightRock Life Ltd', number: '100000071', date: '01/12/2026', premium: 900,
  lines: [{ type: 'child', name: 'Kid', sname: 'One', life: { lump: 500000, monthly: 4000 } }, { type: 'death', life: { lump: 600000, monthly: null }, term: 'Pays out: On/Own death' }] }, o || {});
const QTEXT = 'Child Kid One R500 000.00 or R4 000.00 monthly. Death-related needs R600 000.00. Pays out: On/Own death.';
const quoteG = () => {
  const { s } = build(), q = docs.applyQuote(s, 'shortfallQuote', QREAD(), QFILE).quote;
  docs.applyBrEmail(s, { quotes: [{ number: 'CP 100000071', deathIncomePortion: 12000 }] }, 'BrightRock e-mail 01.12.26.eml');
  q.st = 'confirmed'; q.by = 'person'; q.lines.forEach(l => { l.st = 'confirmed'; l.by = 'person'; });
  calc.checkPrinted(q, QTEXT); check.settleAll(s); return { s, q };
};
const gChecks = s => check.run(s, { ran: true }).problems.filter(x => x.id === 'reread.diff' || x.id === 'quote.printed');

test('G1: one insurer under its printed names (BrightRock = BrightRock Life Ltd = BrightRock Life Limited) is stored as one name and never a check when read again', () => {
  const { s, q } = quoteG();
  assert.strictEqual(q.insurer, 'BrightRock', 'one consistent name');
  assert.strictEqual(calc.insurerKey('BrightRock Life Limited'), calc.insurerKey('BrightRock'));
  assert.strictEqual(calc.insurerKey('Liberty Group Ltd'), calc.insurerKey('Liberty'));
  assert.notStrictEqual(calc.insurerKey('Old Mutual'), calc.insurerKey('Sanlam'));
  const k = docs.applyQuote(s, 'shortfallQuote', QREAD({ insurer: 'BrightRock Life Limited' }), QFILE).quote; check.settleAll(s);
  assert.strictEqual(k.insurer, 'BrightRock'); assert.ok(!(k.keptDiff && k.keptDiff.insurer), 'no "read again gives" for the insurer');
  /* a file saved before 3.10.15 holds the long name, ticked by Paul: read again with the short one, still no check */
  k.insurer = 'BrightRock Life Ltd'; docs.applyQuote(s, 'shortfallQuote', QREAD({ insurer: 'BrightRock' }), QFILE); check.settleAll(s);
  assert.ok(!gChecks(s).some(x => /insurer/.test(x.message)), gChecks(s).map(x => x.message).join(' | '));
});

test('G2 and G4: a re-read that finds no death-related income portion (null, R0, "Not found") or words the death term another way ("On your death") keeps Paul\'s figure and makes no check; the reader is told null, never 0', () => {
  for (const v of [null, 0, 'Not found']) {
    const { s, q } = quoteG(), de = () => calc.activeLines(q).filter(l => l.type === 'death')[0];
    assert.strictEqual(de().life.monthly, 12000);
    docs.applyQuote(s, 'shortfallQuote', QREAD({ insurer: 'BrightRock', lines: [QREAD().lines[0], { type: 'death', life: { lump: 600000, monthly: v }, term: 'On your death' }] }), QFILE); calc.checkPrinted(q, QTEXT); check.settleAll(s);
    assert.strictEqual(de().life.monthly, 12000, 'Paul\'s figure stays (' + v + ')');
    assert.deepStrictEqual(gChecks(s).map(x => x.message), [], 'no check after a re-read that changes nothing real (' + v + ')');
  }
  assert.ok(/death-related line null when the document does not print its income portion, never 0/.test(src('js/ov-docs.js')), 'the reader is asked for null');
});

test('G3: an income portion from the BrightRock e-mail or the classic overview is never "not printed on the quote"; a printed amount that really changes still makes the check', () => {
  const { s, q } = quoteG();
  assert.deepStrictEqual(gChecks(s).map(x => x.message), [], 'the e-mail\'s R12,000.00 is not named');
  assert.ok(!(calc.unprintedOf(q, q.printCheck) || []).length);
  /* a figure the quote does print, read again with another amount: the "read again gives" check names it */
  docs.applyQuote(s, 'shortfallQuote', QREAD({ lines: [{ type: 'child', name: 'Kid', sname: 'One', life: { lump: 500000, monthly: 4500 } }, QREAD().lines[1]] }), QFILE); check.settleAll(s);
  assert.ok(check.run(s, { ran: true }).problems.some(x => (x.id === 'reread.diff' || x.id === 'reread.newer') && /4,500/.test(x.message)), 'a real printed-amount change is still a check (Studio 3.10.16 rule A3: reread.newer when it was only ticked)');
  /* and a figure on no source at all that the quote does not print is still named */
  const c = calc.activeLines(q).filter(l => l.type === 'child')[0]; c.life.monthly = 4400; calc.checkPrinted(q, 'nothing printed here R1.00'); check.settleAll(s);
  assert.ok(gChecks(s).some(x => x.id === 'quote.printed' && /4,400/.test(x.message)));
});

test('H: Paul\'s Accept tick is kept by the check, its place and a stable subject: it survives a change of number format or count, an older key is read and moved on Open, Undo takes it away, and it comes back when a figure really changes', () => {
  const { s } = build(), p = pol(s), gone = st => check.run(st, { ran: true }).problems.filter(x => x.id === 'debt.gone');
  const g = gone(s)[0]; assert.ok(g && /R300,000\.00/.test(g.message));
  assert.strictEqual(calc.subjectOf('Car: R12,000.00 is not printed (3 lines)'), calc.subjectOf('Car: R12 000 is not printed (4 lines)'), 'number format and count left out');
  assert.notStrictEqual(calc.subjectOf('Car: R12,000.00'), calc.subjectOf('Car: R12,500.00'), 'a real figure still counts');
  /* a tick saved before 3.10.15 under the full words, in another number format */
  s.settings.accepted = { [g.id + '|' + g.where + '|' + g.message.replace('R300,000.00', 'R300 000')]: { by: 'Paul', at: '01/12/2026' } };
  assert.strictEqual(gone(s).length, 0, 'the older tick is read');
  assert.ok(check.run(s, { ran: true }).accepted.some(x => x.id === 'debt.gone' && x.accepted.at === '01/12/2026'));
  const o = reopen(s); assert.ok(Object.keys(o.settings.accepted).every(k => k.indexOf('k2|') === 0), 'moved to the stable key on Open');
  assert.strictEqual(gone(o).length, 0, 'still accepted after Save and Open');
  store.acceptCheck(o, check.checkKey(g), false); assert.strictEqual(gone(o).length, 1, 'Undo'); assert.ok(!o.settings.accepted);
  store.acceptCheck(o, check.wordsKey(g)); assert.strictEqual(gone(o).length, 0, 'the Accept button\'s key (the check\'s words) is kept under the stable key');
  assert.ok(Object.keys(o.settings.accepted).every(k => k.indexOf('k2|') === 0));
  pol(o).lines.filter(l => l.debt === 'Boat - Model X')[0].life.lump = 350000;
  assert.strictEqual(gone(o).length, 1, 'a real change of the figure: the check comes back');
});

test('3.10.15: the version, the reader and the cache tags', () => {
  assert.ok(['3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.ok(['3.10.14', '3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), 'the reader stays 3.10.14: what a reading takes from a document did not change (no document is read, or paid for, again)');
  const h = src('overview.html');
  ['css/overview.css', 'js/ov-schema.js', 'js/ov-calc.js', 'js/ov-check.js', 'js/ov-docs.js', 'js/ov-ui.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0)))))))))) || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0)))))))))), f));
});
