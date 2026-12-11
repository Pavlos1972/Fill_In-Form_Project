'use strict';
/* Client Overview Studio 3.10.13 (Paul's GO 10/12, scope relayed by the Fix Skills chat at 15:21). INVENTED clients only: Lena Voss (the fixture), "Insurer X", invented
   policy numbers (9000000xx) and file names. Each test fails on 3.10.12 (OV_APP=<a copy of 5c3e9f1> npm test proves it). The screen, the PDF and the Presentation are
   proved in the browser: tests/browser/t-overview-studio31013.js.
   (0) five numberless Fact Find rows of one insurer never block the Load: each schedule is added by its own number, the rows are joined by product words, a business
       schedule never joins a personal row, leftovers are ONE amber note per insurer;
   (1) Paul's rule: the Premium structure holds BOTH the ACI (the premium pattern) and the ABI (the cover increase), in the Astute report, the classic overview and the schedule;
   (2) BrightRock has no separate Retrenchment protector: no column on an all-BrightRock table, N/A on a BrightRock row of a mixed table;
   (3) the Personal or business question: the document's label first; when it must ask, the number, else the Fact Find row's product and cover; a Cancel button. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
function base(ff) { const s = LV.build(OV, ff || clone(LV.FF)); check.settleAll(s); return s; }
const X = 'Insurer X';
/* the Fact Find: Lena's BrightRock row and FIVE numberless, premiumless Insurer X rows; their notes name the product (the Fact Find's risk rows have no product box) */
function ffFive(notes) {
  const ff = clone(LV.FF);
  ff.l.risk = ff.l.risk.concat((notes || ['Keyman Cover', 'Life Plan Alpha', 'Life Plan Beta', 'Life Plan Gamma', 'Income Cover Delta 15000 pm']).map(n => ({ d: { prov: X, spend: '', broker: 'Other broker', notes: n } })));
  return ff;
}
const SCHED = {
  '900000001': { file: 'X Business Keyman Life PS - 900000001 - 02.03.26.pdf', product: 'Keyman Cover' },
  '900000002': { file: 'X Personal Life PS - 900000002 - 02.03.26.pdf', product: 'Life Plan Alpha' },
  '900000003': { file: 'X Personal Life PS - 900000003 - 02.03.26.pdf', product: 'Life Plan Beta' },
  '900000004': { file: 'X Personal Life PS - 900000004 - 02.03.26.pdf', product: 'Life Plan Gamma' }
};
const schedData = (no, product) => ({ insurer: X, product: product, policyNo: no, doc: '01/03/2020', premium: 400 + Number(no.slice(-1)), lines: [{ type: 'other', label: product, life: { lump: 1000000 + Number(no.slice(-1)) } }] });
/* what the Load does with one schedule (ov-ui.js intakeOne): the match, else the schedule is added by its own number */
function load(s, no, product, file) {
  const data = schedData(no, product || SCHED[no].product), hit = docs.matchItem(s.blocks.policies.items, data, x => x.insurer, 'policies');
  if (hit && hit.ambiguous) return 'ambiguous';
  const it = hit || store.addItem(s, 'policies', { id: 'sch-' + no, ffKey: null, notInFF: true, wr: null, insurer: '', product: '', policyNo: '', lines: [], st: 'empty', src: null, by: 'page', removed: false });
  docs.applyPolicy(s, it, data, file || SCHED[no].file); return it;
}
const xItems = s => calc.active(s.blocks.policies.items).filter(i => /insurer\s*x/i.test(String(i.insurer || '')));

test('(0a) matchItem: a schedule whose insurer has only numberless Fact Find rows is ADDED by its own number, never "ambiguous"; two real policies of one insurer still are', () => {
  const s = base(ffFive());
  assert.strictEqual(xItems(s).length, 5, 'the set-up: five numberless Insurer X rows');
  const r = docs.matchItem(s.blocks.policies.items, schedData('900000002', 'Life Plan Alpha'), x => x.insurer, 'policies');
  assert.ok(!(r && r.ambiguous), 'not ambiguous: ' + JSON.stringify(r && r.ambiguous && r.ambiguous.length));
  assert.strictEqual(r, null, 'none: the schedule is added by its own number');
  /* two schedule-read policies of one insurer and a third schedule with another number: still asked (the rule is only for numberless skeletons) */
  const t = base(); ['900000071', '900000072'].forEach(no => { const it = store.addItem(t, 'policies', { id: 'r' + no, ffKey: null, notInFF: true, lines: [] }); docs.applyPolicy(t, it, schedData(no, 'Life Plan'), 'X PS - ' + no + '.pdf'); });
  const t2 = docs.matchItem(t.blocks.policies.items, Object.assign(schedData('900000073', 'Life Plan'), { premium: null }), x => x.insurer, 'policies');
  assert.ok(t2 && t2.ambiguous && t2.ambiguous.length === 2, 'two real Insurer X policies: still "more than one could be it"');
});

