'use strict';
/* Client Overview Studio 3.10.3 (Paul 08/12 14:37 and 14:44, relayed by the Fix Skills chat). INVENTED client Lena Voss and invented figures only; the layout is the one the Fix Skills chat read from a second real
   classic overview: the FNA block runs onto a part headed "FINANCIAL NEEDS ANALYSIS cont", and neither part carries the quote's own CP number (the office typed stale numbers).
   Item 1 (a) the "cont" part joins the block before it; (b) a block whose number differs still matches when its figures prove it is the same quote, with an amber check; (c) the red label goes once the box holds a figure.
   Item 4 (widened): Not accepted never hides a quote of any kind. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js'), pres: require(APP + '/js/ov-pres.js') };
const { calc, docs, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

/* The quote: CP 130000555 dated 03/11/2026, R1,584.88 before the R20.00 fee. */
function lenaFna() {
  const s = LV.build(OV), q = store.addQuote(s, 'fna');
  q.insurer = 'BrightRock'; q.number = '130000555'; q.date = '03/11/2026'; q.premium = 1584.88;
  q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l));
  q.lines.find(l => l.type === 'death').life.monthly = null;          // the quote does not print it
  check.settleAll(s);
  return { s, q };
}
/* The classic overview: the FNA block is numbered 130000777 (stale) with the quote's date, and its second part, headed "cont", is numbered 130000778 and dated 23/10/2026 (stale too); the total is a cent off. */
const CONT_TEXT = [
  'WR OVERVIEW | Lena Voss | 08/12/2026',
  'FINANCIAL NEEDS ANALYSIS',
  'BRIGHTROCK FNA | 130000777',
  '03/11/2026',
  'HOUSEHOLD | R 900,000.00 | R 900,000.00 | 3 months',
  'DEBT - House - Ridgeway | R 1,250,000.00 | R 1,250,000.00',
  '240 months | 3 months',
  '(Accelerated)',
  'R 12,400.00 | R 12,400.00',
  'FINANCIAL NEEDS ANALYSIS cont',
  'BRIGHTROCK FNA | 130000778',
  '23/10/2026',
  'DEATH RELATED NEEDS | R 2,500,000.00',
  'On my death',
  '(WOL - Standalone) | R 7,350.00',
  'TOTAL | R 1,584.89',
].join('\n');

test('3.10.3 item 1a: a part headed "... cont" is the continuation of the block before it: one FNA block, its stale number and date ignored (fails on 3.10.2)', () => {
  const r = docs.classicBlocks(CONT_TEXT), fnas = r.blocks.filter(b => b.kind === 'fna');
  assert.strictEqual(fnas.length, 1, 'one block, not two: ' + fnas.map(b => b.number).join(','));
  assert.strictEqual(fnas[0].number, '130000777');
  assert.strictEqual(fnas[0].date, '03/11/2026', 'the first part\'s own date');
  assert.strictEqual(fnas[0].deathIncomePortion, 7350, 'the income portion of the "(WOL - Standalone)" row of the continuation');
});

test('3.10.3 item 1b: no block carries the quote\'s CP, but the date and the premium (within R1, with or without the fee) prove it: the income portion is filled, with an amber check naming both numbers (fails on 3.10.2)', () => {
  const { s, q } = lenaFna(), d = q.lines.find(l => l.type === 'death');
  docs.applyOldFigures(s, docs.classicBlocks(CONT_TEXT), 'WR Overview - 08.12.26 - (Voss, Lena).pdf', '08/12/2026');
  assert.strictEqual(d.life.monthly, 7350, 'filled from the block matched by its figures');
  assert.match(d.oldsrc['life.monthly'].proof, /numbered 130000777, the quote is CP 130000555: figures taken because the cover amounts match/);
  const p = check.run(s).problems.filter(x => x.id === 'oldmatch');
  assert.strictEqual(p.length, 1, 'one amber check');
  assert.match(p[0].text || p[0].msg || JSON.stringify(p[0]), /130000777[\s\S]*130000555/);
});

test('3.10.3 item 1b: never on kind alone: a block whose premium and date and lumps do not match is not taken', () => {
  const { s, q } = lenaFna(), d = q.lines.find(l => l.type === 'death');
  const other = CONT_TEXT.replace('03/11/2026', '01/06/2026').replace('R 1,584.89', 'R 2,999.00').replace(/R 900,000\.00/g, 'R 111,000.00').replace(/R 1,250,000\.00/g, 'R 222,000.00');
  docs.applyOldFigures(s, docs.classicBlocks(other), 'WR Overview - 08.12.26 - (Voss, Lena).pdf', '08/12/2026');
  assert.ok(!(d.life.monthly > 0), 'nothing taken');
  const lumpsOnly = CONT_TEXT.replace('03/11/2026', '01/06/2026').replace('R 1,584.89', 'R 2,999.00');
  docs.applyOldFigures(s, docs.classicBlocks(lumpsOnly), 'x.pdf', '08/12/2026');
  assert.ok(!(d.life.monthly > 0), 'the same lumps without the premium are not proof');
  const lumpsPrem = CONT_TEXT.replace('03/11/2026', '01/06/2026');
  docs.applyOldFigures(s, docs.classicBlocks(lumpsPrem), 'x.pdf', '08/12/2026');
  assert.strictEqual(d.life.monthly, 7350, 'the same lumps and the premium within R1 are proof, whatever the date');
});

test('3.10.3 item 1c: the red "Income portion p.m. needed" goes as soon as the box holds a figure, typed or read', () => {
  const { s, q } = lenaFna(), row = () => calc.stdTable(q, s).rows.find(r => r.type === 'death');
  assert.strictEqual(row().mlabel, 'Income portion p.m. needed');
  store.setPath(s, 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q) + '.lines.' + q.lines.findIndex(l => l.type === 'death') + '.life.monthly', '980', 'money');
  assert.strictEqual(row().mneed, false); assert.strictEqual(row().mlabel, 'Income portion p.m.');
  assert.match(app('js/ov-ui.js'), /function needLabel\(el, p\)/, 'the Studio redraws the label in place when the figure is typed');
});

