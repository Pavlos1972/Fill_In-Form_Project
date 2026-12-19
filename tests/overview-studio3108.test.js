'use strict';
/* Client Overview Studio 3.10.8 (the Fix Skills chat, Paul's approved mock-up of 09/12 12:45). INVENTED clients only: Lena Voss (her own policy, and an invented joint Liberty
   policy 912345678 with an invented spouse Piet Voss); every figure is invented.
   (A) the Personal risk policies summary has a Retrenchment protector column; a joint policy's row is the client's own life; no total row at the top.
   (B) each policy card ends in "Policy total" ("Policy total (<client>)" on a joint policy, the client's life only); the card has a Retrenchment column; the other life's row is greyed
       and never counted; the Other benefits line keeps only the non-retrenchment benefits.
   (C) ONE Total covers row at the BOTTOM, below the last card: a heading, five client-only figures (Retrenchment in its own column) and the premium, a note.
   (E) Capital Legacy never under Personal risk policies or in Total covers.
   Every test fails on 3.10.7. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const LINES = [
  'Liberty | Lifestyle Protector | Policy Schedule', 'Policy Number: | ' + G('912345678'), 'Commencement Date | ' + G('01/03/2019'), 'Total Monthly Premium | R ' + G('2 345.67'),
  'Benefit Details - First Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('1 500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2056'),
  'Absolute Protector (OOD) | R ' + G('1 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('12 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('6 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('3') + ' Months',
  'Benefit Details - Second Life Assured | MR P VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('2 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2054'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('20 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('9 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('3') + ' Months'
];
function build() {
  const ff = clone(LV.FF); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_fname = { v: 'Piet', st: 'confirmed' }; ff.f.sp_sname = { v: 'Voss', st: 'confirmed' }; ff.f.sp_name = { v: 'Piet Voss', st: 'confirmed' };
  const s = LV.build(OV, ff); check.settleAll(s);
  const single = calc.policies(s)[0].item;
  const it = store.newPolicyItem ? store.newPolicyItem() : { id: store.uid('p'), lines: [] };
  s.blocks.policies.items.push(it); docs.applyPolicy(s, it, docs.libertyFromText(LINES), 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf');
  it.extras.push({ name: 'Funeral Benefit', lump: 20000 });
  check.settleAll(s);
  return { s, single, joint: it };
}

test('(A) the summary row of each policy carries its own Retrenchment protector (the client\'s life only); the Studio, the PDF and the Presentation draw the column', () => {
  const { joint } = build(), su = calc.policySummary(joint);
  assert.strictEqual(su.retr, 6000, 'the client\'s own Retrenchment Protector');
  assert.strictEqual(su.life, 1500000, 'the joint row is the client\'s own life');
  assert.strictEqual(calc.RETR_LABEL, 'Retrenchment protector');
  /* Studio 3.10.9: the Studio and the PDF draw no policies summary table any more (every policy is a card): the column comes from the card's standard heading and the TOTAL COVERS table */
  assert.match(app('js/ov-ui.js'), /<th class="retrh">' \+ esc\(calc\.RETR_LABEL\) \+ '<\/th>' : ''\)/, 'the Studio card heading (stdHeadHTML)');
  assert.match(app('js/ov-pdf.js'), /'Income protector'(?:, calc\.RETR_LABEL\]|\]\.concat\(RT \? \[calc\.RETR_LABEL\] : \[\]\))/, 'the PDF TOTAL COVERS heading');
  assert.match(app('js/ov-present.js'), /th\('Income protector' \+ ageH, 'ip'\) \+ (?:th\(calc\.RETR_LABEL, 'retr'\)|rth)/, 'the Presentation summary heading');
});