test('(0b) the Load fills all four schedules by number; the rows are joined by product words; the business schedule joins only the Keyman row; the leftover row is asked about', () => {
  const s = base(ffFive());
  const got = Object.keys(SCHED).map(no => load(s, no));
  assert.ok(got.every(x => x && x !== 'ambiguous'), 'every schedule placed: ' + got.map(x => typeof x === 'string' ? x : x.policyNo).join(', '));
  check.settleAll(s);
  const pols = xItems(s).filter(i => i.policyNo);
  assert.deepStrictEqual(pols.map(i => i.policyNo).sort(), Object.keys(SCHED), 'four policies, each under its own number');
  assert.ok(pols.every(i => i.ffKey && !i.notInFF), 'each schedule took a Fact Find row (never "Not in the Fact Find"): ' + JSON.stringify(pols.map(i => [i.policyNo, i.ffKey, !!i.notInFF])));
  const k = pols.filter(i => i.policyNo === '900000001')[0];
  assert.strictEqual(calc.policyTypeOf(s, k), 'keyman', 'the Business Keyman file is a keyman policy');
  const ffRisk = s.factFind.facts.risk, noteOf = it => (ffRisk.filter(r => r.ffKey === it.ffKey)[0] || {}).notes;
  assert.strictEqual(noteOf(k), 'Keyman Cover', 'the business schedule joined the Keyman row only');
  assert.deepStrictEqual(['900000002', '900000003', '900000004'].map(no => noteOf(pols.filter(i => i.policyNo === no)[0])), ['Life Plan Alpha', 'Life Plan Beta', 'Life Plan Gamma'], 'each personal schedule joined the row its product names');
  ['900000002', '900000003', '900000004'].forEach(no => assert.strictEqual(calc.policyUse(s, pols.filter(i => i.policyNo === no)[0]).use, 'personal', no + ' is personal (its file name says Personal)'));
  const left = xItems(s).filter(i => !i.policyNo);
  assert.strictEqual(left.length, 1, 'one row left over'); assert.ok(!left[0].ffAmbig, 'no schedule is left for it: not an "ambiguous" note');
  assert.deepStrictEqual(calc.useAsks(s).filter(i => /insurer\s*x/i.test(i.insurer)).map(i => i.policyNo || 'row'), ['row'], 'only the leftover row is asked about (the four schedules settle themselves)');
});

test('(0c) leftovers that cannot be told apart are ONE amber note per insurer, never a question, and the schedules are never "Not in the Fact Find"', () => {
  const s = base(ffFive(['', '', '']));
  ['900000002', '900000003'].forEach(no => load(s, no));
  check.settleAll(s);
  const rows = xItems(s).filter(i => !i.policyNo);
  assert.strictEqual(rows.length, 3, 'three numberless rows, two schedules with the same product: none can be told');
  assert.ok(rows.every(r => r.ffAmbig), 'each is held back from the tables');
  const notes = calc.ffAmbigNotes(s);
  assert.strictEqual(notes.length, 1, 'ONE amber note for Insurer X: ' + JSON.stringify(notes));
  assert.ok(/3 Insurer X policies with no policy number/.test(notes[0].text) && /2 Insurer X schedules are on file/.test(notes[0].text), notes[0].text);
  assert.ok(!calc.useAsks(s).some(i => !i.policyNo && /insurer\s*x/i.test(i.insurer)), 'never a question');
  assert.ok(xItems(s).filter(i => i.policyNo).every(i => !calc.notInFF(s, i)), 'the schedules are not marked "Not in the Fact Find": the Fact Find lists Insurer X');
  assert.ok(/calc\.ffAmbigNotes\(state\)/.test(app('js/ov-ui.js')) && /calc\.notInFF\(state, it\)/.test(app('js/ov-ui.js')), 'the screen draws the one note and asks calc for the chip');
});

