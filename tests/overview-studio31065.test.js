'use strict';
/* Client Overview Studio 3.10.65 (WR Skills Fixes 1, Paul's word 19/12/2026 ~11:00, relayed with his OK 11:13): READ THE ASTUTE SUMMARY.
   Wealth Revolution runs an Astute Report Summary for every client's newest Astute report, saved in `5. Astute\_summaries` as 'Astute Report Summary - dd.mm.yy - (First Surname).pdf' and a data
   file of the same name (.json, "kind": "wr-astute-summary"). (1) a summary is NEVER a second Astute report (also when it is wrongly saved in `5. Astute\2026`); (2) a summary of the newest report
   (the same date and reference) gives that report's figures, source Astute with its date, a differing figure named in Checks; (3) no summary, or one of an older report: an amber
   'No Astute summary for the dd/mm/yyyy report - run the summary'; (4) a scanned report with a matching summary needs no keyed reading (proved in the browser: t-overview-studio31065.js).
   The INVENTED client Lena Voss (tests/fixtures/lena-voss.js), an invented provider 'Zedvest', invented numbers, references and amounts only. Every test fails on 3.10.64 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js')), check = require(path.join(APP, 'js/ov-check.js'));
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

const REPORT = 'Astute Report - 05.12.26 - (Lena Voss).pdf';
const SUM_PDF = 'Astute Report Summary - 06.12.26 - (Lena Voss).pdf';
const SUM_JSON = 'Astute Report Summary - 06.12.26 - (Lena Voss).json';
const REF = 'CCP-77310452';
/* an invented summary data file, in the layout the astute-summary-report-skill writes (references/02-data.md) plus kind and source_report */
function SUMMARY(o) {
  return Object.assign({
    kind: 'wr-astute-summary',
    source_report: { file: REPORT, sha256: '', report_date: '05/12/2026', report_reference: REF },
    header: { client_name: 'Lena Voss', report_reference: REF, report_date: '05/12/2026', requested_by: 'Invented Adviser' },
    providers: [{ name: 'BrightRock', result: 'data' }, { name: 'Zedvest', result: 'data' }, { name: 'Quillon Life', result: 'unable_to_match' }],
    policies: [
      { provider: 'BrightRock', policy_number: '700700001', product_name: 'Personal Cover', status: 'Active', start_date: '01/02/2021', kind: 'risk', owner: 'Lena Voss', life_assured: 'Lena Voss', premium_payer: 'Lena Voss',
        benefits: [{ name: 'Life cover', cover_amount: 'R 2 400 000.00', type: 'stand-alone' }, { name: 'Severe illness', cover_amount: 'R 650 000.00', type: 'stand-alone' }, { name: 'Lump sum disability', cover_amount: 'R 1 800 000.00', type: 'stand-alone' }, { name: 'Income protector', cover_amount: 'R 31 000.00', type: 'stand-alone' }, { name: 'Funeral benefit', cover_amount: 'R 25 000.00', type: 'stand-alone' }],
        premium: 'R 2 315.40', premium_frequency: 'monthly', premium_pattern: 'ACI', pattern_text: 'premium escalation 8%, annual benefit increase 6%' },
      { provider: 'Zedvest', policy_number: '880011223', product_name: 'Zedvest Living Plan', status: 'Active', start_date: '15/06/2019', kind: 'investment', owner: 'Lena Voss', life_assured: 'Lena Voss', premium_payer: 'Lena Voss', beneficiaries: [],
        values: { premiums_paid: 'R 180 000.00', fund_value: 'R 245 300.50', surrender_value: 'R 243 100.00' }, premium: 'R 1 500.00', premium_frequency: 'monthly', premium_pattern: 'fixed', pattern_text: 'escalation 5%' }
    ],
    flags: []
  }, o || {});
}
const TEXT = 'ASTUTE CONSOLIDATED REPORT Reference: ' + REF + ' Date: 05/12/2026 ' + 'Policy information follows. '.repeat(6);
function lena() { const s = LV.build(OV); check.settleAll(s); return s; }

