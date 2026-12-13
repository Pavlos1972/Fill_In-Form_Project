'use strict';
/* Client Overview Studio 3.10.36, the Fix Skills chat's CONSOLIDATED brief (13/12, a sweep of 11 real clients on 3.10.35; WRONG data), invented clients and numbers only, the real folder and file-name SHAPES.
   Every test fails on 3.10.35 (OV_APP=<dir>/app). */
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
function svQuote(s, bid, o, file) { const p = pol(s); return docs.applyQuote(s, bid, Object.assign({ insurer: 'BrightRock' }, o), file, { byPages: true, onPolicy: { id: p.id, insurer: 'BrightRock', number: p.policyNo } }).quote; }

/* ---------- A1: a Load token ---------- */
test('(A1) a Load carries a ticket: Open, New and a new Load cancel the old one; a cancelled Load opens no pop-up, toast or read', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /function newTicket\(\)/); assert.match(ui, /function ticketGone\(gen\)/);
  assert.match(ui, /newTicket\(\); var lgen = loadGen;/, 'a new Load takes a new ticket');
  assert.ok((ui.match(/newTicket\(\)/g) || []).length >= 4, 'Open, New and Load each take a ticket');
  assert.match(ui, /if \(ticketGone\(gen\)\) return never\(\);/, 'every step of a cancelled Load stops');
});

/* ---------- B2: personal unless a document says business; no pop-up ---------- */
test('(B2) a policy is PERSONAL unless a document or file name says business (keyman, buy and sell, contingent liability); the Personal or business pop-up is gone', () => {
  const s = lena(), p = pol(s); delete p.policyType;
  const u = calc.policyUse(s, p); assert.strictEqual(u.use, 'personal'); assert.strictEqual(u.definite, true);
  const d = store.addItem(s, 'policies', { insurer: 'Discovery', product: 'Life Plan', policyNo: '512345678' });
  s.documents = (s.documents || []).concat([{ id: 'dk', file: 'Disco Business Keyman Life PS - 512345678.pdf', block: 'policies', how: 'read', at: '2026-12-13T09:00:00.000Z' }]);
  assert.strictEqual(calc.policyUse(s, d).use, 'business', 'the policy’s own document name says Business Keyman');
  assert.match(app('js/ov-ui.js'), /function askPolicyTypes\([^)]*\) \{\s*return Promise\.resolve\(\);/);
});

/* ---------- B3: the search bars end with the Load ---------- */
test('(B3) the "Searching the client folder..." bars are cleared when the Load ends', () => {
  assert.match(app('js/ov-ui.js'), /finish\(\); if \(o\.autoCounter && loading\) \{ loading = 0; checkPass\(\{ search: true \}\); \}/);
});

/* ---------- C4: one Will & legacy row; no completely empty row ---------- */
test('(C4) a Capital Legacy will and legacy plan are ONE row "Will & legacy protection plan"; a completely empty block-11 row is never printed', () => {
  assert.strictEqual(calc.willLegacySame({ company: 'CL', product: 'Will' }, { company: 'Capital Legacy', policyNo: 'PN100200' }), true);
  assert.strictEqual(calc.willLegacySame({ company: 'Old Bank Trust' }, { company: 'Capital Legacy', policyNo: 'PN100200' }), false);
  assert.strictEqual(calc.willLegacySame({}, { company: 'Capital Legacy' }), true, 'an empty will row is never a second row');
  assert.match(app('js/ov-pdf.js'), /rows = rows\.filter\(function \(cells\) \{ return !cells\.slice\(1\)\.every\(blank\); \}\);/);
  assert.match(app('js/ov-present.js'), /calc\.willLegacySame\(wl, lg\)/);
});

/* ---------- C5: the newest classic overview's Capital Legacy premium ---------- */
test('(C5) the Capital Legacy premium comes from the NEWEST classic overview (20.11.26), never an older one (23.02.24)', () => {
  const s = lena(), lg = s.blocks.other.items.filter(x => x.key === 'legacy')[0]; lg.company = 'Capital Legacy';
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'PN100200', premium: 191.01 }, 'WR Overview - 23.02.24 - (Voss, Lena).xlsx', 'oldfig');
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'PN100200', premium: 212.82 }, 'WR Overview - 20.11.26 - (Voss, Lena).pdf', 'oldfig');
  assert.strictEqual(lg.premium, 212.82);
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'PN100200', premium: 191.01 }, 'WR Overview - 23.02.24 - (Voss, Lena).xlsx', 'oldfig');
  assert.strictEqual(lg.premium, 212.82, 'an older overview read after never replaces it');
});