/* ---------- (1) the Premium structure holds the ACI and the ABI ---------- */
test('(1a) readPremStructure: the premium pattern is the ACI, the cover or benefit increase the ABI, under slight changes of wording and a pattern split over two lines', () => {
  const R = t => { const r = calc.readPremStructure(t); return [r.aciText, r.abi]; };
  assert.deepStrictEqual(R('Premium Structure: AGE RATED\nCover Increase 5 %'), ['Age rated', 5]);
  assert.deepStrictEqual(R('Premium Structure: AGE\nLIFE COVER RATED\nCover Increase 5 %'), ['Age rated', 5], 'AGE / LIFE COVER RATED over two lines');
  assert.deepStrictEqual(R('Premium Structure: AGE RATED, Cover Increase 7 %'), ['Age rated', 7], 'on one line');
  assert.deepStrictEqual(R('Premium pattern | 10% fixed'), ['10% fixed', null]);
  assert.deepStrictEqual(R('Premium escalation: 7.5% + age rated'), ['7.5% + age rated', null]);
  assert.deepStrictEqual(R('Premium increase: Age rated\nBenefit increase: 6%'), ['Age rated', 6]);
  assert.deepStrictEqual(R('Cover escalation 4 %'), [null, 4], 'a cover increase alone is the ABI, never the ACI');
});

function oneRow() { const ff = clone(LV.FF); ff.l.risk = ff.l.risk.concat([{ d: { prov: 'Momentum', spend: '', broker: 'Other broker', notes: '' } }]); return ff; }
const mom = s => calc.active(s.blocks.policies.items).filter(i => /momentum/i.test(String(i.insurer || '')))[0];
const ASTUTE = (r) => ({ reportDate: '26/11/2026', investments: [], group: [], policies: [Object.assign({ insurer: 'Momentum', product: 'Myriad', policyNo: '900000011', doc: '01/03/2019', premium: 650, life: 1500000, page: 3 }, r)] });

test('(1b) the Astute report: "Premium Structure: AGE RATED" with "Cover Increase 5 %" gives ACI Age rated and ABI 5%, however the reading words it', () => {
  [{ aciText: 'Premium Structure: AGE RATED, Cover Increase 5 %' }, { premiumStructure: 'AGE RATED', aciText: 'Cover Increase 5 %' }, { premiumStructure: 'AGE\nLIFE COVER RATED', aciText: null, abi: 5 }, { aciText: 'Cover Increase 5 %', premiumStructure: 'Age rated' }].forEach((r, k) => {
    const s = base(oneRow()); docs.applyAstute(s, ASTUTE(r), 'Astute CCP Report - 26.11.26 - (L Voss).pdf'); check.settleAll(s);
    const it = mom(s), T = calc.stdTable(it, s);
    assert.strictEqual(it.aciText, 'Age rated', 'variant ' + k + ': the ACI box: ' + it.aciText);
    assert.strictEqual(it.abi, 5, 'variant ' + k + ': the ABI box: ' + it.abi);
    assert.strictEqual(T.aci, 'Age rated', 'variant ' + k + ': the Studio ACI'); assert.strictEqual(calc.abiList(it), '5%', 'variant ' + k + ': the Studio ABI');
  });
  assert.ok(/premiumStructure/.test(docs.promptFor('astute')) && /PREMIUM STRUCTURE/.test(docs.promptFor('astute')), 'the Astute reading asks for the Premium structure line');
});

