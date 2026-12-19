'use strict';
/* Client Overview Studio 3.10.17 (Paul's GO 11/12 13:11, the brief of WR Skills Fixes 1 against Paul's Rules Register): items (a) Save renames in place to today's date (rule F1), (b) the re-read comparison normalises first,
   (c) one quote per id, (d) one Capital Legacy item per policy number, (e) never R0.00 for a figure that is not on file (rule D3), (f) the PDF's "p.m.." typo, (g) a classic overview's cover amount is never a debt instalment.
   INVENTED client ("Client W"), invented numbers and figures only: no real client data. Every test here fails on 1e05e57 (Studio 3.10.16). Run on an older app with OV_APP=<dir>/app. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js');
const calc = require(APP + '/js/ov-calc.js');
const store = require(APP + '/js/ov-store.js');
const docs = require(APP + '/js/ov-docs.js');
const check = require(APP + '/js/ov-check.js');
const FO = require(APP + '/js/folders.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');

function client() { const s = store.blank(); s.header.sname = 'W'; s.header.fname = 'Client'; return s; }

/* ---------- (a) ---------- */
function fakeFiles() {
  class Fh { constructor(n, p) { this.kind = 'file'; this.name = n; this.parent = p; this.data = 'old'; } async remove() { this.parent.kids.delete(this.name); this.gone = true; } }
  class Dh {
    constructor(n, p, perm) { this.kind = 'directory'; this.name = n; this.parent = p; this.kids = new Map(); this.perm = perm || 'granted'; this.asked = 0; }
    async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n, this); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async getFileHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Fh(n, this); k.data = ''; this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async removeEntry(n) { if (!this.kids.delete(n)) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } }
    async resolve(h) { if (this.perm !== 'granted') return null; const out = []; let x = h; for (; x && x !== this; x = x.parent) out.unshift(x.name); return x === this ? out : null; }
    async queryPermission() { return this.perm; }
    async requestPermission() { this.asked++; this.perm = 'granted'; return 'granted'; }
  }
  return { Fh, Dh };
}
function loadFU(rootHandle, win) {
  const F = Object.assign({}, FO, { loadHandle: async k => (k === 'A' && rootHandle ? rootHandle : null), getPaths: () => (rootHandle ? { A: 'C:\\Users\\Adviser\\OneDrive - Company\\New Business' } : {}) });
  const ctx = { FF: { folders: F, util: { writeVerified: async (h, blob) => { h.data = blob.text; return { size: 1 }; } } }, window: win || {}, document: { querySelector: () => null }, setTimeout, clearTimeout, Promise, console };
  vm.createContext(ctx); vm.runInContext(src('js/folders-ui.js'), ctx);
  return ctx.FF.foldersUI;
}
const OLD = 'WR Overview - (W, Client) - updated 10.12.26.json', NEW = 'WR Overview - (W, Client) - updated 11.12.26.json';

test('(a) rule F1: a Save whose connected folder waits for Chrome\'s permission again asks for it once and renames IN PLACE (one file, the old name gone); it was saved under its old name', async () => {
  const { Dh } = fakeFiles(), root = new Dh('New Business', null, 'prompt');
  const dir = await (await (await root.getDirectoryHandle('W, Client', { create: true })).getDirectoryHandle('1. Overview', { create: true })).getDirectoryHandle('2026', { create: true });
  const h = await dir.getFileHandle(OLD, { create: true });
  const FU = loadFU(root, {});
  const r = await FU.saveRenamed(h, NEW, { text: '{"x":1}' }, { names: { fname: 'Client', sname: 'W' } });
  assert.strictEqual(root.asked, 1, 'the folder was asked for once, in the Save');
  assert.ok(r.renamed && r.removed && r.handle.name === NEW && !r.kept, JSON.stringify({ renamed: r.renamed, removed: r.removed, kept: r.kept, name: r.handle && r.handle.name }));
  assert.ok(dir.kids.has(NEW) && !dir.kids.has(OLD) && dir.kids.size === 1, 'one file, under today\'s name: ' + [...dir.kids.keys()].join(' | '));
});

