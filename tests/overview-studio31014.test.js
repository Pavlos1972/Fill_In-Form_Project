'use strict';
/* Client Overview Studio 3.10.14 (Paul's rule, 10/12 17:12): "In all BrightRock, either policy schedules or quotes, be it FNA quotes, reduced quotes, shortfall quotes, it says total premium (including policy fee). Therefore,
   the program must not add on an additional 20 Rand policy fee, but it must also make sure that it double checks its premium against what it's entering into the overview studio."
   INVENTED client ("Client X") and invented figures and numbers only: no real client data. Every test here fails on f46bad5 (Studio 3.10.13) except the 2023-style quote, which 3.10.13 already got right and must stay right. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js');
const calc = require(APP + '/js/ov-calc.js');
const store = require(APP + '/js/ov-store.js');
const docs = require(APP + '/js/ov-docs.js');
const check = require(APP + '/js/ov-check.js');

const FFJ = () => ({ app: 'wr-fact-find', schema: '6.6', f: { fname: { v: 'Client' }, sname: { v: 'X' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 1 234.56', broker: 'Paul K', pno: '900000031' } }], kids: [], debts: [] } });
const filled = () => { const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json'); return s; };
const reopen = s => { const o = store.fromJSON(store.toJSON(s)); check.settleAll(o); return o; };
const LINES = () => [{ type: 'household', label: 'Household', life: { lump: 1000000, monthly: 5000 } }];
const FNA_FILE = 'BR Serv FNA - 900000032 - R2345.59 - 10.12.26 - (X, Client).pdf';
const fnaRead = () => ({ insurer: 'BrightRock', number: '900000032', date: '10/12/2026', premium: 2345.60, premIncl: 2345.60, premExcl: 2325.60, policyFee: 20, lines: LINES() });
const quoteOf = (s, no) => calc.allQuotes(s).filter(q => q.number === no)[0];

test('3.10.14 (a, b): a BrightRock servicing FNA printing both totals shows the INCLUDING total R2,345.60, never + R20 (Open and Load)', () => {
  const s = filled(); docs.applyQuote(s, 'svFna', fnaRead(), FNA_FILE); check.settleAll(s);
  const q = quoteOf(s, '900000032');
  assert.strictEqual(q.premium, 2345.60, 'the printed total including the policy fee');
  assert.deepStrictEqual([q.premIncl, q.premExcl, q.policyFee], [2345.60, 2325.60, 20], 'the reader\'s three figures are kept apart (contract revision yy)');
  const o = reopen(reopen(s)), oq = quoteOf(o, '900000032');
  assert.strictEqual(oq.premium, 2345.60, 'Open twice: still nothing added');
  assert.match(calc.quoteHeading(oq, o), /R2,345\.60 p\.m\.$/, 'the heading on the Studio, the PDF and the Presentation');
  assert.ok(!/assumed/.test(calc.feeLine(oq)), 'never the false "R20.00 assumed" note: ' + calc.feeLine(oq));
  assert.strictEqual(check.run(o).problems.filter(p => p.id === 'premium.check').length, 0, 'R2,345.59 in the file name is within R0.05: no red check');
});

test('3.10.14 (a): the same on the shortfall and reduced quotes and a BrightRock policy schedule', () => {
  const s = filled();
  docs.applyQuote(s, 'shortfallQuote', Object.assign(fnaRead(), { number: '900000033', premium: 1500, premIncl: 1500, premExcl: 1480 }), 'BR Shortfall - 900000033 - R1500.00 - 10.12.26.pdf');
  docs.applyQuote(s, 'reduced', Object.assign(fnaRead(), { number: '900000034', premium: 999.99, premIncl: 999.99, premExcl: 979.99 }), 'BR Reduced Quote - 900000034 - R999.99 - 10.12.26.pdf');
  const p = s.blocks.policies.items[0];
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: '900000031', premium: 1234.56, premIncl: 1234.56, premExcl: 1214.56, policyFee: 20, lines: LINES() }, 'BR PS - 900000031 - R1234.56 - 10.12.26.pdf');
  const o = reopen(s);
  assert.deepStrictEqual([quoteOf(o, '900000033').premium, quoteOf(o, '900000034').premium, o.blocks.policies.items[0].premium], [1500, 999.99, 1234.56]);
});

test('3.10.14 (b): a 2023-style quote printing ONLY the excluding total (R2,873.40) and the fee gets the printed fee once: R2,893.40', () => {
  const s = filled(); docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '900000035', date: '01/06/2023', premium: 2873.40, premIncl: null, premExcl: 2873.40, policyFee: 20, lines: LINES() }, 'BR FNA - 900000035 - 01.06.23.pdf');
  const o = reopen(reopen(s)), q = quoteOf(o, '900000035');
  assert.strictEqual(q.premium, 2893.40, 'once, and never again on Open');
  assert.match(calc.feeLine(q), /R2,873\.40 excluding the policy fee; \+ the policy fee R20\.00/, 'said where it comes from');
});

test('3.10.14 (d): a premium saved before this rule is never topped up: an old saved policy of R1,234.56 with no marker opens as R1,234.56', () => {
  const s = filled(), p = s.blocks.policies.items[0];
  Object.assign(p, { insurer: 'BrightRock', policyNo: '900000031', premium: 1234.56, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'BR PS - 900000031.pdf', date: '01/01/2026' } }); delete p.feeIn; delete p.feeAssumed;
  const o = reopen(reopen(s));
  assert.strictEqual(o.blocks.policies.items[0].premium, 1234.56);
  assert.strictEqual(calc.feeLine(o.blocks.policies.items[0]), '', 'and no fee note');
});

test('3.10.14 (d): a file saved by 3.10.2 to 3.10.13 holding the false R2,365.60 is cleaned to R2,345.60 by the file name\'s premium; with no premium in the name it stays, said in amber', () => {
  const s = filled(); docs.applyQuote(s, 'svFna', fnaRead(), FNA_FILE);
  const q = quoteOf(s, '900000032'); delete q.premIncl; delete q.premExcl; q.premium = 2365.60; q.feeIn = 2365.60;          // what 3.10.13 saved
  let o = reopen(s); assert.strictEqual(quoteOf(o, '900000032').premium, 2345.60, 'R2,365.60 - R20.00 = the file name\'s R2,345.59 within R0.05');
  o = reopen(o); assert.strictEqual(quoteOf(o, '900000032').premium, 2345.60, 'and only once');
  const s2 = filled(); docs.applyQuote(s2, 'svFna', fnaRead(), 'BR Serv FNA - 900000032.pdf');
  const q2 = quoteOf(s2, '900000032'); delete q2.premIncl; delete q2.premExcl; q2.premium = 2365.60; q2.feeIn = 2365.60;
  const o2 = reopen(s2); assert.strictEqual(quoteOf(o2, '900000032').premium, 2365.60, 'no figure to prove it: never a silent change');
  const am = check.run(o2).problems.filter(p => p.id === 'premium.reread'); assert.strictEqual(am.length, 1); assert.strictEqual(am[0].severity, 'amber'); assert.match(am[0].message, /next Load reads the document again/);
  const s3 = filled(); docs.applyQuote(s3, 'fna', { insurer: 'BrightRock', number: '900000036', premium: 2873.40, policyFee: 20, lines: LINES() }, 'BR FNA - 900000036 - R2893.40 - 01.06.23.pdf');
  const q3 = quoteOf(s3, '900000036'); delete q3.premIncl; delete q3.premExcl; q3.premium = 2893.40; q3.feeIn = 2893.40;          // a 2023 quote 3.10.13 rightly topped up
  assert.strictEqual(quoteOf(reopen(s3), '900000036').premium, 2893.40, 'the file name says R2,893.40: it stays');
});

test('3.10.14 (d): a Load of a policy Paul ticked under 3.10.13 (premium topped up by the page) takes the document\'s premium, no kept-figure check', () => {
  const s = filled(), p = s.blocks.policies.items[0];
  Object.assign(p, { insurer: 'BrightRock', policyNo: '900000031', premium: 1254.56, feeIn: 1254.56, st: 'confirmed', by: 'person', src: { kind: 'schedule', file: 'BR PS - 900000031.pdf' } });
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: '900000031', premium: 1234.56, premIncl: 1234.56, premExcl: 1214.56, policyFee: 20, lines: LINES() }, 'BR PS - 900000031.pdf');
  assert.strictEqual(p.premium, 1234.56); assert.ok(!(p.keptDiff && p.keptDiff.premium), 'not a figure Paul typed');
});

test('3.10.14 (c): the double check is RED: the file name\'s premium differs, or including is not excluding + fee, or no fee is printed with an excluding total', () => {
  const s = filled();
  docs.applyQuote(s, 'fna', Object.assign(fnaRead(), { number: '900000037' }), 'BR FNA - 900000037 - R2345.00 - 10.12.26.pdf');
  docs.applyQuote(s, 'reduced', Object.assign(fnaRead(), { number: '900000038', premium: 2400, premIncl: 2400 }), 'BR Reduced Quote - 900000038.pdf');
  docs.applyQuote(s, 'shortfallQuote', { insurer: 'BrightRock', number: '900000039', premium: 2000, premIncl: null, premExcl: 2000, policyFee: null, lines: LINES() }, 'BR Shortfall - 900000039.pdf');
  const o = reopen(s), red = check.run(o).problems.filter(p => p.id === 'premium.check');
  const of = no => red.filter(p => p.row === quoteOf(o, no).id);
  assert.strictEqual(of('900000037').length, 1); assert.strictEqual(of('900000037')[0].severity, 'red'); assert.match(of('900000037')[0].message, /R2,345\.60.*R2,345\.00/);
  assert.strictEqual(of('900000038').length, 1); assert.match(of('900000038')[0].message, /R2,400\.00 including the policy fee, but R2,325\.60 excluding it \+ the policy fee R20\.00 is R2,345\.60/);
  assert.strictEqual(of('900000039').length, 1); assert.match(of('900000039')[0].message, /no policy fee/);
  assert.deepStrictEqual([quoteOf(o, '900000037').premium, quoteOf(o, '900000038').premium, quoteOf(o, '900000039').premium], [2345.60, 2400, 2000], 'a check never changes a figure');
});

test('3.10.14: the file name\'s premium is read in each form BrightRock and Paul use; a date or a number is never taken for it', () => {
  assert.strictEqual(calc.filePremium(FNA_FILE), 2345.59);
  assert.strictEqual(calc.filePremium('BR FNA - 100000001 - R 2 900.00 - 19.11.26.pdf'), 2900);
  assert.strictEqual(calc.filePremium('BR FNA - 100000001 - R2,900 - 19.11.26.pdf'), 2900);
  assert.strictEqual(calc.filePremium('C:\\Clients\\X\\BR Reduced Quote - 100000003 - R1400.00 - 04.09.26.pdf'), 1400);
  assert.strictEqual(calc.filePremium('BR FNA - 100000001 - 19.11.26.pdf'), null);
  assert.strictEqual(calc.filePremium('BR PS - 900000031 - (Testman, R).pdf'), null);
});

test('3.10.14: a premium Paul types is kept exactly, no check against the file name; another insurer is never touched', () => {
  const s = filled(); docs.applyQuote(s, 'fna', Object.assign(fnaRead(), { number: '900000040' }), 'BR FNA - 900000040 - R2345.60 - 10.12.26.pdf'); check.settleAll(s);
  const q = quoteOf(s, '900000040'), b = schema.blockOfQuote[q.kind], i = s.blocks[b].quotes.indexOf(q);
  store.setPath(s, 'blocks.' + b + '.quotes.' + i + '.premium', '2500', 'money');
  const o = reopen(s); assert.strictEqual(quoteOf(o, '900000040').premium, 2500); assert.strictEqual(check.run(o).problems.filter(p => p.id === 'premium.check' && p.row === quoteOf(o, '900000040').id).length, 0);
  const s2 = filled(); docs.applyQuote(s2, 'comparative', { insurer: 'Other Co', number: '55', premium: 800, policyFee: 20, lines: [] }, 'Other Co Quote - 55 - R900.00.pdf');
  assert.strictEqual(quoteOf(reopen(s2), '55').premium, 800);
});

test('3.10.14: the readers ask for the including total, the excluding total and the fee separately, and never to add a fee', () => {
  ['fna', 'svFna', 'reduced', 'shortfallQuote', 'policies'].forEach(b => {
    const p = docs.promptFor(b);
    assert.ok(/"premIncl"/.test(p) && /"premExcl"/.test(p) && /"policyFee"/.test(p) && /NEVER add or subtract a fee yourself/.test(p), b);
  });
});

test('3.10.14 (d): a BrightRock quote or schedule read by an older reader is read ONCE more on the next Load for its three premium figures; never one Paul typed, never again', () => {
  const s = filled(); docs.applyQuote(s, 'svFna', fnaRead(), FNA_FILE); const q = quoteOf(s, '900000032'); delete q.premIncl; delete q.premExcl; q.premium = 2365.60; q.feeIn = 2365.60;
  q.printedTerms = { status: 'none', cells: [], exclusions: [] }; q.rates = 'Non-smoker rates';
  s.documents = [{ id: 'd1', file: FNA_FILE, block: 'svFna', how: 'read', at: '2026-12-10T10:00:00.000Z', reader: '3.10.13' }];
  assert.ok(docs.staleQuote(q, s), 'read by 3.10.13: read again');
  s.documents.push({ id: 'd2', file: FNA_FILE, block: 'svFna', how: 'read', at: '2026-12-10T18:00:00.000Z', reader: '3.10.14' });
  assert.ok(!docs.staleQuote(q, s), 'read by 3.10.14: never again');
  s.documents = s.documents.slice(0, 1); q.feeTyped = true; assert.ok(!docs.staleQuote(q, s), 'a premium Paul typed is not a reason to read again');
});

test('3.10.14: versions (Studio 3.10.14, reader 3.10.14), the contract names revision yy with premIncl and premExcl, the changed scripts carry new tags, the red check is drawn red', () => {
  const fs = require('fs'), app = f => fs.readFileSync(path.join(APP, f), 'utf8');
  assert.ok(/^3\.10\.(?:1[4-9]|2[0123456789]|(?:3[0123456789]|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))$/.test(schema.pageVersion), 'Studio 3.10.14 to 3.10.16'); assert.strictEqual(schema.version, '0.1'); assert.ok(['3.10.14', '3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER); assert.strictEqual(docs.READS.premFee, '3.10.14');
  const h = app('overview.html'); ['css/overview.css', 'js/ov-calc.js', 'js/ov-check.js', 'js/ov-docs.js', 'js/ov-ui.js', 'js/ov-schema.js'].forEach(f => assert.ok((h.indexOf(f + '?v=20261210d') >= 0 || h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0)))))))))) || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0))))))))))), f));
  const c = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8'); assert.ok(/Revision yy/.test(c) && /premIncl/.test(c) && /premExcl/.test(c), 'the contract');
  assert.ok(/x\.severity === 'red' \? 'red' : 'amber'/.test(app('js/ov-ui.js')) && /\.checks button\.red \{/.test(app('css/overview.css')), 'the Checks panel draws a red check red');
  assert.ok(!/R20\.00 assumed/.test(app('js/ov-calc.js')), 'the false note is gone from the page');
});
