/* Studio 3.10.50, a FREEZE FIX (WR Skills Fixes 1, Paul's yes 15/12 20:02): (1) Fact Find personal risk rows are linked to their cards by policy number before position; (2) a note naming another policy never makes a row
   business; (3) Save never appends a 'From Overview' sentence already in the notes. Invented client, insurer and numbers only. Each test fails on 3.10.49. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js'));
const OV = { schema, calc, store, docs };
const LV = require('./fixtures/lena-voss.js');
const clone = o => JSON.parse(JSON.stringify(o));
const BR = () => clone(LV.FF.l.risk[0]);          // the fixture's own BrightRock row stays first (the fixture reads its schedule onto the first card)
const INS = 'Northwind Life';
const NOS = ['70000001', '70000002', '70000003', '70000004'], PREM = [410, 520, 630, 740];
const studioRow = (i) => ({ d: { prov: INS, spend: 'R ' + PREM[i] + '.00', broker: 'Another broker', notes: 'From Overview 10/12: policy number ' + NOS[i] + '; product Life Plan.' }, st: 'verify' });
const bare = (p) => ({ d: { prov: INS, spend: 'R ' + p + '.00', broker: 'Another broker', notes: '' } });
const schedule = (i, key) => ({ id: 'sch-' + NOS[i], ffKey: key, insurer: INS, product: 'Life Plan', policyNo: NOS[i], premium: PREM[i], benefits: {}, lines: [store.newLine('life', { label: 'Life cover', life: { lump: 1000000 + i } })],
  st: 'verify', by: 'page', removed: false, src: { kind: 'schedule', file: 'NW Life PS - ' + NOS[i] + '.pdf' } });
const ours = (s) => s.blocks.policies.items.filter(i => !i.removed && /northwind/i.test(i.insurer));
const total = (s) => ours(s).reduce((a, i) => a + (calc.isNum(i.premium) ? i.premium : 0), 0);

/* The client before the clean-up: five numberless Fact Find rows of one insurer, then the four rows the Studio's Save added, each with its policy number; the four schedules sit on the Studio's rows */
function before() {
  const ff = clone(LV.FF); ff.l.risk = [BR(), bare(100), bare(200), bare(300), bare(400), bare(500)].concat([0, 1, 2, 3].map(studioRow));
  const s = LV.build(OV, ff), items = s.blocks.policies.items;
  [0, 1, 2, 3].forEach(i => { const k = 'risk:' + calc.norm(INS) + ':' + (6 + i); const at = items.findIndex(x => x.ffKey === k); items.splice(at, 1); items.push(schedule(i, k)); });
  return { s, ff };
}
/* Paul cleans the Fact Find: three numberless rows removed, one merged (the number written into a numberless row, the Studio's row of that number removed) */
function after(ff) {
  const f = clone(ff); const merged = bare(410); merged.d.notes = 'Life plan, policy no 70000001 (merged).';
  f.l.risk = [f.l.risk[0], f.l.risk[1], merged].concat([1, 2, 3].map(studioRow));
  return f;
}

test('3.10.50 (1): after 3 numberless rows removed and 1 merged, a Load puts every schedule on the row of its own number, no empty card is left beside them, the totals are unchanged', () => {
  const { s, ff } = before();
  assert.equal(ours(s).length, 9, 'before: 5 rows waiting + 4 schedules');
  const t0 = PREM.reduce((a, b) => a + b, 0);
  const f2 = after(ff);
  assert.deepEqual(f2.l.risk.slice(1).map(r => r.d.spend), ['R 100.00', 'R 410.00', 'R 520.00', 'R 630.00', 'R 740.00']);
  store.fillFromFactFind(s, JSON.stringify(f2), 'Fact Find (Audio to Text) - 15.12.26 - (Lena Voss).json');
  calc.linkFfRows(s); store.dedupeQuotes(s);
  const cards = ours(s), rows = s.factFind.facts.risk.filter(r => /northwind/i.test(r.prov));
  assert.equal(rows.length, 5);
  NOS.forEach((no, i) => {
    const it = cards.filter(x => x.policyNo === no)[0], r = rows.filter(x => x.ffKey === it.ffKey)[0];
    assert.ok(r, no + ' is on a Fact Find row: ' + it.ffKey);
    assert.ok(r.notes.indexOf(no) >= 0, no + ' is on the row naming it, not on ' + JSON.stringify(r));
    assert.ok(!it.notInFF, no + ' is not "Not in the Fact Find"');
  });
  const empty = cards.filter(x => !x.policyNo);
  assert.equal(empty.length, 1, 'one card left waiting (the numberless R 100.00 row): ' + JSON.stringify(cards.map(x => [x.policyNo, x.ffKey, x.premium])));
  assert.equal(empty[0].premium, 100, 'it never took another policy\'s premium');
  rows.forEach(r => assert.equal(cards.filter(x => x.ffKey === r.ffKey).length, 1, 'one card per row: ' + r.ffKey));
  assert.equal(total(s) - 100, t0, 'the four policies\' premiums are counted once each');
  assert.ok((s.guardFix || []).some(x => x.kind === 'ffrelink'), 'one Checks line for the empty card removed');
});

