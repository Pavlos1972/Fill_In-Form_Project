'use strict';
/* Client Overview Studio 3.0: the final specification (docs/OVERVIEW-STUDIO-SPEC.md, approved by Paul 01/12/2026) on its INVENTED model client Daniel Marsh (spec section 16, tests/fixtures/daniel-marsh.js).
   Each test names the acceptance test of spec section 17 it proves. Step 1: the display standard (section 4), where figures come from (section 5) and the shortfall (7.6). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const OV = { schema: require('../app/js/ov-schema.js'), calc: require('../app/js/ov-calc.js'), store: require('../app/js/ov-store.js'), docs: require('../app/js/ov-docs.js'), check: require('../app/js/ov-check.js') };
const { calc, store, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const marsh = () => DM.build(OV);
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
const change = s => s.blocks.svIncrease.quotes.concat(s.blocks.svReduction.quotes, s.blocks.svChange ? s.blocks.svChange.quotes : []).filter(q => q.number === '120000002')[0];
const line = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('acceptance 3: no R0 on a benefit that is not part of its need, never "Not found" in a figure cell (the benefit map of spec 4.1)', () => {
  const s = marsh(), p = policy(s), hh = line(p, 'household'), death = line(p, 'death'), dread = line(p, 'dread'), debt = line(p, 'debt');
  assert.strictEqual(calc.cellVal(hh, 'life', 'lump'), 'N/A', 'household: no life cover');
  assert.strictEqual(calc.cellVal(hh, 'sev', 'lump'), 'N/A', 'household: no severe illness');
  assert.strictEqual(calc.cellVal(hh, 'lsd', 'lump'), 9000000, 'household: the lump sum disability amount');
  assert.strictEqual(calc.cellVal(death, 'lsd', 'lump'), 'N/A'); assert.strictEqual(calc.cellVal(death, 'ip', 'monthly'), 'N/A'); assert.strictEqual(calc.cellVal(death, 'sev', 'lump'), 'N/A');
  assert.strictEqual(calc.cellVal(dread, 'life', 'lump'), 'N/A'); assert.strictEqual(calc.cellVal(dread, 'sev', 'lump'), 500000);
  assert.strictEqual(calc.cellVal(debt, 'sev', 'lump'), 'N/A');
  assert.strictEqual(calc.waitVal(death), 'N/A'); assert.strictEqual(calc.waitVal(dread), 'N/A'); assert.strictEqual(calc.waitVal(debt), 'N/A', 'a debt with no waiting period printed: N/A'); assert.strictEqual(calc.waitVal(hh), '3 months');
  const child = store.newLine('child', { life: { lump: 500000, monthly: 5000 }, ip: { monthly: 0 } }); assert.strictEqual(calc.cellVal(child, 'ip', 'monthly'), 'N/A', 'R0 printed on a benefit that is not part of the need: N/A'); assert.strictEqual(calc.waitVal(child), 'N/A');
  const real = store.newLine('household', { life: { lump: 800000, monthly: 5000 } }); assert.strictEqual(calc.cellVal(real, 'life', 'lump'), 800000, 'a real amount the document prints is always shown');
  const nf = store.newLine('death', { life: { lump: 'Not found', monthly: null } }); assert.strictEqual(calc.cellVal(nf, 'life', 'lump'), 'Not on document');
  assert.ok(/var v = cellVal\(l, pid, k, x\)/.test(app('js/ov-calc.js')), 'Studio 3.4: the one standard table reads every cell through the one rule');
  ['js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.stdTable\(c, /.test(app(f)) && !/o\.lump !== 'Not found'|L !== 'Not found'/.test(app(f)), f + ' draws the cells through the one rule (Studio 3.4: calc.stdTable)'));
  assert.ok(/calc\.stdTable\(c, state\)/.test(app('js/ov-ui.js')) && /calc\.NOT_ON_DOC/.test(app('js/ov-ui.js')), 'the screen too');
  const T = calc.stdTable(p, s), row = ty => T.rows.filter(r => r.type === ty)[0];
  assert.ok(row('household').cells.life.na && row('household').cells.sev.na && !row('household').cells.lsd.na && row('death').cells.lsd.na && row('death').cells.ip.na && row('dread').cells.life.na && !row('dread').cells.sev.na && row('debt').cells.sev.na, 'Studio 3.4: the standard table marks the same cells N/A');
});

test('acceptance 4: every need line has its ACI, its own ABI, a type (Standalone by default) and the debt bank where the Fact Find has it (spec 4.3)', () => {
  const s = marsh(), p = policy(s);
  assert.deepStrictEqual(p.lines.map(l => calc.abiVal(l, p)), [5, 0, 3, 3], 'each line its own ABI from the document (Studio 3.7, Paul 04/12/2026: a debt\'s 0% as the policy schedule prints it)');
  assert.strictEqual(calc.abiList(p), '5% / 0% / 3% / 3%', 'Studio 3.7 (item 8): the ABI list names each need\'s ABI as the schedule prints it, the debt\'s 0% too');
  const tr = { baseIncrease: 3, lines: [store.newLine('household', { tracker: 2 }), store.newLine('death', { tracker: 0 }), Object.assign(store.newLine('child'), { abi: 1 }), Object.assign(store.newLine('dread'), { abi: 5 }), store.newLine('debt')] };
  assert.deepStrictEqual(tr.lines.map(l => calc.abiVal(l, tr)), [5, 3, 4, 5, 'N/A'], 'Studio 3.4: base increase + tracker; an older ABI below the base is a tracker, the base or more is the whole ABI; a debt N/A');
  const one = { abi: 4, src: { kind: 'schedule' }, st: 'verify', lines: [store.newLine('household'), store.newLine('death')] };
  assert.deepStrictEqual(one.lines.map(l => calc.abiVal(l, one)), [4, 4], 'one ABI for the whole policy: every line shows it');
  const none = { src: { kind: 'quote' }, st: 'verify', lines: [store.newLine('household')] }; assert.strictEqual(calc.abiVal(none.lines[0], none), 'Not on document');
  assert.deepStrictEqual(p.lines.map(l => calc.accText(l)), ['Standalone', 'Accelerated', 'Standalone', 'Standalone'], 'Standalone unless the document says accelerated');
  assert.strictEqual(line(p, 'death').accelerated, null, 'the saved file is not rewritten (decision c)');
  assert.ok(/data-aci="' \+ c\.id/.test(app('js/ov-ui.js')) && /content: t\(T\.aci \|\| calc\.NOT_ON_DOC\)/.test(app('js/ov-pdf.js')) && /T\.aci \? '<span class="a aci"/.test(app('js/ov-present.js')) && calc.stdTable(p, s).aci === calc.fmtAci(p), 'a policy\'s lines show its ACI too (Studio 3.4: one merged cell of the standard table), on the screen, in the PDF and in the Presentation');
  const q = OV.docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '130000001', date: '20/11/2026', lines: [{ type: 'debt', debt: '', bank: '', life: { lump: 1100000, monthly: 11500 } }] }, 'q.pdf').quote;
  line(q, 'debt').debt = ''; line(q, 'debt').bank = ''; check.fillDebtNames(s);
  assert.deepStrictEqual([line(q, 'debt').debt, line(q, 'debt').bank], ['House - Oakview', 'Nedbank'], 'the debt name and bank from the matching Fact Find debt, when the document lacks them');
  assert.strictEqual(line(q, 'debt').via.bank, 'from the Fact Find');
});

test('acceptance 5: terms and insurer names follow spec 4.2 (same words everywhere, whatever the document says)', () => {
  const s = marsh(), p = policy(s), t = ty => calc.termText(line(p, ty), p, s);
  assert.deepStrictEqual([t('household'), t('debt'), t('death'), t('dread')], ['To age 65', '230 months', 'On death', 'Whole of life']);
  assert.strictEqual(calc.termText(store.newLine('debt', { term: '15 years' }), p, s), '180 months');
  assert.strictEqual(calc.termText(store.newLine('child', { term: 'to age 21' }), p, s), 'To age 21');
  assert.strictEqual(calc.termText(store.newLine('death', { term: 'On my death' }), p, s), 'On death');
  [['NinetyOne', 'Ninety One'], ['Stanlib', 'STANLIB'], ['Alex Forbes', 'Alexander Forbes'], ['Brightrock', 'BrightRock'], ['DISCOVERY HEALTH', 'Discovery Health'], ['Allan Gray Ltd', 'Allan Gray']].forEach(x => assert.strictEqual(calc.tradeName(x[0]), x[1]));
  assert.strictEqual(calc.policyRef({ insurer: 'Brightrock Life', policyNo: '700000001' }), 'BrightRock 700000001', 'always with the number');
  assert.ok(/tt = termText\(l, x, state\)/.test(app('js/ov-calc.js')) && calc.stdTable(p, s).rows.filter(r => r.type === 'debt')[0].term === '230 months', 'Studio 3.4: the standard table carries the standard term');
  assert.ok(/inpShowR?\(p \+ '\.term', 'text', 'term', r\.term\)/.test(app('js/ov-ui.js')) && /content: t\(r\.term\)/.test(app('js/ov-pdf.js')) && /: esc\(r\.term\), 'l term'\)/.test(app('js/ov-present.js')), 'the screen, the PDF and the Presentation print the standard term');
  assert.ok(!/'On my death'/.test(app('js/ov-schema.js')) || calc.termText(store.newLine('death'), p, s) === 'On death');
});

test('acceptance 6: every figure has a source and a date; the newest dated source wins (the RA uses the Fact Find\'s R410,000, not the 2024 statement) and one check names both (spec 5.2)', () => {
  const s = marsh(), ra = calc.retirementFunds(s).filter(f => f.type === 'RA')[0];
  assert.deepStrictEqual([ra.provider, ra.value, ra.date, ra.source.kind], ['Allan Gray', 410000, '20/11/2026', 'factfind']);
  const lines = check.run(s, { ran: true }).problems.filter(p => p.id === 'source.older').map(p => p.message);
  assert.deepStrictEqual(lines, ['Value: Statement 18/04/2024 R300,000.00 is older than Fact Find 20/11/2026 R410,000.00 - Fact Find used.']);
  const tf = calc.discretionary(s).filter(i => i.provider === 'Coronation')[0];
  assert.deepStrictEqual([tf.gross, tf.valueDate, tf.valueSource.kind], [96000, '22/10/2026', 'schedule'], 'the two agree: the statement is shown as the source');
  const pf = calc.retirementFunds(s).filter(f => f.type === 'Provident')[0]; assert.deepStrictEqual([pf.value, pf.date], [210000, '31/08/2025']);
  /* a newer statement beats an older Fact Find figure, and the check says so; a same-day tie goes to the document */
  const n = marsh(), it = n.blocks.investments.items.filter(i => i.provider === 'Satrix')[0];
  OV.docs.applyInvestment(n, it, { valueDate: '24/11/2026', gross: 41000 }, 'Satrix - 24.11.26.pdf');
  assert.strictEqual(it.gross, 41000); assert.ok(check.run(n, { ran: true }).problems.some(p => p.id === 'source.older' && /Fact Find 20\/11\/2026 R38,000\.00 is older than Statement 24\/11\/2026 R41,000\.00 - Statement used/.test(p.message)));
  OV.docs.applyInvestment(n, it, { valueDate: '20/11/2026', gross: 39000 }, 'Satrix - 20.11.26.pdf'); assert.strictEqual(it.gross, 39000, 'same date: the document wins');
  /* the Fact Find read again later (newer) beats the statement */
  const back = store.fromJSON(store.toJSON(s)); assert.strictEqual(calc.retirementFunds(back).filter(f => f.type === 'RA')[0].value, 410000, 'kept through Save and Open');
});

