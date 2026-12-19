'use strict';
/* Client Overview Studio 3.10.64 (WR Skills Fixes 1, Paul's word 18/12 12:03, 'let's build that into the studio going forward'): for EVERY signed quote, servicing and new business,
   (1) the date the client signed is read on Load from the SIGNED copy itself (the date beside 'Signature of the policy owner' on the acceptance page, printed e.g. 2026/11/28) and shown as
   'Signed dd/mm/yyyy' on the Studio, the PDF and the Presentation; no date printed = no date (never the file's date); a date Paul typed wins;
   (2) the quote's reason box ('Reason for the change' on a servicing card, 'Why this quote' elsewhere) is drafted, only when EMPTY, from the client's own notes of this review (keyed reading),
   amber on the Studio with its source until Paul ticks or edits it; the PDF and the Presentation show it only then; Paul's typed text is never overwritten.
   The INVENTED client Lena Voss, invented numbers, dates and notes only. Every test fails on 3.10.63 (OV_APP=<dir>/app). */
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
const NB_NO = '139900081';
const NB_SIGNED = 'BR Reduced Quote - ' + NB_NO + ' - R1830.25 - 20.11.26 - (L Voss) - signed.pdf';
const SV_SIGNED = 'BR_Serv_Shortfall_Quote_-_' + LV.CP.shortfall + '_-_25.11.26_-_(L_Voss)_-_signed.pdf';
/* the acceptance page of an invented signed copy, as a text layer gives it */
const ACCEPT = 'Acceptance of this quote. I confirm the information given is true and complete. Quote date 2026/11/20. Signature of the policy owner   Date   2026/11/28   Place Invented Town. ' + 'Terms and conditions apply. '.repeat(12);
const NOTES = { text: '=== Follow-Up Summary Notes - 26.11.26 - (L Voss).pdf (26/11/2026) ===\nThe client wants to keep the premium under the budget and chose the lower cover for her household needs.', files: [{ name: 'Follow-Up Summary Notes - 26.11.26 - (L Voss).pdf', date: '26/11/2026' }] };
const DRAFT = 'You chose the lower household cover to keep the premium within your budget.';

function client() {
  const s = LV.build(OV);
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: NB_NO, date: '20/11/2026', premium: 1830.25, lines: clone([HH]) }, 'BR Reduced Quote - ' + NB_NO + ' - R1830.25 - 20.11.26 - (L Voss).pdf');
  docs.signedCopies(s, [{ name: NB_SIGNED, rel: ['Quotes (Accepted)'] }, { name: SV_SIGNED, rel: ['Quotes (Accepted)'] }]);
  const nb = calc.allQuotes(s).filter(x => x.number === NB_NO)[0], sv = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  return { s, nb, sv };
}
function io(o) {
  o = o || {}; const calls = [];
  return { calls, text: name => Promise.resolve(o.text ? o.text(name) : ACCEPT),
    keyed: o.noKey ? null : req => { calls.push(req.block); return Promise.resolve(o.keyed ? o.keyed(req) : req.block === 'reasondraft' ? { data: { reason: DRAFT, source: NOTES.files[0].name } } : { data: { date: null } }); },
    notes: () => Promise.resolve(o.notes === undefined ? NOTES : o.notes) };
}

test('(1) the signing date is read beside "Signature of the policy owner"; never another date of the document', () => {
  assert.strictEqual(docs.signedDateIn(ACCEPT), '28/11/2026');
  assert.strictEqual(docs.signedDateIn('Signature of the policy owner ......... Date: 03/12/2026'), '03/12/2026');
  assert.strictEqual(docs.signedDateIn('Date of quote 2026/11/20. Signature of the policy owner ......... Date ________'), null, 'no date printed = no date');
  assert.strictEqual(docs.signedDateIn('Quote date 2026/11/20. Premium R1 830.25 a month.'), null, 'no acceptance page');
});

