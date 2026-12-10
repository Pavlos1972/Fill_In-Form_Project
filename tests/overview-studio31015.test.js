'use strict';
/* Client Overview Studio 3.10.15 (Paul's GO 10/12 19:11: "Make this work ... It needs to work"): the Fix Skills chat's full audit of a real Load of a file saved on 3.10.13, items A to F, and G and H (the Fix Skills chat, same GO).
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

/* ---------- B to F: Client T's BrightRock policy 700000001 (the shape of the real Load, every name and figure invented) ---------- */
const FFJ = () => ({ app: 'wr-fact-find', schema: '6.6', f: { fname: { v: 'Client' }, sname: { v: 'T' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 2 100.00', broker: 'Paul K', pno: '700000001' } }],
    kids: [{ d: { name: 'Kid', sname: 'One', cost: 'R 4 000.00' } }, { d: { name: 'Kid', sname: 'Two', cost: 'R 3 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Bank B', desc: 'House - Town B (Primary)', bal: 'R 1 100 000.00', sinst: 'R 9 000.00', payer: 'Spouse', term: '' } },
            { d: { type: 'Vehicle finance', prov: 'Bank Y', desc: 'Car - Model Y', bal: 'R 450 000.00', inst: 'R 8 800.00', term: '' } }] } });
const READ = () => ({ insurer: 'BrightRock', product: 'Life Plan', policyNo: '700000001', premium: 2100, premIncl: 2100, premExcl: 2080, policyFee: 20, aci: 10, abi: 3,
  lines: [{ type: 'child', name: 'Kid', sname: 'One', life: { lump: 500000, monthly: 4000 } }, { type: 'child', name: 'Kid', sname: 'Two', life: { lump: 400000, monthly: 3000 } },
    { type: 'debt', debt: 'House - Town A', bank: 'Bank A', life: { lump: 1100000 }, payout: 'Lump-sum' }, { type: 'debt', debt: 'Car - Model X', bank: 'Bank X', life: { lump: 300000 }, payout: 'Lump-sum' },
    { type: 'death', life: { lump: 600000 } }],
  printedTotals: { life: { lump: 2900000, monthly: 7000 } } });
const OLDOV = { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 0, debts: [{ name: 'Car - Model X', bank: 'Bank X', instalment: 8000 }] }] };
const FILE = 'BrightRock PS - 700000001.pdf';
const build = () => {
  const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json');
  const it = calc.active(s.blocks.policies.items).filter(x => /bright/i.test(x.insurer))[0];
  docs.applyPolicy(s, it, READ(), FILE); docs.applyOldFigures(s, OLDOV, 'WR Overview - 01.06.25 - (T, Client).xlsx', '01/06/2025'); check.settleAll(s); return { s, it };
};
const reopen = s => { const o = store.fromJSON(store.toJSON(s)); check.settleAll(o); return o; };
const pol = s => calc.active(s.blocks.policies.items).filter(x => x.policyNo === '700000001')[0];
const rowOf = (T, f) => T.rows.filter(f)[0];

test('B: the read policy\'s death need with a lump sum and no printed monthly shows income portion N/A with no red "needed"; the older overview\'s R0 is never taken (also from a file saved with it)', () => {
  const { s } = build(), p = pol(s), T = calc.stdTable(p, s), r = rowOf(T, x => x.type === 'death');
  assert.strictEqual(r.cells.life.lump, 600000); assert.strictEqual(r.cells.life.monthly, 'N/A', 'N/A, never R0.00');
  assert.ok(!r.mneed && r.mlabel === 'Income portion p.m.', 'no red "needed" on a policy');
  const de = p.lines.filter(l => l.type === 'death')[0];
  assert.ok(!(de.oldsrc && de.oldsrc['life.monthly']), 'the overview\'s R0 did not fill it');
  /* a file saved on 3.10.13 holds the R0 with the overview as its source: the next Load takes it out */
  de.life.monthly = 0; de.oldsrc = { 'life.monthly': { file: 'WR Overview - 01.06.25 - (T, Client).xlsx', date: '01/06/2025' } };
  const o = reopen(s), od = pol(o).lines.filter(l => l.type === 'death')[0];
  assert.strictEqual(od.life.monthly, null); assert.ok(!od.oldsrc);
  assert.ok(!check.run(o, { ran: true }).problems.some(x => x.id === 'oldfig' && /Death-related/.test(x.message)), 'no "taken from the newest overview" line for it');
  /* a quote keeps the 3.5.2 rule: red "needed" */
  const q = { insurer: 'BrightRock', kind: 'fna', lines: [store.newLine('death', { life: { lump: 600000, monthly: null } })] };
  assert.ok(calc.stdTable(q, s).rows[0].mneed);
});

