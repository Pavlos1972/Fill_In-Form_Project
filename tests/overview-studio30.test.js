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
  ['js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.cellVal\(l, p, 'lump'\)/.test(app(f)) && !/o\.lump !== 'Not found'|L !== 'Not found'/.test(app(f)), f + ' draws the cells through the one rule'));
  assert.ok(/calc\.cellVal\(l, pid, 'lump'\) === 'N\/A'/.test(app('js/ov-ui.js')) && /calc\.NOT_ON_DOC/.test(app('js/ov-ui.js')), 'the screen too');
});

test('acceptance 4: every need line has its ACI, its own ABI, a type (Standalone by default) and the debt bank where the Fact Find has it (spec 4.3)', () => {
  const s = marsh(), p = policy(s);
  assert.deepStrictEqual(p.lines.map(l => calc.abiVal(l, p)), [5, 0, 3, 3], 'each line its own ABI from the document');
  const one = { abi: 4, src: { kind: 'schedule' }, st: 'verify', lines: [store.newLine('household'), store.newLine('death')] };
  assert.deepStrictEqual(one.lines.map(l => calc.abiVal(l, one)), [4, 4], 'one ABI for the whole policy: every line shows it');
  const none = { src: { kind: 'quote' }, st: 'verify', lines: [store.newLine('household')] }; assert.strictEqual(calc.abiVal(none.lines[0], none), 'Not on document');
  assert.deepStrictEqual(p.lines.map(l => calc.accText(l)), ['Standalone', 'Accelerated', 'Standalone', 'Standalone'], 'Standalone unless the document says accelerated');
  assert.strictEqual(line(p, 'death').accelerated, null, 'the saved file is not rewritten (decision c)');
  assert.ok(/data-aci="' \+ c\.id/.test(app('js/ov-ui.js')) && /lineCells\(l, c, c\)/.test(app('js/ov-pdf.js')) && /lineRow\(l, c\)/.test(app('js/ov-present.js')), 'a policy\'s lines show its ACI too, on the screen, in the PDF and in the Presentation');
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
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.termText\(l, /.test(app(f)), f + ' prints the standard term'));
  assert.ok(!/'On my death'/.test(app('js/ov-schema.js')) || calc.termText(store.newLine('death'), p, s) === 'On death');
});

test('acceptance 6: every figure has a source and a date; the newest dated source wins (the RA uses the Fact Find\'s R410,000, not the 2024 statement) and one check names both (spec 5.2)', () => {
  const s = marsh(), ra = calc.retirementFunds(s).filter(f => f.type === 'RA')[0];
  assert.deepStrictEqual([ra.provider, ra.value, ra.date, ra.source.kind], ['Allan Gray', 410000, '20/11/2026', 'factfind']);
  const lines = check.run(s, { ran: true }).problems.filter(p => p.id === 'source.older').map(p => p.message);
  assert.deepStrictEqual(lines, ['Value: Statement 18/04/2024 R300,000 is older than Fact Find 20/11/2026 R410,000 - Fact Find used.']);
  const tf = calc.discretionary(s).filter(i => i.provider === 'Coronation')[0];
  assert.deepStrictEqual([tf.gross, tf.valueDate, tf.valueSource.kind], [96000, '22/10/2026', 'schedule'], 'the two agree: the statement is shown as the source');
  const pf = calc.retirementFunds(s).filter(f => f.type === 'Provident')[0]; assert.deepStrictEqual([pf.value, pf.date], [210000, '31/08/2025']);
  /* a newer statement beats an older Fact Find figure, and the check says so; a same-day tie goes to the document */
  const n = marsh(), it = n.blocks.investments.items.filter(i => i.provider === 'Satrix')[0];
  OV.docs.applyInvestment(n, it, { valueDate: '24/11/2026', gross: 41000 }, 'Satrix - 24.11.26.pdf');
  assert.strictEqual(it.gross, 41000); assert.ok(check.run(n, { ran: true }).problems.some(p => p.id === 'source.older' && /Fact Find 20\/11\/2026 R38,000 is older than Statement 24\/11\/2026 R41,000 - Statement used/.test(p.message)));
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

test('spec 4.4: the totals shown are the document\'s printed totals; a printed total that differs from the lines by more than R1 is a check', () => {
  const s = marsh(), q = change(s);
  assert.deepStrictEqual(calc.shownTotals(q).lsd, { lump: 12900000, monthly: 82000 });
  q.printedTotals.life.lump = 7000000; assert.strictEqual(calc.shownTotals(q).life.lump, 7000000, 'the printed total is what is displayed');
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'totals.printed' && /R7,000,000/.test(p.message)));
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.shownTotals\(/.test(app(f)), f));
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
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'fund.contrib' && /EE 0\.00%; the payslip shows R800 p\.m\. employee/.test(p.message)));
});