test('3.10.50 (1): a saved file with stale links (its Fact Find already cleaned) is repaired on opening: the empty card on another policy\'s row is removed, with one Checks line, never two cards for one row', () => {
  const { s, ff } = before();
  const f2 = after(ff);
  /* the facts are the cleaned Fact Find's, the cards still on the old places (a file saved by 3.10.49 after the Load) */
  s.factFind.facts = store.factsFrom(f2);
  const back = store.fromJSON(store.toJSON(s));
  const cards = ours(back), rows = back.factFind.facts.risk.filter(r => /northwind/i.test(r.prov));
  rows.forEach(r => assert.ok(cards.filter(x => x.ffKey === r.ffKey).length <= 1, 'never two cards on ' + r.ffKey));
  NOS.forEach(no => { const it = cards.filter(x => x.policyNo === no)[0]; const r = rows.filter(x => x.ffKey === it.ffKey)[0]; assert.ok(r && r.notes.indexOf(no) >= 0, no + ' on its own row: ' + it.ffKey); });
  assert.equal(cards.filter(x => !x.policyNo).length, 1, JSON.stringify(cards.map(x => [x.policyNo, x.ffKey])));
  const lines = (back.guardFix || []).filter(x => x.kind === 'ffrelink');
  assert.ok(lines.length >= 1 && /empty card/i.test(lines[0].text), JSON.stringify(lines));
  const again = store.fromJSON(store.toJSON(back));
  assert.deepEqual(ours(again).map(x => [x.policyNo, x.ffKey]), cards.map(x => [x.policyNo, x.ffKey]), 'stable when opened again');
});

test('3.10.50 (1): a row naming a number joins only the policy of that number; numberless rows are still matched by order as before', () => {
  assert.equal(calc.ffRowNo({ notes: 'From Overview 10/12: policy number 0070 000 001; product Life Plan.' }), '70000001');
  assert.equal(calc.ffRowNo({ notes: 'Policy no: 70000002' }), '70000002');
  assert.equal(calc.ffRowNo({ notes: 'policy number 70000001; policy number 70000002' }), '', 'two different numbers: none');
  assert.equal(calc.ffRowNo({ notes: 'life cover R 1 500 000.00' }), '');
  const ff = clone(LV.FF); ff.l.risk = [BR(), bare(100), bare(200)];
  const s = LV.build(OV, ff), items = s.blocks.policies.items;
  [0, 1].forEach(i => { const x = schedule(i, null); delete x.ffKey; x.notInFF = true; x.premium = [100, 200][i]; items.push(x); });
  calc.linkFfRows(s);
  assert.equal(ours(s).length, 2, 'numberless rows joined by premium as in 3.10.32');
});

test('3.10.50 (2): a personal income protection row whose note lists the keyman policy\'s number stays personal; the keyman policy itself is business', () => {
  const ff = clone(LV.FF);
  ff.l.risk = [BR(), { d: { prov: INS, spend: 'R 610.00', broker: 'Another broker', notes: 'Income protector. Keyman 70000009 is paid by the company. From Overview 10/12: policy number 70000005; product Income Protector.' } }];
  const s = LV.build(OV, ff), items = s.blocks.policies.items;
  const ip = items.filter(x => /northwind/i.test(x.insurer))[0];
  Object.assign(ip, { policyNo: '70000005', product: 'Income Protector', premium: 610, st: 'verify', src: { kind: 'schedule', file: 'NW Life PS - 70000005.pdf' }, lines: [store.newLine('ip', { label: 'Income protection', ip: { monthly: 25000 } })] });
  assert.equal(calc.policyUse(s, ip).use, 'personal', JSON.stringify(calc.policyUse(s, ip)));
  assert.equal(calc.isBusiness(s, ip), false);
  const km = schedule(0, null); Object.assign(km, { policyNo: '70000009', product: 'Keyman Life Cover', notInFF: true }); delete km.ffKey; items.push(km);
  assert.equal(calc.policyUse(s, km).use, 'business');
  /* a business word with no other number in the note still counts */
  const ff2 = clone(LV.FF); ff2.l.risk = [BR(), { d: { prov: INS, spend: 'R 610.00', broker: 'Another broker', notes: 'Keyman cover for the company.' } }];
  const s2 = LV.build(OV, ff2), it2 = s2.blocks.policies.items.filter(x => /northwind/i.test(x.insurer))[0];
  assert.equal(calc.policyUse(s2, it2).use, 'business');
});