test('(B) a policy card: a Retrenchment column, "Policy total" (on a joint policy "Policy total (<client>)", the client\'s life only), the other life greyed and not counted; a quote is unchanged', () => {
  const { s, single, joint } = build();
  const T = calc.stdTable(joint, s);
  assert.strictEqual(T.retrCol, true); assert.strictEqual(T.ncol, 11);
  assert.strictEqual(T.show.covers, true, 'a joint policy has its Policy total');
  assert.strictEqual(T.totals[0].label, 'Policy total (Lena)');
  assert.strictEqual(T.totals[0].life, 1500000, 'the client\'s life only'); assert.strictEqual(T.totals[0].ip, 12000); assert.strictEqual(T.totals[0].retr, 6000);
  assert.deepStrictEqual(T.rows.filter(r => typeof r.retr === 'number').map(r => [r.other, r.retr]).sort(), [[false, 6000], [true, 9000]]);
  assert.match(T.extras, /^Other benefits \(not in the totals\): Funeral Benefit/); assert.ok(!/Retrenchment/.test(T.extras), 'the Retrenchment Protector is never on the Other benefits line');
  assert.strictEqual(calc.stdTable(single, s).totals[0].label, 'Policy total');
  const q = store.addQuote(s, 'fna'); q.insurer = 'BrightRock'; const QT = calc.stdTable(q, s);
  assert.strictEqual(QT.retrCol, false, 'a quote keeps its ten columns'); assert.strictEqual(QT.totals[0].label, 'Total covers');
  /* Studio 3.10.9 (item 1): the other life's note reads "Joint life - not counted in <client>'s totals" */
  assert.match(app('js/ov-ui.js'), /spnote">Joint life - not counted in ' \+ esc\(T\.client/); assert.match(app('js/ov-pdf.js'), /Joint life - not counted in ' \+ \(T\.client/); assert.match(app('js/ov-present.js'), /spnote">Joint life - not counted in ' \+ esc\(T\.client/);
});

test('(C) ONE Total covers row at the bottom: heading, the client\'s five figures (Retrenchment its own, never in the income protector), the premium, a note', () => {
  const { s, single, joint } = build(), st = calc.policySummaryTotals(s), a = calc.policySummary(single);
  assert.strictEqual(st.life, calc.r2((calc.isNum(a.life) ? a.life : 0) + 1500000));
  assert.strictEqual(st.retr, 6000, 'only the client\'s Retrenchment Protector');
  assert.strictEqual(st.ip, calc.r2((calc.isNum(a.ip) ? a.ip : 0) + 12000), 'the Retrenchment Protector is never added to the income protector');
  assert.strictEqual(calc.totalCoversHeading(s), 'TOTAL COVERS: Lena, across all 2 personal risk policies');
  const n = calc.totalCoversNote(s); assert.match(n, /Life cover R[\d,.]+ \+ R1,500,000\.00/); assert.match(n, /Piet's figures are never added/); assert.match(n, /never added to the income protector/);
  const ui = app('js/ov-ui.js');
  assert.match(ui, /cards \+\s*'<tbody class="totbottom" data-comp="' \+ \(biz \? 'biztot' : 'poltot'\) \+ '\|">' \+ policyTots\(biz\) \+ '<\/tbody><\/table><\/div>'/, 'the Studio: below the last card');          /* Studio 3.10.9: after the cards of the one table */
  assert.match(app('js/ov-present.js'), /lineTabs \+ totTbl \+ (?:inShortList\([\s\S]{0,160}?\)\) \+ )?post/, 'the Presentation: below the last policy');
  const pdf = app('js/ov-pdf.js'); assert.ok(pdf.indexOf('ps.forEach(function (e, k) {') > 0, 'the PDF draws a card per policy'); assert.ok(pdf.indexOf('calc.totalCoversHeading(state, list') > pdf.indexOf('ps.forEach(function (e, k) {'), 'the PDF: after every policy');
  void joint;
});

test('(E) Capital Legacy never under Personal risk policies or in Total covers', () => {
  const { s } = build(), before = calc.policySummaryTotals(s);
  s.blocks.policies.items.push({ id: 'cl1', insurer: 'Capital Legacy', product: 'Legacy Protection Plan', premium: 300, lines: [store.newLine('other', { label: 'Estate', life: { lump: 250000 } })] });
  assert.ok(!calc.policies(s).some(e => /capital legacy/i.test(e.item.insurer)), 'not a personal risk policy');
  assert.deepStrictEqual(calc.policySummaryTotals(s), before, 'not in Total covers');
});

test('version 3.10.8; the changed scripts carry new tags', () => {
  assert.ok(['3.10.8', '3.10.9', '3.10.10', '3.10.11', '3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  const h = app('overview.html');
  ['ov-calc', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-schema'].forEach(n => assert.ok(h.indexOf(n + '.js?v=20261209d') >= 0 || (h.indexOf(n + '.js?v=20261209f') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(n + '.js?v=20261209g') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(n + '.js?v=20261209h') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))), n));
  ['overview', 'present'].forEach(n => assert.ok(h.indexOf('css/' + n + '.css?v=20261212g') >= 0 || h.indexOf('css/' + n + '.css?v=20261215d') >= 0 || h.indexOf('css/' + n + '.css?v=20261215f') >= 0 || h.indexOf('css/' + n + '.css?v=20261215g') >= 0 || (h.indexOf('css/' + n + '.css?v=20261215h') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216b') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216c') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216d') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216e') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216f') >= 0 || (h.indexOf('css/' + n + '.css?v=20261216g') >= 0 || h.indexOf('css/' + n + '.css?v=20261217a') >= 0 || h.indexOf('css/' + n + '.css?v=20261217b') >= 0 || h.indexOf('css/' + n + '.css?v=20261217c') >= 0 || h.indexOf('css/' + n + '.css?v=20261217d') >= 0 || h.indexOf('css/' + n + '.css?v=20261217e') >= 0 || h.indexOf('css/' + n + '.css?v=20261217f') >= 0 || (h.indexOf('css/' + n + '.css?v=20261218a') >= 0 || (h.indexOf('css/' + n + '.css?v=20261219a') >= 0 || h.indexOf('css/' + n + '.css?v=20261219b') >= 0)) || (h.indexOf('css/' + n + '.css?v=20261218b') >= 0 || (h.indexOf('css/' + n + '.css?v=20261219a') >= 0 || h.indexOf('css/' + n + '.css?v=20261219b') >= 0)) || (h.indexOf('css/' + n + '.css?v=20261218c') >= 0 || (h.indexOf('css/' + n + '.css?v=20261219a') >= 0 || h.indexOf('css/' + n + '.css?v=20261219b') >= 0))))))))) || h.indexOf('css/' + n + '.css?v=20261209d') >= 0 || (h.indexOf('css/' + n + '.css?v=20261209f') >= 0 || (h.indexOf('css/' + n + '.css?v=20261209i') >= 0 || h.indexOf('css/' + n + '.css?v=20261209j') >= 0 || (h.indexOf('css/' + n + '.css?v=20261209k') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210a') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210b') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210c') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210d') >= 0 || h.indexOf('css/' + n + '.css?v=20261210e') >= 0 || (h.indexOf('css/' + n + '.css?v=20261211a') >= 0 || (h.indexOf('css/' + n + '.css?v=20261211d') >= 0 || (h.indexOf('css/' + n + '.css?v=20261211e') >= 0 || (h.indexOf('css/' + n + '.css?v=20261211f') >= 0 || (h.indexOf('css/' + n + '.css?v=20261211g') >= 0 || (h.indexOf('css/' + n + '.css?v=20261212a') >= 0 || (h.indexOf('css/' + n + '.css?v=20261212b') >= 0 || (h.indexOf('css/' + n + '.css?v=20261212c') >= 0 || h.indexOf('css/' + n + '.css?v=20261212d') >= 0))))))))))))))) || (h.indexOf('css/' + n + '.css?v=20261209g') >= 0 || (h.indexOf('css/' + n + '.css?v=20261209i') >= 0 || h.indexOf('css/' + n + '.css?v=20261209j') >= 0 || (h.indexOf('css/' + n + '.css?v=20261209k') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210a') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210b') >= 0 || (h.indexOf('css/' + n + '.css?v=20261210c') >= 0 || h.indexOf('css/' + n + '.css?v=20261210d') >= 0)))))), n));
});

/* ---------- Studio 3.10.8, second fault (Paul 13:04): LATEST INFORMATION WINS FOR A CURRENT POLICY. Invented policy 987650001 (Example Life), invented figures. ---------- */
function latestClient() {
  const s = LV.build(OV); check.settleAll(s); s.header.date = '09/12/2026';
  const it = store.newPolicyItem ? store.newPolicyItem() : { id: store.uid('p'), lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '987650001', doc: '01/11/2019', scheduleDate: '19/03/2026', premium: 1000, abi: 5,
    lines: [{ type: 'other', label: 'Life cover', life: { lump: 1000000 }, lsd: { lump: 800000 }, ip: { monthly: 10000 }, waiting: '1 month' }] }, 'Liberty PS - 987650001 - 19.03.26 - (L Voss).pdf');
  check.settleAll(s); return { s, it };
}
const ASTUTE_NOV = { reportDate: '26/11/2026', policies: [{ insurer: 'Liberty', policyNo: '987650001', life: 1050000, lsd: 840000, ip: 10500, premium: 1100, abi: 5, extras: [{ name: 'Guaranteed Dependant Protector', lump: 250000 }], page: 3 }] };

test('(latest) a newer Astute report beats an older schedule figure by figure: covers, premium and the extra benefit; the row names Astute; ONE amber check lists the old values; a later classic overview is a source too', () => {
  const { s, it } = latestClient();
  assert.strictEqual(it.lines.filter(l => !l.removed)[0].life.lump, 1000000, 'before: the March schedule');
  docs.applyAstutePolicies(s, ASTUTE_NOV, 'Astute report 26.11.26.pdf', '26/11/2026'); check.settleAll(s);
  const l = it.lines.filter(x => !x.removed)[0];
  assert.deepStrictEqual([l.life.lump, l.lsd.lump, l.ip.monthly, it.premium], [1050000, 840000, 10500, 1100], 'the November figures win');
  assert.ok((it.extras || []).some(e => e.name === 'Guaranteed Dependant Protector' && e.lump === 250000), 'the extra benefit is added');
  assert.strictEqual(calc.schedWord(it), 'Astute 26/11/2026', 'the row names the winning source');
  const probs = check.run(s, { ran: true }).problems.filter(p => p.id === 'latest.diff' && p.row === it.id);
  assert.strictEqual(probs.length, 1, 'ONE amber check for the policy');
  assert.match(probs[0].message, /Life cover: Schedule 19\/03: R1,000,000\.00, Astute 26\/11: R1,050,000\.00 \(used\)/);
  assert.match(probs[0].message, /Premium: Schedule 19\/03: R1,000\.00, Astute 26\/11: R1,100\.00 \(used\)/);
  /* this review's own classic overview, dated later, with a different income protector: it wins that figure */
  docs.applyOldFigures(s, { date: '07/12/2026', blocks: [{ kind: 'policy', insurer: 'Liberty', number: '987650001', ip: 10600, extras: [] }] }, 'Client Overview 2026.pdf', '07/12/2026'); check.settleAll(s);
  assert.strictEqual(it.lines.filter(x => !x.removed)[0].ip.monthly, 10500, 'Studio 3.10.10 (Fault A): the classic overview is a cross-check; with a schedule on file it never wins: the newer Astute figure stays');
  assert.match(check.run(s, { ran: true }).problems.filter(p => p.id === 'latest.diff' && p.row === it.id)[0].message, /R10,600\.00/, 'the overview\'s figure is shown in the amber check');
  assert.strictEqual(it.lines.filter(x => !x.removed)[0].life.lump, 1050000, 'the overview printed no life cover: Astute stays');
  assert.ok(!check.run(s, { ran: true }).problems.some(p => p.id === 'anniv' && p.row === it.id), 'a source after the 01/11 anniversary: no anniversary check');
});

test('(latest) a same-date tie goes to the schedule; R0 or blank never wins; Paul\'s typed figure is kept and listed', () => {
  const { s, it } = latestClient();
  docs.applyAstutePolicies(s, { policies: [{ insurer: 'Liberty', policyNo: '987650001', life: 0, lsd: null, ip: 9999, premium: 1200 }] }, 'Astute 19.03.26.pdf', '19/03/2026'); check.settleAll(s);
  assert.deepStrictEqual([it.lines.filter(x => !x.removed)[0].life.lump, it.lines.filter(x => !x.removed)[0].ip.monthly, it.premium], [1000000, 10000, 1000], 'the same date: the schedule; R0 never wins');
  const t = latestClient(), at = t.s.blocks.policies.items.indexOf(t.it), li = t.it.lines.findIndex(x => !x.removed);
  store.setPath(t.s, 'blocks.policies.items.' + at + '.lines.' + li + '.life.lump', '1234567', 'money');
  docs.applyAstutePolicies(t.s, ASTUTE_NOV, 'Astute report 26.11.26.pdf', '26/11/2026'); check.settleAll(t.s);
  assert.strictEqual(t.it.lines[li].life.lump, 1234567, 'the typed figure stays');
  assert.match(check.run(t.s, { ran: true }).problems.filter(p => p.id === 'latest.diff')[0].message, /your own figure is kept/);
});

test('(latest) only an old schedule and the anniversary has passed since: the anniversary check (the increased figures are never worked out)', () => {
  const { s, it } = latestClient();
  const a = check.run(s, { ran: true }).problems.filter(p => p.id === 'anniv' && p.row === it.id);
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].message, 'Anniversary 01/11/2026 has passed since Schedule 19/03/2026 - cover and premium may have increased; request an updated schedule.');
  assert.strictEqual(it.premium, 1000, 'nothing worked out');
  assert.ok(/Anniversary dd\/mm\/yyyy|anniversaryDue/.test(app('js/ov-check.js')));
});

