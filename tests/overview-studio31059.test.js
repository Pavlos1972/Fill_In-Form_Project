'use strict';
/* Client Overview Studio 3.10.59 (WR Skills Fixes 1, Paul's yes 17/12 15:07; the freeze lifted for these two items only):
   (1) 'Why this quote' is always visible on the quote card with Edit and Clear; what Paul types or clears is saved exactly; the PDF and the Presentation show only the current text. A reason written before a change (the
       quote's status changed, or a quote it names by CP / quote number was removed or is no longer shown) gets ONE amber Studio-only line (why.stale) until Paul edits it, clears it or ticks Still correct; the text is
       never changed or deleted by itself. A reason saved before 3.10.59 takes today's status and numbers on opening (no false amber). A number naming no shown quote (a policy number) never flags.
   (2) a new status 'Accepted · Reduction in progress' (uw 'reduction') after 'Accepted · Pending underwriting': counts as accepted everywhere (rule 19: quotes dated on or before it declined, a later one stays Pending).
   INVENTED client Lena Voss, invented numbers only. Every test fails on the released 3.10.58 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, check } = OV; const docs = () => OV.docs;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const SF = '130000001', RD = '130000002', IN = '130000003', POL = '700700001';
const WHY = 'Asked for after the shortfall quote CP ' + SF + ' was too dear; keeps policy ' + POL + ' close to the budget.';
function client() {
  const s = LV.build(OV), q = n => calc.allQuotes(s).filter(x => x.number === n)[0];
  const path0 = n => { const x = q(n), b = schema.blockOfQuote[x.kind]; return 'blocks.' + b + '.quotes.' + s.blocks[b].quotes.indexOf(x); };
  return { s, q, path0 };
}
const stale = s => check.run(s, { ran: true }).problems.filter(p => p.id === 'why.stale');

test('(1) a reason names a quote that is later REMOVED: one amber Studio line naming it; the text is never changed', () => {
  const { s, q, path0 } = client(), r = q(RD);
  r.why = WHY; calc.whyMark(s, r);
  assert.deepStrictEqual(r.whyBase.refs, [SF], 'only the shown quote\'s number is kept, never the policy number');
  assert.strictEqual(stale(s).length, 0, 'no amber while nothing changed');
  store.setRemoved(s, path0(SF), true);
  const w = stale(s);
  assert.strictEqual(w.length, 1);
  assert.match(w[0].message, /^Why this quote was written before CP 130000001 was removed or is no longer shown - check it still holds/);
  assert.strictEqual(w[0].severity, 'amber');
  assert.strictEqual(r.why, WHY, 'the text is untouched');
});

test('(1) a reason written before the STATUS changed: amber; Edit, Clear and Still correct each clear it', () => {
  ['edit', 'clear', 'ok'].forEach(way => {
    const { s, q, path0 } = client(), r = q(RD);
    r.why = WHY; calc.whyMark(s, r);
    store.setStatusChoice(s, path0(RD), 'uw:reduction');
    const w = stale(s); assert.strictEqual(w.length, 1, way);
    assert.match(w[0].message, /written before the status changed to Accepted · Reduction in progress - check it still holds/);
    if (way === 'edit') { r.why = 'The client chose the lower premium.'; calc.whyMark(s, r); }
    if (way === 'clear') { r.why = ''; calc.whyMark(s, r); assert.strictEqual(r.whyBase, undefined); assert.strictEqual(calc.whyText(r), ''); }
    if (way === 'ok') { calc.whyMark(s, r); assert.strictEqual(r.why, WHY, 'Still correct keeps the text'); }
    assert.strictEqual(stale(s).length, 0, way + ' clears the amber line');
  });
});

test('(1) saved exactly and opened again: the base travels with the file; a reason saved before 3.10.59 takes today\'s status and numbers (no false amber)', () => {
  const { s, q, path0 } = client(), r = q(RD);
  r.why = '  Two  spaces kept as typed  '; calc.whyMark(s, r);
  store.setStatusChoice(s, path0(RD), 'uw:reduction');
  const o = store.fromJSON(store.toJSON(s)), r2 = calc.allQuotes(o).filter(x => x.number === RD)[0];
  assert.strictEqual(r2.why, '  Two  spaces kept as typed  ', 'saved exactly');
  assert.strictEqual(stale(o).length, 1, 'still flagged after Save and Open');
  const old = JSON.parse(store.toJSON(s)); Object.keys(old.blocks).forEach(b => (old.blocks[b].quotes || []).forEach(x => delete x.whyBase));
  const o2 = store.fromJSON(JSON.stringify(old)), r3 = calc.allQuotes(o2).filter(x => x.number === RD)[0];
  assert.strictEqual(r3.whyBase.status, 'uw:reduction');
  assert.strictEqual(stale(o2).length, 0, 'an older file opens with no amber line');
});

test('(1) the Studio card: the reason shown with Edit and Clear, Still correct only while flagged; the PDF and the Presentation print only the current text', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /function whyBox\(q, p\)/);
  assert.match(ui, /data-whyedit="/); assert.match(ui, /data-whyclear="/); assert.match(ui, /data-whyok="/); assert.match(ui, /Still correct/);
  assert.match(ui, /decision \+= whyBox\(q, p\);/);
  assert.match(app('js/ov-pdf.js'), /var wy = calc\.(whyText|clientWhy)\(q\); if \(wy\)/);
  assert.match(app('js/ov-present.js'), /why: calc\.(whyText|clientWhy)\(q\)/);
});

test('(2) Accepted · Reduction in progress: after Pending underwriting in the list, its own badge, counts as ACCEPTED (rule 19 by date)', () => {
  assert.deepStrictEqual(schema.UW.map(u => u.id).slice(0, 3), ['pending', 'reduction', 'standard']);
  assert.deepStrictEqual(calc.STATUS_CHOICES.map(c => c.l).slice(0, 4), ['Pending client decision', 'Accepted · Pending underwriting', 'Accepted · Reduction in progress', 'Accepted at standard rates']);
  const { s, q, path0 } = client();
  q(IN).date = '25/11/2026';          // issued after the accepted quote
  const r = store.setStatusChoice(s, path0(RD), 'uw:reduction');
  assert.deepStrictEqual([r.status, r.uw], ['accepted', 'reduction']);
  assert.strictEqual(calc.statusChoice(r), 'uw:reduction');
  assert.strictEqual(calc.statusText(r, s), 'Accepted · Reduction in progress');
  assert.strictEqual(calc.statusClass(r, s), 'underwriting', 'styled as Pending underwriting');
  assert.strictEqual(calc.accepted(r), true);
  assert.strictEqual(q(SF).status, 'notaccepted', 'a competitor dated on the same day is declined (rule 19)');
  assert.strictEqual(q(IN).status, 'pending', 'a quote dated after it stays Pending');
  const o = store.fromJSON(store.toJSON(s)), r2 = calc.allQuotes(o).filter(x => x.number === RD)[0];
  assert.deepStrictEqual([r2.status, r2.uw], ['accepted', 'reduction'], 'kept on Save and Open');
});

test('(2) no insurer terms block while the reduction is in progress; the version, the contract revision and the tags', () => {
  assert.match(app('js/ov-pdf.js'), /u === 'reduction'/);
  assert.match(app('js/ov-present.js'), /u === 'reduction'/);
  assert.ok(['3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const c = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8');
  assert.match(c, /Revision uuu[^\n]*`reduction`[^\n]*`whyBase`/);
  const h = app('overview.html');
  ['css/overview.css', 'js/ov-schema.js', 'js/ov-calc.js', 'js/ov-store.js', 'js/ov-check.js', 'js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)), f));
});

/* (3) Paul 17/12 15:13 and 15:16: a SERVICING REDUCTION quote whose SIGNED copy is in Quotes (Accepted) is 'Accepted · Reduction in progress' on Load */
const ACC = ['BR Personal Covers - ' + POL, 'Quotes (Accepted)', '2026'];
test('(3) a servicing reduced quote with its SIGNED copy in Quotes (Accepted): Accepted · Reduction in progress on Load; rule 19 declines the earlier competitor', () => {
  const { s, q } = client();
  docs().signedCopies(s, [{ name: 'BR_Servicing_Reduced_Quote_-_' + RD + '_-_(L_Voss)_-_signed.pdf', rel: ACC }]);
  const r = q(RD);
  assert.deepStrictEqual([r.status, r.uw, r.statusBy], ['accepted', 'reduction', 'signed']);
  assert.strictEqual(calc.statusText(r, s), 'Accepted · Reduction in progress');
  assert.strictEqual(q(SF).status, 'notaccepted', 'the competitor dated on the same day is declined');
});
test('(3) an UNSIGNED copy in Quotes (Accepted) does not set it; a signed copy outside Quotes (Accepted) keeps Pending underwriting', () => {
  let { s, q } = client();
  docs().signedCopies(s, [{ name: 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss).pdf', rel: ACC }]);
  assert.notStrictEqual(q(RD).uw, 'reduction', 'unsigned: no Reduction in progress');
  docs().signedCopies(s, [{ name: 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss) - signed.pdf', rel: ACC }]);
  assert.strictEqual(q(RD).uw, 'reduction', 'then its signed copy there sets it');
  ({ s, q } = client());
  docs().signedCopies(s, [{ name: 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss) - signed.pdf', rel: ['BR Personal Covers - ' + POL, 'Review 2026'] }]);
  assert.deepStrictEqual([q(RD).status, q(RD).uw], ['accepted', 'pending'], 'signed, not in Quotes (Accepted): the existing rule');
});
test('(3) a new-business quote and another servicing kind in Quotes (Accepted), signed: Pending underwriting as before; a status Paul picked by hand stays', () => {
  let { s, q, path0 } = client();
  const nb = JSON.parse(JSON.stringify(q(RD))); nb.id = 'nb1'; nb.kind = 'reduced'; nb.number = '130000009'; delete nb.onPolicy; nb.servicing = false; s.blocks.reduced.quotes.push(nb);
  docs().signedCopies(s, [{ name: 'BR Reduced Quote - 130000009 - (L Voss) - signed.pdf', rel: ['Quotes (Accepted)'] }, { name: 'BR Servicing Increase Quote - ' + IN + ' - (L Voss) - signed.pdf', rel: ACC }]);
  assert.deepStrictEqual([nb.status, nb.uw], ['accepted', 'pending'], 'new business');
  assert.deepStrictEqual([q(IN).status, q(IN).uw], ['accepted', 'pending'], 'a servicing increase');
  ({ s, q, path0 } = client());
  store.setStatusChoice(s, path0(RD), 'uw:standard');
  docs().signedCopies(s, [{ name: 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss) - signed.pdf', rel: ACC }]);
  assert.deepStrictEqual([q(RD).status, q(RD).uw], ['accepted', 'standard'], 'Paul\'s choice kept');
  ({ s, q, path0 } = client());
  q(RD).status = 'accepted'; q(RD).uw = 'pending'; q(RD).statusBy = 'signed'; store.setUw(s, path0(RD), 'pending');          // accepted by its signed copy, then Paul picks the step himself
  docs().signedCopies(s, [{ name: 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss) - signed.pdf', rel: ACC }]);
  assert.strictEqual(q(RD).statusBy, 'person', 'picking the underwriting step marks it as Paul\'s');
  assert.strictEqual(q(RD).uw, 'pending', 'an underwriting step picked by hand is Paul\'s');
});
test('(3) a quote an earlier Load set to Accepted · Pending underwriting by its signed copy moves on to Reduction in progress', () => {
  const { s, q } = client(), r = q(RD);
  r.status = 'accepted'; r.uw = 'pending'; r.statusBy = 'signed'; r.signedFile = 'BR Servicing Reduced Quote - ' + RD + ' - (L Voss) - signed.pdf';
  docs().signedCopies(s, [{ name: r.signedFile, rel: ACC }]);
  assert.strictEqual(r.uw, 'reduction');
});