test('3.10.3 item 4 (Paul 14:44): ANY quote set to Not accepted stays in its own section, badged, on the Studio, the PDF and the Presentation; only Remove quote takes it away (fails on 3.10.2)', () => {
  const s = LV.build(OV); s.header.meetingDate = '01/12/2026';
  const kinds = ['fna', 'svfna', 'svshortfall', 'svreduced', 'svincrease', 'svreduction', 'shortfall', 'reduced', 'comparative'];
  const made = kinds.map((k, i) => { const q = store.addQuote(s, k); q.insurer = k === 'comparative' ? 'Other Co' : 'BrightRock'; q.number = String(130000600 + i); q.date = '25/11/2026'; q.premium = 1000 + i; q.status = 'notaccepted'; q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l)); return q; });
  made.forEach(q => {
    const b = OV.schema.blockOfQuote[q.kind];
    assert.ok(calc.shownQuotes(s, b).includes(q), q.kind + ' stays shown');
    assert.notStrictEqual(calc.quoteRole(s, q).role, 'history', q.kind + ' is not History');
    assert.strictEqual(calc.statusClass(q, s), 'notaccepted', q.kind + ' carries the red Not accepted badge');
  });
  assert.ok(calc.fnaAll(s).length >= 1 && calc.shortfall(s).has, 'the FNA still works the shortfall');
  assert.ok(OV.pres.blockOn(s, 'reduced') && OV.pres.blockOn(s, 'comparative'), 'the Presentation keeps their pages');
  assert.strictEqual(calc.acceptedQuotes(s).filter(q => made.includes(q)).length, 0, 'a Not accepted quote never counts as accepted');
  const c = store.addQuote(s, 'reduced'); c.number = '130000699'; c.date = '26/11/2026'; c.counterOf = made[7].id; c.status = 'notaccepted'; made[7].status = 'accepted';
  assert.ok(calc.shownQuotes(s, 'reduced').includes(made[7]), 'a quote whose counter offer was turned down stays');
  made[8].removed = true; assert.ok(!calc.shownQuotes(s, 'comparative').includes(made[8]), 'Remove quote does take it away');
});

test('3.10.3 item 4b (Paul 14:47, 14:48): accepting a quote sets the other Pending quotes of its group to Not accepted; a second acceptance changes nothing and gives no warning; servicing on another policy is untouched (fails on 3.10.2)', () => {
  const s = LV.build(OV); s.header.meetingDate = '01/12/2026';
  const mk = (k, no, extra) => { const q = store.addQuote(s, k); Object.assign(q, { insurer: 'BrightRock', number: no, date: '25/11/2026', premium: 1000, status: 'pending' }, extra || {}); q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l)); return q; };
  const pathOf = q => { const b = OV.schema.blockOfQuote[q.kind]; return 'blocks.' + b + '.quotes.' + s.blocks[b].quotes.indexOf(q); };
  const A = mk('fna', '130000801'), B = mk('reduced', '130000802'), C = mk('comparative', '130000803', { insurer: 'Other Co' });
  const pol = s.blocks.policies.items[0], other = { id: 'zz', insurer: 'BrightRock', number: '700700999' };
  const S1 = mk('svincrease', '130000804', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo } }), S2 = mk('svreduction', '130000805', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo } }), S3 = mk('svreduced', '130000806', { onPolicy: other });
  const svPending = calc.mainQuotes(s).filter(q => calc.isServicing(q)).map(q => q.status);
  store.setStatus(s, pathOf(A), 'accepted');
  const a = store.takeAuto();
  assert.deepStrictEqual(a.flipped.map(f => f.q.number).sort(), ['130000802', '130000803'], 'B and C are set to Not accepted');
  assert.strictEqual(B.status, 'notaccepted'); assert.strictEqual(C.status, 'notaccepted');
  assert.deepStrictEqual(calc.mainQuotes(s).filter(q => calc.isServicing(q)).map(q => q.status), svPending, 'no servicing quote is touched by a new business acceptance');
  assert.ok(calc.shownQuotes(s, 'reduced').includes(B), 'and nothing is hidden (item 4)');
  assert.ok(/function autoNote\(a\)/.test(app('js/ov-ui.js')) && /text: 'Undo'/.test(app('js/ov-ui.js')), 'a one-line message with an Undo');
  store.setStatus(s, pathOf(B), 'accepted'); const b = store.takeAuto();
  assert.strictEqual(A.status, 'accepted', 'the first stays Accepted'); assert.strictEqual(C.status, 'notaccepted', 'C unchanged'); assert.strictEqual(b.flipped.length, 0);
  assert.strictEqual(calc.acceptanceConflicts(s).length, 0, 'no one-acceptance warning: the second is a policy alongside the first');
  store.setStatus(s, pathOf(S1), 'accepted'); store.takeAuto();
  assert.strictEqual(S2.status, 'notaccepted', 'servicing on the SAME policy is flipped'); assert.strictEqual(S3.status, 'pending', 'servicing on another policy is not');
  store.setStatus(s, pathOf(S1), 'pending'); assert.strictEqual(S2.status, 'notaccepted', 'back to Pending changes nothing back');
  const t = LV.build(OV); const P = store.addQuote(t, 'fna'); Object.assign(P, { insurer: 'BrightRock', number: '1', date: '25/11/2026', status: 'pending', statusBy: 'person' }); const Q = store.addQuote(t, 'reduced'); Object.assign(Q, { insurer: 'BrightRock', number: '2', date: '25/11/2026' });
  store.setStatus(t, 'blocks.reduced.quotes.' + t.blocks.reduced.quotes.indexOf(Q), 'accepted');
  assert.strictEqual(P.status, 'pending', 'a quote Paul set himself is never flipped');
  store.undoAuto(a);
});

