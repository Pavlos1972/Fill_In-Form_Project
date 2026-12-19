'use strict';
/* Client Overview Studio 3.10.26 (WR Skills Fixes 1, 12/12; a fault in 3.10.25 item 2 found on Paul's real Load; fix only this). A classic overview shaped exactly like the real one (a PDF printed from Excel, and the .xlsx): the number on
   its own line, then DOC, perhaps a note line, "Values as at", and the figures on a later line. Invented client (Lena Voss), providers, numbers and figures. Every test fails on the released 3.10.25 (OV_APP = a copy of its app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

const ITEMS = [['Kestrel Invest', '7712345'], ['Heron Invest', '715307-665448-TFSA'], ['Osprey Life', '5566778'], ['Plover Invest', '88990011']];
function client() {
  const s = LV.build(OV);
  const it = ITEMS.map((x, n) => store.addItem(s, 'investments', { id: 'inv' + n, provider: x[0], product: 'Plan', policyNo: x[1], returnRate: null, st: 'verify', by: 'page' }));
  return { s, it };
}
/* The PDF printed from Excel, as its text comes out: four items, one Awaiting, one with a note line, the tax-free number printed with slashes */
const PDF_TEXT = [
  'INVESTMENTS', 'Provider / Plan Value date Gross value Penalty Net value Return ACI Premium',
  'Kestrel Invest Endowment', '7712345', 'DOC 01/03/2019', 'Values as at',
  '30/11/2026 R412 000.00 R0.00 R412 000.00 8.40% 10.00% R1 500.00',
  'Heron Invest Tax Free', '715307/665448/TFSA', 'DOC 15/06/2021', 'S14 TRANSFER FROM OSPREY RETIREMENT ANNUITY', 'Values as at',
  '30/11/2026 R98 500.00 R0.00 R98 500.00 6.25% 0.00% R3 000.00',
  'Osprey Life Retirement Annuity', '5566778', 'DOC 01/02/2015', 'Values as at',
  '30/11/2026 R1 250 000.00 R12 000.00 R1 238 000.00 Awaiting from Osprey Life 5.00% R2 500.00',
  'Plover Invest Living Annuity', '88990011', 'DOC 01/07/2018', 'Values as at',
  '30/11/2026 R640 000.00 R0.00 R640 000.00 -1.20% 0.00% R0.00'
].join('\n');
/* The .xlsx as this page reads it (one row per line, cells joined by " | "; a percentage cell holds a fraction) */
const XLSX_TEXT = [
  'Provider / Plan | Value date | Gross value | Penalty | Net value | Return | ACI | Premium',
  'Kestrel Invest Endowment', '7712345', 'DOC 01/03/2019', 'Values as at', '46356 | 412000 | 0 | 412000 | 0.084 | 0.1 | 1500',
  'Heron Invest Tax Free', '715307/665448/TFSA', 'DOC 15/06/2021', 'S14 TRANSFER FROM OSPREY RETIREMENT ANNUITY', 'Values as at', '46356 | 98500 | 0 | 98500 | 0.0625 | 0 | 3000',
  'Osprey Life Retirement Annuity', '5566778', 'DOC 01/02/2015', 'Values as at', '46356 | 1250000 | 12000 | 1238000 | Awaiting from Osprey Life | 0.05 | 2500',
  'Plover Invest Living Annuity', '88990011', 'DOC 01/07/2018', 'Values as at', '46356 | 640000 | 0 | 640000 | -0.012 | 0 | 0'
].join('\n');
const got = rows => rows.map(r => [r.policyNo, r.returnRate, r.returnText]);
const WANT = [['7712345', 8.4, null], ['715307-665448-TFSA', 6.25, null], ['5566778', null, 'Awaiting from Osprey Life'], ['88990011', -1.2, null]];

test('the classic overview PDF: the rate of return is read from the figures line BELOW the number (the first % after the net value, never the ACI); Awaiting kept as words; a note line skipped; slashes match hyphens', () => {
  const { s } = client(); assert.deepStrictEqual(got(docs.classicReturns(PDF_TEXT, s)), WANT);
});

