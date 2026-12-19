'use strict';
/* Client Overview Studio 3.10.52, a FREEZE FIX (WR Skills Fixes 1, Paul's yes 16/12 12:17; WRONG data from a real review client). Four faults:
   (1) the Astute prints an Old Mutual number with its product code ('12345678/LSESI1MC/1'); the Fact Find row and the 2024 schedule say '12345678': two cards and double totals. Now '/<code>' and '/<code>/<n>' are the same policy
       as the bare number: one card, the newest dated source's figures; an earlier Load's Astute copy is merged on open.
   (2) doc.vs.factfind said the 2024 schedule's R750 while the Astute of 10/11/2026 prints R900 = the Fact Find: the newest dated source wins, and a Fact Find figure the newest document confirms is never questioned.
   (3) a Fact Find Liberty row whose policy folder is 'Lib Life - <no> - (Cancelled)' got a card and was counted: now no card, never counted, one Checks line, the row noted on Save (never deleted); a cancellation letter of the
       policy in a live-named folder is enough too.
   (4) a signed reduced quote in 'Quotes (Accepted)\2026 - Servicing' with no unsigned copy was not in the Load list: a folder whose name STARTS with the year is that year's folder in every kind of sub-folder, a signed quote
       with no unsigned twin is listed, read and ACCEPTED (rule 19 declines its Pending competitors); underscores in a downloaded name read as spaces.
   INVENTED client (Pat Example), insurers' numbers and figures only. Every test fails on the released 3.10.51 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const BR = '701234567', OM = '12345678', LIB = '98765432100', CP = '111222333';
const FFJ = {
  app: 'wr-fact-find', schema: '6.7.2',
  f: { fname: { v: 'Pat' }, sname: { v: 'Example' }, dob: { v: '02/03/1980' }, net: { v: 'R 40 000.00' }, gross: { v: 'R 60 000.00' }, date: { v: '01/12/2026' }, has_risk: { v: 'Yes' } },
  l: { risk: [
    { d: { prov: 'BrightRock', spend: 'R 2 000.00', broker: 'Paul K', notes: 'Policy ' + BR } },
    { d: { prov: 'Old Mutual', spend: 'R 900.00', broker: 'Paul K', notes: 'Greenlight ' + OM } },
    { d: { prov: 'Liberty', spend: 'R 40.00', broker: 'Paul K', notes: 'Universal Life ' + LIB } }
  ] }
};
const FILE = 'Fact Find (Audio to Text) - 01.12.26 - (Pat Example).json';
function pat() {
  const s = store.blank(); s.header.overviewDate = '01/12/2026'; s.header.meetingDate = '01/12/2026';
  store.fillFromFactFind(s, JSON.stringify(FFJ), FILE);
  return s;
}
const live = s => calc.active(s.blocks.policies.items);
const omOf = s => live(s).filter(i => /old mutual/i.test(i.insurer || ''));
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);
const AST = () => ({ reportDate: '10/11/2026', investments: [], group: [], policies: [
  { insurer: 'Old Mutual', product: 'Greenlight', policyNo: OM + '/LSESI1MC/1', status: 'Active', premium: 900, life: 1500000, page: 3 }
] });
function withSchedule(s) {
  const om = live(s).filter(i => /old mutual/i.test(i.insurer || ''))[0];
  docs.applyPolicy(s, om, { insurer: 'Old Mutual', product: 'Greenlight', policyNo: OM, premium: 750, lines: [{ type: 'other', label: 'Life cover', life: { lump: 1200000 } }] }, 'OM Greenlight Policy Schedule - ' + OM + ' - 15.03.24.pdf');
  return om;
}

test('(1) an Astute number with its product code ("12345678/LSESI1MC/1", "/LSESI1MC") is the same policy as the bare number; a code with no letter or too few digits is not', () => {
  assert.strictEqual(typeof calc.baseNo, 'function', 'calc.baseNo exists');
  assert.strictEqual(calc.baseNo(OM + '/LSESI1MC/1'), OM);
  assert.strictEqual(calc.baseNo(OM + ' / LSESI1MC'), OM);
  assert.strictEqual(calc.baseNo(OM + '/01'), OM + '/01', 'a number suffix alone is not a product code');
  assert.strictEqual(calc.baseNo('12/AB'), '12/AB', 'too few digits');
  assert.ok(calc.sameNo(OM + '/LSESI1MC/1', OM) && calc.digitsOf(OM + '/LSESI1MC/1') === OM);
  assert.strictEqual(F.numKey(OM + '/LSESI1MC/1'), F.numKey(OM), 'the folder comparison sees one number too');
});

test('(1)+(2) the Astute of 10/11/2026 with "12345678/LSESI1MC/1" and the 2024 schedule of "12345678": ONE Old Mutual card with the newest figures (R900), totals counted once, no doc.vs.factfind', () => {
  const s = pat(); withSchedule(s);
  docs.applyAstute(s, AST(), 'Astute report - 10.11.26.pdf');
  const om = omOf(s);
  assert.strictEqual(om.length, 1, 'one Old Mutual card (two on 3.10.51)');
  assert.strictEqual(om[0].premium, 900, 'the newest dated source (the Astute of 10/11/2026) wins over the 2024 schedule');
  assert.strictEqual(om[0].policyNo, OM, 'the number as the schedule and the Fact Find print it');
  assert.strictEqual(ids(s, 'doc.vs.factfind').filter(p => /old mutual/i.test(p.where || '') || /750|900/.test(p.text || '')).length, 0, 'the Fact Find R900 is what the newest document says: no "correct the Fact Find"');
});

test('(1) an overview saved on 3.10.51 with the Astute copy as a second card: merged into ONE card on open, the newest figures used, the copy kept removed (never deleted), one Checks line', () => {
  const s = pat(); const om = withSchedule(s);
  s.blocks.policies.items.push({ id: 'ast-x1', ffKey: null, notInFF: true, fromAstute: { date: '10/11/2026', file: 'Astute report - 10.11.26.pdf', page: 3 }, insurer: 'Old Mutual', product: 'Greenlight', policyNo: OM + '/LSESI1MC/1', premium: 900,
    lines: [{ id: 'l1', type: 'other', label: 'Greenlight', life: { lump: 1500000 }, sev: { lump: null }, lsd: { lump: null }, ip: { monthly: null } }], st: 'verify', by: 'astute', src: { kind: 'astute', file: 'Astute report - 10.11.26.pdf', docDate: '10/11/2026' } });
  const s2 = store.fromJSON(store.toJSON(s));
  assert.strictEqual(omOf(s2).length, 1, 'one card after open');
  assert.strictEqual(omOf(s2)[0].premium, 900, 'the Astute (newest) premium');
  assert.ok(s2.blocks.policies.items.some(i => i.id === 'ast-x1' && i.removed), 'the copy is kept, marked removed');
  assert.ok(ids(s2, 'guard.onecard').length >= 1, 'one Checks line says the two are one policy');
  assert.ok(om.id);
});

test('(2) the check never asks to correct a Fact Find premium the NEWEST dated document confirms, and still asks when the newest document differs', () => {
  const s = pat(); const om = withSchedule(s);
  om.premium = 750;          // as 3.10.51 left it: the older schedule's figure on the card
  calc.addFigSrc(om, { kind: 'astute', date: '10/11/2026', file: 'Astute report - 10.11.26.pdf', v: { premium: 900 } });
  assert.strictEqual(ids(s, 'doc.vs.factfind').length, 0, 'the Astute of 10/11/2026 confirms R900: no question');
  const t = pat(); withSchedule(t);
  const om2 = omOf(t)[0]; om2.premium = 1500; om2.figSrc = [{ kind: 'schedule', date: '15/03/2024', file: 'x.pdf', v: { premium: 750 } }, { kind: 'astute', date: '10/11/2026', file: 'a.pdf', v: { premium: 1500 } }];
  assert.strictEqual(ids(t, 'doc.vs.factfind').length, 1, 'a newest document that differs from the Fact Find is still a check (guard)');
});

test('(3) a Fact Find row whose policy folder is "Lib Life - <no> - (Cancelled)": no card, never counted, one Checks line; on Save its row gets ONE note, never deleted', () => {
  const s = pat();
  assert.strictEqual(typeof docs.folderNotLive, 'function', 'docs.folderNotLive exists');
  const lib = live(s).filter(i => /liberty/i.test(i.insurer || ''))[0]; assert.ok(lib, 'the Fact Find row is an item');
  const groups = [['BR Personal Covers - ' + BR], ['OM Greenlight - ' + OM]].map(x => ({ name: x[0], p: F.parsePolicyFolder(x[0]), files: [] }));
  const notLive = [{ name: 'Lib Life - ' + LIB + ' - (Cancelled)', p: F.parsePolicyFolder('Lib Life - ' + LIB + ' - (Cancelled)') }];
  const plan = F.comparePolicies(groups, notLive, { read: true, items: docs.comparableItems(s) }, null);
  assert.strictEqual(plan.ffNotLive.length, 1, 'the dialog sees it');
  docs.folderNotLive(s, plan.ffNotLive);
  assert.ok(lib.removed && lib.folderNotLive && lib.folderNotLive.status === 'cancelled', 'removed, with the folder and status');
  assert.ok(!live(s).includes(lib), 'no card');
  assert.ok(!calc.riskItems(s).some(e => (e.item || e) === lib), 'never counted');
  assert.strictEqual(ids(s, 'guard.notlive').length, 1, 'one Checks line');
  const r = store.ffWriteBack(s, JSON.stringify(FFJ), '16/12/2026'), j = JSON.parse(r.text || JSON.stringify(FFJ));
  assert.strictEqual(j.l.risk.length, 3, 'the row is never deleted');
  const notes = j.l.risk.filter(x => /Universal Life/.test(x.d.notes || ''))[0].d.notes;
  assert.match(notes, /Not live: policy folder .Lib Life - 98765432100 - \(Cancelled\). \(cancelled\) - remove this row/);
  const r2 = store.ffWriteBack(s, r.text, '16/12/2026'), j2 = JSON.parse(r2.text || r.text);
  assert.strictEqual(j2.l.risk.filter(x => /Universal Life/.test(x.d.notes || ''))[0].d.notes.split('\n').filter(l => /^Not live: policy folder/.test(l)).length, 1, 'one note, a second Save adds nothing');
});

/* a folder as the browser gives it: entries() of [name, handle] */
function dirH(name, kids) { return { kind: 'directory', name, async *entries() { for (const [n, v] of Object.entries(kids)) yield [n, typeof v === 'string' ? { kind: 'file', name: n } : dirH(n, v)]; } }; }

