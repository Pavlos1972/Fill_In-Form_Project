'use strict';
/* Client Overview Studio 3.5 (Fix Skills chat, 2 December, after Paul tested 3.4 on his real client; Paul's additions of 14:47, 14:55, 14:57 and 14:58). On the INVENTED model client Daniel Marsh.
   Every test fails on the released 3.4 (run with OV_APP pointing at a copy of 3.4's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
const fna = s => calc.quotes(s, 'fna')[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];
/* the golden guide of the relay (an invented client of the same shape), as its text layer reads: the letters "ti" dropped */
const GUIDE_TEXT = ['Cover Proposal number 990000123', 'Rerement age: 65', 'Summary', 'Value of your change moment pay-out - Tom Example', 'Your change moment pay-out value', 'Today Projected value at your change moment date Pay-out date',
  'Total for all your needs R77,992 R170,246', 'Your rerement needs R77,992 R170,246 30 April 2043', 'Date this document was generated 05/11/2026', 'Pay-out values and projecons as at 01/12/2026',
  'Date your change moment pay-out will be acvated 01/12/2026', 'Your current pay-out amount will grow by 5.0% at each policy anniversary', 'Which cover feeds your change moment pay-out', 'Household needs R40,000 R90,000',
  'Growth projecons', 'Your rerement needs', 'Date Age next Rerement change moment pay-out amount', '1 December 2026 49 R77,992', '1 May 2027 50 R81,891', '1 May 2035 58 R120,991', '1 May 2040 63 R154,418',
  'Yearly pay-out increase 5.0%', 'Date your regular monthly pay-outs will begin 31 May 2043', 'Date monthly payments will end 30 April 2053', 'Monthly pay-outs', 'Date Age next Monthly rerement change moment pay-out', '31 May 2043 66 R1,128', '31 May 2044 67 R1,184', '31 May 2052 75 R1,750',
  'Contact us 0860 00 00 00'].join('\n');

test('A (Paul 14:57; Studio 3.10.24 item 1: a policy schedule\'s debt instalment never from the current Fact Find): a missing figure comes from three sources in order (the current Fact Find, the newest overview, the newest old Fact Find), one figure each, from the block that matches the item', () => {
  const s = marsh(), p = policy(s), q = fna(s), pd = ofType(p, 'debt'), qd = ofType(q, 'debt'), pde = ofType(p, 'death'), qde = ofType(q, 'death');
  [pd, qd].forEach(d => { d.life.monthly = null; d.lsd.monthly = null; delete d.oldsrc; delete d.via; }); [pde, qde].forEach(d => { d.life.monthly = null; delete d.oldsrc; });
  check.settleAll(s);
  /* Studio 3.10.24 (item 1, Paul 12/12 14:53): a policy SCHEDULE's instalment comes from the documents of its time (the overview, then the old Fact Find), never the current Fact Find; the quote's stays the current Fact Find's */
  assert.ok(!calc.isNum(pd.life.monthly), '(1) the policy: never the current Fact Find\'s instalment'); assert.ok(!(pd.oldsrc && pd.oldsrc['life.monthly'])); assert.strictEqual(qd.lsd.monthly, 11500, '(1) the quote: the current Fact Find\'s');
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 38500, debts: [{ name: 'House - Oakview', instalment: 99999 }] }, { kind: 'fna', number: '110000001', deathIncomePortion: 48500 }] }, 'WR Overview - 01.06.25 - (Marsh, Daniel).pdf', '');
  assert.strictEqual(pd.life.monthly, 99999, 'Studio 3.10.24 (item 1): the policy\'s instalment is the newest overview\'s'); assert.strictEqual(pd.oldsrc['life.monthly'].kind !== 'factfind-json', true); assert.strictEqual(qd.lsd.monthly, 11500, 'the quote keeps the current Fact Find\'s');
  assert.strictEqual(pde.life.monthly, 38500, '(2) the policy block'); assert.strictEqual(qde.life.monthly, 48500, '(2) the FNA block, never the policy block\'s');
  docs.applyOldFigures(s, { date: '05/03/2024', blocks: [{ kind: 'factfind', deathIncomePortion: 1, debts: [{ name: 'House - Oakview', instalment: 1 }] }] }, 'WR Fact Find - 05.03.24 - (Daniel Marsh).pdf', '');
  assert.strictEqual(pde.life.monthly, 38500, '(3) the old Fact Find only gives what the overview did not'); assert.strictEqual(pd.life.monthly, 99999);
  assert.ok(!pde.oldv && !pde.via, 'no candidate list and no reference text kept on the line');
});