/* ---------- D6 / D7: the accepted copy's name says Reduced; the earlier FNA pending is declined ---------- */
test('(D6) a proposal whose accepted copy is named "BR_Reduced_-_<cp>_-_R<prem>_-_dd.mm.yy_-_(<I S>)" is a servicing REDUCED quote, not the FNA', () => {
  const s = lena(); clearSv(s);
  const fna = svQuote(s, 'svFna', { number: '130000801', premium: 5200, date: '01/12/2026', lines: [line('household', { life: { lump: 2000000, monthly: 10000 } })] }, 'BrightRock – Lena Voss’s Cover Proposal – reference 130000801.pdf');
  const r = svQuote(s, 'svFna', { number: '130000802', premium: 5000, date: '01/12/2026', lines: [line('household', { life: { lump: 1900000, monthly: 9500 } })] }, 'BrightRock – Lena Voss’s Cover Proposal – reference 130000802.pdf');
  docs.proposalKinds(s, [{ name: 'BR_Reduced_-_130000802_-_R5000.00_-_02.12.26_-_(L_Voss).pdf', rel: ['BR Personal Covers - 700800001', 'Quotes (Accepted)', '2026'] }]);
  assert.strictEqual(r.kind, 'svreduced'); assert.strictEqual(fna.kind, 'svfna');
});
test('(D7) a servicing FNA left Pending while another servicing quote on the SAME policy is accepted is set to Not accepted (rule 19)', () => {
  const s = lena(); clearSv(s);
  const fna = svQuote(s, 'svFna', { number: '130000811', premium: 5200, date: '12/12/2025', lines: [line('household', { life: { lump: 2000000, monthly: 10000 } })] }, 'BR Serv FNA - 130000811.pdf');
  const inc = svQuote(s, 'svIncrease', { number: '130000812', premium: 2500, date: '20/11/2026', lines: [line('household', { life: { lump: 1000000, monthly: 5000 } })] }, 'BR Serv Increase - 130000812.pdf');
  fna.status = 'pending'; inc.status = 'accepted'; inc.statusBy = 'signed';
  docs.settleAccepted(s);
  assert.strictEqual(fna.status, 'notaccepted');
});

/* ---------- D8: Liberty signed by policy number and premium ---------- */
test('(D8) "Lib_Serv_Quote_-_<policyNo>_-_R<prem>_-_dd.mm.yy_-_(<I S>) - signed": the Liberty servicing quote whose premium is the name’s + R15 is Accepted', () => {
  const s = lena(); clearSv(s);
  const lp = store.addItem(s, 'policies', { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '023456789', premium: 900 });
  const q = docs.applyQuote(s, 'svIncrease', { insurer: 'Liberty', number: '88001234', premium: 1015.5, date: '05/11/2026', lines: [line('other', { label: 'Life cover', life: { lump: 1500000, monthly: null } })] }, 'Lib Serv Quote - 023456789.pdf', { onPolicy: { id: lp.id, insurer: 'Liberty', number: '023456789' } }).quote;
  q.number = '88001234'; q.status = 'pending';
  docs.signedCopies(s, [{ name: 'Lib_Serv_Quote_-_023456789_-_R1000.50_-_05.11.26_-_(L_Voss) - signed.pdf', rel: [] }]);
  assert.strictEqual(q.status, 'accepted');
});

/* ---------- D9: an 8-digit date ---------- */
test('(D9) "FNA 12112013.pdf" and "Quote (Liberty p.c) 12112013.pdf": 12112013 is the DATE 12/11/2013, never a CP number', () => {
  const a = docs.classify('FNA 12112013.pdf', 'Clients/Voss, Lena/Quotes'), b = docs.classify('Quote (Liberty p.c) 12112013.pdf', 'Clients/Voss, Lena/Quotes');
  [a, b].forEach(c => { if (!c) return; assert.strictEqual(c.number, ''); assert.strictEqual(c.date, '12/11/2013'); });
  assert.ok(a || b);
});

/* ---------- D10: both reduced quotes of the newest year ---------- */
test('(D10) two reduced quotes of the same year (17.11 and 18.11) are BOTH ticked (rule 54: every reduced quote of this review)', () => {
  const x = { id: 'r1', kind: 'svReduced', y: 0, fy: 0, ex: 20261117, no: '130000821', g: 'p' }, y = { id: 'r2', kind: 'svReduced', y: 0, fy: 0, ex: 20261118, no: '130000822', g: 'p' };
  const older = F.ageQuotes([x, y]); assert.ok(!older.has('r1') && !older.has('r2'), JSON.stringify([...older]));
});