test('the classic overview .xlsx: the same, from the cells of the row block (a fraction cell is a percentage)', () => {
  const { s } = client(); assert.deepStrictEqual(got(docs.classicReturns(XLSX_TEXT, s)), WANT);
});

test('the rates reach the items, with "Classic overview <date>"; the Awaiting item keeps its words', () => {
  const { s, it } = client(); docs.oldReturns(s, docs.classicReturns(PDF_TEXT, s), '20/11/2025');
  assert.deepStrictEqual(it.map(i => [i.returnRate, i.returnBasis]), [[8.4, 'Classic overview 20/11/2025'], [6.25, 'Classic overview 20/11/2025'], [null, 'Awaiting from Osprey Life'], [-1.2, 'Classic overview 20/11/2025']]);
});

test('a block stops at the next item\'s number: an item with no figures line of its own never takes the next item\'s rate', () => {
  const { s } = client();
  const t = PDF_TEXT.replace('30/11/2026 R412 000.00 R0.00 R412 000.00 8.40% 10.00% R1 500.00\n', '');
  assert.deepStrictEqual(got(docs.classicReturns(t, s)).map(x => x[0]), ['715307-665448-TFSA', '5566778', '88990011']);
});

test('the policy folder carries the same number as Astute: it is shown as the policy number, never "Astute account"; a statement printing it does the same', () => {
  const s = LV.build(OV), it = store.addItem(s, 'investments', { id: 'a1', provider: 'Kestrel Invest', product: 'Endowment', policyNo: '', st: 'verify', by: 'page' });
  docs.applyInvestment(s, it, { policyNo: '7712345', gross: 412000, valueDate: '30/11/2026' }, 'Astute report - 01.12.26.pdf', { kind: 'astute' });
  assert.strictEqual(calc.numShown(it).astute, true, 'only Astute so far');
  docs.folderNumbers(s, [F.parsePolicyFolder('Kestrel Invest - 7712345 - (Linked to PK)')]);
  assert.deepStrictEqual(calc.numShown(it), { text: '7712345', astute: false });
  docs.applyInvestment(s, it, { policyNo: '7712345', gross: 413000, valueDate: '05/12/2026' }, 'Astute report - 05.12.26.pdf', { kind: 'astute' });
  assert.deepStrictEqual(calc.numShown(it), { text: '7712345', astute: false }, 'a later Astute read leaves it the policy number');
  const b = store.addItem(s, 'investments', { id: 'a2', provider: 'Heron Invest', product: 'Tax Free', policyNo: '', st: 'verify', by: 'page' });
  docs.applyInvestment(s, b, { policyNo: '4455667', gross: 98000, valueDate: '30/11/2026' }, 'Astute report - 01.12.26.pdf', { kind: 'astute' });
  docs.applyInvestment(s, b, { policyNo: '4455667', gross: 98500, valueDate: '30/11/2026' }, 'Heron statement - 30.11.26.pdf', {});
  assert.deepStrictEqual(calc.numShown(b), { text: '4455667', astute: false });
});