test('(2) a signed servicing quote and a signed new-business quote: signed date from the signed copy; the reason drafted from the notes, amber, off the PDF and the Presentation until ticked', async () => {
  const { s, nb, sv } = client();
  assert.ok(calc.isSigned(nb) && calc.isSigned(sv), 'both accepted by their signed copies');
  const r = await docs.fillSigned(s, io());
  assert.deepStrictEqual(r.dates.map(q => q.number).sort(), [NB_NO, LV.CP.shortfall].sort());
  [nb, sv].forEach(q => { assert.strictEqual(q.signedDate, '28/11/2026'); assert.strictEqual(calc.signedText(q), 'Signed 28/11/2026'); assert.ok(q.signedDateSrc && /signed\.pdf$/.test(q.signedDateSrc.file)); });
  /* servicing: 'Reason for the change'; new business: 'Why this quote' */
  assert.strictEqual(sv.reason, DRAFT); assert.deepStrictEqual(sv.reasonSrc, { file: NOTES.files[0].name, date: '26/11/2026', st: 'verify' });
  assert.strictEqual(nb.why, DRAFT); assert.deepStrictEqual(nb.whySrc, { file: NOTES.files[0].name, date: '26/11/2026', st: 'verify' });
  assert.ok(nb.whyBase, 'a drafted Why this quote is marked, so it is not called stale');
  assert.strictEqual(calc.clientReason(sv), '', 'amber: not on the PDF or the Presentation');
  assert.strictEqual(calc.clientWhy(nb), '');
  assert.strictEqual(calc.whyText(nb), DRAFT, 'the Studio shows the draft');
  sv.reasonSrc.st = 'confirmed'; nb.whySrc.st = 'confirmed';          // Paul's tick
  assert.strictEqual(calc.clientReason(sv), DRAFT); assert.strictEqual(calc.clientWhy(nb), DRAFT);
  /* saved and opened again: the keys stay */
  const o = store.fromJSON(store.toJSON(s)), nb2 = calc.allQuotes(o).filter(x => x.number === NB_NO)[0], sv2 = calc.allQuotes(o).filter(x => x.number === LV.CP.shortfall)[0];
  assert.strictEqual(nb2.signedDate, '28/11/2026'); assert.ok(nb2.signedDateSrc); assert.strictEqual(nb2.whySrc.st, 'confirmed'); assert.strictEqual(sv2.reasonSrc.st, 'confirmed');
});

test('(3) no date printed and no notes: nothing filled (never the file date)', async () => {
  const { s, nb, sv } = client();
  const x = io({ text: () => 'Signature of the policy owner ______ Date ______ ' + 'Terms and conditions apply. '.repeat(12), notes: null });
  const r = await docs.fillSigned(s, x);
  assert.deepStrictEqual([r.dates.length, r.drafts.length], [0, 0]);
  [nb, sv].forEach(q => { assert.ok(!q.signedDate); assert.ok(!q.signedDateSrc); assert.strictEqual(calc.signedText(q), 'Signed'); });
  assert.ok(!sv.reason && !nb.why);
  assert.ok(x.calls.indexOf('signeddate') < 0, 'a text layer with no date: no keyed reading for it');
  /* notes that do not say why: nothing */
  const r2 = await docs.fillSigned(s, io({ keyed: req => ({ data: req.block === 'reasondraft' ? { reason: null } : { date: null } }) }));
  assert.strictEqual(r2.drafts.length, 0); assert.ok(!sv.reason && !nb.why);
});

test('(4) Paul\'s typed date and reason are never overwritten; no keyed reading is asked for a box already filled', async () => {
  const { s, nb, sv } = client();
  nb.signedDate = '01/12/2026'; sv.reason = 'Typed by the adviser.'; nb.why = 'Typed by the adviser too.'; calc.whyMark(s, nb);
  const x = io(), r = await docs.fillSigned(s, x);
  assert.strictEqual(nb.signedDate, '01/12/2026'); assert.ok(!nb.signedDateSrc); assert.strictEqual(calc.signedText(nb), 'Signed 01/12/2026');
  assert.strictEqual(sv.signedDate, '28/11/2026', 'the other quote still gets its date');
  assert.strictEqual(sv.reason, 'Typed by the adviser.'); assert.ok(!sv.reasonSrc);
  assert.strictEqual(nb.why, 'Typed by the adviser too.'); assert.ok(!nb.whySrc);
  assert.strictEqual(r.drafts.length, 0); assert.ok(x.calls.indexOf('reasondraft') < 0);
  assert.strictEqual(calc.clientReason(sv), 'Typed by the adviser.', 'typed text prints at once');
});

test('(5) no key: the date from the signed copy\'s own text, no reason drafted; a scan with a key: the date from the keyed reading; a read date is renewed, a typed one kept', async () => {
  const a = client(), r = await docs.fillSigned(a.s, io({ noKey: true }));
  assert.strictEqual(r.dates.length, 2); assert.strictEqual(r.drafts.length, 0); assert.ok(!a.sv.reason && !a.nb.why);
  const b = client(), x = io({ text: () => '', notes: null, keyed: req => ({ data: req.block === 'signeddate' ? { date: '2026/11/29' } : { reason: null } }) });
  await docs.fillSigned(b.s, x);
  assert.strictEqual(b.nb.signedDate, '29/11/2026'); assert.ok(x.calls.indexOf('signeddate') >= 0);
  assert.strictEqual(docs.applySignedDate(b.nb, '30/11/2026', NB_SIGNED), true, 'a date read before is renewed by a newer reading');
  delete b.nb.signedDateSrc;
  assert.strictEqual(docs.applySignedDate(b.nb, '02/12/2026', NB_SIGNED), false, 'a date with no source is Paul\'s');
});

