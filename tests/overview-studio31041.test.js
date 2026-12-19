'use strict';
/* Client Overview Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08; contract revision ooo): THE REASON FOR A LOADING. Whenever a policy or a quote has a loading or an exclusion the Studio hunts for the reason in the e-mails
   saved in the policy folders (the Counter Offer Letter folder, every year, newest first; the Comparative Quotes folders; any saved e-mail), matched by CP / policy number, read on this computer in BrightRock's own wording, else by
   the keyed reading of the e-mail's TEXT (any wording); terms.reason on a CURRENT POLICY too; amber until ticked; the PDF and the Presentation only once ticked; none found = one amber Studio check.
   The INVENTED client Lena Voss (tests/fixtures/lena-voss.js). The browser check tests/browser/t-overview-studio31041.js drives the real Load. Each test fails on 3.10.40. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js'));
const LV = require('./fixtures/lena-voss.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const OV = { schema, calc, store, docs };
/* Lena's policy, issued from CP 121900002 (the revised proposal of a counter offer), with a 25% severe illness loading printed on its schedule */
function lena() {
  const s = LV.build(OV), pol = s.blocks.policies.items[0];
  pol.quoteNo = '121900002';
  pol.terms = { loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev', st: 'confirmed' }], exclusions: [], src: { kind: 'schedule', file: 'BR Personal Covers - ' + LV.POLICY + ' - Policy Schedule.pdf', date: '01/02/2021' } };
  pol.termsCheck = { status: 'printed', file: 'x.pdf', pages: [] };
  return { s, pol };
}
const FREE = 'Subject: Re: Counter-offer for L Voss (Cover Proposal: 121700001 121900002)\nFrom: Underwriting Team\nDate: 02/03/2021\n\nHi, we removed the spine exclusion and loaded the severe illness cover by 25% instead, because of the back surgery in 2019.\n';
const BR = 'Subject: Counter-offer (Cover Proposal: 121700001 121900002)\nFrom: BrightRock Underwriting\nDate: 02/03/2021\n\nOur decision is based on the information we received - raised blood pressure at the medical.\n\nHere\'s a summary of the terms we offered\n';

test('3.10.41: every live policy with a loading is a target; its keys are its number, the proposal it was issued from and that chain\'s numbers', () => {
  const { s, pol } = lena();
  const T = calc.reasonTargets(s);
  const t = T.filter(x => x.item === pol)[0];
  assert.ok(t, 'the policy with a loading is hunted for');
  assert.equal(t.kind, 'policy'); assert.equal(t.loadings, 1);
  assert.ok(t.keys.indexOf(LV.POLICY) >= 0 && t.keys.indexOf('121900002') >= 0, JSON.stringify(t.keys));
  assert.ok(!T.some(x => x.kind === 'quote'), 'a quote with no loading or exclusion is not hunted for');
});

test('3.10.41: an e-mail is matched by the numbers it names; one naming only other numbers fills nothing; a numberless one only in its own policy folder, named as an underwriting e-mail', () => {
  const { s, pol } = lena(), T = calc.reasonTargets(s);
  const nums = docs.reasonMailNumbers('BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml', FREE, null);
  assert.deepEqual(nums.slice().sort(), ['121700001', '121900002']);
  assert.equal(docs.reasonMatch(T, { name: 'x.eml', rel: [], numbers: nums })[0].item, pol);
  assert.equal(docs.reasonMatch(T, { name: 'BR Underwriting reason - 555000111.eml', rel: [], numbers: ['555000111'] }).length, 0, 'another client\'s or another policy\'s number: nothing');
  const own = rel => (/ - (\d{6,12})$/.exec(rel[0] || '') || [])[1] || '';
  assert.equal(docs.reasonMatch(T, { name: 'Underwriting reason.eml', rel: ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2021'], numbers: [] }, own)[0].item, pol);
  assert.equal(docs.reasonMatch(T, { name: 'Re hello.eml', rel: ['BR Personal Covers - ' + LV.POLICY], numbers: [] }, own).length, 0, 'a numberless e-mail not named as underwriting: nothing');
  assert.ok(docs.reasonFileWanted('BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml', ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2021']));
  assert.ok(!docs.reasonFileWanted('BR Personal Covers - ' + LV.POLICY + ' - Policy Schedule.pdf', ['BR Personal Covers - ' + LV.POLICY]), 'a schedule is never opened as an e-mail');
});

test('3.10.41: BrightRock\'s own wording is read on this computer; free words are left to the keyed reading (never made up)', () => {
  const r = docs.uwReasonLocal(BR, BR);
  assert.equal(r.reason, 'raised blood pressure at the medical.');
  assert.equal(docs.uwReasonLocal(FREE, FREE), null);
  assert.match(src('js/ov-docs.js'), /Otherwise give the reason in whatever words the e-mail uses \(Studio 3\.10\.41: any wording\)/);
  assert.match(src('js/ov-ui.js'), /D\.readWithClaude\(\{ apiKey: key\.apiKey, model: key\.model, block: 'uwemail', text: text\.slice\(0, 20000\), textLabel: 'THE E-MAIL' \}\)/);
});

test('3.10.41: the reason goes on the POLICY\'s terms, amber; a ticked one is never replaced; it survives a re-read of the schedule', () => {
  const { s, pol } = lena();
  assert.equal(docs.applyReason(pol, { reason: 'Spine exclusion removed; severe illness loaded 25% instead.', from: 'Underwriting Team', date: '02/03/2021', subject: 'Re: Counter-offer' }, 'BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml'), 'set');
  let R = calc.itemReason(pol);
  assert.equal(R.st, 'verify'); assert.equal(R.src.kind, 'uwemail'); assert.equal(R.src.sender, 'Underwriting Team'); assert.equal(R.src.date, '02/03/2021');
  assert.equal(calc.policyTerms(pol).reason.text, 'Spine exclusion removed; severe illness loaded 25% instead.');
  assert.equal(calc.reasonShown(calc.policyTerms(pol).reason, true), null, 'not on the PDF or the Presentation until ticked');
  R.st = 'confirmed'; R.by = 'person';
  assert.ok(calc.reasonShown(calc.policyTerms(pol).reason, true), 'once ticked it is shown to the client');
  assert.equal(docs.applyReason(pol, { reason: 'something else' }, 'other.eml'), 'kept');
  /* the schedule read again (rule 24): the terms are rebuilt, the reason stays */
  docs.policyTermsFrom(pol, { uwTerms: { status: 'printed', cells: [{ need: 'dread', column: 'recover', loading: 25, exclusions: [] }], exclusions: [] } }, 'BR Personal Covers - ' + LV.POLICY + ' - Policy Schedule.pdf', '01/02/2026');
  assert.equal(calc.itemReason(pol) && calc.itemReason(pol).text, 'Spine exclusion removed; severe illness loaded 25% instead.');
  void s; void store;
});

test('3.10.41: the Studio, the Presentation and the PDF draw the reason; none found = one amber Studio check; the version and the tags', () => {
  const ui = src('js/ov-ui.js');
  assert.match(ui, /function autoReasons\(\)/);
  assert.match(ui, /Reason for the ' \+ \(t\.loadings \? 'loading' : 'exclusion'\) \+ ' not found - save the ' \+ \(br \? 'BrightRock' : 'insurer\\u2019s'\) \+ ' e-mail in the policy\\u2019s Counter Offer Letter folder\./);
  assert.match(ui, /reasonLineHTML\(it\.id, T\.reason\)/);
  assert.match(src('js/ov-present.js'), /var rs = calc\.reasonShown\(T\.reason, true\)/);
  assert.match(src('js/ov-pdf.js'), /var rs = calc\.reasonShown\(T\.reason, true\)/);
  assert.match(src('js/folders.js'), /async function reasonDocuments\(client\)/);
  assert.match(src('js/ov-schema.js'), /PAGE_VERSION = '3\.10\.(?:4[12345678]|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)'/);
  const h = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-docs', 'ov-pdf', 'ov-ui', 'ov-present', 'folders', 'folders-ui'].forEach(f => assert.ok((h.indexOf('js/' + f + '.js?v=20261214d') >= 0 || h.indexOf('js/' + f + '.js?v=20261214e') >= 0 || h.indexOf('js/' + f + '.js?v=20261214f') >= 0 || h.indexOf('js/' + f + '.js?v=20261214g') >= 0 || h.indexOf('js/' + f + '.js?v=20261214h') >= 0 || h.indexOf('js/' + f + '.js?v=20261215a') >= 0 || h.indexOf('js/' + f + '.js?v=20261215b') >= 0 || h.indexOf('js/' + f + '.js?v=20261215c') >= 0 || h.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (h.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216g') >= 0 || h.indexOf('js/' + f + '.js?v=20261217a') >= 0 || h.indexOf('js/' + f + '.js?v=20261217b') >= 0 || h.indexOf('js/' + f + '.js?v=20261217c') >= 0 || h.indexOf('js/' + f + '.js?v=20261217d') >= 0 || h.indexOf('js/' + f + '.js?v=20261217e') >= 0 || h.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0))))))))) || (h.indexOf('js/' + f + '.js?v=20261215e') >= 0 || h.indexOf('js/' + f + '.js?v=20261215f') >= 0 || h.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (h.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216g') >= 0 || h.indexOf('js/' + f + '.js?v=20261217a') >= 0 || h.indexOf('js/' + f + '.js?v=20261217b') >= 0 || h.indexOf('js/' + f + '.js?v=20261217c') >= 0 || h.indexOf('js/' + f + '.js?v=20261217d') >= 0 || h.indexOf('js/' + f + '.js?v=20261217e') >= 0 || h.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)))))))))) || h.indexOf('js/' + f + '.js?v=20261215d') >= 0), f));
});

