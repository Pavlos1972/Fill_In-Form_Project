'use strict';
/* Client Overview Studio 3.10.24 (WR Skills Fixes 1, Paul's GO 12/12 14:53; a freeze fix release, rule 38): six WRONG things found on a real client with a counter offer. On INVENTED clients only (Lena Voss and made-up figures).
   Every test fails on the released 3.10.23 (run with OV_APP pointing at a copy of 3.10.23's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const probs = s => check.run(s, { ran: true }).problems;

/* (2) the exact layout of the two real quotes: the household row prints its lump sum disability under "That's permanent" and R0 under "That's caused by death"; the reading gave life = the lsd amount */
const READ2 = () => ({ insurer: 'BrightRock', number: '130000041', date: '05/12/2026', premium: 2450.5, servicing: true, lines: [
  { type: 'household', label: 'Household needs', term: 'To age 65', life: { lump: 1500000, monthly: 9800 }, lsd: { lump: 1500000, monthly: 9800 }, ip: { monthly: 28000 }, waiting: '3 months' },
  { type: 'debt', label: 'Debt', debt: 'House - Ridgeway', term: '240 months', life: { lump: 1250000, monthly: 12400 }, lsd: { lump: 1250000, monthly: 12400 }, ip: { monthly: 12400 } },
  { type: 'death', label: 'Death-related needs', term: 'Whole of life', life: { lump: 2500000, monthly: 0 }, lsd: 'N/A', ip: 'N/A' }] });
const TEXT2 = ['About the cover', 'Household | Lena Voss | To age 65', 'Cover for an illness or injury with a financial impact | That you can recover from | That’s permanent | That’s caused by death',
  'R28,000 monthly | R1,500,000 or | R0 or', 'R9,800 monthly | R0 monthly', 'Debt | House - Ridgeway | 240 months', 'R12,400 monthly | R1,250,000 or | R1,250,000 or'].join('\n');
function quote2(data) { const s = LV.build(OV); const q = docs.applyQuote(s, 'svShortfall', data, 'BR Serv Shortfall - 130000041 - R2450.50 - 05.12.26 - (L Voss).pdf'); return { s, q: q && q.quote ? q.quote : q || calc.allQuotes(s).filter(x => x.number === '130000041')[0] }; }
const hh = q => calc.activeLines(q).filter(l => l.type === 'household')[0];