test('(1c) the schedule and the classic overview: the same rule', () => {
  const s = base(oneRow()), it = mom(s);
  docs.applyPolicy(s, it, { insurer: 'Momentum', product: 'Myriad', policyNo: '900000011', premium: 650, premiumStructure: 'AGE RATED', aciText: 'Cover Increase 5 %', lines: [{ type: 'other', label: 'Myriad', life: { lump: 1500000 } }] }, 'Momentum PS - 900000011 - 02.03.26.pdf');
  check.settleAll(s);
  assert.deepStrictEqual([it.aciText, it.abi], ['Age rated', 5], 'the schedule');
  assert.ok(/PREMIUM STRUCTURE/.test(docs.promptFor('policies')), 'the schedule reading asks for it too');
  /* the classic overview, read on this computer: its policy block prints the Premium structure and the cover increase */
  const t = base(oneRow()), p = mom(t);
  docs.applyPolicy(t, p, { insurer: 'Momentum', product: 'Myriad', policyNo: '900000011', premium: 650, lines: [{ type: 'other', label: 'Myriad', life: { lump: 1500000 } }] }, 'Momentum PS - 900000011 - 02.03.26.pdf');
  p.aciText = null; p.aci = null; p.abi = null;
  const ov = docs.classicBlocks(['CLIENT OVERVIEW 15/11/2025', 'CURRENT PERSONAL COVERS', 'Momentum Myriad 900000011', 'Life cover | R 1 500 000.00', 'Premium Structure: | AGE', 'LIFE COVER RATED', 'Cover Increase | 5 %', 'TOTAL COVERS FOR Mrs L Voss | R 1 500 000.00'].join('\n'));
  assert.ok(ov.blocks.length === 1 && ov.blocks[0].aciText === 'Age rated' && ov.blocks[0].abi === 5, 'the block reads both: ' + JSON.stringify(ov.blocks.map(b => [b.aciText, b.abi])));
  docs.applyOldFigures(t, ov, 'WR Overview - (Voss, Lena) - 15.11.25.pdf', '15/11/2025'); check.settleAll(t);
  assert.deepStrictEqual([p.aciText, p.abi], ['Age rated', 5], 'the classic overview fills the empty boxes');
  assert.ok(/aciText/.test(docs.promptFor('oldfig')) && /PREMIUM STRUCTURE/.test(docs.promptFor('oldfig')), 'an overview read by the model asks for it too');
  /* a typed ACI is never replaced, and an ACI read before keeps its own wording when it names no Premium structure and no cover increase */
  const u = base(oneRow()), q = mom(u);
  docs.applyPolicy(u, q, { insurer: 'Momentum', product: 'Myriad', policyNo: '900000011', premium: 650, aciText: 'Each year with age and benefit increases on policy', lines: [{ type: 'other', label: 'Myriad', life: { lump: 1500000 } }] }, 'Momentum PS - 900000011 - 02.03.26.pdf');
  check.settleAll(u); assert.strictEqual(q.aciText, 'Each year with age and benefit increases on policy', 'its own wording kept (it names no Premium structure and no cover increase)');
  q.aciText = 'Premium Structure: 10% fixed'; q.typed = { aciText: true }; check.settleAll(u); assert.strictEqual(q.aciText, 'Premium Structure: 10% fixed', 'what Paul typed is kept as typed');
});

/* ---------- (2) BrightRock has no separate Retrenchment protector ---------- */
test('(2) one rule in the shared table builder: no Retrenchment column on an all-BrightRock table; N/A on the BrightRock row of a mixed table; Liberty unchanged', () => {
  const s = base(), br = calc.active(s.blocks.policies.items).filter(i => /bright/i.test(i.insurer))[0];
  const T = calc.stdTable(br, s);
  assert.strictEqual(T.retrCol, false, 'an all-BrightRock table has no Retrenchment protector column');
  assert.strictEqual(T.ncol, 10, 'ten columns'); assert.strictEqual(T.pol, true, 'still a policy table (its Policy total row, its premium)');
  assert.strictEqual(calc.sectionRetr(s, false), false, 'the Personal risk policies table and its Total covers: no column');
  /* add a Liberty policy: the table mixes insurers */
  const lib = store.addItem(s, 'policies', { id: 'lib', ffKey: null, notInFF: true, lines: [] });
  docs.applyPolicy(s, lib, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '900000021', premium: 900, extras: [{ name: 'Retrenchment Protector', monthly: 1200 }], lines: [{ type: 'other', label: 'Cover', life: { lump: 800000 }, ip: { monthly: 9000 } }] }, 'Liberty PS - 900000021 - 02.03.26.pdf');
  check.settleAll(s);
  assert.strictEqual(calc.sectionRetr(s, false), true, 'mixed: the column stays');
  const TB = calc.stdTable(br, s), TL = calc.stdTable(lib, s);
  assert.strictEqual(TB.retrCol, true, 'the BrightRock policy in a mixed table keeps the column'); assert.ok(TB.rows.every(r => r.retr === 'N/A'), 'N/A on the BrightRock rows');
  assert.strictEqual(TL.retrCol, true, 'Liberty unchanged'); assert.ok(TL.rows.some(r => r.retr === 1200), 'the Liberty Retrenchment Protector in its column');
  ['js/ov-ui.js', 'js/ov-present.js', 'js/ov-pdf.js'].forEach(f => assert.ok(/calc\.sectionRetr\(/.test(app(f)), f + ' asks the one rule for the summary and Total covers tables'));
});

