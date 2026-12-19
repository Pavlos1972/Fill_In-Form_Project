'use strict';
/* Client Overview Studio 3.10.32 (a FREEZE FIX: the Fix Skills chat's audit of 11 real clients saved on 3.10.30, GO 13/12 with Paul's corrections of 14:48; WRONG data only):
   (1) an Astute single payment / lump sum is money paid in, never a value; (2) a premium is never an income portion; (3) a policy number one digit short still ties its servicing quotes, and any two of Astute, the classic overview and
   the policy folder's name correct it on every Load; (4) a signed copy in Quotes (Accepted) makes that quote accepted; (5) Review-named servicing folders are read, an inception quote is History; (6) a Liberty severe illness /
   lump sum disability benefit never under life cover; (7) insurer-only Fact Find rows matched to that insurer's schedules in order (joint life NOT changed, rule 40); (8) a debt instalment never R0, death income from 'or R x monthly';
   (9) keyman / Business Life Plan from Astute to Business; (10) Save keeps ONE overview JSON of the review; (11) FNA children by the order the quote names them; (12) an RGAR sub-folder found, Capital Legacy premium / start from the
   classic overview; (13) an investment's contract number from its folder name; (14) never an empty quote; (15) a preservation fund is a retirement fund; (16) 'No medical aid' shows no past provider as current; (17) every reduced
   quote of this review shown (rule 43).
   INVENTED clients, providers, numbers and figures only. Every test fails on the released 3.10.31 (OV_APP=<dir>/app), except those marked "guard". */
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
const clone = x => JSON.parse(JSON.stringify(x));
function lena(ff) { return LV.build(OV, clone(ff || LV.FF)); }
const pol = s => calc.active(s.blocks.policies.items).filter(p => /bright/i.test(String(p.insurer || '')))[0];
const reopen = s => store.fromJSON(store.toJSON(s));
const line = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);

/* ---------- (1) an Astute single payment is money paid in ---------- */
const AST1 = { reportDate: '01/11/2026', investments: [{ provider: 'Calloway', product: 'Strata Retirement Annuity', policyNo: 'CW-881', gross: 50000, singlePremium: 50000, valueKind: 'Single payment', page: 2 }] };
test('(1) an Astute "Single Payment / Lump Sum" amount is the money paid in, never the fund value: the value is left blank with ONE amber check naming the payment', () => {
  const s = lena(); docs.setAstuteDate(s, AST1, null); docs.applyAstute(s, clone(AST1), 'Astute report - 01.11.26.pdf');
  const ra = calc.investments(s).filter(i => i.provider === 'Calloway')[0];
  assert.ok(ra, 'the RA is shown (rule 49)'); assert.ok(!(calc.isNum(ra.gross) && ra.gross > 0), 'R50,000 paid in is never its value: ' + ra.gross);
  const p = ids(s, 'astute.novalue'); assert.strictEqual(p.length, 1); assert.strictEqual(p[0].severity, 'amber');
  assert.match(p[0].message, /Astute 01\/11\/2026: R\s?50[ ,]000\.00 is the single payment \(money paid in\), not a value/);
  assert.match(app('js/ov-docs.js'), /"singlePremium"/, 'the Astute reading is asked for the single payment apart from the value');
});
test('guard (1): an Astute fund value stays the value', () => {
  const s = lena(), A = clone(AST1); A.investments[0].gross = 64000; A.investments[0].valueKind = 'Fund value'; docs.setAstuteDate(s, A, null); docs.applyAstute(s, A, 'Astute report - 01.11.26.pdf');
  const ra = calc.investments(s).filter(i => i.provider === 'Calloway')[0]; assert.strictEqual(ra.gross, 64000); assert.strictEqual(ids(s, 'astute.novalue').length, 0);
});