test('acceptance 7: every document read is applied to its row (policy number, start date, value, value date, rate)', () => {
  const s = marsh(), inv = calc.discretionary(s), ra = calc.retirementFunds(s);
  assert.deepStrictEqual(inv.map(i => [i.policyNo, i.startDate]), [['500002', '05/05/2023'], ['500003', '02/02/2021']]);
  assert.deepStrictEqual([inv[1].returnRate, inv[1].returnBasis], [8.1, 'p.a. (IRR to 30/09/2026)']);
  assert.deepStrictEqual(ra.map(f => [f.policyNo, f.startDate]), [['500001', '01/06/2015'], ['500004', '01/07/2020']], 'the RA statement is applied even though its value lost to the newer Fact Find figure');
  assert.deepStrictEqual([policy(s).policyNo, policy(s).doc], ['700000001', '01/05/2023']);
});

test('acceptance 12 (the maths): the shortfall is worked from the FNA shown and never counts personal risk policies; the fund values reduce life cover only (Paul, answer b)', () => {
  const s = marsh(), sf = calc.shortfall(s);
  assert.ok(sf.has && sf.last, 'no 2026 FNA: the last FNA (2025) is the need'); assert.strictEqual(sf.quote.number, '110000001');
  assert.deepStrictEqual(sf.fna, { life: 10150000, sev: 1500000, lsd: 13150000, ip: 60000 });
  assert.strictEqual(sf.pi.gross, 134000, 'investments: the TFSA and the unit trust'); assert.strictEqual(sf.rf.value, 620000, 'retirement funds: the RA (R410,000) and the provident fund (R210,000)');
  assert.deepStrictEqual(sf.cover, { life: 5800000 + 134000 + 620000, sev: 0, lsd: 0, ip: 110000 }, 'group benefits + investments + retirement funds; the funds against life cover only');
  assert.deepStrictEqual(sf.short, { life: 10150000 - 6554000, sev: 1500000, lsd: 13150000, ip: 0 });
  const before = JSON.stringify(sf.short); policy(s).lines.push(store.newLine('other', { label: 'Cover', life: { lump: 2000000, monthly: null } }));
  assert.strictEqual(JSON.stringify(calc.shortfall(s).short), before, 'a personal risk policy changes nothing');
  const q = store.addQuote(s, 'svfna'); q.number = '130000002'; q.date = '20/11/2026'; q.lines = [store.newLine('death', { life: { lump: 4000000, monthly: 0 } })];
  assert.strictEqual(calc.shortfall(s).quote, q, 'a servicing FNA of this review counts as this year\'s FNA'); assert.strictEqual(calc.shortfall(s).last, false);
});

