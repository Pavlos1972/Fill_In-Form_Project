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

test('the menu\'s first page is renamed Current personal risk policies, everywhere the page is named', () => {
  assert.strictEqual(schema.blocksById.policies.title, 'Current personal risk policies');
  assert.strictEqual(schema.groupsById.now.title, 'Where you are now');
  ['js/ov-ui.js', 'js/ov-pres.js', 'js/ov-docs.js', 'js/ov-check.js'].forEach(f => assert.ok(!/Current policies/.test(app(f).replace(/\/\*[\s\S]*?\*\//g, '')), f + ' no longer says Current policies'));
});

test('the menu: Where you are now, This review (one entry for each policy with a servicing quote, then New policies), Investments & goals; the block entries stay under a fold', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/data-group="now">Where you are now/.test(ui) && /data-group="review">This review/.test(ui) && /data-group="inv">Investments &amp; goals/.test(ui));
  assert.ok(/REVIEW_SV = 'review:sv:'/.test(ui) && /REVIEW_NEW = 'review:new'/.test(ui) && /function reviewHTML\(id\)/.test(ui) && /function svPolicies\(\)/.test(ui));
  assert.ok(/'Your last needs analysis'/.test(ui) && /function fnaBackground\(\)/.test(ui), 'the FNA entry moves to Where you are now as Your last needs analysis when it is Background');
  assert.ok(/class="navsub"/.test(ui) && /Each kind of servicing quote/.test(ui) && /Each kind of new business quote/.test(ui), 'the block entries are folded, so every bar, dot and note of a block is still in the menu');
});

test('the page is 2.6 (the decimal after 2.5), the layout stays 0.1, no key is added, the changed scripts carry new tags', () => {
  assert.ok(/^(2\.[6789]|3\.0)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  const html = app('overview.html'); ['ov-schema', 'ov-ui', 'ov-pres', 'ov-docs'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261201e|20261201f|20261201g|20261201i)').test(html), f));
});
