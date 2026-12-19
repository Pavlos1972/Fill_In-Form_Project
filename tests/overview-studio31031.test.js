'use strict';
/* Client Overview Studio 3.10.31 (Paul's GO 13/12 14:04 and 14:06, relayed by the Fix Skills chat; WRONG-data fixes from a real client audit on 3.10.30):
   (1) a group certificate's children funeral cover printed as a SCALE BY AGE is read band by band (funeral.childScale); figures run together into one number (14200006) are never kept: a funeral amount above R1,000,000 is left blank
       with one amber check;
   (2) a group scheme's fields come only from its own document: no income protector = no income waiting period (one copied from a personal policy is let go, amber); the lump sum disability's own waiting period goes with it;
   (3) a premium is never copied across items: a group monthly cost equal to the cent to a personal policy's premium is let go (amber);
   (4) ABI is a percentage: above 100 (an R100,000 benefit amount) is rejected (blank, amber);
   (5) rule 49 (Paul 13/12): an ACTIVE item on the newest Astute that is not in the Fact Find is shown (fromAstute; amber 'Not in the Fact Find - add it there too') and Save writes it into the Fact Find as a new amber row; the
       3.10.30 "no active policy" rule never hides an active item of the same insurer;
   (6) the wrong-folder Save: every Save window starts in the client's own folder found in this tab (never Chrome's last folder, another client's), a window with no folder known has the client's own window id, a folder chosen in
       ANOTHER client's folder is refused ("That is <other client>'s folder - not saved", Choose again / Cancel), the message names the folder expected; a hyphenated first name in Client Files is saved straight there.
   INVENTED clients, providers, numbers and figures only. Every test fails on the released 3.10.30 (OV_APP=<dir>/app), except those marked "guard". */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const FO = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const doc = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);

function lena() { return LV.build(OV, JSON.parse(JSON.stringify(LV.FF))); }
const grp = s => s.blocks.group.items.filter(g => g.kind === 'risk')[0];
const reopen = s => store.fromJSON(store.toJSON(s));

/* ---------- (1) the children's funeral scale ---------- */
test('(1) a children funeral scale by age is read band by band and shown as printed (Studio, PDF and Presentation share calc.groupDetail); no run-together number is kept', () => {
  const s = lena(), g = grp(s);
  docs.applyGroup(s, g, { provider: 'Brennan Mills', statementDate: '01/10/2026', life: { amount: 900000, endAge: 65 }, ip: { amount: null }, funeral: { amount: 30000, spouse: 30000, children: 14200006, childScale: [{ band: '14+', amount: 20000 }, { band: '6-13', amount: 10000 }, { band: '1-5', amount: 5000 }, { band: '0-11 months', amount: 2500 }, { band: 'Stillborn', amount: 2500 }] } }, 'Membership certificate.pdf');
  assert.deepStrictEqual(g.funeral.childScale.map(b => b.band + '=' + b.amount), ['14+=20000', '6-13=10000', '1-5=5000', '0-11 months=2500', 'Stillborn=2500']);
  assert.strictEqual(g.funeral.children, null, 'the run-together number is not kept');
  const t = calc.groupDetail(g).map(x => x.text).join(' | ');
  assert.match(t, /children by age: 14\+ R\s?20[ ,]000\.00; 6-13 R\s?10[ ,]000\.00; 1-5 R\s?5[ ,]000\.00; 0-11 months R\s?2[ ,]500\.00; Stillborn R\s?2[ ,]500\.00/);
  assert.doesNotMatch(t, /14[ ,]?200[ ,]?006/);
  assert.ok(reopen(s).blocks.group.items.filter(x => x.kind === 'risk')[0].funeral.childScale.length === 5, 'kept through Save and Open');
});