test('spec 4.4 (Studio 3.3, item 1: the totals are ALWAYS the lines added up): a printed total that differs from the lines by more than R1 is only a check', () => {
  const s = marsh(), q = change(s);
  assert.deepStrictEqual(calc.shownTotals(q).lsd, { lump: 12900000, monthly: 82000 });
  q.printedTotals.life.lump = 7000000; assert.strictEqual(calc.shownTotals(q).life.lump, calc.totals(q).life.lump, 'the lines added up are what is displayed (Studio 3.3)');
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'totals.printed' && /R7,000,000/.test(p.message)));
  assert.ok(/var t = shownTotals\(x\)(?:, inc = incomeTotals\(x, t\))?;[\s\S]{0,5000}return \{ (?:show: show, (?:retrCol: pol, ncol: pol \? 11 : 10, |pol: pol, retrCol: retrCol, ncol: retrCol \? 11 : 10, )?extras: extrasLine\(x(?:, placed)?\), )?cols: STD_COLS/.test(app('js/ov-calc.js')), 'Studio 3.4: the standard table takes its totals from shownTotals');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/T\.totals\[0\]/.test(app(f)) && /T\.totals\[1\]/.test(app(f)), f + ' draws the standard table\'s totals'));
});

test('Astute R0 for a group benefit is "Not supplied", never no cover (spec 4.1), also on an empty box', () => {
  const s = marsh(), g = s.blocks.group.items.filter(x => x.kind === 'risk')[0];
  OV.docs.applyAstuteGroup(s, { reportDate: '25/11/2026', group: [{ provider: 'Northwind Ltd', kind: 'risk', sev: { amount: 0 }, life: { amount: 0 } }] }, 'astute.pdf', '25/11/2026');
  assert.deepStrictEqual(g.astuteZero.list.sort(), ['life', 'sev']); assert.strictEqual(g.life.amount, 5800000, 'the latest amount on file stays'); assert.strictEqual(g.sev.amount, null, 'nothing is written as cover');
});

