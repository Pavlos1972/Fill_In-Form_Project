'use strict';
/* Client Overview Studio 3.10.5 (Paul 08/12 18:30 to 18:44, relayed by the Fix Skills chat). INVENTED client Lena Voss, invented banks, numbers and figures only.
   Every point of the night has its own test so it stays fixed: (1) and (1a) a debt's Monthly instalment from the Fact Find, then the classic overview, never the quote;
   (2) and (2a) the Capital Legacy plan only under Medical aid, will & short-term, with its schedule; (3) and (3a) one Total covers row of the client's own lines, the joint policy kept;
   (4) BrightRock cession confirmation letters. Every test fails on a4e7fec (3.10.4). */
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

let pages = [[]];
function recDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties', 'circle', 'setLineDashPattern', 'save', 'setPage', 'triangle', 'ellipse'].forEach(m => { doc[m] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.getTextWidth = s => String(s).length * 1.5;
  doc.getNumberOfPages = () => pages.length;
  doc.output = () => '';
  doc.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 }, getNumberOfPages: () => pages.length };
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => {
    const cell = c => (c && typeof c === 'object' ? (c.content || (c.ov && [c.ov.pol, c.ov.monthly, c.ov.label].concat(c.ov.protector ? [calc.cessionPDF(c.ov.cede)] : []).filter(Boolean).join(' ')) || '') : c);
    [].concat(o.head || [], o.body || []).forEach(r => (Array.isArray(r) ? r : []).forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c)))));
    doc.lastAutoTable.finalY = 100; return doc;
  };
  return doc;
}
global.window = global.window || global;
window.FF = { util, logo: { data: '', w: 1, h: 1 } }; window.OV = { schema, calc, store, check, docs };
window.jspdf = { jsPDF: function () { return recDoc(); } };
require(APP + '/js/ov-pdf.js');
const pdfPages = s => { window.OV.pdf.build(s); return pages.map(p => p.join('\n')); };

const pol = s => s.blocks.policies.items.filter(i => i.policyNo === LV.POLICY)[0];
const red = s => calc.allQuotes(s).filter(q => q.number === LV.CP.reduced)[0];
const debtOf = (x, name) => x.lines.filter(l => l.type === 'debt' && !l.removed && (!name || l.debt === name))[0];

/* ---------- (1) the Monthly instalment is the Fact Find's, every debt line, every quote ---------- */
const FIVE = [['House - Ridgeway', 'Absa', 1250000, 6200], ['Car - Polo', 'Wesbank', 320000, 3100], ['Card - Gold', 'Capitec', 60000, 900], ['Loan - Personal', 'Nedbank', 150000, 2450], ['Flat - Seapoint', 'Standard Bank', 980000, 5300]];
function fiveJoint() {
  const ff = clone(LV.FF);
  ff.l.debts = FIVE.map(d => ({ d: { type: 'Home loan', prov: d[1], desc: d[0], bal: 'R ' + d[2], inst: 'R ' + d[3], sinst: 'R ' + d[3], term: '240 months', payer: 'Joint' } }));
  const s = LV.build(OV, ff), q = red(s);
  q.lines = q.lines.filter(l => l.type !== 'debt').concat(FIVE.map((d, i) => store.newLine('debt', { debt: d[0], bank: d[1], term: '240 months', abi: 0,
    life: { lump: d[2], monthly: i === 4 ? 0 : 999 }, lsd: { lump: d[2], monthly: i === 4 ? 0 : 999 }, ip: { monthly: i === 4 ? 0 : 999 } })));          // the quote's own figures there are its instalment COVER (the fifth prints R0 recover-from cover)
  check.settleAll(s);
  return { s, q };
}
test('(1) five Joint debts with equal halves and a reduced quote whose fifth debt prints R0 recover-from cover: every Monthly instalment box shows the client\'s Fact Find share', () => {
  const { s, q } = fiveJoint();
  FIVE.forEach(d => {
    const l = debtOf(q, d[0]); assert.ok(l, d[0]);
    assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), d[3], d[0] + ': life cover Monthly instalment = the client\'s share');
    assert.strictEqual(calc.lineVal(l, 'lsd', 'monthly'), d[3], d[0] + ': lump sum disability Monthly instalment = the client\'s share');
    assert.strictEqual(l.oldsrc['life.monthly'].kind, 'factfind-json');
  });
  const msg = check.run(s, { ran: true }).problems.map(p => p.message + ' ' + p.short).join(' | ');
  assert.ok(!/instalment cover|covers an instalment/i.test(msg), 'the 3.10.4 note is gone: ' + msg);
  const row = calc.stdTable(q, s).rows.filter(r => r.line && r.line.debt === FIVE[4][0])[0];
  assert.strictEqual(row.payNote, '50% of instalment paid by spouse', 'equal halves keep Paul\'s note');
});
/* Studio 3.10.24 (item 1, Paul 12/12 14:53): the POLICY is taken out: a current schedule's instalment comes from the documents of its time (classic overview, then an older Fact Find), never the current Fact Find */
test('(1, as narrowed by Studio 3.10.24 item 1) the Fact Find always replaces the quote\'s figure on every servicing quote, never on the policy schedule; a debt the Fact Find does not have keeps its amber check', () => {
  const s = LV.build(OV); s.factFind.facts.debts[0].inst = 7100;
  [pol(s)].concat(calc.allQuotes(s)).forEach(x => { const l = debtOf(x); l.life.monthly = 12400; l.lsd.monthly = 12400; });
  check.settleAll(s);
  calc.allQuotes(s).forEach(x => assert.strictEqual(calc.lineVal(debtOf(x), 'life', 'monthly'), 7100, calc.nameNo(x.insurer, x.policyNo || x.number)));
  assert.strictEqual(calc.lineVal(debtOf(pol(s)), 'life', 'monthly'), 12400, 'the schedule: never the current Fact Find\'s');
  const q = red(s); q.lines.push(store.newLine('debt', { debt: 'Boat - Marina', bank: 'Investec', life: { lump: 200000, monthly: 2500 }, lsd: { lump: 200000, monthly: 2500 }, ip: { monthly: 2500 } }));
  check.settleAll(s);
  assert.strictEqual(calc.lineVal(debtOf(q, 'Boat - Marina'), 'life', 'monthly'), 2500, 'no Fact Find debt: nothing to replace it with');
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'quote.debts' && /Boat - Marina is in the quote, not in the Fact Find/.test(p.message)), 'its amber check stays');
});