test('(a) rule F1: with no connected folder and no browser move, the Save window takes today\'s name and the old file is removed by its own handle (never a second copy); a refusal is still said', async () => {
  const { Dh } = fakeFiles(), loose = new Dh('Somewhere', null);
  const h = await loose.getFileHandle(OLD, { create: true });
  let asked = null;
  const win = { showSaveFilePicker: async o => { asked = o; return loose.getFileHandle(o.suggestedName, { create: true }); } };
  const FU = loadFU(null, win);
  const r = await FU.saveRenamed(h, NEW, { text: '{"x":2}' }, {});
  assert.ok(asked && asked.suggestedName === NEW, 'the Save window offers today\'s name');
  assert.ok(!('startIn' in asked), 'never a stored folder as its start (round 0.98)');
  assert.ok(r.renamed && r.removed && r.handle.name === NEW && r.old === OLD, JSON.stringify({ renamed: r.renamed, removed: r.removed, kept: r.kept }));
  assert.ok(loose.kids.has(NEW) && !loose.kids.has(OLD), 'the old name is gone: ' + [...loose.kids.keys()].join(' | '));
  assert.strictEqual(loose.kids.get(NEW).data, '{"x":2}');
  const cancel = loadFU(null, { showSaveFilePicker: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; } });
  const h2 = await loose.getFileHandle('B.json', { create: true }), r2 = await cancel.saveRenamed(h2, 'C.json', { text: '{}' }, {});
  assert.ok(r2.kept === 'B.json' && /saved under its old name B\.json/.test(cancel.renamedText(r2, 'The overview')), 'cancelled: written in place under its old name, and said');
});

/* ---------- (b) ---------- */
test('(b) item G completed: the same value in another form ("10% fixed" = "10.0%", "Cover Summary" = "BrightRock Cover Summary", spacing and case) raises no "read again gives"; a real change still does', () => {
  const old = { st: 'confirmed', by: 'person', product: 'Cover Summary', aci: '10% fixed', policyNo: '700000005', typed: { product: true, aci: true, policyNo: true } };
  const x = { product: 'BrightRock  cover summary', aci: '10.0%', policyNo: '700000005' };
  docs.keepItem(old, x, ['product', 'aci', 'policyNo']);
  assert.ok(!x.keptDiff && !x.docWins, 'no difference: ' + JSON.stringify(x.keptDiff || x.docWins));
  const y = { product: 'Life Cover', aci: '12%', policyNo: '700000005' };
  docs.keepItem(old, y, ['product', 'aci', 'policyNo']);
  assert.ok(y.keptDiff && y.keptDiff.product && y.keptDiff.aci, 'a real change is still named: ' + JSON.stringify(y.keptDiff));
  assert.strictEqual(y.product, 'Cover Summary', 'what Paul typed is kept');
  const z = { aci: '10% CPI' }; docs.keepItem({ st: 'confirmed', by: 'person', aci: '10% fixed', typed: { aci: true } }, z, ['aci']);
  assert.ok(z.keptDiff && z.keptDiff.aci, 'another kind of increase is a change');
});

/* ---------- (c) ---------- */
test('(c) one quote per id in a block: a file holding the same quote twice opens with it once, and a Save writes it once', () => {
  const s = client(), q = store.addQuote(s, 'reduced'); q.insurer = 'BrightRock'; q.premium = 500;
  s.blocks[schema.blockOfQuote.reduced].quotes.push(q);          // the same object twice, as after the Load WR Skills Fixes 1 saw
  const j = JSON.parse(store.toJSON(s)), arr = j.blocks[schema.blockOfQuote.reduced].quotes;
  assert.strictEqual(arr.length, 1, 'the Save writes the quote once: ' + arr.map(x => x.id).join(','));
  arr.push(JSON.parse(JSON.stringify(arr[0])));          // a file saved by 3.10.16 with the copy
  const back = store.fromJSON(JSON.stringify(j));
  assert.strictEqual(back.blocks[schema.blockOfQuote.reduced].quotes.length, 1, 'opened once');
});

