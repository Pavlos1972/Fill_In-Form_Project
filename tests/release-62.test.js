'use strict';
/* Fact Find 6.2 and Client Overview Studio 3.6 (Paul, 03/12/2026 13:04 to 13:22, relayed by the Fix Skills chat): one pair of files per review.
   The Overview's Save writes what the documents PROVE into the same Fact Find file (no button; never R0, blank or Not on document over a figure; never over what Paul typed or ticked: a clash is an amber check; a new row for a
   policy, RA, fund or investment the Fact Find does not list; one "From Overview dd/mm" note per row, written once; a history of changes inside the file); the files are named "... - updated dd.mm.yy"; Start next review carries
   the stable facts and empties the meeting answers; last year's quotes come along as History. On the INVENTED client Daniel Marsh only. Every test fails on the released Fact Find 6.1 / Studio 3.5.6 (OV_APP pointing at a copy of it). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global.window || global;
const util = require(APP + '/js/util.js'); global.FF = global.FF || {}; global.FF.util = util;
let R = null; try { R = require(APP + '/js/review.js'); } catch (e) { R = null; }
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check, docs, store } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
function marsh() { const s = DM.build(OV); check.settleAll(s); return s; }
function wb(s, ff, day) { assert.ok(typeof store.ffWriteBack === 'function', 'the Overview writes the Fact Find on Save (store.ffWriteBack)'); return store.ffWriteBack(s, JSON.stringify(ff), day || '03/12/2026'); }

test('B: Save writes what the documents prove into a row nobody confirmed (amber) and puts number, start and cover in that row\'s own Notes, once', () => {
  const s = marsh(), ff = clone(DM.FF); ff.l.risk[0].d.spend = 'R 4 000.00'; ff.l.risk[0].st = 'heard';
  const r = wb(s, ff), j = JSON.parse(r.text), row = j.l.risk[0];
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.strictEqual(row.d.spend, 'R 4 850.00', 'the schedule\'s premium'); assert.strictEqual(row.st, 'verify', 'amber in the Fact Find');
  assert.match(row.d.notes, /^From Overview 03\/12: policy number 700000001; .*start 01\/05\/2023.*severe illness R500,000/);
  assert.ok(!/700000001/.test(String(j.f.n_cover && j.f.n_cover.v || '')), 'not in the page notes box');
  const again = wb(s, j, '04/12/2026'); assert.strictEqual(again.text, null, 'a second Save writes nothing new: the note is written only once');
});
test('B: what Paul typed or ticked is never replaced: a clash is an amber check with both values', () => {
  const s = marsh(), ff = clone(DM.FF); ff.l.risk[0].d.spend = 'R 4 000.00'; ff.l.risk[0].st = 'confirmed';
  const r = wb(s, ff), j = JSON.parse(r.text);
  assert.strictEqual(j.l.risk[0].d.spend, 'R 4 000.00', 'Paul\'s figure stays');
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.strictEqual(r.clashes.length, 1); assert.strictEqual(r.clashes[0].ff, 4000); assert.strictEqual(r.clashes[0].ov, 4850);
  const m = check.run(s, { ran: true }).problems.filter(p => p.id === 'ffclash');
  assert.strictEqual(m.length, 1); assert.match(m[0].message, /R4,000/); assert.match(m[0].message, /R4,850/);          // Studio 3.10.14: never + the policy fee
});
test('B: R0, blank or Not on document never replaces a figure in the Fact Find', () => {
  const s = marsh(), ff = clone(DM.FF), cor = s.blocks.investments.items.filter(i => i.provider === 'Coronation')[0];
  cor.gross = 0; cor.monthly = 'Not found'; ff.l.inv[0].st = 'heard';
  const r = wb(s, ff), j = JSON.parse(r.text || JSON.stringify(ff));
  assert.strictEqual(j.l.inv[0].d.val, 'R 96 000.00'); assert.strictEqual(j.l.inv[0].d.prem, 'R 3 000.00');
});
test('B: a policy and an investment the documents show and the Fact Find does not list become NEW rows (amber) with their notes; the overview links them', () => {
  const s = marsh();
  const pol = store.addItem ? null : null; void pol;
  const p2 = Object.assign(clone(s.blocks.policies.items[0]), { id: 'p-new', insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '800000002', premium: 1250, ffKey: null, notInFF: true, wr: false, lines: [] });
  s.blocks.policies.items.push(p2);
  const i2 = Object.assign(clone(s.blocks.investments.items.filter(i => i.provider === 'Satrix')[0]), { id: 'i-new', provider: 'Sygnia', product: 'Unit trust', policyNo: '900000003', gross: 52000, monthly: 800, ffKey: null });
  s.blocks.investments.items.push(i2);
  const r = wb(s, clone(DM.FF)), j = JSON.parse(r.text);
  const lib = j.l.risk.filter(x => x.d.prov === 'Liberty')[0], syg = j.l.inv.filter(x => x.d.prov === 'Sygnia')[0];
  assert.ok(lib && lib.st === 'verify' && lib.d.spend === 'R 1 250.00' && /800000002/.test(lib.d.notes), 'the Liberty policy is a new amber row');
  assert.ok(syg && syg.st === 'verify' && syg.d.val === 'R 52 000.00' && syg.d.type === 'Unit trust', 'the Sygnia unit trust is a new amber row');
  assert.ok(p2.ffKey && !p2.notInFF && i2.ffKey, 'the overview now links them to their rows');
  assert.ok(r.added >= 2);
});
test('C: the Fact Find keeps a history of its own changes (what, old, new, when, from where)', () => {
  const s = marsh(), ff = clone(DM.FF); ff.l.risk[0].d.spend = 'R 4 000.00'; ff.l.risk[0].st = 'heard';
  const j = JSON.parse(wb(s, ff).text);
  assert.ok(Array.isArray(j.history) && j.history.length >= 2);
  const e = j.history.filter(h => /Premium|premium/.test(h.what))[0];
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.ok(e && e.old === 'R 4 000.00' && /R 4 850.00/.test(e.new) && /Overview 03\/12\/2026/.test(e.from) && e.when);
});
test('C: the file names: "Fact Find (Audio to Text) - <first meeting> - (Name) - updated dd.mm.yy" and "WR Overview - (Surname, Name) - updated dd.mm.yy"', () => {
  assert.ok(R, 'review.js'); const j = clone(DM.FF);
  assert.strictEqual(R.ffName(j, '20/11/2026'), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh)', 'saved on the day of the first meeting: no "updated"');
  assert.strictEqual(R.ffName(j, '03/12/2026'), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh) - updated 03.12.26');
  j.l.meetings = [{ d: { date: '14/11/2026' } }, { d: { date: '20/11/2026' } }];
  assert.strictEqual(R.ffName(j, '03/12/2026'), 'Fact Find (Audio to Text) - 14.11.26 - (Daniel Marsh) - updated 03.12.26', 'the FIRST meeting held');
  assert.strictEqual(R.ovName('Marsh', 'Daniel', '03/12/2026'), 'WR Overview - (Marsh, Daniel) - updated 03.12.26');
});
test('D: Start next review: the stable facts carried, each amber; the meeting answers empty; the meeting-only list matches the Fact Find', () => {
  assert.ok(R, 'review.js');
  const schema = require(APP + '/js/schema.js'), ids = [];
  schema.sections.forEach(sec => (sec.blocks || []).forEach(b => (b.fields || []).forEach(f => { if ({ prio: 1, calc: 1, admin: 1, mtgnotes: 1 }[sec.id] || /^n_/.test(f.id) || R.MEETING_INFO.includes(f.id)) ids.push(f.id); })));
  assert.deepStrictEqual(R.MEETING_IDS, ids, 'review.js keeps the same meeting-only boxes as the schema (the Studio does not load the schema)');
  const j = clone(DM.FF); j.f.pa_actions = { v: '1. Paperwork\n- x' }; j.f.n_cover = { v: 'a note' }; j.f.next_appt = { v: '10/12/2026' }; j.l.kids = [{ d: { name: 'Ava', dob: '01/02/2016' } }];
  const n = R.nextFactFind(j, schema, '01/11/2027');
  assert.strictEqual(n.f.fname.v, 'Daniel'); assert.strictEqual(n.f.fname.st, 'verify');
  ['pa_actions', 'n_cover', 'next_appt', 'date', 'pr_biz'].forEach(id => assert.ok(!n.f[id], id + ' starts empty'));
  assert.strictEqual(n.l.kids[0].d.dob, '01/02/2016'); assert.strictEqual(n.l.kids[0].st, 'verify');
  assert.strictEqual(n.l.debts.length, 1); assert.strictEqual(n.l.risk[0].st, 'verify');
  assert.strictEqual(n.review.year, 2027); assert.strictEqual(n.review.note, 'carried from last review - confirm');
});
test('D: next year\'s overview carries last year\'s quotes as History; a quote that became a policy is carried as the policy', () => {
  const s = marsh(), r = store.startReview(s, '01/11/2027'), n = r.state;
  const all = [].concat(...Object.keys(n.blocks).map(b => n.blocks[b].quotes || []));
  assert.ok(all.length > 0 && all.every(q => q.fromReview), 'last year\'s quotes are carried and marked');
  assert.ok(all.filter(q => calc.quoteRole(n, q).role === 'proposal' || calc.quoteRole(n, q).role === 'current').length === 0, 'none is this review\'s');
  assert.ok(calc.historyList(n).length >= all.length - 1, 'they are in the folded History list');
});
test('B: an Astute R0 investment value never replaces a figure (the STANLIB R0 fault)', () => {
  const s = marsh(), cor = s.blocks.investments.items.filter(i => i.provider === 'Coronation')[0];
  cor.valueSource = { kind: 'factfind', date: '20/11/2026' }; cor.st = 'ff'; cor.src = { kind: 'factfind' }; cor.docv = null;          // the figure is the Fact Find's only (no statement read yet), as on the real client
  docs.applyAstute(s, { reportDate: '25/11/2026', investments: [{ provider: 'Coronation', product: 'Tax-free savings', gross: 0, monthly: 3000 }] }, 'Astute - 25.11.26.pdf');
  assert.strictEqual(cor.gross, 96000);
});
test('the Fact Find saves its history and review; Retirement annuities, Pension and provident funds and Investments have a Notes column', () => {
  const schema = require(APP + '/js/schema.js');
  ['ret_ra', 'ret_pp', 'inv'].forEach(k => assert.ok(schema.lists[k].cols.some(c => c.k === 'notes'), k + ' has Notes'));
  const fstore = (() => { global.FF.schema = schema; global.FF.calc = require(APP + '/js/calc.js'); global.FF.autoprio = require(APP + '/js/autoprio.js'); return require(APP + '/js/store.js'); })();
  const s = fstore.blank(), j = JSON.parse(fstore.toJSON(s)); j.history = [{ when: 'w', what: 'x', old: '', new: 'y', from: 'Overview' }]; j.review = { year: 2027, from: 'f', started: '01/11/2027', note: 'n' };
  const o = fstore.fromJSON(JSON.stringify(j));
  assert.strictEqual(o.history.length, 1); assert.strictEqual(o.review.year, 2027);
  assert.match(schema.version, /^6\.(2(?:\.[12])?|3|4|5|6|7|7\.[12]|8(?:\.1)?)$/);
});
test('the pages: no Update Fact Find button; Save writes the Fact Find; Start next review on both pages; review.js loaded; Studio 3.6', () => {
  const ov = app('overview.html'), ix = app('index.html'), ui = app('js/ov-ui.js');
  assert.ok(!/btnUpdateFF/.test(ov), 'no Update Fact Find button');
  assert.ok(/function writeBackFF/.test(ui) && /writeBackFF\(\)/.test(ui.slice(ui.indexOf('function saveJson'))), 'Save writes the Fact Find');
  assert.ok(/>Start next review</.test(ov) && /id="btnNextReview"[^>]*>Start next review</.test(ix), 'Start next review on both pages');
  assert.ok(/js\/review\.js\?v=/.test(ov) && /js\/review\.js\?v=/.test(ix));
  assert.match(OV.schema.pageVersion, /^3\.(6(?:\.[12])?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/);
});
test('An Astute R0 never becomes the shown figure: a saved investment and fund whose document says 0 on the same day as the Fact Find show the Fact Find\'s figure, on open and on Load', () => {
  const s = marsh(), inv = s.blocks.investments.items.filter(i => i.provider === 'Coronation')[0];
  inv.docv = { kind: 'astute', date: '25/11/2026', file: 'Astute.pdf', page: 3, v: { gross: 0 } }; inv.ffv = { date: '25/11/2026', file: 'FF.json', v: { gross: 41200.55 } };
  inv.gross = 0; inv.valueSource = { kind: 'astute', date: '25/11/2026', file: 'Astute.pdf', page: 3 }; inv.st = 'verify'; inv.by = 'page';
  const fund = calc.groupItems(s).filter(g => g.kind !== 'risk')[0];
  if (fund) { fund.docv = { kind: 'astute', date: '25/11/2026', file: 'Astute.pdf', page: 4, v: { value: 0 } }; fund.ffv = { date: '25/11/2026', file: 'FF.json', v: { value: 98765.4 } }; fund.value = 0; fund.st = 'verify'; fund.by = 'page'; }
  const opened = store.fromJSON(store.toJSON(s)); check.settleAll(opened);
  const i2 = opened.blocks.investments.items.filter(i => i.provider === 'Coronation')[0];
  assert.strictEqual(i2.gross, 41200.55, 'on open the Fact Find\'s figure shows, not R0');
  assert.strictEqual(i2.valueSource.kind, 'factfind', 'its source is the Fact Find');
  assert.strictEqual(calc.sourceConflicts(i2, ['gross']).length, 0, 'no difference is shown against a 0');
  if (fund) { const f2 = calc.groupItems(opened).filter(g => g.id === fund.id)[0]; assert.strictEqual(f2.value, 98765.4, 'a fund the same'); }
  const i3 = clone(i2); i3.gross = 0; assert.ok(calc.settleSources(i3, ['gross'], 'gross') > 0); assert.strictEqual(i3.gross, 41200.55, 'on Load (settleSources) too');
});
