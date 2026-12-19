'use strict';
/* Client Overview Studio 3.9.4 (Paul's GO 05/12 11:58, relayed by the Fix Skills chat). On the INVENTED client Lena Voss only. (1a) the Presentation's status badge offers the Studio's own statuses and the choice is the adviser's (statusBy);
   (1b) no "Disability to age" on the Presentation's heading cards; (2) Wealth Revolution / Paul / WR is shown as Paul Kafentzis, another broker as printed; (3) an older quote: the policy's own CP decides (same CP accepted, another CP
   not accepted), a later accepted quote means not accepted, nothing proves it: an amber Studio check with the evidence. Every test fails on 3.9.3 (run with OV_APP=<a 3.9.3 app folder>). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const pol = s => s.blocks.policies.items[0];

/* An older servicing FNA of the last review (12/12/2025, CP 130000555) on Lena's policy, still at Pending */
function withOld(s, extra) {
  const q = store.addQuote(s, 'svfna', Object.assign({ insurer: 'BrightRock', number: '130000555', date: '12/12/2025', status: 'pending', onPolicy: { id: pol(s).id, insurer: 'BrightRock', number: pol(s).policyNo }, lines: [] }, extra || {}));
  return q;
}
const checksOf = (s, id) => check.run(s, { ran: true }).problems.filter(p => p.id === id);

test('(3) the current policy was issued from THIS quote\'s CP: accepted, "now policy <number>", on every output (one function)', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '130000555'; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '01/02/2026', file: 'BR Cover Summary - 700700001.pdf' });
  const q = withOld(s);
  assert.strictEqual(typeof calc.acceptanceOf, 'function', 'calc.acceptanceOf exists');
  const a = calc.acceptanceOf(s, q);
  assert.strictEqual(a.verdict, 'accepted');
  assert.ok(/BR Cover Summary - 700700001\.pdf/.test(a.why) && /CP 130000555/.test(a.why), a.why);
  assert.strictEqual(calc.statusText(q, s), 'Accepted · now policy ' + p.policyNo);
  assert.strictEqual(calc.statusClass(q, s), 'accepted');
  assert.strictEqual(q.status, 'pending', 'worked out, never stored');
  assert.strictEqual(checksOf(s, 'accept.unconfirmed').length, 0);
});

test('(3) the policy was issued from ANOTHER CP (its schedule dated on or after the quote): Not accepted, the evidence named', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '130000999'; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '15/03/2026', file: 'BR Cover Summary - 700700001.pdf' });
  const q = withOld(s), a = calc.acceptanceOf(s, q);
  assert.strictEqual(a.verdict, 'notaccepted');
  assert.ok(/CP 130000999/.test(a.why) && /not from this quote \(CP 130000555\)/.test(a.why), a.why);
  assert.strictEqual(calc.statusText(q, s), 'Not accepted');
  assert.strictEqual(calc.statusClass(q, s), 'notaccepted');
});

test('(3) a schedule dated BEFORE the quote proves nothing; nothing else on file: the amber Studio check with what was looked at', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '130000999'; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '01/06/2025', file: 'BR Cover Summary - 700700001.pdf' });
  const q = withOld(s), a = calc.acceptanceOf(s, q);
  assert.strictEqual(a.verdict, null);
  assert.ok(/^Acceptance not confirmed/.test(a.why) && /BR Cover Summary - 700700001\.pdf \(dated 01\/06\/2025\) names CP 130000999/.test(a.why), a.why);
  assert.strictEqual(calc.statusText(q, s), 'Pending client decision');
  const c = checksOf(s, 'accept.unconfirmed');
  assert.strictEqual(c.length, 1); assert.strictEqual(c[0].short, 'Acceptance not confirmed');
  assert.ok(!/accept\.unconfirmed/.test(app('js/ov-pdf.js')) && !/accept\.unconfirmed/.test(app('js/ov-present.js')), 'the check is never drawn in the PDF or the Presentation');
});

test('(3) a later accepted quote of the same kind on the same policy, or a signed acceptance document: decided', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = ''; const q = withOld(s);
  const later = store.addQuote(s, 'svfna', { insurer: 'BrightRock', number: '130000666', date: '10/02/2026', status: 'accepted', uw: 'standard', onPolicy: q.onPolicy, lines: [] });
  assert.strictEqual(calc.acceptanceOf(s, q).verdict, 'notaccepted');
  later.removed = true;
  s.documents = (s.documents || []).concat([{ file: 'BR Serv FNA - 130000555 - SIGNED.pdf', block: 'svFna' }]);
  assert.strictEqual(calc.acceptanceOf(s, q).verdict, 'accepted');
});

