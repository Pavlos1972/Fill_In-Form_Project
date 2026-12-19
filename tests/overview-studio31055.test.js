'use strict';
/* Client Overview Studio 3.10.55, ONE QUOTE = ONE SCREEN in the Presentation (WR Skills Fixes 1, Paul's word 16/12 17:21; rule 51): a single quote is never split into 'Lines' sub-tabs; its whole table on one
   slide at the one width-fit scale, the stage scrolling down when it is taller than the screen. The layout itself is measured by tests/browser/t-overview-studio31055.js; these pin the code and the versions.
   Every test fails on the released 3.10.54 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js');

test('every quote screen is one screen: the FNA on Needs & shortfall and every new-policy and servicing quote block, never paginated', () => {
  const pr = src('js/ov-present.js'), m = /var QUOTE_TABS = \{([^}]*)\}/.exec(pr);
  assert.ok(m, 'QUOTE_TABS');
  ['needs', 'fna', 'shortfallQuote', 'reduced', 'comparative', 'svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'].forEach(k => assert.ok(new RegExp('\\b' + k + ': 1\\b').test(m[1]), k));
  assert.ok(!/\bpolicies: 1\b/.test(m[1]), 'the policy pages are not in the brief: split as before');
  assert.match(pr, /if \(!oneQ && sl\.offsetHeight > \(sh - pad\) \/ sc \+ 0\.5\) paginate\(sl, \(sh - pad\) \/ sc\);/);
  assert.match(pr, /st\.classList\.toggle\('pscroll', oneQ\)/);
});

test('ADDED (Paul 16/12 17:33): the whole Presentation: one policy\'s own tab is one screen, and ONE table is never split into line sub-tabs (only the All policies list and a card grid are)', () => {
  const pr = src('js/ov-present.js');
  assert.match(pr, /\(\(ps\.tab === 'policies' \|\| ps\.tab === 'business'\) && typeof ps\.pol === 'number'\)/);
  assert.match(pr, /var RG = tb \? \(tb\.matches\('table'\) \? \(tb\.matches\('table\.pols'\) \? rowGroups\(tb\) : \[\]\) : cardRows\(tb\)\) : \[\];/);
  assert.match(pr, /if \(!oneQ && sl\.offsetHeight > \(sh - pad\) \/ sc \+ 0\.5\) st\.classList\.add\('pscroll'\);/);
});

test('the stage scrolls down on a quote screen, and keeps one width on every page', () => {
  const css = src('css/present.css');
  assert.match(css, /\.pres \.pstage\.pscroll \{ overflow-x: hidden; overflow-y: auto; \}/);
  assert.match(css, /\.pres \.pstage \{ scrollbar-gutter: stable both-edges; \}/);
});

test('version 3.10.55, the layout stays 0.1, no saved key; the changed files carry the new tag 20261216f', () => {
  assert.ok(['3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].indexOf(schema.pageVersion) >= 0);
  assert.strictEqual(schema.version, '0.1');
  const h = src('overview.html');
  ['js/ov-schema.js', 'js/ov-present.js', 'css/present.css'].forEach(f => assert.ok((h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))), f));
});