/* ---------- D11 / D12: from the FNA of the same review ---------- */
test('(D11, D12) a reduced quote with no death income portion takes the FNA of the same review’s; its debt line with no bank takes the same debt’s bank on that FNA', () => {
  const s = lena(); clearSv(s);
  const fna = svQuote(s, 'svFna', { number: '130000831', premium: 5200, date: '17/11/2026', lines: [line('death', { label: 'Death-related needs', life: { lump: 2500000, monthly: 4100 } }), line('debt', { debt: 'Vehicle - Kestrel', bank: 'Harbour Bank', life: { lump: 300000, monthly: 6000 } })] }, 'BR Serv FNA - 130000831.pdf');
  const r = svQuote(s, 'svReduced', { number: '130000832', premium: 4300, date: '18/11/2026', lines: [line('death', { label: 'Death-related needs', life: { lump: 2000000, monthly: null } }), line('debt', { debt: 'Vehicle - Kestrel', bank: '', life: { lump: 300000, monthly: 6000 } })] }, 'BR Serv Reduced - 130000832.pdf');
  fna.kind = 'svfna'; r.kind = 'svreduced';
  check.settleAll(s);
  const d = r.lines.filter(l => l.type === 'death')[0], b = r.lines.filter(l => l.type === 'debt')[0];
  assert.strictEqual(d.life.monthly, 4100); assert.match(d.via['life.monthly'], /FNA 130000831/);
  assert.strictEqual(b.bank, 'Harbour Bank');
});

/* ---------- E13 / E14: the folder name's number wins; a settled number stays ---------- */
test('(E13, E14) with no two sources agreeing, the policy folder name’s number one digit away wins; then it stays settled (no new difference check)', () => {
  const s = lena(); pol(s).policyNo = '70080001';
  docs.recordFolderNums(s, [{ insurer: 'BrightRock', insurerName: 'BrightRock', number: '700800001', product: 'Personal Covers', status: '' }]);
  docs.numberFix(s); assert.strictEqual(pol(s).policyNo, '700800001');
  const n2 = docs.numberFix(s); assert.strictEqual(n2.length, 0);
  assert.strictEqual(check.run(s).problems.filter(p => /numdiff|Policy number differs/i.test(p.id + ' ' + p.msg)).length, 0);
});

/* ---------- E15: a preserver fund ---------- */
test('(E15) a Liberty preserver: the Astute single premium is never its value; "Presever" is read as a preservation fund', () => {
  assert.match(docs.classify('Liberty Pension Presever - 0123456789 - 16.03.26.pdf', 'Clients/Voss, Lena/6. Policy Schedules').label || '', /./);
  assert.match(app('js/ov-docs.js'), /"singlePremium": n or null/);
  assert.strictEqual(docs.READS.singlePremium, '3.10.36');
});

/* ---------- E16: premiums stored as income portions ---------- */
test('(E16) a line’s monthly figure equal to ANY premium the document prints (a benefit’s own premium) is never its income portion, even when ticked', () => {
  const s = lena(); const p = store.addItem(s, 'policies', { insurer: 'Discovery', product: 'Life Plan', policyNo: '512345679', premium: 812.4 });
  p.lines = [line('other', { label: 'Life cover', premium: 73.76, life: { lump: 1000000, monthly: 73.76 }, st: 'confirmed', by: 'person' })];
  store.dataGuards(s); assert.strictEqual(p.lines[0].life.monthly, null);
});

/* ---------- E17: a payments list ---------- */
test('(E17) "Lib ICB Payments - <no> - dd.mm.yy" is never a policy, a schedule or a quote', () => {
  assert.strictEqual(docs.classify('Lib ICB Payments - 012345678 - 05.11.26.pdf', 'Clients/Voss, Lena/6. Policy Schedules/Liberty - 012345678'), null);
  assert.ok(docs.classify('Lib Policy Schedule - 012345678 - 05.11.26.pdf', 'Clients/Voss, Lena/6. Policy Schedules/Liberty - 012345678'), 'a schedule still is one');
});

/* ---------- E18: the Fact Find's "no medical aid" wins ---------- */
test('(E18) the Fact Find says NO medical aid: a past Discovery R14,000 is not shown as current, even if it was ticked; a provider left in the closed Fact Find box is not an answer', () => {
  const s = lena(); s.factFind.facts.other.ma = { value: 'None', provider: 'Discovery', plan: 'Classic', broker: '' };
  const m = s.blocks.other.items.filter(x => x.key === 'medical')[0]; m.company = 'Discovery'; m.premium = 14000; m.st = 'confirmed'; m.by = 'person';
  store.dataGuards(s);
  assert.strictEqual(m.company, null); assert.strictEqual(m.premium, null); assert.strictEqual(m.past.premium, 14000);
  assert.match(app('js/ov-store.js'), /pick = ma\.value === 'None' \? \{ note: text \}/);
});