test('versions: the Studio is 3.10.26, the reader stays 3.10.24', () => {
  assert.ok(['3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion), OV.schema.pageVersion); assert.ok(['3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  ['ov-schema', 'ov-docs'].forEach(f => assert.match(app('overview.html'), new RegExp(f + '\\.js\\?v=2026121(?:2d|2e|2f|2g|3a|3b|3c|3d|3e|3f|3g|3h|3i|4a|4b|4c|4d|4e|4f|4g|4h|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])'), f));
});

/* ---- Studio 3.10.26 ONE BRIEF (WR Skills Fixes 1, Paul's GO 12/12 18:45), items 2, 3 and 4. Invented client Lena Voss, invented numbers. Each fails on 3.10.25. ---- */
const V = require(APP + '/js/ov-view.js');
const quoteOf = (s, cp) => calc.allQuotes(s).filter(q => q.number === cp)[0];
const deathOf = q => calc.activeLines(q).filter(l => l.type === 'death')[0];

/* (3) the BrightRock e-mail as a whole THREAD: the newest message names three CPs in three wordings (one with "( HH", a space after the bracket), the older messages below name older CPs and another figure */
const THREAD = 'Subject: RE: L Voss BR servicing quotes\nFrom: Consultant\nDate: Fri, 4 Dec 2026 10:12:00 +0200\n\nHi Paul, the amended quotes:\n\n' +
  'Servicing FNA - CP 130000009 - Premium R3 300.00pm\n' +
  'Servicing Shortfall - CP ' + LV.CP.shortfall + ' - Premium R3 150.00pm ( HH WOL Value = R4 410.00pm)\n' +
  'Servicing Reduced - CP ' + LV.CP.reduced + ' - Premium R2 120.50pm (Value of HH WOL = R3 880.50 pm)\n' +
  'Servicing Increase - CP ' + LV.CP.increase + ' Premium R2 600.00pm HH WOL value R5 125.25pm\n\nRegards\n\n' +
  '-----Original Message-----\nFrom: Paul\nSent: 20 November 2026\n\n' +
  'Old Shortfall - CP 130000011 - Premium R2 999.00pm (HH WOL Value = R9 999.00pm)\n' +
  'Old Reduced - CP 130000012 - Premium R2 888.00pm (HH WOL Value = R8 888.00pm)\n';

test('(3) every CP line of the thread is read, whatever the wording and spacing, each with ITS OWN figure; the FNA line with no HH WOL value gives none', () => {
  const ls = docs.brEmailLines(THREAD), by = {}; ls.forEach(e => { by[e.number] = e; });
  assert.strictEqual(by[LV.CP.shortfall].wol, 4410, '"( HH WOL Value" with a space after the bracket');
  assert.strictEqual(by[LV.CP.reduced].wol, 3880.5, '"Value of HH WOL ="');
  assert.strictEqual(by[LV.CP.increase].wol, 5125.25, '"HH WOL value R..."');
  assert.strictEqual(by[LV.CP.shortfall].premium, 3150); assert.strictEqual(by[LV.CP.reduced].premium, 2120.5);
  assert.ok(!by['130000009'] || by['130000009'].wol == null, 'the FNA line has no HH WOL value: nothing, never the next line\'s');
  assert.strictEqual(by['130000011'].wol, 9999, 'an older CP keeps its own line');
});

test('(3) into each quote only its own CP\'s figure, first, before the classic overview\'s; a figure Paul typed stays', () => {
  const s = LV.build(OV);
  docs.applyOldFigures(s, JSON.parse(JSON.stringify(LV.OVERVIEW_2026)), LV.FILES[11].name, '04/12/2026');
  assert.strictEqual(deathOf(quoteOf(s, LV.CP.shortfall)).life.monthly, 30000, 'the classic overview figure first (the test set-up)');
  docs.applyBrEmailLines(s, docs.brEmailLines(THREAD), 'RE L Voss BR servicing quotes - 04.12.26.msg', { date: '04/12/2026' });
  assert.strictEqual(deathOf(quoteOf(s, LV.CP.shortfall)).life.monthly, 4410, 'the e-mail beats the classic overview');
  assert.strictEqual(deathOf(quoteOf(s, LV.CP.reduced)).life.monthly, 3880.5);
  assert.strictEqual(deathOf(quoteOf(s, LV.CP.increase)).life.monthly, 5125.25);
  const sh = quoteOf(s, LV.CP.shortfall), blk = Object.keys(s.blocks).filter(k => (s.blocks[k].quotes || []).indexOf(sh) >= 0)[0];
  store.setPath(s, 'blocks.' + blk + '.quotes.' + s.blocks[blk].quotes.indexOf(sh) + '.lines.' + sh.lines.indexOf(deathOf(sh)) + '.life.monthly', '4000', 'money');
  docs.applyBrEmailLines(s, docs.brEmailLines(THREAD), 'RE L Voss BR servicing quotes - 04.12.26.msg', { date: '04/12/2026' });
  assert.strictEqual(deathOf(sh).life.monthly, 4000, 'typed by Paul: kept');
});

/* (4) Capital Legacy: a "CL Will - PN..." folder; a Welcome Letter in a private font (each character at U+F000 + its code) */
const pua = t => t.replace(/[\x20-\x7e]/g, c => String.fromCharCode(0xF000 + c.charCodeAt(0)));
const CL_LETTER = ['Capital Legacy', 'Welcome Letter', 'Dear Ms L Voss', 'Plan number: PN5512345', 'Product: Will and Legacy Protection Plan', 'Commencement date: 01/03/2019',
  'Monthly premium: R185.00', 'Plan value: R250 000.00', 'Benefits', 'Executor fee cover R150 000.00', 'Estate costs cover R100 000.00', 'Kind regards'].map(pua).join('\n');

test('(4) "CL Will - PN..." is a Capital Legacy will and legacy plan folder, like "Capital Legacy - PN..."', () => {
  const a = F.parsePolicyFolder('CL Will - PN5512345'), b = F.parsePolicyFolder('Capital Legacy - PN5512345');
  assert.ok(/capital legacy/i.test(a.insurer || a.insurerName || ''), JSON.stringify(a));
  assert.strictEqual(a.number, 'PN5512345'); assert.strictEqual(a.special, b.special);
});

test('(4) a private-font PDF text is decoded; the Welcome Letter is read as the plan schedule into the ONE Will & legacy row', () => {
  assert.ok(/Plan number: PN5512345/.test(docs.puaDecode(CL_LETTER)));
  const d = docs.clPlanFromText(CL_LETTER);
  assert.strictEqual(d.policyNo, 'PN5512345'); assert.strictEqual(d.premium, 185); assert.strictEqual(d.doc, '01/03/2019');
  assert.ok(/will/i.test(d.product)); assert.strictEqual(d.planValue, 250000);
  assert.ok(Array.isArray(d.plan) && d.plan.length >= 2, 'its benefits');
  const c = docs.classify('Capital Legacy Welcome Letter.pdf', 'Voss, Lena \\ CL Will - PN5512345');
  assert.ok(c && c.block === 'other' && c.clWelcome && String(c.number).replace(/\D/g, '') === '5512345', JSON.stringify(c));
});

test('(4) a change form is not a schedule: never classified, never picked as the newest schedule; the Welcome Letter is', () => {
  assert.strictEqual(docs.classify('CL Change of Beneficiary Form.pdf', 'Voss, Lena \\ CL Will - PN5512345'), null);
  const files = [{ name: 'Capital Legacy Welcome Letter.pdf', rel: ['CL Will - PN5512345'], lastModified: 1 }, { name: 'CL Change Form - 05.11.26.pdf', rel: ['CL Will - PN5512345'], lastModified: 2 }];
  const pick = F.newestOf(files);
  assert.ok(pick && pick.file && pick.file.name === 'Capital Legacy Welcome Letter.pdf', JSON.stringify(pick && pick.file && pick.file.name));
});

/* (2) a signed quote and its counter offer */
function signedPair() {
  const s = LV.build(OV), sv = quoteOf(s, LV.CP.shortfall); sv.status = 'accepted'; sv.signedDate = '20/11/2026'; sv.src = { kind: 'quote', file: 'BR Shortfall Quote - ' + LV.CP.shortfall + ' - (L Voss).pdf' };
  docs.applyCounterLetter(s, sv, { originalNumber: LV.CP.shortfall, revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, startDate: '01/01/2027', expires: '31/12/2026', cells: [], exclusions: [] }, 'BR COL - ' + LV.CP.shortfall + ' 130000006 - (L Voss).pdf');
  const c = calc.counterOffers(s, sv)[0]; c.number = c.number || '130000006'; c.src = { kind: 'quote', file: 'BR COL Quote - 130000006 - (L Voss).pdf' };
  return { s, sv, c };
}
const pathOf = (s, q) => { const b = Object.keys(s.blocks).filter(k => (s.blocks[k].quotes || []).indexOf(q) >= 0)[0]; return 'blocks.' + b + '.quotes.' + s.blocks[b].quotes.indexOf(q); };

test('(2) the client\'s SIGNED copy ("Quotes (Accepted)" or "- signed") is found on Load by its CP and View quote on the signed quote opens it; the counter offer\'s View quote opens its own quote', () => {
  const { s, sv, c } = signedPair();
  const got = docs.signedCopies(s, [{ name: 'BR Shortfall Quote - ' + LV.CP.shortfall + ' - (L Voss) - signed.pdf', rel: ['BR Personal Covers - ' + LV.POLICY, 'Quotes (Accepted)'] }, { name: 'BR Reduced Quote - ' + LV.CP.reduced + '.pdf', rel: ['Comparative Quotes', '2026'] }]);
  assert.deepStrictEqual(got.map(q => q.number), [LV.CP.shortfall], 'only the signed copy, only its own quote');
  assert.strictEqual(V.refFor(s, pathOf(s, sv)).name, 'BR Shortfall Quote - ' + LV.CP.shortfall + ' - (L Voss) - signed.pdf');
  assert.strictEqual(V.refFor(s, pathOf(s, c)).name, 'BR COL Quote - 130000006 - (L Voss).pdf');
  assert.ok(V.refFor(s, pathOf(s, c) + '.letter'), 'the counter offer has View letter');
  assert.strictEqual(calc.liveCounter(s, sv), c, 'the counter offer stays the live one for the totals');
});

test('(2) the counter offer says Signed once a signed copy of it exists, else waiting for the client\'s signature', () => {
  const { s, c } = signedPair();
  assert.ok(/Pending client decision/i.test(calc.counterBadge(s, c)));          // Studio 3.10.62 (answer A)
  docs.signedCopies(s, [{ name: 'BR COL Quote - 130000006 - (L Voss) - signed.pdf', rel: ['Quotes (Accepted)'] }]);
  assert.ok(/signed|accepted/i.test(calc.counterBadge(s, c)) && !/waiting/i.test(calc.counterBadge(s, c)), calc.counterBadge(s, c));          // Studio 3.10.32 (item 4): a signed copy in Quotes (Accepted) makes the quote accepted
});

test('(2) the Studio shows the two quotes in full, the signed one on top: no folded grey line, no View letter on the signed quote', () => {
  const ui = app('js/ov-ui.js'), fn = ui.slice(ui.indexOf('function cardOf('), ui.indexOf('function cardOf(') + 3000);
  assert.ok(/signedpair/.test(fn) && fn.indexOf('quoteCard(x.q,') < (fn.indexOf('quoteCard(live,') >= 0 ? fn.indexOf('quoteCard(live,') : fn.indexOf('full.map(')), 'the signed quote first, then the counter offer');
  assert.ok(/function signedMark\(/.test(ui) && /signedmark/.test(ui), 'Studio 3.10.62: the signed quote carries the Signed mark beside its stage');
  assert.ok(/D\.signedCopies\(state, res\.files(?:\.concat\(res\.accepted \|\| \[\]\))?\)/.test(ui), 'Load looks for the signed copies');
});

/* ---- WR Skills Fixes 1's early check of 0e1eb73 on Paul's real documents (shapes real, figures invented): (A) the .xlsx rate cell in E-notation; (B) "Awaiting from" split over two lines and the ACI on the figures line;
   (C) the Capital Legacy Welcome Letter's table. Each fails on 0e1eb73 and on 3.10.25. ---- */
const XLSX_E = [
  'Kestrel Invest Endowment', '7712345', 'DOC 01/03/2019', 'Values as at', '30/11/2026 | 12345.67 | 0 | 12345.67 | 7.1200000000000002E-2 | 0 | 900',
  'Heron Invest Tax Free', '715307/665448/TFSA', 'DOC 15/06/2021', 'Values as at', '30/11/2026 | 25000 | 0 | 25000 | 0.0915 | 0 | 2500',
  'Osprey Life Retirement Annuity', '5566778', 'DOC 01/02/2015', 'Values as at | Awaiting from', '30/11/2026 | Osprey Life', '30/11/2026 | 98000 | 0 | 98000 |  | 0.05 | 1200',
  'Plover Invest Living Annuity', '88990011', 'DOC 01/07/2018', 'Values as at', '46356 | 64000 | 0 | 64000 | -1.2E-2 | 0 | 0'
].join('\n');
const PDF_SPLIT = [
  'Osprey Life Retirement Annuity', '5566778', 'DOC 01/02/2015', 'Values as at | Awaiting from', '30/11/2026 | Osprey Life',
  '30/11/2026 | R98 000.00 | R0.00 | R98 000.00 | 5% | R1 200.00',
  'Kestrel Invest Endowment', '7712345', 'DOC 01/03/2019', 'Values as at', '30/11/2026 | R12 345.67 | R0.00 | R12 345.67 | 5% | R900.00',
  'Plover Invest Living Annuity', '88990011', 'DOC 01/07/2018', 'Values as at', '30/11/2026 R64 000.00 R0.00 R64 000.00 3.25% 5% R0.00'
].join('\n');

test('(A) the .xlsx: the rate is the cell right after the net value, a fraction in E-notation too, x100 rounded to 2 decimals; "Awaiting from" in the block wins', () => {
  const { s } = client();
  assert.deepStrictEqual(got(docs.classicReturns(XLSX_E, s)), [['7712345', 7.12, null], ['715307-665448-TFSA', 9.15, null], ['5566778', null, 'Awaiting from Osprey Life'], ['88990011', -1.2, null]]);
});

test('(B) the PDF: "Awaiting from" split over two lines wins (provider from the next line); the ACI after the net value is never the rate', () => {
  const { s } = client(), g = got(docs.classicReturns(PDF_SPLIT, s));
  assert.deepStrictEqual(g.filter(x => x[0] === '5566778'), [['5566778', null, 'Awaiting from Osprey Life']]);
  assert.ok(!g.some(x => x[0] === '7712345' && x[1] === 5), 'one % after the net value is the ACI (the rate cell is empty): no rate, never 5%');
  assert.deepStrictEqual(g.filter(x => x[0] === '88990011'), [['88990011', 3.25, null]], 'two %: the one directly after the net value');
});

const CL_TABLE = ['Capital Legacy', 'Welcome Letter', 'Dear Ms L Voss', 'Plan number: PN5512345', 'Product Name | Monthly Premium | Plan Value', 'Gold | R 123.45 | R1 234 567.89',
  'Commencement Date | 2019-03-01', 'Your total premium of R 123.45 will be debited on the first of each month.', 'Benefits',
  'Executor Fee Cover | R150 000.00 |', 'Estate Costs Cover | R100 000.00 |', 'Kind regards'].map(l => pua(l).replace(/|/g, '')).join('\n');

test('(C) the Capital Legacy Welcome Letter\'s table: product = the product name cell, premium, plan value, commencement (yyyy-mm-dd -> dd/mm/yyyy); U+F099 is the TM sign, stripped from benefit names', () => {
  assert.ok(/Cover™/.test(docs.puaDecode(CL_TABLE)), 'U+F099 decodes to the TM sign');
  const d = docs.clPlanFromText(CL_TABLE);
  assert.deepStrictEqual([d.product, d.premium, d.planValue, d.doc, d.policyNo], ['Gold', 123.45, 1234567.89, '01/03/2019', 'PN5512345']);
  assert.deepStrictEqual(d.plan.map(b => [b.name, b.amount]), [['Executor Fee Cover', 150000], ['Estate Costs Cover', 100000]]);
  const t2 = CL_TABLE.split('\n').filter(l => !/Product Name|Gold/.test(docs.puaDecode(l))).join('\n');
  assert.strictEqual(docs.clPlanFromText(t2).premium, 123.45, 'else "Your total premium of R ..."');
});

/* ---- WR Skills Fixes 1's re-run of 78c2c73 (shapes real, figures invented): (B2) the provider of a split "Awaiting from" is on the line that STARTS with the values-as-at date, after the DOC figures line; (C2) the Capital
   Legacy table has two rows, the first with n/a and "3x Available". Each fails on 78c2c73. ---- */
test('(B2) "Awaiting from": the provider from the line starting with the values-as-at date, never the DOC / figures line; none: "Awaiting from provider"', () => {
  const { s } = client();
  const T = ['Osprey Life Retirement Annuity', '5566778', 'Values as at | Awaiting from', 'DOC 01/03/2007 | R123 456.78 | R0.00 | R123 456.78 | 5% | R999.99', '21/10/2026 | Osprey Life', '✓'].join('\n');
  assert.deepStrictEqual(got(docs.classicReturns(T, s)), [['5566778', null, 'Awaiting from Osprey Life']]);
  const T2 = ['Osprey Life Retirement Annuity', '5566778', 'Values as at | Awaiting from', 'DOC 01/03/2007 | R123 456.78 | R0.00 | R123 456.78 | 5% | R999.99', '✓'].join('\n');
  assert.deepStrictEqual(got(docs.classicReturns(T2, s)), [['5566778', null, 'Awaiting from provider']]);
});

test('(C2) the Capital Legacy table with two rows: the row whose premium is a rand amount (never "n/a" / "3x Available")', () => {
  const T = ['Capital Legacy', 'Welcome Letter', 'Plan number: PN5512345', 'Product Name | Monthly Premium | Plan Value', 'Legacy Services | n/a | 3x Available', 'Gold | R 123.45 | R1 234 567.89',
    'Commencement Date | 2019-03-01', 'Kind regards'].map(l => l.replace(/[\x20-\x7e]/g, c => String.fromCharCode(0xF000 + c.charCodeAt(0)))).join('\n');
  const d = docs.clPlanFromText(T);
  assert.deepStrictEqual([d.product, d.premium, d.planValue, d.doc], ['Gold', 123.45, 1234567.89, '01/03/2019']);
});

/* ---- Studio 3.10.27 (WR Skills Fixes 1's post-install audit of 3.10.26): a benefit name only from a benefit TABLE row, never from a running sentence. Fails on 3.10.26. (The Load path itself: tests/browser/t-overview-studio31027.js) ---- */
test('3.10.27: a benefit is never taken from a running sentence, only from the benefit table rows', () => {
  const T = ['Capital Legacy', 'Plan number: PN5512345', 'Product Name | Monthly Premium | Plan Value', 'Gold | R 123.45 | R1 234 567.89', 'Benefits',
    'We accept your Application with restriction on the following Benefits: Immediate Liquidity of | R16 302.00',
    'Executor Fee Cover | R150 000.00', 'Estate Costs Cover | R100 000.00', 'Kind regards'].map(pua).join('\n');
  const d = docs.clPlanFromText(T);
  assert.deepStrictEqual(d.plan.map(b => b.name), ['Executor Fee Cover', 'Estate Costs Cover']);
});

test('3.10.27: the page version; the Load reads the Capital Legacy letter in lines (pdfLines), decoded', () => {
  assert.ok(['3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion) || /^3\.10\.(2[89]|[3-9]\d)$/.test(OV.schema.pageVersion), OV.schema.pageVersion);
  const ui = app('js/ov-ui.js'), i = ui.indexOf("block === 'other' && /\\.pdf$/i.test(file.name)"), seg = ui.slice(i, i + 700);
  assert.ok(i > 0 && /OV\.view\.pdfLines\(file, 6\)/.test(seg) && /D\.puaDecode\(t\)/.test(seg), 'pdfLines first, then decoded');
});

/* ---- Studio 3.10.27 (Paul's rule 12/12 20:23, relayed by WR Skills Fixes 1): the rate of return comes from whichever source is NEWEST. Invented figures. Fails on 3.10.26. ---- */
test('3.10.27: a rate from an older document (a provider\'s IRR letter) is replaced by a NEWER classic overview\'s; an older classic overview never replaces it; a typed rate always stays; matched on the folder or Astute number', () => {
  const s = LV.build(OV);
  const it = store.addItem(s, 'investments', { id: 'irr1', provider: 'Kestrel Invest', product: 'Endowment', policyNo: '', st: 'verify', by: 'page' });
  docs.applyInvestment(s, it, { policyNo: '7712345', returnRate: 9.37, returnBasis: 'IRR for 04/12/2020 to 03/12/2025 based on all transactions', statementDate: '04/12/2025', valueDate: '03/12/2025' }, 'Kestrel IRR letter - 04.12.25.pdf', {});
  assert.strictEqual(it.returnRate, 9.37);
  const rows = [{ policyNo: '7712345', returnRate: 8.42, returnText: null }];
  docs.oldReturns(s, rows, '20/11/2025');
  assert.strictEqual(it.returnRate, 9.37, 'an OLDER classic overview (20/11/2025) never replaces the newer IRR letter');
  docs.oldReturns(s, rows, '11/12/2026');
  assert.deepStrictEqual([it.returnRate, it.returnBasis], [8.42, 'Classic overview 11/12/2026'], 'the NEWER classic overview wins');
  /* an older saved file: the item still carries Astute's account number as policyNo, the folder number as astuteNo-free; the overview prints the Astute number */
  const b = store.addItem(s, 'investments', { id: 'irr2', provider: 'Heron Invest', product: 'Tax Free', policyNo: '4455667', astuteNo: '99001122', returnRate: 7.1, returnBasis: 'IRR based on all transactions', statementDate: '04/12/2025', st: 'verify', by: 'page' });
  docs.oldReturns(s, [{ policyNo: '99001122', returnRate: 6.5 }], '11/12/2026');
  assert.strictEqual(b.returnRate, 6.5, 'matched on astuteNo, the newer overview wins');
  /* typed by the adviser: stays */
  const blk = 'blocks.investments.items.' + s.blocks.investments.items.indexOf(b) + '.returnRate';
  store.setPath(s, blk, '7.25', 'pct');
  docs.oldReturns(s, [{ policyNo: '99001122', returnRate: 6.0 }], '12/12/2026');
  assert.strictEqual(b.returnRate, 7.25, 'a typed rate always stays');
});

/* ---- Studio 3.10.27 (WR Skills Fixes 1's pre-check of 96b97a9 on Paul's saved file): an item saved before 3.10.25 carries Astute's account number as policyNo and NO astuteNo. Invented figures. Each fails on 3.10.26. ---- */
function oldSaved() {
  const s = LV.build(OV);
  const it = store.addItem(s, 'investments', { id: 'ut1', provider: 'Kestrel Invest', product: 'Unit Trust', policyNo: '99001122', st: 'verify', by: 'page', returnRate: 9.37, returnBasis: 'IRR for 04/12/2020 to 03/12/2025 based on all transactions', statementDate: '04/12/2025', valueSource: { kind: 'astute', date: '30/11/2025', file: 'Astute report - 30.11.25.pdf', page: 3 } });
  return { s, it };
}
const CLASSIC = ['INVESTMENTS', 'Kestrel Invest Unit Trust', '7712345', 'DOC 01/03/2019', 'Values as at', '30/11/2026 R412 000.00 R0.00 R412 000.00 8.42% 0.00% R1 500.00'].join('\n');

test('3.10.27 (a): Load re-keys an item saved before 3.10.25 (Astute number as policyNo, no astuteNo) from its policy folder BEFORE the classic overview is read; then the newer classic rate wins', () => {
  const { s, it } = oldSaved();
  docs.folderNumbers(s, [F.parsePolicyFolder('Kestrel Invest - 7712345 - (Linked to PK)')]);
  assert.deepStrictEqual([it.policyNo, it.astuteNo], ['7712345', '99001122']);
  docs.oldReturns(s, docs.classicReturns(CLASSIC, s), '11/12/2026');
  assert.deepStrictEqual([it.returnRate, it.returnBasis], [8.42, 'Classic overview 11/12/2026']);
  const ui = app('js/ov-ui.js'), a = ui.indexOf('nfEarly = o.folders ? D.folderNumbers(state, o.folders)'), b = ui.indexOf('Studio 3.2: the old overviews and Fact Finds, newest first');
  assert.ok(a > 0 && b > a, 'in Load the folder numbers come before the classic overview step');
});

test('3.10.27 (b): fallback: no number matches, the provider name matches exactly ONE item and ONE classic row: that row\'s rate', () => {
  const { s, it } = oldSaved();
  const rows = docs.classicReturns(CLASSIC, s);
  assert.deepStrictEqual(rows.map(r => [r.policyNo, r.returnRate]), [['99001122', 8.42]]);
  docs.oldReturns(s, rows, '11/12/2026'); assert.strictEqual(it.returnRate, 8.42);
  /* two rows naming the provider: no guess */
  const two = CLASSIC + '\n' + ['Kestrel Invest Endowment', '5551234', 'Values as at', '30/11/2026 R10 000.00 R0.00 R10 000.00 4.00% 0.00% R100.00'].join('\n');
  const o2 = oldSaved(); assert.deepStrictEqual(docs.classicReturns(two, o2.s), []);
});
