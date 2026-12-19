'use strict';
/* Client Overview Studio 3.10.62 (WR Skills Fixes 1, Paul's yes 18/12 09:04; answer A 09:07): SIGNED QUOTE + COUNTER OFFER STATUS MARKERS.
   Every signed quote (servicing and new business) carries TWO markers, the same on the Studio, the PDF and the Presentation: 'Signed' + its stage.
   Stage 1 (no counter offer): 'Accepted · Pending underwriting'. Stage 2 (a counter offer waiting): the signed quote 'Underwriting terms issued', the counter offer
   'Counter offer · Pending client decision (expires dd/mm/yyyy)'. Stage 3 (the counter offer accepted): the signed quote 'Replaced by counter offer CP <n>' (kept, greyed),
   the counter offer 'Counter offer accepted'. Display only: no saved key; a status Paul chose by hand is never overwritten.
   Invented client Lena Voss (tests/fixtures/lena-voss.js), invented numbers. The stage checks fail on the released 3.10.61 (OV_APP = a copy of 3.10.61's app folder). */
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
const LETTER = { originalNumber: '130000005', revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 50, exclusions: [] }], exclusions: [] };
function stage(n, o) {
  o = o || {};
  const s = LV.build(OV), q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.status = 'accepted'; q.uw = o.uw || 'pending'; q.signedDate = '20/11/2026';
  let c = null;
  if (n >= 2) { docs.applyCounterLetter(s, q, LETTER, 'BR COL - 130000005 130000006 - (L Voss).pdf'); c = calc.counterOffers(s, q)[0]; }
  if (n >= 3) c.status = 'accepted';
  check.settleAll(s);
  return { s, q, c };
}
const has = n => typeof calc[n] === 'function';

test('stage 1: a signed quote with no counter offer is Signed + Accepted · Pending underwriting', () => {
  const { s, q } = stage(1);
  assert.ok(has('isSigned') && calc.isSigned(q), 'the Signed mark');
  assert.strictEqual(calc.statusText(q, s), 'Accepted · Pending underwriting');
  assert.strictEqual(calc.signedStage(s, q), null);
});
test('stage 2: a counter offer waiting: the signed quote reads Underwriting terms issued, the counter offer Counter offer · Pending client decision (expires ...)', () => {
  const { s, q, c } = stage(2);
  assert.ok(calc.isSigned(q) && !calc.isSigned(c), 'the counter offer is not itself the signed quote');
  assert.strictEqual(calc.statusText(q, s), 'Underwriting terms issued');
  assert.strictEqual(calc.statusClass(q, s), 'underwriting');
  assert.strictEqual(calc.statusText(c, s), 'Counter offer · Pending client decision (expires 31/12/2026)');
  assert.strictEqual(calc.counterBadge(s, c), 'Counter offer · Pending client decision (expires 31/12/2026)', 'answer A: the same wording everywhere');
});
test('stage 3: the counter offer accepted: the signed quote reads Replaced by counter offer CP n (greyed), the counter offer Counter offer accepted', () => {
  const { s, q, c } = stage(3);
  assert.strictEqual(calc.statusText(q, s), 'Replaced by counter offer CP 130000006');
  assert.strictEqual(calc.statusClass(q, s), 'replaced');
  assert.strictEqual(calc.statusText(c, s), 'Counter offer accepted');
  assert.ok(calc.allQuotes(s).indexOf(q) >= 0 && !q.removed, 'the signed quote is kept');
  assert.strictEqual(q.status, 'accepted', 'its saved status is untouched (display only)');
});
test('a counter offer not accepted: the signed quote is back on its own status; a reduced counter offer has the same wording', () => {
  const { s, q, c } = stage(2); c.status = 'notaccepted';
  assert.strictEqual(calc.signedStage(s, q), null);
  assert.strictEqual(calc.statusText(c, s), 'Counter offer not accepted');
  assert.ok(/Reduced counter offer \\u00b7 Pending client decision \(/.test(app('js/ov-calc.js')), 'the reduced counter offer\'s wording (its chain is tested in 3.10.29)');
});
test('Accepted · Reduction in progress keeps its badge and gets the Signed mark too', () => {
  const { s, q } = stage(1, { uw: 'reduction' });
  assert.ok(calc.isSigned(q));
  assert.strictEqual(calc.statusText(q, s), 'Accepted · Reduction in progress');
  const r = stage(2, { uw: 'reduction' });
  assert.strictEqual(calc.signedStage(r.s, r.q), null, 'a reduction in progress is never re-labelled by the stage');
});
test('a status Paul chose by hand (with loadings and exclusions) is never overwritten by the stage', () => {
  const { s, q } = stage(2, { uw: 'both' });
  assert.strictEqual(calc.signedStage(s, q), null);
  assert.ok(/^Accepted with loadings and exclusions/.test(calc.statusText(q, s)));
});
test('display only: nothing new is saved; a saved file gets the markers on opening', () => {
  const { s, q } = stage(2);
  const j = (x => typeof x === 'string' ? x : JSON.stringify(x))(store.toJSON(s));
  assert.ok(!/Underwriting terms issued|signedStage|"signed"\s*:/.test(j), 'no marker text or new key in the saved file');
  const s2 = store.fromJSON ? store.fromJSON(j) : null;
  if (s2) { check.settleAll(s2); const q2 = calc.allQuotes(s2).filter(x => x.id === q.id)[0]; assert.strictEqual(calc.statusText(q2, s2), 'Underwriting terms issued'); }
});
test('the Studio, the PDF and the Presentation all draw the Signed mark and the stage from calc', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js');
  assert.ok(/function signedMark\(/.test(ui) && /calc\.isSigned\(q\)/.test(ui) && /calc\.statusText\(q, state\)/.test(ui), 'Studio (statusText reads calc.signedStage first)');
  assert.ok(/calc\.isSigned\(q\)/.test(pdf) && /calc\.signedStage\(state, q\)/.test(pdf), 'PDF');
  assert.ok(/calc\.isSigned\(q\)/.test(pr) && /signedmark/.test(pr), 'Presentation');
});
test('version 3.10.62 and tags 20261218a', () => {
  assert.ok(['3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const html = app('overview.html');
  ['ov-schema.js', 'ov-calc.js', 'ov-ui.js', 'ov-present.js', 'ov-pdf.js'].forEach(f => assert.ok((html.indexOf(f + '?v=20261218a') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)) || (html.indexOf(f + '?v=20261218b') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)) || (html.indexOf(f + '?v=20261218c') >= 0 || (html.indexOf(f + '?v=20261219a') >= 0 || html.indexOf(f + '?v=20261219b') >= 0)), f));
});