/* ---------- (2) a premium is never an income portion ---------- */
test('(2) a line\'s monthly figure that is its own premium or another insurer\'s policy premium is left blank (reading and saved file, ONE amber check); a BrightRock debt instalment equal to the premium stays', () => {
  const s = lena(), it = { id: 'om1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Kestrel Life', product: 'Kestrel Life Plan', policyNo: '5512340', premium: 845.5, lines: [{ type: 'other', label: 'Life cover', life: { lump: 1000000, monthly: 845.5 } }, { type: 'death', label: 'Funeral', life: { lump: 30000, monthly: 61 }, premium: 61 }] }, 'Kestrel PS - 5512340.pdf');
  assert.ok(it.lines.every(l => !(l.life && l.life.monthly > 0)), 'no premium kept as an income portion: ' + it.lines.map(l => l.life && l.life.monthly).join());
  const s2 = lena(), it2 = { id: 'om2', insurer: 'Kestrel Life', policyNo: '5512341', premium: 512.25, lines: [line('other', { label: 'Life cover', life: { lump: 800000, monthly: 512.25 } })] }; s2.blocks.policies.items.push(it2);
  const o = reopen(s2), back = calc.active(o.blocks.policies.items).filter(x => x.policyNo === '5512341')[0];
  assert.strictEqual(back.lines[0].life.monthly, null); const p = ids(o, 'guard.lineprem'); assert.strictEqual(p.length, 1); assert.match(p[0].message, /R\s?512\.25 a month is the premium, not an income portion/);
  const s3 = lena(), d = pol(s3).lines.filter(l => l.type === 'debt')[0]; pol(s3).premium = d.life.monthly; assert.strictEqual(pol(reopen(s3)).lines.filter(l => l.type === 'debt')[0].life.monthly, 12400, 'a BrightRock debt instalment stays');
});

/* ---------- (3) policy numbers ---------- */
test('(3) a servicing quote on a policy number read one digit short is still tied to its policy (the one policy of that insurer one digit away)', () => {
  const s = lena(), q = calc.rawAll(s).filter(x => x.number === LV.CP.shortfall)[0]; q.onPolicy = { insurer: 'BrightRock', number: '70070001' };
  assert.strictEqual(calc.servicingPolicy(s, q), pol(s));
});
test('(3) on every Load any TWO of Astute, the newest classic overview and the policy folder\'s name that agree correct a number that lost a digit; the check names them; the Load runs it', () => {
  const s = lena(); pol(s).policyNo = '70070001';
  s.header.classicNums = { date: '04/12/2026', file: 'WR Overview - 04.12.26.pdf', list: [{ who: 'BrightRock', no: '700700001' }] };
  docs.recordFolderNums(s, [{ insurer: 'BrightRock', insurerName: 'BrightRock', number: '700700001', product: 'Personal Covers', status: '' }]);
  const fixed = docs.numberFix(s); assert.strictEqual(fixed.length, 1); assert.strictEqual(pol(s).policyNo, '700700001');
  assert.match(pol(s).numFixed.agree, /classic overview 04\/12\/2026/); assert.match(pol(s).numFixed.agree, /policy folder/);
  assert.match(app('js/ov-ui.js'), /D\.recordFolderNums\(state, [^)]*\); [^\n]*D\.numberFix\(state\)/);
});

/* ---------- (4) a signed copy ---------- */
test('(4) a signed copy in Quotes (Accepted)\\<year> makes THAT quote accepted (signed); a quote Paul decided himself is never changed', () => {
  const s = lena(), q = calc.rawAll(s).filter(x => x.number === LV.CP.shortfall)[0], r = calc.rawAll(s).filter(x => x.number === LV.CP.increase)[0];
  r.status = 'notaccepted'; r.statusBy = 'person';
  docs.signedCopies(s, [{ name: 'BR Serv Shortfall - ' + LV.CP.shortfall + ' - (L Voss).pdf', rel: ['Quotes (Accepted)', '2026'] }, { name: 'BR Serv Increase - ' + LV.CP.increase + ' - (L Voss) - signed.pdf', rel: ['Quotes (Accepted)', '2026'] }]);
  assert.strictEqual(q.status, 'accepted'); assert.strictEqual(q.statusBy, 'signed'); assert.strictEqual(calc.quoteRole(s, q).role, 'pending');
  assert.strictEqual(r.status, 'notaccepted', 'Paul\'s own decision stays');
});