test('C (as corrected by the Fix Skills chat): a debt whose printed Pay-out option is Lump-sum shows its instalment under the line but is not in Total income protected (R7,000: the children); the option is read and kept', () => {
  const { s } = build(), p = pol(s), T = calc.stdTable(p, s), inc = T.totals.filter(t => t.key === 'income')[0];
  assert.deepStrictEqual(p.lines.filter(l => l.type === 'debt' && !l.removed).map(l => l.payout), ['lump', 'lump'], 'the Pay-out option is stored per debt line');
  assert.strictEqual(inc.life, 7000);
  assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'totals.printed' && x.row === p.id), 'the shown total is the printed one');
  /* the Fact Find's instalment of a matched debt shows under its line, still not added */
  const car = p.lines.filter(l => l.debt === 'Car - Model X')[0]; car.debt = 'Car - Model Y'; car.bank = 'Bank Y'; check.settleAll(s);
  assert.strictEqual(car.life.monthly, 8800, 'the Fact Find\'s instalment on the line');
  assert.strictEqual(rowOf(calc.stdTable(p, s), x => x.line === car).cells.life.monthly, 8800, 'shown under the line');
  assert.strictEqual(calc.stdTable(p, s).totals.filter(t => t.key === 'income')[0].life, 7000, 'not in Total income protected');
  assert.strictEqual(pol(reopen(s)).lines.filter(l => l.debt === 'Car - Model Y')[0].payout, 'lump', 'kept through Save and Open');
  /* a Pay-out option that is not known: counted as before, no new check */
  p.lines.forEach(l => { delete l.payout; }); assert.strictEqual(calc.stdTable(p, s).totals.filter(t => t.key === 'income')[0].life, 15800);
  assert.ok(!check.run(s, { ran: true }).problems.some(x => /pay-?out option/i.test(x.message)));
  assert.ok(/"payout": "lump" or "monthly"/.test(src('js/ov-docs.js')), 'the reader is asked for it');
});

test('C: a BrightRock FNA with one Lump-sum debt and one monthly debt balances (the monthly debt counts, the lump-sum one does not); all debts monthly still balance as before (rule 3.2)', () => {
  const s = store.blank(), ln = (t, o) => Object.assign({ type: t }, o);
  const q = docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '100000072', premium: 1200, lines: [
    ln('household', { life: { lump: 0, monthly: 0 }, lsd: { lump: 3000000, monthly: 6300 }, ip: { monthly: 17300 } }),
    ln('child', { name: 'Kid', sname: 'One', life: { lump: 600000, monthly: 5000 }, lsd: { lump: 600000, monthly: 5000 } }),
    ln('child', { name: 'Kid', sname: 'Two', life: { lump: 500000, monthly: 4000 }, lsd: { lump: 500000, monthly: 4000 } }),
    ln('debt', { debt: 'Home loan - Town C', bank: 'Bank C', life: { lump: 400000, monthly: 2000 }, lsd: { lump: 400000, monthly: 2000 }, payout: 'monthly' }),
    ln('debt', { debt: 'Car - Model Z', bank: 'Bank Z', life: { lump: 90000, monthly: 700 }, lsd: { lump: 90000, monthly: 700 }, payout: 'Lump-sum' }),
    ln('death', { life: { lump: 700000, monthly: 6300 } })] }, 'BR FNA - 100000072.pdf').quote;
  const b = calc.incomeBalance(q); assert.ok(b && b.ok, 'balances: ' + JSON.stringify(b && b.totals));
  assert.deepStrictEqual(b.totals, { life: 17300, lsd: 17300, ip: 17300 });
  const T = calc.stdTable(q, s); assert.strictEqual(T.totals.filter(t => t.key === 'income')[0].life, 17300);
  assert.strictEqual(rowOf(T, x => x.line && x.line.debt === 'Car - Model Z').cells.life.monthly, 700, 'the lump-sum debt still shows its instalment');
  assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'balance'), 'no balance check');
  /* the Fix Skills chat's invented case: every debt monthly, 5,000 + 4,000 + 2,000 + 700 + 6,300 = 18,000 = IP 18,000 */
  calc.activeLines(q).forEach(l => { if (l.type === 'debt') l.payout = 'monthly'; if (l.type === 'household') l.ip.monthly = 18000; });
  assert.ok(calc.incomeBalance(q).ok, 'balances with both debts counted');
  calc.activeLines(q).forEach(l => { if (l.type === 'debt') delete l.payout; });
  assert.ok(calc.incomeBalance(q).ok, 'and with the option not known (today\'s behaviour)');
});