test('(2) the reading prompt reads each BrightRock pillar by its column heading: the household "That\'s permanent" amount is lump sum disability, never life cover', () => {
  assert.match(app('js/ov-docs.js'), /HOUSEHOLD line\\'s "That\\'s permanent" amount is lump sum disability \(lsd\) and NEVER goes into life/);
});

test('(2) the household row of the real layout (R1,500,000 permanent, R0 death) read as life = lsd: the quote\'s own text corrects life cover to R0, total life is no longer doubled; an amber check says so', () => {
  const { s, q } = quote2(READ2());
  assert.strictEqual(docs.fixHousehold(q, TEXT2), 1, 'corrected from the text');
  assert.strictEqual(hh(q).life.lump, 0); assert.strictEqual(hh(q).lsd.lump, 1500000, 'lump sum disability kept');
  assert.strictEqual(calc.totals(q).life.lump, 3750000, 'total life = debt + death only');
  const c = probs(s).filter(x => x.id === 'household.life');
  assert.strictEqual(c.length, 1); assert.strictEqual(c[0].severity, 'amber'); assert.match(c[0].message, /read as R1,500,000\.00.*prints R0\.00 under "That’s caused by death"/);
});

test('(2) with no household row in the text, the quote\'s printed total life cover proves it; with no proof (a real equal life and lsd) nothing changes', () => {
  const d = READ2(); d.printedTotals = { life: { lump: 3750000 } };
  const { q } = quote2(d);
  assert.strictEqual(hh(q).life.lump, 0, 'the printed total R3,750,000 leaves no room for household life cover');
  const { q: q2 } = quote2(READ2());
  assert.strictEqual(hh(q2).life.lump, 1500000, 'no printed total and no text: the reading stays');
  const d3 = READ2(); d3.printedTotals = { life: { lump: 5250000 } };
  assert.strictEqual(hh(quote2(d3).q).life.lump, 1500000, 'a printed total that includes it: a real household life cover, kept');
});

/* (6) one copy of an investment or proposal */
const PROP = { provider: 'Old Mutual', type: 'Tax-free savings', number: '880000123', date: '02/12/2026', monthly: 3000 };
const PROP_FILE = 'OM Tax Free Quote - 880000123 - 02.12.26 - (L Voss).pdf';
test('(6) loading the same proposal again replaces its copy, never adds one (a real file had 5 identical copies, one per Load)', () => {
  const s = LV.build(OV);
  for (let i = 0; i < 5; i++) docs.applyProposed(s, Object.assign({}, PROP, { monthly: 3000 + i }), PROP_FILE);
  const live = s.blocks.proposed.items.filter(x => !x.removed && x.quote === '880000123');
  assert.strictEqual(live.length, 1, 'one copy'); assert.strictEqual(live[0].monthly, 3004, 'the newest reading');
});
test('(6) a saved file holding identical copies opens with one (the newest kept, the others marked removed, never deleted); a Fact Find row is never removed', () => {
  const s = LV.build(OV);
  [['01/12/2026', 3000], ['03/12/2026', 3100], ['02/12/2026', 3050]].forEach(([d, m]) => { const it = store.newProposed(); Object.assign(it, { provider: 'Old Mutual', quote: '880000123', monthly: m, st: 'verify', src: { kind: 'proposal', file: PROP_FILE, page: null, date: d } }); s.blocks.proposed.items.push(it); });
  const inv = s.blocks.investments.items; const tpl = { provider: 'Allan Gray', product: 'Endowment', policyNo: '55500011', st: 'verify', removed: false };
  inv.push(Object.assign({ id: 'let-a', src: { file: 'AG Welcome Letter - 55500011.pdf', date: '01/02/2024' } }, tpl), Object.assign({ id: 'let-b', src: { file: 'AG Welcome Letter - 55500011.pdf', date: '01/02/2024' } }, tpl));
  const n0 = s.blocks.proposed.items.length + inv.length;
  const s2 = store.fromJSON(store.toJSON(s));
  const live = s2.blocks.proposed.items.filter(x => !x.removed && x.quote === '880000123');
  assert.strictEqual(live.length, 1); assert.strictEqual(live[0].monthly, 3100, 'the newest by its source date');
  assert.strictEqual(s2.blocks.investments.items.filter(x => !x.removed && x.policyNo === '55500011').length, 1);
  assert.strictEqual(s2.blocks.proposed.items.length + s2.blocks.investments.items.length, n0, 'nothing deleted');
});
test('(6) an earlier review\'s proposal shows only when accepted', () => {
  const s = LV.build(OV); const it = store.newProposed(); Object.assign(it, { provider: 'Old Mutual', quote: '880000777', date: '05/03/2024', st: 'verify' }); s.blocks.proposed.items.push(it);
  assert.ok(!calc.shownProposed(s).includes(it), 'an old proposal: History');
  it.status = 'accepted'; assert.ok(calc.shownProposed(s).includes(it), 'accepted: shown');
});

/* (3) the death-related income portion from the policy, when the quote's death-related lump sum is the policy's */
function setup3() {
  const s = LV.build(OV), p = s.blocks.policies.items.filter(i => !i.removed)[0], pd = p.lines.filter(l => l.type === 'death')[0];
  pd.life.monthly = 18750; pd.oldsrc = { 'life.monthly': { file: 'Classic Overview - (L Voss) - 2026.pdf', date: '04/12/2026' } };
  const q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0], qd = q.lines.filter(l => l.type === 'death')[0]; qd.life.monthly = null;
  return { s, p, q, qd };
}
test('(3) a quote whose death-related lump sum equals the policy\'s takes the policy\'s death-related income portion, naming its source, instead of "Not available"', () => {
  const { s, qd } = setup3();
  check.settleAll(s);
  assert.strictEqual(qd.life.monthly, 18750);
  assert.match(qd.via['life.monthly'], /^from policy 700700001’s classic overview of 04\/12\/2026 \(the same death-related lump sum\)$/);
  assert.ok(probs(s).some(x => x.id === 'src.note' && /classic overview of 04\/12\/2026/.test(x.message)), 'the Checks panel names the source');
});
test('(3) a different death-related lump sum, or a figure the quote itself gives, is never replaced', () => {
  const a = setup3(); a.qd.life.lump = 3000000; check.settleAll(a.s);
  assert.ok(!calc.isNum(a.qd.life.monthly) || a.qd.life.monthly !== 18750, 'a different lump sum: not taken');
  const b = setup3(); b.qd.life.monthly = 20000; check.settleAll(b.s);
  assert.strictEqual(b.qd.life.monthly, 20000, 'the quote\'s own figure stays');
});