test('3.10.3 item 4b correction (Paul 14:48): investment proposals are never set to Not accepted by any acceptance', () => {
  const s = LV.build(OV);
  const ra1 = store.newProposed(), ra2 = store.newProposed(), tf = store.newProposed();
  Object.assign(ra1, { type: 'Retirement annuity', provider: 'Old Mutual', status: 'pending' }); Object.assign(ra2, { type: 'Retirement annuity', provider: 'Allan Gray', status: 'pending' }); Object.assign(tf, { type: 'Tax-free', provider: 'Old Mutual', status: 'pending' });
  s.blocks.proposed.items.push(ra1, ra2, tf);
  const q = store.addQuote(s, 'fna'); Object.assign(q, { insurer: 'BrightRock', number: '9', date: '25/11/2026' });
  store.setStatus(s, 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q), 'accepted');
  ra1.status = 'accepted';
  assert.strictEqual(ra2.status, 'pending'); assert.strictEqual(tf.status, 'pending');
  assert.ok(!/proposed/.test(String(store.autoDecline)), 'the rule never looks at the proposals');
});

const SR = { schema: require(APP + '/js/sr-schema.js'), store: require(APP + '/js/sr-store.js') };
test('Risk Application 1.8 item 2: "Add spouse" adds a beneficiary row from the Fact Find\'s spouse (amber, relation Spouse), only when the Fact Find has a spouse, never twice (fails on 1.7)', () => {
  assert.ok(['1.8', '1.9', '2.0', '2.1', '2.2', '2.3'].includes(SR.schema.version));
  const st = SR.store.blank();
  assert.strictEqual(SR.store.spouseOf(st), null, 'no Fact Find: no button');
  const ff = { app: 'wr-fact-find', f: { fname: { v: 'Lena' }, sname: { v: 'Voss' }, sp_name: { v: 'Tomas' } }, l: {} };
  SR.store.loadFromFactFind(st, JSON.stringify(ff), 'ff.json');
  const row = SR.store.addSpouse(st);
  assert.ok(row); assert.strictEqual(row.d.name, 'Tomas Voss', 'a one-word name takes the client\'s surname'); assert.strictEqual(row.d.relation, 'Spouse'); assert.strictEqual(row.st, 'verify');
  assert.strictEqual(SR.store.addSpouse(st), null, 'not twice');
  assert.match(app('js/sr-ui.js'), /data-addspouse="1"[^>]*>\+ Add spouse/);
});