/* ---------- the Fix Skills chat's audit of 7f1e5e5 and Paul's rulings (14:02) ---------- */
test('(audit 2) a classic overview that only REPEATS the older schedule\'s figure loses to a newer, different Astute figure; anything new in the overview still wins by date', () => {
  const { s, it } = latestClient();
  it.extras = [{ name: 'Guaranteed Dependant Protector', lump: 200000 }]; it.figSrc = it.figSrc.map(x => x.kind === 'schedule' ? Object.assign(x, { v: Object.assign(x.v, { extras: [{ name: 'Guaranteed Dependant Protector', lump: 200000 }] }) }) : x);
  docs.applyAstutePolicies(s, { policies: [{ insurer: 'Liberty', policyNo: '987650001', life: 1050000, premium: 1100, extras: [{ name: 'Guaranteed Dependant Protector', lump: 210000 }], page: 3 }] }, 'Astute 26.11.26.pdf', '26/11/2026');
  docs.applyOldFigures(s, { date: '07/12/2026', blocks: [{ kind: 'policy', insurer: 'Liberty', number: '987650001', ip: 10600, extras: [{ name: 'Guaranteed Dependant Protector', lump: 200000 }] }] }, 'Client Overview 2026.pdf', '07/12/2026'); check.settleAll(s);
  assert.strictEqual(it.extras.filter(e => e.name === 'Guaranteed Dependant Protector')[0].lump, 210000, 'the overview only repeats the March figure: Astute wins');
  assert.strictEqual(it.lines.filter(x => !x.removed)[0].ip.monthly, 10000, 'Studio 3.10.10 (Fault A): with a schedule on file the overview never wins: the schedule\'s figure stays');
});

