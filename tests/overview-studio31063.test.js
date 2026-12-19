'use strict';
/* Client Overview Studio 3.10.63 (WR Skills Fixes 1, Paul's word 18/12 10:48): 'Accepted at standard rates' ONLY when an accepted quote has no loading and no exclusion of any kind (none of its own, none carried
   from the current policy it changes, none from a counter offer on it). With any, the status reads 'Accepted with terms', the same on the Studio, the PDF and the Presentation; the green Standard rates label never
   shows on a quote with terms. Paul's hand choice (uw 'standard') stays in the file. The INVENTED client Lena Voss and invented numbers only. Cases (b) and (c) and the label fail on 3.10.62 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js'));
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs };
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const HH = { type: 'household', label: 'Household needs', term: 'To age 65', life: { lump: 700000, monthly: 5000 }, sev: { lump: 250000 }, lsd: { lump: 700000, monthly: 5000 }, ip: { monthly: 21000 }, waiting: '3 months', abi: 3 };
const EXCL = no => ({ no: String(no), what: 'Invented condition number ' + no + '.', benefit: 'Lump sum disability' });
const STD = 'Accepted at standard rates', WITH = 'Accepted with terms';

function newBiz() {
  const s = LV.build(OV);
  const q = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: '139900071', date: '20/11/2026', premium: 1830.25, lines: clone([HH]) }, 'BR Reduced Quote - 139900071 - 20.11.26 (L Voss).pdf').quote;
  q.status = 'accepted'; q.uw = 'standard'; q.statusBy = 'person';
  return { s, q };
}
function servicing(policyTerms) {
  const s = LV.build(OV), pol = s.blocks.policies.items[0];
  if (policyTerms) { pol.terms = { loadings: [], exclusions: [EXCL(1), EXCL(2), EXCL(3), EXCL(4)] }; pol.termsCheck = { status: 'printed', file: 'x.pdf', pages: [] }; }
  else { pol.terms = { loadings: [], exclusions: [] }; }
  const q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.status = 'accepted'; q.uw = 'standard'; q.statusBy = 'person';
  return { s, pol, q };
}

test('(a) new business accepted at standard rates, no terms anywhere: Accepted at standard rates (unchanged)', () => {
  const { s, q } = newBiz();
  assert.strictEqual(calc.statusText(q, s), STD);
  assert.strictEqual(calc.statusClass(q, s), 'accepted');
});

test('(b) new business accepted, its own exclusion on file: Accepted with terms; the hand choice stays in the file', () => {
  const { s, q } = newBiz();
  q.printedTerms = { status: 'printed', loadings: [], exclusions: [EXCL(5)], file: 'q.pdf', pages: [] };
  assert.strictEqual(calc.statusText(q, s), WITH);
  assert.strictEqual(q.uw, 'standard', 'Paul\'s choice is kept as saved');
  const n = newBiz(); n.q.terms = { loadings: [{ pct: 50, need: 'needs', column: 'permanent', pillar: 'lsd' }], exclusions: [] };
  assert.strictEqual(calc.statusText(n.q, n.s), WITH, 'a typed loading counts too');
});

test('(b2) new business accepted, the terms on a counter offer of it: Accepted with terms', () => {
  const { s, q } = newBiz();
  const c = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: '139900072', date: '02/12/2026', premium: 1990.10, lines: clone([HH]) }, 'BR COL Quote - 139900072 - 02.12.26 (L Voss).pdf', { counterOf: q.id }).quote;
  c.terms = { loadings: [], exclusions: [EXCL(6)] };
  assert.ok(calc.hasTerms(s, q));
  assert.strictEqual(calc.counterOffers(s, q).length, 1, 'the counter offer is tied to it');
  assert.ok(calc.statusText(q, s).indexOf(WITH) === 0, calc.statusText(q, s));
});

test('(c) servicing quote accepted at standard rates, the policy it changes has 4 exclusions: Accepted with terms', () => {
  const { s, q } = servicing(true);
  assert.strictEqual(calc.statusText(q, s), WITH);
  q.printedTerms = { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  assert.strictEqual(calc.statusText(q, s), WITH, 'the quote printing none does not undo the policy\'s terms');
});

test('(d) servicing quote accepted at standard rates, policy and quote clean: Accepted at standard rates (unchanged)', () => {
  const { s, q } = servicing(false);
  assert.strictEqual(calc.statusText(q, s), STD);
  q.printedTerms = { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  assert.strictEqual(calc.statusText(q, s), STD);
  const T = calc.quoteTerms(s, q); assert.ok(T && T.standard, 'the green Standard rates label stays when nothing is on file');
});

test('the green Standard rates label never shows on a quote with terms (a servicing quote printing none on a policy with exclusions; a quote whose counter offer has terms)', () => {
  const { s, q } = servicing(true);
  q.printedTerms = { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  const T = calc.quoteTerms(s, q); assert.ok(!T || !T.standard, 'no green label');
  const n = newBiz(); n.q.printedTerms = { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  assert.ok(calc.quoteTerms(n.s, n.q).standard, 'clean: green');
  const c = docs.applyQuote(n.s, 'reduced', { insurer: 'BrightRock', number: '139900073', date: '03/12/2026', premium: 1995.40, lines: clone([HH]) }, 'BR COL Quote - 139900073 - 03.12.26 (L Voss).pdf', { counterOf: n.q.id }).quote;
  c.terms = { loadings: [], exclusions: [EXCL(7)] };
  const T2 = calc.quoteTerms(n.s, n.q); assert.ok(!T2 || !T2.standard, 'a counter offer with terms: no green label');
});

test('the Underwriting outcome line follows the same rule on the Studio, the PDF and the Presentation; the client sentence too', () => {
  const ui = src('js/ov-ui.js'), pdf = src('js/ov-pdf.js'), pr = src('js/ov-present.js'), pres = src('js/ov-pres.js');
  assert.ok(/calc\.uwText\(state, q, u\)/.test(ui), 'Studio');
  assert.ok(/calc\.uwText\(state, q, u\)/.test(pdf) && /function uwBlock\(doc, y, q, state\)/.test(pdf) && /uwBlock\(doc, y \+ 3, q, state\)/.test(pdf), 'PDF');
  assert.ok(/calc\.uwText\(state\(\), q, u\)/.test(pr), 'Presentation');
  assert.ok(!/'Accepted at standard rates\.'/.test(ui + pdf + pr), 'no fixed standard-rates sentence left');
  assert.ok(/calc\.hasTerms\(state, q\) \? 'terms' : 'standard'/.test(pres), 'the client sentence');
  const { s, q } = servicing(true);
  assert.strictEqual(calc.uwText(s, q), WITH);
});

test('no contract key, no uw value and no rule 49 name changes; the status list still offers Accepted at standard rates', () => {
  assert.strictEqual(schema.uwLabel.standard, STD);
  assert.ok(calc.STATUS_CHOICES.some(c => c.id === 'uw:standard' && c.l === STD));
  ['quotes'].forEach(n => assert.strictEqual(typeof calc[n], 'function'));
});

test('version 3.10.63 and tags 20261218b', () => {
  assert.ok(['3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const html = src('overview.html');
  ['ov-schema.js', 'ov-calc.js', 'ov-ui.js', 'ov-present.js', 'ov-pdf.js', 'ov-pres.js'].forEach(f => assert.ok((html.indexOf(f + '?v=20261218b') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)) || (html.indexOf(f + '?v=20261218c') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)), f));
});
