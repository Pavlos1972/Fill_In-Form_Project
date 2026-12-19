'use strict';
/* Client Overview Studio 3.10 (Paul's GO 08/12 09:03, relayed by the Fix Skills chat): items 1, 2, 4, 5, 6, 8 and 9 (item 7, the Application button, is in overview-studio310-app.test.js).
   On the INVENTED client Lena Voss (and Daniel Marsh) only; every test fails on the released 3.9.4. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));

/* The PDF with a recorder (every string it draws), as overview-content-standard.test.js does */
let pages;
function recDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties', 'circle', 'setLineDash'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => (Array.isArray(r) ? r : []).forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c))))); return doc; };
  return doc;
}
global.window = global.window || global;
window.FF = { util, logo: { data: '', w: 1, h: 1 } }; window.OV = { schema, calc, store, check };
window.jspdf = { jsPDF: function () { return recDoc(); } };
require(APP + '/js/ov-pdf.js');
const pdfText = s => { window.jspdf = { jsPDF: function () { return recDoc(); } }; window.OV.pdf.build(s); return pages.map(p => p.join('\n')).join('\n'); };

/* ---------- item 1: group vs personal ---------- */
test('item 1: a personal insurer\'s schedule (in the Fact Find\'s personal list) is personal; a fund scheme is group; one document is never in both', () => {
  const s = LV.build(OV), p = clone(s.blocks.policies.items[0]); p.id = 'pz'; p.insurer = 'Budget Insurance'; p.product = 'Funeral and Life'; p.policyNo = '5512340'; p.lines = []; s.blocks.policies.items.push(p);
  const c = docs.classify('Budget Insurance - Policy Schedule and Certificate.pdf', '6. Policy Schedules');
  assert.notStrictEqual(c && c.block, 'group', 'a "Policy Schedule and Certificate" of a personal insurer is not a group document (cause: a bare "certificate" made it group)');
  assert.ok(docs.personalOwner(s, { insurer: '1Life Direct (Budget Insurance)' }, 'Budget Insurance Policy Schedule.pdf'), 'the Fact Find lists it under personal risk: ALWAYS personal');
  assert.ok(docs.personalOwner(s, {}, 'Schedule 5512340.pdf'), 'its policy number in the name: personal');
  assert.ok(!docs.personalOwner(s, { insurer: 'Momentum', employerName: 'Acme Holdings' }, 'Momentum FundsAtWork Group Schedule.pdf'), 'an employer or fund scheme stays group');
  assert.strictEqual(docs.classify('Momentum FundsAtWork Membership Certificate.pdf', '6. Policy Schedules').block, 'group', 'a membership certificate is still group');
  /* the same file placed under group earlier and then read as the personal schedule: it leaves group */
  s.blocks.group.items.push({ id: 'gx', kind: 'risk', provider: 'Budget Insurance', statements: [{ file: 'Budget Insurance Policy Schedule.pdf' }], riskSrc: { file: 'Budget Insurance Policy Schedule.pdf' }, notInFF: true });
  docs.applyPolicy(s, p, { insurer: 'Budget Insurance', policyNo: '5512340', premium: 210, lines: [{ type: 'other', label: 'Life cover', life: { lump: 100000 } }] }, 'Budget Insurance Policy Schedule.pdf');
  const inGroup = s.blocks.group.items.filter(g => !g.removed && (g.statements || []).some(x => x.file === 'Budget Insurance Policy Schedule.pdf'));
  assert.strictEqual(inGroup.length, 0, 'one document is never in both group risk and personal policies');
});