/* (5) the group risk summary: one line per benefit, "none" where there is none */
test('(5) the group risk summary says one line per benefit (life, severe illness, lump sum disability, income disability with waiting period, initial period and age, funeral), "none" where there is no benefit; Studio, PDF and Presentation', () => {
  const g = { kind: 'risk', provider: 'Corvane Group Scheme', life: { amount: 1200000, endAge: 65 }, sev: { amount: null }, lsd: { amount: 900000, endAge: 65 }, ip: { amount: 31000, endAge: 65, period: '24 months' }, ipWaiting: '3 months', funeral: { amount: null } };
  assert.deepStrictEqual(calc.groupSummary(g), ['Life cover: R1,200,000.00, to age 65', 'Severe illness: none', 'Lump sum disability: R900,000.00, to age 65', 'Income disability: R31,000.00 p.m., waiting period 3 months, initial period 24 months, to age 65', 'Funeral: none']);
  g.ipWaiting = ''; delete g.ip.period; g.astuteZero = { list: ['sev'] };
  assert.deepStrictEqual(calc.groupSummary(g).slice(1, 4), ['Severe illness: not supplied', 'Lump sum disability: R900,000.00, to age 65', 'Income disability: R31,000.00 p.m., waiting period not on the statement, initial period not on the statement, to age 65']);
  assert.ok(/calc\.groupSummary\(g\)/.test(app('js/ov-ui.js')) && /calc\.groupSummary\(g\)/.test(app('js/ov-pdf.js')) && /calc\.groupSummary\(g\)/.test(app('js/ov-present.js')), 'all three outputs');
});

/* (1) debts: a policy SCHEDULE keeps the debt it prints (name, balance, term), its bank and instalment from the documents of its time (the classic overview, then an older Fact Find), never the current Fact Find;
   a QUOTE takes the current Fact Find's debt (name, bank, instalment), matched by amount and term, its printed cover kept. Lena Voss: the Fact Find's home loan is "House - Elmwood (Primary)" (Absa), R1,250,000 over 240 months;
   the schedule and every quote print "House - Ridgeway" with the same cover and term. */