test('3.10.50 (3): Save never appends a "From Overview" sentence already in the notes, also when the notes start with other words on the same line; saving twice leaves one copy', () => {
  const ff = clone(LV.FF);
  const s = LV.build(OV, ff), pol = s.blocks.policies.items[0];
  const r1 = store.ffWriteBack(s, JSON.stringify(ff), '15/12/2026'), j1 = JSON.parse(r1.text || JSON.stringify(ff));
  const n1 = j1.l.risk[0].d.notes, body = n1.replace(/^.*From Overview 15\/12: /s, '');
  assert.match(n1, /From Overview 15\/12: policy number /);
  /* Paul types words in front of the note on the same line */
  j1.l.risk[0].d.notes = 'Checked with the client. ' + n1;
  const r2 = store.ffWriteBack(s, JSON.stringify(j1), '16/12/2026'), j2 = JSON.parse(r2.text || JSON.stringify(j1));
  const n2 = j2.l.risk[0].d.notes;
  assert.equal(n2.split(body).length - 1, 1, 'one copy of the sentence: ' + n2);
  assert.ok(/^Checked with the client\. /.test(n2), 'Paul\'s words kept');
  const r3 = store.ffWriteBack(s, JSON.stringify(j2), '17/12/2026'), j3 = JSON.parse(r3.text || JSON.stringify(j2));
  assert.equal(j3.l.risk[0].d.notes.split(body).length - 1, 1, 'still one copy after a third save');
  assert.ok(pol);
});

/* ---------- items 4-6 (added 15/12, Paul's yes 21:59, his choice A): the meeting's Fact Find, five numberless rows of one insurer with only words, against that insurer's four schedules and another insurer's one ---------- */
const check = require(path.join(APP, 'js/ov-check.js'));
const wordsRow = n => ({ d: { prov: INS, spend: '', broker: 'Another broker', notes: n } });
function meeting() {
  const ff = clone(LV.FF);
  ff.l.risk = [BR()].concat(['Income protection / disability cover', 'Business life plan', 'Classic life plan', 'Endowment', 'Retirement optimizer'].map(wordsRow));
  const s = LV.build(OV, ff), items = s.blocks.policies.items;
  const sch = (no, product, doc, premium, ins, owner) => ({ id: 'sch-' + no, insurer: ins || INS, product, policyNo: no, doc, premium, owner, benefits: {}, lines: [store.newLine('life', { label: 'Life cover', life: { lump: 1000000 } })],
    st: 'verify', by: 'page', removed: false, notInFF: true, src: { kind: 'schedule', file: 'NW PS - ' + no + '.pdf' } });
  items.push(sch('81000003', 'Classic Life Plan', '01/03/2019', 530), sch('81000001', 'Classic Life Plan', '01/03/2012', 510), sch('81000002', 'Classic Life Plan', '01/03/2015', 520),
    sch('81000004', 'Business Life Plan', '01/03/2016', 900, null, 'Example Trading (Pty) Ltd'), sch('92000001', 'Life Cover', '01/06/2020', 300, 'Southfield Assurance'));
  check.settleAll(s); store.dedupeQuotes(s);
  return { s, ff };
}
const problems = s => { const r = check.run(s); return [].concat(r.problems || [], r.notes || []); };

test('3.10.50 (4): the "Classic life plan" row is taken by the OLDEST Classic Life Plan schedule, the "Business life plan" row by the business schedule; the other two Classic Life Plans stay "Not in the Fact Find"', () => {
  const { s } = meeting(), items = s.blocks.policies.items.filter(i => !i.removed), row = w => s.factFind.facts.risk.filter(r => r.notes === w)[0].ffKey;
  assert.equal(items.filter(i => i.policyNo === '81000001')[0].ffKey, row('Classic life plan'), 'the oldest start date (2012) takes the row');
  assert.equal(items.filter(i => i.policyNo === '81000004')[0].ffKey, row('Business life plan'));
  ['81000002', '81000003', '92000001'].forEach(no => assert.ok(items.filter(i => i.policyNo === no)[0].notInFF, no));
});

