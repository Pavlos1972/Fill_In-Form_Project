'use strict';
/* Fact Find 6.8, the Fact Find life cycle (WR Skills Fixes 1's brief, Paul's approval 19/12; answers Q1-Q5). Invented clients and figures only. Each test fails on 6.7.2.
   A the left index (Meeting info first, Client history notes, Meeting notes last); B Meeting info (one Meeting line, the stamps, the Follow-up meeting line, 'No notes yet for the dd/mm meeting');
   D Client priorities (decision words, Not a priority Reason, quote cards in l.rq with a Policy / CP number and What to change, mirrored to the earlier ids; business cards; RA / investment rows with
   their own number); D10 status lines; E/F Client history notes and Meeting notes (l.mtg, the action points per meeting, older files moved in); G voice for the new boxes; H the PDF. */
const test = require('node:test'), assert = require('node:assert');
const base = process.env.FF_APP || require('path').join(__dirname, '..', 'app');
const util = require(base + '/js/util.js'), schema = require(base + '/js/schema.js'), calc = require(base + '/js/calc.js'), store = require(base + '/js/store.js');
const summary = require(base + '/js/summary.js'), actions = require(base + '/js/actions.js'), validate = require(base + '/js/validate.js'), V = require(base + '/js/voice.js');
const idx = V.buildIndex(schema);
const RQ = 'Request a quote';
const fv = (s, id) => (s.f[id] ? s.f[id].v : undefined);

let rec = [];
function makeDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, pages: 1 };
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'addImage', 'setPage', 'roundedRect', 'circle'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => rec.push(String(x))); return doc; };
  doc.getTextWidth = s => String(s).length * 1.8;
  doc.splitTextToSize = s => [String(s)];
  doc.addPage = () => { doc.pages++; return doc; };
  doc.getNumberOfPages = () => doc.pages;
  doc.autoTable = o => {
    const cell = c => (c && typeof c === 'object' ? c.content : c);
    [].concat(o.head || [], o.body || [], o.foot || []).forEach(r => r.forEach(c => rec.push(String(cell(c) == null ? '' : cell(c)))));
    doc.lastAutoTable = { finalY: doc.lastAutoTable.finalY + 10 };
    return doc;
  };
  return doc;
}
global.window = { FF: { util, schema, calc, store, summary, actions, logo: { data: '', w: 1, h: 1 } }, jspdf: { jsPDF: function () { return makeDoc(); } } };
require(base + '/js/pdf.js');
const pdfText = s => { rec = []; global.window.FF.pdf.build(s); return rec.join(' | '); };

function client() {
  const s = store.blank();
  store.setField(s, 'fname', 'Nomvula'); store.setField(s, 'sname', 'Testerman'); store.setField(s, 'date', '02/12/2026');
  return s;
}

test('A: Meeting info first, Client history notes (was Admin, id kept), Meeting notes last; version 6.8', () => {
  const ids = schema.sections.map(x => x.id);
  assert.strictEqual(ids[0], 'mtginfo');
  assert.strictEqual(ids[ids.length - 1], 'mtgnotes');
  assert.strictEqual(schema.sections.find(x => x.id === 'admin').title, 'Client history notes');
  assert.ok(ids.indexOf('admin') < ids.indexOf('mtgnotes'));
  assert.ok(['6.8', '6.8.1'].includes(schema.version));
  assert.strictEqual(schema.fieldsById.date.l, 'First meeting completed');
  const info = schema.sections.find(x => x.id === 'info');
  assert.deepStrictEqual(info.blocks[0].fields.slice(0, 2).map(f => f.id), ['fname', 'sname'], 'C: Client info starts at the client\'s details');
});