const POLNO = LV.POLICY;
const polOf = s => s.blocks.policies.items.filter(i => !i.removed && i.policyNo === POLNO)[0];
const debtLine = x => calc.activeLines(x).filter(l => l.type === 'debt')[0];
function lena1(inst) { const ff = JSON.parse(JSON.stringify(LV.FF)); if (inst != null) ff.l.debts[0].d.inst = 'R ' + inst; const s = LV.build(OV, ff); check.settleAll(s); return s; }
test('(1) a policy schedule keeps its printed debt name, takes no bank, payer or instalment from the current Fact Find; the Fact Find\'s name is one amber note in Checks', () => {
  const s = lena1(7100), l = debtLine(polOf(s));
  assert.strictEqual(l.debt, 'House - Ridgeway', 'the schedule\'s own name (3.10.22 renamed it)'); assert.ok(!l.docDebt);
  assert.notStrictEqual(l.bank, 'Absa', 'no bank from the current Fact Find');
  assert.notStrictEqual(calc.lineVal(l, 'life', 'monthly'), 7100, 'never the current Fact Find\'s instalment');
  assert.ok(!(l.oldsrc && l.oldsrc['life.monthly'] && l.oldsrc['life.monthly'].kind === 'factfind-json'));
  assert.ok(probs(s).some(x => x.id === 'debt.ffname' && x.line === l.id && /^House - Ridgeway: Fact Find: House - Elmwood \(Primary\) \(Absa\)\.$/.test(x.message)));
  /* the classic overview of its time gives the instalment; with none, an older Fact Find */
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: POLNO, debts: [{ name: 'House - Ridgeway', bank: 'Bank R', instalment: 11000 }] }] }, 'WR Overview - 01.06.25 - (Voss, Lena).pdf', '01/06/2025'); check.settleAll(s);
  const l2 = debtLine(polOf(s)); assert.strictEqual(l2.debt, 'House - Ridgeway'); assert.strictEqual(calc.lineVal(l2, 'life', 'monthly'), 11000, 'the classic overview\'s instalment'); assert.strictEqual(l2.bank, 'Bank R', 'and its bank');
  const s2 = lena1(7100), d2 = debtLine(polOf(s2)); d2.life.monthly = null; d2.lsd.monthly = null; delete d2.oldsrc; check.settleAll(s2);
  assert.ok(!calc.isNum(d2.life.monthly), 'missing stays missing: never the current Fact Find\'s');
  docs.applyOldFigures(s2, { date: '05/03/2024', blocks: [{ kind: 'factfind', debts: [{ name: 'House - Ridgeway', instalment: 10500 }] }] }, 'WR Fact Find - 05.03.24 - (Lena Voss).pdf', '05/03/2024'); check.settleAll(s2);
  assert.strictEqual(d2.life.monthly, 10500, 'the older Fact Find of its time');
  assert.ok(probs(s2).some(x => x.id === 'oldfig' || x.id === 'src.note'), 'its source named in Checks');
});
test('(1) every quote takes the CURRENT Fact Find\'s debt matched by amount and term (its name, bank and instalment), the printed cover kept, the printed name in docDebt; the servicing comparison still pairs it with the schedule\'s line', () => {
  const s = lena1(7100);
  calc.allQuotes(s).forEach(q => { const l = debtLine(q); if (!l) return;
    assert.strictEqual(l.debt, 'House - Elmwood (Primary)', q.number); assert.strictEqual(l.docDebt, 'House - Ridgeway');
    assert.strictEqual(l.bank, 'Absa'); assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), 7100); assert.strictEqual(calc.lineVal(l, 'life', 'lump'), 1250000); });
  const inc = calc.allQuotes(s).filter(q => q.number === LV.CP.increase)[0];
  const rows = calc.servicingDiff(s, inc).rows.filter(r => r.type === 'debt');
  assert.deepStrictEqual(rows.map(r => [r.status === 'added' || r.status === 'removed' ? r.status : 'paired', r.now && r.now.debt, r.next && r.next.debt]), [['paired', 'House - Ridgeway', 'House - Elmwood (Primary)']], 'the schedule\'s printed name beside the quote\'s Fact Find name: one debt, never "removed" and "new"');
  assert.strictEqual(inc.kind, 'svincrease', 'so the straight increase stays an increase');
});
test('(1, guard: as on 3.10.23) a quote\'s debt is matched by amount and term, never by a stale name: a line printed with another debt\'s name but this home loan\'s cover and term is the home loan', () => {
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts.push({ d: { type: 'Vehicle finance', prov: 'Wesbank', desc: 'Car - Polo', bal: 'R 320 000.00', inst: 'R 3 100.00', term: '72 months', payer: 'Client' } });
  const s = LV.build(OV, ff), q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0], l = debtLine(q); l.debt = 'Car - Polo'; l.bank = ''; check.settleAll(s);
  assert.strictEqual(l.debt, 'House - Elmwood (Primary)'); assert.strictEqual(l.bank, 'Absa'); assert.strictEqual(calc.lineVal(l, 'life', 'monthly'), 12400);
  /* another term: not this home loan */
  const s3 = LV.build(OV, ff), q3 = calc.allQuotes(s3).filter(x => x.number === LV.CP.shortfall)[0], l3 = debtLine(q3); l3.debt = 'House - Hilltop'; l3.term = '300 months'; check.settleAll(s3);
  assert.strictEqual(l3.debt, 'House - Hilltop');
});
test('(1) a saved file 3.10.22 renamed opens with the schedule\'s own debt name again; the bank the current Fact Find gave it goes; a name Paul typed stays', () => {
  const s = lena1(), l = debtLine(polOf(s));
  l.docDebt = l.debt; l.debt = 'House - Elmwood (Primary)'; l.bank = 'Absa'; l.via = { debt: 'from the Fact Find', bank: 'from the Fact Find' };          // as 3.10.22 / 3.10.23 saved it
  const o = store.fromJSON(store.toJSON(s)); check.settleAll(o); const lo = debtLine(polOf(o));
  assert.strictEqual(lo.debt, 'House - Ridgeway'); assert.ok(!lo.docDebt); assert.ok(!lo.bank); assert.ok(!lo.via || (!lo.via.debt && !lo.via.bank));
  const t = lena1(), lt = debtLine(polOf(t)), pi = t.blocks.policies.items.indexOf(polOf(t)), li = polOf(t).lines.indexOf(lt);
  store.setPath(t, 'blocks.policies.items.' + pi + '.lines.' + li + '.debt', 'House - Typed by Paul'); check.settleAll(t);
  assert.strictEqual(debtLine(polOf(store.fromJSON(store.toJSON(t)))).debt, 'House - Typed by Paul');
});

