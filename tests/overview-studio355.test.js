'use strict';
/* Client Overview Studio 3.5.5 (Fix Skills chat, 3 December, Paul's GO at 10:50 after testing 3.5.4 on a real client): a number and a date on every heading.
   On the INVENTED model client Daniel Marsh only, who is shaped like the real one: his only FNA is from 2025 (an earlier review) and he has a servicing change on an existing BrightRock policy.
   Every test fails on the released 3.5.4 (run with OV_APP pointing at a copy of 3.5.4's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const svChange = s => s.blocks.svChange.quotes.filter(q => q.number === '120000002')[0];

/* the PDF, drawn with a recorder in place of jsPDF (as tests/overview-studio354.test.js) */
let pages;
function makeDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; }; doc.splitTextToSize = s => [String(s)];
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c)))));
    (o.body || []).forEach((r, ri) => r.forEach((c, ci) => { if (o.didDrawCell) o.didDrawCell({ section: 'body', doc, cell: { raw: c, x: 0, y: 0, width: 30, height: 10 }, row: { index: ri }, column: { index: ci } }); }));
    doc.lastAutoTable.finalY = 100; };
  return doc;
}
global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: OV, jspdf: { jsPDF: function () { return makeDoc(); } } };
require(APP + '/js/ov-pdf.js'); const PDF = global.window.OV.pdf;
const pageText = (s, id) => { PDF.build(s); const ids = PDF.pagesOf(s).ids; return pages[ids.indexOf(id)].join(' \n '); };

test('item 1: the FNA the Needs & shortfall page is worked from carries its CP number and date, with Paul\'s sentence (an FNA of an earlier review)', () => {
  const s = marsh(), fsh = calc.fnaShown(s);
  assert.ok(fsh && fsh.last, 'the fixture is shaped like the real client: the only FNA is from 2025');
  assert.strictEqual(calc.fnaHeadline(s, fsh), 'BrightRock FNA CP 110000001 · 10/12/2025 - no 2026 FNA on file, the latest FNA is from 2025');
  const pdf = pageText(s, 'needs');
  assert.ok(pdf.includes('BrightRock FNA CP 110000001 · 10/12/2025 - no 2026 FNA on file, the latest FNA is from 2025'), 'the PDF heading');
  assert.ok(pdf.includes('worked out from BrightRock FNA CP 110000001 · 10/12/2025'), 'the shortfall says which FNA it is worked out from');
  assert.ok(/calc\.fnaHeadline\(state, fs\)/.test(app('js/ov-ui.js')) && /calc\.fnaHeadline\(s, fs\)/.test(app('js/ov-present.js')), 'the Studio and the Presentation use the same heading');
});

test('item 1: every quote heading reads "<Insurer> <kind> CP <number> · <date>"; another insurer\'s number is "Quote <number>"', () => {
  const s = marsh(), q = s.blocks.fna.quotes[0];
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.match(calc.quoteHeading(q, s), /^BrightRock FNA CP 110000001 · 10\/12\/2025 · R10,400\.00 p\.m\.$/);
  assert.strictEqual(calc.cpRef({ insurer: 'Other Co', number: '55' }), 'Quote 55');
  assert.strictEqual(calc.quoteId({ insurer: 'BrightRock', kind: 'reduced' }), 'BrightRock Reduced CP number not on file · date not on file', 'a missing number or date is said, never left out');
});

test('item 2: a servicing quote names its own CP number and date AND the policy it is on, on all three outputs', () => {
  const s = marsh(), q = svChange(s);
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.strictEqual(calc.quoteHeading(q, s), 'BrightRock Servicing change CP 120000002 · 05/11/2026 · on BrightRock policy 700000001 · R6,120.00 p.m.');
  assert.ok(pageText(s, 'servicing').includes('BrightRock Servicing change CP 120000002 · 05/11/2026 · on BrightRock policy 700000001'), 'the PDF');
  assert.ok(/calc\.quoteHeading\(q, state\)/.test(app('js/ov-ui.js')) && /calc\.quoteHeading\(q, state\(\)\)/.test(app('js/ov-present.js')) && /calc\.quoteHeading\(q, state\)/.test(app('js/ov-pdf.js')), 'the Studio, the Presentation and the PDF pass the overview so the policy is found');
  const loose = Object.assign({}, q, { onPolicy: { insurer: 'BrightRock', number: '' } });
  assert.match(calc.quoteHeading(loose, null), /on BrightRock policy number not on file/, 'a servicing quote whose policy is not known yet says so');
});

test('item 1: a policy shows its insurer, policy number and date of commencement; an investment and a fund their provider, contract number and date; a gap is said', () => {
  const s = marsh(), pol = calc.policies(s)[0].item;
  assert.strictEqual(calc.policyId(pol), 'BrightRock 700000001 · Start 01/05/2023');
  assert.strictEqual(calc.polStart({ insurer: 'Liberty', policyNo: '9' }), 'Start date not on file');
  assert.strictEqual(calc.polName({ insurer: 'Liberty' }), 'Liberty policy number not on file');
  const pdf = pageText(s, 'policies');
  assert.ok(pdf.includes('BrightRock 700000001') && pdf.includes('Start 01/05/2023'), 'the PDF policy row');
  assert.strictEqual(calc.contractId({ provider: 'Allan Gray', policyNo: '500001', startDate: '01/06/2015' }), 'Allan Gray 500001 · Start 01/06/2015');
  assert.strictEqual(calc.contractId({ provider: 'Satrix', valueDate: '30/09/2026' }), 'Satrix contract number not on file · value at 30/09/2026');
  const one = Object.assign(marsh(), {}); calc.discretionary(one)[0].policyNo = ''; assert.ok(pageText(one, 'investments').includes('Not on file'), 'a missing contract number is said in words, not a dash');
});

test('item 4 (Paul 11:12): a Studio reading\'s cost is taken off the Fact Find\'s own "credit left"; nothing new shows in the Studio (no key box, no expiry date field)', () => {
  const ui = app('js/ov-ui.js'), ff = app('js/ui.js'), html = app('overview.html');
  assert.ok(/CREDIT_KEY = 'wr-fact-find-credit'/.test(ui) && /FF\.lookup\.addUsage\(\{\}, model/.test(ui) && /D\.readWithClaude = function/.test(ui), 'every Studio reading adds its estimate to the Fact Find\'s spent figure');
  assert.ok(/var CREDIT_KEY = 'wr-fact-find-credit'/.test(ff) && /function creditLeft\(\) \{ credit = loadCredit\(\);/.test(ff), 'the Fact Find reads the figure afresh, so a Studio reading in another tab counts and is never overwritten');
  assert.ok(!/id="svcTable"|id="keyState"|id="costState"/.test(html) && !/setExp|type="date" id="setExp/.test(ui), 'no key or cost box, no expiry date field in the Studio');
});

test('the page is 3.5.5, the layout stays 0.1; the changed files carry new tags; the quote table is untouched (its code did not change)', () => {
  assert.ok(/^3\.(5\.[56]|6(?:\.[12])?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(OV.schema.pageVersion)); assert.strictEqual(OV.schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:2026120(?:3[bcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(html), f));
});
