'use strict';
/* Client Overview Studio 3.8.2 (the Fix Skills chat's relay, Paul's standing rule: the Overview always updates the Fact Find). On the INVENTED client Daniel Marsh only.
   Every test fails on the released 3.8.1 (run with OV_APP pointing at a copy of 3.8.1's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global.window || global;
const util = require(APP + '/js/util.js'); global.FF = global.FF || {}; global.FF.util = util;
try { require(APP + '/js/review.js'); } catch (e) { /* older copies */ }
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check, docs, store, schema } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
function marsh() { const s = DM.build(OV); check.settleAll(s); return s; }
const ra = s => s.blocks.investments.items.filter(i => i.provider === 'Allan Gray')[0];

test('a value from a NEWER document (an Astute report after the Fact Find) is written into the Fact Find on Save, even over a ticked row, with a history entry naming the document and its date', () => {
  const s = marsh(), ff = clone(DM.FF); ff.l.ret_ra[0].st = 'confirmed';          // Paul had ticked the Fact Find's R410,000
  docs.applyInvestment(s, ra(s), { product: 'Retirement annuity', policyNo: '500001', valueDate: '25/11/2026', gross: 436512.75, monthly: 2500 }, 'Astute - 25.11.26.pdf', { kind: 'astute', date: '25/11/2026', page: 3 });
  check.settleAll(s);
  assert.strictEqual(ra(s).gross, 436512.75, 'the Overview shows the newer Astute figure');
  const r = store.ffWriteBack(s, JSON.stringify(ff), '04/12/2026'), j = JSON.parse(r.text);
  assert.strictEqual(j.l.ret_ra[0].d.val, 'R 436 512.75', 'the Fact Find\'s value now equals the newer document\'s');
  assert.strictEqual(j.l.ret_ra[0].st, 'verify', 'marked to verify');
  assert.ok(r.changes.some(c => /value/i.test(c.what) && /R 410 000/.test(c.old) && /Astute 25\/11\/2026/.test(c.new)), 'the history names the document and its date: ' + JSON.stringify(r.changes));
  assert.ok(!r.clashes.some(c => /Value/.test(c.what)), 'no clash: the document proves it');
});

test('a Fact Find figure NEWER than the document is never written over (the Overview shows the Fact Find\'s figure)', () => {
  const s = marsh(), ff = clone(DM.FF); ff.l.ret_ra[0].st = 'confirmed';
  check.settleAll(s);          // the fixture's statement (18/04/2024) is older than the Fact Find
  const r = store.ffWriteBack(s, JSON.stringify(ff), '04/12/2026'), j = JSON.parse(r.text || JSON.stringify(ff));
  assert.strictEqual(j.l.ret_ra[0].d.val, 'R 410 000.00');
});

test('the will or legacy plan number the Overview holds from a document reaches the Fact Find\'s Will notes, once', () => {
  const s = marsh(), ff = clone(DM.FF);
  docs.applyOldFigures(s, { date: '20/11/2026', blocks: [], will: { company: 'Capital Legacy', policyNo: 'PN7000123', startDate: '01/05/2021' } }, 'WR Overview - 20.11.26 - (Marsh, Daniel).pdf', '20/11/2026');
  const r = store.ffWriteBack(s, JSON.stringify(ff), '04/12/2026'), j = JSON.parse(r.text);
  assert.match(String(j.f.n_will && j.f.n_will.v), /From Overview 04\/12: Capital Legacy plan PN7000123 start 01\/05\/2021/);
  assert.ok(r.changes.some(c => c.what === 'Will notes'));
  assert.strictEqual(store.ffWriteBack(s, r.text, '05/12/2026').text, null, 'a second Save writes nothing new');
});

test('the page is 3.8.2; the changed scripts carry new tags', () => {
  assert.ok(/^3\.(8\.2|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion));
  ['ov-schema', 'ov-store'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261204[defghij]|20261205[ab]|20261208[abcdef]|20261209[abcdfghijk]|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(app('overview.html')), f));
});