/* RETEST fault 1 (WR Skills Fixes 1 on 74edadd): real files saved on 3.10.22 / 3.10.23 whose current Fact Find holds a NEW home loan (another balance, term, bank and a joint payer). Those versions gave the schedule's OLD debt the
   new debt's instalment (oldsrc kind factfind-json), its bank and its payer. Invented figures. */
function newDebtFF() { const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts[0].d = { type: 'Home loan', prov: 'Bank N', desc: 'House - Elmwood (Primary)', bal: 'R 1 640 000.00', inst: 'R 7 300.00', sinst: 'R 7 300.00', term: '300 months', payer: 'Joint' }; return ff; }
function saved3_10_23(opts) {
  const s = LV.build(OV, newDebtFF()), l = debtLine(polOf(s));
  l.debt = 'House - Ridgeway'; l.life.monthly = 7300; l.lsd.monthly = 7300;
  l.oldsrc = { 'life.monthly': { file: 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json', date: '', kind: 'factfind-json' }, 'lsd.monthly': { file: 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json', date: '', kind: 'factfind-json' } };
  l.paidBy = 'joint'; l.spouseInst = 7300; l.clientInst = 7300;
  if (opts.ffBank) { l.bank = 'Bank N'; l.via = { bank: 'from the Fact Find' }; } else if (opts.ownBank) { l.bank = opts.ownBank; delete l.via; }
  if (opts.noSiblings) calc.allQuotes(s).forEach(q => { q.lines = q.lines.filter(x => x.type !== 'debt'); });          // no other BrightRock quote in the file holds this debt
  if (opts.sibDate) calc.allQuotes(s).forEach(q => { q.date = opts.sibDate; });
  if (opts.ovInst) l.ovInst = { v: opts.ovInst, file: 'WR Overview - 01.06.25 - (Voss, Lena).pdf', date: '01/06/2025' };
  l.st = 'confirmed'; l.by = 'page';
  const o = store.fromJSON(store.toJSON(s)); check.settleAll(o); return { o, l: debtLine(polOf(o)) };
}
test('(1, retest) a 3.10.23 file: the schedule debt gives back the NEW debt\'s instalment, bank and payer; the classic overview\'s instalment kept on the line comes back with its source', () => {
  const { o, l } = saved3_10_23({ ffBank: true, ovInst: 11000 });
  assert.strictEqual(l.debt, 'House - Ridgeway');
  assert.strictEqual(l.life.monthly, 11000, 'the classic overview\'s instalment, never the new debt\'s R7,300'); assert.strictEqual(l.lsd.monthly, 11000);
  assert.ok(!Object.keys(l.oldsrc || {}).some(k => l.oldsrc[k].kind === 'factfind-json')); assert.match(l.oldsrc['life.monthly'].file, /WR Overview - 01\.06\.25/);
  assert.ok(!l.bank, 'the new debt\'s bank goes (blank: "Bank not known")'); assert.ok(!l.paidBy && l.spouseInst === undefined, 'no payer from the new debt');
  assert.strictEqual(calc.payNoteOf(l, o), '', 'no red "50% of instalment paid by spouse"');
  assert.ok(!probs(o).some(x => x.line === l.id && /paid by spouse/i.test(x.message)));
});
test('(1, retest) with no older figure on file the instalment is blank with the amber check, never the new debt\'s; a bank the debt had before 3.10.22 stays', () => {
  const { o, l } = saved3_10_23({ ownBank: 'Bank N', noSiblings: true });
  assert.ok(!calc.isNum(l.life.monthly), 'blank, never R7,300');
  assert.ok(probs(o).some(x => x.id === 'debt.inst' && x.line === l.id && x.severity === 'amber' && /never takes the current Fact Find/.test(x.message)));
  assert.strictEqual(l.bank, 'Bank N', 'its own bank kept although the new debt has the same bank');
  /* the SAME debt (its balance and term) still takes its payer */
  const s = LV.build(OV, (() => { const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.debts[0].d.payer = 'Joint'; ff.l.debts[0].d.sinst = 'R 12 400.00'; return ff; })()); check.settleAll(s);
  assert.strictEqual(debtLine(polOf(s)).paidBy, 'joint', 'the same debt\'s payer rule as before');
});

