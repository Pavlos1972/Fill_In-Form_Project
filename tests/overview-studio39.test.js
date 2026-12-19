'use strict';
/* Client Overview Studio 3.9 (Paul's GO 04/12 14:05, relayed by the Fix Skills chat, with its correction of the same day): loadings and exclusions on a CURRENT POLICY. On the INVENTED client Lena Voss (tests/fixtures/lena-voss.js) only.
   Every test fails on the released 3.8.2 (run with OV_APP pointing at a copy of 3.8.2's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const pol = s => s.blocks.policies.items.filter(i => !i.removed)[0];
const sv = s => calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0];

/* The grid of an invented BrightRock document: needs + permanent = Exclusions 1 and 2, needs + death = Exclusion 3, additional expense needs + permanent = Exclusions 4 and 5, no additional charges (the shape of the real relay, invented wording). */
const GRID = () => ({ status: 'printed', termsPage: 6, exclusionsPage: 6, cells: [
  { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*', '2*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['3*'] }, { need: 'dread', column: 'permanent', loading: null, exclusions: ['4*', '5*'] }],
  exclusions: [1, 2, 3, 4, 5].map(i => ({ no: i + '*', type: 'Medical', what: 'Invented condition number ' + i + ' and anything that follows from it.', page: i < 4 ? 6 : 7 })) });

test('a policy whose terms come ONLY from a servicing quote\'s Underwriting terms page: Exclusion 3 under Life cover, Exclusion 4&5 under Severe illness, Exclusion 1&2 under Lump sum disability', () => {
  const s = LV.build(OV), q = sv(s);
  docs.applyQuote(s, 'svShortfall', { insurer: 'BrightRock', number: LV.CP.shortfall, date: '05/11/2026', premium: 2900, lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Serv Quote - ' + LV.CP.shortfall + '.pdf', { onPolicy: q.onPolicy });
  assert.strictEqual(calc.termsCount(sv(s).terms), 0, 'the quote\'s own terms stay empty: the page is kept apart (printedTerms)');
  check.settleAll(s);
  const p = pol(s);
  assert.strictEqual(p.terms.src.kind, 'servicing');
  assert.deepStrictEqual(calc.policyTermLabels(p, 'life'), ['Exclusion 3']);
  assert.deepStrictEqual(calc.policyTermLabels(p, 'sev'), ['Exclusion 4&5'], 'the additional expense row is always severe illness');
  assert.deepStrictEqual(calc.policyTermLabels(p, 'lsd'), ['Exclusion 1&2']);
  assert.deepStrictEqual(calc.policyTermLabels(p, 'ip'), []);
  const pt = calc.policyTerms(p); assert.strictEqual(pt.exclusions.length, 5); assert.strictEqual(pt.exclusions[0].type, 'Medical'); assert.match(pt.exclusions[0].what, /^Invented condition number 1/);
});

test('a policy with a 25% loading on life cover (its counter offer letter, the same policy number): "25% loading" in red under Life cover, and in the block', () => {
  const s = LV.build(OV), p = pol(s), root = store.addQuote(s, 'fna');
  root.insurer = 'BrightRock'; root.number = LV.CP.fna; root.status = 'accepted'; root.uw = 'loadings'; root.policyNo = LV.POLICY; root.startDate = '01/02/2021';
  docs.applyCounterLetter(s, root, { revisedNumber: '130000010', cells: [{ need: 'needs', column: 'death', loading: 25, exclusions: [] }], exclusions: [] }, 'Lena cover terms.pdf');
  const c = calc.counterOffers(s, root)[0]; c.status = 'accepted'; c.policyNo = LV.POLICY;
  check.settleAll(s);
  assert.deepStrictEqual(calc.policyTermLabels(p, 'life'), ['25% loading']);
  assert.deepStrictEqual(calc.policyTermLabels(p, 'lsd'), []);
  assert.strictEqual(calc.policyTerms(p).loadings[0].text, '25% loading');
  assert.strictEqual(calc.termsPhrase(p.terms), '25% loading on life cover');
});

test('the newest SCHEDULE first: an image-only schedule page read as a picture gives the terms with its file and page, and wins over a quote', () => {
  const s = LV.build(OV), p = pol(s);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, scheduleDate: '21/10/2026', lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary - 21.10.26.pdf');
  check.settleAll(s);
  assert.strictEqual(p.terms.src.kind, 'schedule'); assert.strictEqual(p.terms.src.page, 6); assert.strictEqual(p.terms.src.file, 'BR Cover Summary - 21.10.26.pdf');
  assert.match(calc.termsSource(p), /policy schedule.*BR Cover Summary - 21\.10\.26\.pdf, page 6/);
  assert.match(app('js/ov-docs.js'), /SCANNED page that is only a picture/, 'the reading is told to read a picture-only page, never skip it');
  const q = sv(s); q.printedTerms = { loadings: [], exclusions: [{ no: '9', what: 'Another' }] }; q.date = '05/11/2026';
  check.settleAll(s);
  assert.strictEqual(p.terms.exclusions.length, 5, 'the schedule wins');
});

test('"No loadings or exclusions apply to this policy." only when a schedule was read and shows none; a page that could not be read is an amber check, never that line', () => {
  const s = LV.build(OV), p = pol(s);
  check.settleAll(s);
  assert.strictEqual(calc.policyTerms(p).none, '', 'no schedule read for the terms: the line is not said');
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, lines: LV.quoteLines(), uwTerms: { status: 'none', termsPage: 6, cells: [], exclusions: [] } }, 'BR Cover Summary.pdf');
  check.settleAll(s);
  assert.strictEqual(calc.policyTerms(p).none, 'No loadings or exclusions apply to this policy.');
  const s2 = LV.build(OV), p2 = pol(s2);
  docs.applyPolicy(s2, p2, { insurer: 'BrightRock', policyNo: LV.POLICY, lines: LV.quoteLines(), uwTerms: { status: 'unreadable', unreadablePages: [6], cells: [], exclusions: [] } }, 'BR Cover Summary.pdf');
  check.settleAll(s2);
  assert.strictEqual(calc.policyTerms(p2).none, '');
  const ck = check.run(s2).problems.filter(x => x.id === 'terms.unchecked');
  assert.strictEqual(ck.length, 1); assert.match(ck[0].message, /Loadings and exclusions not checked: BR Cover Summary\.pdf page 6 could not be read/);
});