test('A (Paul 14:58): no year cut-off: the most recent overview and old Fact Find are read whatever their year (2015 over 2012); never the PDF of the current Fact Find', () => {
  const pk = docs.pickOldSources([{ name: 'Client Overview 2012.xlsx', dir: '1. Overview \\ 2012', item: 'o12' }, { name: 'WR Overview - 03.04.15 - (Marsh, Daniel).pdf', dir: '1. Overview \\ 2015', item: 'o15' },
    { name: 'WR Fact Find - 01.02.13 - (Daniel Marsh).pdf', dir: '2. Fact Find', item: 'f13' }, { name: 'WR Fact Find - 01.02.11 - (Daniel Marsh).pdf', dir: '2. Fact Find', item: 'f11' }, { name: 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).pdf', dir: '2. Fact Find', item: 'cur' }]);
  assert.strictEqual(pk.overview.item, 'o15', 'the 2015 overview, the newest there is'); assert.strictEqual(pk.factFind.item, 'f13');
  assert.deepStrictEqual(pk.skipped.map(x => x.item).sort(), ['cur', 'f11'], 'the older Fact Find behind it, and the current Fact Find\'s PDF, are never read');
  assert.deepStrictEqual(pk.older.map(x => x.item), ['o12'], 'Studio 3.10.25 (item 4): an older classic overview is read only while a current policy still misses a figure of its time');
  const ui = app('js/ov-ui.js'); assert.ok(/D\.pickOldSources\(/.test(ui), 'the Load uses the one rule');
});

test('A: NO reference text on any quote or policy (no Use buttons, no "old documents differ", no "from the ..." note); the source is ONE Checks line per document', () => {
  const ui = app('js/ov-ui.js'), all = ui + app('js/ov-check.js') + app('js/ov-docs.js') + app('js/ov-pdf.js') + app('js/ov-present.js');
  assert.ok(!/data-oldpick|useOldFigure|old documents differ/.test(all), 'the pick-list code is gone');
  assert.ok(/function viaNote\(\) \{ return ''; \}/.test(ui), 'no note under a figure');
  assert.ok(!/lineWhy\(|lineFlag\(/.test(ui), 'no source words under a need (Studio 3.10.12: no check words under a need at all)');
  const s = marsh(), p = policy(s), pde = ofType(p, 'death'), q = fna(s), qde = ofType(q, 'death'); pde.life.monthly = null; qde.life.monthly = null;
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 38500 }, { kind: 'fna', number: '110000001', deathIncomePortion: 48500 }] }, 'WR Overview - 01.06.25 - (Marsh, Daniel).pdf', '');
  const lines = check.run(s, { ran: true }).problems.filter(x => x.id === 'oldfig');
  assert.strictEqual(lines.length, 1, 'one line for the document, naming both figures'); assert.match(lines[0].message, /2 figures .* newest overview WR Overview - 01\.06\.25/);
});

test('A: a figure in none of the three sources reads "No information available" in plain amber, on a policy too (a debt instalment and the death-related income portion)', () => {
  const s = marsh(), p = policy(s), d = ofType(p, 'debt'), de = ofType(p, 'death'); d.life.monthly = null; d.lsd.monthly = null; de.life.monthly = null;
  assert.strictEqual(calc.cellVal(d, 'life', 'monthly', p), calc.NO_INFO); assert.strictEqual(calc.cellVal(d, 'lsd', 'monthly', p), calc.NO_INFO); assert.strictEqual(calc.cellVal(de, 'life', 'monthly', p), 'N/A', 'Studio 3.8.1 (Paul): a current policy\'s missing income portion is N/A (the debt instalment stays Not available)');
  assert.ok(/if \(o\.monthly === calc\.NO_INFO\) \{ one\(calc\.NO_INFO, FS\.small, AMBERTXT/.test(app('js/ov-pdf.js')), 'the PDF draws it amber, never red');
});

test('fault 2: the balance rule judges ONLY the initial BrightRock FNA; a current policy schedule is never judged', () => {
  const s = marsh(), p = policy(s), d = ofType(p, 'debt'); d.life.monthly = 'Not found';
  assert.strictEqual(calc.incomeBalance(p), null);
  assert.ok(calc.incomeBalance(fna(s)) && calc.incomeBalance(fna(s)).ok);
  assert.ok(!check.run(s, { ran: true }).problems.some(x => x.id === 'balance' && x.row === p.id));
});

test('B: the change moment pay-out guide is read from its own text, which drops the letters "ti": the golden rows, dates as printed, the guide\'s own lines', () => {
  const g = docs.cmpFromText(GUIDE_TEXT);
  assert.strictEqual(g.number, '990000123');
  assert.deepStrictEqual(g.rows.map(r => [r.key, r.label, r.today, r.projected, r.payoutDate]), [['total', 'Total for all your needs', 77992, 170246, null], ['retirement', 'Your retirement needs', 77992, 170246, '30 April 2043']], 'the Total row prints no date; the retirement row\'s date as printed; the second table is not taken');
  assert.deepStrictEqual([g.generated, g.asAt, g.activationText, g.growth], ['05/11/2026', '01/12/2026', '01/12/2026', '5.0%']);
  assert.deepStrictEqual([g.retirementAge, g.monthlyBegin, g.firstMonthly, g.monthlyIncrease, g.monthlyEnd], ['65', '31 May 2043', 1128, '5.0%', '30 April 2053'], 'Paul 15:37: the retirement age and the monthly payments, from page 1 and the Growth projections pages');
  assert.deepStrictEqual(g.projGrowth.map(r => [r.date, r.age, r.amount]), [['1 December 2026', '49', 77992], ['1 May 2027', '50', 81891], ['1 May 2035', '58', 120991], ['1 May 2040', '63', 154418]], 'the growth table row for row; the years the guide skips are not filled');
  assert.deepStrictEqual(g.projMonthly.map(r => [r.date, r.age, r.amount]), [['31 May 2043', '66', 1128], ['31 May 2044', '67', 1184], ['31 May 2052', '75', 1750]]);
  assert.deepStrictEqual(g.projChild, [], 'no childcare section in this guide');
  const ch = docs.cmpFromText(GUIDE_TEXT + '\nYour childcare needs - Mia Example\nDate Age next Childcare change moment pay-out\n30 November 2034 18 R40,500');
  assert.deepStrictEqual(ch.projChild.map(c => [c.title, c.rows.length, c.rows[0].amount]), [['Your childcare needs - Mia Example', 1, 40500]], 'a childcare section under its own heading');
  assert.strictEqual(docs.cmpFromText('scanned: no text'), null, 'a scan has no text: it needs the key');
  const ui = app('js/ov-ui.js'); assert.ok(/OV\.view\.pdfText\(file\)/.test(ui) && /D\.cmpFromText\(t(x)?\)/.test(ui), 'the page reads a guide\'s own text first, with no key');
});

test('B: the block in BrightRock\'s own format: heading, amounts as printed (R77,992, no cents), the guide\'s lines; a guide not on file says so; every BrightRock quote with a household need and every BrightRock policy', () => {
  const s = marsh(), q = fna(s);
  docs.applyCmp(s, docs.cmpFromText(GUIDE_TEXT.replace('990000123', q.number)), 'BR CMPO - ' + q.number + '.pdf');
  const b = calc.cmpBlock(q.cmp);
  assert.deepStrictEqual(b.rows.map(r => [r.label, calc.cmpAmt(r.today), calc.cmpAmt(r.projected), r.payout]), [['Total for all your needs', 'R77,992', 'R170,246', ''], ['Your retirement needs', 'R77,992', 'R170,246', '30 April 2043']]);
  assert.deepStrictEqual(b.lines, ['Date this document was generated 05/11/2026', 'Pay-out values and projections as at 01/12/2026', 'Date your change moment pay-out will be activated 01/12/2026', 'Your current pay-out amount will grow by 5.0% at each policy anniversary', 'Retirement age 65']);
  assert.deepStrictEqual(b.monthly, [['Monthly payments begin', '31 May 2043'], ['First monthly payment', 'R1,128'], ['Yearly increase of the monthly payment', '5.0%'], ['Monthly payments end (10 years)', '30 April 2053']]);
  assert.ok(b.hasProj && b.proj.growth.length === 4 && b.proj.monthly.length === 3);
  assert.ok(/<details class="projf"/.test(app('js/ov-ui.js')) && /<details class="projf"><summary>Year-by-year projections/.test(app('js/ov-present.js')), 'the fold, closed until clicked, on the screen and in the Presentation');
  assert.strictEqual(calc.cmpHeading(s), 'Value of your change moment pay-out - Daniel Marsh');
  const p = policy(s); p.cmp = null; p.quoteNo = '990000700';
  assert.ok(calc.cmpApplies(p) && calc.cmpApplies(q)); assert.strictEqual(calc.cmpMissing(p), 'No change moment pay-out guide on file, and the schedule does not say whether this policy has one (CP 990000700)');          // Studio 3.5.1 (Paul 16:23)
  const ui = app('js/ov-ui.js'); assert.ok(!/<details class="fixq"/.test(ui) && /Your change moment pay-out value<\/th>/.test(ui), 'the grey band; no fold to correct a quote by hand (Studio 3.5.3, item 3)');
  assert.ok(/background: #E4E7EB/.test(app('css/overview.css')), 'a grey header band, as on the guide');
});

test('fault 4: every card opens only through its See more: a click on a check scrolls but never opens it; the FNA on Needs & shortfall has its own See more', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(!/openSet\[next\.owner\.id\] = true/.test(ui), 'goPending never opens a card');
  assert.ok(/seeBtn\('nf:' \+ q\.id\)/.test(ui) && /isOpen\('nf:' \+ q\.id\)/.test(ui), 'the FNA on Needs & shortfall starts closed');
});

test('also checked: a policy\'s household waiting period left out beside an income protector is filled from the newest overview\'s policy block; a household income protector of R0 is an N/A cell, never an empty box', () => {
  const s = marsh(), p = policy(s), h = ofType(p, 'household'); h.waiting = 'N/A';
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', householdWaiting: '1 month' }] }, 'WR Overview - 01.06.25 - (Marsh, Daniel).pdf', '');
  assert.strictEqual(h.waiting, '1 month');
  h.ip.monthly = 0; const row = calc.stdTable(p, s).rows.filter(r => r.type === 'household')[0];
  assert.strictEqual(row.cells.ip.na, true);
});