test('D: a policy debt the Fact Find no longer lists has NO instalment (N/A), never the older overview\'s R8,000, and an amber check names it; on a quote nothing changes', () => {
  const { s } = build(), p = pol(s), car = p.lines.filter(l => l.debt === 'Car - Model X')[0];
  assert.strictEqual(car.life.monthly, 'N/A'); assert.ok(!('ffGone' in car), 'no new saved key');
  const r = rowOf(calc.stdTable(p, s), x => x.line === car); assert.strictEqual(r.cells.life.monthly, 'N/A');
  const ms = check.run(s, { ran: true }).problems.filter(x => x.id === 'debt.gone').map(x => x.message);
  assert.deepStrictEqual(ms, ['The policy covers Car - Model X (R300,000.00); the Fact Find no longer lists it - check whether the cover must change.']);
  /* a file saved on 3.10.13 with the overview's R8,000 on it: the next Load makes it N/A again */
  car.life.monthly = 8000; car.oldsrc = { 'life.monthly': { file: 'WR Overview - 01.06.25 - (T, Client).xlsx', date: '01/06/2025' } };
  const oc = pol(reopen(s)).lines.filter(l => l.debt === 'Car - Model X')[0];
  assert.strictEqual(oc.life.monthly, 'N/A'); assert.ok(!oc.oldsrc);
});

test('E: the schedule\'s debt name stays; the Fact Find\'s name of the matched debt is one small amber note in the Checks panel; the spouse-paid rule still works through the match', () => {
  const { s } = build(), p = pol(s), house = p.lines.filter(l => /House/.test(l.debt))[0];
  assert.strictEqual(house.debt, 'House - Town A', 'the schedule\'s name');
  const ms = check.run(s, { ran: true }).problems.filter(x => x.id === 'debt.ffname');
  assert.strictEqual(ms.length, 1); assert.match(ms[0].message, /House - Town A: Fact Find: House - Town B \(Primary\) \(Bank B\)\./);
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
  const car = p.lines.filter(l => l.debt === 'Car - Model X')[0]; car.debt = 'Car - Model Y'; car.bank = 'Bank Y'; check.settleAll(s);
  assert.strictEqual(car.life.monthly, 8800);
  const R = READ(); R.lines[3].debt = 'Car - Model Y'; R.lines[3].bank = 'Bank Y';
  const load = () => { docs.applyPolicy(s, it, JSON.parse(JSON.stringify(R)), FILE); docs.applyOldFigures(s, OLDOV, 'WR Overview - 01.06.25 - (T, Client).xlsx', '01/06/2025'); check.settleAll(s); return check.run(s, { ran: true }).problems.map(key).sort(); };          // a Load reads the schedule and the older overview again
  const first = load();
  assert.ok(!first.some(k => /^reread\.diff/.test(k)), 'no read-again check: ' + first.filter(k => /^reread/.test(k)).join(' | '));
  assert.deepStrictEqual(load(), first, 'a second Load adds nothing');
  assert.strictEqual(pol(s).lines.filter(l => l.debt === 'Car - Model Y')[0].life.monthly, 8800, 'the instalment stays');
  const R2 = READ(); R2.lines[0].life.monthly = 4500; R2.lines[3].debt = 'Car - Model Y'; R2.lines[3].bank = 'Bank Y';
  docs.applyPolicy(s, it, R2, FILE); check.settleAll(s);
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'reread.diff' && /4,500/.test(x.message)), 'a figure the document gives that differs from the ticked one is still named');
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
  assert.ok(gChecks(s).some(x => x.id === 'reread.diff' && /4,500/.test(x.message)), 'a real printed-amount change is still a check');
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
  pol(o).lines.filter(l => l.debt === 'Car - Model X')[0].life.lump = 350000;
  assert.strictEqual(gone(o).length, 1, 'a real change of the figure: the check comes back');
});

test('C (reader move): a BrightRock schedule or quote with a debt line whose Pay-out option was never read is read ONCE more on the next Load; once read by 3.10.15 (or with every option known) it is not read again', () => {
  const { s } = build(), p = pol(s);
  s.documents = [{ file: FILE, how: 'read', reader: '3.10.14' }];
  p.lines.forEach(l => { delete l.payout; });
  assert.ok(docs.stalePolicy(p, s), 'read before 3.10.15, an option missing: read once more');
  s.documents = [{ file: FILE, how: 'read', reader: '3.10.15' }];
  assert.ok(!docs.stalePolicy(p, s), 'read by 3.10.15 already: never again (the schedule may simply not print it)');
  s.documents = [{ file: FILE, how: 'read', reader: '3.10.14' }]; p.lines.forEach(l => { if (l.type === 'debt') l.payout = 'lump'; });
  assert.ok(!docs.stalePolicy(p, s), 'every option known: not read for it');
});

test('3.10.15: the version, the reader and the cache tags', () => {
  assert.strictEqual(schema.pageVersion, '3.10.15'); assert.strictEqual(docs.READER, '3.10.15', 'the reader moves to 3.10.15: each debt\'s Pay-out option'); assert.strictEqual(docs.READS.payout, '3.10.15');
  const h = src('overview.html');
  ['css/overview.css', 'js/ov-schema.js', 'js/ov-calc.js', 'js/ov-check.js', 'js/ov-docs.js', 'js/ov-ui.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261210e') >= 0, f));
});