/* 3.9.4 fix (the Fix Skills chat's test on a real client): the schedule prints NO cover proposal number, the later accepted quote sits in ANOTHER servicing block on the same policy, the later schedule does not match the quote */
const svQuote = (s, kind, num, date, status, extra) => store.addQuote(s, kind, Object.assign({ insurer: 'BrightRock', number: num, date, status, uw: status === 'accepted' ? 'pending' : undefined, onPolicy: { id: pol(s).id, insurer: 'BrightRock', number: pol(s).policyNo }, lines: [] }, extra || {}));
function olderWithLines(s, premium, factor) {
  const q = withOld(s, { premium });
  q.lines = pol(s).lines.filter(l => !l.removed).map(l => { const n = store.newLine(l.type, JSON.parse(JSON.stringify(l))); ['life', 'sev', 'lsd'].forEach(k => { if (n[k] && typeof n[k].lump === 'number') n[k].lump = Math.round(n[k].lump * factor); }); return n; });
  return q;
}

test('(3a) a later ACCEPTED quote in ANOTHER servicing block on the same policy: Not accepted (no CP on the schedule)', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '';
  const q = withOld(s);
  svQuote(s, 'svshortfall', '130000888', '25/11/2026', 'accepted');
  const a = calc.acceptanceOf(s, q);
  assert.strictEqual(a.verdict, 'notaccepted', a.why);
  assert.ok(/130000888/.test(a.why), a.why);
  assert.strictEqual(calc.statusText(q, s), 'Not accepted');
  assert.strictEqual(checksOf(s, 'accept.unconfirmed').length, 0, 'decided: no amber check');
});

test('(3a) a later accepted quote on ANOTHER policy decides nothing', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '';
  const q = withOld(s);
  store.addQuote(s, 'svshortfall', { insurer: 'BrightRock', number: '130000889', date: '25/11/2026', status: 'accepted', uw: 'pending', onPolicy: { id: null, insurer: 'BrightRock', number: '700999999' }, lines: [] });
  assert.strictEqual(calc.acceptanceOf(s, q).verdict, null);
});

test('(3b) a current schedule dated after the quote whose premium AND cover do not match it: Not accepted, the evidence named', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = ''; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '01/03/2026', file: 'BR Cover Summary - scanned.pdf' });
  const q = olderWithLines(s, 3100, 1.5);
  const a = calc.acceptanceOf(s, q);
  assert.strictEqual(a.verdict, 'notaccepted', a.why);
  assert.ok(/BR Cover Summary - scanned\.pdf/.test(a.why) && /premium R2,300/.test(a.why) && /R3,100/.test(a.why) && /not taken up/.test(a.why), a.why);
});

test('(3b) the schedule matches the quote, or is dated before it: no verdict from the figures', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = ''; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '01/03/2026' });
  const q = olderWithLines(s, 2300, 1);
  assert.strictEqual(calc.acceptanceOf(s, q).verdict, null, 'same figures: not judged');
  const s2 = LV.build(OV), p2 = pol(s2); p2.quoteNo = ''; p2.src = Object.assign({}, p2.src, { docDate: '01/06/2025' });
  assert.strictEqual(calc.acceptanceOf(s2, olderWithLines(s2, 3100, 1.5)).verdict, null, 'dated before the quote');
});

test('(3) the real shape: no CP on the schedule, a later accepted quote in another servicing block, a non-matching later schedule: NOT ACCEPTED', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = ''; p.src = Object.assign({}, p.src, { kind: 'schedule', docDate: '01/03/2026', file: 'BR Cover Summary - scanned.pdf' });
  const q = olderWithLines(s, 3100, 1.5);
  svQuote(s, 'svchange', '130000901', '27/11/2026', 'accepted');
  assert.strictEqual(calc.acceptanceOf(s, q).verdict, 'notaccepted');
  assert.strictEqual(calc.statusClass(q, s), 'notaccepted');
  assert.strictEqual(checksOf(s, 'accept.unconfirmed').length, 0);
});

