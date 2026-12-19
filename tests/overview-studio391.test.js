'use strict';
/* Client Overview Studio 3.9.1 (Paul's GO 04/12 15:11): a servicing quote on a policy with terms is compared with the policy item by item. On the INVENTED client Lena Voss only (the real client's case is reproduced in shape:
   needs + permanent = Exclusions 1 and 2, needs + death = Exclusion 3, additional expense needs + permanent = Exclusions 4 and 5, no additional charges, on the policy AND on its servicing quote). Every test fails on the released 3.9. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, docs, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const pol = s => s.blocks.policies.items.filter(i => !i.removed)[0];
const sv = (s, n) => calc.allQuotes(s).filter(q => q.number === (n || LV.CP.shortfall))[0];
const cell = (need, column, ex) => ({ need, column, loading: null, exclusions: ex });
const ex = n => ({ no: n + '*', type: 'Medical', what: 'Invented condition number ' + n + ' and anything that follows from it.', page: 6 });
const GRID = (opts) => { opts = opts || {}; const nos = opts.nos || [1, 2, 3, 4, 5];
  const cells = [cell('needs', 'permanent', nos.filter(n => n <= 2).map(n => n + '*')), cell('needs', opts.three || 'death', nos.filter(n => n === 3).map(n => n + '*')), cell('dread', 'permanent', nos.filter(n => n >= 4).map(n => n + '*'))].filter(c => c.exclusions.length);
  return { status: 'printed', termsPage: 5, exclusionsPage: 5, cells, exclusions: nos.map(ex) }; };
function client(quoteGrid, kind) {
  const s = LV.build(OV), p = pol(s);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, scheduleDate: '21/10/2026', lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary - 21.10.26.pdf');
  const q = sv(s, kind);
  if (quoteGrid !== undefined) docs.applyQuote(s, schema.blockOfQuote[q.kind], { insurer: 'BrightRock', number: q.number, date: '05/11/2026', premium: q.premium, lines: LV.quoteLines(), uwTerms: quoteGrid }, 'BR Serv Quote - ' + q.number + ' - 05.11.26.pdf', { onPolicy: q.onPolicy });
  check.settleAll(s); return { s, q: sv(s, kind) };
}

test('the real case: the servicing quote prints all five exclusions: "included in this quote", the same red marks as the policy, its own block, no check', () => {
  const { s, q } = client(GRID());
  assert.strictEqual(calc.servicingTermsNote(s, q), 'This policy has loadings / exclusions (Exclusions 1-5): included in this quote');
  const qi = calc.quoteTermsItem(q);
  assert.deepStrictEqual(['life', 'sev', 'lsd', 'ip'].map(p => calc.policyTermLabels(qi, p).join('|')), ['Exclusion 3', 'Exclusion 4&5', 'Exclusion 1&2', ''], 'the quote\'s pillar headings: the same marks as the policy');
  const T = calc.quoteTerms(s, q); assert.ok(T.has && T.exclusions.length === 5 && !T.warn); assert.match(T.exclusions[4].what, /^Invented condition number 5/);
  assert.match(calc.termsSource(qi), /this quote's Underwriting terms .*BR Serv Quote - .*, page 5/);
  const pr = check.run(s).problems; assert.ok(!pr.some(x => (x.id === 'terms.missing' || x.id === 'terms.quote.unchecked') && x.where.indexOf(q.number) >= 0), 'no amber check on this quote (the client\'s other servicing quotes, never read for their terms, rightly have one)');
});

test('an exclusion missing from the quote: the full warning, an amber check naming exactly it, the marks show only what the quote prints', () => {
  const { s, q } = client(GRID({ nos: [1, 2, 3, 4] }));
  assert.match(calc.servicingTermsNote(s, q), /make sure they are included in this quote before it is loaded into the overview$/);
  const ck = check.run(s).problems.filter(x => x.id === 'terms.missing'); assert.strictEqual(ck.length, 1); assert.match(ck[0].message, /The policy's Exclusion 5 \(severe illness\) is not in this quote/);
  assert.deepStrictEqual(calc.policyTermLabels(calc.quoteTermsItem(q), 'sev'), ['Exclusion 4'], 'only what the quote prints');
});

test('an exclusion on a DIFFERENT pillar counts as missing (number and pillar must both agree)', () => {
  const { s, q } = client(GRID({ three: 'permanent' }));
  assert.deepStrictEqual(calc.missingTerms(s, q), ['Exclusion 3 (life cover)']);
  assert.match(calc.servicingTermsNote(s, q), /make sure/);
});

test('the quote\'s terms page unreadable (or never read): the full warning and the amber "Terms not checked in this quote"', () => {
  let r = client({ status: 'unreadable', unreadablePages: [5], cells: [], exclusions: [] });
  assert.match(calc.servicingTermsNote(r.s, r.q), /make sure/);
  assert.strictEqual(calc.quoteTerms(r.s, r.q).warn, 'Terms not checked in this quote');
  assert.ok(check.run(r.s).problems.some(x => x.id === 'terms.quote.unchecked' && /could not be read/.test(x.message)));
  r = client(undefined);          // a servicing quote read before 3.9: its terms page was never read
  assert.ok(check.run(r.s).problems.some(x => x.id === 'terms.quote.unchecked' && /Replace quote reads it/.test(x.message)));
});

test('every servicing quote kind; the screen, the PDF and the Presentation draw the quote\'s marks and block; page 3.9.1', () => {
  const { s, q } = client(GRID(), LV.CP.increase);
  assert.strictEqual(q.kind, 'svincrease'); assert.match(calc.servicingTermsNote(s, q), /included in this quote$/);
  assert.match(app('js/ov-ui.js'), /calc\.isServicing\(c\) \? calc\.quoteTermsItem\(c\)/); assert.match(app('js/ov-ui.js'), /calc\.quoteTerms\(state, q\)/);
  assert.match(app('js/ov-pdf.js'), /calc\.quoteTermsItem\(c\)/); assert.match(app('js/ov-pdf.js'), /calc\.quoteTerms\(state, q\)/);
  assert.match(app('js/ov-present.js'), /calc\.quoteTermsItem\(c\)/); assert.match(app('js/ov-present.js'), /calc\.quoteTerms\(state\(\), q\)/);
  assert.match(schema.pageVersion, /^3\.9\.[1234]$|^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/);
});

/* Paul 15:16 ("a very important point"): smoker / non-smoker rates in red beside the number of every policy and quote */
test('the rates: as the document prints them, else the Fact Find\'s smoker answer (marked), else an amber check; a servicing quote on other rates than its policy: a check', () => {
  const { s, q } = client(GRID()), p = pol(s);
  assert.deepStrictEqual(calc.ratesOf(s, p), { text: 'Non-smoker rates', from: 'doc', label: 'Non-smoker rates' });
  delete q.rates;
  assert.deepStrictEqual(calc.ratesOf(s, q), { text: 'Non-smoker rates', from: 'policy', label: 'Non-smoker rates' }, 'Studio 3.9.3: a quote that prints no rates takes the schedule of the policy it is on, before the Fact Find');
  delete p.rates; s.factFind.facts.header.smoker = 'Smoker';
  assert.deepStrictEqual(calc.ratesOf(s, p), { text: 'Smoker rates', from: 'ff', label: 'Smoker rates' }, 'the Fact Find fallback (Studio 3.9.3: no source wording in the label)');
  q.rates = 'Non-smoker'; let pr = check.run(s).problems;
  assert.ok(pr.some(x => x.id === 'rates.differ' && /non-smoker rates; the policy it is on is on smoker rates/.test(x.message)), 'a different rate on the policy and its quote: an amber check');
  delete s.factFind.facts.header.smoker; pr = check.run(s).problems;
  assert.ok(pr.some(x => x.id === 'rates.missing' && /Smoker status not on the document/.test(x.message)), 'neither: the amber check');
  assert.match(app('js/docs.js'.replace('docs', 'ov-docs')), /"rates": "the rates the schedule prints/, 'the schedule reading asks for the rates');
  assert.match(app('js/ov-ui.js'), /ratesSpan\(q\)/); assert.match(app('js/ov-ui.js'), /ratesSpan\(it\)/);
  assert.match(app('js/ov-pdf.js'), /calc\.ratesOf\(state, q\)/); assert.match(app('js/ov-pdf.js'), /calc\.ratesOf\(state, e\.item\)/);
  assert.match(app('js/ov-present.js'), /function ratesTag/); assert.match(app('js/ov-present.js'), /ratesTag\(q\)/); assert.match(app('js/ov-present.js'), /ratesTag\(it\)/);
});

test('Paul 15:13: in the Presentation the terms are a red Loadings and exclusions button that opens a full-size view; the wording is not inline; no terms: only the plain line', () => {
  const pres = app('js/ov-present.js'), tv = pres.slice(pres.indexOf('function termsView('), pres.indexOf('var tvEl'));
  assert.match(tv, /data-act="tview"/); assert.ok(!/e\.what|exw/.test(tv), 'no wording inline on the slide');
  assert.match(pres, /function openTerms\(/); assert.match(pres, /class="tvw"/, 'the full-size view holds the wording');
  assert.match(app('js/ov-ui.js'), /function termsBlockHTML/, 'the Studio keeps the full block'); assert.match(app('js/ov-pdf.js'), /function policyTermsPDF/, 'the PDF keeps the full block');
});

/* Paul 16:17-16:18: a document read with NO loadings and NO exclusions shows a GREEN "Standard rates" label (not a button); terms: the red button; not checked: neither (the amber check stays) */
test('Standard rates: a policy and every quote kind read with no terms get the green label; terms get the red button; an unreadable page gets neither', () => {
  const s = LV.build(OV), p = pol(s);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, scheduleDate: '21/10/2026', lines: LV.quoteLines(), uwTerms: { status: 'none', termsPage: 6, cells: [], exclusions: [] } }, 'BR Cover Summary - 21.10.26.pdf');
  const q = sv(s); docs.applyQuote(s, schema.blockOfQuote[q.kind], { insurer: 'BrightRock', number: q.number, date: '05/11/2026', premium: q.premium, lines: LV.quoteLines(), uwTerms: { status: 'none', termsPage: 5, cells: [], exclusions: [] } }, 'BR Serv Quote - ' + q.number + '.pdf', { onPolicy: q.onPolicy });
  const nq = OV.store.addQuote(s, 'comparative'); nq.insurer = 'BrightRock'; nq.number = '130000600'; nq.printedTerms = { status: 'none', cells: [], exclusions: [] };
  check.settleAll(s);
  assert.strictEqual(calc.STANDARD, 'Standard rates');
  assert.ok(calc.policyTerms(pol(s)).standard, 'the policy: standard');
  assert.ok(calc.quoteTerms(s, sv(s)).standard, 'the servicing quote on a policy with no terms: standard');
  assert.ok(calc.quoteTerms(s, nq).standard, 'a new quote: standard');
  const r = client(GRID()); assert.ok(!calc.policyTerms(pol(r.s)).standard && calc.policyTerms(pol(r.s)).has, 'terms: not standard (the red button)');
  const u = client({ status: 'unreadable', unreadablePages: [5], cells: [], exclusions: [] }); assert.ok(!(calc.quoteTerms(u.s, u.q) || {}).standard, 'unreadable: neither');
  const p2 = LV.build(OV); const pp = pol(p2); pp.termsCheck = { status: 'unreadable', file: 'x.pdf', pages: [6] }; assert.ok(!calc.policyTerms(pp).standard, 'a schedule page that could not be read: neither');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.match(app(f), /calc\.STANDARD/, f + ' draws the green label'));
});
