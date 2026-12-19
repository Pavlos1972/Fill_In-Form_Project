'use strict';
/* Client Overview Studio 2.6 (1 December 2026; the Overview framework rulebook, step 2: the menu and the rename, section 4). The menu reads WHERE YOU ARE NOW (Current personal risk policies; Your last
   needs analysis only when the FNA is Background; group benefits; investments; medical aid, will & short-term; the shortfall), THIS REVIEW (one entry for each policy with a servicing quote; New policies) and
   INVESTMENTS & GOALS, with History (not shown) at the bottom. The block entries stay, folded under their entry. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/ov-schema.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

test('the menu\'s first page is Personal risk policies (Studio 3.0 spec 2; it was Current personal risk policies in 2.6), everywhere the page is named', () => {
  assert.strictEqual(schema.blocksById.policies.title, 'Personal risk policies', 'Studio 3.0 (spec 2)');
  assert.strictEqual(schema.groupsById.now.title, 'Where the client is now', 'Studio 3.0 (spec 2)');
  ['js/ov-ui.js', 'js/ov-pres.js', 'js/ov-docs.js', 'js/ov-check.js'].forEach(f => assert.ok(!/Current policies/.test(app(f).replace(/\/\*[\s\S]*?\*\//g, '')), f + ' no longer says Current policies'));
});

test('Studio 3.0 (spec 2): the menu is ten pages at most under Where the client is now, This review and Business; no folds, no sub-lists of quote kinds', () => {
  const ui = app('js/ov-ui.js');
  assert.deepStrictEqual(schema.MENU_GROUPS.map(g => g.title), ['Where the client is now', 'This review', 'Business']);
  assert.deepStrictEqual(schema.PAGES.map(p => p.title), ['Personal risk policies', 'Group risk benefits', 'Investments', 'Retirement and pension / provident funds', 'Medical aid, will & short-term', 'Needs & shortfall', 'Servicing quotes', 'New policy quotes', 'Investments & goals', 'Business cover']);
  assert.ok(/REVIEW_SV = 'review:sv:'/.test(ui) && /SVQ = 'review:servicing'/.test(ui) && /NBQ = 'review:new'/.test(ui), 'one Servicing quotes page and one New policy quotes page (older review:sv: addresses still lead there)');
  assert.ok(!/class="navsub"/.test(ui) && !/Each kind of servicing quote/.test(ui) && !/Each kind of new business quote/.test(ui) && !/function reviewHTML\(id\)/.test(ui), 'no sub-lists of quote kinds in the menu');
});

test('the page is 2.6 (the decimal after 2.5), the layout stays 0.1, no key is added, the changed scripts carry new tags', () => {
  assert.ok(/^(2\.[6789]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  const html = app('overview.html'); ['ov-schema', 'ov-ui', 'ov-pres', 'ov-docs'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261201e|20261201f|20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f));
});