test('a servicing quote on a policy with terms: the red note; a quote that prints its own terms without some of the policy\'s gets an amber check', () => {
  const s = LV.build(OV), p = pol(s);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary.pdf');
  check.settleAll(s);
  const q = sv(s);
  assert.strictEqual(calc.servicingTermsNote(s, q), 'This policy has loadings / exclusions (Exclusions 1-5): make sure they are included in this quote before it is loaded into the overview');
  q.printedTerms = docs.termsFromGrid({ cells: [{ need: 'needs', column: 'death', exclusions: ['3*'] }], exclusions: [{ no: '3*', type: 'Medical', what: 'x' }] }, 'q.pdf');
  assert.deepStrictEqual(calc.missingTerms(s, q), ['Exclusion 1 (lump sum disability)', 'Exclusion 2 (lump sum disability)', 'Exclusion 4 (severe illness)', 'Exclusion 5 (severe illness)'], 'Studio 3.9.1: each named with its pillar');
  assert.ok(check.run(s).problems.some(x => x.id === 'terms.missing'), 'an amber check');
  q.printedTerms = docs.termsFromGrid(GRID(), 'q.pdf');
  assert.ok(!check.run(s).problems.some(x => x.id === 'terms.missing'), 'all there: no check');
});

test('the terms survive Save and Open; the screen, the PDF and the Presentation draw them; the page is 3.9, contract revision ii', () => {
  const s = LV.build(OV), p = pol(s);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary.pdf');
  check.settleAll(s);
  const back = store.fromJSON(store.toJSON(s)); check.settleAll(back);
  assert.strictEqual(pol(back).terms.exclusions.length, 5); assert.strictEqual(pol(back).termsCheck.status, 'printed');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/policyTermLabels/.test(app(f)) && /policyTerms(?:Shown)?\(/.test(app(f)), f + ' draws the labels and the block'));
  assert.ok(/^3\.9(\.[1234])?$|^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/.test(schema.pageVersion));
  assert.ok(/Revision ii/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8')));
});

test('Paul\'s choice A (14:25): Needs & shortfall heads This review in the menu, the PDF and the Presentation; nothing moves in the saved file', () => {
  const pages = schema.PAGES, at = id => pages.findIndex(p => p.id === id), needs = pages[at('now:needs')];
  assert.strictEqual(needs.group, 'review', 'in This review');
  const review = pages.filter(p => p.group === 'review').map(p => p.id);
  assert.deepStrictEqual(review.slice(0, 4), ['now:needs', 'review:servicing', 'review:new', 'review:goals'], 'at the top, above Servicing quotes, New policy quotes and Investments & goals');
  assert.ok(!pages.filter(p => p.group === 'now').some(p => p.id === 'now:needs'), 'no longer under Where the client is now');
  assert.match(app('js/ov-pres.js'), /id: 'needs', l: 'Needs & shortfall', group: 'review'/, 'the Presentation\'s tab heads This review');
  assert.match(app('js/ov-pdf.js'), /p\.group === 'now' \|\| p\.id === 'now:needs'/, 'the PDF still always prints it, in the new order');
});