test('(1) an Astute Report Summary is never an Astute report: its PDF and data file are listed, never ticked, also when wrongly saved in 5. Astute\\2026', () => {
  const inYear = docs.classify(SUM_PDF, '5. Astute \\ 2026');
  assert.ok(inYear, 'listed');
  assert.notStrictEqual(inYear.block, 'astute', 'never a second Astute report');
  assert.strictEqual(inYear.block, 'astsum'); assert.strictEqual(inYear.listOnly, true, 'never ticked');
  assert.match(inYear.label, /5\. Astute\\_summaries/, 'the wrong folder is said');
  const home = docs.classify(SUM_JSON, '5. Astute \\ _summaries');
  assert.strictEqual(home.block, 'astsum'); assert.strictEqual(home.listOnly, true); assert.doesNotMatch(home.label, /save it in/);
  assert.strictEqual(docs.classify('Astute_Report_Summary_-_06.12.26_-_(Lena_Voss).pdf', '5. Astute').block, 'astsum', 'underscores too');
  assert.strictEqual(docs.classify(REPORT, '5. Astute \\ 2026').block, 'astute', 'the report itself stays the Astute report');
  /* the Load's own pickers ask classify: an 'astsum' is never the newest Astute report (ov-ui newestAstute / isAstute look for block 'astute' only) */
  const ui = app('js/ov-ui.js');
  assert.match(ui, /c\.block !== 'astute'\) return; any\+\+/, 'newestAstute counts only block astute');
});

test('(1b) the folder scan lists 5. Astute\\_summaries, its PDF and its data file', () => {
  const f = app('js/folders.js');
  assert.match(f, /summar\(y\|ies\)\$\/\.test\(norm\(d\.name\)\)/, 'the _summaries folder of 5. Astute');
  assert.match(f, /\/\\\.json\$\/i\.test\(se\[0\]\)/, 'its .json data file is listed');
});

test('(2a) the summary data file is read into the Astute reading\'s own shape: benefits to their pillars, the fund value, the premium, the no-match providers', () => {
  const sm = docs.summaryOf(SUMMARY(), SUM_JSON);
  assert.strictEqual(sm.reportDate, '05/12/2026'); assert.strictEqual(sm.reference, REF);
  const d = sm.data, p = d.policies[0], i = d.investments[0];
  assert.strictEqual(d.reportDate, '05/12/2026');
  assert.deepStrictEqual([p.insurer, p.policyNo, p.premium, p.life, p.sev, p.lsd, p.ip], ['BrightRock', '700700001', 2315.4, 2400000, 650000, 1800000, 31000]);
  assert.deepStrictEqual(p.extras, [{ name: 'Funeral benefit', monthly: null, lump: 25000 }], 'another benefit is an extra, never added to a pillar');
  assert.strictEqual(p.abi, 6, 'the benefit increase is the ABI'); assert.strictEqual(p.aci, 8, 'the premium escalation is the ACI');
  assert.deepStrictEqual([i.provider, i.policyNo, i.gross, i.monthly, i.status], ['Zedvest', '880011223', 245300.5, 1500, 'Active']);
  assert.deepStrictEqual(d.noActive, ['Quillon Life']);
  assert.strictEqual(docs.summaryOf({ kind: 'something-else', policies: [] }, 'x.json'), null, 'another kind of file is not a summary');
  assert.strictEqual(docs.sumRand('R 1 000,00'), 1000); assert.strictEqual(docs.sumRand('R1,250.50'), 1250.5);
});

test('(2b) a summary of THIS report (the same date and reference) is used; the same fingerprint alone is enough; another reference or file is not', () => {
  const sm = docs.summaryOf(SUMMARY(), SUM_JSON);
  assert.strictEqual(docs.matchSummary([sm], { date: '05/12/2026', text: TEXT, sha: '' }).status, 'used');
  assert.strictEqual(docs.matchSummary([sm], { date: '05/12/2026', text: '', sha: '' }).status, 'used', 'a scan: no text to show the reference, the date decides');
  const other = docs.matchSummary([sm], { date: '05/12/2026', text: TEXT.replace(REF, 'CCP-99999999'), sha: '' });
  assert.strictEqual(other.status, 'other', 'the same date but another reference: not this report\'s'); assert.match(other.why, /reference/);
  const withSha = docs.summaryOf(SUMMARY({ source_report: { file: REPORT, sha256: 'AB12cd34', report_date: '05/12/2026', report_reference: REF } }), SUM_JSON);
  assert.strictEqual(docs.matchSummary([withSha], { date: '', text: '', sha: 'ab12cd34' }).status, 'used', 'the same fingerprint');
  assert.strictEqual(docs.matchSummary([withSha], { date: '05/12/2026', text: TEXT, sha: 'ffff0000' }).status, 'other', 'another file of the same date');
});