test('new ids and lists (rule 14: no id renamed, the earlier ones kept)', () => {
  ['fu_meet', 'year_short', 'bf_fna_pol', 'fna_pol', 'bf_sf_pol', 'sf_pol', 'bf_lfl_pol', 'lfl_pol', 'bf_chg_what', 'chg_what', 'bs_qkind', 'bs_pol', 'cl_qkind', 'cl_ins', 'cl_pol', 'km_qkind', 'km_ins', 'km_pol']
    .forEach(id => assert.ok(schema.fieldsById[id], id));
  ['life', 'biz', 'ra', 'inv', 'rgar', 'egar', 'med', 'will', 'st'].forEach(a => assert.ok(schema.fieldsById['pr_' + a + '_why'], 'pr_' + a + '_why'));
  ['rq', 'qdet', 'mtg'].forEach(k => assert.ok(schema.lists[k], k));
  ['focus', 'loa', 'pa_actions', 'next_appt', 'next_day', 'next_time', 'consent', 'meet', 'ref', 'on_call', 'bf_chg_req', 'fna_ins'].forEach(id => assert.ok(schema.fieldsById[id], 'kept: ' + id));
  ['meetings', 'appts', 'bfchg', 'chgq', 'redq', 'bfred', 'raq', 'invq'].forEach(k => assert.ok(schema.lists[k], 'kept: ' + k));
  ['purpose', 'product', 'aci', 'aciv', 'rid'].forEach(k => assert.ok(schema.lists.raq.cols.some(c => c.k === k) && schema.lists.invq.cols.some(c => c.k === k), 'raq / invq ' + k));
});

test('D2: the decision buttons, five for life, business, RA and investments, three for the others', () => {
  const s = client();
  assert.deepStrictEqual(Object.keys(schema.CAN_THINK || {}).sort(), ['biz', 'inv', 'life', 'ra'], 'Not sure and Check budget only for life, business, RA and investments');
  ['life', 'rgar', 'med'].forEach(a => [schema.PRIORITY, schema.NOT_PRIORITY].forEach(o => assert.ok(schema.fieldsById['pr_' + a].o.includes(o), a + ' ' + o)));
  const why = schema.fieldsById.pr_inv_why;
  assert.ok(!calc.showIf(why.cond, store.ctxFor(s)));
  store.setField(s, 'pr_inv', schema.NOT_PRIORITY);
  assert.ok(calc.showIf(why.cond, store.ctxFor(s)), 'Not a priority asks the reason');
});

test('Q1-Q3: quote cards in l.rq; the first per kind and lane mirrored to the earlier ids; any number of cards; a card removed clears its boxes', () => {
  const s = client(); store.setField(s, 'pr_life', schema.PRIORITY);
  store.addCard(s, 'fna', { ins: 'Discovery', pol: '7001234' });
  store.addCard(s, 'fna', { ins: 'Momentum' });
  assert.strictEqual(fv(s, 'fna_req'), RQ); assert.strictEqual(fv(s, 'fna_ins'), 'Discovery; Momentum'); assert.strictEqual(fv(s, 'fna_pol'), '7001234');
  const br = store.addCard(s, 'chg', { ins: schema.BR_FRACT, what: 'Severe illness: add R 400 000' });
  assert.strictEqual(br.d.lane, 'br'); assert.strictEqual(fv(s, 'bf_chg_req'), RQ); assert.strictEqual(fv(s, 'bf_chg_what'), 'Severe illness: add R 400 000');
  const red = store.addCard(s, 'red', { ins: 'Liberty', amt: 'R 900.00', pol: '5512345' });
  assert.strictEqual(s.l.redq.length, 1); assert.strictEqual(s.l.redq[0].d.rid, red.d.rid); assert.strictEqual(s.l.redq[0].d.pol, '5512345');
  const km = store.addCard(s, 'km', { ins: 'Old Mutual', type: 'New business', pol: '8800111' });
  assert.strictEqual(km.d.lane, 'biz'); assert.strictEqual(fv(s, 'km_req'), RQ); assert.strictEqual(fv(s, 'km_ins'), 'Old Mutual'); assert.strictEqual(fv(s, 'km_qkind'), 'New business'); assert.strictEqual(fv(s, 'km_pol'), '8800111');
  store.delCard(s, red.d.key); assert.strictEqual(s.l.redq.length, 0);
  store.cards(s, 'fna', 'std').map(c => c.d.key).forEach(k => store.delCard(s, k));
  assert.strictEqual(fv(s, 'fna_req'), ''); assert.strictEqual(fv(s, 'fna_ins'), ''); assert.strictEqual(fv(s, 'fna_pol'), '');
});

test('Q1: the first standard card\'s details per benefit are the earlier lc_* boxes; BrightRock Fractured cards have none', () => {
  const s = client(); store.setField(s, 'pr_life', schema.PRIORITY); store.setField(s, 'has_group', 'Yes');          // + Shortfall only with group risk Yes (Paul 19/12 20:07)
  const c = store.addCard(s, 'sf', { ins: 'Discovery' });
  store.setQdet(s, c.d.key, 'lc_term', schema.fieldsById.lc_term.o[0]);
  assert.strictEqual(fv(s, 'lc_term'), schema.fieldsById.lc_term.o[0]);
  assert.ok(store.qdetRow(s, c.d.key));
});