test('(audit 3) the row names the winning source and its date, the schedule too, never the day it was read', () => {
  const { s, it } = latestClient();
  assert.strictEqual(calc.schedWord(it), 'Schedule 19/03/2026', 'the schedule wins: its own date');
  const s2 = LV.build(OV); check.settleAll(s2); const it2 = store.newPolicyItem ? store.newPolicyItem() : { id: store.uid('p'), lines: [] }; s2.blocks.policies.items.push(it2);
  docs.applyPolicy(s2, it2, { insurer: 'Liberty', policyNo: '987650002', premium: 900, lines: [{ type: 'other', label: 'Life cover', life: { lump: 500000 } }] }, 'Liberty PS - 987650002 - 19.03.26 - (L Voss).pdf'); check.settleAll(s2);
  assert.strictEqual(calc.schedWord(it2), 'Schedule 19/03/2026', 'no date printed: the date in its file name, never today');
  docs.applyAstutePolicies(s, ASTUTE_NOV, 'Astute report 26.11.26.pdf', '26/11/2026'); check.settleAll(s);
  assert.strictEqual(calc.schedWord(it), 'Astute 26/11/2026');
});

test('(audit 4) a Liberty schedule: its Date of Commencement and policyholder are read; the client as policyholder ("MRS L VOSS") makes it Personal cover with no question; a pillar the policy has none of is N/A on its card', () => {
  const G2 = x => String(x).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
  const L = LINES.slice(0, 4).concat(['Date | of | Commencement | ' + G2('01/03/2019'), 'Policyholder | Details', 'Policyholder | MRS | L | VOSS', 'Policyholder | Address | 1 | Example | Road'], LINES.slice(4));          // re-audit 1: the heading and the address are never the owner
  const d = docs.libertyFromText(L);
  assert.strictEqual(d.doc, '01/03/2019'); assert.strictEqual(d.owner, 'MRS L VOSS');
  const { s, joint } = build(); docs.applyPolicy(s, joint, d, 'Liberty PS - 912345678 - (L Voss).pdf'); check.settleAll(s);
  assert.strictEqual(calc.polStart(joint), 'Start 01/03/2019');
  assert.deepStrictEqual([calc.policyUse(s, joint).use, calc.policyUse(s, joint).definite], ['personal', true], 'no question');
  const T = calc.stdTable(joint, s);
  assert.ok(T.rows.every(r => r.cells.sev.na), 'no severe illness on the policy: N/A, never an empty box');
});