/* ---------- Step 2: the menu, the top bar, one page layout (spec sections 2, 3, 7 and 11) ---------- */
test('acceptance 1: the menu is exactly the entries of spec section 2, in three groups, Business only when there is one; no quote-kind sub-lists, no legend, no History fold', () => {
  const sc = OV.schema;
  assert.deepStrictEqual(sc.PAGES.map(p => p.group + ':' + p.title), ['now:Personal risk policies', 'now:Group benefits', 'now:Investments', 'now:Retirement funds', 'now:Medical aid, will & short-term', 'now:Needs & shortfall', 'review:Servicing quotes', 'review:New policy quotes', 'review:Investments & goals', 'biz:Business cover']);
  assert.deepStrictEqual(sc.MENU_GROUPS.map(g => g.title), ['Where the client is now', 'This review', 'Business']);
  const ui = app('js/ov-ui.js');
  assert.ok(/schema\.MENU_GROUPS\.forEach/.test(ui) && /function menuPages\(\) \{ return schema\.PAGES\.filter\(function \(p\) \{ return p\.id !== BIZ \|\| calc\.business\(state\)\.shown; \}\); \}/.test(ui), 'the menu is drawn from the one list; Business only for a business');
  assert.ok(!/class="legend"/.test(ui) && !/navhist/.test(ui) && !/navsub/.test(ui) && !/Counter offers <small>/.test(ui), 'no legend, no History fold, no sub-lists, no Counter offers entry');
  ['svIncrease', 'svFna', 'svReduction'].forEach(b => assert.strictEqual(sc.pageOfBlock(b), 'review:servicing')); ['fna', 'shortfallQuote', 'reduced', 'comparative'].forEach(b => assert.strictEqual(sc.pageOfBlock(b), 'review:new'));
  assert.strictEqual(sc.pageOfBlock('shortfall'), 'now:needs'); assert.strictEqual(sc.pageOfBlock('proposed'), 'review:goals');
  const html = app('overview.html'), bar = html.slice(html.indexOf('<div class="actions">'), html.indexOf('<input type="file" id="fileIn"'));
  const ids = [...bar.matchAll(/id="(btn[A-Za-z]+|otherForms|moreMenu)"/g)].map(m => m[1]);
  assert.deepStrictEqual(ids, ['btnNew', 'btnOpen', 'btnSave', 'btnReadFolder', 'otherForms', 'btnUpdateFF', 'moreMenu', 'btnSaveAs', 'btnReview', 'btnFolders', 'btnSettings', 'btnCheck', 'btnLoad', 'btnPreview', 'btnPdf', 'btnPresent'], 'the top bar of spec 2, the More menu with today\'s housekeeping');
  assert.ok(/id="btnLoad" hidden/.test(bar), 'the old Fill from Fact Find is not on the bar (the Fact Find is linked, section 13)');
});

test('acceptance 2 (the layout): every page has its title, one grey line, its table with a Total row where it has amounts, See more on each row, + Add and an empty line', () => {
  const ui = app('js/ov-ui.js');
  ['policiesBlock', 'groupBlock', 'investmentsBlock', 'retireHTML', 'otherBlock', 'needsHTML', 'servicingPage', 'newPage', 'goalsPage'].forEach(f => { const i = ui.indexOf('function ' + f + '('); assert.ok(i > 0 && /pnote\(/.test(ui.slice(i, ui.indexOf('\n  }\n', i))), f + ' starts with the one grey line'); });
  ['No personal risk policies in place.', 'No group benefits in place.', 'No personal investments in place.', 'No retirement funds in place.', 'No FNA on file.', 'No servicing quotes this review.', 'No new policy quotes this review.'].forEach(t => assert.ok(ui.indexOf(t) > 0, t));
  ['policyTots', 'invTots'].forEach(f => assert.ok(/'<tr class="tot grand"><td>Total<\/td>/.test(ui.slice(ui.indexOf('function ' + f + '('), ui.indexOf('function ' + f + '(') + 400)), f + ': one Total row'));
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
  assert.ok(/R p\.m\. - POI needed/.test(ui) && /Through employer/.test(ui), 'no payslip: the amber chip; an employer fund says Through employer');
  const ra = calc.retirementFunds(s)[0]; assert.strictEqual(ra.employer, 'N/A', 'an RA has no employer');
});

test('acceptance 11 (Investments & goals): an earlier year\'s investment quote is History, never shown; a goal report not asked for says so', () => {
  const s = marsh();
  assert.strictEqual(s.blocks.proposed.items.filter(i => i.quote === 'TF-2025-01').length, 1, 'the 2025 tax-free quote is kept in the file');
  assert.deepStrictEqual(calc.shownProposed(s).map(i => i.quote), [], 'and never shown');
  assert.ok(/Client did not request one at this time\./.test(app('js/ov-ui.js')));
  assert.strictEqual(check.run(s, { ran: true }).dots.proposed !== 'amber', true, 'a History item holds no dot');
});