/* ---------- ADDED to 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:38): only THIS review's quotes; an earlier review's are History whatever their status; only the FNA may be older ---------- */
const check = require(path.join(APP, 'js/ov-check.js'));
const addQ = (s, kind, num, date, extra) => { const q = store.addQuote(s, kind); q.number = num; q.date = date; q.premium = 1000; q.insurer = 'BrightRock'; Object.assign(q, extra || {}); return q; };
function lastYear() {
  const s = LV.build(OV), pol = s.blocks.policies.items[0], on = { id: pol.id, insurer: 'BrightRock', number: pol.policyNo };
  schema.QUOTE_KINDS.forEach(k => { const b = schema.blockOfQuote[k]; if (s.blocks[b] && s.blocks[b].quotes) s.blocks[b].quotes = []; });
  s.header.meetingDate = '01/12/2026'; s.header.overviewDate = '04/12/2026';
  const acc = addQ(s, 'svreduced', '125000001', '20/11/2025', { status: 'accepted', onPolicy: on, startDate: '01/01/2026' });
  const nacc = addQ(s, 'svreduced', '125000002', '20/11/2025', { status: 'notaccepted', onPolicy: on });
  const chg = addQ(s, 'svchange', '130000050', '25/11/2026', { onPolicy: on });
  const fna = addQ(s, 'svfna', '125000009', '20/11/2025', { onPolicy: on });
  const nb = addQ(s, 'reduced', '125000020', '15/10/2025', { status: 'notaccepted' }), nbAcc = addQ(s, 'shortfall', '125000021', '15/10/2025', { status: 'accepted', startDate: '01/09/2027' });
  return { s, pol, acc, nacc, chg, fna, nb, nbAcc };
}
const nums = l => l.map(q => q.number).sort().join(',');

