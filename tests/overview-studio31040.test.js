'use strict';
/* Client Overview Studio 3.10.40 (Paul 14/12 12:38-12:39, relayed by the Fix Skills chat): the Presentation's Servicing quotes screen gets one tab per quote of a policy (signed quote, counter offer, reduced counter
   offer, other servicing quotes on the same policy). The browser check tests/browser/t-overview-studio31040.js measures the slides; this pins the code, the version and the tag. Each test fails on 3.10.39. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');

test('3.10.40: one tab per servicing quote of a policy, in the policy sub-tab style; the live one open first; one quote = no tab row', () => {
  const pres = src('js/ov-present.js');
  assert.match(pres, /function svTabBar\(b, root, open\)/);
  assert.match(pres, /var M = svMembers\(b, root\); if \(M\.length < 2\) return '';/);
  assert.match(pres, /class="polsubs svtabs" data-svtabs="1"/);
  assert.match(pres, /class="psub poltab' \+ \(on \? ' on' : ''\) \+ '" data-act="svtab"/);
  assert.match(pres, /return hit \? hit\.q : live;/);
});

test('3.10.40: both sub-tabs in both tabs; the counter offer terms and the cover difference under their own sub-tabs; nothing removed', () => {
  const pres = src('js/ov-present.js');
  assert.match(pres, /\['uw', q\.counterOf \|\| svCol \? 'Counter offer terms' : 'Underwriting and replacements'\]/);
  assert.match(pres, /redT \? \[\['red', 'Cover difference'\]\] : \[\]/);
  assert.match(pres, /function svOwnTerms\(q\)/);
  assert.match(pres, /if \(sub === 'red'\) return out \+ redT;/);
});

test('3.10.40: the version and the tags (the Studio screen and the PDF are unchanged)', () => {
  assert.match(src('js/ov-schema.js'), /PAGE_VERSION = '3\.10\.(?:4[012345678]|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)'/);
  const h = src('overview.html');
  assert.match(h, /js\/ov-present\.js\?v=(?:20261214[cdefgh]|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/);
  assert.match(h, /js\/ov-schema\.js\?v=(?:20261214[cdefgh]|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/);
});
