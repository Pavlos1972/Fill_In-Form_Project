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
  assert.match(app('js/ov-ui.js'), /<th class="retrh">' \+ esc\(calc\.RETR_LABEL\) \+ '<\/th><th>Waiting period<\/th>/, 'the Studio summary heading');
  assert.match(app('js/ov-pdf.js'), /'Income protector' \+ age, calc\.RETR_LABEL, 'Waiting period'/, 'the PDF summary heading');
  assert.match(app('js/ov-present.js'), /th\('Income protector' \+ ageH, 'ip'\) \+ th\(calc\.RETR_LABEL, 'retr'\)/, 'the Presentation summary heading');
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
  assert.match(app('js/ov-ui.js'), /spnote">spouse, not counted/); assert.match(app('js/ov-pdf.js'), /spouse, not counted/); assert.match(app('js/ov-present.js'), /spnote">spouse, not counted/);
});

test('(C) ONE Total covers row at the bottom: heading, the client\'s five figures (Retrenchment its own, never in the income protector), the premium, a note', () => {
  const { s, single, joint } = build(), st = calc.policySummaryTotals(s), a = calc.policySummary(single);
  assert.strictEqual(st.life, calc.r2((calc.isNum(a.life) ? a.life : 0) + 1500000));
  assert.strictEqual(st.retr, 6000, 'only the client\'s Retrenchment Protector');
  assert.strictEqual(st.ip, calc.r2((calc.isNum(a.ip) ? a.ip : 0) + 12000), 'the Retrenchment Protector is never added to the income protector');
  assert.strictEqual(calc.totalCoversHeading(s), 'TOTAL COVERS: Lena, across all 2 personal risk policies');
  const n = calc.totalCoversNote(s); assert.match(n, /Life cover R[\d,.]+ \+ R1,500,000\.00/); assert.match(n, /Piet's figures are never added/); assert.match(n, /never added to the income protector/);
  const ui = app('js/ov-ui.js');
  assert.match(ui, /dtl \+ '<tbody class="totbottom" data-comp="' \+ \(biz \? 'biztot' : 'poltot'\) \+ '\|">' \+ policyTots\(biz\) \+ '<\/tbody><\/table><\/div>'/, 'the Studio: below the last card');
  assert.match(app('js/ov-present.js'), /lineTabs \+ totTbl \+ post/, 'the Presentation: below the last policy');
  const pdf = app('js/ov-pdf.js'); assert.ok(pdf.indexOf('calc.totalCoversHeading(state, list') > pdf.indexOf('ps.forEach(function (e) {\n      var lines = calc.activeLines(e.item)'), 'the PDF: after every policy');
  void joint;
});

test('(E) Capital Legacy never under Personal risk policies or in Total covers', () => {
  const { s } = build(), before = calc.policySummaryTotals(s);
  s.blocks.policies.items.push({ id: 'cl1', insurer: 'Capital Legacy', product: 'Legacy Protection Plan', premium: 300, lines: [store.newLine('other', { label: 'Estate', life: { lump: 250000 } })] });
  assert.ok(!calc.policies(s).some(e => /capital legacy/i.test(e.item.insurer)), 'not a personal risk policy');
  assert.deepStrictEqual(calc.policySummaryTotals(s), before, 'not in Total covers');
});

test('version 3.10.8; the changed scripts carry new tags', () => {
  assert.strictEqual(schema.pageVersion, '3.10.8');
  const h = app('overview.html');
  ['ov-calc', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-schema'].forEach(n => assert.ok(h.indexOf(n + '.js?v=20261209d') >= 0, n));
  ['overview', 'present'].forEach(n => assert.ok(h.indexOf('css/' + n + '.css?v=20261209d') >= 0, n));
});
