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
  assert.match(src('js/ov-schema.js'), /PAGE_VERSION = '3\.10\.41'/);
  const h = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-docs', 'ov-pdf', 'ov-ui', 'ov-present', 'folders', 'folders-ui'].forEach(f => assert.ok(h.indexOf('js/' + f + '.js?v=20261214d') >= 0, f));
});