test('(1) a saved funeral amount above R1,000,000 (figures run together) is left blank on opening with ONE amber check; the reading asks for the scale', () => {
  const s = lena(), g = grp(s); g.funeral = { amount: 30000, spouse: 30000, children: 14200006, endAge: null };
  const o = reopen(s), g2 = grp(o);
  assert.strictEqual(g2.funeral.children, null); assert.strictEqual(g2.funeral.amount, 30000, 'a sound amount stays');
  const p = ids(o, 'guard.funeral'); assert.strictEqual(p.length, 1); assert.strictEqual(p[0].severity, 'amber'); assert.match(p[0].message, /children.*scale by age could not be read.*left blank/i);
  assert.match(app('js/ov-docs.js'), /"childScale": \[ \{ "band"/);
  assert.strictEqual(calc.FUNERAL_MAX, 1000000);
});

/* ---------- (2) group fields only from the group's own document ---------- */
test('(2) a group scheme with NO income protector keeps no income waiting period (reading or saved); the lump sum disability\'s own waiting period goes with it', () => {
  const s = lena(), g = grp(s);
  docs.applyGroup(s, g, { provider: 'Brennan Mills', statementDate: '01/10/2026', ipWaiting: '3 Months From disability', lsdWaiting: '6 months', life: { amount: 900000 }, lsd: { amount: 450000, endAge: 65 }, ip: { amount: null } }, 'Membership certificate.pdf');
  assert.strictEqual(g.ipWaiting, null, 'no income benefit: no income waiting period');
  assert.strictEqual(g.lsd.waiting, '6 months');
  const lines = calc.groupSummary(g).join(' | ');
  assert.match(lines, /Lump sum disability: R\s?450[ ,]000\.00, waiting period 6 months/); assert.match(lines, /Income disability: none/); assert.doesNotMatch(lines, /3 Months From disability/);
  const s2 = lena(), g2 = grp(s2); g2.ipWaiting = '3 Months From disability'; g2.ip = { amount: null, endAge: null };
  const o = reopen(s2); assert.strictEqual(grp(o).ipWaiting, null);
  const p = ids(o, 'guard.ipwait'); assert.strictEqual(p.length, 1); assert.match(p[0].message, /No income protector on this scheme/);
});

test('guard (2): a scheme WITH an income protector keeps its waiting period; one Paul typed is never changed', () => {
  const s = lena(), g = grp(s);
  docs.applyGroup(s, g, { provider: 'Brennan Mills', ipWaiting: '3 months', ip: { amount: 25000, endAge: 65 } }, 'Membership certificate.pdf');
  assert.strictEqual(g.ipWaiting, '3 months');
  const s2 = lena(), g2 = grp(s2); g2.ipWaiting = '1 month'; g2.typed = { ipWaiting: true };
  assert.strictEqual(grp(reopen(s2)).ipWaiting, '1 month');
});

/* ---------- (3) no premium copied across items ---------- */
test('(3) a group monthly cost equal to the cent to a personal policy\'s premium is let go with ONE amber check; another cost stays', () => {
  const s = lena(), pol = calc.active(s.blocks.policies.items)[0]; pol.premium = 1234.56;
  const g = grp(s); g.monthlyCost = 1234.56;
  const o = reopen(s); assert.strictEqual(grp(o).monthlyCost, null);
  const p = ids(o, 'guard.grpcost'); assert.strictEqual(p.length, 1); assert.match(p[0].message, /Monthly cost R\s?1[ ,]234\.56 is the premium of .*not this scheme/);
  const s2 = lena(); calc.active(s2.blocks.policies.items)[0].premium = 1234.56; grp(s2).monthlyCost = 310.25;
  assert.strictEqual(grp(reopen(s2)).monthlyCost, 310.25);
  assert.match(app('js/ov-docs.js'), /"monthlyCost": n \(ONLY a premium or cost THIS document prints/);
});

/* ---------- (4) ABI is a percentage ---------- */
test('(4) an ABI above 100 is rejected: from an Astute reading, and in a saved policy (blank, ONE amber check); 6% stays', () => {
  const s = lena();
  docs.applyAstutePolicies(s, { reportDate: '01/11/2026', policies: [{ insurer: 'Ostrander Life', product: 'Ostrander Plan', policyNo: '7123456', premium: 410, life: 750000, abi: 100000, page: 3 }] }, 'Astute report - 01.11.26.pdf', '01/11/2026');
  const it = calc.active(s.blocks.policies.items).filter(x => x.insurer === 'Ostrander Life')[0];
  assert.ok(it, 'the policy is there (rule 49)'); assert.strictEqual(it.abi, null, 'R100,000 is never the ABI');
  const s2 = lena(), p0 = calc.active(s2.blocks.policies.items)[0]; p0.abi = 100000;
  const o = reopen(s2); assert.strictEqual(calc.active(o.blocks.policies.items)[0].abi, null);
  const p = ids(o, 'guard.abi'); assert.strictEqual(p.length, 1); assert.match(p[0].message, /ABI 100000 is not a percentage/);
  const s3 = lena(); calc.active(s3.blocks.policies.items)[0].abi = 6; assert.strictEqual(calc.active(reopen(s3).blocks.policies.items)[0].abi, 6);
  assert.match(app('js/ov-docs.js'), /"abi": n \(the cover or benefit increase as a PERCENTAGE number/);
});

/* ---------- (5) rule 49 ---------- */
const AST = { reportDate: '01/11/2026', investments: [{ provider: 'Calloway', product: 'Strata Retirement Annuity', policyNo: 'CW-880', gross: 95000, monthly: 1200, page: 2 }], policies: [{ insurer: 'Ostrander Life', product: 'Ostrander Plan', policyNo: '7123456', premium: 410, life: 750000, page: 3 }], group: [{ provider: 'Pellam Preservation Fund', kind: 'preservation', policyNo: '4455', value: 120000, page: 4 }] };
test('(5) rule 49: an ACTIVE RA, policy and fund on the newest Astute that are not in the Fact Find are shown, from the report, each with ONE amber "Not in the Fact Find - add it there too"; a second Load adds nothing', () => {
  const s = lena(); docs.setAstuteDate(s, AST, null);
  const a = docs.applyAstute(s, JSON.parse(JSON.stringify(AST)), 'Astute report - 01.11.26.pdf');
  const ra = calc.investments(s).filter(i => i.provider === 'Calloway')[0], pol = calc.active(s.blocks.policies.items).filter(i => i.insurer === 'Ostrander Life')[0], fund = calc.groupItems(s).filter(g => g.provider === 'Pellam Preservation Fund')[0];
  assert.ok(ra && ra.fromAstute && ra.fromAstute.date === '01/11/2026' && ra.gross === 95000 && calc.isRA(ra), 'the RA');
  assert.ok(pol && pol.fromAstute && pol.premium === 410, 'the policy'); assert.ok(fund && fund.fromAstute && fund.kind === 'preservation', 'the fund');
  assert.ok(calc.retirementFunds(s).some(f => f.item === ra) && calc.retirementFunds(s).some(f => f.item === fund), 'shown under Retirement funds');
  assert.deepStrictEqual(a.added, ['Calloway Strata Retirement Annuity CW-880']);
  const p = ids(s, 'astute.notff'); assert.strictEqual(p.length, 3); assert.ok(p.every(x => x.severity === 'amber' && /Astute 01\/11\/2026: not in the Fact Find - add it there too\./.test(x.message)));
  docs.applyAstute(s, JSON.parse(JSON.stringify(AST)), 'Astute report - 01.11.26.pdf');
  assert.strictEqual(calc.investments(s).filter(i => i.provider === 'Calloway').length, 1); assert.strictEqual(calc.active(s.blocks.policies.items).filter(i => i.insurer === 'Ostrander Life').length, 1); assert.strictEqual(calc.groupItems(s).filter(g => g.provider === 'Pellam Preservation Fund').length, 1);
});

test('(5) rule 49: Save writes each added item into the Fact Find as a NEW amber row (to verify), once; the check goes once it is in the Fact Find', () => {
  const s = lena(); docs.setAstuteDate(s, AST, null); docs.applyAstute(s, JSON.parse(JSON.stringify(AST)), 'Astute report - 01.11.26.pdf');
  const ffText = JSON.stringify(LV.FF), wb = store.ffWriteBack(s, ffText, '13/12/2026'), j = JSON.parse(wb.text);
  const ra = (j.l.ret_ra || []).filter(r => r.d && r.d.prov === 'Calloway'), pol = (j.l.risk || []).filter(r => r.d && r.d.prov === 'Ostrander Life'), pp = (j.l.ret_pp || []).filter(r => r.d && /Pellam/.test(r.d.prov));
  assert.strictEqual(ra.length, 1); assert.strictEqual(ra[0].st, 'verify'); assert.strictEqual(pol.length, 1); assert.strictEqual(pol[0].st, 'verify'); assert.strictEqual(pp.length, 1);
  assert.strictEqual(ids(s, 'astute.notff').length, 0, 'linked to its new row');
  const t2 = store.ffWriteBack(s, wb.text, '13/12/2026').text, again = t2 ? JSON.parse(t2) : j;
  assert.strictEqual((again.l.ret_ra || []).filter(r => r.d && r.d.prov === 'Calloway').length, 1, 'never a second row');
});

test('(5) the 3.10.30 rule never hides an ACTIVE item of the same insurer: "Calloway Wealth" not active hides the Fact Find\'s Calloway Wealth endowment, never the active Calloway Strata RA', () => {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.inv = [{ d: { type: 'Endowment', prov: 'Calloway Wealth', val: 'R 40 000.00', prem: 'R 500.00', broker: '' } }];
  const s = LV.build(OV, ff), data = Object.assign(JSON.parse(JSON.stringify(AST)), { noActive: ['Calloway Wealth'] });
  docs.setAstuteDate(s, data, null); docs.setAstuteNone(s, data, 'Astute report - 01.11.26.pdf', null); docs.applyAstute(s, data, 'Astute report - 01.11.26.pdf');
  const shown = calc.shownInvestments(s).map(i => i.provider + ' ' + (i.product || ''));
  assert.ok(shown.some(x => /Calloway Strata/.test(x)), 'the active RA shows: ' + shown.join(' | '));
  assert.ok(!calc.shownInvestments(s).some(i => i.provider === 'Calloway Wealth'), 'the inactive Wealth row is not shown');
  const s2 = LV.build(OV, ff); s2.blocks.investments.items.push({ id: 'x1', provider: 'Calloway', product: 'Strata RA', policyNo: '', st: 'ff', src: { kind: 'factfind' }, removed: false });
  docs.setAstuteNone(s2, data, 'Astute report - 01.11.26.pdf', null);
  assert.ok(calc.shownInvestments(s2).some(i => i.id === 'x1'), 'another product of that insurer is not hidden on a guess');
});

/* ---------- (6) the wrong-folder Save ---------- */
function fakeFiles() {
  class Fh { constructor(n, p) { this.kind = 'file'; this.name = n; this.parent = p; this.data = ''; } async getFile() { return { size: String(this.data || '').length, text: async () => this.data }; } async remove() { this.parent.kids.delete(this.name); this.gone = true; } }
  class Dh {
    constructor(n, p) { this.kind = 'directory'; this.name = n; this.parent = p; this.kids = new Map(); }
    async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n, this); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async getFileHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Fh(n, this); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async removeEntry(n) { this.kids.delete(n); }
    async *entries() { for (const [n, k] of this.kids) yield [n, k]; }
    async *values() { for (const k of this.kids.values()) yield k; }
    async resolve(h) { const out = []; let x = h; for (; x && x !== this; x = x.parent) out.unshift(x.name); return x === this ? out : null; }
    async queryPermission() { return 'granted'; }
    async requestPermission() { return 'granted'; }
  }
  return { Fh, Dh };
}
async function tree() {
  const { Dh } = fakeFiles(), A = new Dh('New Business', null), B = new Dh('Client Files', null);
  const a = await A.getDirectoryHandle('Brook, Alan', { create: true }); const aY = await (await a.getDirectoryHandle('1. Overview', { create: true })).getDirectoryHandle('2026', { create: true });
  await a.getDirectoryHandle('2. Fact Find', { create: true });
  const b = await (await B.getDirectoryHandle('A - Files', { create: true })).getDirectoryHandle('Ashdown, Mary-Beth', { create: true });
  const bOv = await b.getDirectoryHandle('1. Overview', { create: true }); const bY = await bOv.getDirectoryHandle('2026', { create: true });
  await bOv.getFileHandle('Overview Ashdown 2025.xlsx', { create: true });
  await b.getDirectoryHandle('2. Fact Find', { create: true });
  return { A, B, aY, b, bY };
}
function loadFU(t, win, said) {
  const F = Object.assign({}, FO, { enabled: () => true, loadHandle: async k => (k === 'A' ? t.A : k === 'B' ? t.B : null), getPaths: () => ({ A: 'C:\\Users\\Adviser\\OneDrive\\New Business', B: 'C:\\Users\\Adviser\\OneDrive\\Client Files' }) });
  const dialogs = said || [];
  const document = { querySelector: () => null, getElementById: () => null, body: { appendChild: () => {} },
    createElement: () => { const d = { className: '', innerHTML: '', addEventListener(type, fn) { if (type === 'click') { dialogs.push(d.innerHTML); const yes = !d.no; setTimeout(() => fn({ target: { closest: sel => (sel === '[data-yes]' ? (yes ? {} : null) : (yes ? null : {})) } }), 0); } }, showModal() {}, close() {}, remove() {} }; d.no = !!(said && said.cancel); return d; } };
  const ctx = { FF: { folders: F, util: { writeVerified: async (h, blob) => { h.data = blob.text; return { size: 1 }; } } }, window: win || {}, document, setTimeout: (f, ms) => { const x = setTimeout(f, ms); if (x.unref) x.unref(); return x; }, clearTimeout, Promise, console, JSON, Object, Array, Math, Date, String, Error, RegExp };
  vm.createContext(ctx); vm.runInContext(app('js/folders-ui.js'), ctx);
  return ctx.FF.foldersUI;
}
const MB = { kind: 'overview', sname: 'Ashdown', fname: 'Mary-Beth', year: '2026', kinds: ['2026'] };
const NAME = 'WR Overview - (Ashdown, Mary-Beth) - updated 13.12.26.json';

test('guard (6a): a client with a hyphenated first name found only in Client Files (her only overview so far the classic .xlsx) is saved straight into her 1. Overview\\2026, no Save window', async () => {
  const t = await tree(); let opened = 0;
  const FU = loadFU(t, { showSaveFilePicker: async () => { opened++; throw new Error('no window expected'); } });
  const r = await FU.open({ kind: 'overview', info: MB, name: NAME, hints: [], picker: () => { opened++; return Promise.reject(new Error('no window expected')); }, toast: () => {}, retry: () => {}, startedAt: Date.now() });
  assert.strictEqual(opened, 0); assert.ok(r.handle && r.handle.parent === t.bY, 'in her own 1. Overview\\2026'); assert.match(r.folder.label, /A - Files \\ Ashdown, Mary-Beth \\ 1\. Overview \\ 2026/);
  for (const fname of ['Mary Beth', 'Mary-Beth Anne', 'Mary']) assert.ok(FO.clientMatches('Ashdown, Mary-Beth', 'Ashdown', fname), fname);
});

test('(6b) a Save window opened after client A starts IN client B\'s own folder found in this tab (never Chrome\'s last folder); with none known it has B\'s own window id, never A\'s', async () => {
  const t = await tree(), asked = [];
  const win = { showSaveFilePicker: async o => { asked.push(o); return (/^y\./.test(o.suggestedName) ? t.aY : t.bY).getFileHandle(o.suggestedName, { create: true }); } };
  const FU = loadFU(t, win);
  const r = await FU.open({ kind: 'overview', info: MB, name: NAME, hints: [], picker: s => win.showSaveFilePicker({ suggestedName: NAME, startIn: s }), toast: () => {}, retry: () => {}, startedAt: Date.now() });
  assert.ok(r.handle.parent === t.bY);
  const h = await FU.pickSave({ suggestedName: 'WR Overview - (Ashdown, Mary-Beth) - 13.12.26.pdf', id: 'overview-pdf' }, MB, win);
  assert.strictEqual(asked[asked.length - 1].startIn, t.bY, 'the window starts in her 1. Overview\\2026'); assert.ok(!('id' in asked[asked.length - 1]));
  assert.ok(h.parent === t.bY);
  const FU2 = loadFU(t, win);
  await FU2.pickSave({ suggestedName: 'x.json', id: 'overview-data' }, MB, win);
  const idB = asked[asked.length - 1].id; await FU2.pickSave({ suggestedName: 'y.json', id: 'overview-data' }, { sname: 'Brook', fname: 'Alan' }, win);
  const idA = asked[asked.length - 1].id;
  assert.ok(idB && idA && idB !== idA && idB !== 'overview-data' && idB.length <= 32 && /^[a-z0-9_-]+$/i.test(idB), idB + ' / ' + idA);
  assert.match(FU.expectedLabel(MB), /Ashdown, Mary-Beth \\ 1\. Overview \\ 2026/);
});

test('(6c) choosing client A\'s folder for client B is REFUSED: "That is Brook, Alan\'s folder - not saved", Choose again; the empty file the window made is removed; the second choice (her folder) is used; Cancel saves nothing', async () => {
  const t = await tree(), said = []; let n = 0;
  const win = { showSaveFilePicker: async o => { n++; return (n === 1 ? t.aY : t.bY).getFileHandle(o.suggestedName, { create: true }); } };
  const FU = loadFU(t, win, said);
  const h = await FU.pickSave({ suggestedName: NAME, id: 'overview-data' }, MB, win);
  assert.strictEqual(n, 2); assert.ok(h.parent === t.bY, 'saved in her folder');
  assert.ok(said.some(x => /That is Brook, Alan\u2019s folder - not saved/.test(x) && /Choose again/.test(x) && /Cancel/.test(x)), said.join(' || '));
  assert.ok(!t.aY.kids.has(NAME), 'nothing left in client A\'s folder');
  const t2 = await tree(), said2 = []; said2.cancel = true;
  const win2 = { showSaveFilePicker: async o => t2.aY.getFileHandle(o.suggestedName, { create: true }) };
  const FU2 = loadFU(t2, win2, said2);
  await assert.rejects(FU2.pickSave({ suggestedName: NAME, id: 'overview-data' }, MB, win2), e => e.name === 'AbortError');
  assert.ok(!t2.aY.kids.has(NAME));
});

test('(6) the Overview, the PDF and the Fact Find write-back all go through the client\'s own Save window (pickSave); a failed search\'s message names the folder expected', () => {
  const ui = app('js/ov-ui.js'), fu = app('js/folders-ui.js');
  assert.match(ui, /FU && FU\.pickSave \? FU\.pickSave\(po, folderInfo\(\)\)/);
  assert.match(ui, /FU\.prepareRename\(fileHandle, ovJsonName\(\) \+ '\.json', folderInfo\(\)\)/);
  assert.ok((fu.match(/pickSave\(\{ suggestedName: newName, id: 'wr-rename-save'/g) || []).length === 2, 'both rename windows (the Overview and the Fact Find write-back)');
  assert.match(fu, /reason \+= ' Expected folder: ' \+ exp/);
});

test('3.10.31: the page version, the reader, the contract revision kkk and the tags', () => {
  assert.ok(['3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.ok(['3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER));
  assert.strictEqual(docs.READS.groupOwn, '3.10.31'); assert.strictEqual(docs.READS.astuteActive, '3.10.31');
  const s = store.blank(), F = 'Membership certificate.pdf'; s.documents = [{ id: 'd1', file: F, block: 'group', how: 'read', reader: '3.10.30' }];
  assert.strictEqual(docs.staleFiles(s)[F], 'group', 'a group certificate read before is read again ONCE');
  assert.match(doc('OVERVIEW-DATA-CONTRACT.md'), /Revision kkk[^\n]*childScale[^\n]*fromAstute/);
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-store', 'folders-ui'].forEach(f => assert.ok(new RegExp('/' + f + '\\.js\\?v=(?:20261213[bcdefghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  ['index.html', 'short-risk.html', 'capture-sheet.html'].forEach(f => assert.match(app(f), /folders-ui\.js\?v=(?:20261213[bcdefghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/, f));
});
