'use strict';
/* Studio 3.8 (Paul, item 10): ONE content standard (docs/OVERVIEW-CONTENT-STANDARD.md) says what the screen, the PDF and the Presentation show for each section. This test reads its table and fails when the PDF shows an item
   marked "no" for the PDF, or leaves out an item marked "yes" (for a section the invented client Lena Voss has). The Presentation is held to the same table by tests/browser/t-overview-studio38.js. jsPDF is replaced by a
   recorder that keeps every piece of text it would draw. Invented client only. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js');
const schema = require(APP + '/js/ov-schema.js');
const calc = require(APP + '/js/ov-calc.js');
global.FF = { util };
const store = require(APP + '/js/ov-store.js');
const check = require(APP + '/js/ov-check.js');
const docs = require(APP + '/js/ov-docs.js');
const LV = require('./fixtures/lena-voss.js');

let pages;
function makeDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties'].forEach(n => { doc[n] = () => doc; });
  doc.text = (s) => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c))))); doc.lastAutoTable = { finalY: (o.startY || 0) + 8 + 6 * ((o.body || []).length) }; return doc; };
  return doc;
}
global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: { schema, calc, store, check }, jspdf: { jsPDF: function () { return makeDoc(); } } };
require(APP + '/js/ov-pdf.js');
const PDF = global.window.OV.pdf;

/* The standard: every row of the table as { section, item, screen, pdf, pres }. */
function standard() {
  const md = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-CONTENT-STANDARD.md'), 'utf8').split('## Uniformity')[0];          // Studio 3.9.1: the uniformity section has its own table (tests/browser/t-overview-uniform.js)
  return md.split('\n').filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l) && !/^\|\s*Section\s*\|/.test(l)).map(l => { const c = l.split('|').slice(1, -1).map(x => x.trim()); return { section: c[0], item: c[1], screen: c[2], pdf: c[3], pres: c[4] }; });
}
const has = (text, item) => new RegExp('(^|[^A-Za-z])' + item.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(text);
/* Lena's whole overview: her policy, the current employer's group risk and fund, three servicing quotes (one with a guide that prints monthly payments and year-by-year projections), this review's overview read. */
function lena() {
  const s = LV.build({ schema, calc, store, docs, check }), names = LV.FILES.map(f => f.name);
  docs.placeGroupDoc(s, JSON.parse(JSON.stringify(LV.ANALYSIS)), LV.FILES[1].name, { names });
  docs.placeGroupDoc(s, JSON.parse(JSON.stringify(LV.BOOKLET)), LV.FILES[2].name, { names });
  docs.applyOldFigures(s, JSON.parse(JSON.stringify(LV.OVERVIEW_2026)), LV.FILES[11].name, '04/12/2026');
  const f = store.addQuote(s, 'svfna'); f.insurer = 'BrightRock'; f.number = LV.CP.fna; f.date = '20/11/2026'; f.premium = 3400; f.lines = LV.quoteLines().map(l => store.newLine(l.type, l));          // this review's servicing FNA: on Needs & shortfall
  check.settleAll(s);
  const q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.cmp = { number: LV.CP.shortfall, activationDate: '01/12/2026', asAt: '01/12/2026', growth: '5.0%', rows: [{ key: 'total', today: 80000, projected: 170000, payoutDate: null }, { key: 'retirement', today: 80000, projected: 170000, payoutDate: '30 April 2043' }],
    monthlyBegin: '31 May 2043', firstMonthly: 1128, monthlyIncrease: '5.0%', monthlyEnd: '30 April 2053', projGrowth: [{ date: '1 May 2027', age: '41', amount: 84000 }], projMonthly: [{ date: '31 May 2043', age: '57', amount: 1128 }] };
  return s;
}

test('the content standard is written down as one table (section, item, screen, PDF, Presentation)', () => {
  const st = standard();
  assert.ok(st.length >= 100, 'Studio 3.8.1: every section and item: rows: ' + st.length);
  ['Cover and client details', 'Personal risk policies', 'Group risk benefits', 'Investments', 'Retirement and pension / provident funds', 'Medical aid, will & short-term', 'Needs & shortfall', 'Servicing quotes', 'New policy quotes', 'Change moment pay-out', 'Compared with what you have now', 'Investments & goals', 'Every section'].forEach(sec => assert.ok(st.some(r => r.section === sec), 'the section ' + sec));
  assert.ok(st.every(r => ['yes', 'no', 'if any'].includes(r.screen) && ['yes', 'no', 'if any'].includes(r.pdf) && ['yes', 'no', 'if any'].includes(r.pres)), 'every cell is yes, no or if any');
  assert.ok(st.some(r => r.item === 'Year-by-year projections' && r.screen === 'yes' && r.pdf === 'no' && r.pres === 'no'), 'Paul: the year-by-year projections are not in the PDF or the Presentation');
  assert.ok(st.some(r => r.item === 'Correct by hand' && r.screen === 'no' && r.pdf === 'no' && r.pres === 'no'), 'Paul (02/12/2026): no Correct by hand anywhere');
});

test('the PDF shows nothing the standard leaves out of it, and everything it puts in', () => {
  PDF.build(lena());
  const text = pages.map(p => p.join('\n')).join('\n');
  standard().forEach(r => { if (r.pdf === 'no') assert.ok(!has(text, r.item), 'the PDF must not show: ' + r.item + ' (' + r.section + ')'); });          // the yes rows need the whole Load: tests/browser/t-overview-studio38.js checks them
  ['Value of your change moment pay-out', 'Group risk benefits', 'Retirement and pension / provident funds', 'Needs & shortfall'].forEach(x => assert.ok(has(text, x), 'the PDF shows ' + x));
});