test('(3) Paul\'s own status always wins; a quote of THIS review is never judged', () => {
  const s = LV.build(OV), p = pol(s); p.quoteNo = '130000999'; p.src = Object.assign({}, p.src, { docDate: '15/03/2026' });
  const q = withOld(s), i = s.blocks.svFna.quotes.indexOf(q);
  store.setStatus(s, 'blocks.svFna.quotes.' + i, 'pending');
  assert.strictEqual(q.statusBy, 'person');
  assert.strictEqual(calc.acceptanceOf(s, q), null, 'set by Paul: not judged');
  assert.strictEqual(calc.statusText(q, s), 'Pending client decision');
  const now = store.addQuote(s, 'svfna', { insurer: 'BrightRock', number: '130000777', date: '02/12/2026', status: 'pending', onPolicy: q.onPolicy, lines: [] });
  assert.strictEqual(calc.acceptanceOf(s, now), null, 'this review\'s quote');
});

test('(1a) the Presentation\'s status list is the Studio\'s own statuses plus Not accepted; a choice is the adviser\'s and survives Save and Open', () => {
  assert.deepStrictEqual(calc.STATUS_CHOICES.map(c => c.l), ['Pending client decision', 'Accepted · Pending underwriting', 'Accepted · Reduction in progress', 'Accepted at standard rates', 'Accepted with loadings', 'Accepted with exclusions', 'Accepted with loadings and exclusions', 'Declined (health)', 'Declined (other)', 'Not accepted']);
  const s = LV.build(OV), q = withOld(s), path0 = 'blocks.svFna.quotes.' + s.blocks.svFna.quotes.indexOf(q);
  store.setStatusChoice(s, path0, 'uw:loadings');
  assert.deepStrictEqual([q.status, q.uw, q.statusBy], ['accepted', 'loadings', 'person']);
  assert.strictEqual(calc.statusChoice(q), 'uw:loadings');
  assert.strictEqual(calc.statusText(q, s), 'Accepted with loadings');
  const back = store.fromJSON(store.toJSON(s)), q2 = store.findQuote(back, q.id);
  assert.deepStrictEqual([q2.status, q2.uw, q2.statusBy], ['accepted', 'loadings', 'person']);
  store.setStatusChoice(s, path0, 'notaccepted'); assert.strictEqual(calc.statusText(q, s), 'Not accepted');
  const ui = app('js/ov-ui.js');
  assert.ok(/function setQuoteStatus\(/.test(ui) && /function saveOverviewOnly\(/.test(ui) && /FU\.saveRenamed\(fileHandle, name, blob/.test(ui), 'saved in place through saveRenamed (renamed "- updated dd.mm.yy", never copied)');
  assert.ok(/data-act="stmenu"/.test(app('js/ov-present.js')), 'the badge is a button in the Presentation');
});

test('(1b) the Presentation\'s heading cards carry no "Disability to age"; the Studio and the PDF keep it', () => {
  assert.ok(!/Disability to age/.test(app('js/ov-present.js')), 'not on any Presentation heading card');
  assert.ok(/Disability to age/.test(app('js/ov-ui.js')) && /Disability to age/.test(app('js/ov-pdf.js')), 'the Studio and the PDF unchanged');
});

test('(2) Wealth Revolution, Paul or WR in any spelling is "Paul Kafentzis"; another broker as printed; the specialists keep their names', () => {
  ['Paul K', 'Paul Kafentzis', 'Wealth Revolution', 'WealthRevolution', 'WR', 'wealth revolution (Pty) Ltd'].forEach(w => { const b = calc.brokerOf({ docBroker: w }); assert.deepStrictEqual([b.st, b.text], ['wr', 'Paul Kafentzis'], w); });
  assert.strictEqual(calc.brokerOf({ brokerFolder: 'pk' }).text, 'Paul Kafentzis', 'the folder (Linked to PK)');
  assert.deepStrictEqual([calc.brokerOf({ docBroker: 'Jan van Tonder (Acme Brokers)' }).st, calc.brokerOf({ docBroker: 'Jan van Tonder (Acme Brokers)' }).text], ['not', 'Jan van Tonder (Acme Brokers)'], 'another broker as printed');
  assert.strictEqual(calc.brokerOf({ ffBroker: 'Paul K', key: 'medical' }).text, 'Wealth Revolution (Valerie)');
  assert.strictEqual(calc.brokerOf({ ffBroker: 'Cameron Maritz', key: 'shortterm' }).text, 'Wealth Revolution (Cameron)');
});

test('version 3.9.4, contract revision kk (one optional key, statusBy)', () => {
  assert.match(OV.schema.pageVersion, /^(3\.9\.4|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/);
  assert.ok(/Revision kk/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8')));
});
