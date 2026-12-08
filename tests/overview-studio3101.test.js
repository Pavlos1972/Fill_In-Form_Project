'use strict';
/* Client Overview Studio 3.10.1 (Paul 08/12 10:57, relayed by the Fix Skills chat): every business policy is presented EXACTLY like a personal risk policy, with its own totals,
   never added to the personal ones. On the INVENTED client Lena Voss (tests/fixtures/lena-voss-biz.js) only; fails on the released 3.10. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const LVB = require('./fixtures/lena-voss-biz.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

let pages;
function recDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties', 'circle', 'setLineDash'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.getTextWidth = s => String(s).length * 1.5;
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => (Array.isArray(r) ? r : []).forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c))))); return doc; };
  return doc;
}
global.window = global.window || global;
window.FF = { util, logo: { data: '', w: 1, h: 1 } }; window.OV = { schema, calc, store, check };
window.jspdf = { jsPDF: function () { return recDoc(); } };
require(APP + '/js/ov-pdf.js');
const pdfPages = s => { window.jspdf = { jsPDF: function () { return recDoc(); } }; window.OV.pdf.build(s); return pages.map(p => p.join('\n')); };

test('3.10.1: the business policies are the same entries as the personal ones, with their own totals; the personal totals stay unchanged', () => {
  const s = LVB.build(OV), plain = LV.build(OV); plain.blocks.policies.items[0].owner = 'Mrs Lena Voss'; check.settleAll(plain);
  assert.deepStrictEqual(calc.bizEntries(s).map(e => e.item.id), ['pkeyman', 'pbuysell'], 'the Astute-only keyman and the scheduled buy and sell policy');
  assert.ok(calc.bizEntries(s).every(e => e.item && e.derived === false), 'the same shape as calc.policies entries');
  assert.deepStrictEqual(calc.policyTotals(s).all, calc.policyTotals(plain).all, 'the personal totals are exactly as without the business policies');
  assert.strictEqual(calc.policyTotals(s).premium.all, calc.policyTotals(plain).premium.all, 'the personal premium total is unchanged');
  const bt = calc.policyTotals(s, calc.bizEntries(s));
  assert.strictEqual(bt.all.life.lump, 3500000, 'business cover adds up its own life cover');
  assert.strictEqual(bt.premium.all, 2150, 'and its own premium');
  assert.strictEqual(calc.policySummaryTotals(s, calc.bizEntries(s)).lsd, 1000000, 'its own summary totals');
});

test('3.10.1: the PDF prints each business policy like a personal one (the standard table, its lines, its own Total row) and the personal page keeps its total', () => {
  const s = LVB.build(OV), pg = pdfPages(s), biz = pg.filter(p => /Business cover/.test(p)).join('\n'), pers = pg.filter(p => /Personal risk policies|Risk policies/.test(p) && !/Business cover/.test(p)).join('\n');
  assert.ok(/Total business cover/.test(biz), 'the Business page has its own Total row');
  ['Liberty 660011', 'Old Mutual 770022', 'Life cover', 'Severe illness', 'Lump sum disability', 'Waiting period', 'ACI', 'ABI', 'Premium', 'Keyman policy', 'Buy and sell policy'].forEach(w => assert.ok(biz.indexOf(w) >= 0, 'the Business page prints ' + w));
  assert.ok(/Buy and sell life cover/.test(biz), 'the buy and sell policy\'s own lines are printed under it');
  assert.ok(!/660011|770022/.test(pers), 'the business policies are not on the personal page');
});

test('3.10.1: the Studio and the Presentation draw business cover with the personal policies\' own code', () => {
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js'), pdf = app('js/ov-pdf.js');
  assert.ok(/function policyTable\(biz\)/.test(ui) && /var bizTab = policyTable\(true\)/.test(ui), 'the Studio\'s Business page uses policyTable');
  assert.ok(/Still needed: the schedule of/.test(ui) && /This review\\'s business quotes/.test(ui), 'nothing removed: the schedule request and the business quotes stay');
  assert.ok(/name === 'bizrow'/.test(ui) && /name === 'biztot'/.test(ui), 'its rows and totals redraw like the personal ones');
  assert.ok(/function policiesView\(b, biz, pre, post\)/.test(pres) && /policiesView\(b, true, pre, post\)/.test(pres), 'the Presentation\'s Business page uses policiesView');
  assert.ok(/function polTablePDF\(doc, y, state, ps, list\)/.test(pdf) && /polTablePDF\(doc, y, state, be, be\)/.test(pdf), 'the PDF\'s Business page uses the policies\' table');
});