test('(1, retest of 7b176a8) a schedule debt with no instalment or bank takes them from an earlier BrightRock quote in the file for the SAME debt (same name and lump sum), dated before the current Fact Find, the source named', () => {
  const { o, l } = saved3_10_23({});
  assert.strictEqual(l.life.monthly, 12400, 'the earlier servicing quote\'s instalment for the same debt, never the new debt\'s R7,300');
  assert.match(l.via['life.monthly'], /^from .*CP 13000000\d of 20\/11\/2026 \(the same debt, before the current Fact Find\)$/);
  assert.ok(probs(o).some(x => x.line === l.id && /the same debt, before the current Fact Find/.test(x.message)), 'the source named in Checks');
  assert.ok(!probs(o).some(x => x.id === 'debt.inst' && x.line === l.id), 'no blank-instalment check');
  /* its bank too */
  const b = (() => { const s = LV.build(OV, newDebtFF()); calc.allQuotes(s).forEach(q => { const d = debtLine(q); if (d) { d.bank = 'Bank R'; delete d.via; } }); const pl = debtLine(polOf(s)); pl.life.monthly = null; pl.lsd.monthly = null; delete pl.oldsrc; delete pl.bank; check.settleAll(s); return pl; })();
  assert.strictEqual(b.bank, 'Bank R'); assert.match(b.via.bank, /the same debt, before the current Fact Find/);
  /* a quote dated on or after the current Fact Find, or another lump sum, is never a source */
  const late = saved3_10_23({ sibDate: '05/12/2026' }).l; assert.ok(!calc.isNum(late.life.monthly), 'dated after the Fact Find: blank');
  const s2 = LV.build(OV, newDebtFF()); calc.allQuotes(s2).forEach(q => { const d = debtLine(q); if (d) d.life.lump = 1300000; }); const p2 = debtLine(polOf(s2)); p2.life.monthly = null; p2.lsd.monthly = null; delete p2.oldsrc; check.settleAll(s2);
  assert.ok(!calc.isNum(p2.life.monthly), 'another lump sum: not the same debt');
});

