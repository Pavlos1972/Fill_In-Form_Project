'use strict';
/* Client Overview Studio 3.10.42 (the Fix Skills chat, Paul's GO 14/12 16:46). (1) A quote on a current policy with EXACTLY the policy's loading (same pillar AND percentage) and no reason of its own takes the policy's
   underwriting reason (worked out, never saved; ticked when the policy's is ticked); a different loading keeps its own. (2) One quote size in the Presentation (the browser check measures it). The INVENTED client Lena Voss.
   The browser check tests/browser/t-overview-studio31042.js drives the page. Each test fails on 3.10.41. */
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
const SEV25 = () => ({ status: 'printed', loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev' }], exclusions: [], file: 'q.pdf', pages: [] });
function lena() {
  const s = LV.build(OV), pol = s.blocks.policies.items[0];
  pol.terms = { loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev' }], exclusions: [], reason: { text: 'Loaded because of a back operation.', src: { kind: 'uwemail', file: 'BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml', date: '02/03/2021' }, st: 'verify', by: 'page' } };
  pol.termsCheck = { status: 'printed', file: 'x.pdf', pages: [] };
  const q = n => calc.allQuotes(s).filter(x => x.number === n)[0], sh = q(LV.CP.shortfall), red = q(LV.CP.reduced), inc = q(LV.CP.increase);
  sh.printedTerms = SEV25(); red.printedTerms = SEV25(); inc.printedTerms = { status: 'printed', loadings: [{ pct: 50, need: 'needs', column: 'permanent', pillar: 'lsd' }], exclusions: [], file: 'q.pdf', pages: [] };
  return { s, pol, sh, red, inc };
}
const R = (s, q) => { const T = calc.quoteTerms(s, q); return T && T.reason; };

test('3.10.42 (1): two servicing quotes with the policy\'s 25% severe illness loading take its reason; the one with a 50% lump sum disability loading does not', () => {
  const { s, sh, red, inc } = lena();
  assert.ok(/back operation/.test((R(s, sh) || {}).text) && /back operation/.test((R(s, red) || {}).text));
  assert.equal(calc.reasonSrcWords(R(s, sh)), 'from the policy’s underwriting reason');
  assert.equal(R(s, inc) || null, null);
  assert.ok(!sh.terms || !sh.terms.reason, 'worked out, never saved on the quote');
});

test('3.10.42 (1): amber like the policy, ticked when the policy\'s is ticked; for the client only once ticked', () => {
  const { s, pol, sh } = lena();
  assert.equal(calc.reasonShown(R(s, sh), true), null);
  pol.terms.reason.st = 'confirmed';
  assert.ok(calc.reasonShown(R(s, sh), true));
});

test('3.10.42 (1): exactly the same loading only; a quote with its own reason keeps it; an extra loading or a new exclusion stops the inheritance', () => {
  const { s, sh, red } = lena();
  sh.terms = { reason: { text: 'Its own BrightRock reason.', st: 'verify', by: 'page', src: { kind: 'uwemail' } } };
  assert.equal(R(s, sh).text, 'Its own BrightRock reason.');
  red.printedTerms.loadings.push({ pct: 25, need: 'needs', column: 'permanent', pillar: 'lsd' });
  assert.equal(calc.inheritedReason(s, red), null, 'an extra loading');
  red.printedTerms = SEV25(); red.printedTerms.loadings[0].pct = 50;
  assert.equal(calc.inheritedReason(s, red), null, 'another percentage');
  red.printedTerms = SEV25(); red.printedTerms.exclusions = [{ no: '7', what: 'Any condition of the knee.', benefit: 'Lump sum disability' }];
  assert.equal(calc.inheritedReason(s, red), null, 'an exclusion the policy does not have');
});

test('3.10.42: the Load skips the check for an inherited reason; the button ticks the policy; one scale for every quote slide; the version and the tags', () => {
  const ui = src('js/ov-ui.js'), pr = src('js/ov-present.js'), html = src('overview.html');
  assert.ok(/t\.kind === 'quote' && calc\.inheritedReason\(state, t\.item\)/.test(ui));
  assert.ok(/r\.inherited && r\.policyId \? r\.policyId : id/.test(ui));
  assert.ok((/function quoteSlidesMaxH\(\)/.test(pr) && /if \(isQuoteSlide\(sl\)\) \{ if \(qmax === null\) qmax = quoteSlidesMaxH\(\)/.test(pr)) || (/sc = Math\.min\(Math\.min\(sw, mw\) \/ SLIDE_W, 1\.5\)/.test(pr) && /function paginate\(sl, avail\)/.test(pr)), 'one scale for every quote slide (from 3.10.49: one scale for every page of the Presentation, a long page split, never shrunk)');
  assert.ok(['3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  ['ov-schema', 'ov-calc', 'ov-ui', 'ov-present'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261214e') >= 0 || html.indexOf('js/' + f + '.js?v=20261214f') >= 0 || html.indexOf('js/' + f + '.js?v=20261214g') >= 0 || html.indexOf('js/' + f + '.js?v=20261214h') >= 0 || html.indexOf('js/' + f + '.js?v=20261215a') >= 0 || html.indexOf('js/' + f + '.js?v=20261215b') >= 0 || html.indexOf('js/' + f + '.js?v=20261215c') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0))))))))) || (html.indexOf('js/' + f + '.js?v=20261215e') >= 0 || html.indexOf('js/' + f + '.js?v=20261215f') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)))))))))) || html.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
});