/* ---------- (5) Review-named servicing folders ---------- */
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
test('(5) a Servicing folder\'s "<Surname, Name> - (Review \'25)\\Comparative Quotes" is read on Load, its year from the folder; an inception quote is History', async () => {
  const { Dh } = fakeFiles(), c = new Dh('Brook, Alan', null);
  const cq = await (await (await c.getDirectoryHandle('BR Servicing - 700800001', { create: true })).getDirectoryHandle('Brook, Alan - (Review \'25)', { create: true })).getDirectoryHandle('Comparative Quotes', { create: true });
  await cq.getFileHandle('BR Serv FNA - 130000501 - 14.10.25 - (A Brook).pdf', { create: true });
  const out = await FO.clientDocuments({ handle: c, parts: ['Brook, Alan'] });
  const f = out.filter(x => /130000501/.test(x.name))[0]; assert.ok(f, 'listed: ' + out.map(x => x.name).join());
  assert.strictEqual(FO.dateKey(f.name, f.rel).year, 2025);
  assert.match(app('js/ov-ui.js'), /\/inception\/i\.test/, 'an inception quote\'s folder makes it an earlier quote (History)');
});

/* ---------- (6) Liberty severe illness / lump sum disability ---------- */
test('(6) a Liberty benefit named Living Lifestyle (severe illness) or Absolute Protector (lump sum disability) read with its amount under life cover keeps it under its own pillar; life cover counts only the life benefit', () => {
  const s = lena(), it = { id: 'lb1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912300077', premium: 1650, lines: [{ type: 'other', label: 'Life Cover', life: { lump: 1000000 } }, { type: 'other', label: 'Living Lifestyle Cover', life: { lump: 400000 } }, { type: 'other', label: 'Absolute Protector', life: { lump: 600000 } }] }, 'Liberty PS - 912300077.pdf');
  const t = calc.totals(it); assert.strictEqual(t.life.lump, 1000000); assert.strictEqual(t.sev.lump, 400000); assert.strictEqual(t.lsd.lump, 600000);
});

/* ---------- (7) insurer-only Fact Find rows ---------- */
test('(7) two Fact Find rows of one insurer with no policy number are matched to that insurer\'s two schedules (by premium, else in order): no empty rows, no "Not in the Fact Find" copies', () => {
  const ff = clone(LV.FF); ff.l.risk = ff.l.risk.concat([{ d: { prov: 'Discovery', spend: 'R 950.00', broker: 'Paul K' } }, { d: { prov: 'Discovery', spend: 'R 1 150.00', broker: 'Paul K' } }]);          // the Fact Find's premiums are out of date
  const s = lena(ff), add = (no, prem) => { const it = { id: 'd' + no, ffKey: null, notInFF: true, lines: [] }; s.blocks.policies.items.push(it); docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: no, premium: prem, lines: [{ type: 'other', label: 'Life Plan', life: { lump: 500000 } }] }, 'Disco Life PS - ' + no + '.pdf'); return it; };
  const a = add('400111222', 900), b = add('400333444', 1200); check.settleAll(s);
  assert.ok(!s.blocks.policies.items.some(x => /discovery/i.test(String(x.insurer || '')) && !x.policyNo && !x.removed), 'no empty Discovery row left');
  assert.ok(a.ffKey && !a.notInFF && b.ffKey && !b.notInFF && a.ffKey !== b.ffKey, 'each schedule took one row');
});

