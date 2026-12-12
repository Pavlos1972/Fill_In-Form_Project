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
  assert.strictEqual(OV.schema.pageVersion, '3.10.26'); assert.strictEqual(docs.READER, '3.10.24');
  ['ov-schema', 'ov-docs'].forEach(f => assert.match(app('overview.html'), new RegExp(f + '\\.js\\?v=20261212d'), f));
});