test('(3) the policy\'s own SIGNED cancellation letter (a request, 3.10.57) keeps the policy live, cancelling; a letter of another number, or older than a newer schedule, is nothing', async () => {
  const top = dirH('Example, Pat', {
    ['Lib Life - ' + LIB]: { ['Lib Policy Schedule - ' + LIB + ' - 01.03.24.pdf']: 'x', 'Cancellations': { ['Lib Cancellation Letter - ' + LIB + ' - 05.10.26 - signed.pdf']: 'x' } },
    ['OM Greenlight - ' + OM]: { ['OM Greenlight Policy Schedule - ' + OM + ' - 15.03.24.pdf']: 'x', ['Cancellation of policy 55500011 - 01.02.24.pdf']: 'x' },
    ['BR Personal Covers - ' + BR]: { ['BR Policy Schedule - ' + BR + ' - 01.11.26.pdf']: 'x', ['BR Cancellation Letter - ' + BR + ' - 01.06.25.pdf']: 'x' }
  });
  const scan = await F.policyScan({ handle: top, parts: ['Example, Pat'] }, { ms: 5000 });
  /* Studio 3.10.57 (Paul 17/12): a SIGNED cancellation letter is the client's REQUEST, not the insurer's confirmation: the policy stays, 'Cancellation in progress' (tests/overview-studio31057.test.js) */
  const lg = scan.groups.filter(g => g.name === 'Lib Life - ' + LIB)[0];
  assert.ok(lg && lg.cancelling && /Cancellation Letter/.test(lg.cancelling.request || '') && !lg.cancelling.ends, 'the Liberty folder stays a live policy folder, cancellation in progress, with its request');
  assert.ok(!scan.notLive.some(x => x.name === 'Lib Life - ' + LIB), 'it is not listed as not live');
  assert.ok(scan.groups.some(g => g.name === 'OM Greenlight - ' + OM), 'a letter about ANOTHER policy number does not cancel this one');
  assert.ok(scan.groups.some(g => g.name === 'BR Personal Covers - ' + BR), 'a schedule issued after the letter shows the policy went on');
});