test('3.10.50 (4-6): Load + Save: the Fact Find has 8 rows (5 meeting rows kept, 3 new for the schedules no row describes), no meeting row repeated; the Overview shows the 3 personal + the business policy + the other insurer, no empty card', () => {
  const { s, ff } = meeting();
  const cards = calc.riskItems(s);
  assert.deepEqual(cards.filter(i => i.insurer !== 'BrightRock').map(i => i.policyNo).sort(), ['81000001', '81000002', '81000003', '81000004', '92000001']);
  assert.equal(cards.filter(i => !String(i.policyNo || '').trim()).length, 0, 'no empty "policy number not on file" card');
  assert.equal(calc.businessPolicies(s).length, 1);
  const r = store.ffWriteBack(s, JSON.stringify(ff), '15/12/2026'), j = JSON.parse(r.text || JSON.stringify(ff));
  const rows = j.l.risk.filter(x => x.d.prov !== 'BrightRock');
  assert.equal(rows.length, 8, JSON.stringify(rows.map(x => x.d.notes)));
  ['Income protection / disability cover', 'Business life plan', 'Endowment', 'Retirement optimizer'].forEach(w => assert.equal(rows.filter(x => x.d.notes === w).length, 1, w + ' kept as typed'));
  assert.equal(rows.filter(x => /^Classic life plan/.test(x.d.notes)).length, 1, 'the classic row kept, filled by its schedule');
  ['81000002', '81000003', '92000001'].forEach(no => assert.equal(rows.filter(x => (x.d.notes || '').indexOf('policy number ' + no) >= 0).length, 1, 'one new row for ' + no));
  assert.equal(rows.filter(x => (x.d.notes || '').indexOf('policy number 81000001') >= 0).length, 1, '81000001 is written into the classic row, never a new row');
  const j2 = JSON.parse(store.ffWriteBack(s, JSON.stringify(j), '16/12/2026').text || JSON.stringify(j));
  assert.equal(j2.l.risk.length, j.l.risk.length, 'a second Save adds no row');
});

test('3.10.50 (5): rows whose own words say Endowment or Retirement optimizer are never a risk card nor counted: two Studio-only Checks lines; RA, investment, savings plan, unit trust and tax free too', () => {
  const { s } = meeting();
  const inv = problems(s).filter(p => p.id === 'risk.invest');
  assert.equal(inv.length, 2, JSON.stringify(inv.map(p => p.message)));
  inv.forEach(p => assert.match(p.message, /listed in the Fact Find under risk; it is an investment \/ retirement product - move it in the Fact Find/));
  assert.ok(inv.some(p => /Endowment/.test(p.message)) && inv.some(p => /Retirement optimizer/.test(p.message)));
  ['Retirement annuity', 'RA with them', 'Investment plan', 'Savings plan', 'Unit trust', 'Tax free savings'].forEach(w => assert.equal(calc.isInvestItem({ insurer: INS, product: w, lines: [] }, s), true, w));
  ['Classic life plan', 'Life cover', 'Ramp up'].forEach(w => assert.equal(calc.isInvestItem({ insurer: INS, product: w, lines: [] }, s), false, w));
});

test('3.10.50 (6): "Income protection / disability cover" with no schedule of that insurer holding it: no card, nothing counted, one amber "mentioned" Checks line; an insurer with no schedule on file keeps its waiting card', () => {
  const { s } = meeting();
  const m = problems(s).filter(p => p.id === 'ff.notheld');
  assert.equal(m.length, 1);
  assert.equal(m[0].message, 'The client mentioned Income protection / disability cover with Northwind Life; none of the 4 Northwind Life schedules on file holds it.');
  assert.equal(m[0].severity, 'amber');
  assert.ok(!JSON.parse(store.toJSON(s)).blocks.policies.items.some(i => 'ffNotHeld' in i), 'worked out, never saved');
  /* one schedule that holds an income protector: the row joins it, no line */
  const { s: s2 } = meeting(); const it = s2.blocks.policies.items.filter(i => i.policyNo === '81000003')[0];
  it.lines.push(store.newLine('ip', { label: 'Income protector', ip: { monthly: 20000 } })); check.settleAll(s2);
  assert.equal(problems(s2).filter(p => p.id === 'ff.notheld').length, 0);
  /* an insurer with no schedule on file: the row's waiting card as before */
  const ff3 = clone(LV.FF); ff3.l.risk = [BR(), wordsRow('Income protection / disability cover')];
  const s3 = LV.build(OV, ff3); check.settleAll(s3);
  assert.equal(calc.riskItems(s3).filter(i => i.insurer === INS).length, 1);
});