/* ---------- (3) the Personal or business question ---------- */
test('(3) the question names the policy number, else the Fact Find row\'s product and cover, and has a Cancel button', () => {
  const s = base(ffFive()); Object.keys(SCHED).forEach(no => load(s, no)); check.settleAll(s);
  const left = xItems(s).filter(i => !i.policyNo)[0];
  assert.ok(/Income Cover Delta/.test(calc.askName(s, left)), 'the leftover row: its product and cover from the Fact Find row: ' + calc.askName(s, left));
  const k = xItems(s).filter(i => i.policyNo === '900000002')[0];
  assert.ok(/900000002/.test(calc.askName(s, k)), 'a policy with a number: the number');
  assert.ok(/data-pt="cancel"/.test(app('js/ov-ui.js')) && /calc\.askName\(state, it\)/.test(app('js/ov-ui.js')), 'the pop-up uses it and has Cancel');
});

test('(1, Load) a policy schedule read before 3.10.13 with no ACI and no ABI is read again ONCE for its Premium structure; one with an ACI is not', () => {
  assert.ok(['3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17'].includes(docs.READER), docs.READER); assert.strictEqual(docs.READS.premStructure, '3.10.13');
  const s = base(), F = 'X Personal Life PS - 900000031 - 02.03.26.pdf';
  const it = store.addItem(s, 'policies', { id: 'p31', ffKey: null, notInFF: true, lines: [] }); docs.applyPolicy(s, it, schedData('900000031', 'Life Plan'), F);
  it.aciText = null; it.aci = null; it.abi = null; it.benefits = { life: 'Life Plan' }; it.termsCheck = true; it.rates = 'Standard rates';
  s.documents = [{ id: 'd1', file: F, block: 'policies', how: 'read', at: '2026-12-10T09:00:00.000Z', reader: '3.10.11' }];
  assert.ok(docs.stalePolicy(it, s), 'read by 3.10.11 with no ACI or ABI: read again once');
  it.aciText = 'Age rated'; assert.ok(!docs.stalePolicy(it, s), 'it has an ACI: not read again'); it.aciText = null;
  s.documents.push({ id: 'd2', file: F, block: 'policies', how: 'read', at: '2026-12-10T10:00:00.000Z', reader: '3.10.13' });
  assert.ok(!docs.stalePolicy(it, s), 'read by 3.10.13: never again');
});

/* (4) Paul 10/12 15:27 (his GO 10/12): a small comments box under every section, shown under that section in the PDF and the Presentation; empty shows nothing; saved (contract revision xx) */
test('(4) the comments of every section are saved and read back; an empty one is not saved; the Studio, the PDF and the Presentation draw them', () => {
  assert.deepStrictEqual(schema.SECTIONS.map(x => x.key), ['policies', 'group', 'investments', 'retire', 'other', 'needs', 'servicing', 'newq', 'goals', 'business'], 'every section of the Studio');
  const s = base(); schema.SECTIONS.forEach(x => { s.sectionComments[x.key] = 'Test comment for section ' + x.key + '\nsecond line'; }); s.sectionComments.group = '   ';
  const j = JSON.parse(store.toJSON(s));
  assert.strictEqual(j.sectionComments.policies, 'Test comment for section policies\nsecond line', 'kept as typed, several lines');
  assert.ok(!('group' in j.sectionComments), 'an empty comment is not saved');
  const back = store.fromJSON(JSON.stringify(j));
  assert.deepStrictEqual(back.sectionComments, j.sectionComments, 'read back on Open');
  assert.ok(!back._extra || !('sectionComments' in back._extra), 'a known key, never kept as an unknown one');
  const none = base(); assert.ok(!('sectionComments' in JSON.parse(store.toJSON(none))), 'no comment: the saved file gains no key');
  assert.strictEqual(schema.sectionComment(back, 'group'), '', 'empty shows nothing');
  assert.ok(/function commentHTML\(pid\)/.test(app('js/ov-ui.js')) && /commentHTML\(cur\) \+ pagerHTML\(\)/.test(app('js/ov-ui.js')), 'the Studio: a box at the bottom of every section');
  assert.ok(/function commentPDF\(doc, y, state, id\)/.test(app('js/ov-pdf.js')), 'the PDF: under the section');
  assert.ok(/function commentP\(st\)/.test(app('js/ov-present.js')), 'the Presentation: at the bottom of the tab');
});

