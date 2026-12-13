'use strict';
/* Client Overview Studio 3.10.37 (the Fix Skills chat 13/12, its retest of 3.10.36 on all real clients; WRONG data), invented clients and numbers only, the real folder and file-name SHAPES. Every test fails on 3.10.36 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const clone = x => JSON.parse(JSON.stringify(x));
const lena = () => LV.build(OV, clone(LV.FF));
const pol = s => calc.active(s.blocks.policies.items).filter(p => /bright/i.test(String(p.insurer || '')))[0];
const line = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
function clearSv(s) { ['svShortfall', 'svReduced', 'svIncrease', 'svFna'].forEach(b => { if (s.blocks[b]) s.blocks[b].quotes = []; }); }
const prop = cp => 'BrightRock – Lena Voss’s Cover Proposal – reference ' + cp + '.pdf';
function onPol(s) { const p = pol(s); return { id: p.id, insurer: 'BrightRock', number: p.policyNo }; }
const readProp = (s, cp, premium, date, lump) => docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: cp, premium, date, lines: [line('household', { life: { lump: lump || 2000000, monthly: 10000 } })] }, prop(cp), { byPages: true, onPolicy: onPol(s) }).quote;

/* ---------- 1. one review, not one day ---------- */
test('(1) Cover Proposals of one policy dated 12/12/2025 and 15/12/2025 are ONE review: the dearest is the FNA, one priced clearly below it is a servicing REDUCED quote', () => {
  const s = lena(); clearSv(s);
  const fna = readProp(s, '130000901', 5800, '12/12/2025'), a = readProp(s, '130000902', 3950, '12/12/2025'), b = readProp(s, '130000903', 3900, '15/12/2025');
  docs.proposalKinds(s, []);
  assert.strictEqual(fna.kind, 'svfna'); assert.strictEqual(a.kind, 'svreduced'); assert.strictEqual(b.kind, 'svreduced', 'three days later is the same review');
  assert.strictEqual(calc.sameReview('12/12/2025', '15/12/2025'), true); assert.strictEqual(calc.sameReview('12/12/2025', '12/12/2024'), false);
});
test('(1) when one proposal of that review is accepted, the other proposals of THAT review on THAT policy are Not accepted (one Paul set himself stays)', () => {
  const s = lena(); clearSv(s);
  const fna = readProp(s, '130000911', 5800, '12/12/2025'), a = readProp(s, '130000912', 3950, '12/12/2025'), b = readProp(s, '130000913', 3900, '15/12/2025');
  docs.proposalKinds(s, []);
  b.status = 'accepted'; b.statusBy = 'signed'; fna.status = 'pending'; a.status = 'pending';
  docs.settleAccepted(s);
  assert.strictEqual(fna.status, 'notaccepted'); assert.strictEqual(a.status, 'notaccepted'); assert.strictEqual(b.status, 'accepted');
});

/* ---------- 2. the number safeguard ---------- */
test('(2) a BrightRock number read with a digit lost is corrected from its own schedule file name ("BR Cover Summary -  701000992 - ..." with a double space)', () => {
  const s = lena(), p = pol(s); p.policyNo = '70100992'; p.st = 'verify'; p.by = 'page'; p.src = { kind: 'schedule', file: 'BR Cover Summary -  701000992 - 02.03.26 - (L Voss).pdf', date: '02/03/2026' };
  s.header.folderNums = null; s.header.classicNums = null; s.header.astuteNums = null;
  docs.numberFix(s); assert.strictEqual(p.policyNo, '701000992'); assert.match(p.numFixed.agree, /schedule/);
});
test('(2) the folder, the schedule name and the classic overview all say 9 digits: a number two digits away is corrected (not only one edit away)', () => {
  const s = lena(), p = pol(s); p.policyNo = '71000412'; p.st = 'verify'; p.by = 'page'; p.src = { kind: 'schedule', file: 'BR Cover Summary - 701000442 - 02.03.26.pdf', date: '02/03/2026' };
  s.header.classicNums = { date: '20/11/2026', file: 'WR Overview - 20.11.26.pdf', list: [{ who: 'BrightRock', no: '701000442' }] };
  docs.recordFolderNums(s, [{ insurer: 'BrightRock', insurerName: 'BrightRock', number: '701000442', product: 'Personal Covers', status: '' }]);
  docs.numberFix(s); assert.strictEqual(p.policyNo, '701000442');
});