test('an older file\'s boxes become cards; a box a skill clears takes its cards away', () => {
  const s = client();
  ['pr_life'].forEach(id => store.setField(s, id, schema.PRIORITY));
  s.f.fna_req = { v: RQ, st: 'confirmed' }; s.f.fna_ins = { v: 'Discovery; Liberty', st: 'confirmed' }; s.f.bs_req = { v: RQ, st: 'confirmed' };
  s.l.rq = []; s.l.qdet = [];
  store.cardsFromBoxes(s, true);
  assert.deepStrictEqual(store.cards(s, 'fna', 'std').map(c => c.d.ins), ['Discovery', 'Liberty']);
  assert.strictEqual(store.cards(s, 'bs', 'biz').length, 1);
  s.f.bs_req = { v: '', st: 'empty' }; store.cardsFromBoxes(s, false);
  assert.strictEqual(store.cards(s, 'bs', 'biz').length, 0);
});

test('D10: status lines, written by the skills and the Studio, never typed: the latest four, a step not written twice, kept in the file', () => {
  const s = client();
  assert.ok(store.addStatus(s, 'life.fna', 'Requested', '20/11/2026', 'asked of Discovery', 'skill'));
  assert.ok(!store.addStatus(s, 'life.fna', 'Requested', '20/11/2026', 'asked of Discovery', 'skill'), 'the same step on the same date once');
  ['Received', 'Presented', 'Agreed', 'Signed'].forEach((st, i) => store.addStatus(s, 'life.fna', st, (21 + i) + '/11/2026', '', 'studio'));
  assert.deepStrictEqual(store.statusLines(s, 'life.fna').map(e => e.step), ['Received', 'Presented', 'Agreed', 'Signed']);
  const back = store.fromJSON(store.toJSON(s));
  assert.strictEqual(back.status['life.fna'].length, 5);
  assert.deepStrictEqual(Object.keys(store.cleanStatus({ 'bad key': [{ step: 'x' }], 'area.med': [{ step: 'Referred' }] })), ['area.med']);
});

test('F / Q4: an older file\'s meetings become meeting notes; Date completed = the first meeting; the action points stay with the latest meeting', () => {
  const s = client();
  s.l.meetings = [{ d: { date: '14/11/2026', type: 'Teams Meeting', who: '', covered: 'Client info' }, st: 'confirmed' }, { d: { date: '28/11/2026', type: 'Teams Meeting', who: '', covered: 'Priorities' }, st: 'confirmed' }];
  s.f.pa_actions = { v: '1. Paperwork\n- Send the LOA', st: 'confirmed' };
  const note = store.mtgFromOld(s, {});
  assert.deepStrictEqual(s.l.mtg.map(r => r.d.date), ['14/11/2026', '28/11/2026']);
  assert.strictEqual(s.l.mtg[1].d.pa, '1. Paperwork\n- Send the LOA'); assert.strictEqual(s.l.mtg[0].d.pa, '');
  assert.strictEqual(fv(s, 'date'), '14/11/2026'); assert.ok(note && /First meeting/.test(note.what));
  assert.deepStrictEqual(store.stamps(s).map(r => r.d.date), ['28/11/2026', '14/11/2026'], 'B2: the stamps, newest on top');
  assert.strictEqual(store.mtgFromOld(s, { l: { mtg: [] } }), null, 'a 6.8 file is never moved again');
});

test('B3: the follow-up line clears when that meeting\'s notes arrive; a passed date with no notes gives one amber line', () => {
  const s = client();
  store.setField(s, 'next_appt', '05/01/2027'); store.setField(s, 'next_time', '10:00'); store.setField(s, 'fu_meet', 'Teams Meeting');
  assert.strictEqual(store.followUpLate(s, { y: 2027, m: 1, d: 4 }), '');
  assert.strictEqual(store.followUpLate(s, { y: 2027, m: 1, d: 6 }), 'No notes yet for the 05/01 meeting');
  assert.ok(!store.followUpDone(s));
  s.l.mtg.push({ d: { date: '05/01/2027', gist: 'Follow-up held' }, st: 'confirmed' });
  assert.ok(store.followUpDone(s));
  assert.strictEqual(fv(s, 'next_appt'), ''); assert.strictEqual(fv(s, 'fu_meet'), '');
  const t = client(); store.setField(t, 'date', '10/01/2020'); store.setField(t, 'next_appt', '01/02/2020');
  const w = validate.check(store.ctxFor(t)).filter(x => x.id === 'next_appt');
  assert.deepStrictEqual(w.map(x => x.msg), ['No notes yet for the 01/02 meeting']);
});