/* The Fix Skills chat's retest of 8287caf (item 1 fault; Paul's GO 10/12): a policy whose schedule was read BEFORE 3.10.13 keeps the schedule's old snapshot (aci 5, aciText "Cover Increase 5 %", abi 5);
   a newer Astute report gives "AGE RATED", abi 5. After the Load the ACI must be Age rated and the ABI 5, never Not on document. Fails on 8287caf. */
function oldSchedule() {
  const s = base(), F = 'X Personal Life PS - 900000021 - 19.03.26.pdf';
  const it = store.addItem(s, 'policies', { id: 'p21', ffKey: null, notInFF: true, lines: [] });
  docs.applyPolicy(s, it, Object.assign(schedData('900000021', 'Life Plan'), { date: '19/03/2026' }), F);
  /* what a 3.10.12 reading left behind: the cover increase taken as the ACI, on the policy and in the schedule's snapshot */
  it.aci = 5; it.aciText = 'Cover Increase 5 %'; it.abi = 5;
  (it.figSrc || []).forEach(x => { if (x.kind === 'schedule') Object.assign(x.v, { aci: 5, aciText: 'Cover Increase 5 %', abi: 5 }); });
  s.documents = [{ id: 'd21', file: F, block: 'policies', how: 'read', at: '2026-12-09T09:00:00.000Z', reader: '3.10.11' }];
  return { s, it, F };
}
test('(1, retest of 8287caf) an old schedule snapshot "Cover Increase 5 %" and a newer Astute "AGE RATED": ACI Age rated, ABI 5 after the Load; the snapshots are cleaned; the schedule is read once more only while its ACI is empty', () => {
  const { s, it, F } = oldSchedule();
  assert.ok((it.figSrc || []).some(x => x.kind === 'schedule'), 'the set-up: the schedule snapshot');
  docs.applyAstutePolicies(s, { policies: [{ insurer: X, policyNo: '900000021', premiumStructure: 'AGE RATED', abi: 5, life: 1000001, premium: 401, page: 3 }] }, 'Astute CCP Report - 26.11.26.pdf', '26/11/2026');
  check.settleAll(s);
  assert.strictEqual(it.aciText, 'Age rated', 'ACI Age rated (got ' + JSON.stringify([it.aciText, it.aci]) + ')');
  assert.strictEqual(it.abi, 5, 'ABI 5');
  const sch = it.figSrc.filter(x => x.kind === 'schedule')[0].v;
  assert.ok(!/cover increase/i.test(String(sch.aciText || '')) && sch.aci == null && sch.abi === 5, 'the schedule snapshot is cleaned: the cover increase is the ABI, never the ACI: ' + JSON.stringify({ aci: sch.aci, aciText: sch.aciText, abi: sch.abi }));
  check.settleAll(s); assert.strictEqual(it.aciText, 'Age rated', 'a second pass keeps it');
  /* with no Astute report: the schedule read before 3.10.13 whose ACI is empty after the clean-up is read once more */
  const o = oldSchedule(); check.settleAll(o.s);
  assert.ok(!o.it.aciText && o.it.aci == null && o.it.abi === 5, 'the cover increase is the ABI, the ACI is empty: ' + JSON.stringify([o.it.aciText, o.it.aci, o.it.abi]));
  assert.ok(docs.stalePolicy(o.it, o.s), 'read once more for its Premium structure (ABI 5 does not stop it)');
  o.s.documents.push({ id: 'd22', file: o.F, block: 'policies', how: 'read', at: '2026-12-10T10:00:00.000Z', reader: '3.10.13' });
  assert.ok(!docs.stalePolicy(o.it, o.s), 'read by 3.10.13: never again');
});
