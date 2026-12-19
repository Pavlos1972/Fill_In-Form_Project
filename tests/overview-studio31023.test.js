'use strict';
/* Client Overview Studio 3.10.23 (WR Skills Fixes 1, Paul's GO 12/12 09:18; a freeze fix release, rule 38): three WRONG things found on a real Load and Save on 3.10.22, with a counter offer whose
   letter names an original CP that is not on file, so the counter offer is tied (3.10.21 item 2) to the policy's signed servicing quote. On the INVENTED client Lena Voss only.
   (1) the counter offer is on the policy of the quote it counters (counterOf): heading, "Not tied to a current policy", Compared with what you have now; on Load and when a saved file opens.
   (2) the current policy's Pending line never says "Accepted change" while the counter offer waits for the client's signature.
   (3) the pillar header marks of a counter offer use the LETTER's exclusion numbers, never the proposal's own numbering.
   Every test fails on the released 3.10.22 (run with OV_APP pointing at a copy of 3.10.22's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const pol = s => s.blocks.policies.items.filter(i => !i.removed)[0];
const LETTER_NAME = 'BR COL - 130000005 130000006 - (L Voss).pdf';
const REL = ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'];
/* the letter numbers its exclusions 1* (knee, lump sum disability) and 2* (back, life cover) */
const LETTER = { originalNumber: '130000005', revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, expires: '31/12/2026', cells: [
  { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['2*'] }],
  exclusions: [{ no: '1*', type: 'Medical', what: 'Invented knee condition and anything that follows from it.' }, { no: '2*', type: 'Medical', what: 'Invented lower back condition.' }] };
function setup() {
  const s = LV.build(OV), p = pol(s), q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.status = 'accepted'; q.uw = 'both'; q.signedDate = '20/11/2026';
  const pl = docs.counterPlan(s, [{ name: LETTER_NAME, rel: REL }], { policyOf: rel => F.parsePolicyFolder(rel[0]).number });
  const root = pl.plans[0].root;
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  const c = calc.counterOffers(s, root)[0];
  c.onPolicy = null; c.premium = 3100;          // as on the real Load: the counter offer's own file names no policy on file
  /* the counter offer's proposal prints its own numbering (3, 2, 1) */
  c.printedTerms = { status: 'printed', loadings: [], exclusions: [{ no: '3', what: 'Invented knee condition.', applies: [{ need: 'needs', column: 'permanent' }] }, { no: '2', what: 'Invented lower back condition.', applies: [{ need: 'needs', column: 'death' }] }, { no: '1', what: 'Invented other.', applies: [{ need: 'needs', column: 'permanent' }] }] };
  check.settleAll(s);
  return { s, p, q, c, root };
}