test('3.10.41 (Paul 15:38): last year\'s accepted and not-accepted servicing reduced quotes are History; this year\'s servicing change is the only servicing quote shown; last year\'s FNA, the latest, stays', () => {
  const { s, acc, nacc, chg, fna } = lastYear();
  assert.equal(nums(calc.shownQuotes(s, 'svReduced')), '', 'no earlier-review reduced quote is shown, whatever its status');
  assert.equal(nums(calc.shownQuotes(s, 'svChange')), '130000050');
  assert.equal(calc.quoteRole(s, acc).role, 'history'); assert.equal(calc.quoteRole(s, nacc).role, 'history'); assert.equal(calc.quoteRole(s, chg).role, 'proposal');
  assert.equal(nums(calc.fnaAll(s)), '125000009', 'only the FNA may be from an earlier review');
  assert.ok(calc.earlierOf(s, fna), 'it says it is the latest FNA, from 2025');
  assert.ok(calc.historyList(s).some(x => x.q === acc) && calc.historyList(s).some(x => x.q === nacc), 'both are in the History list (Back to this review stays)');
});

test('3.10.41: new-policy quotes of an earlier review are History too, whatever their status (an accepted one not yet in force included); never counted or checked', () => {
  const { s, nb, nbAcc, acc, nacc } = lastYear();
  assert.equal(calc.quoteRole(s, nb).role, 'history'); assert.equal(calc.quoteRole(s, nbAcc).role, 'history');
  assert.equal(nums(calc.shownQuotes(s, 'reduced')) + nums(calc.shownQuotes(s, 'shortfallQuote')), '');
  const probs = JSON.stringify(check.run(s).problems);
  ['125000001', '125000002', '125000020', '125000021'].forEach(n => assert.ok(probs.indexOf(n) < 0, n + ' is in no check'));
  acc.date = ''; assert.equal(calc.quoteRole(s, acc).role === 'history', false, 'an undated quote is unchanged: it stays');
  nacc.date = '01/12/2026'; assert.ok(calc.shownQuotes(s, 'svReduced').indexOf(nacc) >= 0, 'this review\'s not-accepted quote stays on its page (Paul 08/12)');
});

test('3.10.41: a policy that an earlier review\'s accepted new-business quote became stays in block 1 (the quote itself is History)', () => {
  const s = LV.build(OV); s.blocks.policies.items = [];
  schema.QUOTE_KINDS.forEach(k => { const b = schema.blockOfQuote[k]; if (s.blocks[b] && s.blocks[b].quotes) s.blocks[b].quotes = []; });
  s.header.meetingDate = '01/12/2026';
  const q = addQ(s, 'reduced', '125000030', '10/05/2025', { status: 'accepted', uw: 'standard', policyNo: 'P-777', startDate: '01/07/2025' });
  assert.equal(calc.quoteRole(s, q).role, 'history');
  assert.ok(calc.policies(s).some(e => e.item && e.item.policyNo === 'P-777'));
});