/* ---------- 3. an RA row; inception documents ---------- */
test('(3) a row of the Fact Find’s RA list stays an RA (Retirement funds) whatever product name Astute gives ("Flexible Investment Plan/1 (Xtra)")', () => {
  assert.strictEqual(calc.isRA({ ffKey: 'ret_ra:calloway:1', product: 'Flexible Investment Plan/1 (Xtra)' }), true);
  assert.strictEqual(calc.isRA({ ffKey: 'inv:calloway:1', product: 'Flexible Investment Plan/1 (Xtra)' }), false);
});
test('(3) a quote of the inception era (Comparative Quotes\\2013) is listed unticked as history', () => {
  const x = { id: 'q13', kind: 'comparative', y: 2013, fy: 2013, ex: 20131112, no: '' };
  const older = F.ageQuotes([x]); assert.ok(older.has('q13')); assert.match(older.get('q13'), /2013, an earlier review: history/);
});

/* ---------- 4. an undated overview ---------- */
test('(4) an UNDATED "WR Overview - (Surname, Name) .xlsx" never beats the newest dated overview, also for the Capital Legacy premium', () => {
  const e = (name, dir, mod) => ({ name, dir, date: (docs.classify(name, dir) || {}).date || '', item: mod ? { lastModified: Date.parse(mod) } : {} });
  const pk = docs.pickOldSources([e('WR Overview - (Voss, Lena) .xlsx', '1. Overview', '2026-12-12'), e('WR Overview - 20.11.26 - (Voss, Lena) .pdf', '1. Overview\\2026')]);
  assert.strictEqual(pk.overview.name, 'WR Overview - 20.11.26 - (Voss, Lena) .pdf');
  const s = lena(), lg = s.blocks.other.items.filter(x => x.key === 'legacy')[0]; lg.company = 'Capital Legacy';
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'PN100300', premium: 191.01 }, 'WR Overview - (Voss, Lena) .xlsx', 'oldfig');
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'PN100300', premium: 212.82 }, 'WR Overview - 20.11.26 - (Voss, Lena) .pdf', 'oldfig');
  assert.strictEqual(lg.premium, 212.82);
});

/* ---------- 5. the classic overview after the quotes ---------- */
test('(5) the classic overview’s block of the same CP fills an FNA read AFTER it; a figure copied from the FNA is only a stand-in', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /oldReads\.push\(\{ data: data, name: file\.name/);
  assert.match(ui, /var redo = D\.deathMissing\(state\)\.length \? oldReads\.slice\(\) : \[\]/);
  const l = line('death', { life: { lump: 2500000, monthly: 4100 }, via: { 'life.monthly': 'from the FNA 130000831 of the same review' } });
  const s = lena(); clearSv(s); const q = docs.applyQuote(s, 'svReduced', { insurer: 'BrightRock', number: '130000940', premium: 4000, date: '01/12/2026', lines: [l] }, 'BR Serv Reduced - 130000940.pdf', { byPages: true, onPolicy: onPol(s) }).quote;
  const ql = q.lines.filter(x => x.type === 'death')[0]; ql.via = { 'life.monthly': 'from the FNA 130000831 of the same review' };
  assert.ok(docs.deathMissing(s).some(x => x.l === ql), 'the FNA stand-in is still looked for in the classic overview');
});