/* ---------- (8) debt instalment never R0; death income from "or R x monthly" ---------- */
test('(8) a BrightRock policy debt line with only the lump sum printed shows "not available", never R0, until this review\'s FNA gives the same debt\'s instalment (its source kept)', () => {
  const s = lena(), d = pol(s).lines.filter(l => l.type === 'debt')[0]; d.life.monthly = 0; d.lsd.monthly = 0; delete d.oldsrc; d.st = 'verify';
  assert.ok(calc.noInfo(pol(s), d, 'life', 'monthly'), 'R0 beside a lump sum reads not available');
  const f = docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '130000555', date: '20/11/2026', premium: 2500, lines: [line('debt', { debt: 'House - Ridgeway', term: '240 months', life: { lump: 1250000, monthly: 12400 }, lsd: { lump: 1250000, monthly: 12400 }, abi: 0 })] }, 'BR FNA - 130000555.pdf').quote;
  assert.ok(f); assert.strictEqual(docs.policyDebtsFromFna(s), 1); assert.strictEqual(d.life.monthly, 12400); assert.strictEqual(d.oldsrc['life.monthly'].kind, 'fna');
});
test('(8) a quote\'s death-related income portion "Not found" is read from the value table\'s "or R x monthly"', () => {
  const s = lena(), q = calc.rawAll(s).filter(x => x.number === LV.CP.shortfall)[0], dl = q.lines.filter(l => l.type === 'death')[0]; dl.life.monthly = null;
  const n = docs.deathMonthly(q, 'Your needs\nDeath-related needs\nR2 500 000.00\nor R18 750.00 monthly\nAdditional expense needs R500 000.00');
  assert.strictEqual(n, 1); assert.strictEqual(dl.life.monthly, 18750); assert.match(dl.via['life.monthly'], /or R18 750\.00 monthly/);
});

/* ---------- (9) keyman / Business Life Plan ---------- */
test('(9) a Business Life Plan added from the Astute report is a business policy (never forced personal); several policies of one insurer: the Fact Find\'s business policy by its premium', () => {
  const s = lena(), A = { reportDate: '01/11/2026', policies: [{ insurer: 'Ostrander Life', product: 'Business Life Plan', policyNo: '7123499', premium: 610, life: 2000000, page: 3 }] };
  docs.setAstuteDate(s, A, null); docs.applyAstute(s, clone(A), 'Astute report - 01.11.26.pdf');
  const it = calc.active(s.blocks.policies.items).filter(i => i.policyNo === '7123499')[0]; assert.ok(it); assert.notStrictEqual(it.policyType, 'personal'); assert.strictEqual(calc.policyUse(s, it).use, 'business');
  const t = lena(), mk = (no, prem) => { const x = { id: 'k' + no, lines: [] }; t.blocks.policies.items.push(x); docs.applyPolicy(t, x, { insurer: 'Harrow Life', product: 'Life Plan', policyNo: no, premium: prem, lines: [{ type: 'other', label: 'Life cover', life: { lump: 900000 } }] }, 'Harrow PS - ' + no + '.pdf'); return x; };
  const k1 = mk('6600011', 430), k2 = mk('6600012', 780); t.factFind.facts.business = { policies: [{ insurer: 'Harrow Life', premium: 780, type: 'Key person' }] };
  assert.strictEqual(calc.policyUse(t, k2).use, 'business'); assert.notStrictEqual(calc.policyUse(t, k1).use, 'business');
});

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

/* ---------- (10) one overview JSON of the review ---------- */
test('(10) after a verified Save the client\'s folder keeps ONE overview JSON of this review: an older "- updated dd.mm.yy" of the same client and year is removed; another year or another client is kept; Save calls it', async () => {
  const t = await tree(), FU = loadFU(t), j = (sn, fn, d) => JSON.stringify({ app: 'wr-overview', header: { sname: sn, fname: fn, overviewDate: d } });
  const put = async (n, txt) => { const h = await t.bY.getFileHandle(n, { create: true }); h.data = txt; return h; };
  await put('WR Overview - (Ashdown, Mary-Beth) - updated 10.12.26.json', j('Ashdown', 'Mary-Beth', '10/12/2026'));
  await put('WR Overview - (Ashdown, Mary-Beth) - updated 20.11.25.json', j('Ashdown', 'Mary-Beth', '20/11/2025'));
  await put('WR Overview - (Brook, Alan) - updated 11.12.26.json', j('Brook', 'Alan', '11/12/2026'));
  const now = await put('WR Overview - (Ashdown, Mary-Beth) - updated 13.12.26.json', j('Ashdown', 'Mary-Beth', '13/12/2026'));
  const gone = await FU.oneOverview(now, MB, '2026');
  assert.deepStrictEqual([...gone], ['WR Overview - (Ashdown, Mary-Beth) - updated 10.12.26.json']);
  assert.deepStrictEqual([...t.bY.kids.keys()].sort(), ['WR Overview - (Ashdown, Mary-Beth) - updated 13.12.26.json', 'WR Overview - (Ashdown, Mary-Beth) - updated 20.11.25.json', 'WR Overview - (Brook, Alan) - updated 11.12.26.json']);
  assert.match(app('js/ov-ui.js'), /var ONE_OVERVIEW_ON = (?:false|true);/, 'shipped OFF in 3.10.32; back ON in 3.10.33 on Paul\'s yes (13/12 15:41)');
});