test('3.10.23: the page version and the changed scripts\' tags', () => {
  assert.ok(['3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
});

test('(1) a counter offer is on the policy of the quote it counters: the heading names the policy, never "number not on file"; Compared with what you have now has the policy', () => {
  const { s, p, c, root } = setup();
  assert.strictEqual(root.onPolicy.number, LV.POLICY, 'the countered quote is on the policy');
  assert.strictEqual(calc.servicingPolicy(s, c), p, 'the counter offer finds the policy through the quote it counters');
  assert.match(calc.quoteHeading(c, s), new RegExp('on BrightRock policy ' + LV.POLICY));
  assert.doesNotMatch(calc.quoteHeading(c, s), /number not on file/);
  const cmp = calc.compare(s, c);
  assert.strictEqual(cmp.policy, p, 'compared with the policy'); assert.strictEqual(cmp.nowCount, 1);
  assert.strictEqual(cmp.now.premium, p.premium, 'what you have now is the policy\'s premium, never R0.00');
  assert.ok(calc.isNum(cmp.now.life) && cmp.now.life > 0, 'what you have now carries the policy\'s life cover: ' + cmp.now.life);
});

test('(1) on Load and when a saved file opens the counter offer takes the countered quote\'s onPolicy (it stays tied after Save and Open)', () => {
  const { s, c } = setup();
  assert.strictEqual(calc.tieCounters(s), 1, 'one counter offer tied');
  assert.deepStrictEqual(c.onPolicy, { id: s.blocks.policies.items.filter(i => !i.removed)[0].id, insurer: 'BrightRock', number: LV.POLICY });
  c.onPolicy = null;
  const s2 = store.fromJSON(store.toJSON(s)), c2 = calc.allQuotes(s2).filter(x => x.id === c.id)[0];
  assert.ok(c2.onPolicy && c2.onPolicy.number === LV.POLICY, 'opened tied: ' + JSON.stringify(c2.onPolicy));
  assert.ok(/calc\.tieCounters\(state\)/.test(app('js/ov-ui.js')), 'the counter offer Load ties it too');
});

test('(2) while the counter offer waits for the signature, the policy\'s Pending line never says "Accepted change"; once it is accepted it does', () => {
  const { s, p, c } = setup();
  const pc = calc.pendingChange(s, p);
  assert.ok(pc, 'a pending line');
  assert.doesNotMatch(pc.text, /Accepted change/);
  assert.match(pc.text, /^Counter offer waiting for the client’s signature \(expires 31\/12\/2026\): if it is signed, this policy becomes R3,100\.00 p\.m\. \(Counter offer · CP 130000006\)\. Nothing changes until it is signed\.$/);
  c.status = 'accepted';
  assert.match(calc.pendingChange(s, p).text, /^Accepted change: this policy becomes R3,100\.00 p\.m\./, 'an accepted counter offer is the accepted change');
});

test('(3) a counter offer\'s pillar header marks use the LETTER\'s exclusion numbers, never the proposal\'s own numbering (3 / 2 / 1)', () => {
  const { c } = setup();
  const it = calc.quoteTermsItem(c);
  assert.deepStrictEqual(calc.policyTermLabels(it, 'lsd'), ['Exclusion 1'], 'lump sum disability: the letter\'s 1*');
  assert.deepStrictEqual(calc.policyTermLabels(it, 'life'), ['Exclusion 2'], 'life cover: the letter\'s 2*');
  ['life', 'sev', 'lsd', 'ip'].forEach(pid => assert.ok(calc.policyTermLabels(it, pid).every(x => !/3/.test(x)), pid + ': no proposal number 3'));
  const q = setup().q; q.printedTerms = { status: 'printed', loadings: [], exclusions: [{ no: '3', what: 'Invented.', applies: [{ need: 'needs', column: 'permanent' }] }] };
  assert.deepStrictEqual(calc.policyTermLabels(calc.quoteTermsItem(q), 'lsd'), ['Exclusion 3'], 'a servicing quote that is not a counter offer keeps its own printed numbers');
});

test('(1, side effect) the red servicing note "make sure they are included in this quote" never shows on a counter offer, and never prints on the PDF or the Presentation for any quote', () => {
  const { s, p, q, c } = setup();
  p.terms = { loadings: [], exclusions: [{ no: '1', type: 'Medical', what: 'Invented knee condition and anything that follows from it.', applies: [{ need: 'needs', column: 'permanent' }] }], src: { kind: 'schedule', file: 'BR schedule.pdf', date: '01/03/2026' } }; p.termsCheck = { status: 'printed' };
  assert.strictEqual(calc.servicingTermsNote(s, c), '', 'a counter offer: the letter\'s terms are the terms');
  q.printedTerms = { status: 'printed', loadings: [], exclusions: [] };
  assert.match(calc.servicingTermsNote(s, q), /make sure they are included in this quote/, 'the Studio keeps the note on an ordinary servicing quote');
  assert.strictEqual(calc.servicingTermsNote(s, q, { client: true }), '', 'the client\'s PDF and Presentation never get the instruction');
  assert.ok(/servicingTermsNote\(state, q, \{ client: true \}\)/.test(app('js/ov-pdf.js')) && /servicingTermsNote\(state\(\), q, \{ client: true \}\)/.test(app('js/ov-present.js')), 'the PDF and the Presentation ask for the client version');
});

/* fix (4), Paul's GO 12/12 10:21 and 10:24 (rule 39): BrightRock re-issued the signed quote CP 130000001 (R2,900.00, start 01/12/2026) as CP 130000005 from 01/01/2027 at R2,876.40; the counter offer letter names 130000005 as its
   "original Cover Proposal". The counter offer's premium before is the SIGNED premium, to the cent; an amber Studio check names both. A counter offer with no loading must cost what the signed quote costs. */
function setup4(o) {
  const r = setup(), off = r.c.offer;
  r.root.startDate = '01/12/2026'; off.origPremium = 2876.4; off.startDate = o.start || '01/01/2027'; if (o.rates) r.c.rates = o.rates; off.revPremium = o.rev; r.c.premium = o.rev; off.quotePremium = o.rev;          // Studio 3.10.49 item 1: the revised quote prints the letter's figure here
  if (o.loading) r.c.terms.loadings.push({ benefit: 'life', pct: 50, need: 'needs', column: 'death', st: 'ok' });
  check.settleAll(r.s);
  r.ck = check.run(r.s, { ran: true }).problems;
  return r;
}

test('(4) the counter offer\'s premium before is the SIGNED quote\'s premium (R2,900.00), never the re-issued CP\'s letter figure; Studio banner, PDF and Presentation use the same figure', () => {
  const { s, c, root } = setup4({ rev: 2876.4 });
  assert.strictEqual(root.premium, 2900, 'the signed quote keeps its premium');
  const p = calc.counterPremium(s, c);
  assert.deepStrictEqual([p.before, p.after, p.diff], [2900, 2876.4, -23.6], 'before = signed, after = the letter\'s revised premium, the difference shows the drop');
  assert.match(calc.counterBanner(s, c), /Premium R2,900\.00 to R2,876\.40/);
  assert.ok(/calc\.counterPremium\(state, q\)/.test(app('js/ov-pdf.js')) && /calc\.counterPremium\(state\(\), q\)/.test(app('js/ov-present.js')), 'the PDF and the Presentation read the same before and after');
});

test('(4) an amber Studio check names the signed CP, premium and start date against the letter\'s re-issued CP, premium and start date, to the cent', () => {
  const { ck } = setup4({ rev: 3100, loading: true });
  const r = ck.filter(x => x.id === 'counter.reissue');
  assert.strictEqual(r.length, 1, 'one re-issue check'); assert.strictEqual(r[0].severity, 'amber');
  assert.strictEqual(r[0].message, 'BrightRock re-issued the signed quote as CP 130000005 from 01/01/2027 at R2,876.40 (was R2,900.00, signed CP 130000001, start 01/12/2026), difference -R23.60. The counter offer\'s premium before is the signed R2,900.00.');
  assert.strictEqual(ck.filter(x => x.id === 'counter.premium' && /original premium/.test(x.message)).length, 0, 'not said twice');
});

test('(4, Paul 10:24 and 10:28) no loading: a premium the printed documents do not explain (same start date and rate set) is an amber query naming both CPs, premiums and the difference; an explained one (start date moved, rate set changed) shows NOTHING (the overview never highlights a decrease in cover); with a loading nothing', () => {
  const a = setup4({ rev: 2876.4, start: '01/12/2026' }), n = a.ck.filter(x => x.id === 'counter.noload');
  assert.strictEqual(n.length, 1, 'exclusions only, same start date and rate set, the premium differs: one check'); assert.strictEqual(n[0].severity, 'amber');
  assert.strictEqual(n[0].message, 'No loading on this counter offer, so its premium should equal the signed quote: signed CP 130000001 R2,900.00 (start 01/12/2026) vs counter offer CP 130000006 R2,876.40 (start 01/12/2026), difference -R23.60; the letter names the signed quote as re-issued CP 130000005 R2,876.40 (start 01/12/2026): query with BrightRock.');
  assert.strictEqual(setup4({ rev: 2900.01, start: '01/12/2026' }).ck.filter(x => x.id === 'counter.noload').length, 1, 'one cent is a difference');
  assert.strictEqual(setup4({ rev: 2900, start: '01/12/2026' }).ck.filter(x => x.id === 'counter.noload').length, 0, 'the same premium to the cent: no check');
  const moved = setup4({ rev: 2876.4 });
  assert.strictEqual(moved.ck.filter(x => x.id === 'counter.noload').length, 0, 'the start date moved (01/12/2026 to 01/01/2027): explained, nothing');
  const lower = moved.ck.filter(x => /^counter\.(noload|reissue)$/.test(x.id) && /(lower|reduc|decreas)/i.test(x.message) || /cover (is |that )?(slightly )?(lower|reduc|decreas)/i.test(x.message)); assert.deepStrictEqual(lower.map(x => x.id + ': ' + x.message), [], 'no check speaks of lower cover');
  assert.strictEqual(setup4({ rev: 2876.4, start: '01/12/2026', rates: 'Smoker rates' }).ck.filter(x => x.id === 'counter.noload').length, 0, 'the rate set changed: explained, nothing');
  assert.strictEqual(setup4({ rev: 2876.4, start: '01/12/2026', rates: 'Non-smoker rates' }).ck.filter(x => x.id === 'counter.noload').length, 1, 'the same rate set: still a query');
  assert.strictEqual(setup4({ rev: 3100, loading: true, start: '01/12/2026' }).ck.filter(x => x.id === 'counter.noload').length, 0, 'with a loading a different premium is expected: nothing');
});