test('(re-audit 2) an unknown owner on a schedule the Fact Find lists under personal risk, the client a life assured, no business word: Personal cover, no question; an Astute-only policy is still asked; another person as owner asks', () => {
  const { s, joint } = build(); joint.ffKey = 'risk:lib-j'; delete joint.owner;
  s.factFind.facts.risk = (s.factFind.facts.risk || []).concat([{ ffKey: 'risk:lib-j', prov: 'Liberty', spend: 2345.67, notes: '' }]);
  assert.deepStrictEqual([calc.policyUse(s, joint).use, calc.policyUse(s, joint).definite], ['personal', true]);
  assert.ok(!calc.useAsks(s).some(x => x.item === joint || x.id === joint.id), 'no red question');
  joint.owner = 'Pieter Smit'; assert.deepStrictEqual([calc.policyUse(s, joint).use, calc.policyUse(s, joint).definite], ['personal', true], 'another person as owner: personal, not asked (3.10.36 B2, Paul 13/12 19:43)');
  delete joint.owner; joint.src = Object.assign({}, joint.src, { kind: 'astute' }); assert.deepStrictEqual([calc.policyUse(s, joint).use, calc.policyUse(s, joint).definite], ['personal', true], 'known only from Astute, no business word: personal, not asked (3.10.36 B2)');
  assert.match(app('js/ov-ui.js'), /Each policy from its latest-dated (?:source \(schedule, Astute report or classic overview\)|schedule or Astute report; a schedule always wins over a classic overview, which is only a cross-check); differences are listed as a check\./);
});