/* ---------- (11) FNA children ---------- */
test('(11) two FNA child lines with the same name and figures take the Fact Find children in the order the quote\'s own text names them (never the second child\'s name on the first line)', () => {
  const ff = clone(LV.FF); ff.l.kids = [{ d: { name: 'Ann', sname: 'Voss', dob: '15/03/2017' } }, { d: { name: 'Ben', sname: 'Voss', dob: '20/08/2020' } }];
  const s = lena(ff), kid = n => line('child', { name: n, sname: 'Voss', life: { lump: 300000, monthly: 2500 }, lsd: { lump: 300000, monthly: 2500 } });
  const q = docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '130000556', date: '20/11/2026', premium: 2500, lines: [kid('Ben'), kid('Ben')] }, 'BR FNA - 130000556.pdf').quote;
  docs.childNames(s, q, 'Child Ben Voss R300 000.00 or R2 500.00 monthly\nChild Ann Voss R300 000.00 or R2 500.00 monthly');
  assert.deepStrictEqual(q.lines.filter(l => l.type === 'child').map(l => l.name), ['Ben', 'Ann']);
});

/* ---------- (12) RGAR sub-folder; Capital Legacy from the classic overview ---------- */
test('(12) an RGAR in a client sub-folder like "OM - RGAR" is listed; the Capital Legacy plan takes the premium and start date the classic overview prints', async () => {
  const { Dh } = fakeFiles(), c = new Dh('Brook, Alan', null), r = await c.getDirectoryHandle('OM - RGAR', { create: true });
  await r.getFileHandle('RGAR - Alan Brook - 2026.pdf', { create: true });
  const out = await FO.clientDocuments({ handle: c, parts: ['Brook, Alan'] }); assert.ok(out.some(x => /RGAR - Alan Brook/.test(x.name)), out.map(x => x.name).join());
  const s = lena(), lg = s.blocks.other.items.filter(x => x.key === 'legacy')[0]; lg.company = 'Capital Legacy';
  docs.fillWill(s, { company: 'Capital Legacy', policyNo: 'CL7712345', premium: 245, startDate: '01/03/2022' }, 'WR Overview - 20.11.25 - (Voss, Lena).xlsx', 'oldfig');
  assert.strictEqual(lg.premium, 245); assert.strictEqual(lg.startDate, '01/03/2022'); assert.match(lg.via.premium, /classic overview/);
});

/* ---------- (13) contract number from the folder name ---------- */
test('(13) an investment with no number takes its contract number from its folder name, also a folder the list took for a policy folder', () => {
  const s = lena(); const it = store.addItem(s, 'investments', { provider: 'Calloway', product: 'Calloway Endowment', policyNo: '', gross: 80000 });
  docs.folderNumbers(s, [{ kind: 'policies', name: 'Calloway Endowment - 55123456', insurer: 'Calloway', insurerName: 'Calloway', number: '55123456', product: 'Endowment', status: '' }]);
  assert.strictEqual(it.policyNo, '55123456');
});