const FO = require(APP + '/js/folders.js');
test('item 3: a path that would pass the Windows limit is saved under a shorter name (no p.m., initials + surname, no cents), the PDF on the same step; an empty file the Save made is removed even when it cannot be opened (fails on 3.10.2)', async () => {
  const name = 'BR - Personal Covers Application - 17.11.26 - R 1,355.91 p.m. - (Lena Maria Voss).json';
  assert.deepStrictEqual(FO.shorterNames(name).slice(1), [
    'BR - Personal Covers Application - 17.11.26 - R 1,355.91 - (Lena Maria Voss).json',
    'BR - Personal Covers Application - 17.11.26 - R 1,355.91 - (LM Voss).json',
    'BR - Personal Covers Application - 17.11.26 - R 1,355 - (LM Voss).json']);
  const root = 'C:\\Users\\Adviser\\OneDrive - Company Ltd\\Client Files (2026)\\New Business', rel = ['Voss, Lena Maria', 'Voss, Lena Maria - (BR - Personal Covers - R 1,350.17 p.m.)', 'Applications', '2026'];
  const full = FO.pathCheck(root, rel, name); assert.ok(!full.ok, 'the full name does not fit (' + full.swap + ')');
  const fit = FO.fittingName(root, rel, name, 0); assert.ok(fit && fit.step >= 1 && FO.pathCheck(root, rel, fit.name).ok, JSON.stringify(fit));
  const pdf = FO.fittingName(root, rel, name.replace(/\.json$/, '.pdf'), fit.step); assert.strictEqual(pdf.name.replace(/\.pdf$/, ''), fit.name.replace(/\.json$/, ''), 'the PDF uses the same shortened name');
  assert.match(app('js/folders-ui.js'), /F\.fittingName\(rootPath, rel, ctx\.name/);
  let removed = null; const apps = { getFileHandle: async () => { const e = new Error('gone'); e.name = 'NotFoundError'; throw e; }, removeEntry: async n => { removed = n; } };
  assert.strictEqual(await FO.discardEmpty(apps, 'x.json'), true); assert.strictEqual(removed, 'x.json', 'the 0-byte file this Save made is removed by its name');
});

test('3.10.3: the page is 3.10.3', () => {
  assert.ok(/^3\.10\.(?:[3-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/.test(OV.schema.pageVersion), OV.schema.pageVersion);
});

/* ---------- the Fix Skills chat's test of a5947ea: two faults, and item 4c (Paul 08/12 15:22) ---------- */
test('fault 1: the shorter name keeps a compound surname whole, from the Fact Find\'s names (initials of the first names + the whole surname); the last word only when the names are not known (fails on a5947ea)', () => {
  const a = FO.shorterNames('BR - Personal Covers Application - 17.11.26 - R 1,355.91 p.m. - (Femke Anna Jansen van Vuuren).json', { fname: 'Femke Anna', sname: 'Jansen van Vuuren' });
  assert.strictEqual(a[2], 'BR - Personal Covers Application - 17.11.26 - R 1,355.91 - (FA Jansen van Vuuren).json');
  assert.strictEqual(a[3], 'BR - Personal Covers Application - 17.11.26 - R 1,355 - (FA Jansen van Vuuren).json');
  const b = FO.shorterNames('OM - Tax-Free Application - 20.11.26 - R 50,000.00 - Lump Sum - (Pieter van der Merwe).pdf', { fname: 'Pieter', sname: 'van der Merwe' });
  assert.strictEqual(b[2], 'OM - Tax-Free Application - 20.11.26 - R 50,000.00 - Lump Sum - (P van der Merwe).pdf');
  assert.strictEqual(FO.shorterNames('X - (Pieter van der Merwe).pdf')[2], 'X - (PVD Merwe).pdf', 'names not known: the last word is the surname');
  assert.strictEqual(FO.shorterNames('X - (Lena Maria Voss).json', { fname: 'Lena Maria', sname: 'Voss' })[2], 'X - (LM Voss).json');
  const root = 'C:\\Users\\Adviser\\OneDrive - Company\\New Business', rel = ['Jansen van Vuuren, Femke Anna', 'Jansen van Vuuren, Femke Anna - (BR - Personal Covers - R 1,350.17 p.m.)', 'Applications'];
  const fit = FO.fittingName(root, rel, 'BR - Personal Covers Application - 17.11.26 - R 1,355.91 p.m. - (Femke Anna Jansen van Vuuren).json', 0, { fname: 'Femke Anna', sname: 'Jansen van Vuuren' });
  assert.ok(fit && /\(FA Jansen van Vuuren\)\.json$/.test(fit.name), JSON.stringify(fit));
  assert.match(app('js/folders-ui.js'), /F\.fittingName\(rootPath, rel, ctx\.name, cache\[key \+ '\|step'\] \|\| 0, ctx\.info\)/, 'the first Save passes the Fact Find\'s names');
});

/* A pretend OneDrive tree with the File System Access calls the page uses. */
function tree() {
  class Fh { constructor(n, p) { this.kind = 'file'; this.name = n; this.parent = p; this.data = 'old'; } }
  class Dh {
    constructor(n, p) { this.kind = 'directory'; this.name = n; this.parent = p; this.kids = new Map(); }
    async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n, this); this.kids.set(n, k); } if (!k || k.kind !== 'directory') { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async getFileHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Fh(n, this); k.data = ''; this.kids.set(n, k); } if (!k || k.kind !== 'file') { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    async removeEntry(n) { if (!this.kids.delete(n)) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } }
    async resolve(h) { const out = []; for (let x = h; x && x !== this; x = x.parent) out.unshift(x.name); return h && out.length ? (function up(x, me) { while (x) { if (x === me) return true; x = x.parent; } return false; })(h, this) ? out : null : null; }
    async queryPermission() { return 'granted'; }
  }
  return { Dh, Fh };
}
function loadFU(rootHandle, rootPath) {
  const vm = require('vm'), fs = require('fs');
  const F = Object.assign({}, FO, { loadHandle: async k => (k === 'A' ? rootHandle : null), getPaths: () => ({ A: rootPath }) });
  const ctx = { FF: { folders: F, util: { writeVerified: async (h, blob) => { h.data = blob.text; return { size: 1 }; } } }, window: {}, document: { querySelector: () => null }, setTimeout, clearTimeout, Promise, console };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(APP + '/js/folders-ui.js', 'utf8'), ctx);
  return ctx.FF.foldersUI;
}
test('fault 2: a re-save of a file that was OPENED from the client\'s folder is path-checked: over the Windows limit it is written under the shorter name in the same folder and the long-named file is removed; one that fits is written as before; saveRenamed shortens too (fails on a5947ea)', async () => {
  const { Dh } = tree(), root = new Dh('New Business', null);
  const rootPath = 'C:\\Users\\Adviser\\OneDrive - Company\\New Business';
  const apps = await (await (await root.getDirectoryHandle('Jansen van Vuuren, Femke Anna', { create: true })).getDirectoryHandle('Jansen van Vuuren, Femke Anna - (BR - Personal Covers - R 1,350.17 p.m.)', { create: true })).getDirectoryHandle('Applications', { create: true });
  const longName = 'BR - Personal Covers Application - 17.11.26 - R 1,355.91 p.m. - (Femke Anna Jansen van Vuuren).json';
  const opened = await apps.getFileHandle(longName, { create: true });
  const FU = loadFU(root, rootPath);
  assert.ok(FU.fitOpened && FU.dropOld, 'the helper exists');
  assert.ok(!FO.pathCheck(rootPath, ['Jansen van Vuuren, Femke Anna', 'Jansen van Vuuren, Femke Anna - (BR - Personal Covers - R 1,350.17 p.m.)', 'Applications'], longName).ok, 'the opened file\'s path is too long');
  const x = await FU.fitOpened(opened, { fname: 'Femke Anna', sname: 'Jansen van Vuuren' });
  assert.notStrictEqual(x.handle, opened, 'a new file is written');
  assert.ok(/\(FA Jansen van Vuuren\)\.json$/.test(x.handle.name) && x.folder.shortened.from === longName && x.folder.old === longName, JSON.stringify(x.folder && x.folder.shortened));
  assert.ok(await FU.dropOld(x.folder) && !apps.kids.has(longName) && apps.kids.has(x.handle.name), 'the old long-named file is removed: one file only');
  const short = await apps.getFileHandle('Short.json', { create: true }), y = await FU.fitOpened(short, { fname: 'Femke Anna', sname: 'Jansen van Vuuren' });
  assert.strictEqual(y.handle, short, 'a path that fits is written straight back'); assert.ok(!y.folder);
  const r = await FU.saveRenamed(short, longName, { text: '{}' }, { names: { fname: 'Femke Anna', sname: 'Jansen van Vuuren' } });
  assert.ok(/\(FA Jansen van Vuuren\)\.json$/.test(r.handle.name) && r.shortened && !apps.kids.has('Short.json'), 'a renamed save is shortened too: ' + r.handle.name);
  ['cs-ui', 'sr-ui', 'ov-ui', 'ui'].forEach(f => assert.match(app('js/' + f + '.js'), /FU\.fitOpened\(handle, folderInfo\(\)\)/, f + ': the re-save route asks for the path check'));
  ['cs-ui', 'sr-ui', 'ov-ui', 'ui'].forEach(f => assert.match(app('js/' + f + '.js'), /FU\.dropOld\(x\.folder\)/, f + ': the old long-named file is removed after the write'));
});