test('the quote cards reach the action points: Policy / CP number, What to change, every extra card its own quote', () => {
  const s = client(); store.setField(s, 'pr_life', schema.PRIORITY); store.setField(s, 'pr_biz', schema.PRIORITY);
  store.addCard(s, 'fna', { ins: 'Discovery', pol: '7001234' });
  store.addCard(s, 'chg', { ins: schema.BR_FRACT, what: 'Severe illness: add R 400 000' });
  const q = actions.facts(s).quotes;
  const fna = q.find(x => x.quote === 'FNA quote'), chg = q.find(x => x.quote === 'Benefit change quote');
  assert.strictEqual(fna.policy, '7001234'); assert.strictEqual(chg.what_to_change, 'Severe illness: add R 400 000');
});

test('G: voice reaches the new boxes; a reason said beside Not a priority fills the Reason; nothing goes into the off-screen lists or a card\'s own number', () => {
  ['fu_meet', 'pr_life_why', 'pr_inv_why', 'fna_pol', 'bf_chg_what', 'chg_what', 'km_qkind', 'km_ins', 'cl_ins', 'raq.purpose', 'raq.aci', 'invq.aciv'].forEach(id => assert.ok(idx.byId[id], id));
  ['raq.rid', 'invq.rid', 'redq.rid', 'bfred.rid'].forEach(id => assert.ok(!idx.byId[id], id));
  assert.ok(!idx.lists.bfchg && !idx.lists.chgq && !idx.lists.rq && !idx.lists.mtg);
  const g = (field, text) => V.guardLine([{ do: 'fill', field, value: schema.NOT_PRIORITY }], { text, value: () => '', notPriority: schema.NOT_PRIORITY }).map(a => a.field + '=' + a.value);
  assert.deepStrictEqual(g('pr_inv', 'Investments are not a priority, the client cannot afford it right now.'), ['pr_inv=Not a priority', 'pr_inv_why=Can\u2019t afford']);
  assert.deepStrictEqual(g('pr_will', 'The will is not a priority, she already has one at the bank.'), ['pr_will=Not a priority', 'pr_will_why=Already in place']);
  assert.deepStrictEqual(g('pr_ra', 'The RA is not a priority.'), ['pr_ra=Not a priority'], 'no reason said: nothing guessed');
  assert.strictEqual(V.matchQuestion('the follow up meeting will be a teams meeting', idx, { cur: 'mtginfo' }).id, 'fu_meet');
  assert.strictEqual(V.matchQuestion('what is your keyman kind of quote', idx, { cur: 'prio' }).id, 'km_qkind');
});

test('H: the PDF mirrors the new screens (Meeting info, the Reason, the cards, the status lines, Meeting notes)', () => {
  const s = client();
  store.setField(s, 'next_appt', '05/01/2027'); store.setField(s, 'fu_meet', 'Telephonic Meeting');
  store.setField(s, 'pr_life', schema.PRIORITY); store.setField(s, 'pr_inv', schema.NOT_PRIORITY); store.setField(s, 'pr_inv_why', 'Not interested');
  const c = store.addCard(s, 'fna', { ins: 'Discovery', pol: '7001234' });
  store.addStatus(s, c.d.key, 'Requested', '20/11/2026', 'asked of Discovery', 'skill');
  s.l.mtg.push({ d: { date: '02/12/2026', gist: 'First meeting', pa: '1. Paperwork\n- Send the LOA' }, st: 'confirmed' });
  const t = pdfText(s);
  ['MEETING INFO', 'Follow-up meeting', 'Telephonic Meeting', 'Not interested', 'Quotes to ask for', '7001234', 'From the meeting notes', 'Requested 20/11/2026', 'CLIENT HISTORY NOTES', 'MEETING NOTES', 'Action points for Sitamah']
    .forEach(x => assert.ok(t.toLowerCase().includes(x.toLowerCase()), x));
});