/* ---------- (14) never an empty quote ---------- */
test('(14) a quote or proposal with no insurer, number, premium, figures or file is never kept (on opening); a quote with anything in it stays', () => {
  const s = lena(); store.addQuote(s, 'svshortfall'); const keep = store.addQuote(s, 'svreduced'); keep.number = '130000999';
  const o = reopen(s); assert.strictEqual(o.blocks.svShortfall.quotes.filter(q => !q.number).length, 0, 'the empty quote is gone');
  assert.ok(o.blocks.svReduced.quotes.some(q => q.number === '130000999')); assert.strictEqual(ids(o, 'guard.emptyquote').length, 1);
  const hand = store.madeByHand(store.addQuote(o, 'svincrease')); store.dedupeQuotes(o); store.dropEmptyQuotes(o); assert.ok(o.blocks.svIncrease.quotes.indexOf(hand) >= 0, 'a quote Paul just added by hand stays while he fills it');
  assert.match(app('js/ov-ui.js'), /store\.dropEmptyQuotes\(state\)/, 'after every Load too');
});

/* ---------- (15) preservation fund ---------- */
test('(15) a fund named Preserver / Preservation is a preservation fund (Retirement funds), never a group pension', () => {
  const s = lena(); const g = store.addItem(s, 'group', { kind: 'pension', provider: 'Pellam Preserver Fund', fundName: 'Pellam Preserver Fund', policyNo: '4456', value: 120000 });
  const o = reopen(s), back = calc.active(o.blocks.group.items).filter(x => x.policyNo === '4456')[0]; assert.strictEqual(back.kind, 'preservation');
  assert.ok(calc.retirementFunds(o).some(f => f.item.policyNo === '4456'));
});

/* ---------- (16) No medical aid ---------- */
test('(16) the Fact Find says "None" for medical aid: a provider and premium carried from an earlier document are not shown as current (kept as past, ONE amber check)', () => {
  const ff = clone(LV.FF); ff.f.ma = { v: 'None' }; const s = lena(ff), m = s.blocks.other.items.filter(x => x.key === 'medical')[0];
  m.company = 'Medvale'; m.product = 'Classic Saver'; m.premium = 3200; m.src = { kind: 'previous', file: 'WR Overview - 20.11.25.json' };
  const o = reopen(s), b = o.blocks.other.items.filter(x => x.key === 'medical')[0];
  assert.ok(!b.company && !calc.isNum(b.premium), 'not current'); assert.strictEqual(b.past.company, 'Medvale'); assert.strictEqual(b.past.premium, 3200);
  assert.strictEqual(ids(o, 'guard.medical').length, 1);
});

/* ---------- (17) every reduced quote of this review (rule 43) ---------- */
test('(17) two reduced quotes of THIS review (two amounts, a day apart) are both shown, each with its own amount', () => {
  const s = lena(), r1 = calc.rawAll(s).filter(x => x.number === LV.CP.reduced)[0], r2 = store.addQuote(s, 'svreduced');
  Object.assign(r2, { insurer: 'BrightRock', number: '130000022', premium: 1850, date: '21/11/2026', onPolicy: clone(r1.onPolicy), lines: clone(r1.lines) }); r2.lines.filter(l => l.type === 'household')[0].lsd.lump = 700000;
  assert.deepStrictEqual(calc.clientQuotes(s, 'svReduced').map(x => x.number).sort(), [LV.CP.reduced, '130000022']);
  assert.strictEqual(calc.quoteRole(s, r1).role, 'proposal');
});
test('guard (17), changed by Studio 3.10.45 (Paul 15/12 07:22): a re-issued SET beside the earlier set: both sets show while both are in the folder (the earlier one goes only when its files leave the folder)', () => {
  const s = lena(), r1 = calc.rawAll(s).filter(x => x.number === LV.CP.reduced)[0];
  [['svshortfall', '130000031'], ['svreduced', '130000032']].forEach(x => { const q = store.addQuote(s, x[0]); Object.assign(q, { insurer: 'BrightRock', number: x[1], premium: 2000, date: '28/11/2026', onPolicy: clone(r1.onPolicy), lines: clone(r1.lines) }); });
  /* Studio 3.10.45 (Paul's rule 15/12 07:22: every recent quote in the folder is presented; the newest-only rule is gone) */ assert.ok(calc.clientQuotes(s, 'svReduced').map(x => x.number).indexOf('130000032') >= 0 && calc.clientQuotes(s, 'svReduced').length === 2); assert.ok(calc.clientQuotes(s, 'svShortfall').map(x => x.number).indexOf('130000031') >= 0 && calc.clientQuotes(s, 'svShortfall').length === 2);
});