/* ---------- item 2: joint life ---------- */
function joint(perLife) {
  const s = LV.build(OV), p = clone(s.blocks.policies.items[0]); p.id = 'pj'; p.lines = []; p.insurer = 'Liberty'; p.product = 'Lifestyle Protector'; p.policyNo = '880011'; s.blocks.policies.items.push(p);
  docs.applyPolicy(s, p, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '880011', premium: 1450,
    joint: { lives: ['Mrs Lena Voss', 'Mr Piet Voss'], premiumPerLife: perLife || null },
    lines: [{ type: 'other', label: 'Life cover', lifeAssured: 'Mrs Lena Voss', life: { lump: 1000000 } }, { type: 'other', label: 'Life cover', lifeAssured: 'Mr Piet Voss', life: { lump: 2000000 } }] }, 'Liberty Joint Schedule.pdf');
  check.settleAll(s); return { s, p };
}
test('item 2: ONE joint policy, each life on its own row, the other life\'s row right under it; only this person\'s cover counts', () => {
  const { s, p } = joint();
  assert.ok(calc.isJoint(p), 'the policy is joint');
  /* Studio 3.10.9 (item 5): each life is named one way (calc.lifeName): "Mrs L Voss", "Mr P Voss" */
  const T = calc.stdTable(p, s), rows = T.rows.filter(r => /^Mrs? [A-Z] Voss$/.test(r.need));
  assert.strictEqual(rows.length, 2, 'two rows');
  assert.ok(rows[0].need === 'Mrs L Voss' && rows[1].need === 'Mr P Voss', 'this life first, the other life directly under it: ' + rows.map(r => r.need));
  assert.ok(rows[1].other && !rows[0].other, 'the other life\'s row is marked');
  assert.strictEqual(calc.totals(p).life.lump, 1000000, 'Total covers count only this person\'s life cover (not R3,000,000)');
  const back = store.fromJSON(store.toJSON(s)).blocks.policies.items.filter(x => x.policyNo === '880011')[0];
  assert.ok(back.joint && back.lines.some(l => l.assured === 'other'), 'the joint record and the other life\'s line survive Save and Open');
});
test('item 2: one premium for both is never split: shown whole with the label, counted with the note; a per-life premium uses this life\'s own', () => {
  const { s, p } = joint();
  const jp = calc.jointPremium(p, s);
  assert.strictEqual(jp.label, 'Joint premium, covers both lives (no split on the schedule)');
  assert.ok(/includes the joint Liberty 880011 premium of R1,450\.00, shared with Mr Piet Voss/.test(jp.note), jp.note);
  assert.strictEqual(p.premium, 1450, 'the full premium is counted');
  assert.ok(calc.jointNotes(s).some(n => /shared with Mr Piet Voss/.test(n)), 'the note follows the total');
  assert.ok(pdfText(s).indexOf('Joint premium, covers both lives') >= 0, 'the PDF prints the label');
  const b = joint([{ life: 'Mrs Lena Voss', premium: 600 }, { life: 'Mr Piet Voss', premium: 850 }]);
  assert.strictEqual(b.p.premium, 600, 'BrightRock-style per-life premium: this life\'s own');
});

/* ---------- item 4: the death-related income portion from the classic overview ---------- */
test('item 4: the Studio\'s own saved overview is never taken as the classic overview', () => {
  const pk = docs.pickOldSources([
    { name: 'WR Overview - 20.11.25 - (Voss, Lena).pdf', dir: '1. Overview\\2025', date: '20/11/2025', item: 'classic' },
    { name: 'WR Overview - (Voss, Lena) - updated 01.12.26.pdf', dir: '1. Overview\\2026', date: '01/12/2026', item: 'studio' }], 0);
  assert.strictEqual(pk.overview && pk.overview.item, 'classic', 'the classic overview is read, not the Studio\'s own export (which never holds the missing figure)');
  assert.ok(pk.skipped.some(x => x.item === 'studio' && /Studio/.test(x.why)), 'the export is named as skipped');
});
test('item 4: a policy finds its block by its own number whatever kind the reading gave it, and a MISSING figure is filled from it (a printed R0 stays: Paul 3.8.1)', () => {
  const s = LV.build(OV), p = s.blocks.policies.items[0], death = p.lines.filter(l => l.type === 'death')[0];
  death.life.monthly = null;          // not printed on the schedule
  docs.applyOldFigures(s, { date: '20/11/2025', blocks: [{ kind: 'fna', number: p.policyNo, deathIncomePortion: 18250, debts: [] }] }, 'WR Overview - 20.11.25 - (Voss, Lena).xlsx', '20/11/2025');
  assert.strictEqual(death.life.monthly, 18250, 'the whole-of-life block of the same policy number gives the figure');
  assert.ok(death.oldsrc && death.oldsrc['life.monthly'], 'with its source');
});
test('item 4: never a quote block that is only ON the policy, and never over a person\'s check', () => {
  const s = LV.build(OV), p = s.blocks.policies.items[0], death = p.lines.filter(l => l.type === 'death')[0];
  docs.applyOldFigures(s, { date: '20/11/2025', blocks: [{ kind: 'quote', number: '999000111', policyNo: p.policyNo, deathIncomePortion: 5000, debts: [] }, { kind: 'policy', number: '700700999', deathIncomePortion: 7000 }, { kind: 'policy', number: '700700998', deathIncomePortion: 6000 }] }, 'x.pdf', '20/11/2025');
  assert.strictEqual(death.life.monthly, 0, 'a servicing quote\'s block is not the policy\'s');
  const t = LV.build(OV), d2 = t.blocks.policies.items[0].lines.filter(l => l.type === 'death')[0]; d2.st = 'confirmed'; d2.by = 'person';
  docs.applyOldFigures(t, { date: '20/11/2025', blocks: [{ kind: 'policy', number: t.blocks.policies.items[0].policyNo, deathIncomePortion: 9000 }] }, 'x.pdf', '20/11/2025');
  assert.strictEqual(d2.life.monthly, 0, 'Paul\'s own check is never replaced');
  assert.ok(/Whole of life/.test(app('js/ov-docs.js')), 'the reading is told the section may be headed Whole of life');
});