test('the provident fund\'s contributions come from the payslip: the statement\'s words are kept as the source; a payslip that disagrees with them is one check (spec 7.4)', () => {
  const s = marsh(), pf = calc.retirementFunds(s).filter(f => f.type === 'Provident')[0];
  assert.deepStrictEqual([pf.employee, pf.employer, pf.words], [null, null, 'Statement: EE 0.00% ER 3.450%'], 'no payslip: both wait for the POI');
  assert.strictEqual(calc.fundTotals(s).poiNeeded, true);
  pf.item.employee = 800; pf.item.employer = 1200;
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'fund.contrib' && /EE 0\.00%; the payslip shows R800\.00 p\.m\. employee/.test(p.message)));
});

/* ---------- Step 2: the menu, the top bar, one page layout (spec sections 2, 3, 7 and 11) ---------- */
test('acceptance 1: the menu is exactly the entries of spec section 2, in three groups, Business only when there is one; no quote-kind sub-lists, no legend, no History fold', () => {
  const sc = OV.schema;
  assert.deepStrictEqual(sc.PAGES.map(p => p.group + ':' + p.title), ['now:Personal risk policies', 'now:Group risk benefits', 'now:Investments', 'now:Retirement and pension / provident funds', 'now:Medical aid, will & short-term', 'review:Needs & shortfall' /* Studio 3.9 (Paul's choice A) */, 'review:Servicing quotes', 'review:New policy quotes', 'review:Investments & goals', 'biz:Business cover']);
  assert.deepStrictEqual(sc.MENU_GROUPS.map(g => g.title), ['Where the client is now', 'This review', 'Business']);
  const ui = app('js/ov-ui.js');
  assert.ok(/schema\.MENU_GROUPS\.forEach/.test(ui) && /function menuPages\(\) \{ return schema\.PAGES\.filter\(function \(p\) \{ return p\.id !== BIZ \|\| calc\.business\(state\)\.shown; \}\); \}/.test(ui), 'the menu is drawn from the one list; Business only for a business');
  assert.ok(!/class="legend"/.test(ui) && !/navhist/.test(ui) && !/navsub/.test(ui) && !/Counter offers <small>/.test(ui), 'no legend, no History fold, no sub-lists, no Counter offers entry');
  ['svIncrease', 'svFna', 'svReduction'].forEach(b => assert.strictEqual(sc.pageOfBlock(b), 'review:servicing')); ['fna', 'shortfallQuote', 'reduced', 'comparative'].forEach(b => assert.strictEqual(sc.pageOfBlock(b), 'review:new'));
  assert.strictEqual(sc.pageOfBlock('shortfall'), 'now:needs'); assert.strictEqual(sc.pageOfBlock('proposed'), 'review:goals');
  const html = app('overview.html'), bar = html.slice(html.indexOf('<div class="actions">'), html.indexOf('<input type="file" id="fileIn"'));
  const ids = [...bar.matchAll(/id="(btn[A-Za-z]+|otherForms|moreMenu)"/g)].map(m => m[1]);
  assert.deepStrictEqual(ids, ['btnNew', 'btnOpen', 'btnSave', 'btnReadFolder', 'otherForms', 'moreMenu', 'btnSaveAs', 'btnReview', 'btnHistory', 'btnFolders', 'btnSettings', 'btnReread' /* Studio 3.9.2 */, 'btnCheck', 'btnLoad', 'btnPreview', 'btnPdf', 'btnPresent'], 'the top bar of spec 2, the More menu with today\'s housekeeping');
  assert.ok(/id="btnLoad" hidden/.test(bar), 'the old Fill from Fact Find is not on the bar (the Fact Find is linked, section 13)');
});

