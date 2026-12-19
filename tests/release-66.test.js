'use strict';
/* Fact Find 6.6 with Client Overview Studio 3.10.8 (the Fix Skills chat, Paul 09/12 12:38 and his approved mock-up of 12:45): the Estate protection (Capital Legacy) block and all
   its boxes leave Personal & group risk cover and sit on Medical, will & short-term, after the Will and before Short-term insurance, with the SAME ids; a file saved before keeps its
   values and statuses; voice and the PDF follow (both are drawn from the schema). INVENTED values only. Fails on the released Fact Find 6.5. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global.window || global;
const util = require(APP + '/js/util.js'); global.FF = global.FF || {}; global.FF.util = util;
const schema = require(APP + '/js/schema.js'), calc = require(APP + '/js/calc.js'), store = require(APP + '/js/store.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const IDS = ['has_legacy', 'leg_prov', 'leg_no', 'leg_prod', 'leg_start', 'leg_prem', 'leg_val', 'leg_broker', 'n_legacy'];
const sec = id => schema.sections.find(x => x.id === id);

test('(D) the Estate protection block is on Medical, will & short-term, after the Will and before Short-term insurance, with the same ids; gone from the risk page', () => {
  const o = sec('other').blocks, titles = o.map(b => b.title);
  const i = titles.indexOf('Estate protection (Capital Legacy)');
  assert.ok(i > 0 && titles[i - 1] === 'Will' && titles[i + 1] === 'Short-term insurance', titles.join(' | '));
  assert.deepStrictEqual(o[i].fields.map(f => f.id), IDS);
  assert.ok(!sec('cover').blocks.some(b => b.title === 'Estate protection (Capital Legacy)' || (b.fields || []).some(f => IDS.indexOf(f.id) >= 0)), 'nothing of it on Personal & group risk cover');
  IDS.forEach(id => assert.ok(schema.fieldsById[id], id + ' kept'));
});

test('(D) a Fact Find saved before (6.5) opens with its legacy values and statuses unchanged', () => {
  const s = store.blank(); store.setField(s, 'has_legacy', 'Yes'); store.setField(s, 'leg_no', 'PN90004321'); store.setField(s, 'leg_prem', 'R 455.10'); store.setField(s, 'n_legacy', 'Invented note');
  const j = JSON.parse(store.toJSON(s)); j.schema = '6.5';
  const o = store.fromJSON(JSON.stringify(j));
  ['has_legacy', 'leg_no', 'leg_prem', 'n_legacy'].forEach(id => { assert.deepStrictEqual(o.f[id].v, s.f[id].v, id); assert.strictEqual(o.f[id].st, s.f[id].st, id + ' status'); });
});

test('(D) voice sends a legacy plan to the Medical, will & short-term page; the meeting-only list follows the new order; version 6.6', () => {
  const ui = app('js/ui.js'), fn = ui.slice(ui.indexOf('function vmToLegacy('), ui.indexOf('function vmToLegacy(') + 1200);
  assert.match(fn, /sec: 'other'/, 'the screen is told the block is on Medical, will & short-term');
  const R = require(APP + '/js/review.js'), ids = [];
  schema.sections.forEach(sc => (sc.blocks || []).forEach(b => (b.fields || []).forEach(f => { if ({ prio: 1, calc: 1, admin: 1, mtgnotes: 1 }[sc.id] || /^n_/.test(f.id) || R.MEETING_INFO.includes(f.id)) ids.push(f.id); })));
  assert.deepStrictEqual(R.MEETING_IDS, ids); assert.ok(R.MEETING_IDS.indexOf('n_legacy') === R.MEETING_IDS.indexOf('n_will') + 1);
  assert.ok(['6.6', '6.7', '6.7.1', '6.7.2', '6.8', '6.8.1'].includes(schema.version)); assert.strictEqual(require(APP + '/js/build.js').BUILD, schema.version);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /<meta name="wr-build" content="6\.(?:6|7|7\.[12]|8(?:\.1)?)">/, f));
  assert.match(app('index.html'), /js\/schema\.js\?v=202612(?:09d|14b|15c|16a|19b|19c)/); assert.match(app('index.html'), /js\/review\.js\?v=202612(?:09d|14b|19b|19c)/);
  void calc;
});