test('(6) the Load, the Studio, the PDF and the Presentation use it; the keyed specs exist; the version', () => {
  const ui = src('js/ov-ui.js'), pdf = src('js/ov-pdf.js'), pr = src('js/ov-present.js'), d = src('js/ov-docs.js');
  assert.match(ui, /D\.signedCopies\(state, allF\);[^\n]*\n\s*\.then\(function \(\) \{ return fillSignedLoad\(/, 'after the signed copies are matched');
  assert.match(ui, /esc\(calc\.signedText\(q\)\)/, 'the Studio mark');
  assert.match(ui, /data-whydraftok/); assert.match(ui, /data-reasondraftok/);
  assert.match(pdf, /calc\.signedText\(q\)/); assert.match(pdf, /calc\.clientReason\(q\)/); assert.match(pdf, /calc\.clientWhy\(q\)/);
  assert.match(pr, /calc\.signedText\(q\)/); assert.match(pr, /calc\.clientReason\(q\)/); assert.match(pr, /why: calc\.clientWhy\(q\)/);
  assert.match(d, /signeddate: 'signeddate', reasondraft: 'reasondraft'/);
  assert.ok(['3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  const html = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok((html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)), f));
});

/* WR Skills Fixes 1's retest (18/12 13:15) on three real e-signed copies: the acceptance page sits PAST page 20, and the e-sign service stamps the date at the END of that page
   ('Page 24 of 29' then '2026/11/28' then 'Document Id: ...'), not beside the word Date. Invented pages of that exact shape; the /Sig field's signing time as the fallback. Fails on 946aa10. */
const ESIGN = (n, stamp) => Array.from({ length: 29 }, (_, i) => i + 1 === n
  ? 'Acceptance of your cover proposal. Quote date 2026/11/20. Sign this page and email it to the insurer at service@example.co.za.\nSignature of the policy owner  Date  Signature of the policy payer (if different to the policy owner)  Date\nCover Proposal number: 139900099  Page ' + n + ' of 29' + (stamp ? '\n' + stamp + '\n\nDocument Id: 0000-INVENTED-1111' : '\n\nDocument Id: 0000-INVENTED-1111')
  : 'Invented page ' + (i + 1) + ' of the cover proposal. Quote date 2026/11/20. Cover Proposal number: 139900099  Page ' + (i + 1) + ' of 29');
const SIGRAW = '%PDF-1.7 ... 12 0 obj << /FT /Sig /T (Signature1) /V 13 0 R >> endobj 13 0 obj << /Type /Sig /Filter /Adobe.PPKLite /Name (InventedSign) /M (D:20261128074044+00\'00\') /Contents <00> >> endobj';

test('(7) an e-signed copy: the date stamped at the end of the signature page past page 20, never the quote date; the /Sig signing time when the page has no stamp', async () => {
  assert.strictEqual(docs.signedDateIn(ESIGN(24, '2026/11/28')), '28/11/2026', 'page 24 of 29: the stamp after the footer');
  assert.strictEqual(docs.signedDateIn(ESIGN(24, '2026/11/28').join('\f')), '28/11/2026', 'pages joined by form feeds');
  assert.strictEqual(docs.signedDateIn(ESIGN(24, null)), null, 'no stamp: no date (never the quote date 2026/11/20)');
  assert.strictEqual(docs.signedDateIn(ESIGN(24, '2026/11/28').slice(0, 20)), null, 'the first 20 pages alone never hold it');
  assert.strictEqual(docs.sigDateIn(SIGRAW), '28/11/2026');
  assert.strictEqual(docs.sigDateIn('%PDF-1.7 no signature field /M (D:20261101000000)'), null);
  const a = client(), r = await docs.fillSigned(a.s, io({ text: () => ESIGN(24, '2026/11/28'), notes: null }));
  assert.strictEqual(a.nb.signedDate, '28/11/2026'); assert.strictEqual(r.dates.length, 2);
  const b = client(), x = io({ text: () => ESIGN(24, null), notes: null });
  x.raw = () => Promise.resolve(SIGRAW);
  await docs.fillSigned(b.s, x);
  assert.strictEqual(b.sv.signedDate, '28/11/2026', 'the /Sig fallback'); assert.ok(x.calls.indexOf('signeddate') < 0, 'a text layer: no keyed reading');
  const c = client(); await docs.fillSigned(c.s, io({ text: () => ESIGN(24, null), notes: null }));
  assert.ok(!c.nb.signedDate, 'no stamp and no /Sig: no date');
  const ui = src('js/ov-ui.js');
  assert.match(ui, /OV\.view\.pdfPages\(file, 200\)/, 'every page is read, page by page'); assert.match(ui, /raw: raw, keyed: keyed/);
  assert.match(src('js/ov-view.js'), /pdfPages: pdfPages/);
  assert.ok((src('overview.html').indexOf('js/ov-view.js?v=20261218c') >= 0 || src('overview.html').indexOf('js/ov-view.js?v=20261219a') >= 0));
});