/* ---------- (1a) the classic overview is the second reference ---------- */
const ovFor = inst => ({ date: '04/12/2026', blocks: [{ kind: 'policy', number: LV.POLICY, debts: [{ name: 'House - Ridgeway', bank: 'Absa', instalment: inst }] }] });
/* Studio 3.10.24 (item 1): on a policy schedule the classic overview (a document of its time) is the instalment, never compared with the current Fact Find */
test('(1a, as changed by Studio 3.10.24 item 1) a policy schedule\'s instalment is the classic overview\'s, equal to the Fact Find or not, and no check compares it with the current Fact Find', () => {
  let s = LV.build(OV); check.settleAll(s); const ffInst = s.factFind.facts.debts[0].inst;
  docs.applyOldFigures(s, ovFor(ffInst), 'WR Overview - 04.12.26 - (Voss, Lena).pdf', '04/12/2026'); check.settleAll(s);
  assert.ok(!check.run(s, { ran: true }).problems.some(p => p.id === 'debt.inst'), 'equal: no check');
  s = LV.build(OV); check.settleAll(s);
  docs.applyOldFigures(s, ovFor(ffInst + 750), 'WR Overview - 04.12.26 - (Voss, Lena).pdf', '04/12/2026'); check.settleAll(s);
  const l = debtOf(pol(s)); assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), ffInst + 750, 'the classic overview\'s figure shows');
  assert.match(l.oldsrc['life.monthly'].file, /WR Overview - 04\.12\.26/);
  assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'debt.inst' && x.line === l.id), 'no comparison with the current Fact Find');
});
test('(1a) the Fact Find has no figure for that debt: the classic overview\'s fills the box (amber, with its source), never the quote\'s', () => {
  const s = LV.build(OV); s.factFind.facts.debts[0].inst = null; const l = debtOf(pol(s)); l.life.monthly = 12400; l.lsd.monthly = 12400; check.settleAll(s);
  docs.applyOldFigures(s, ovFor(11800), 'WR Overview - 04.12.26 - (Voss, Lena).pdf', '04/12/2026');
  assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), 11800); assert.strictEqual(calc.lineVal(l, 'lsd', 'monthly'), 11800);
  assert.match(l.oldsrc['life.monthly'].file, /WR Overview/); assert.strictEqual(l.st, 'verify');
});