/* RETEST fault 2: a SIGNED servicing quote saved before 3.10.24 with the household misread (life cover = lump sum disability, lump and monthly) doubles its life total and makes "What changed" list the household */
test('(2, retest) a saved signed quote with the household misread is corrected on Open from its own printed total; "What changed" no longer names the household; with no printed total it is read again on the next Load', () => {
  const { s, root, c } = counter4();
  [root, c].forEach(x => { const h = hh(x); h.life = { lump: 900000, monthly: 6500 }; h.lsd = { lump: 900000, monthly: 6500 }; });
  c.lines.filter(l => l.type === 'household').forEach(h => { h.life = { lump: 0, monthly: 0 }; });          // the counter offer was read by 3.10.24
  const others = calc.activeLines(root).filter(l => l.type !== 'household').reduce((a, l) => { const v = calc.lineVal(l, 'life', 'lump'); return a + (calc.isNum(v) ? v : 0); }, 0);
  root.printedTotals = { life: { lump: others } }; root.status = 'accepted';
  const o = store.fromJSON(store.toJSON(s)); check.settleAll(o);
  const r = calc.allQuotes(o).filter(x => x.id === root.id)[0], h = hh(r);
  assert.strictEqual(h.life.lump, 0); assert.strictEqual(h.life.monthly, 0); assert.strictEqual(h.lsd.lump, 900000, 'lump sum disability kept');
  assert.strictEqual(calc.totals(r).life.lump, others, 'the life total no longer doubled');
  assert.ok(probs(o).some(x => x.id === 'household.life' && x.severity === 'amber'));
  const co = calc.counterOffers(o, r)[0], w = calc.counterWhatChanged(o, co).lines.join(' | ');
  assert.ok(!/household/i.test(w), w);
  /* no printed total: unchanged on Open, read again on the next Load (the reader moves to 3.10.24) */
  const t = counter4(), q = t.root; hh(q).life = { lump: 900000, monthly: 6500 }; hh(q).lsd = { lump: 900000, monthly: 6500 }; q.printedTotals = null; q.src = { file: 'BR Serv Shortfall - t.pdf' }; q.lines.forEach(l => { l.st = 'verify'; });
  t.s.documents = [{ id: 'd1', file: 'BR Serv Shortfall - t.pdf', block: 'svShortfall', how: 'read', reader: '3.10.18' }]; check.settleAll(t.s);
  assert.strictEqual(hh(q).life.lump, 900000, 'no proof on file: not guessed');
  assert.strictEqual(docs.READS.household, '3.10.24'); assert.ok(docs.staleFiles(t.s)['BR Serv Shortfall - t.pdf'], 'read again on the next Load');
  t.s.documents.push({ id: 'd2', file: 'BR Serv Shortfall - t.pdf', block: 'svShortfall', how: 'read', reader: docs.READER });
  assert.ok(!docs.staleFiles(t.s)['BR Serv Shortfall - t.pdf'], 'once');
});

/* (4) the servicing section simplified, nothing deleted: the signed quote one folded line, the counter offer one card (invented letter: 1* knee on lump sum disability, 2* lower back on life cover; the signed quote printed
   1 lower back on life cover and 2 an old shoulder condition) */