test('(4) a signed reduced quote in "Quotes (Accepted)\\2026 - Servicing" (also with underscores) is a quote of the year folder, not Servicing paperwork', () => {
  const dir = 'BR Personal Covers - ' + BR + ' \\ Quotes (Accepted) \\ 2026 - Servicing';
  ['BR Reduced Quote - ' + CP + ' - R2500.00 - 20.11.26 - (P Example) - signed.pdf', 'BR_Reduced_Quote_-_' + CP + '_-_R2500.00_-_20.11.26_-_(P_Example)_-_signed.pdf'].forEach(n => {
    const c = docs.classify(n, dir);
    assert.ok(c && /reduced/i.test(c.block) && c.number === CP && c.signed, n + ': a signed reduced quote');
  });
  assert.ok(F.startsYear && F.startsYear('2026 - Servicing') && F.startsYear('2026 - inception') && !F.startsYear('Servicing 2026'), 'a folder STARTING with the year is that year\'s');
});

test('(4) the Load lists a signed quote of Quotes (Accepted) with no unsigned copy (it was never in the list); one with an unsigned copy, or already in the overview, is not added twice; the walk keeps its handle', async () => {
  assert.strictEqual(typeof docs.signedOnly, 'function', 'docs.signedOnly exists');
  const s = pat(), h = { kind: 'file' };
  const acc = [
    { name: 'BR Reduced Quote - ' + CP + ' - R2500.00 - 20.11.26 - (P Example) - signed.pdf', rel: ['BR Personal Covers - ' + BR, 'Quotes (Accepted)', '2026 - Servicing'], handle: h },
    { name: 'BR Serv FNA - 222333444 - R3400.00 - 20.11.26 - (P Example) - signed.pdf', rel: ['BR Personal Covers - ' + BR, 'Quotes (Accepted)', '2026 - Servicing'], handle: h },
    { name: 'BR Policy Schedule - ' + BR + ' - 01.11.26 - signed.pdf', rel: ['BR Personal Covers - ' + BR, 'Quotes (Accepted)'], handle: h }
  ];
  const files = [{ name: 'BR Serv FNA - 222333444 - R3400.00 - 20.11.26 - (P Example).pdf', rel: ['Servicing'], handle: h }];
  const add = docs.signedOnly(s, files, acc);
  assert.deepStrictEqual(add.map(f => f.name), [acc[0].name], 'only the signed quote with no unsigned copy');
  assert.ok(add[0].handle === h, 'it can be read');
  const q = store.addQuote(s, 'svreduced'); q.number = CP;
  assert.strictEqual(docs.signedOnly(s, files, acc).length, 0, 'a quote of that number in the overview: signedCopies marks it, nothing is added');
  const top = dirH('Example, Pat', { ['BR Personal Covers - ' + BR]: { ['BR Policy Schedule - ' + BR + ' - 01.11.26.pdf']: 'x', 'Quotes (Accepted)': { '2026 - Servicing': { [acc[0].name]: 'x' } } } });
  const scan = await F.policyScan({ handle: top, parts: ['Example, Pat'] }, { ms: 5000 });
  const g = scan.groups[0]; assert.ok(g.accepted.length === 1 && g.accepted[0].handle && g.accepted[0].handle.kind === 'file', 'the walk keeps the handle');
  assert.match(app('js/ov-ui.js'), /D\.signedOnly\(state, res\.files, res\.accepted \|\| \[\]\)/, 'the Load adds them to the list before the plan');
});