test('the Needs & shortfall menu line says which FNA is used: "2026 FNA", "No 2026 FNA - using the 2025 FNA (dd/mm/yyyy)", "No FNA on file"', () => {
  const none = LV.build(OV); check.settleAll(none);
  assert.strictEqual(calc.needsLabel(none), 'No FNA on file');
  const old = LV.build(OV), f1 = store.addQuote(old, 'fna'); f1.insurer = 'BrightRock'; f1.number = '130000501'; f1.date = '12/12/2025'; f1.lines = LV.quoteLines().map(l => store.newLine(l.type, l)); check.settleAll(old);
  assert.strictEqual(calc.needsLabel(old), 'No 2026 FNA - using the 2025 FNA (12/12/2025)');
  const now = LV.build(OV), f2 = store.addQuote(now, 'fna'); f2.insurer = 'BrightRock'; f2.number = '130000502'; f2.date = '20/11/2026'; f2.lines = LV.quoteLines().map(l => store.newLine(l.type, l)); check.settleAll(now);
  assert.strictEqual(calc.needsLabel(now), '2026 FNA');
  assert.match(app('js/ov-ui.js'), /if \(pid === NEEDS\) return calc\.needsLabel\(state\)/, 'the menu draws it');
});

test('the servicing-quote note is in every output: the screen, the PDF and the Presentation (Paul 14:25)', () => {
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.match(app(f), /servicingTermsNote/, f));
});

/* Paul 14:29: who pays a debt, from ALL its boxes (an invented debt shaped like the real one: Payer Spouse, both instalments filled) */
const FFcalc = require(APP + '/js/calc.js');
function debtClient(payer, inst, sinst) {
  const s = LV.build(OV), d = s.factFind.facts.debts[0];
  d.payer = payer; d.inst = inst; d.sinst = sinst;
  check.settleAll(s);
  const q = sv(s), l = q.lines.filter(x => x.type === 'debt' && !x.removed)[0];
  return { s, q, l, row: calc.stdTable(q, s).rows.filter(r => r.line === l)[0] };
}
test('a debt with Payer Spouse but BOTH instalments filled is JOINT: the client\'s own instalment shows, the note says 50%, an amber check names the Payer box', () => {
  const { s, l, row } = debtClient('Spouse', 12400, 12400);
  assert.strictEqual(l.paidBy, 'joint');
  assert.notStrictEqual(l.life.monthly, 'N/A', 'never "paid by spouse"');
  assert.strictEqual(row.payNote, '50% of instalment paid by spouse');
  const ck = check.run(s).problems.filter(p => p.id === 'debt.payer');
  assert.strictEqual(ck.length, 1); assert.match(ck[0].message, /Payer box says Spouse but both instalments are filled - shown as joint; please correct the Fact Find's Payer/);
});
test('the other readings: unequal halves name the spouse\'s figure; only the spouse instalment = paid by spouse; only the client\'s = the client, no note', () => {
  let r = debtClient('Joint', 12400, 8000); assert.match(r.row.payNote, /^\S+ pays R12,400\.00, spouse pays R8,000\.00 of the instalment$/);          // Studio 3.10.4 (Paul 08/12 17:18)
  r = debtClient('Joint', null, 12400); assert.strictEqual(r.l.paidBy, 'spouse'); assert.strictEqual(r.row.payNote, 'Monthly instalment paid by spouse');
  r = debtClient('Spouse', 12400, null); assert.ok(!r.l.paidBy, 'the client pays'); assert.strictEqual(r.row.payNote, '');
  assert.ok(check.run(r.s).problems.some(p => p.id === 'debt.payer'), 'Payer Spouse with only the client\'s instalment: the check');
  r = debtClient('', 12400, null); assert.ok(!check.run(r.s).problems.some(p => p.id === 'debt.payer'), 'no Payer, the client\'s instalment: no check');
});
test('the Fact Find\'s own take-home reading follows the same rule (the BrightRock Risk Calculation\'s instalment protector)', () => {
  assert.deepStrictEqual(FFcalc.debtPayer({ payer: 'Spouse', inst: 'R 19 785.00', sinst: 'R 19 785.00' }), { who: 'joint', clash: true });
  assert.strictEqual(FFcalc.paidByClient({ d: { payer: 'Spouse', inst: 'R 19 785.00', sinst: 'R 19 785.00' } }), true, 'the client\'s half comes off his take-home pay');
  assert.strictEqual(FFcalc.paidByClient({ d: { payer: 'Spouse', inst: '', sinst: 'R 19 785.00' } }), false);
  assert.strictEqual(FFcalc.paidByClient({ d: { payer: 'Business', inst: 'R 5 000.00' } }), false, 'a business debt keeps its Payer box');
});