test('acceptance 2 (the layout): every page has its title, one grey line, its table with a Total row where it has amounts, See more on each row, + Add and an empty line', () => {
  const ui = app('js/ov-ui.js');
  ['policiesBlock', 'groupBlock', 'investmentsBlock', 'retireHTML', 'otherBlock', 'needsHTML', 'servicingPage', 'newPage', 'goalsPage'].forEach(f => { const i = ui.indexOf('function ' + f + '('); assert.ok(i > 0 && /pnote\(/.test(ui.slice(i, ui.indexOf('\n  }\n', i))), f + ' starts with the one grey line'); });
  ['No personal risk policies in place.', 'No group benefits in place.', 'No personal investments in place.', 'No retirement funds in place.', 'No FNA on file.', 'No servicing quotes this review.', 'No new policy quotes this review.'].forEach(t => assert.ok(ui.indexOf(t) > 0, t));
  ['policyTots', 'invTots'].forEach(f => assert.ok(/'<tr class="tot grand"(?: data-totcov="1")?><td(?: colspan="2")?>(?:Total<\/td>|' \+ \(biz \? 'Total business cover' : (?:'Total(?: covers)?'|calc\.TOTAL_COVERS)\) \+ '<\/td>)/.test(ui.slice(ui.indexOf('function ' + f + '('), ui.indexOf('function ' + f + '(') + 1800)), f + ': one Total row'));
  assert.ok(!/class="blue"/.test(ui.slice(ui.indexOf('function policiesBlock('), ui.indexOf('function goalsPage('))), 'no blue help boxes on the pages');
});

test('acceptance 8: the group page has the five benefit rows (one line per scheme), no investments, no provident fund', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/var GROUP_ROWS = \[\['life', 'Group life cover'\], \['sev', 'Severe illness'\], \['lsd', 'Lump sum disability'\], \['ip', 'Income disability \(p\.m\.\)'\], \['funeral', 'Funeral cover'\]\];/.test(ui));
  assert.ok(/<th>Benefit<\/th><th>Provider<\/th><th>Amount<\/th><th>Ends at<\/th><th>Waiting period<\/th><th>Source and date<\/th>/.test(ui));
  const g = ui.slice(ui.indexOf('function groupCell('), ui.indexOf('function groupFlag('));
  assert.ok(!/Personal investments|personalInvestments|pension|provident/.test(g), 'nothing about investments or funds on the group page');
  assert.ok(/Group figures are the latest we have \(statement ' \+ g\.statementDate \+ '\)\. Ask the employer for a current statement\./.test(ui), 'the one amber line');
  assert.ok(/Not supplied/.test(g), 'Astute R0 is "Not supplied"');
});

test('acceptance 9: Retirement funds holds the RA and the provident fund; Investments holds the TFSA and the unit trust only (with the spec\'s columns)', () => {
  const s = marsh();
  assert.deepStrictEqual(calc.retirementFunds(s).map(f => f.type + ' ' + f.provider), ['RA Allan Gray', 'Provident Northwind Provident Fund']);
  assert.deepStrictEqual(calc.discretionary(s).map(i => i.provider), ['Coronation', 'Satrix']);
  const ui = app('js/ov-ui.js');
  assert.ok(/<th>Investment<\/th><th>Policy number<\/th><th>Start date<\/th><th>Value<\/th><th>Value date and source<\/th><th>Contribution p\.m\.<\/th><th>Rate of return<\/th>/.test(ui));
  assert.ok(/<th>Fund<\/th><th>Type<\/th><th>Policy number<\/th><th>Start date<\/th><th>Value<\/th><th>Value date and source<\/th><th>Employee contribution p\.m\.<\/th><th>Employer contribution p\.m\.<\/th><th>Rate of return<\/th>/.test(ui));
  assert.ok(/>POI needed</.test(ui) && /Through employer/.test(ui), 'no payslip: the amber chip; an employer fund says Through employer');
  const ra = calc.retirementFunds(s)[0]; assert.strictEqual(ra.employer, 'N/A', 'an RA has no employer');
});

test('acceptance 11 (Investments & goals): an earlier year\'s investment quote is History, never shown; a goal report not asked for says so', () => {
  const s = marsh();
  assert.strictEqual(s.blocks.proposed.items.filter(i => i.quote === 'TF-2025-01').length, 1, 'the 2025 tax-free quote is kept in the file');
  assert.deepStrictEqual(calc.shownProposed(s).map(i => i.quote), [], 'and never shown');
  assert.strictEqual(calc.goalLine ? calc.goalLine(s, { requested: false }) : (/Client did not request one at this time\./.test(app('js/ov-ui.js')) ? 'Client did not request one at this time.' : ''), 'Client did not request one at this time.');          // Studio 3.10 (item 12): one line, calc.goalLine
  assert.strictEqual(check.run(s, { ran: true }).dots.proposed !== 'amber', true, 'a History item holds no dot');
});

/* ---------- Step 3: the quote block, Servicing quotes and New policy quotes (spec sections 8, 9, 10) ---------- */
const settled = () => { const s = marsh(); check.settleAll(s); return s; };
test('acceptance 10: the Servicing change is detected from its lines (the file name said Serv Increase); What changes lists the added and the removed debt; the totals equal the printed totals', () => {
  const s = settled(), q = s.blocks.svChange.quotes[0];
  assert.ok(q && q.number === '120000002', 'the quote moved to the Servicing change block'); assert.strictEqual(q.kind, 'svchange'); assert.strictEqual(q.nameKind, 'svincrease', 'the file name\'s guess is kept for the check');
  assert.deepStrictEqual(calc.servicingChanges(s, q).sentences.map(x => x.text), ['Adds debt House - Riverside R3,900,000.00 (240 months).', 'Removes debt House - Oakview R1,100,000.00.']);
  const t = calc.shownTotals(q); assert.deepStrictEqual([t.life.lump, t.sev.lump, t.lsd.lump, t.lsd.monthly, t.ip.monthly], [6900000, 500000, 12900000, 82000, 50000]);
  const msgs = check.run(s, { ran: true }).problems.filter(p => p.block === 'svChange').map(p => p.message);
  assert.ok(msgs.includes('The file name says straight increase; its lines add AND remove lines, so it is shown as Servicing change.'));
  assert.ok(msgs.includes('Debt House - Oakview is in the Fact Find, not in this quote - was it replaced?'));
  assert.ok(!check.run(s, { ran: true }).problems.some(p => p.id === 'totals.printed' && p.block === 'svChange'), 'the printed totals agree with the lines');
  const pol = policy(s); pol.lines.filter(l => l.type === 'debt')[0].removed = true; const k = calc.linesKind(s, q); assert.strictEqual(k, 'svincrease', 'only adds: a straight increase');
});

test('spec 8: every quote is one block with the nine parts in order; the heading reads "<Insurer> <kind> <number> · <date> · R<premium> p.m."', () => {
  const s = settled(), q = s.blocks.svChange.quotes[0];
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.ok(/^BrightRock Servicing change (CP )?120000002 · 05\/11\/2026 · (on BrightRock policy \d+ · )?R6,120\.00 p\.m\.$/.test(calc.quoteHeading(q, s)), calc.quoteHeading(q, s));          // Studio 3.5.5: CP and the policy it is on
  assert.deepStrictEqual(['svfna', 'svshortfall', 'svreduced', 'svincrease', 'svreduction', 'svchange', 'fna', 'shortfall', 'reduced', 'comparative'].map(k => calc.KIND_LABEL[k]), ['Servicing FNA', 'Servicing shortfall', 'Servicing reduced', 'Straight increase', 'Straight reduction', 'Servicing change', 'FNA', 'Shortfall', 'Reduced', 'Comparative']);
  const ui = app('js/ov-ui.js'), card = ui.slice(ui.indexOf('function quoteCard('), ui.indexOf('\n  }\n', ui.indexOf('function quoteCard(')));
  const order = ['class="kchip"', 'calc.quoteHeading(q', 'class="onpol"', 'class="qdet"', 'linesTable(p, q, false)', 'payout', 'Compared with what you have now', 'svChangesHTML(q)', '<h4>Decision</h4>'].map(x => card.lastIndexOf(x));
  assert.ok(order.every(i => i > 0), 'all nine parts are there'); assert.ok(card.indexOf("'<p class=\"qdet\">'") < card.indexOf("linesTable(p, q, false)") && card.indexOf("linesTable(p, q, false)") < card.indexOf(") + payout +") /* Studio 3.9.1: a servicing quote's own Loadings and exclusions between its lines and its pay-out */ && card.indexOf('<h4>Decision</h4>') > card.indexOf('svChangesHTML(q)'), 'in the order of spec 8');
  assert.ok(/payoutBlock\(q, p\)/.test(card) && /calc\.cmpMissing\(o\)/.test(ui), 'a BrightRock quote with no CMPO guide says so (Studio 3.5: "Change moment pay-out guide not on file (CP ...)")');
});

test('spec 6 and Paul\'s answer g: the pending banner says "signed <date>" once the adviser typed it; one new optional key, signedDate', () => {
  const s = settled(), q = s.blocks.svChange.quotes[0], pol = policy(s);
  Object.assign(q, { status: 'accepted', uw: 'standard', startDate: '01/02/2027' });
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.strictEqual(calc.pendingChange(s, pol).text, 'Accepted change: from 01/02/2027 this policy becomes R6,120.00 p.m. (Servicing quote · CP 120000002). The new schedule replaces these lines when it arrives.');
  q.signedDate = '10/11/2026';
  assert.strictEqual(calc.pendingChange(s, pol).text, 'Accepted change: from 01/02/2027 this policy becomes R6,120.00 p.m. (Servicing quote · CP 120000002, signed 10/11/2026). The new schedule replaces these lines when it arrives.');
  assert.strictEqual(store.fromJSON(store.toJSON(s)).blocks.svChange.quotes[0].signedDate, '10/11/2026', 'kept through Save and Open');
  assert.ok(/lab\('Signed on', inp\(p \+ '\.signedDate', 'date'\)\)/.test(app('js/ov-ui.js')), 'the Signed on box under the decision');
});

test('spec 9 and 10: Servicing quotes are grouped by policy, only the newest of a kind on a policy, never History; New policy quotes in the order FNA, Shortfall, Reduced, Comparative; a shortfall quote only with group risk or investments', () => {
  const s = settled(), ui = app('js/ov-ui.js');
  assert.deepStrictEqual(calc.shownQuotes(s, 'svIncrease').map(q => q.number), [], 'the 2025 servicing quote is History');
  assert.ok(/NB_IDS = \['fna', 'shortfallQuote', 'reduced', 'comparative'\]/.test(ui));
  assert.ok(/class="secth">' \+ esc\(e\.label\)/.test(ui), 'a sub-heading per policy');
  assert.ok(/canSf = calc\.hasGroupRisk\(state\) \|\| calc\.discretionary\(state\)\.length > 0 \|\| calc\.retirementFunds\(state\)\.length > 0/.test(ui));
});

/* ---------- Step 4: the Fact Find link and the information flow (spec 13), loading (spec 14) ---------- */
test('acceptance 13: Update Fact Find lists the RA and the policy differences and changes nothing until Accept; only boxes that exist are written, the rest is one dated note line (Paul, answer e)', () => {
  const s = settled(), ffText = JSON.stringify(DM.FF), ups = store.ffUpdates(s, ffText);
  assert.ok(ups.some(u => /^Allan Gray RA: policy number 500001; start 01\/06\/2015/.test(u.text)), 'the RA');
  assert.ok(ups.some(u => /^BrightRock 700000001: policy number 700000001; product Personal Cover; start 01\/05\/2023; life cover R4,100,000/.test(u.text)), 'the policy');
  assert.strictEqual(JSON.stringify(DM.FF), ffText, 'listing changes nothing');
  const noMod = t => t.replace(/"modified":"[^"]*"/, '"modified":""'); assert.strictEqual(noMod(store.applyFfUpdates(ffText, ups, [])), noMod(store.applyFfUpdates(ffText, ups, [])), 'nothing ticked (two calls a millisecond apart may stamp a different save time)');
  const none = JSON.parse(store.applyFfUpdates(ffText, ups, [])); delete none.modified; assert.deepStrictEqual(none, JSON.parse(ffText), 'nothing changes until something is ticked and Accept is clicked');
  const all = JSON.parse(store.applyFfUpdates(ffText, ups, ups.map(u => u.id)));
  assert.ok(/^From Overview \d\d\/\d\d\/\d{4}: Allan Gray RA - policy number 500001; start 01\/06\/2015 \(Statement 18\/04\/2024\)\.$/m.test(all.f.n_retire.v), 'a dated note line in the Retirement funding notes box');
  assert.deepStrictEqual(all.f.ps_risk, { v: 'Policy Schedules saved in Client File', st: 'verify' }, 'the schedules box of our policies');
  const before = Object.keys(JSON.parse(ffText).f).sort(), after = Object.keys(all.f).filter(k => before.indexOf(k) < 0).sort();
  assert.deepStrictEqual(after, ['n_cover', 'n_inv', 'n_retire', 'ps_risk'], 'only existing Fact Find boxes (no new id)');
  const ffIds = require('../app/js/schema.js').fieldsById; after.forEach(k => assert.ok(ffIds[k], k + ' is a Fact Find id'));
  /* a newer statement value is a box update, marked to verify */
  const n = settled(), it = n.blocks.investments.items.filter(i => i.provider === 'Satrix')[0];
  OV.docs.applyInvestment(n, it, { valueDate: '24/11/2026', gross: 41000 }, 'Satrix - 24.11.26.pdf');
  const u2 = store.ffUpdates(n, ffText).filter(u => u.kind === 'box' && u.list === 'inv' && u.col === 'val')[0];
  assert.ok(u2 && /Satrix Unit trust value R38,000\.00 → statement 24\/11\/2026 R41,000\.00/.test(u2.text), u2 && u2.text);
  const w = JSON.parse(store.applyFfUpdates(ffText, [u2], [u2.id])); assert.deepStrictEqual([w.l.inv[1].d.val, w.l.inv[1].st], ['R 41 000.00', 'verify']);
});

test('acceptance 13 (the link): Other forms open THIS client: the Fact Find with ?from=studio and the whole file, the applications with ?from=factfind; the Fact Find asks first when another client is open', () => {
  const HF = require('../app/js/handover.js'), mem = {}, win = { localStorage: { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } }, location: { search: '?from=studio' } };
  assert.ok(HF.sendFull(JSON.stringify(DM.FF), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json', win));
  const r = HF.peekFull(win); assert.deepStrictEqual([r.who.fname, r.who.sname, JSON.parse(r.text).f.dob.v], ['Daniel', 'Marsh', '14/03/1979'], 'the whole Fact Find file, as the Studio read it');
  assert.ok(HF.wantsStudio(win));
  const ui = app('js/ov-ui.js'), ffui = app('js/ui.js');
  assert.ok(/a\.setAttribute\('href', on \? 'index\.html\?from=studio' : 'index\.html'\)/.test(ui) && /\? '\?from=factfind' : ''/.test(ui));
  assert.ok(/Open ' \+ esc\(fromWho\) \+ '\\u2019s Fact Find instead of ' \+ esc\(otherWho\) \+ '\? \(your open one is saved first\)/.test(ffui), 'the Fact Find\'s question, in the spec\'s words');
  assert.ok(/return saveJson\(\); \}\)\.then\(function \(\) \{ if \(dirty\)/.test(ffui), 'the open one is saved first; when it cannot be saved the other is not opened');
  assert.ok(/Fact Find ' \+ esc\(d \|\| ''\) \+ ' linked/.test(ui) && /Link Fact Find&hellip;/.test(ui), 'the header says the Fact Find is linked, or offers the one click');
  assert.ok(/FU\.factFindFile\(\{ kind: 'factfind', sname: state\.header\.sname, fname: state\.header\.fname \}, !!ask\)/.test(ui) && /linkFactFind\(false\)/.test(ui), 'linked by itself when the folders are allowed (ask false), else one click (Paul, answer f)');
});

test('spec 14 and Paul\'s answer i: earlier-year documents and History quotes are listed only in the Load window\'s folded "Not used (earlier years)" list, each History quote with Back to this review', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/<details class="pknotused"><summary>Not used \(earlier years\) \(' \+ nUsed \+ '\)<\/summary>/.test(ui));
  assert.ok(/data-revive="' \+ esc\(x\.block\) \+ '\|' \+ esc\(x\.q\.id\) \+ '">Back to this review<\/button>/.test(ui));
  assert.ok(/\/\^\(older year\|no year found\)\//.test(ui), 'only an earlier year moves there (a newer date in the same year stays in the list)');
  const s = settled(); assert.deepStrictEqual(calc.historyList(s).map(x => x.q.number), ['110000009'], 'the 2025 servicing quote is the History Daniel has');
});
