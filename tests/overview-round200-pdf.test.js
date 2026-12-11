/* Client Overview Studio 2.0 (25 November): the PDF follows the same four headings as the menu and carries a servicing quote: the ONE policy it is about, the old and the new side by side, the premium before and after, the reason. A page with nothing in it is not in
   the document; the page numbers follow what is printed. jsPDF is replaced by a recorder. Invented client only ("Test, Sia"); invented numbers. */
const test = require('node:test');
const assert = require('node:assert');
const util = require('../app/js/util.js');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
global.FF = { util };
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');

let pages, links, sizes, props, display;
function makeDoc(format) {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 };
  pages = [[]]; links = []; sizes = [format]; props = null; display = null;
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage'].forEach(n => { doc[n] = () => doc; });
  doc.text = (s, x, y, o) => { [].concat(s).forEach(x2 => pages[doc.cur].push(String(x2))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.addPage = fmt => { pages.push([]); sizes.push(fmt); doc.cur++; return doc; };
  doc.link = (x, y, w, h, o) => { links.push({ page: doc.cur + 1, to: o.pageNumber }); return doc; };
  doc.setDisplayMode = (z, l) => { display = [z, l]; return doc; };
  doc.setProperties = o => { props = o; return doc; };
  doc.autoTable = o => {
    const cell = c => (c && typeof c === 'object' ? c.content : c);
    [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c)))));
    (o.body || []).forEach((r, ri) => r.forEach((c, ci) => { if (o.didDrawCell) o.didDrawCell({ section: 'body', doc, cell: { raw: c, x: 0, y: 0, width: 30, height: 10 }, row: { index: ri }, column: { index: ci } }); }));
    doc.lastAutoTable = { finalY: (o.startY || 0) + 8 + 6 * ((o.body || []).length) };
    return doc;
  };
  return doc;
}
global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: { schema, calc, store, check }, jspdf: { jsPDF: function (o) { return makeDoc(o && o.format); } } };
require('../app/js/ov-pdf.js');
const PDF = global.window.OV.pdf;