/* ---------- (18) the group table's lump sum disability waiting period ---------- */
const grp = s => s.blocks.group.items.filter(g => g.kind === 'risk')[0];
test('(18) the group table\'s Lump sum disability row shows its own waiting period (lsd.waiting), never N/A, on the Studio, the PDF and the Presentation', () => {
  const s = lena(), g = grp(s);
  docs.applyGroup(s, g, { provider: 'Brennan Mills', statementDate: '01/10/2026', life: { amount: 900000, endAge: 65 }, lsd: { amount: 600000, endAge: 65 }, lsdWaiting: '6 months', ip: { amount: null } }, 'Membership certificate.pdf');
  assert.strictEqual(calc.groupWait(g, 'lsd'), '6 months'); assert.strictEqual(calc.groupWait(g, 'life'), 'N/A');
  assert.match(app('js/ov-pdf.js'), /wait: calc\.groupWait\(g, k\) \|\| 'N\/A'/); assert.match(app('js/ov-ui.js'), /k === 'ip' \|\| k === 'lsd' \? calc\.groupWait\(g, k\)/); assert.match(app('js/ov-present.js'), /r\[0\] === 'ip' \|\| r\[0\] === 'lsd' \? esc\(calc\.groupWait\(g, r\[0\]\)/);
});

/* ---------- (19) the Astute broker line ---------- */
test('(19) a policy added from the Astute takes the block\'s printed broker: not Paul / WR = Another broker (red X) with the name; never "Broker on record not known"', () => {
  const s = lena(), A = { reportDate: '01/11/2026', policies: [{ insurer: 'Ostrander Life', product: 'Ostrander Plan', policyNo: '7123456', premium: 410, life: 750000, broker: 'Delport Financial Services', page: 3 }] };
  docs.setAstuteDate(s, A, null); docs.applyAstute(s, clone(A), 'Astute report - 01.11.26.pdf');
  const it = calc.active(s.blocks.policies.items).filter(i => i.policyNo === '7123456')[0]; assert.ok(it && it.fromAstute);
  const b = calc.brokerOf(it); assert.strictEqual(b.st, 'not'); assert.match(b.text, /Delport Financial Services/);
  assert.match(app('js/ov-docs.js'), /"broker": "the Broker line of this block as printed, or null"/);
});

/* ---------- (20) rule 56: the employer as premium payer ---------- */
test('(20) rule 56: an RA whose Astute block names the EMPLOYER as Premium Payer: its monthly premium is the EMPLOYER contribution (employee N/A); one the client pays stays the employee\'s', () => {
  const s = lena(), A = { reportDate: '01/11/2026', investments: [{ provider: 'Calloway', product: 'Strata Retirement Annuity', policyNo: 'CW-882', gross: 95000, monthly: 1500, premiumPayer: 'Corvane Logistics (Pty) Ltd', page: 2 }, { provider: 'Pellam', product: 'Pellam Retirement Annuity', policyNo: 'PL-310', gross: 40000, monthly: 700, premiumPayer: 'Mrs L Voss', page: 3 }] };
  docs.setAstuteDate(s, A, null); docs.applyAstute(s, clone(A), 'Astute report - 01.11.26.pdf');
  const rf = calc.retirementFunds(s), er = rf.filter(f => f.policyNo === 'CW-882')[0], ee = rf.filter(f => f.policyNo === 'PL-310')[0];
  assert.ok(er && ee); assert.strictEqual(er.employer, 1500); assert.strictEqual(er.employee, 'N/A');
  assert.strictEqual(ee.employee, 700); assert.strictEqual(ee.employer, 'N/A');
  assert.match(app('js/ov-docs.js'), /"premiumPayer": "the Premium Payer as printed/);
});

/* ---------- (21) a Fact Find preset is no legacy plan ---------- */
test('(21) a Fact Find PRESET provider (leg_prov = Capital Legacy, has_legacy empty) creates no legacy plan, no amber line and no row; a real answer does', () => {
  const ff = clone(LV.FF); ff.f.leg_prov = { v: 'Capital Legacy', st: 'preset' }; ff.f.has_legacy = { v: '', st: 'empty' };
  const s = lena(ff); assert.strictEqual(s.factFind.facts.legacy.provider, ''); assert.strictEqual(calc.legacyMissing(s), '');
  assert.ok(!s.blocks.other.items.filter(x => x.key === 'legacy')[0].company);
  const ff2 = clone(LV.FF); ff2.f.leg_prov = { v: 'Capital Legacy', st: 'ok' }; ff2.f.has_legacy = { v: 'Yes', st: 'ok' }; const t = lena(ff2);
  assert.strictEqual(t.blocks.other.items.filter(x => x.key === 'legacy')[0].company, 'Capital Legacy'); assert.ok(calc.legacyMissing(t));
});

/* ---------- (22) a will held with another provider ---------- */
test('(22) a will held with "Other provider" shows the typed provider name, never the words "Other provider"', () => {
  const ff = clone(LV.FF); ff.f.will = { v: 'Yes' }; ff.f.will_where = { v: 'Other provider' }; ff.f.will_where_other = { v: 'Harbour Trust Wills' };
  const w = lena(ff).blocks.other.items.filter(x => x.key === 'will')[0];
  assert.strictEqual(w.company, 'Harbour Trust Wills'); assert.doesNotMatch(w.note, /Other provider/);
});

/* ---------- the funeral check once the children's scale is read ---------- */
test('the funeral check about the children goes once the children\'s scale by age is read and saved', () => {
  const s = lena(), g = grp(s); g.funeral = { amount: 30000, spouse: 30000, children: 14200006 };
  const o = reopen(s); assert.strictEqual(ids(o, 'guard.funeral').length, 1);
  const g2 = grp(o); docs.applyGroup(o, g2, { provider: 'Brennan Mills', statementDate: '01/10/2026', funeral: { amount: 30000, childScale: [{ band: '14+', amount: 20000 }, { band: '1-5', amount: 5000 }] } }, 'Membership certificate.pdf');
  store.dedupeQuotes(o); assert.strictEqual(ids(o, 'guard.funeral').length, 0);
  assert.strictEqual(ids(reopen(o), 'guard.funeral').length, 0);
});

test('3.10.32: the page version, the reader, the contract revision lll and the tags', () => {
  assert.ok(['3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.ok(['3.10.32', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER));
  assert.strictEqual(docs.READS.astuteValue, '3.10.32');
  const s = store.blank(), F = 'Astute report - 01.11.26.pdf'; s.documents = [{ id: 'd1', file: F, block: 'astute', how: 'read', reader: '3.10.31' }];
  assert.ok(docs.staleFiles(s)[F], 'an Astute report read before is read again ONCE');
  assert.match(doc('OVERVIEW-DATA-CONTRACT.md'), /Revision lll[^\n]*astuteNoValue[^\n]*past[^\n]*folderNums/);
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-store', 'ov-pdf', 'ov-present', 'folders-ui', 'folders'].forEach(f => assert.ok(new RegExp('/' + f + '\\.js\\?v=(?:20261213[cdefghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  ['index.html', 'short-risk.html', 'capture-sheet.html'].forEach(f => assert.match(app(f), /folders\.js\?v=(?:20261213[cdefghi]|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)[\s\S]*folders-ui\.js\?v=(?:20261213c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)|folders-ui\.js\?v=(?:20261213c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)[\s\S]*folders\.js\?v=(?:20261213[cdefghi]|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/, f));
});