test('item 4c: a quote the insurer DECLINED stays on its page with the red Declined by <insurer> badge (Medical / Other) and the Reason for the decline; empty: the amber note; the PDF and the Presentation print the reason only once checked; it triggers no automatic Not accepted (fails on a5947ea)', () => {
  for (const [uw, word] of [['declinedHealth', 'Medical'], ['declinedOther', 'Other']]) {
    const s = OV.store.blank(); s.header.sname = 'Voss'; s.header.fname = 'Lena';
    const q = OV.store.addQuote(s, 'reduced'); q.number = '130000901'; q.insurer = 'BrightRock'; q.date = '01/12/2026'; q.premium = 900; q.status = 'accepted'; q.uw = uw;
    assert.ok(!OV.calc.historyWhy(s, q), uw + ': never History'); assert.ok(OV.calc.shownQuotes(s, 'reduced').includes(q), uw + ': shown');
    assert.strictEqual(OV.calc.statusText(q, s), 'Declined by BrightRock \u00b7 ' + word);
    assert.strictEqual(OV.calc.declineReason(q), null); assert.strictEqual(OV.calc.NO_DECLINE_REASON, 'Reason for the decline not on file');
    const r = OV.docs.applyUwEmail(s, { reason: 'Raised blood pressure readings.', numbers: ['130000901'], date: '02/12/2026', subject: 'Re: decline' }, 'decline.eml', { quote: q });
    assert.ok(r.set && q.uwReason.st === 'verify' && q.uwReason.src.kind === 'uwemail', uw + ': read amber from the e-mail');
    assert.strictEqual(OV.calc.declineReason(q, { client: true }), null, 'not printed until checked');
    assert.ok(OV.store.confirmDecline(s, 'blocks.reduced.quotes.0') && OV.calc.declineReason(q, { client: true }).text === 'Raised blood pressure readings.');
    OV.store.setDeclineReason(s, 'blocks.reduced.quotes.0', 'Typed by the adviser.'); assert.ok(q.uwReason.by === 'person' && q.uwReason.st === 'confirmed');
    const k = OV.docs.applyUwEmail(s, { reason: 'Other words.' }, 'x.eml', { quote: q }); assert.ok(k.kept && q.uwReason.text === 'Typed by the adviser.', 'a typed reason is never replaced');
  }
  /* no automatic Not accepted from a decline (item 4b), set through the Presentation's one choice list */
  const s = OV.store.blank(), a = OV.store.addQuote(s, 'reduced'), b = OV.store.addQuote(s, 'shortfall');
  a.number = '130000911'; b.number = '130000912'; a.date = b.date = '01/12/2026';
  OV.store.setStatusChoice(s, 'blocks.reduced.quotes.0', 'uw:declinedHealth'); OV.store.takeAuto();
  assert.strictEqual(a.uw, 'declinedHealth'); assert.notStrictEqual(b.status, 'notaccepted', 'a decline sets nothing else to Not accepted');
  assert.match(app('js/ov-ui.js'), /data-declinereason="/); assert.match(app('js/ov-ui.js'), /nodeclinereason/);
  assert.match(app('js/ov-pdf.js'), /Reason for the decline: /); assert.match(app('js/ov-present.js'), /Reason for the decline/);
});

/* ---------- item 5 (joint life, one surname) and item 6 (two-stage income protector) ---------- */
function jointState(fname, gender) { const s = OV.store.blank(); s.header.fname = fname; s.header.sname = 'Marlow'; s.factFind = { facts: { header: { fname, sname: 'Marlow', gender } } }; return s; }
const JOINT = { insurer: 'Liberty', policyNo: '660000101', premium: 2400, joint: { lives: ['MR R MARLOW', 'MRS L MARLOW'] }, lines: [
  { type: 'other', label: 'Life cover', lifeAssured: 'MR R MARLOW', life: { lump: 2000000 } }, { type: 'other', label: 'Income protector', lifeAssured: 'MR R MARLOW', ip: { monthly: 30000 } },
  { type: 'other', label: 'Life cover', lifeAssured: 'MRS L MARLOW', life: { lump: 1500000 } }, { type: 'other', label: 'Income protector', lifeAssured: 'MRS L MARLOW', ip: { monthly: 20000 } }] };
function readJoint(s, data) { const it = OV.store.addItem ? null : null; const item = { id: 'p1', lines: [] }; s.blocks.policies.items.push(item); OV.docs.applyPolicy(s, item, JSON.parse(JSON.stringify(data)), 'Liberty schedule.pdf'); return item; }
test('item 5: a joint schedule whose two lives share one surname and differ only by title and initial labels each line with the right life, from EACH spouse\'s overview; own totals use only own lines (fails on a5947ea)', () => {
  const his = readJoint(jointState('Ruben', 'Male'), JOINT), hers = readJoint(jointState('Lise', 'Female'), JOINT);
  assert.strictEqual(his.joint.self, 'MR R MARLOW'); assert.strictEqual(hers.joint.self, 'MRS L MARLOW', 'on her overview SHE is the client');
  assert.deepStrictEqual(his.lines.map(l => l.assured || 'self'), ['self', 'self', 'other', 'other']);
  assert.deepStrictEqual(hers.lines.map(l => l.assured || 'self'), ['other', 'other', 'self', 'self'], 'her lines are hers, his are the other life');
  assert.strictEqual(OV.calc.totals(hers).life.lump, 1500000); assert.strictEqual(OV.calc.totals(hers).ip.monthly, 20000);
  assert.strictEqual(OV.calc.totals(his).life.lump, 2000000);
  assert.ok(!his.joint.undecided && !hers.joint.undecided);
  const noGender = readJoint(jointState('Lise', ''), JOINT); assert.strictEqual(noGender.joint.self, 'MRS L MARLOW', 'the initial alone tells them apart');
});
test('item 5: full first names; and an undecidable pair (same initial, no gender) shows the amber check, never a silent guess; the adviser\'s choice settles it', () => {
  const full = readJoint(jointState('Lise', ''), Object.assign({}, JOINT, { joint: { lives: ['Ruben Marlow', 'Lise Marlow'] }, lines: JOINT.lines.map(l => Object.assign({}, l, { lifeAssured: /MR R/.test(l.lifeAssured) ? 'Ruben Marlow' : 'Lise Marlow' })) }));
  assert.strictEqual(full.joint.self, 'Lise Marlow'); assert.deepStrictEqual(full.lines.map(l => l.assured || 'self'), ['other', 'other', 'self', 'self']);
  const s = jointState('Lara', ''), same = readJoint(s, Object.assign({}, JOINT, { joint: { lives: ['MS L MARLOW', 'MRS L MARLOW'] }, lines: [] }));
  assert.ok(same.joint.undecided, 'nothing tells them apart');
  const probs = OV.check.run(s).problems || OV.check.run(s);
  assert.ok(JSON.stringify(probs).includes('joint.who') || JSON.stringify(probs).includes('which life is the client'), 'the amber check asks which life is the client');
  OV.store.setJointSelf(s, 'blocks.policies.items.0', 'other'); assert.ok(!same.joint.undecided && same.joint.self === 'MRS L MARLOW');
  assert.match(app('js/ov-docs.js'), /EXACTLY as printed, with title and initials/, 'the reading asks for each life as printed');
});

test('item 6: an extra benefit (a Retrenchment Protector) is read as its own item per life, never added to the income protector or any total, listed in the Other benefits line; the classic overview fills one the schedule missed (amber) and a different figure gives an amber check (fails on a5947ea)', () => {
  const s = jointState('Lise', 'Female'), item = readJoint(s, Object.assign({}, JOINT, { extras: [
    { name: 'Retrenchment Protector', monthly: 3500, period: '6 months', wording: 'pays if retrenched', lifeAssured: 'MRS L MARLOW' },
    { name: 'Retrenchment Protector', monthly: 4000, period: '6 months', lifeAssured: 'MR R MARLOW' }] }));
  assert.deepStrictEqual(item.extras.map(e => [e.name, e.monthly, e.assured || 'self']), [['Retrenchment Protector', 3500, 'self'], ['Retrenchment Protector', 4000, 'other']]);
  assert.strictEqual(OV.calc.totals(item).ip.monthly, 20000, 'the income protector keeps its own figure: the Retrenchment Protector is never added');
  const T = OV.calc.stdTable(item, s);
  /* Studio 3.10.7 (Fix Skills chat, Paul 09/12): each life's monthly extra benefit sits UNDER that life's income protector (small type, never in a total); the Other benefits line keeps only one with no income protector to sit under */
  /* Studio 3.10.8 (Paul's approved mock-up): on a POLICY the Retrenchment Protector has its own column (each life's on its own row), never under or in the income protector */
  const xb = T.rows.filter(r => typeof r.retr === 'number').map(r => [!!r.other, r.retr]);
  assert.deepStrictEqual(xb.slice().sort(), [[false, 3500], [true, 4000]], JSON.stringify(xb));
  assert.ok(!T.rows.some(r => r.cells && r.cells.ip && r.cells.ip.xben), 'not under the income protector any more');
  assert.ok(xb.length === 2, 'both lives: ' + JSON.stringify(xb));
  assert.strictEqual(T.extras, '', 'not listed twice');
  assert.match(app('js/ov-ui.js'), /esc\(T\.extras\)/); assert.match(app('js/ov-pdf.js'), /content: t\(T\.extras\)/); assert.match(app('js/ov-present.js'), /esc\(T\.extras\)/);
  assert.match(app('js/ov-docs.js'), /"extras": \[\{ "name"/, 'the reading asks for every extra benefit');
  /* the classic overview */
  const s2 = OV.store.blank(), it2 = { id: 'p2', lines: [] }; s2.blocks.policies.items.push(it2); s2.factFind = { facts: { header: {} } };
  OV.docs.applyPolicy(s2, it2, { insurer: 'Liberty', policyNo: '660000202', premium: 1800, lines: [{ type: 'other', label: 'Income protector', ip: { monthly: 10000 } }] }, 'scan.pdf');
  const txt = ['CURRENT PERSONAL COVERS', 'LIBERTY 660000202', 'Income Protector                R10,003.00', 'Retrenchment Protector          R3,500.00'].join('\n');
  const cb = OV.docs.classicBlocks(txt).blocks[0]; assert.ok(cb && cb.ipFirst === 10003 && cb.extras.length === 1 && cb.extras[0].monthly === 3500, JSON.stringify(cb));
  OV.docs.applyOldFigures(s2, { blocks: [cb] }, 'Client Overview 2026.pdf', '01/12/2026');
  assert.ok(it2.extras && it2.extras[0].name === 'Retrenchment Protector' && it2.extras[0].monthly === 3500 && it2.extras[0].st === 'verify' && it2.extras[0].src.kind === 'oldfig', 'filled from the overview, amber');
  assert.strictEqual(it2.lines[0].ip.monthly, 10000, 'the schedule still wins');
  assert.ok(JSON.stringify(OV.check.run(s2)).includes('Income protector: the schedule gives R10,000.00, the classic overview (Client Overview 2026.pdf) gives R10,003.00'), 'the R3.00 check');
});

test('item 6: the product guide (written by the skill after an online look-up): the Studio shows its name and date with View guide; an amber check for a schedule benefit not in it; a grey note when it is absent (fails on a5947ea)', () => {
  const s = OV.store.blank(), it = { id: 'p3', lines: [] }; s.blocks.policies.items.push(it); s.factFind = { facts: { header: {} } };
  OV.docs.applyPolicy(s, it, { insurer: 'Liberty', policyNo: '660000303', premium: 1200, lines: [{ type: 'other', label: 'Income protector', ip: { monthly: 9000 } }], extras: [{ name: 'Retrenchment Protector', monthly: 2000 }] }, 'x.pdf');
  assert.deepStrictEqual(OV.calc.guideLine(it), { has: false, text: 'Product guide not checked', url: '' });
  assert.deepStrictEqual(OV.calc.guideMissing(it), [], 'no guide: no check, only the grey note');
  it.productGuide = { insurer: 'Liberty', product: 'Lifestyle Protector', url: 'https://example.com/guide.pdf', version: 'v3 2026', checked: '08/12/2026', benefits: [{ name: 'Income Protector', what: '', pays: '', period: '' }] };
  assert.strictEqual(OV.calc.guideLine(it).text, 'Product guide: Liberty Lifestyle Protector · v3 2026 · checked 08/12/2026'); assert.strictEqual(OV.calc.guideLine(it).url, 'https://example.com/guide.pdf');
  assert.deepStrictEqual(OV.calc.guideMissing(it), ['Retrenchment Protector']);
  assert.ok(JSON.stringify(OV.check.run(s)).includes('Retrenchment Protector is on the schedule but not in the Liberty Lifestyle Protector'), 'the amber check');
  it.productGuide.benefits.push({ name: 'Retrenchment Protector' }); assert.deepStrictEqual(OV.calc.guideMissing(it), []);
  assert.match(app('js/ov-ui.js'), /data-pguide=/);
});

test('item 7: a joint policy\'s table has no totals rows; Total income protected only on a BrightRock table (an other insurer\'s policy and a comparative quote have none); the policies summary still counts only this person\'s own lines (fails on a5947ea)', () => {
  const s = jointState('Lise', 'Female'), j = readJoint(s, JOINT), T = OV.calc.stdTable(j, s);
  assert.deepStrictEqual(T.show, { covers: true, income: false }, 'Studio 3.10.8 (Paul\'s approved mock-up): a joint policy has its Policy total (the client\'s own life); no Total income protected');
  assert.match(T.totals[0].label, /^Policy total \(/, 'Policy total (<client>)');
  assert.strictEqual(OV.calc.policySummary(j).life, 1500000, 'her own lines only');
  const lib = { insurer: 'Liberty', lines: [OV.store.newLine('other', { label: 'Life cover' })] }; lib.lines[0].life.lump = 1000000;
  assert.deepStrictEqual(OV.calc.stdTable(lib, s).show, { covers: true, income: false }, 'another insurer: Total covers only');
  const q = OV.store.addQuote(s, 'comparative'); q.insurer = 'Other Co'; assert.strictEqual(OV.calc.stdTable(q, s).show.income, false);
  const br = OV.store.addQuote(s, 'fna'); br.insurer = 'BrightRock'; assert.deepStrictEqual(OV.calc.stdTable(br, s).show, { covers: true, income: true }, 'BrightRock unchanged');
  assert.match(app('js/ov-ui.js'), /T\.show\.income \? '<tr class="tot inc">/); assert.match(app('js/ov-pdf.js'), /T\.show\.income && tot\(/); assert.match(app('js/ov-present.js'), /T\.show\.income \? '<tr class="tot" data-keys="total-ip">/);
});

/* ---------- the Fix Skills chat's real-file test of 8936dd3: faults A and B (invented figures) ---------- */
const TWO_POL = ['CLIENT OVERVIEW', '01/12/2026', 'CURRENT PERSONAL COVERS',
  'LIBERTY LIFESTYLE', 'PROTECTOR 66000050501      R 1 000 000.00      R 200 000.00      R 0.00', 'DOC 01/03/2019', 'Joint Life Cover - Mrs Marlow',
  '                                   R 10 537.47', 'Payable within the first 24 months', 'R 5 000.00', 'Age 65', 'Retrenchment', 'Protector',
  'LIBERTY LIFESTYLE', 'PROTECTOR 66000050502      R 800 000.00      R 150 000.00      R 0.00', 'DOC 01/03/2019', 'Joint Life Cover - Mr Marlow',
  '                                   R 12 000.00', 'Payable within the first 24 months', 'R 6 000.00', 'Age 65', 'Retrenchment', 'Protector',
  'FINANCIAL NEEDS ANALYSIS', 'BRIGHTROCK FNA 130000555 03/11/2026', 'DEATH RELATED NEEDS   R 900 000.00'].join('\n');
test('fault A: the classic overview\'s CURRENT PERSONAL COVERS blocks are found when the insurer is on one line and the policy number on the next with the first row of figures; the income protector row above "Payable within" and the Retrenchment Protector figure printed above its label are read; the figure check fires (fails on 8936dd3)', () => {
  const bl = OV.docs.classicBlocks(TWO_POL).blocks;
  assert.deepStrictEqual(bl.map(b => [b.kind, b.number, b.ipFirst, b.extras.map(x => x.name + ' ' + x.monthly).join()]), [
    ['policy', '66000050501', 10537.47, 'Retrenchment Protector 5000'], ['policy', '66000050502', 12000, 'Retrenchment Protector 6000'], ['fna', '130000555', null, '']]);
  const s = OV.store.blank(); s.factFind = { facts: { header: {} } }; const it = { id: 'pA', lines: [] }; s.blocks.policies.items.push(it);
  OV.docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '66000050501', premium: 2400, lines: [{ type: 'other', label: 'Income protector', ip: { monthly: 10534.47 } }] }, 'Liberty schedule.pdf');
  OV.docs.applyOldFigures(s, OV.docs.classicBlocks(TWO_POL), 'Client Overview 2026.pdf', '01/12/2026');
  assert.ok(it.extras && it.extras[0].monthly === 5000 && it.extras[0].st === 'verify', 'the Retrenchment Protector comes from the overview, amber');
  assert.strictEqual(it.lines[0].ip.monthly, 10534.47, 'the schedule wins');
  assert.ok(JSON.stringify(OV.check.run(s)).includes('Income protector: the schedule gives R10,534.47, the classic overview (Client Overview 2026.pdf) gives R10,537.47'), 'the figure check fires');
});
test('fault B: a life written as title + surname only ("Joint Life Cover - Mrs <surname>"), a compound surname, and a surname spelled one letter differently are told apart by the title (fails on 8936dd3)', () => {
  const run = (fname, sname, gender, lives, names) => { const s = OV.store.blank(); s.header.fname = fname; s.header.sname = sname; s.factFind = { facts: { header: { gender } } }; const it = {}; const jn = OV.docs.jointFrom(s, it, { joint: { lives } }); return names.map(n => OV.docs.isOtherLife(n, jn) ? 'other' : 'self'); };
  assert.deepStrictEqual(run('Lise', 'Marlow', 'Female', ['MR R MARLOW', 'Mrs L Marlow'], ['Joint Life Cover - Mrs Marlow', 'Joint Life Cover - Mr Marlow']), ['self', 'other']);
  assert.deepStrictEqual(run('Ruben', 'Marlow', 'Male', ['MR R MARLOW', 'Mrs L Marlow'], ['Joint Life Cover - Mrs Marlow', 'Joint Life Cover - Mr Marlow']), ['other', 'self']);
  assert.deepStrictEqual(run('Femke', 'Jansen van Vuuren', 'Female', ['Mr P Jansen van Vuuren', 'Mrs F Jansen van Vuuren'], ['Mrs Jansen van Vuuren', 'Mr Jansen van Vuuren']), ['self', 'other']);
  assert.deepStrictEqual(run('Lise', 'Marlow', 'Female', ['MR R MARLOWE', 'MRS L MARLOWE'], ['Mrs Marlowe', 'Mr Marlowe']), ['self', 'other'], 'the schedule spells the surname one letter differently');
});

/* ---------- the Fix Skills chat's retest of 93de777: the EXACT line order OV.view.pdfLines gives for the real classic overview (figures, numbers and names invented) ---------- */
const REAL_LINES = ['LIBERTY LIFESTYLE', 'R 1 000 000.00 | R 200 000.00 | R 0.00', 'PROTECTOR 11111111111', 'DOC 01/11/2013 | N/A | 5% | 3.5% | R300.00', 'Smoker rates', 'Living Lifestyle Plus (WOL)', 'Renewable Life Cover',
  ' | Top-Up and Extended Option', 'R 900 000.00 | R 0.00 | R 900 000.00 | R8 000.00', 'Payable within', 'Joint Life Cover -', 'the first 24', 'Mrs Surname van | Absolute Protector Plus | 1 month', 'months', 'Vuuren | WOL | (OOD)', 'R7 000.00',
  'LIBERTY LIFESTYLE | Age 65', 'Retrenchment', 'PROTECTOR 22222222222', 'Protector', 'DOC 01/03/2018 | Age rated | 3.5% | R1 500.00', 'Smoker rates', 'R 900 000.00 | R 0.00 | R 900 000.00 | R40 000.00', '',
  'Payable within', 'Joint Life Cover - Mr | the first 24', 'Absolute Protector Plus | 1 month', 'Surname van Vuuren | months', 'WOL | (OOD)', 'R25 000.00', 'Age 65', 'Retrenchment', 'Protector',
  'TOTAL COVERS FOR MRS Surname van Vuuren | R 2 000 000.00 | R 200 000.00 | R 900 000.00 | R8 000.00 | R1 800.00'];
test('fault A again, corrected: the overview is printed from Excel, the policy heading CENTRED over its rows: policy 1 (one row inside its heading) has life and severe illness only; BOTH joint rows (Mrs and Mr, each with its income protector and Retrenchment Protector) belong to policy 2, whose heading sits between them; each row keeps its life (fails on 9aac92f)', () => {
  const bl = OV.docs.classicBlocks(REAL_LINES.join('\n')).blocks.filter(b => b.kind === 'policy');
  assert.strictEqual(bl.length, 2);
  const [p1, p2] = bl;
  assert.strictEqual(p1.number, '11111111111'); assert.strictEqual(p1.ipFirst, null, 'policy 1 has no income protector'); assert.deepStrictEqual(p1.extras, [], 'and no extra benefit');
  assert.deepStrictEqual(p1.rows.map(r => r.figures.slice(0, 2)), [[1000000, 200000]], 'its one row: life R1 000 000.00, severe illness R200 000.00');
  assert.strictEqual(p2.number, '22222222222');
  assert.deepStrictEqual(p2.rows.map(r => [r.life, r.ip, r.extras.map(x => x.name + ' ' + x.monthly).join()]), [
    ['Mrs Surname van Vuuren', 8000, 'Retrenchment Protector 7000'], ['Mr Surname van Vuuren', 40000, 'Retrenchment Protector 25000']]);
  assert.deepStrictEqual(p2.extras.map(x => [x.monthly, x.life]), [[7000, 'Mrs Surname van Vuuren'], [25000, 'Mr Surname van Vuuren']]);
  /* on her joint policy: her own income protector is compared, her own Retrenchment Protector is hers, his is the other life's */
  const st = OV.store.blank(); st.header.fname = 'Femke'; st.header.sname = 'Surname van Vuuren'; st.factFind = { facts: { header: { gender: 'Female' } } };
  const it = { id: 'pR', lines: [] }; st.blocks.policies.items.push(it);
  OV.docs.applyPolicy(st, it, { insurer: 'Liberty', policyNo: '22222222222', premium: 1500, joint: { lives: ['Mrs F Surname van Vuuren', 'Mr P Surname van Vuuren'] }, lines: [
    { type: 'other', label: 'Income protector', lifeAssured: 'Mrs F Surname van Vuuren', ip: { monthly: 7995 } }, { type: 'other', label: 'Income protector', lifeAssured: 'Mr P Surname van Vuuren', ip: { monthly: 40000 } }] }, 'Liberty joint.pdf');
  OV.docs.applyOldFigures(st, OV.docs.classicBlocks(REAL_LINES.join('\n')), 'Client Overview 2026.pdf', '01/12/2026');
  assert.deepStrictEqual((it.extras || []).map(e => [e.monthly, e.assured || 'self']), [[7000, 'self'], [25000, 'other']], 'each Retrenchment Protector on its own life');
  assert.ok(JSON.stringify(OV.check.run(st)).includes('Income protector: the schedule gives R7,995.00, the classic overview (Client Overview 2026.pdf) gives R8,000.00'), 'her own income protector is compared with her row');
});
