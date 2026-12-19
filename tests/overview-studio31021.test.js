'use strict';
/* Client Overview Studio 3.10.21 (WR Skills Fixes 1, Paul's word; items 7-10 on Paul's yes 16:37): COUNTER OFFERS ON SERVICING QUOTES, AUTOMATIC ON LOAD, and the counter offer as the LIVE quote.
   On the INVENTED client Lena Voss (tests/fixtures/lena-voss.js) only: her policy 700700001 has a Counter Offer Letter folder with year folders 2024 and 2026; the 2026 letter names a RE-ISSUED original CP (130000005) that is
   not on file, so the counter offer is tied to the servicing quote on that policy. Every test fails on the released 3.10.20 (run with OV_APP pointing at a copy of 3.10.20's app folder). */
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
const sv = s => calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0];
const LETTER_NAME = 'BR COL - 130000005 130000006 - (L Voss).pdf';
const QUOTE_NAME = 'BR COL Quote - 130000006 - R3100.00 - 05.12.26 - (L Voss).pdf';
const REL = ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'];
/* the policy's current terms (its schedule printed them): Exclusion 1 on lump sum disability */
const CURRENT = { loadings: [], exclusions: [{ no: '1', type: 'Medical', what: 'Invented knee condition and anything that follows from it.', applies: [{ need: 'needs', column: 'permanent' }] }], src: { kind: 'schedule', file: 'BR schedule.pdf', date: '01/03/2026' } };
/* the counter offer letter: a 50% loading on the income protector, the knee exclusion kept, a new back exclusion on life cover */
const LETTER = { originalNumber: '130000005', revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, expires: '31/12/2026', cells: [
  { need: 'needs', column: 'recover', loading: 50, exclusions: [] }, { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['2*'] }],
  exclusions: [{ no: '1*', type: 'Medical', what: 'Invented knee condition and anything that follows from it.' }, { no: '2*', type: 'Medical', what: 'Invented lower back condition.' }] };
function setup(o) {
  o = o || {};
  const s = LV.build(OV), p = pol(s), q = sv(s);
  p.terms = JSON.parse(JSON.stringify(CURRENT)); p.termsCheck = { status: 'printed' };
  q.status = 'accepted'; q.uw = 'both'; q.signedDate = '20/11/2026';
  const files = [{ name: LETTER_NAME, rel: REL }, { name: QUOTE_NAME, rel: REL }];
  const pl = docs.counterPlan(s, files, { policyOf: rel => F.parsePolicyFolder(rel[0]).number });
  if (o.planOnly) return { s, pl, q, p };
  const root = pl.plans[0].root;
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  const c = calc.counterOffers(s, root)[0];
  check.settleAll(s);
  return { s, pl, q, p, c, root };
}