const F4 = require(APP + '/js/folders.js');
function counter4() {
  const s = LV.build(OV), q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.status = 'accepted'; q.uw = 'both'; q.signedDate = '20/11/2026'; q.startDate = '01/12/2026';
  q.printedTerms = { status: 'printed', loadings: [], exclusions: [{ no: '1', what: 'Invented lower back condition.', applies: [{ need: 'needs', column: 'death' }] }, { no: '2', what: 'Invented old shoulder condition.', applies: [{ need: 'needs', column: 'permanent' }] }] };
  const NAME = 'BR COL - 130000001 130000006 - (L Voss).pdf', REL = ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'];
  const root = docs.counterPlan(s, [{ name: NAME, rel: REL }], { policyOf: rel => F4.parsePolicyFolder(rel[0]).number }).plans[0].root;
  docs.applyCounterLetter(s, root, { originalNumber: '130000001', revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, expires: '31/12/2026', startDate: '01/02/2027',
    cells: [{ need: 'needs', column: 'permanent', loading: null, exclusions: ['1*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['2*'] }],
    exclusions: [{ no: '1*', type: 'Medical', what: 'Invented knee condition and anything that follows from it, including any operation on the knee joint, any later replacement of the joint and any loss of movement.' }, { no: '2*', type: 'Medical', what: 'Invented lower back condition.' }] }, NAME);
  const c = calc.counterOffers(s, root)[0]; c.premium = 3100;
  c.lines = JSON.parse(JSON.stringify(root.lines)).map(l => Object.assign(l, { id: l.id + 'c' }));
  check.settleAll(s); return { s, root, c };
}
test('(4) "What changed from the signed quote": three lines, the premium and the start date; the exclusions added, kept and fallen away; the needs and benefits the same or changed', () => {
  const { s, c } = counter4(), w = calc.counterWhatChanged(s, c).lines;
  assert.strictEqual(w.length, 3);
  assert.strictEqual(w[0], 'Premium: R2,900.00 → R3,100.00 (start date moved from 01/12/2026 to 01/02/2027)');
  assert.match(w[1], /^Exclusions: added Exclusion 1\* \(Invented knee condition and anything that follows from it, including any operation on\u2026\) on Lump sum disability · kept Exclusion 2\* · fallen away Exclusion 2$/);
  assert.strictEqual(w[2], 'Needs and benefits: the same as the signed quote');
  const d = c.lines.filter(l => l.type === 'death')[0]; d.life.lump = d.life.lump + 100000;
  assert.match(calc.counterWhatChanged(s, c).lines[2], /^Needs and benefits: Death-related.* changes$/);
});
test('(4) ONE short exclusion list on the card (number, type, benefits, the first words), the full wording folded under it', () => {
  const { c } = counter4(), xs = calc.counterExclusions(c);
  assert.deepStrictEqual(xs.map(x => [x.no, x.type, x.on]), [['1*', 'Medical', 'Lump sum disability'], ['2*', 'Medical', 'Life cover']]);
  assert.ok(xs[0].short.length <= 90 && /…$/.test(xs[0].short)); assert.strictEqual(xs[1].short, xs[1].what, 'a short wording is shown whole');
  const ui = app('js/ov-ui.js'); assert.ok(/<details class="cofull"><summary>Full wording<\/summary>/.test(ui));
});
test('(4) the card: the signed quote is one folded line (CP, date, start, premium, Replaced by counter offer CP n, View quote, See more); the counter offer one card (header, the box, ONE table, the short list, the decision); the banner gone, the rest folded under More', () => {
  const ui = app('js/ov-ui.js'), cut = (f) => ui.slice(ui.indexOf('function ' + f + '('), ui.indexOf('\n  }\n', ui.indexOf('function ' + f + '(')));
  const rep = cut('repLine'); assert.ok(/badgeOf\(q\)/.test(rep) && /signedMark\(q, p\)/.test(rep) &&  // Studio 3.10.62: Signed + the stage badge (Underwriting terms issued / Replaced by counter offer CP n)
     /'CP ' \+ q\.number/.test(rep) && /'start ' \+ st/.test(rep) && /calc\.fmtPrem\(q\.premium\)/.test(rep) && /vb\(p\)/.test(rep) && /seeBtn\(okey\)/.test(rep));
  assert.ok(/if \(repBy && !open\) return repLine\(q, p, repBy, okey\);/.test(cut('quoteCard')), 'folded: one line; See more opens the whole card as before');
  const head = cut('coHead'); assert.ok(/coFacts\(q\)/.test(head) && /badge/.test(head) && /vb\(p\)/.test(head) && /vb\(p \+ '\.letter'\)/.test(head), 'CP, date, start, premium, the status chip with the expiry, View quote, View letter');
  const card = cut('coCard'); assert.strictEqual(card.split('linesTable(').length - 1, 1, 'ONE table');
  const more = card.slice(card.indexOf('<details class="comore"'));
  ['full', 'compareHTML(q)', 'svChangesHTML(q)', 'quoteStates(q, p)', 'breBox(q)'].forEach(x => assert.ok(more.indexOf(x) > 0, x + ' folded under More, never deleted'));
  assert.ok(card.indexOf('coChanged(q)') < card.indexOf('linesTable(') && card.indexOf('linesTable(') < card.indexOf('coExclusions(q)'));
  assert.ok(!/class="cobanner"/.test(ui), 'the long amber banner is off the card');
  assert.ok(/el\.classList\.contains\('cocard'\) \|\| el\.classList\.contains\('repline'\)/.test(ui), 'the amber To-check bar is a short chip on these cards; the Checks panel names it');
  const { s, c } = counter4(); assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'counter.wait' && /expires 31\/12\/2026/.test(x.message)), 'the banner\'s facts stay in the Checks panel');
});

test('3.10.24: the page version and the changed scripts\' tags; the layout, the contract and the reader stay', () => {
  assert.ok(['3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.strictEqual(schema.version, '0.1'); assert.ok(['3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-store', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + '.css has the new tag'));
});
