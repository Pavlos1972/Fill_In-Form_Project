'use strict';
/* Client Overview Studio 3.10.1 addition (Paul's GO 08/12 11:21, relayed by the Fix Skills chat): a Capital Legacy plan is found in its own folder, read from its plan schedule,
   shown as its own card after the personal policies, and NEVER counted in a total, the shortfall or the comparison. INVENTED client Lena Voss and invented plan numbers only; fails on the released 3.10. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const folders = require(APP + '/js/folders.js');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, check, docs } = OV;
const LV = require('./fixtures/lena-voss.js');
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

const PLAN = { insurer: 'Capital Legacy', product: 'Platinum Legacy Protection Plan', underwriter: 'Guardrisk Life', policyNo: 'PN90001234', doc: '01/03/2023', scheduleDate: '05/02/2026', broker: 'Paul Kafentzis', premium: 612.4,
  plan: [{ name: 'Fee Indemnification', amount: 180000, pct: 3.5 }, { name: 'Immediate Liquidity', amount: 250000 }, { name: 'Estate Overheads Protector', amount: 40000 }, { name: 'Estate Gap Cover (Integrated)', amount: 120000 }],
  planValue: 590000, term: 'Whole of life', increases: 'Not guaranteed', capitalisation: 'Included', beneficiary: { name: 'Mr Tomas Voss', pct: 100 } };
function withPlan() {
  const s = LV.build(OV), it = s.blocks.other.items.filter(i => i.key === 'legacy')[0];
  docs.applyOther(s, it, PLAN, 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf'); check.settleAll(s);
  return s;
}

test('3.10.1 legacy: a Capital Legacy folder is a live legacy plan folder, and its newest PLAN SCHEDULE is taken over an older welcome letter', () => {
  const p = folders.parsePolicyFolder('CL - PN90001234');
  assert.ok(p && p.special === 'legacy', 'the CL folder is a legacy plan folder');
  assert.strictEqual(p.number, 'PN90001234'); assert.strictEqual(p.insurerName, 'Capital Legacy');
  const pick = folders.newestOf([
    { name: 'CL Welcome Letter - PN90001234 - 12.03.23 - (L Voss).pdf', rel: ['2023'] },
    { name: 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf', rel: ['2026'] },
    { name: 'CL PS - PN90001234 - 10.03.23 - (L Voss).pdf', rel: ['2023'] }]);
  assert.ok(pick.file && /05\.02\.26/.test(pick.file.name), 'the 2026 plan schedule, never the 2023 welcome letter or the older schedule');
  assert.strictEqual(docs.classify('CL PS - PN90001234 - 05.02.26 - (L Voss).pdf').block, 'other', 'a CL plan schedule is read into the legacy plan of block 11');
});

test('3.10.1 legacy (Fix Skills chat, test of fef570a): a Capital Legacy welcome e-mail is paperwork, never a BrightRock e-mail; the welcome letter\'s 4-digit date is read and it is never the schedule', () => {
  const mail = 'Welcome to Capital Legacy - Your New Legacy Protection Plan has been Issued (Ref - 7654321).msg';
  const c = docs.classify(mail, 'CL - PN90001234 \\ 2023');
  assert.ok(!c || c.block !== 'bremail', 'the Capital Legacy e-mail is not a BrightRock e-mail');
  assert.strictEqual(c, null, 'it is paperwork: no block, never read');
  assert.strictEqual(docs.classify('Plan issued (Ref - 7654321).eml', 'CL - PN90001234 \\ 2023'), null, 'an e-mail in a CL - PN folder is paperwork too');
  assert.ok(docs.clPaperwork(mail, ''), 'the pick list can label it');
  assert.strictEqual(docs.classify('BrightRock CP 123456789 income portion.msg', 'BR Personal Covers - 70010020 \\ Comparative Quotes').block, 'bremail', 'a BrightRock e-mail is still a BrightRock e-mail');
  const letter = 'CL Welcome Letter - PN90001234 - 16.02.2023 - (L Voss).pdf';
  assert.strictEqual(folders.dateKey(letter, ['2023']).exact, 20230216, 'the welcome letter\'s date with a 4-digit year is read');
  const pick = folders.newestOf([{ name: letter, rel: ['2023'] }, { name: 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf', rel: ['2026'] }]);
  assert.ok(pick.file && /^CL PS/.test(pick.file.name), 'the plan schedule, never the welcome letter');
  assert.notStrictEqual((docs.classify(letter) || {}).block, 'other', 'the welcome letter is never read as the plan schedule');
});
test('3.10.1 legacy: the plan schedule fills the card (benefits, plan value, facts); the item keeps a plan, kept when the file opens again', () => {
  const s = withPlan(), c = calc.legacyCard(s);
  assert.ok(c, 'the card exists once a plan schedule has been read');
  assert.strictEqual(c.heading, 'Capital Legacy PN90001234'); assert.strictEqual(c.underwriter, 'Guardrisk Life'); assert.strictEqual(c.scheduleDate, '05/02/2026'); assert.strictEqual(c.premium, 612.4);
  assert.deepStrictEqual(c.benefits.map(b => b.name), ['Fee Indemnification', 'Immediate Liquidity', 'Estate Overheads Protector', 'Estate Gap Cover (Integrated)']);
  assert.strictEqual(c.benefits[0].pct, 3.5); assert.strictEqual(c.planValue, 590000);
  assert.ok(c.facts.some(f => f[0] === 'Term' && f[1] === 'Whole of life') && c.facts.some(f => /Beneficiary/.test(f[0]) && /100%/.test(f[1])));
  assert.strictEqual(calc.legacyWhat('Immediate Liquidity'), 'Cash paid to the beneficiary');
  const again = store.fromJSON(store.toJSON(s));
  assert.ok(calc.legacyCard(again) && calc.legacyCard(again).benefits.length === 4, 'the plan survives Save and Open');
  const plain = LV.build(OV); assert.strictEqual(calc.legacyCard(plain), null, 'no plan read: no card');
});

test('3.10.1 legacy: its figures enter NO total, no shortfall and no comparison', () => {
  const a = LV.build(OV); check.settleAll(a); const b = withPlan();
  assert.deepStrictEqual(calc.policyTotals(b), calc.policyTotals(a), 'the personal totals are the same with and without the plan');
  assert.deepStrictEqual(calc.policySummaryTotals(b), calc.policySummaryTotals(a), 'the summary totals too');
  assert.deepStrictEqual(JSON.stringify(calc.shortfall(b)), JSON.stringify(calc.shortfall(a)), 'the shortfall is the same');
  assert.deepStrictEqual(calc.policies(b).map(e => e.item.id), calc.policies(a).map(e => e.item.id), 'the plan is never a policy row');
});

test('3.10.1 legacy: the PDF prints the card after the personal policies with "Not part of your cover totals" and the total note; the will is linked', () => {
  const s = withPlan(), pg = pdfPages(s).join('\n');
  [calc.LEGACY_LABEL, 'Not part of your cover totals', 'The Capital Legacy plan below is not in these totals', 'Capital Legacy PN90001234', 'Fee Indemnification (3.5%)', 'Immediate Liquidity', 'Estate Gap Cover (Integrated)', 'Plan value', 'R590,000.00', 'Benefit amount', 'Linked to your Capital Legacy will']
    .forEach(w => assert.ok(pg.indexOf(w) >= 0, 'the PDF prints ' + w));
  const a = LV.build(OV); check.settleAll(a); assert.ok(pdfPages(a).join('\n').indexOf(calc.LEGACY_LABEL) < 0, 'no plan: no card');
});

test('3.10.1 legacy: the Studio and the Presentation draw the same card; block 11 keeps its legacy line', () => {
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js');
  assert.ok(/function legacyCardHTML\(\)/.test(ui) && /data-legacy="1"/.test(ui), 'the Studio card');
  assert.ok(/function legacyView\(s\)/.test(pres) && /post = legacyView\(s\) \+ post/.test(pres), 'the Presentation card after the personal policies');
  assert.ok(/it\.key === 'legacy' \? vb\(p\)/.test(ui), 'nothing removed: block 11\'s legacy line still takes its document');
});

test('3.10.1 legacy: the PDF fit check passes with the Capital Legacy card (every string inside its page and cell)', () => {
  const fit = require('./helpers/pdf-fit.js'), s = withPlan(), r = fit(APP, s, window.OV);
  assert.ok(r.strings > 200, 'the check measured the PDF (' + r.strings + ' strings)');
  assert.deepStrictEqual(r.problems, [], 'nothing runs off its page or cell');
});