test('(3) no summary, or a summary of an older report: the report is read as before, with ONE amber Studio line naming its date', () => {
  const older = docs.summaryOf(SUMMARY({ source_report: { file: 'Astute Report - 10.06.26 - (Lena Voss).pdf', report_date: '10/06/2026', report_reference: 'CCP-11112222' } }), 'Astute Report Summary - 11.06.26 - (Lena Voss).json');
  const m = docs.matchSummary([older], { date: '05/12/2026', text: TEXT, sha: '' });
  assert.strictEqual(m.status, 'older'); assert.match(m.why, /10\/06\/2026/);
  assert.strictEqual(docs.matchSummary([], { date: '05/12/2026', text: TEXT }).status, 'none');
  const s = lena(); docs.setAstuteSum(s, { date: '05/12/2026', report: REPORT, status: 'older', summary: older.file, why: m.why, diffs: [] });
  const lines = check.run(s).problems.filter(p => p.id === 'astute.nosummary');
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0].message, /^No Astute summary for the 05\/12\/2026 report - run the summary/);
  assert.strictEqual(lines[0].severity, 'amber');
  const t = lena(); docs.setAstuteSum(t, { date: '05/12/2026', report: REPORT, status: 'none', summary: null, diffs: [] });
  assert.strictEqual(check.run(t).problems.filter(p => p.id === 'astute.nosummary')[0].message, 'No Astute summary for the 05/12/2026 report - run the summary.');
});

test('(2c) with the summary: the Studio fills from it (source Astute 05/12/2026), no amber line; a figure the report\'s own reading gives differently is ONE Checks line', () => {
  const s = lena(), sm = docs.summaryOf(SUMMARY(), SUM_JSON);
  const own = clone(sm.data); own.policies[0].premium = 2351.4; own.investments[0].gross = 254300.5;
  const data = docs.mergeSummary(sm.data, own), diffs = docs.summaryDiffs(own, sm.data, '05/12/2026');
  assert.strictEqual(diffs.length, 2, diffs.join(' | '));
  assert.ok(diffs.some(d => /BrightRock 700700001: premium R2,315\.40 in the summary, R2,351\.40 read from the report - check\./.test(d)), diffs.join(' | '));
  docs.applyAstute(s, data, REPORT);
  docs.setAstuteSum(s, { date: '05/12/2026', report: REPORT, status: 'used', summary: SUM_JSON, reference: REF, diffs });
  const inv = calc.active(s.blocks.investments.items).filter(i => /zedvest/i.test(i.provider || ''))[0];
  assert.ok(inv, 'the investment the summary lists is on the Studio');
  assert.strictEqual(inv.gross, 245300.5, 'the SUMMARY\'s value, not the differing reading');
  assert.strictEqual(inv.fromAstute.date, '05/12/2026', 'source: Astute with the report\'s date');
  const probs = check.run(s).problems;
  assert.strictEqual(probs.filter(p => p.id === 'astute.nosummary').length, 0, 'no amber line: the summary is there');
  assert.strictEqual(probs.filter(p => p.id === 'astute.sumdiff').length, 2);
  assert.strictEqual(s.header.astuteSum.summary, SUM_JSON);
});

test('(2d) only the NEWEST report\'s record counts; a new review starts without one; the saved file keeps it', () => {
  const s = lena();
  docs.setAstuteSum(s, { date: '05/12/2026', report: REPORT, status: 'used', summary: SUM_JSON, diffs: [] });
  assert.strictEqual(docs.setAstuteSum(s, { date: '10/06/2026', report: 'Astute Report - 10.06.26 - (Lena Voss).pdf', status: 'none', diffs: [] }), null, 'an older report changes nothing');
  assert.strictEqual(s.header.astuteSum.status, 'used');
  assert.strictEqual(store.blank().header.astuteSum, null);
  assert.match(app('js/ov-store.js'), /s\.header\.astuteSum = null/, 'a new review clears it');
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8'), /astuteSum/, 'the contract names the key');
});

test('(4) the Load: the summaries are read first, a scanned report with one of its date is not sent for a keyed reading, the summary\'s figures replace the reading', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /astuteSummaries\(o, log\)/, 'the summaries are read before the newest Astute report');
  assert.match(ui, /if \(astScan\) return null;/, 'a scan with a summary of its date: no keyed reading');
  assert.match(ui, /D\.matchSummary\(sums,/); assert.match(ui, /D\.mergeSummary\(sm\.sum\.data, own\)/);
  assert.match(ui, /intakeOne\(file, Object\.assign\(\{\}, o, \{ astSums: null \}\)\)/, 'a scan whose summary does not belong to it is read as before');
});