/* ---------- (2) and (2a) the Capital Legacy plan lives only under Medical aid, will & short-term ---------- */
const PLAN = { insurer: 'Capital Legacy', product: 'Legacy Protection Plan', policyNo: 'PN90001234', doc: '01/03/2023', premium: 412.5, scheduleDate: '05/02/2026', underwriter: 'Guardrisk Life',
  plan: [{ name: 'Fee Indemnification', pct: 3.5, amount: 120000 }, { name: 'Immediate Liquidity', amount: 50000 }, { name: 'Estate Overheads Protector', amount: 30000 }, { name: 'Estate Gap Cover (Integrated)', amount: 390000 }], planValue: 590000 };
function withPlan() { const s = LV.build(OV), it = s.blocks.other.items.filter(i => i.key === 'legacy')[0]; docs.applyOther(s, it, clone(PLAN), 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf'); check.settleAll(s); return { s, it }; }
test('(2) the Capital Legacy plan is printed on the Medical aid, will & short-term page and NOT on Personal risk policies (PDF); never in a total', () => {
  const { s } = withPlan(), pg = pdfPages(s);
  const polPage = pg.filter(p => /Personal risk policies/.test(p))[0] || '', othPage = pg.filter(p => /Medical aid, will/.test(p) && /Item/.test(p))[0] || '';
  assert.ok(polPage, 'the policies page'); assert.ok(othPage, 'the Medical aid, will & short-term page');
  assert.ok(polPage.indexOf(calc.LEGACY_LABEL) < 0 && polPage.indexOf('Capital Legacy plan below') < 0, 'nothing of the plan under Personal risk policies');
  ['PN90001234', 'Fee Indemnification (3.5%)', 'Immediate Liquidity', 'Estate Overheads Protector', 'Estate Gap Cover (Integrated)', 'Plan value', 'R590,000.00', 'Not part of your cover totals'].forEach(w => assert.ok(othPage.indexOf(w) >= 0, 'beside the Will: ' + w));
  const st = calc.policySummaryTotals(s); assert.ok(!Object.values(st).some(v => v === 590000 || v === 120000), 'never in a total');
});
test('(2) the Studio and the Presentation draw the card beside the Will, never on the policies page or a policies sub-tab', () => {
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js');
  const pb = ui.slice(ui.indexOf('function policiesBlock('), ui.indexOf('\n  }\n', ui.indexOf('function policiesBlock(')));
  const ob = ui.slice(ui.indexOf('function otherBlock('), ui.indexOf('\n  }\n', ui.indexOf('function otherBlock(')));
  assert.ok(!/legacyCardHTML/.test(pb) && /legacyCardHTML\(\)/.test(ob), 'Studio: the card under Medical aid, will & short-term');
  assert.ok(!/LEGACY_TOTAL_NOTE/.test(ui.slice(ui.indexOf('function policyTots('), ui.indexOf('function legacyCardHTML('))), 'no word about it under the policies Total row');
  const pv = pres.slice(pres.indexOf('function policiesView('), pres.indexOf('function legacyView('));
  assert.ok(!/legacyView\(/.test(pv) && !/out\.push\('legacy'\)/.test(pres), 'Presentation: no card and no Capital Legacy sub-tab under Your risk policy');
  assert.ok(/'<\/div>' \+ legacyView\(state\(\)\)/.test(pres.slice(pres.indexOf('function otherView('))), 'Presentation: the card on the Medical aid, will & short-term page');
});
test('(2a) the Legacy protection plan row keeps Upload policy schedule, View policy schedule and Remove policy schedule (with Undo); nothing of the card is lost', () => {
  const ui = app('js/ov-ui.js'), card = ui.slice(ui.indexOf('function legacyCardHTML('), ui.indexOf('\n  }\n', ui.indexOf('function legacyCardHTML(')));
  assert.ok(/data-upi="' \+ p \+ '\|other">Upload policy schedule/.test(card) && /vb\(p\)/.test(card) && /data-delsched/.test(card), 'Upload, View and Remove on the card');
  ['legben', 'Plan value', 'legfacts', 'LEGACY_WILL', 'LEGACY_NOT_COUNTED'].forEach(w => assert.ok(card.indexOf(w) >= 0, 'kept: ' + w));
  const { s, it } = withPlan(), p = 'blocks.other.items.' + s.blocks.other.items.indexOf(it);
  const snap = store.removeSchedule(s, p); assert.ok(snap, 'the legacy plan\'s schedule can be removed');
  assert.ok(!it.plan && it.noSchedule && it.policyNo === 'PN90001234', 'the figures go, the row stays');
  assert.ok(store.restoreSchedule(s, p, snap) && it.plan && it.plan.planValue === 590000, 'Undo puts it back');
});

/* ---------- (3) and (3a) one Total covers row of the client's own lines; the joint policy stays as it is ---------- */
test('(3) one Total covers row under the policy summary on the screen, the PDF and the Presentation', () => {
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/'Total business cover' : (?:'Total covers'|calc\.TOTAL_COVERS)/.test(app(f)), f));
  const { s } = withPlan(); assert.ok(pdfPages(s).some(p => /Personal risk policies/.test(p) && /Total covers/.test(p)), 'the PDF prints Total covers under the summary');
});
test('(3a) a joint policy stays under Personal risk policies with both lives; the Total covers row counts only this overview\'s own life', () => {
  const s = LV.build(OV); check.settleAll(s); const p = pol(s), before = calc.policySummaryTotals(s);
  p.joint = { self: 'Lena Voss', other: 'Max Voss', premium: 'one' };
  p.lines.push(store.newLine('other', { label: 'Life cover - Max Voss', assured: 'other', life: { lump: 3000000 }, lsd: { lump: 2000000 }, sev: { lump: 400000 }, ip: { monthly: 25000 } }));
  p.extras = [{ name: 'Retrenchment Protector', monthly: 1200, period: '12 months' }];
  check.settleAll(s);
  assert.ok(calc.policies(s).some(e => e.item === p), 'the joint policy stays under Personal risk policies');
  const T = calc.stdTable(p, s); assert.ok(T.rows.some(r => r.other), 'its table still shows the other life\'s amounts');
  const after = calc.policySummaryTotals(s); ['life', 'sev', 'lsd', 'ip'].forEach(k => assert.deepStrictEqual(after[k], before[k], k + ': the other life and the Capital Legacy plan are never in Total covers'));
  assert.strictEqual(after.retr, 1200, 'Studio 3.10.8 (Paul 09/12 12:38): the client\'s own Retrenchment Protector is in Total covers, in its own column');
});

/* ---------- (4) BrightRock cession confirmation letters ---------- */
const LETTER = 'BrightRock\n8 December 2026\nDear Ms L Voss\nOur service request number: 55501234\nBond/Loan account number: 3000 1234 56\nCession confirmation\nWe confirm that the policy below has been ceded (partial cession) to Absa Bank Limited.\n' +
  'The amounts ceded are R88 000.00 (2.46%) of Permanent disability benefit and R3 000 of Temporary benefit.\nThis policy covers: Ms L Voss\nPolicy number ' + LV.POLICY + '\nPolicy owner: Ms L Voss\nPurpose: Bond\nStart date: 01/02/2021';
const LFILE = 'Cession confirmation letter - Lena Voss - ' + LV.POLICY + ' - 55501234.pdf';
test('(4a) a cession letter is read on this computer from its text: date, bank, account, service request, policy number, partial, each benefit with its amount', () => {
  const d = docs.cessionFromText(LETTER);
  assert.deepStrictEqual({ date: d.date, bank: d.bank, account: d.account, srn: d.srn, policyNo: d.policyNo, kind: d.kind }, { date: '08/12/2026', bank: 'Absa Bank Limited', account: '3000123456', srn: '55501234', policyNo: LV.POLICY, kind: 'partial' });
  assert.deepStrictEqual(d.benefits.map(b => [b.name, b.amount, b.pct]), [['Permanent disability', 88000, 2.46], ['Temporary', 3000, null]]);
  assert.strictEqual(docs.cessionFromText('A policy schedule with no such words.'), null);
  assert.ok(docs.isCessionName(LFILE) && !docs.isCessionName('BR Personal Covers - Policy Schedule.pdf'));
});
/* the Fix Skills chat's test on the real letter (8aa9f72 read it wrong): the exact shape OV.view.pdfLines gives (invented values) */
const REAL_LINES = ['26 November 2026', 'Our service request number: | 123456789', 'Bond/Loan account number: | DC987654321', 'Dear Lena',
  'We hereby note that we have received a copy of the | Cession of Assurance/Insurance policy', 'contract/form | between | Lena Voss | and The Standard Bank of South Africa Limited', 'We confirm the following:',
  '• | That according to the | contract/form , | this is a partial cession and | R 7 7 000.00 ( 1. 23 %) of', 'Permanent disability | benefit | and R2 000 of Temporary benefit of the policy referenced in',
  'this letter , has been ceded to | The Standard Bank of South Africa Limited .', 'Kind regards', 'BrightRock', 'Policy Services', 'Tel 0860 000 000', 'Page 1',
  'This policy covers: | Policy number', 'Lena Voss | 700111222', 'Policy owner | Lena Voss', 'Purpose for this cover | Personal | Cover', 'Your policy starts on | 1 November 2026'];
test('(4a) the real letter read as the page\'s lines of cells: values in the next cell, the policy number on the line after its label, spaced digits, a benefit name over two lines, the bank as printed', () => {
  const d = docs.cessionFromText(REAL_LINES);
  assert.deepStrictEqual({ date: d.date, srn: d.srn, account: d.account, policyNo: d.policyNo, bank: d.bank, kind: d.kind }, { date: '26/11/2026', srn: '123456789', account: 'DC987654321', policyNo: '700111222', bank: 'The Standard Bank of South Africa Limited', kind: 'partial' });
  assert.deepStrictEqual(d.benefits.map(b => [b.name, b.amount, b.pct]), [['Permanent disability', 77000, 1.23], ['Temporary', 2000, null]]);
  assert.ok(calc.sameBank(d.bank, 'Standard Bank'), 'matched to a debt line whose bank is written Standard Bank');
});
test('(1, the Fix Skills chat\'s test) a debt instalment from the Fact Find is not listed in Checks; one in neither the Fact Find nor the classic overview is', () => {
  const s = LV.build(OV); check.settleAll(s);
  const P = check.run(s, { ran: true }).problems;
  assert.ok(!P.some(p => p.id === 'src.note' && /monthly instalment/.test(p.message)), 'no "figures taken from the current Fact Find" line for a debt instalment');
  s.factFind.facts.debts[0].inst = null; const l = debtOf(pol(s)); delete l.oldsrc; l.life.monthly = null; l.lsd.monthly = null; check.settleAll(s);
  /* Studio 3.10.24 (item 1): on a policy schedule the wording names the documents of its time (the current Fact Find is never its source); a quote keeps the old wording */
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'debt.inst' && p.line === l.id && /not in the classic overview or an older Fact Find/.test(p.message)), 'neither has it: one amber check');
  const q = red(s), ql = debtOf(q); delete ql.oldsrc; ql.life.monthly = null; ql.lsd.monthly = null; check.settleAll(s);
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'debt.inst' && p.line === ql.id && /not in the Fact Find or the classic overview/.test(p.message)), 'a quote: the old wording');
});
test('(4a, b) attached by the policy NUMBER to the debt line whose bank matches; the red note becomes a green "Ceded to <bank> · date" that opens the letter; no letter: "To be ceded to <bank>"', () => {
  const s = LV.build(OV); check.settleAll(s); const p = pol(s), l = debtOf(p);
  l.bank = 'Absa';
  let cell = calc.stdTable(p, s).rows.filter(r => r.line === l)[0].cells.ip;
  assert.deepStrictEqual([cell.cede.done, cell.cede.text], [false, 'To be ceded to Absa'], 'no letter yet: red, naming the bank');
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'cession.missing' && x.line === l.id), 'a line to be ceded with no letter: amber');
  const r = docs.applyCession(s, docs.cessionFromText(LETTER), LFILE);
  assert.ok(r.item === p && r.line === l, 'attached to the policy and the debt line');
  cell = calc.stdTable(p, s).rows.filter(x => x.line === l)[0].cells.ip;
  assert.deepStrictEqual([cell.cede.done, cell.cede.text, cell.cede.at], [true, 'Ceded to Absa Bank Limited · 08/12/2026', 0]);
  assert.strictEqual(calc.cessionPDF(cell.cede), 'Ceded to Absa Bank Limited (08/12/2026)', 'the PDF words');
  assert.ok(!check.run(s, { ran: true }).problems.some(x => /^cession\./.test(x.id)), 'nothing left to check');
  const q = red(s); const qc = calc.stdTable(q, s).rows.filter(x => x.line && x.line.type === 'debt')[0].cells.ip;
  assert.strictEqual(qc.cede.done, false, 'a quote is never ceded by a policy\'s letter');
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js'), view = app('js/ov-view.js');
  assert.ok(/cedeBadge\(cell\.cede, p, 'studio'\)/.test(ui) && /\.cessions\.' \+ cell\.cede\.at/.test(pres) && /\\.cessions\\.\(\\d\+\)/.test(view), 'the badge opens the letter in the viewer (screen and Presentation)');
});
test('(4c) "Cession letters (n)" beside View policy schedule only when the policy has one, each row its letter (bank, account, benefits and amounts, date)', () => {
  const s = LV.build(OV); check.settleAll(s); const p = pol(s); debtOf(p).bank = 'Absa';
  docs.applyCession(s, docs.cessionFromText(LETTER), LFILE);
  assert.strictEqual(calc.cessionLine(p.cessions[0]), 'Absa Bank Limited · account 3000123456 · partial cession · R88,000.00 (2.46%) of Permanent disability and R3,000.00 of Temporary · 08/12/2026');
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js'), view = app('js/ov-view.js');
  assert.ok(/Cession letters \(' \+ L\.length \+ '\)/.test(view) && /if \(!L\.length\) return ''/.test(view), 'only with one or more letters');
  assert.ok(/vb\(p\)\)? \+[^\n]*?\(OV\.view && OV\.view\.cessionList \? OV\.view\.cessionList\(state, p, it, 'studio'\)/.test(ui) && /cessionList\(s, idxOf\('policies', 'items', it\), it, 'pres'\)/.test(pres), 'beside View policy schedule, on the screen and in the Presentation');
});
test('(4d) amber checks: the bank or the ceded amount does not match the debt line; the letter\'s policy is not on this overview', () => {
  let s = LV.build(OV); check.settleAll(s); debtOf(pol(s)).bank = 'Nedbank';
  docs.applyCession(s, docs.cessionFromText(LETTER), LFILE);
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'cession.match' && /its bank \(Absa Bank Limited\) does not match/.test(x.message)), 'the bank does not match');
  s = LV.build(OV); check.settleAll(s); const l = debtOf(pol(s)); l.bank = 'Absa'; l.lsd.lump = 50000;
  docs.applyCession(s, docs.cessionFromText(LETTER), LFILE);
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'cession.match' && /does not fit the cover/.test(x.message) && x.line === l.id), 'the amount ceded is more than the line\'s cover');
  s = LV.build(OV); check.settleAll(s);
  const r = docs.applyCession(s, docs.cessionFromText(LETTER.replace('Policy number ' + LV.POLICY, 'Policy number 700999888')), 'Cession confirmation letter - Lena Voss - 700999888 - 1.pdf');
  assert.ok(r.loose && check.run(s, { ran: true }).problems.some(x => x.id === 'cession.loose' && /700999888/.test(x.message)), 'a letter of a policy not on this overview');
  assert.ok(!r.item, 'never attached by a name alone');
});
test('(4a) Load picks up every cession letter in a policy folder and its sub-folders (folders.js), and reads them after the policies (ov-ui.js)', () => {
  const f = app('js/folders.js'), ui = app('js/ov-ui.js');
  assert.ok(/CESSION_NAME = \/cession\/i/.test(f) && /async function lookC\(/.test(f) && /g\.cessions\.push/.test(f));
  assert.ok(/function readCessions\(/.test(ui) && /D\.cessionFromText\(Array\.isArray\(t\) \? t : tx\)/.test(ui) && /D\.applyCession\(state, d, c\.name\)/.test(ui) && /OV\.view\.pdfLines\(file\)/.test(ui), 'read from its own text on this computer');
  assert.ok(/readCessions\(o\.cessions \|\| \[\], log\)/.test(ui));
});
test('version 3.10.5, the layout stays 0.1, the changed scripts carry new tags; the contract names the new optional keys', () => {
  assert.ok(/^3\.10\.(?:[56789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  const h = app('overview.html');
  ['ov-calc', 'ov-check', 'ov-docs', 'ov-pdf', 'ov-present', 'ov-schema', 'ov-ui', 'ov-view', 'ov-store', 'folders'].forEach(n => assert.ok(h.indexOf(n + '.js?v=20261208f') >= 0 || h.indexOf(n + '.js?v=20261209a') >= 0 || h.indexOf(n + '.js?v=20261209b') >= 0 || h.indexOf(n + '.js?v=20261209d') >= 0 || (h.indexOf(n + '.js?v=20261209f') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(n + '.js?v=20261209g') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(n + '.js?v=20261209h') >= 0 || (h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0 || h.indexOf(n + '.js?v=20261219c') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0))))))))))))))))), n));
  const c = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8');
  assert.ok(/revision qq/i.test(c) && /cessions/.test(c) && /ovInst/.test(c) && /cessionsLoose/.test(c));
});
