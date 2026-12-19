'use strict';
/* Client Overview Studio 3.10.48 with Fact Find 6.7.1 (Paul's GO 15/12 12:23, relayed by the Fix Skills chat): the dread disease cover quoted follows the client's BrightRock policy. br_dd_cover is the policy's SEVERE
   ILLNESS; R 0 / R 0.00 there (a skill read the Cover Summary's 'That you can recover from' column, the income protector) counts as EMPTY whatever its status, so Save writes the policy's figure and dd_cover follows
   the greater of R 500 000.00 and it. INVENTED clients and figures only. Each test fails on 3.10.47 / 6.7. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
global.window = global.window || {};
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store } = OV;
const ffSchema = require(APP + '/js/schema.js'), ffStore = require(APP + '/js/store.js');
const LV = require('./fixtures/lena-voss.js');
const lena = () => LV.build(OV, JSON.parse(JSON.stringify(LV.FF)));
/* the fixture's own BrightRock policy with an invented severe illness */
const withSev = (s, sev) => { const p = calc.active(s.blocks.policies.items).find(x => calc.isBR(x)); let done = false; (p.lines || []).forEach(l => { if (!done && l.sev && typeof l.sev === 'object' && calc.isNum(l.sev.lump) && l.sev.lump > 0) { l.sev.lump = sev; done = true; } else if (l.sev && typeof l.sev === 'object' && calc.isNum(l.sev.lump)) l.sev.lump = 0; }); assert.ok(done); return s; };
const realShape = zero => { const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f = ff.f || {}; ff.f.br_dd_cover = { v: zero, st: 'confirmed' }; ff.f.dd_cover = { v: 'R 500 000.00', st: 'preset' }; return ff; };

['R 0.00', 'R 0', '0'].forEach(zero => test('the real case: br_dd_cover ' + JSON.stringify(zero) + ' confirmed, policy severe illness R 612 340: Save writes the policy figure (verify) and the dread cover quoted follows', () => {
  const s = withSev(lena(), 612340);
  const wb = store.ffWriteBack(s, JSON.stringify(realShape(zero)), '15/12/2026'), j = JSON.parse(wb.text);
  assert.strictEqual(j.f.br_dd_cover.v, 'R 612 340.00'); assert.strictEqual(j.f.br_dd_cover.st, 'verify');
  assert.strictEqual(j.f.dd_cover.v, 'R 612 340.00'); assert.strictEqual(j.f.dd_cover.st, 'preset');
  assert.ok(!(wb.clashes || []).some(c => c.key === 'f:br_dd_cover'), 'R 0.00 is no clash: it counts as empty');
}));

test('a policy below R 500 000.00: br_dd_cover takes the policy figure, the dread cover quoted stays R 500 000.00', () => {
  const s = withSev(lena(), 412340);
  const j = JSON.parse(store.ffWriteBack(s, JSON.stringify(realShape('R 0.00')), '15/12/2026').text);
  assert.strictEqual(j.f.br_dd_cover.v, 'R 412 340.00');
  assert.strictEqual(j.f.dd_cover.v, 'R 500 000.00');
});

test('a non-zero different figure is still a clash with both values, never written over', () => {
  const s = withSev(lena(), 612340), ff = realShape('R 600 000.00');
  const wb = store.ffWriteBack(s, JSON.stringify(ff), '15/12/2026'), j = JSON.parse(wb.text || JSON.stringify(ff)), c = (wb.clashes || []).find(x => x.key === 'f:br_dd_cover');
  assert.strictEqual(j.f.br_dd_cover.v, 'R 600 000.00');
  assert.ok(c && c.ff === 600000 && c.ov === 612340 && /Severe illness on the BrightRock policy/.test(c.what), JSON.stringify(c));
});

test('the Fact Find opened after that Save: the Dread disease cover quoted is the policy figure; with R 0.00 still there it is R 500 000.00', () => {
  const s = withSev(lena(), 612340);
  const j = JSON.parse(store.ffWriteBack(s, JSON.stringify(realShape('R 0.00')), '15/12/2026').text);
  const t = ffStore.blank(); ffStore.addRow(t, 'risk', { prov: 'BrightRock' }); t.f.br_dd_cover = j.f.br_dd_cover; t.f.dd_cover = { v: 'R 500 000.00', st: 'preset' }; ffStore.brFollow(t);
  assert.strictEqual(t.f.dd_cover.v, 'R 612 340.00');
  const u = ffStore.blank(); ffStore.addRow(u, 'risk', { prov: 'BrightRock' }); u.f.br_dd_cover = { v: 'R 0.00', st: 'confirmed' }; u.f.dd_cover = { v: '', st: 'empty' }; ffStore.brFollow(u);
  assert.strictEqual(u.f.dd_cover.v, 'R 500 000.00');
});

test('br_dd_cover relabelled (id kept): Severe illness on the BrightRock policy (R); versions Fact Find 6.7.1, Studio 3.10.48, tags 20261215c', () => {
  assert.strictEqual(ffSchema.fieldsById.br_dd_cover.l, 'Severe illness on the BrightRock policy (R)');
  assert.ok(ffSchema.fieldsById.br_dd_cover.money);
  assert.ok(['6.7.1', '6.7.2', '6.8', '6.8.1'].includes(ffSchema.version)); assert.strictEqual(require(APP + '/js/build.js').BUILD, ffSchema.version);
  assert.ok(['3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion), OV.schema.pageVersion);
  const fs = require('fs'), h = n => fs.readFileSync(path.join(APP, n), 'utf8');
  ['index.html', 'overview.html', 'short-risk.html', 'capture-sheet.html'].forEach(n => { assert.ok(/<meta name="wr-build" content="6\.(?:7\.[12]|8(?:\.1)?)">/.test(h(n)), n); assert.ok(/js\/build\.js\?v=(?:20261215c|20261216a|20261219b|20261219c)/.test(h(n)), n); });
  ['js/schema.js', 'js/store.js'].forEach(f => assert.ok(h('index.html').indexOf(f + '?v=20261215c') >= 0 || h('index.html').indexOf(f + '?v=20261216a') >= 0 || h('index.html').indexOf(f + '?v=20261219b') >= 0 || h('index.html').indexOf(f + '?v=20261219c') >= 0, f));
  ['js/ov-store.js', 'js/ov-schema.js', 'js/schema.js'].forEach(f => assert.ok(h('overview.html').indexOf(f + '?v=20261215c') >= 0 || (f === 'js/schema.js' && (h('overview.html').indexOf(f + '?v=20261216a') >= 0 || h('overview.html').indexOf(f + '?v=20261219b') >= 0 || h('overview.html').indexOf(f + '?v=20261219c') >= 0)) || (f === 'js/ov-store.js' && /js\/ov-store\.js\?v=(?:20261215[gh]|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/.test(h('overview.html'))) || (f === 'js/ov-schema.js' && /ov-schema\.js\?v=2026121(?:5d|6b|6c|6d|6e|6f|6g|7[abcdef]|8[abc]|9[abc])/.test(h('overview.html'))), f));
});