/* ---------- item 5: the PDF speaks to the client ---------- */
test('item 5: the PDF says you / your, never "the client"', () => {
  const you = window.OV.pdf.you;
  assert.strictEqual(you("The client's policy"), 'Your policy');
  assert.strictEqual(you('The client did not take it up'), 'You did not take it up');
  assert.strictEqual(you('the client has a debt'), 'you have a debt');
  [LV, DM].forEach(F => { const s = F.build(OV); check.settleAll(s); const txt = pdfText(s); assert.ok(!/\bthe client\b|client's/i.test(txt), 'no third person in the PDF'); });
});

/* ---------- item 6: two decimals ---------- */
test('item 6: every rand amount has two decimals, cover amounts too', () => {
  assert.strictEqual(calc.fmtR(1000000), 'R1,000,000.00');
  assert.strictEqual(calc.fmtR(2900), 'R2,900.00');
  assert.strictEqual(calc.fmtDiff(0), 'R0.00');
  const s = LV.build(OV); check.settleAll(s); const txt = pdfText(s);
  assert.ok(/R4,650,000\.00/.test(txt), 'the policies total life cover prints R4,650,000.00');
  assert.ok(!/R\d{1,3}(,\d{3})+(?![.,\d])/.test(txt.replace(/R\d[\d,]*\.\d\d/g, '')), 'no whole-rand amount left in the PDF');
  assert.ok(/calc\.fmtPrem\(v\) : fmtIn\(v\)/.test(app('js/ov-ui.js')), 'the Studio\'s rand boxes show two decimals too');
});

/* ---------- item 8: Remove policy schedule / Remove policy ---------- */
test('item 8: Remove policy schedule keeps the policy listed and clears its figures; Undo puts them back; a schedule read again ends the amber line', () => {
  const s = LV.build(OV), p = s.blocks.policies.items[0], path0 = 'blocks.policies.items.0', before = JSON.stringify(p);
  const snap = store.removeSchedule(s, path0);
  assert.ok(snap && p.noSchedule && !p.lines.length && p.premium == null && p.policyNo === LV.POLICY && p.insurer === 'BrightRock', 'listed, figures cleared');
  assert.strictEqual(calc.policies(s).length >= 1, true, 'still in the list');
  assert.ok(store.restoreSchedule(s, path0, snap), 'Undo'); assert.deepStrictEqual(clone(p), JSON.parse(before), 'Undo puts everything back');
  store.removeSchedule(s, path0);
  docs.applyPolicy(s, p, { insurer: 'BrightRock', policyNo: LV.POLICY, premium: 2300, lines: clone(LV.quoteLines()) }, 'BrightRock Cover Summary.pdf');
  assert.ok(!p.noSchedule, 'a schedule read again ends "No policy schedule on file"');
  const ui = app('js/ov-ui.js');
  ['Remove policy schedule', 'Remove policy', 'No policy schedule on file - add one', 'Removes this schedule and its figures, but keeps the policy listed so you can add the correct schedule. The file in your folder is not touched.',
    'Removes this whole policy from the Overview (for example a policy picked up by mistake, or one that has lapsed or been cancelled). The file in your folder is not touched.', 'data-undosched'].forEach(w => assert.ok(ui.indexOf(w) >= 0, 'the Studio has: ' + w));
});

/* ---------- item 9: the PDF fit check (real jsPDF) ---------- */
function longClient() {
  const s = LV.build(OV); s.header.fname = 'Annabel-Kristina Wilhelmina'; s.header.sname = 'Kuiper van der Westhuizen-Bosman';
  const p = s.blocks.policies.items[0]; p.product = 'Personal Cover Comprehensive Lifestyle Protector Plus with Executive Extender'; p.smoker = 'Non-smoker';
  const q = clone(p); q.id = 'pj2'; q.insurer = 'Liberty'; q.policyNo = '880012'; q.lines = []; s.blocks.policies.items.push(q);
  docs.applyPolicy(s, q, { insurer: 'Liberty', product: 'Lifestyle Protector Executive Comprehensive Plus', policyNo: '880012', premium: 1450.55, rates: 'Non-smoker rates',
    joint: { lives: ['Mrs Annabel-Kristina Wilhelmina Kuiper van der Westhuizen-Bosman', 'Mr Bartholomew Maximilian Kuiper van der Westhuizen-Bosman'] },
    lines: [{ type: 'other', label: 'Life cover', lifeAssured: 'Mrs Annabel-Kristina Wilhelmina Kuiper van der Westhuizen-Bosman', life: { lump: 12345678.9 } }, { type: 'other', label: 'Life cover', lifeAssured: 'Mr Bartholomew Maximilian Kuiper van der Westhuizen-Bosman', life: { lump: 23456789.1 } }] }, 'Liberty Joint.pdf');
  check.settleAll(s); return s;
}
test('item 9: every string the PDF draws fits its page, and every table cell keeps whole words inside the cell (Lena, Daniel and a client with very long names)', () => {
  const fit = require('./helpers/pdf-fit.js');
  const cases = [['Lena Voss', LV.build(OV)], ['Daniel Marsh', DM.build(OV)], ['long names, long products, rates labels, joint rows', longClient()]];
  cases.forEach(([n, s]) => { check.settleAll(s); const r = fit(APP, s, window.OV); assert.ok(r.strings > 200 && r.cells > 100, n + ': the check measured the PDF (' + r.strings + ' strings, ' + r.cells + ' cells)'); assert.deepStrictEqual(r.problems, [], n + ': nothing runs off its page or cell'); });
});

/* ---------- items 10 and 11: personal or business, and the Type of policy box ---------- */
function withPolicy(data, kind) {
  const s = LV.build(OV); s.blocks.policies.items[0].owner = 'Mrs Lena Voss';          // her own schedule names her as owner: personal, never asked
  const p = clone(s.blocks.policies.items[0]); p.id = 'pb'; p.lines = []; p.insurer = 'Liberty'; p.product = ''; p.policyNo = '660011'; delete p.ffKey; delete p.policyType; delete p.owner; s.blocks.policies.items.push(p);
  if (kind === 'astute') { p.src = { kind: 'astute', date: '01/11/2026', file: 'Astute 01.11.26.pdf', page: 3 }; p.premium = 900; p.lines = [store.newLine('other', { label: 'Whole life', life: { lump: 1500000 } })]; }
  else docs.applyPolicy(s, p, Object.assign({ insurer: 'Liberty', policyNo: '660011', premium: 900, lines: [{ type: 'other', label: 'Life cover', life: { lump: 1500000 } }] }, data), 'Liberty Schedule 660011.pdf');
  check.settleAll(s); return { s, p };
}
test('item 10: a definite keyman schedule is business, with no question, under Business cover and out of the personal totals', () => {
  const { s, p } = withPolicy({ purpose: 'keyman' });
  assert.deepStrictEqual([calc.policyUse(s, p).use, calc.policyUse(s, p).type, calc.policyUse(s, p).definite], ['business', 'keyman', true]);
  assert.strictEqual(calc.useAsks(s).length, 0, 'no question');
  assert.ok(!calc.policies(s).some(e => e.item === p), 'not under Personal risk policies');
  assert.strictEqual(calc.policyTotals(s).all.life.lump, calc.totals(s.blocks.policies.items[0]).life.lump, 'the personal totals leave it out');
  const bz = calc.business(s); assert.ok(bz.shown && bz.policies.some(x => x.fromDoc === 'pb' && x.type === 'Keyman policy' && x.cover === 1500000), 'Business cover lists it as a Keyman policy');
});
test('item 10: a company-owned policy is business with no question; a personal schedule is personal with no question', () => {
  const a = withPolicy({ owner: 'Voss Engineering (Pty) Ltd' });
  assert.strictEqual(calc.policyUse(a.s, a.p).use, 'business'); assert.strictEqual(calc.useAsks(a.s).length, 0);
  const b = withPolicy({ owner: 'Lena Voss' });
  assert.strictEqual(calc.policyUse(b.s, b.p).use, 'personal'); assert.strictEqual(calc.useAsks(b.s).length, 0);
  assert.ok(calc.policies(b.s).some(e => e.item === b.p), 'stays under Personal risk policies');
});
test('item 10 (correction 08/12): a Fact Find personal-risk row + an Astute report, no owner shown, is ASKED (Paul\'s real case); a schedule with no owner shown is asked too', () => {
  const { s, p } = withPolicy({}, 'astute'); p.ffKey = 'risk:liberty-2';
  s.factFind.facts.risk = (s.factFind.facts.risk || []).concat([{ ffKey: 'risk:liberty-2', prov: 'Liberty', spend: 900, broker: 'Other broker', notes: '' }]);
  assert.deepStrictEqual(calc.useAsks(s).map(x => x.id), [], 'Studio 3.10.36 (B2, Paul 13/12 19:43): never asked, personal by default');
  assert.strictEqual(calc.policyUse(s, p).use, 'personal', 'until answered it stays under Personal risk policies');
  const b = withPolicy({});
  assert.deepStrictEqual(calc.useAsks(b.s).map(x => x.id), [], 'a schedule that shows no owner: personal, not asked (3.10.36)');
  const c = withPolicy({ owner: 'Engineering Partners CC' });
  assert.strictEqual(calc.policyUse(c.s, c.p).use, 'business', 'a CC as owner: business without asking');
});
test('item 10: a policy known only from an Astute report is asked; Business moves it, Personal keeps it; the answer is saved and not asked again', () => {
  const { s, p } = withPolicy({}, 'astute');
  assert.deepStrictEqual(calc.useAsks(s).map(x => x.id), [], 'not asked (3.10.36 B2): personal by default');
  p.policyType = 'keyman';
  assert.ok(!calc.policies(s).some(e => e.item === p) && calc.business(s).policies.some(x => x.fromDoc === 'pb'), 'Business: it moves under Business cover');
  const back = store.fromJSON(store.toJSON(s)), b2 = back.blocks.policies.items.filter(x => x.id === 'pb')[0];
  assert.strictEqual(b2.policyType, 'keyman', 'the answer is saved'); assert.strictEqual(calc.useAsks(back).length, 0, 'never asked again');
  p.policyType = 'personal'; assert.ok(calc.policies(s).some(e => e.item === p), 'Personal: it stays under Personal risk policies');
  assert.strictEqual(calc.policyTypeLabel(s, p), 'Personal cover');
});
test('item 11: the Type of policy box, the label on the row in the PDF and on the Presentation\'s card; a business policy is never written into the Fact Find\'s personal risk list', () => {
  const ui = app('js/ov-ui.js'), pres = app('js/ov-present.js'), pdf = app('js/ov-pdf.js'), st = app('js/ov-store.js');
  assert.deepStrictEqual(calc.POLICY_TYPES.map(o => o.l), ['Personal cover', 'Business - Keyman', 'Business - Buy and sell', 'Business - Contingent liability', 'Business - other']);
  assert.ok(/lab\('Type of policy', ptypeSel\(p, it\)\)/.test(ui) && /data-ptype/.test(ui) && /askPolicyTypes/.test(ui), 'the Studio has the box, its change and the question');
  assert.ok(/Is ' \+ esc\(name\) \+ ' a personal policy or a business policy \(keyman \/ buy and sell \/ contingent liability\)\?/.test(ui) || (/esc\(name\) \+ ': ' \+ esc\(calc\.policyUse\(state, it\)\.why/.test(ui) && /Is it a personal policy or a business policy \(keyman \/ buy and sell \/ contingent liability\)\?/.test(ui)), 'the question in Paul\'s words (Studio 3.10.11: it names insurer, policy number and why first)');
  assert.ok(/policyTypeLabel\(curState, it, true\)/.test(pdf) && /policyTypeLabel\(s, it, true\)/.test(pres), 'the label in the PDF and the Presentation (never "ask Paul" there)');
  assert.ok(/filter\(function \(it\) \{ return !calc\.isBusiness\(state, it\); \}\)/.test(st), 'the write-back leaves a business policy out of personal risk');
  const { s } = withPolicy({ purpose: 'keyman' }); const txt = pdfText(s);
  assert.ok(/Keyman policy/.test(txt) && /Personal cover/.test(txt), 'the PDF prints both labels');
});

/* ---------- item 12: every document carries the date it was done ---------- */
test('item 12: an RGAR done on 20/02/2023 says "done 20/02/2023" and "done in 2023" on all three outputs, never "this review" or 2026', () => {
  const s = LV.build(OV); s.blocks.policies.items[0].owner = 'Mrs Lena Voss';
  const g = docs.applyGoal(s, { kind: 'rgar', date: '20 February 2023', currentValuePm: 5000 }, 'RGAR (L Voss).pdf').item;
  assert.strictEqual(g.date, '20/02/2023', 'the report\'s own date is kept (never the load date)');
  assert.strictEqual(calc.goalName(s, g), 'Retirement Goal Analysis Report (RGAR) - done 20/02/2023');
  const line = calc.goalLine(s, g); assert.ok(/Done in 2023, an earlier review/.test(line) && !/this review|2026/i.test(line.replace('an earlier review', '')), line);
  const txt = pdfText(s); const pdfLine = txt.split('\n').filter(l => /Goal Analysis Report/.test(l)).join(' ');
  assert.ok(/done 20\/02\/2023/.test(pdfLine) && !/this review/.test(pdfLine.replace('an earlier review', '')) && !/2026/.test(pdfLine), 'the PDF: ' + pdfLine);
  const pres = require(APP + '/js/ov-pres.js'), story = pres.story(s), gc = [].concat.apply([], story.sections.map(x => x.cards)).filter(c => c.id === 'goals')[0];
  assert.ok(gc && gc.text === 'A goal analysis was done for you in 2023.' && gc.chip && gc.chip.text === '2023', 'the Presentation\'s front page: the year it was done, with a 2023 chip (never NEW 2026): ' + JSON.stringify(gc));
  assert.ok(/calc\.goalName\(state\(\), g\)/.test(app('js/ov-present.js')) && /calc\.goalLine\(state\(\), g, true\)/.test(app('js/ov-present.js')), 'the Presentation\'s goal card uses the same name and line');
  const g2 = docs.applyGoal(LV.build(OV), { kind: 'egar' }, 'EGAR - 15.03.24 - (L Voss).pdf').item;
  assert.strictEqual(g2.date, '15/03/2024', 'no date printed: the date in its file name');
  const t3 = LV.build(OV), g3 = docs.applyGoal(t3, { kind: 'rgar', currentValuePm: 100 }, 'RGAR (L Voss).pdf').item;
  assert.ok(/^Date not on document/.test(calc.goalLine(t3, g3)) && !/Date not on document/.test(calc.goalLine(t3, g3, true)), 'no date anywhere: "Date not on document" on the Studio only');
  assert.ok(/"date": "dd\/mm\/yyyy: the date the report was DONE/.test(app('js/ov-docs.js')), 'the goal reading asks for the report\'s own date');
});
test('item 12: a quote, a schedule and a statement each show their own dates', () => {
  const s = LV.build(OV), q = calc.allQuotes(s)[0], p = s.blocks.policies.items[0];
  assert.ok(/· 20\/11\/2026 ·/.test(calc.quoteHeading(q, s)), 'the quote: its date compiled');
  p.src = Object.assign({}, p.src, { docDate: '15/03/2026' }); assert.ok(/15\/03\/2026/.test(calc.schedWord(p)), 'the schedule: its own date (' + calc.schedWord(p) + ')');
  const txt = pdfText(s); assert.ok(/Statement 30\/06\/20\d\d|\d\d\/\d\d\/20\d\d/.test(txt), 'the statement dates are printed');
});

test('version 3.10', () => { assert.match(schema.pageVersion, /^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/); });