test('version 3.10.65 and tags 20261219a; the layout stays 0.1', () => {
  assert.ok(['3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'folders'].forEach(f => assert.ok((html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0), f));
  ['index.html', 'short-risk.html', 'capture-sheet.html'].forEach(p => assert.ok(app(p).indexOf('js/folders.js?v=20261219a') >= 0, p));
});

test('(2e) the skill\'s own sample data file (WR Skills Fixes 1, 19/12 11:25; invented): the policy, the investment, the ACI from "ACI" + "Contribution Increase 6%", a paid-up policy with no premium, the reference with slashes', () => {
  const J = { kind: 'wr-astute-summary', version: 1, made: '2026-12-19T11:25:00+02:00', source_report: { file: 'Astute - 10.11.26 - (S Testcase).pdf', sha256: '06f84146474d02d30290ffdf7f40de66af83f95409d1e7a29f0076a84d5bcbda', size: 2423, report_date: '10/11/2026', report_reference: 'CCP-2026/11/10-999' },
    summary_pdf: 'Astute Report Summary - 10.11.26 - (Sam Testcase).pdf', header: { client_name: 'Sam Testcase', report_reference: 'CCP-2026/11/10-999', report_date: '10/11/2026', requested_by: 'Tester01' },
    providers: [{ name: 'Example Life', result: 'data' }, { name: 'Example Invest', result: 'data' }, { name: 'Momentum', result: 'not_found' }, { name: 'STANLIB', result: 'unable_to_match' }],
    policies: [{ provider: 'Example Life', policy_number: '11223344', product_name: 'Life Cover', status: 'Active', start_date: '01/03/2015', kind: 'risk', owner: 'S TESTCASE', life_assured: 'S TESTCASE', premium_payer: 'S TESTCASE', beneficiaries: [{ name: 'J TESTCASE', percent: '100' }], benefits: [{ name: 'Life Cover', cover_amount: 'R1500000.00', type: 'stand-alone' }], premium: 'R450.00', premium_frequency: 'monthly', premium_pattern: 'ACI', pattern_text: 'Contribution Increase 6% (Fixed Rate)' },
      { provider: 'Example Invest', policy_number: '55667788', product_name: 'Unit Trust', status: 'Active', start_date: '01/06/2018', kind: 'investment', owner: 'S TESTCASE', life_assured: 'S TESTCASE', premium_payer: 'S TESTCASE', beneficiaries: [], values: { fund_value: 'R250000.00', two_pot: { savings: 'R1000.00', retirement: 'R2000.00' } }, premium: 'R1000.00', premium_frequency: 'monthly', premium_pattern: 'fixed', pattern_text: 'level', fund_allocation: [{ fund: 'Example Balanced Fund', percent: '100.00' }] },
      { provider: 'Example Life', policy_number: '11223399', product_name: 'Life Cover', status: 'Paid-Up', start_date: '01/03/2010', kind: 'risk', benefits: [{ name: 'Life Cover', cover_amount: 'R200000.00', type: 'stand-alone' }], premium: '', premium_frequency: 'monthly', premium_pattern: 'fixed', pattern_text: '' }],
    section2: { group_risk: { reflected: false }, retirement_fund: { reflected: false } }, report_totals: {}, totals_by_program: null, flags: [{ n: 1, title: 'Provider returned no data', text: 'Astute returned no data for 2 provider(s).' }] };
  const sm = docs.summaryOf(J, 'Astute Report Summary - 10.11.26 - (Sam Testcase).json');
  assert.strictEqual(sm.reference, 'CCP-2026/11/10-999'); assert.strictEqual(sm.sha, '06f84146474d02d30290ffdf7f40de66af83f95409d1e7a29f0076a84d5bcbda');
  const [a, pu] = sm.data.policies, inv = sm.data.investments[0];
  assert.deepStrictEqual([a.insurer, a.policyNo, a.premium, a.life, a.aci, a.abi, a.status], ['Example Life', '11223344', 450, 1500000, 6, null, 'Active']);
  assert.deepStrictEqual([pu.status, pu.premium, pu.life], ['Paid-Up', null, 200000], 'paid-up: no premium, its cover kept');
  assert.deepStrictEqual([inv.provider, inv.policyNo, inv.gross, inv.monthly], ['Example Invest', '55667788', 250000, 1000]);
  assert.deepStrictEqual(sm.data.noActive, ['STANLIB'], 'only unable_to_match is "no active policy"; not_found is not');
  assert.strictEqual(docs.matchSummary([sm], { date: '10/11/2026', text: 'Astute CCP report Reference CCP-2026/11/10-999 ' + 'Policy information. '.repeat(5), sha: '' }).status, 'used', 'the reference with slashes is found in the report\'s text');
  assert.strictEqual(docs.matchSummary([sm], { date: '10/11/2026', text: '', sha: '06f84146474d02d30290ffdf7f40de66af83f95409d1e7a29f0076a84d5bcbda' }).status, 'used');
});
