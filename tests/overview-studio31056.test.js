/* Studio 3.10.56 (rule 52, WR Skills Fixes 1, Paul's word 16/12 20:43 and his yes 21:03): 'If it's in the email then it is confirmed and must be added to the pdf and presentation.' A loading, an exclusion and the reason for
   them read from the INSURER'S OWN document (its counter offer letter, a schedule or quote's Underwriting terms page, the underwriter's e-mail) are confirmed by the document on Load (st 'confirmed', by 'page', match 'document'):
   no amber, no Terms checked / Reason checked, printed on the PDF and shown in the Presentation. Only text not tied to an insurer document stays amber; what Paul typed is never changed; a saved file's insurer-sourced amber is
   confirmed on opening with one Checks note. Invented clients only ("Test, Mara"; "Test, Olav"), invented numbers and figures. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.FF = { util: require('../app/js/util.js') };
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const schema = require(path.join(APP, 'js/ov-schema.js'));
const calc = require(path.join(APP, 'js/ov-calc.js'));
const store = require(path.join(APP, 'js/ov-store.js'));
const check = require(path.join(APP, 'js/ov-check.js'));
const docs = require(path.join(APP, 'js/ov-docs.js'));
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

const v = x => ({ v: x });
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: v('Mara'), sname: v('Test'), net: v('R 48 000.00'), ip_age: v('65'), date: v('02/12/2026') }, l: { kids: [], debts: [], risk: [] } };
const fresh = () => { const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ), 'ff.json'); return s; };
const LINE = { type: 'household', life: { lump: 640000, monthly: 3100 }, sev: { lump: 210000 }, lsd: { lump: 330000, monthly: 1700 }, ip: { monthly: 12500 }, abi: 6 };
const quote = (s, number) => docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number, date: '01/12/2026', premium: 3870, lines: [LINE] }, 'BR ' + number + '.pdf').quote;
const qpath = (s, q) => 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q);
const accepted = (s, q) => { store.setStatus(s, qpath(s, q), 'accepted'); store.setUw(s, qpath(s, q), 'both'); return q; };
const LETTER = { originalNumber: '712300400', revisedNumber: '712300455', origPremium: 3870, revPremium: 4190, startDate: '01/01/2027', expires: '31/12/2026', termsPage: 3, exclusionsPage: 4,
  cells: [{ need: 'needs', column: 'recover', loading: 0, exclusions: ['2*'] }, { need: 'needs', column: 'permanent', loading: 0, exclusions: ['3*'] }],
  exclusions: [{ no: '2*', type: 'Medical', what: 'We will not pay a claim that arises from any condition of the left knee.', page: 4 }, { no: '3*', type: 'Medical', what: 'We will not pay a claim that arises from any condition of the neck.', page: 4 }] };
const UW = o => Object.assign({ subject: 'Cover proposal number: 712300455 - Life insured: Mara Test', from: 'New Business Underwriting <underwriting@brightrock.co.za>', date: '28/11/2026', numbers: ['712300455'], reason: 'Knee and neck findings at the medical examination.', kind: 'medical' }, o || {});
const counter = s => { const q = accepted(s, quote(s, '712300400')); return { q, c: docs.applyCounterLetter(s, q, LETTER, 'BR COL - 712300400 712300455.pdf').quote }; };

test('(1) a new-business counter offer: the letter\u2019s exclusions and the underwriter\u2019s e-mail (.msg, sender at the insurer) are confirmed on Load, nothing to tick, and shown to the client', () => {
  const s = fresh(), { c } = counter(s);
  assert.ok(c.terms.exclusions.length === 2 && c.terms.exclusions.every(e => e.st === 'confirmed' && e.by === 'page' && e.match === 'document' && e.src.kind === 'counteroffer'), 'the letter\u2019s exclusions are the insurer\u2019s own: confirmed');
  assert.strictEqual(docs.applyReason(c, UW(), 'BR UW reason - 712300455.msg'), 'set');
  const r = c.terms.reason; assert.deepStrictEqual([r.st, r.by, r.match, r.src.kind, r.src.sender], ['confirmed', 'page', 'document', 'uwemail', 'New Business Underwriting <underwriting@brightrock.co.za>']);
  assert.strictEqual(calc.termsToCheck(c), 0, 'no Terms checked needed');
  assert.strictEqual(c.st, 'confirmed', 'a counter offer known only from its letter is checked with its terms');
  const sm = calc.termsSummary(c, { client: true }); assert.ok(sm.reason && /Knee and neck/.test(sm.reason.text), 'the reason goes to the PDF and the Presentation (both draw termsSummary with client: true)'); assert.strictEqual(sm.exclusions.length, 2);
  assert.ok(!check.run(s, { ran: true, done: { fna: true } }).problems.some(p => p.id === 'counter.terms'), 'no amber terms check');
  // the same through the manual Add the underwriter's e-mail
  const s2 = fresh(), { c: c2 } = counter(s2); const a = docs.applyUwEmail(s2, UW(), 'pasted e-mail', { quote: c2 }); assert.strictEqual(a.set, true); assert.strictEqual(a.confirmed, true); assert.strictEqual(c2.terms.reason.st, 'confirmed');
  // an insurer reply recognised by its own wording on this computer (no sender line) is the insurer's too
  const s3 = fresh(), { c: c3 } = counter(s3); docs.applyReason(c3, UW({ from: null }), 'x.eml', { local: true }); assert.strictEqual(c3.terms.reason.st, 'confirmed');
});

test('(2) a servicing policy with a .eml reason from its insurer: confirmed and shown; the PDF and the Presentation read it through the same client view', () => {
  const s = fresh(), it = { id: 'pol-a', insurer: 'Liberty', policyNo: '7004005006', terms: { loadings: [{ benefit: 'Life cover', pct: 25, column: 'death', need: 'needs', st: 'confirmed', by: 'page', match: 'document', src: { kind: 'schedule', file: 'Lib PS.pdf' } }], exclusions: [] }, lines: [], st: 'confirmed', by: 'page' };
  s.blocks.policies.items.push(it);
  assert.strictEqual(docs.applyReason(it, UW({ from: 'Liberty Underwriting <uw.team@liberty.co.za>', numbers: ['7004005006'], reason: 'Raised cholesterol on the blood test.' }), 'Lib Underwriting reason - 7004005006.eml'), 'set');
  assert.strictEqual(calc.itemReason(it).st, 'confirmed'); assert.ok(calc.reasonShown(calc.itemReason(it), true), 'shown to the client');
  assert.ok(/insurer\\u2019s own e-mail, so it is confirmed/.test(app('js/ov-ui.js')), 'the Load says it is confirmed');
});

test('(3) a saved overview with insurer-sourced terms and reason still amber: confirmed on opening, one Checks note (not counted); a typed or ticked one and a non-insurer e-mail stay as they are', () => {
  const s = fresh(), { c } = counter(s);
  c.terms.exclusions.forEach(e => { e.st = 'verify'; delete e.match; }); c.st = 'verify';
  c.terms.reason = { text: 'Knee and neck findings.', kind: 'medical', st: 'verify', by: 'page', src: { kind: 'uwemail', file: 'BR UW.msg', sender: 'underwriting@brightrock.co.za', date: '28/11/2026' } };
  const it = { id: 'pol-b', insurer: 'Old Mutual', policyNo: '5550001112', terms: { loadings: [{ benefit: 'Life cover', pct: 50, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'OM PS.pdf' } }], exclusions: [], reason: { text: 'Typed by the adviser.', st: 'verify', by: 'person' } }, lines: [], st: 'confirmed', by: 'page' };
  const it2 = { id: 'pol-c', insurer: 'Hollard', policyNo: '9990001113', terms: { loadings: [{ benefit: 'Life cover', pct: 20, st: 'confirmed', by: 'person', src: { kind: 'schedule', file: 'H PS.pdf' } }], exclusions: [], reason: { text: 'From a forwarded note.', st: 'verify', by: 'page', src: { kind: 'uwemail', file: 'note.eml', sender: 'office@example.com' } } }, lines: [], st: 'confirmed', by: 'page' };
  s.blocks.policies.items.push(it, it2);
  const o = store.fromJSON(store.toJSON(s)), oc = o.blocks.fna.quotes.filter(x => x.counterOf)[0], op = o.blocks.policies.items.filter(x => x.id === 'pol-b')[0], op2 = o.blocks.policies.items.filter(x => x.id === 'pol-c')[0];
  assert.ok(oc.terms.exclusions.every(e => e.st === 'confirmed' && e.match === 'document'), 'the letter\u2019s rows confirmed on opening');
  assert.deepStrictEqual([oc.terms.reason.st, oc.terms.reason.match], ['confirmed', 'document'], 'the insurer\u2019s e-mail reason confirmed on opening'); assert.strictEqual(oc.st, 'confirmed');
  assert.strictEqual(op.terms.loadings[0].st, 'confirmed', 'a schedule\u2019s loading confirmed'); assert.deepStrictEqual([op.terms.reason.st, op.terms.reason.by, op.terms.reason.text], ['verify', 'person', 'Typed by the adviser.'], 'what the adviser typed is never re-statused');
  assert.deepStrictEqual([op2.terms.loadings[0].by, op2.terms.reason.st], ['person', 'verify'], 'a ticked row untouched; a reason from a sender who is not an insurer stays amber');
  const notes = (o.guardFix || []).filter(x => x.kind === 'terms52'); assert.strictEqual(notes.length, 2, 'one note for the counter offer, one for the policy'); assert.ok(/rule 52/.test(notes[0].text));
  const ps = check.run(o, { ran: true, done: { fna: true } }).problems, n52 = ps.filter(p => p.id === 'guard.terms52');
  assert.strictEqual(n52.length, 2); assert.ok(!check.realOnes(ps).some(p => p.id === 'guard.terms52'), 'a note in Checks, never counted or amber');
  const again = store.fromJSON(store.toJSON(o)); assert.strictEqual((again.guardFix || []).filter(x => x.kind === 'terms52').length, 0, 'said once: nothing left to confirm the next time');
});

test('(4) a reason or term Paul typed or ticked is never overwritten by a reading; a reason the page confirmed from a document may be read again from a newer insurer e-mail', () => {
  const s = fresh(), { c } = counter(s);
  c.terms.reason = { text: 'Paul\u2019s own words.', st: 'confirmed', by: 'person' };
  assert.strictEqual(docs.applyReason(c, UW(), 'later.msg'), 'kept'); assert.strictEqual(docs.applyUwEmail(s, UW(), 'later.msg', { quote: c }).kept, true); assert.strictEqual(c.terms.reason.text, 'Paul\u2019s own words.');
  c.terms.exclusions[0].by = 'person'; c.terms.exclusions[0].what = 'Typed wording'; docs.applyCounterLetter(s, c.counterOf && s.blocks.fna.quotes[0], LETTER, 'BR COL - 712300400 712300455.pdf'); assert.strictEqual(c.terms.exclusions[0].what, 'Typed wording');
  const s2 = fresh(), { c: c2 } = counter(s2); docs.applyReason(c2, UW(), 'first.msg'); assert.strictEqual(c2.terms.reason.match, 'document'); assert.strictEqual(docs.applyReason(c2, UW({ reason: 'A fuller reason from the newer e-mail.' }), 'second.msg'), 'set'); assert.strictEqual(c2.terms.reason.text, 'A fuller reason from the newer e-mail.');
});

test('(5) only text not tied to an insurer document stays amber: a mismatched e-mail fills nothing; an e-mail whose sender is not an insurer is amber and not shown to the client until ticked', () => {
  const s = fresh(), { c } = counter(s);
  const m = docs.applyUwEmail(s, UW({ numbers: ['818181818'] }), 'other.msg', { quote: c }); assert.deepStrictEqual([m.set, m.mismatch], [false, ['818181818']]); assert.ok(!c.terms.reason);
  assert.strictEqual(docs.applyReason(c, UW({ from: 'Office <office@example.com>' }), 'forwarded.eml'), 'set');
  assert.strictEqual(c.terms.reason.st, 'verify'); assert.strictEqual(calc.termsToCheck(c), 1); assert.strictEqual(calc.termsSummary(c, { client: true }).reason, null, 'not on the PDF or in the Presentation until ticked');
  assert.strictEqual(calc.insurerMail({ from: 'underwriting@brightrock.co.za' }), true); assert.strictEqual(calc.insurerMail({ from: 'Old Mutual Underwriting' }), true); assert.strictEqual(calc.insurerMail({ from: '' }), false); assert.strictEqual(calc.insurerMail({ from: 'adviser@example.com' }), false);
});

test('(7) added by WR Skills Fixes 1: a FORWARD saved by the office (FW:, the sender the office\u2019s own address) is the insurer\u2019s e-mail when the forwarded message inside is from the insurer and the e-mail names the number; else amber', () => {
  const fwd = inner => ['From: Office Assistant <office@example.com>', 'Sent: Monday, 30 November 2026 08:10', 'To: Adviser <adviser@example.com>', 'Subject: FW: Cover proposal number: 712300455 - Life insured: Mara Test', '',
    'For the file.', '', '-----Original Message-----', 'From: ' + inner, 'Sent: Friday, 27 November 2026 16:02', 'Subject: Cover proposal number: 712300455 - Life insured: Mara Test', '', 'The underwriters added the exclusions because of knee and neck findings at the medical examination.'].join('\n');
  const data = { from: 'Office Assistant <office@example.com>', subject: 'FW: Cover proposal number: 712300455 - Life insured: Mara Test', date: '30/11/2026', numbers: ['712300455'], reason: 'Knee and neck findings at the medical examination.' };
  const s = fresh(), { c } = counter(s), text = fwd('Underwriting Team <newbusiness.uw@brightrock.co.za>');
  assert.strictEqual(calc.forwardedFrom(text), 'Underwriting Team <newbusiness.uw@brightrock.co.za>');
  assert.strictEqual(docs.applyReason(c, data, 'FW Cover proposal number 712300455.eml', { text, numbered: true }), 'set'); assert.deepStrictEqual([c.terms.reason.st, c.terms.reason.match], ['confirmed', 'document'], 'a forward of the insurer\u2019s e-mail is confirmed');
  assert.ok(calc.termsSummary(c, { client: true }).reason, 'and shown to the client');
  const s2 = fresh(), { c: c2 } = counter(s2), text2 = fwd('A Colleague <colleague@example.com>');
  assert.strictEqual(calc.forwardedFrom(text2), ''); docs.applyReason(c2, data, 'FW note.eml', { text: text2, numbered: true }); assert.strictEqual(c2.terms.reason.st, 'verify', 'a forward whose inner message is not from the insurer stays amber');
  const s3 = fresh(), { c: c3 } = counter(s3); docs.applyReason(c3, data, 'FW no number.eml', { text, numbered: false }); assert.strictEqual(c3.terms.reason.st, 'verify', 'a forward that names no number of this quote stays amber');
  assert.strictEqual(calc.forwardedFrom('From: Underwriting <uw@brightrock.co.za>\nSubject: Re: your query'), '', 'no forward marker: not a forward');
});

test('(6) the version and the tags: Studio 3.10.56; no contract key and no rule 49 name changes', () => {
  assert.ok(['3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  const html = app('overview.html'); ['ov-calc.js', 'ov-store.js', 'ov-check.js', 'ov-docs.js', 'ov-ui.js', 'ov-schema.js'].forEach(f => assert.ok((html.indexOf('js/' + f + '?v=20261216g') >= 0 || html.indexOf('js/' + f + '?v=20261217a') >= 0 || html.indexOf('js/' + f + '?v=20261217b') >= 0 || html.indexOf('js/' + f + '?v=20261217c') >= 0 || html.indexOf('js/' + f + '?v=20261217d') >= 0 || html.indexOf('js/' + f + '?v=20261217e') >= 0 || html.indexOf('js/' + f + '?v=20261217f') >= 0 || (html.indexOf('js/' + f + '?v=20261218a') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '?v=20261218b') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '?v=20261218c') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0))), f));
  ['state', 'fileName', 'dirty', 'linkedFactFind'].forEach(k => assert.ok(new RegExp('\\b' + k + '\\b').test(app('js/ov-ui.js')), k));
});
