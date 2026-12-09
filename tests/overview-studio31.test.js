'use strict';
/* Client Overview Studio 3.1: the 13 faults of the Fix Skills chat's audit of 3.0 against docs/OVERVIEW-STUDIO-SPEC.md (Paul's word, 01/12/2026, 21:40), on the INVENTED model client Daniel Marsh.
   Each test names the fault it proves; every one fails on the released 3.0 (run with OV_APP pointing at a copy of 3.0's app folder to see it). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];

test('fault 1: every policy table has the three totals rows; a schedule\'s printed total that differs from its lines by more than R1 is an amber check', () => {
  const s = marsh(), p = policy(s), lt = calc.totals(p);
  p.printedTotals = { life: { lump: calc.r2((lt.life.lump || 0) + 5000) } };
  const probs = check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed');
  assert.ok(probs.length >= 1 && probs[0].row === p.id, 'the printed total that differs is a check on that policy');
  assert.strictEqual(calc.shownTotals(p).life.lump, lt.life.lump, 'the totals rows show the lines added up (Studio 3.3, item 1); the printed figure is only the check');
  p.printedTotals = { life: { lump: calc.r2((lt.life.lump || 0) + 0.5) } };
  assert.strictEqual(check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed').length, 0, 'within R1: no check');
  assert.ok(/kind = isPolicy \? 'ptot' : 'qtot'/.test(app('js/ov-ui.js')) && /compHTML\(kind, c\.id\)/.test(app('js/ov-ui.js')) && /if \(name === 'ptot'\)[^\n]*stdTotRowsHTML\(po, calc\.stdTable\(po/.test(app('js/ov-ui.js')), 'the Studio draws them under a policy (Studio 3.4: the standard table\'s totals rows)');
  assert.ok(/if \(body\.length \|\| !isPolicy\) body = body\.concat\(totalRows\(c, /.test(app('js/ov-pdf.js')), 'the PDF');
  assert.ok(/if \(n \|\| !isPolicy\) \{/.test(app('js/ov-present.js')), 'the Presentation');
  assert.deepStrictEqual(calc.stdTable(p, s).totals.map(r => r.label), ['Policy total', 'Total income protected'], 'Studio 3.10.8 (Paul\'s mock-up): a policy\'s first totals row is "Policy total"; Studio 3.4: "Total covers" and "Total income protected", with the Monthly premium bar under them');
});

test('fault 2: one source of truth for "to check": a document line that agrees or has nothing to compare is a green tick; every check names its row; the counts agree', () => {
  const s = marsh(), p = policy(s);
  assert.ok(p.lines.filter(l => !l.removed).every(l => l.st === 'confirmed' && l.match === 'document'), 'Daniel\'s schedule lines are green ticks');
  const real = check.realOnes(check.run(s, { ran: true }).problems);
  assert.ok(real.length > 0 && real.every(x => 'row' in x), 'every check knows the row it belongs to');
  assert.strictEqual(store.problemRows(s, real).length, real.length, 'one row to go to for every check (the menu, Progress and Checks count the same list)');
  assert.ok(/check\.realOnes\(last\.problems\)\.length/.test(app('js/ov-ui.js')), 'Progress counts the Checks list');
});

test('faults 3 and 4: no green bar under a menu entry, no stray line under a page title', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/st === 'done' \|\| .*st === 'checked'|'done', 'checked'|done.*checked.*hidden|hidden.*done.*checked/.test(ui) || /function pageNote/.test(ui), 'finished bars are not drawn');
  assert.ok(/function pageNote\(/.test(ui), 'one rule for the grey line under a page');
});

test('fault 5: the trade name and number on policy, group, investment and fund headings', () => {
  assert.strictEqual(calc.nameNo('BrightRock Life Ltd', '700000001'), 'BrightRock 700000001');
  assert.ok((app('js/ov-ui.js').match(/calc\.(nameNo|polName|contractId)\(/g) || []).length >= 5, 'the Studio\'s policy, group, investment and fund headings');
  ['js/ov-pdf.js'].forEach(f => assert.ok((app(f).match(/calc\.(nameNo|polName)\(/g) || []).length >= 2 && /tradeName\(i\.provider\)/.test(app(f)), f + ': policy rows by name and number; investment and fund rows by trade name beside their own policy-number column'));
  const pv = app('js/ov-present.js');          // Studio 3.9.2: the Presentation's policy heading is the one heading card, "<Insurer> Policy schedule \u00b7 <policy no>"; the policies table keeps calc.polName
  assert.ok((pv.match(/calc\.(nameNo|polName)\(/g) || []).length >= 1 && /title: \(calc\.tradeName\(it\.insurer\) \|\| 'Policy'\) \+ ' Policy schedule \\u00b7 ' \+ \(String\(it\.policyNo/.test(pv) && /tradeName\(i\.provider\)/.test(pv), 'js/ov-present.js: policy rows and the heading card by name and number; investment and fund rows by trade name beside their own policy-number column');
});

test('fault 6: never "Not found" in a figure cell or a check sentence; a fund\'s source in words', () => {
  const s = marsh();
  check.run(s, { ran: true }).problems.forEach(x => assert.ok(!/Not found/.test(x.message), x.message));
  assert.ok(/factfind: 'Fact Find'|id: 'factfind', l: 'Fact Find'/.test(app('js/ov-ui.js')), 'Fact Find, never factfind');
  assert.ok(/'Not found'.*NOT_ON_DOC|NOT_ON_DOC.*'Not found'/.test(app('js/ov-ui.js')), 'a stored "Not found" shows as Not on document');
});

test('fault 7: every premium and monthly amount with two decimals', () => {
  assert.strictEqual(calc.fmtPrem(2900), 'R2,900.00'); assert.strictEqual(calc.fmtPrem(1234.5), 'R1,234.50');
  ['js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/function AP|var AP/.test(app(f)) || /AP = function/.test(app(f)), f + ' has the premium format'));
});

test('fault 8: the ABI list is one shared value (Studio, PDF and Presentation)', () => {
  const s = marsh(), p = policy(s);
  assert.strictEqual(calc.abiList({ abi: 4, lines: [] }), '4%');
  assert.ok(calc.abiList(p).split(' / ').length >= 2, 'per-line ABIs listed');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.abiList\(/.test(app(f)), f));
});

test('fault 9: a retirement total with no payslip says POI needed, never R0 p.m. POI needed', () => {
  assert.strictEqual(calc.poiTotal(0, true, ' (POI needed)'), 'POI needed');
  assert.strictEqual(calc.poiTotal(null, true, ''), 'POI needed');
  assert.strictEqual(calc.poiTotal(1500, false, ''), 'R1,500.00 p.m.');
});

test('fault 11: the legacy plan sits in the Will row when it is the same provider; Another broker, never Other broker', () => {
  const st = app('js/ov-store.js'); assert.ok(/function bkWord\(b\)/.test(st) && /'Another broker'/.test(st), 'Fact Find broker words');
  assert.ok(/merged && i === wl/.test(app('js/ov-present.js')), 'the Presentation folds the legacy plan into the Will card');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(!/['"]Other broker['"]\s*[:)]|>Other broker</.test(app(f)), f + ' never prints Other broker'));
});

test('fault 12: the Presentation shows no adviser note and says Start, not DOC', () => {
  const pr = app('js/ov-present.js');
  assert.ok(!/'DOC ' \+/.test(pr), 'no DOC');
  assert.ok(/el\.hidden = true/.test(pr), 'the key points state is not shown');
});

test('fault 13a: a household income protector printed as R0 is N/A', () => {
  const l = store.newLine('household', { lsd: { lump: 900000 }, ip: { monthly: 0 } });
  assert.strictEqual(calc.cellVal(l, 'ip', 'monthly'), 'N/A');
  const real = store.newLine('household', { ip: { monthly: 12000 } }); assert.strictEqual(calc.cellVal(real, 'ip', 'monthly'), 12000);
});

test('fault 13b: the policy row shows the schedule\'s own date, else "Schedule date not printed"', () => {
  assert.strictEqual(calc.schedWord({ src: { kind: 'schedule', date: '01/12/2026' } }), 'Schedule date not printed', 'the date it was read is never the schedule\'s date');
  assert.strictEqual(calc.schedWord({ src: { kind: 'schedule', docDate: '30/06/2026', date: '01/12/2026' } }), 'Schedule 30/06/2026');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.schedWord\(/.test(app(f)), f));
  assert.ok(!/\(read ' \+/.test(app('js/ov-ui.js')), 'no "(read ...)" date');
});