test('the page is 3.10.21 (compared as decimals), the changed scripts carry new tags', () => {
  assert.ok(['3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  ['ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-present', 'ov-pdf'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261211[fg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  assert.ok(/folders\.js\?v=(?:20261211[fg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/.test(app('overview.html')) && /folders-ui\.js\?v=(?:20261211[fg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/.test(app('overview.html')));
});

test('item 1: the Counter Offer Letter folder\'s NEWEST year is read, older years are history; the BR COL names are a letter and a quote', () => {
  assert.deepStrictEqual(docs.counterRole(LETTER_NAME), { role: 'letter', numbers: ['130000005', '130000006'] });
  assert.strictEqual(docs.counterRole(QUOTE_NAME).role, 'quote');
  assert.deepStrictEqual(docs.counterRole(QUOTE_NAME).numbers.slice(0, 1), ['130000006']);
  const dir = (name, kids) => ({ kind: 'directory', name, entries: () => (async function* () { for (const k of kids) yield [k.name, k]; })() });
  const file = name => ({ kind: 'file', name, getFile: async () => ({ name, size: 1, lastModified: 0 }) });
  const root = dir('Voss, Lena', [dir('BR Personal Covers - ' + LV.POLICY, [dir('Counter Offer Letter', [dir('2024', [file('BR COL - 120000001 120000002 - (L Voss).pdf')]), dir('2026', [file(LETTER_NAME), file(QUOTE_NAME)])])])]);
  return F.counterOfferDocuments({ handle: root, name: 'Voss, Lena' }).then(out => {
    const names = out.map(f => f.name);
    assert.ok(names.indexOf(LETTER_NAME) >= 0 && names.indexOf(QUOTE_NAME) >= 0, 'the 2026 letter and quote are listed: ' + names.join(', '));
    assert.ok(names.every(n => !/120000001/.test(n)), 'the 2024 letter is not loaded');
    assert.strictEqual(out.olderYears.length, 1); assert.match(out.olderYears[0], /Counter Offer Letter \\ 2024$/);
    assert.deepStrictEqual(out.filter(f => f.name === LETTER_NAME)[0].rel.slice(-1), ['2026']);
  });
});

test('item 2: a letter whose original CP is not on file is tied to the accepted servicing quote of THAT policy, with one amber check', () => {
  const { pl, q } = setup({ planOnly: true });
  assert.strictEqual(pl.plans.length, 1); assert.strictEqual(pl.plans[0].root, q, 'tied to the servicing quote on policy ' + LV.POLICY);
  assert.strictEqual(pl.plans[0].quote.name, QUOTE_NAME, 'its counter offer quote goes with it');
  const { s, c } = setup();
  assert.strictEqual(c.offer.originalNumber, '130000005');
  const tie = check.run(s, { ran: true }).problems.filter(x => x.id === 'counter.tie');
  assert.strictEqual(tie.length, 1); assert.strictEqual(tie[0].severity, 'amber');
  assert.strictEqual(tie[0].message, 'Counter offer CP 130000005 not on file; tied to servicing quote CP ' + LV.CP.shortfall + ' on policy ' + LV.POLICY + '.');
});

test('item 3 and 4: the letter fills the terms per pillar; compared with the policy\'s CURRENT terms (added, removed, changed), both shown, an amber check', () => {
  const { s, c, p } = setup();
  assert.deepStrictEqual(calc.policyTermLabels(p, 'ip'), [], 'an unsigned counter offer is not the policy\'s current terms');
  assert.deepStrictEqual(calc.policyTermLabels(p, 'lsd'), ['Exclusion 1']);
  const ch = calc.counterChanges(s, c);
  assert.strictEqual(ch.base, 'policy'); assert.ok(ch.baseKnown);
  assert.deepStrictEqual(ch.pillars.map(x => x.text), ['Life cover: Exclusion 2 (Invented lower back condition.) is added', 'Income protector: a 50% loading is added'], 'the knee exclusion is on both: no change on lump sum disability');
  const vp = check.run(s, { ran: true }).problems.filter(x => x.id === 'counter.vspolicy');
  assert.strictEqual(vp.length, 1); assert.match(vp[0].message, /against the current terms of policy 700700001: Life cover: .*Income protector: a 50% loading is added\. Both are shown; check which is right\./);
});

test('item 7: the counter offer is the LIVE quote; the original is replaced (never deleted); turned down, the original is on top again', () => {
  const { s, c, root } = setup();
  assert.strictEqual(calc.replacedBy(s, root), c); assert.strictEqual(calc.liveQuote(s, root), c);
  assert.strictEqual(calc.counterBadge(s, c), 'Counter offer · Pending client decision (expires 31/12/2026)');
  assert.strictEqual(calc.replacedBadge(c), 'Replaced by counter offer CP 130000006');
  assert.ok(s.blocks.svShortfall.quotes.indexOf(root) >= 0, 'the original stays in the file');
  c.offer.expires = null; assert.strictEqual(calc.counterBadge(s, c), 'Counter offer · Pending client decision (Expiry date not printed on the letter)');
  c.status = 'notaccepted';
  assert.strictEqual(calc.replacedBy(s, root), null); assert.strictEqual(calc.liveQuote(s, root), root, 'not accepted: the original is live again');
  assert.strictEqual(calc.counterBadge(s, c), 'Counter offer not accepted');
});

test('items 8 and 9: the banner says what changes per pillar, the premium and the expiry; the amber "waiting for signature" until Paul decides', () => {
  const { s, c } = setup();
  assert.strictEqual(calc.counterBanner(s, c), 'BrightRock counter offer: Life cover: Exclusion 2 (Invented lower back condition.) is added; Income protector: a 50% loading is added. Premium R2,900.00 to R3,100.00. Offer expires 31/12/2026. Not yet signed.');
  const w = () => check.run(s, { ran: true }).problems.filter(x => x.id === 'counter.wait');
  assert.strictEqual(w().length, 1); assert.strictEqual(w()[0].message, 'Counter offer waiting for the client\'s signature, expires 31/12/2026.');
  c.status = 'accepted'; assert.strictEqual(w().length, 0, 'accepted: no check');
  c.status = 'notaccepted'; assert.strictEqual(w().length, 0, 'not accepted: no check');
});

test('item 10: the client\'s view: before / after per pillar, the line "This replaces the quote you signed on <date> because <reason>"', () => {
  const { s, c } = setup();
  assert.deepStrictEqual(calc.counterBeforeAfter(s, c).map(r => [r.label, r.before, r.after]), [['Life cover', 'Standard terms', 'Exclusion 2'], ['Lump sum disability', 'Exclusion 1', 'Exclusion 1'], ['Income protector', 'Standard terms', '50% loading']]);
  assert.strictEqual(calc.counterReplaces(s, c), 'This replaces the quote you signed on 20/11/2026 because brightRock’s underwriters revised the terms.'.replace('brightRock', 'BrightRock'));
});