function filled() {
  const s = store.blank(); s.header.fname = 'Sia'; s.header.sname = 'Test'; s.header.overviewDate = '05/01/2027'; s.header.meetingDate = '20/09/2026';       // Studio 2.5: this review started in 2026, so its quotes of 2026 are this review's
  const L = (type, life, o) => store.newLine(type, Object.assign({ life: { lump: life, monthly: 0 }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null } }, o || {}));
  s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 1000, lines: [L('household', 500000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank' })], st: 'confirmed', wr: true, benefits: {} });
  return s;
}
const page = i => pages[i].join(' \n ');
function withServicing(s) {
  const q = store.addQuote(s, 'svincrease'); q.number = '300000001'; q.premium = 1450; q.date = '17/10/2026'; q.reason = 'A car loan added to the policy';
  q.lines = [store.newLine('household', { life: { lump: 700000, monthly: 0 } }), store.newLine('debt', { debt: 'Home loan', bank: 'Test Bank', life: { lump: 900000, monthly: 0 } }), store.newLine('debt', { debt: 'Car finance', bank: 'Test Bank', life: { lump: 300000, monthly: 0 } })];
  store.setOnPolicy(s, 'blocks.svIncrease.quotes.0', 'p1');
  return q;
}

test('Studio 3.0 (spec 2, 9): with no servicing quote the PDF has no servicing page; with one, the one Servicing quotes page sits after Needs & shortfall under This review', () => {
  const s = filled(); PDF.build(s);
  assert.ok(!PDF.pagesOf(s).ids.includes('servicing')); assert.ok(!pages.some(p => p.includes('7 Servicing')));
  withServicing(s); PDF.build(s);
  let ids = PDF.pagesOf(s).ids; assert.deepStrictEqual(ids, ['cover', 'policies', 'group', 'investments', 'retire', 'other', 'needs', 'servicing'], 'no new business quote: that page is left out');
  let names = PDF.pagesOf(s).tabs.map(t => t.name); assert.deepStrictEqual(names, ['Cover', '1 Risk policies', '2 Group', '3 Investments', '4 Retirement', '5 Medical aid etc.', '6 Needs & shortfall', '7 Servicing']);
  pages.forEach((p, i) => { assert.ok(p.includes('Where you are now') && p.includes('This review'), 'the headings on page ' + (i + 1)); assert.ok(!p.includes('8 New policies'), 'a page that is not there has no tab'); });
  assert.strictEqual(links.length, ids.length * ids.length, 'every page links to every page that exists'); assert.strictEqual(PDF.pagesOf(s).tabs[7].group, 'review');
  const f = store.addQuote(s, 'fna'); f.number = '100000009'; f.premium = 2000; const r = store.addQuote(s, 'reduced'); r.number = '100000010'; r.premium = 900; PDF.build(s);
  ids = PDF.pagesOf(s).ids; assert.deepStrictEqual(ids, ['cover', 'policies', 'group', 'investments', 'retire', 'other', 'needs', 'servicing', 'newq'], 'a new business quote brings the one New policy quotes page');
  names = PDF.pagesOf(s).tabs.map(t => t.name); assert.deepStrictEqual(names, ['Cover', '1 Risk policies', '2 Group', '3 Investments', '4 Retirement', '5 Medical aid etc.', '6 Needs & shortfall', '7 Servicing', '8 New policies']);
});

test('Studio 3.0 (spec 8, 9): the servicing page: grouped by policy, the heading, On policy, the quote table, the comparison with that one policy, and What changes in plain sentences; no replacement lines (Studio 3.4: "Total covers")', () => {
  const s = filled(); withServicing(s); PDF.build(s);
  const t = page(PDF.pagesOf(s).ids.indexOf('servicing'));
  ['7. Servicing quotes', 'BrightRock 900100200', 'BrightRock Straight increase CP 300000001 · 17/10/2026 · on BrightRock policy 900100200 · R1,450.00 p.m.', 'On BrightRock 900100200',
    'Need', 'Household needs', 'Total covers', 'Total income protected', 'Compared with what you have now', 'What you have now', 'This quote', 'Difference', 'Monthly premium', 'R1,000', 'R1,450', '+R450',
    'What changes', '- Changes household needs: life cover from R500,000.00 to R700,000.00.', '- Adds debt Car finance R300,000.00.'].forEach(x => assert.ok(t.includes(x), 'the servicing page has: ' + x));
  assert.ok(!t.includes('What changes on the current policy') && !t.includes('now to new'), 'no table of what changes, no arrows');
  assert.ok(!t.includes('Replacing your existing policies'), 'a servicing quote replaces nothing');
  assert.ok(!/Home loan/.test(t.split('What changes')[1] || ''), 'a need that did not change is not listed');
  assert.ok(t.indexOf('Total income protected') < t.indexOf('Compared with what you have now') && t.indexOf('Compared with what you have now') < t.indexOf('What changes'), 'the order: the quote table, the comparison, what changes');
});

test('a servicing quote that is not tied to a policy says so and compares with nothing; the page numbers in the titles follow the pages that are there', () => {
  const s = filled(), q = withServicing(s); q.onPolicy = null; PDF.build(s);
  const t = page(PDF.pagesOf(s).ids.indexOf('servicing'));
  assert.ok(t.includes('Not tied to a current policy') && t.includes('Compared with what you have now') && !t.includes('What changes'), 'not tied: it says so, compares with nothing and lists no changes: ' + t.slice(0, 400));
  assert.ok(/What you have now \n (R0(?:\.00)?|N\/A) \n (R0(?:\.00)?|N\/A) \n (R0(?:\.00)?|N\/A) \n (R0(?:\.00)?|N\/A) \n R0(?:\.00)?/.test(t), 'what you have now is nothing (Studio 3.5.3: an income protector nobody has is N/A; Studio 3.10.18: every cover the client does not have is N/A)');
  const s2 = filled(); store.addQuote(s2, 'svreduction').lines = [store.newLine('household', { life: { lump: 1, monthly: 0 } })]; PDF.build(s2);
  assert.ok(page(PDF.pagesOf(s2).ids.indexOf('servicing')).includes('7. Servicing quotes'), 'Studio 3.0 (spec 2): numbered 7, the first page after the six of Where you are now');
});