/* ---------- (d) ---------- */
test('(d) one Capital Legacy item per policy number: the Will item lets go of the plan\'s copied number, start and premium; the legacy item keeps the schedule\'s fields; a typed Will number stays', () => {
  const s = client(), will = s.blocks.other.items.find(x => x.key === 'will'), leg = s.blocks.other.items.find(x => x.key === 'legacy');
  Object.assign(leg, { company: 'Capital Legacy', policyNo: 'CL000777', premium: 245, startDate: '01/02/2024', st: 'verify', by: 'page' });
  Object.assign(will, { company: 'Capital Legacy', policyNo: 'CL000777', premium: 245, startDate: '01/02/2024', st: 'verify', by: 'page' });
  const back = store.fromJSON(store.toJSON(s)), w2 = back.blocks.other.items.find(x => x.key === 'will'), l2 = back.blocks.other.items.find(x => x.key === 'legacy');
  assert.ok(!w2.policyNo && w2.premium == null && !w2.startDate && w2.company === 'Capital Legacy', 'the Will keeps its provider only: ' + JSON.stringify([w2.policyNo, w2.premium, w2.startDate]));
  assert.ok(l2.policyNo === 'CL000777' && l2.premium === 245 && l2.startDate === '01/02/2024', 'the legacy item keeps the schedule\'s fields');
  const t = client(), tw = t.blocks.other.items.find(x => x.key === 'will'), tl = t.blocks.other.items.find(x => x.key === 'legacy');
  Object.assign(tl, { company: 'Capital Legacy', policyNo: 'CL000778' }); Object.assign(tw, { company: 'Capital Legacy', policyNo: 'CL000778', typed: { policyNo: true } });
  assert.strictEqual(store.fromJSON(store.toJSON(t)).blocks.other.items.find(x => x.key === 'will').policyNo, 'CL000778', 'a number Paul typed is never let go');
  assert.match(src('js/ov-docs.js'), /fillWill\(state, \{ company: s\(data\.insurer\) \|\| 'Capital Legacy' \}, file\)/, 'a Capital Legacy schedule gives the Will its provider only');
});

/* ---------- (e) and (f) ---------- */
let pages;
function makeDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'setDisplayMode', 'setProperties'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; };
  doc.splitTextToSize = s => [String(s)]; doc.addPage = () => { pages.push([]); doc.cur++; return doc; }; doc.link = () => doc;
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c))))); doc.lastAutoTable = { finalY: (o.startY || 0) + 20 }; return doc; };
  return doc;
}
function raClient(withFigures) {
  const s = client();
  s.blocks.investments.items.push({ id: 'i1', provider: 'Test Funds', product: 'Retirement annuity', policyNo: 'RA0001', gross: withFigures ? 120000 : null, monthly: withFigures ? 1200 : null, st: 'verify', by: 'page' });
  return s;
}
test('(e) rule D3: an RA with no value on file: the totals say "Not on file" and the employer total "N/A", never R0.00 (Studio, PDF, Presentation); with figures, the figures', () => {
  const tt = calc.fundTotals(raClient(false)), sh = calc.fundShow(tt);
  assert.strictEqual(sh.value, 'Not on file'); assert.strictEqual(sh.employee, 'Not on file'); assert.strictEqual(sh.employer, 'N/A');
  assert.strictEqual(calc.poiTotal(sh.employer, false, ''), 'N/A'); assert.strictEqual(calc.poiTotal(null, false, ''), 'Not on file', 'nothing is never R0.00 p.m.');
  const sf = calc.fundShow(calc.fundTotals(raClient(true)));
  assert.strictEqual(sf.value, 120000); assert.strictEqual(sf.employee, 1200); assert.strictEqual(sf.employer, 'N/A');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.fundShow\(/.test(src(f)) && /calc\.invShow\(/.test(src(f)), f + ' shows the totals through fundShow and invShow'));
});
test('(e) and (f): the PDF\'s retirement page prints no R0.00 for nothing, and each total sentence ends with ONE full stop (never "p.m..")', () => {
  global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: { schema, calc, store, check }, jspdf: { jsPDF: function () { return makeDoc(); } } };
  delete require.cache[require.resolve(APP + '/js/ov-pdf.js')]; require(APP + '/js/ov-pdf.js');
  const PDF = global.window.OV.pdf;
  PDF.build(raClient(false));
  const all = pages.map(p => p.join('\n')).join('\n'), ret = all.slice(all.indexOf('Total employee contributions') - 400, all.indexOf('Total employer contributions') + 80);
  assert.ok(!/R0\.00/.test(ret), 'no R0.00 on the retirement totals: ' + ret.slice(-300));
  assert.ok(/Total employer contributions: N\/A\./.test(all) && /Total employee contributions: Not on file\./.test(all), ret.slice(-200));
  PDF.build(raClient(true));
  const all2 = pages.map(p => p.join('\n')).join('\n');
  assert.ok(/Total employee contributions: R1,200\.00 p\.m\.(?!\.)/.test(all2) && !/p\.m\.\./.test(all2), 'one full stop: ' + (all2.match(/Total employee contributions[^\n]*/) || [''])[0]);
});

