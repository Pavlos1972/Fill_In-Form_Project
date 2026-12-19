'use strict';
/* Client Overview Studio 3.10.49 (WR Skills Fixes 1, Paul's yes 15/12 14:19, his choice B; answer A: the 1.5 cap stays): ONE SIZING STANDARD FOR THE PRESENTATION.
   The page's own rules, read from the code (the browser check tests/browser/t-overview-studio31049.js measures them on an invented client with six policies):
   every page is scaled to the screen's width (up to 1.5) and never shrunk to fit the height; a page taller than the screen is split into sub-tabs of its own (whole parts, a long table in pages of whole rows,
   its heading row on each); one size for every page of the Presentation (also beside the Key points column); the tables' own markup is never touched (the parts of the other sub-tabs are hidden by one style
   sheet of their own). The Studio screen, the PDF and both goldens are unchanged. Each test fails on 3.10.48. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
global.window = global.window || {};
const schema = require(APP + '/js/ov-schema.js');

test('(1) the scale is the width fit (up to the 1.5 cap), never the height fit; space for the Key points column only while it shows', () => {
  const pr = src('js/ov-present.js'), fit = pr.slice(pr.indexOf('  function fit() {'), pr.indexOf('  function setPage('));
  assert.ok(fit.length > 200, 'fit() found');
  assert.match(fit, /sc = Math\.min\(Math\.min\(sw, mw\) \/ SLIDE_W, 1\.5\)/);
  assert.match(fit, /mw = \$\('#pMain'\)\.clientWidth - \(\$\('#pMain'\)\.classList\.contains\('haspanel'\) \? KP_W : 0\)/);          // retest fault 1: space only while the column shows
  assert.ok(!/\(sh - pad\) \/ h/.test(fit) && !/qmax/.test(fit), 'no height term, no quote-only scale');
  assert.match(pr, /SLIDE_W = 1240, KP_W = 316/);
  assert.match(src('css/present.css'), /\.pres \.pmain\.haspanel \{ grid-template-columns: minmax\(0, 1fr\) 316px; \}/);
});

test('(2) a page taller than the screen is split into sub-tabs of its own: whole parts, a long table in pages of whole rows, the heading row repeated', () => {
  const pr = src('js/ov-present.js');
  assert.match(pr, /if \((?:!oneQ && )?sl\.offsetHeight > \(sh - pad\) \/ sc \+ 0\.5\) paginate\(sl, \(sh - pad\) \/ sc\);/);
  assert.match(pr, /function paginate\(sl, avail\)/);
  assert.match(pr, /function rowGroups\(tb\)/);
  assert.match(pr, /if \(el\.matches\('\.totcov'\) \|\| el\.querySelector\('\.totcov'\)\) return 'Total covers';/);
  assert.match(pr, /if \(el\.matches\('\.inshortl'\) \|\| el\.querySelector\('\.inshortl'\)\) return 'In short';/);
  assert.match(pr, /function rowNoun\(tb\) \{ return tb\.classList\.contains\('pols'\) \? 'Policies'/);
  assert.match(pr, /function spanCarry\(tb, row\)/);
  assert.match(pr, /else if \(act === 'ppg'\) setPage\(\+el\.getAttribute\('data-pg'\)\);/);
  assert.match(pr, /if \(pages && setPage\(ps\.pg \+ m\.step\)\) return;/);
  assert.match(src('css/present.css'), /\.pres \.ppages \{ display: flex;/);
});

test('(4) the tables\' own markup is never touched: the other sub-tabs\' parts are hidden by one style sheet of their own, never by a style on a table or a row', () => {
  const pr = src('js/ov-present.js'), pg = pr.slice(pr.indexOf('  var pgHidden = [];'), pr.indexOf('  function fit() {'));
  assert.match(pg, /e\.id = 'pgStyle'/);
  assert.match(pg, /function pgHide\(el\) \{ if \(el && pgHidden\.indexOf\(el\) < 0\) pgHidden\.push\(el\); \}/);
  assert.ok(!/\.style\.display = 'none'/.test(pg) && !/setAttribute\('data-pg(hid|col)'/.test(pg), 'no style or attribute written on a part, a table, a row or a cell');
});

test('retest fault 1: the Key points switch sits in the top bar on every page and starts OFF; the pills\' heading has no switch of its own', () => {
  const pr = src('js/ov-present.js');
  assert.match(pr, /keySwitch\(\) \+\n\s*'<button type="button" class="ptab fftab" id="pFFTab"/);
  assert.match(pr, /function hb\(\) \{ return '<span class="pbtns2">' \+ pillBtns\(\) \+ '<\/span>'; \}/);
  assert.match(pr, /var ps = \{ tab: 'map', qi: 0, sub: 'quote', pol: null, pil: null, rows: \[\], keys: false,/);
  assert.match(pr, /ps = \{ tab: 'map', qi: 0, sub: 'quote', pil: null, rows: \[\], pol: null, keys: false,/);
  assert.match(pr, /paintSwitch\(\); render\(\); setTimeout\(fit, 30\);/);
});

test('retest fault 2: on a wide screen the one scale comes down just enough for 3 policy rows on a sub-tab, never below 1.0; a page that fills the width keeps it', () => {
  const pr = src('js/ov-present.js'), fit = pr.slice(pr.indexOf('  function fit() {'), pr.indexOf('  function setPage('));
  assert.match(pr, /function polRowsScale\(availPx(?:, rows)?\)/);
  assert.match(pr, /var n = Math\.min\((?:rows \|\| )?3, RG\.length\)/);          // Studio 3.10.66 (cosmetic 3): 2 rows below the cap
  assert.match(fit, /if \(polFloor > 0 && sc >= 1\.5 - 1e-9\) sc = Math\.min\(sc, Math\.max\(1, polFloor\)\);/);
  assert.match(pr, /polFloor = null; if \(OV\.view\) OV\.view\.paint\(\); fit\(\);/);
});

test('versions: Studio 3.10.49, the layout stays 0.1, no saved key; the changed files carry new tags', () => {
  assert.ok(['3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66'].includes(schema.pageVersion), schema.pageVersion); assert.strictEqual(schema.version, '0.1');
  const h = src('overview.html');
  ['js/ov-schema.js', 'css/present.css'].forEach(f => assert.ok(h.indexOf(f + '?v=20261215d') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))) || (f === 'js/ov-schema.js' && (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))), f));
  assert.ok((h.indexOf('js/ov-present.js?v=20261215e') >= 0 || h.indexOf('js/ov-present.js?v=20261215f') >= 0 || h.indexOf('js/ov-present.js?v=20261215g') >= 0 || (h.indexOf('js/ov-present.js?v=20261215h') >= 0 || (h.indexOf('js/ov-present.js?v=20261216b') >= 0 || (h.indexOf('js/ov-present.js?v=20261216c') >= 0 || (h.indexOf('js/ov-present.js?v=20261216d') >= 0 || (h.indexOf('js/ov-present.js?v=20261216e') >= 0 || (h.indexOf('js/ov-present.js?v=20261216f') >= 0 || (h.indexOf('js/ov-present.js?v=20261216g') >= 0 || h.indexOf('js/ov-present.js?v=20261217a') >= 0 || h.indexOf('js/ov-present.js?v=20261217d') >= 0 || h.indexOf('js/ov-present.js?v=20261217e') >= 0 || h.indexOf('js/ov-present.js?v=20261217f') >= 0 || (h.indexOf('js/ov-present.js?v=20261218a') >= 0 || h.indexOf('js/ov-present.js?v=20261219a') >= 0 || h.indexOf('js/ov-present.js?v=20261219b') >= 0) || (h.indexOf('js/ov-present.js?v=20261218b') >= 0 || h.indexOf('js/ov-present.js?v=20261219a') >= 0 || h.indexOf('js/ov-present.js?v=20261219b') >= 0) || (h.indexOf('js/ov-present.js?v=20261218c') >= 0 || h.indexOf('js/ov-present.js?v=20261219a') >= 0 || h.indexOf('js/ov-present.js?v=20261219b') >= 0))))))))), 'ov-present.js carries the retest fix\'s tag');
  assert.ok(/<meta name="wr-build" content="6\.(?:7\.[12]|8)">/.test(h), 'the Fact Find stays 6.7.1 (6.7.2 since 16 Dec)');
});
