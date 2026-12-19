'use strict';
/* Client Overview Studio 3.10.60 (WR Skills Fixes 1, Paul's yes 17/12 16:50; the freeze lifted for this one item): EVERY quote and policy with a loading and/or exclusion gets the red 'Loadings & exclusions (n)'
   button and its list (rule 52 statuses as before), every kind: new policy, servicing, FNA, shortfall, reduced, comparative, counter offer (COL) and reduced COL; the same on the Studio, the PDF and the Presentation.
   The cause: calc.quoteTerms returned the block only for a servicing quote. A counter offer's terms come from its LETTER; a new quote's from its own printed terms (else its typed underwriting outcome);
   a quote read with none keeps the green Standard rates label. Invented client, names, numbers and figures only. Every test fails on the released 3.10.59 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, docs, check, schema } = OV;
const LV = require('./fixtures/lena-voss.js');

const SIGNED = '130000060', REV = '130000061';
const REL = ['Voss L - New business risk 2026', 'Counter Offer Letter'];
const LETTER_NAME = 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf';
const QUOTE_NAME = 'BR COL Quote - ' + REV + ' - R2611.40 - 10.12.26 - (L Voss).pdf';
const SIGNED_NAME = 'BrightRock - Reduced Quote - ' + SIGNED + ' - R2400.00 - 25.11.26 - (L Voss).pdf';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const HH = L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 800000, monthly: 6000 }, sev: { lump: 300000 }, lsd: { lump: 800000, monthly: 6000 }, ip: { monthly: 25000 }, waiting: '3 months' });
const clone = x => JSON.parse(JSON.stringify(x));
/* the letter: two loadings and two exclusions = 4 */
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 2400, revPremium: 2611.40, expires: '31/12/2026',
  cells: [{ need: 'needs', column: 'recover', loading: 25, exclusions: [] }, { need: 'needs', column: 'permanent', loading: 50, exclusions: [] }],
  exclusions: [{ no: '1', what: 'Invented lower back condition.', applies: [{ need: 'needs', column: 'permanent' }] }, { no: '2', what: 'Invented knee condition.', applies: [{ need: 'needs', column: 'recover' }] }] };
function setup() {
  const s = LV.build(OV);
  const root = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 2400, lines: clone([HH]) }, SIGNED_NAME).quote;
  root.status = 'accepted'; root.signedDate = '28/11/2026';
  docs.counterPlan(s, [{ name: LETTER_NAME, rel: REL, handle: {} }, { name: QUOTE_NAME, rel: REL, handle: {} }], { policyOf: () => '' });
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 2611.40, lines: clone([HH]) }, QUOTE_NAME, { counterOf: root.id });
  const col = calc.counterOffers(s, root)[0];
  check.settleAll(s);
  return { s, root, col };
}
const n = T => (T.loadings || []).length + (T.exclusions || []).length;

test('a NEW-BUSINESS counter offer (COL) with 4 loadings / exclusions in its letter gets the block: the red button reads (4)', () => {
  const { s, col } = setup();
  assert.ok(col && col.counterOf, 'the COL is read');
  assert.ok(!calc.isServicing(col), 'a new-business quote');
  const T = calc.quoteTerms(s, col);
  assert.ok(T && T.has, 'the block is there');
  assert.strictEqual(n(T), 4);
  assert.ok(!T.standard, 'never the green label');
  assert.strictEqual(T.item.terms.src.kind, 'counteroffer', 'from the LETTER');
});

test('the signed quote with no printed terms keeps its own state (no block made up); with printed none the green Standard rates only when no counter offer carries terms (3.10.63)', () => {
  const { s, root, col } = setup();
  assert.strictEqual(calc.quoteTerms(s, root), null);
  root.printedTerms = { status: 'none', loadings: [], exclusions: [] };
  assert.strictEqual(calc.quoteTerms(s, root), null, 'Studio 3.10.63 (Paul 18/12 10:48): its counter offer has 4 terms: never the green label');
  col.removed = true;
  const T = calc.quoteTerms(s, root); assert.ok(T && T.standard && !T.has, 'no terms anywhere: green Standard rates');
});

test('a reduced COL carries the block too', () => {
  const { s, col } = setup();
  col.reducedFrom = 'x';
  const T = calc.quoteTerms(s, col); assert.ok(T && T.has); assert.strictEqual(n(T), 4); assert.strictEqual(calc.colLabel(col), 'Reduced COL');
});

test('a new quote with loadings typed in its underwriting outcome (Accepted with loadings and exclusions) gets the block', () => {
  const { s, root } = setup();
  root.uw = 'both'; root.terms = { loadings: [{ benefit: 'Severe illness', pct: 25, kind: 'medical', reason: '', need: 'needs', column: 'recover' }], exclusions: [{ no: '1', benefit: 'Lump sum disability', what: 'Invented shoulder condition.', why: '' }] };
  const T = calc.quoteTerms(s, root); assert.ok(T && T.has); assert.strictEqual(n(T), 2);
  root.uw = 'standard'; assert.strictEqual(calc.quoteTerms(s, root), null, 'a typed outcome of Standard draws no button');
});

test('SWEEP: every quote kind carrying printed terms gets the block (no kind can be missed again)', () => {
  const kinds = Object.keys(schema.blockOfQuote);
  assert.ok(kinds.length >= 10, kinds.join(','));
  const miss = [];
  kinds.forEach(k => {
    const s = LV.build(OV);
    const r = docs.applyQuote(s, schema.blockOfQuote[k], { insurer: 'BrightRock', number: '1300009' + String(kinds.indexOf(k)).padStart(2, '0'), date: '05/12/2026', premium: 900, lines: clone([HH]) }, 'BrightRock - Quote - sweep ' + k + '.pdf');
    const q = r && r.quote; if (!q) { miss.push(k + ' (not made)'); return; }
    q.kind = k;
    q.printedTerms = { status: 'printed', loadings: [{ pct: 25, need: 'needs', column: 'recover', benefit: 'Severe illness' }], exclusions: [{ no: '3', what: 'Invented ankle condition.', applies: [{ need: 'needs', column: 'permanent' }] }] };
    const T = calc.quoteTerms(s, q);
    if (!(T && T.has && n(T) >= 1)) miss.push(k);
  });
  /* and the two counter offer kinds, from their letter */
  const c = setup(); if (!(calc.quoteTerms(c.s, c.col) || {}).has) miss.push('counter offer (COL)');
  c.col.reducedFrom = 'x'; if (!(calc.quoteTerms(c.s, c.col) || {}).has) miss.push('reduced COL');
  assert.deepStrictEqual(miss, [], 'kinds with no button');
});

test('the version and the tags: Studio 3.10.60; no contract key and no rule 49 name changes', () => {
  const fs = require('fs');
  assert.ok(['3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].indexOf(schema.pageVersion) >= 0);
  const h = fs.readFileSync(path.join(APP, 'overview.html'), 'utf8');
  ['js/ov-schema.js', 'js/ov-calc.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)), f));
  assert.strictEqual(typeof calc.quoteTerms, 'function');
});