/* ---------- (g) ---------- */
const CL_ROWS = [
  'WR OVERVIEW | Client W | 08/12/2026',
  'CURRENT PERSONAL COVERS',
  'BRIGHTROCK | 700000006 | DOC | 01/03/2021',
  'R1 350 092.00 | R1 350 092.00 | R0.00 | 10% | R2 100.00',
  'DEBT - Car - Model Y | R68 398.00',
  'R68 398.00 | R0.00',
  'DEATH RELATED NEEDS',
].join('\n');
test('(g) the classic overview\'s debt instalment is the monthly instalment only: a cover amount is never read as one, and an earlier reading\'s lump sum raises no amber', () => {
  const r = docs.classicBlocks(CL_ROWS), b = r.blocks.find(x => x.number === '700000006');
  assert.ok(b && b.debts.length === 1, 'the debt is found');
  assert.notStrictEqual(b.debts[0].instalment, 68398, 'the debt row\'s own cover is not the instalment: ' + b.debts[0].instalment);
  assert.ok(calc.lumpLike(1350092, { type: 'debt', life: { lump: 1350092, monthly: 3500 } }), 'a cover amount is a lump sum');
  assert.ok(calc.lumpLike(68398, { type: 'debt', life: { lump: 90000, monthly: 3500 } }), 'a fifth or more of the lump is no instalment');
  assert.ok(!calc.lumpLike(3600, { type: 'debt', life: { lump: 300000, monthly: 3500 } }), 'a real instalment is one');
  /* an earlier reading kept a cover amount as the overview's instalment: no amber "the classic overview has R..." */
  const s = client(); s.factFind = { file: 'ff.json', facts: { debts: [{ desc: 'Car - Model Y', bal: 90000, inst: 3500 }] } };
  const p = { id: 'p1', insurer: 'BrightRock', policyNo: '700000006', product: 'Cover', st: 'verify', by: 'page', lines: [] };
  const l = { id: 'l1', type: 'debt', debt: 'Car - Model Y', st: 'verify', life: { lump: 90000, monthly: 3500 }, lsd: { lump: 90000, monthly: 3500 }, sev: { lump: null, monthly: null }, ip: 'N/A', oldsrc: { 'life.monthly': { kind: 'factfind-json', file: 'ff.json' } }, ovInst: { v: 68398, file: 'WR Overview.pdf', date: '08/12/2026' } };
  p.lines.push(l); s.blocks.policies.items.push(p);
  const hits = check.run(s, { ran: true }).problems.filter(c => c.id === 'debt.inst');
  assert.strictEqual(hits.length, 0, 'no amber for a lump sum: ' + hits.map(c => c.message).join(' | '));
  l.ovInst.v = 3700;
  assert.strictEqual(check.run(s, { ran: true }).problems.filter(c => c.id === 'debt.inst').length, 1, 'a real different instalment is still named');
});

test('3.10.17: the page, the reader and the tags', () => {
  assert.ok(['3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  const h = src('overview.html');
  ['ov-calc', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'ov-present', 'ov-pdf', 'folders-ui'].forEach(f => assert.match(h, new RegExp('js/' + f + '\\.js\\?v=(?:20261211[bcdefg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f));
});