/* ---------- 6. stable across Loads ---------- */
test('(6) the same Astute report read again never makes an inactive policy active again; an item under Astute’s account number beside the confirmed one is merged into it', () => {
  assert.match(app('js/ov-docs.js'), /hit\.astuteInactive && \/\^\\s\*active\/i\.test\(String\(\(r && r\.status\) \|\| ''\)\) && dateKey\(date\) > dateKey\(hit\.astuteInactive\.date\)/);
  const s = lena(); s.blocks.investments.items = [];
  const a = { id: 'inv-a', provider: 'Kestrel Invest', product: 'Unit Trust', policyNo: '1437911', astuteNo: '700667940', gross: 50000, astuteInactive: { date: '01/11/2026', file: 'Astute 01.11.26.pdf' }, st: 'verify', by: 'page', removed: false };
  const b = { id: 'inv-b', ffKey: 'inv:kestrel invest:1', provider: 'Kestrel Invest', product: '', policyNo: '700667940', astuteNo: '700667940', gross: null, st: 'verify', by: 'page', removed: false };
  s.blocks.investments.items.push(a, b);
  store.dataGuards(s);
  assert.strictEqual(b.removed, true); assert.strictEqual(a.ffKey, 'inv:kestrel invest:1'); assert.strictEqual(a.policyNo, '1437911');
});

/* ---------- 7. older saved files cleaned ---------- */
test('(7) a file saved by an earlier build: a premium held as an income portion from an old overview is cleared; the 12112013 quote is empty; a payments-list policy is not shown', () => {
  const s = lena(); const p = store.addItem(s, 'policies', { id: 'pd', insurer: 'Discovery', product: 'Life Plan', policyNo: '512345680', premium: 4312.5, removed: false, src: { kind: 'schedule', file: 'Disco Life PS - 512345680.pdf' } });
  p.lines = [line('other', { label: 'Life cover', life: { lump: 1000000, monthly: 4312.5 }, oldsrc: { 'life.monthly': { file: 'WR Overview - 20.11.25.pdf', date: '20/11/2025' } } })];
  const pay = store.addItem(s, 'policies', { id: 'pp', insurer: 'Liberty', product: '', policyNo: '012345678', removed: false, src: { kind: 'schedule', file: 'Lib ICB Payments - 012345678 - 05.11.26.pdf' }, lines: [] });
  store.dataGuards(s);
  assert.strictEqual(p.lines[0].life.monthly, null); assert.strictEqual(pay.removed, true);
  assert.strictEqual(calc.emptyQuote({ number: '12112013', src: { file: 'FNA 12112013.pdf' }, lines: [] }), true);
  assert.strictEqual(calc.emptyQuote({ number: '', src: { file: 'Quote (Liberty p.c).pdf' }, lines: [] }), true);
});

/* ---------- 8. an income portion belongs to its lump sum ---------- */
test('(8) the FNA’s death income portion is copied only when the death lump sums match; an earlier copy that does not match is taken back', () => {
  const s = lena(); clearSv(s);
  const mk = (bid, cp, lump, monthly, file) => docs.applyQuote(s, bid, { insurer: 'BrightRock', number: cp, premium: 4000, date: '17/11/2026', lines: [line('death', { label: 'Death-related needs', life: { lump, monthly } })] }, file, { byPages: true, onPolicy: onPol(s) }).quote;
  const fna = mk('svFna', '130000951', 319000, 980, 'BR Serv FNA - 130000951.pdf'), r = mk('svReduced', '130000952', 100000, null, 'BR Serv Reduced - 130000952.pdf');
  fna.kind = 'svfna'; r.kind = 'svreduced';
  check.settleAll(s);
  const d = r.lines.filter(l => l.type === 'death')[0]; assert.notStrictEqual(d.life.monthly, 980);
  d.life.monthly = 980; d.via = { 'life.monthly': 'from the FNA 130000951 of the same review' };
  check.settleAll(s); assert.strictEqual(d.life.monthly, 'Not found');
});