test('(4) once read, the signed-only quote is ACCEPTED (statusBy signed) and its Pending competitors are declined (rule 19)', () => {
  const s = pat();
  const br = live(s).filter(i => /brightrock/i.test(i.insurer || ''))[0]; br.policyNo = BR;
  const name = 'BR_Reduced_Quote_-_' + CP + '_-_R2500.00_-_20.11.26_-_(P_Example)_-_signed.pdf';
  const red = store.addQuote(s, 'svreduced'); red.insurer = 'BrightRock'; red.number = CP; red.premium = 2500; red.date = '20/11/2026'; red.onPolicy = { id: br.id, insurer: 'BrightRock', number: BR }; red.src = { kind: 'quote', file: name };
  const other = store.addQuote(s, 'svreduced'); other.insurer = 'BrightRock'; other.number = '333444555'; other.premium = 2800; other.date = '20/11/2026'; other.onPolicy = { id: br.id, insurer: 'BrightRock', number: BR };
  const acc = [{ name, rel: ['BR Personal Covers - ' + BR, 'Quotes (Accepted)', '2026 - Servicing'] }];
  docs.signedCopies(s, acc);
  assert.strictEqual(red.status, 'accepted'); assert.strictEqual(red.statusBy, 'signed');
  assert.notStrictEqual(other.status, 'pending', 'its Pending competitor is declined');
  assert.ok(['3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion || OV.schema.PAGE_VERSION));
});
