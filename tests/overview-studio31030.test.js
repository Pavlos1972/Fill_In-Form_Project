'use strict';
/* Client Overview Studio 3.10.30 (Paul's GO 13/12 08:32, relayed by the Fix Skills chat; two WRONG-data fixes from a full audit of a real review client on 3.10.29):
   (1) the newest Astute report prints, for a provider, "Unable to match this client with any active policies / products": a Fact Find investment or retirement row of THAT provider with no document of its own newer than the
       Astute is not shown as a current investment / fund (Studio, PDF, Presentation); one amber check on the Studio; on Save the Fact Find row is never deleted, its notes get "Not active per Astute dd/mm/yyyy"; a row with its own
       newer document still shows (header.astuteNone: contract revision jjj).
   (2) a goal analysis report (RGAR / EGAR) shows current value, future value, ANNUAL CONTRIBUTION INCREASE and PREMIUM as the classic overview does: the premium is the report's "Monthly recurring contribution required to fund
       remaining shortfall" and the increase the "Debit order increases every year at" of that section, never the client's existing RA contribution from the assets table; read again once (READS.goal).
   Invented client (Lena Voss, tests/fixtures/lena-voss.js), providers and figures. Every test fails on the released 3.10.29 (OV_APP). The Studio, the PDF and the Presentation are driven in tests/browser/t-overview-studio31030.js. */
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
const doc = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');

/* An invented Astute report's text as the page reads it (lines, " | " between cells): Halvorsen Life has no active policy with the client; Kestrel Investments has one */
const ASTUTE_TEXT = ['Astute CCP report | 01/11/2026', 'Provider | Product | Policy | Value',
  'Halvorsen Life', 'Unable to match this client with any active policies / products',
  'Kestrel Investments | Unit trust | KI-551 | R 80 000.00',
  'Brannock Assurance | Unable to match this client with any active policies/products'].join('\n');
/* An invented RGAR's text: the assets table shows the client's existing RA contribution; the shortfall section the contribution required and its increase */
const RGAR_TEXT = ['Retirement Goal Analysis Report | 05/12/2026', 'Current assets', 'Retirement annuity | Halvorsen Life | Monthly contribution | R 1 500.00 | Debit order increases every year at 5%',
  'Projected income at retirement | R 18 000.00 p.m.', 'Remaining shortfall', 'Monthly recurring contribution required to fund remaining shortfall | R 4 000.00', 'Debit order increases every year at 10%'].join('\n');

function ffWith() {
  const ff = JSON.parse(JSON.stringify(LV.FF));
  ff.l.ret_ra = [{ d: { prov: 'Halvorsen Life', status: 'Current', val: 'R 150 000.00', contrib: 'R 1 500.00', broker: '', notes: 'Started 2015.' } }, { d: { prov: 'Kestrel Investments', status: 'Current', val: 'R 60 000.00', contrib: 'R 800.00', broker: '' } }];
  ff.l.inv = [{ d: { type: 'Endowment', prov: 'Brannock Assurance', val: 'R 40 000.00', prem: 'R 500.00', broker: '' } }];
  return ff;
}
function setup() {
  const ff = ffWith(), s = LV.build(OV, ff);
  s.header.astuteDate = null;
  const data = { reportDate: '01/11/2026', noActive: ['Halvorsen Life'], investments: [], policies: [], group: [] };
  data.noActiveText = docs.astuteNoActive(ASTUTE_TEXT);
  docs.setAstuteDate(s, data, null);
  const set = docs.setAstuteNone(s, data, 'Astute report - 01.11.26.pdf', null);
  return { s, ff, set };
}
const byProv = (s, p) => calc.investments(s).filter(i => i.provider === p)[0];
const probs = s => check.run(s).problems.filter(p => p.id === 'astute.none');

/* ---------- (1) Astute says no active policy ---------- */
test('(1) the Astute text: each provider the report prints "Unable to match this client with any active policies / products" for is found (the line above, or the cell before the sentence)', () => {
  assert.deepStrictEqual(docs.astuteNoActive(ASTUTE_TEXT), ['Halvorsen Life', 'Brannock Assurance']);
  assert.deepStrictEqual(docs.astuteNoActive('Kestrel Investments | Unit trust | R 80 000.00'), []);
});

test('(1) the newest Astute\'s providers are kept in the header (date, file, providers); the reading asks for noActive', () => {
  const { s, set } = setup();
  assert.strictEqual(set.date, '01/11/2026'); assert.deepStrictEqual(set.providers, ['Halvorsen Life', 'Brannock Assurance']);
  assert.deepStrictEqual(s.header.astuteNone, set);
  assert.match(docs.PROMPTS ? JSON.stringify(docs.PROMPTS.astute || '') : app('js/ov-docs.js'), /noActive.*Unable to match this client with any active policies/);
});

test('(1) a Fact Find RA and investment of those providers are NOT shown (Studio, PDF and Presentation lists); the other provider still is; nothing is deleted', () => {
  const { s } = setup();
  const fundsProv = calc.retirementFunds(s).map(f => f.provider), disc = calc.discretionary(s).map(i => i.provider);
  assert.ok(!fundsProv.includes('Halvorsen Life'), JSON.stringify(fundsProv));
  assert.ok(fundsProv.includes('Kestrel Investments'), JSON.stringify(fundsProv));
  assert.ok(!disc.includes('Brannock Assurance'), JSON.stringify(disc));
  assert.ok(byProv(s, 'Halvorsen Life') && !byProv(s, 'Halvorsen Life').removed, 'kept in the saved file');
  assert.strictEqual(calc.personalInvestments(s).count, 0, 'not counted');
  const back = store.fromJSON(JSON.stringify(s));
  if (back) assert.deepStrictEqual(back.header.astuteNone.providers, ['Halvorsen Life', 'Brannock Assurance'], 'kept through Save and Open');
});

test('(1) ONE amber check per row on the Studio: "Astute dd/mm/yyyy: <provider> has no active policy - the Fact Find row is not shown"', () => {
  const { s } = setup();
  const p = probs(s).map(x => x.message).sort();
  assert.deepStrictEqual(p, ['Astute 01/11/2026: Brannock Assurance has no active policy - the Fact Find row is not shown.', 'Astute 01/11/2026: Halvorsen Life has no active policy - the Fact Find row is not shown.']);
  assert.ok(probs(s).every(x => x.severity === 'amber'));
});

test('(1) a row with its OWN document newer than the Astute still shows; one whose document is older than the Astute does not', () => {
  const { s } = setup();
  const it = byProv(s, 'Halvorsen Life');
  it.valueSource = { kind: 'schedule', date: '20/11/2026', file: 'Halvorsen RA statement - 20.11.26.pdf' }; it.st = 'verify';
  assert.ok(calc.retirementFunds(s).some(f => f.provider === 'Halvorsen Life'), 'a newer statement: shown');
  assert.strictEqual(probs(s).filter(x => /Halvorsen/.test(x.message)).length, 0);
  it.valueSource.date = '01/10/2026';
  assert.ok(!calc.retirementFunds(s).some(f => f.provider === 'Halvorsen Life'), 'an older statement: the Astute wins');
});

test('(1) an older Astute changes nothing; the newest with no such sentence clears it', () => {
  const { s } = setup();
  assert.strictEqual(docs.setAstuteNone(s, { reportDate: '01/06/2026', noActive: ['Kestrel Investments'] }, 'Astute report - 01.06.26.pdf', null), null);
  assert.deepStrictEqual(s.header.astuteNone.providers, ['Halvorsen Life', 'Brannock Assurance']);
  docs.setAstuteDate(s, { reportDate: '10/12/2026' }, null);
  docs.setAstuteNone(s, { reportDate: '10/12/2026', noActive: [] }, 'Astute report - 10.12.26.pdf', null);
  assert.strictEqual(s.header.astuteNone, null);
  assert.ok(calc.retirementFunds(s).some(f => f.provider === 'Halvorsen Life'), 'shown again');
});

test('(1) Save: the Fact Find row is NEVER deleted; its notes get ONE line "Not active per Astute 01/11/2026", written once', () => {
  const { s, ff } = setup();
  const r = store.ffWriteBack(s, JSON.stringify(ff), '13/12/2026'), j = JSON.parse(r.text || JSON.stringify(ff));
  assert.strictEqual(j.l.ret_ra.length, 2, 'no row deleted'); assert.strictEqual(j.l.inv.length, 1);
  assert.strictEqual(j.l.ret_ra[0].d.notes, 'Started 2015.\nNot active per Astute 01/11/2026', JSON.stringify(j.l.ret_ra[0].d));
  assert.match(String(j.l.inv[0].d.notes), /^Not active per Astute 01\/11\/2026$/);
  assert.ok(!/Not active/.test(String(j.l.ret_ra[1].d.notes || '')), 'the active provider\'s row has no such note');
  const r2 = store.ffWriteBack(s, JSON.stringify(j), '13/12/2026'), j2 = JSON.parse(r2.text || JSON.stringify(j));
  assert.strictEqual((j2.l.ret_ra[0].d.notes.match(/Not active per Astute/g) || []).length, 1, 'written once');
});

test('(1) a new review starts with no Astute record; the reader is 3.10.30 and an Astute report read before is read again ONCE', () => {
  assert.ok(Object.prototype.hasOwnProperty.call(store.blank().header, 'astuteNone'));
  assert.strictEqual(docs.READS.noActive, '3.10.30');
  const s = store.blank(), F = 'Astute report - 01.11.26.pdf';
  s.documents = [{ id: 'd1', file: F, block: 'astute', how: 'read', reader: '3.10.24' }];
  assert.strictEqual(docs.staleFiles(s)[F], 'astute');
  s.documents.push({ id: 'd2', file: F, block: 'astute', how: 'read', reader: docs.READER });          // 3.10.31 reads an Astute report again once more (READS.astuteActive)
  assert.ok(!docs.staleFiles(s)[F]);
});

/* ---------- (2) goal analysis reports ---------- */
test('(2) the RGAR text: the premium is the remaining-shortfall contribution (R4,000) with ITS increase (10%), never the assets table\'s RA contribution (R1,500 at 5%)', () => {
  assert.deepStrictEqual(docs.goalFromText(RGAR_TEXT), { premium: 4000, aci: 10 });
  assert.strictEqual(docs.goalFromText('Retirement annuity | Monthly contribution | R 1 500.00'), null);
});

test('(2) the goal report shows current value, future value, annual contribution increase and premium (Studio, PDF and Presentation all use goalLine); an older report keeps its own date', () => {
  const s = store.blank(); s.header.overviewDate = '13/12/2026'; s.header.reviewYear = 2026;
  const data = Object.assign({ date: '05/12/2026', kind: 'rgar', currentValuePm: 9000, futureValuePm: 27000, premium: 1500, aci: 5 }, docs.goalFromText(RGAR_TEXT));
  const r = docs.applyGoal(s, data, 'RGAR - 05.12.26 - (L Voss).pdf');
  assert.strictEqual(r.item.premium, 4000); assert.strictEqual(r.item.aci, 10);
  assert.strictEqual(calc.goalLine(s, r.item, true), 'Done this review: current value R9,000.00 p.m. · future value R27,000.00 p.m. · annual contribution increase 10% · premium R4,000.00 p.m.');
  r.item.date = '05/12/2024';
  assert.match(calc.goalName(s, r.item), /done 05\/12\/2024$/); assert.match(calc.goalLine(s, r.item, true), /^Done in 2024, an earlier review: .*annual contribution increase 10%/);
  ['js/ov-pdf.js', 'js/ov-present.js', 'js/ov-ui.js'].forEach(f => assert.match(app(f), /calc\.goalLine\(/, f));
  assert.match(app('js/ov-ui.js'), /Annual contribution increase \(%\)/);
});

test('(2) the reading prompt names the remaining-shortfall contribution and its increase; a goal report read before 3.10.30 is read again ONCE', () => {
  assert.match(app('js/ov-docs.js'), /Monthly recurring contribution required to fund remaining shortfall[^']*NEVER the client\\'s existing retirement annuity/);
  assert.strictEqual(docs.READS.goal, '3.10.30');
  const s = store.blank(), F = 'RGAR - 05.12.26 - (L Voss).pdf';
  s.documents = [{ id: 'd1', file: F, block: 'goals', how: 'read', reader: '3.10.24' }];
  assert.strictEqual(docs.staleFiles(s)[F], 'goal');
  s.documents.push({ id: 'd2', file: F, block: 'goals', how: 'read', reader: docs.READER });
  assert.ok(!docs.staleFiles(s)[F]);
  assert.match(app('js/ov-ui.js'), /D\.goalFromText\(st\)/, 'the Load reads the report\'s own text too');
});

/* ---------- (4) the policy number safeguard (Paul's yes 13/12 08:35) ---------- */
const GOOD = '59012345600', DROPPED = '5901234560';
function numSetup(o) {
  o = o || {};
  const ff = ffWith(); ff.l.ret_ra = [{ d: { prov: 'Kestrel Investments', status: 'Current', val: 'R 60 000.00', contrib: 'R 800.00', broker: '' } }]; ff.l.inv = [];
  const s = LV.build(OV, ff), it = byProv(s, 'Kestrel Investments');
  it.policyNo = o.mine || DROPPED; it.valueSource = { kind: 'schedule', date: '20/11/2026', file: 'Kestrel RA statement - 20.11.26.pdf' }; it.docv = { kind: 'schedule', date: '20/11/2026', file: 'Kestrel RA statement - 20.11.26.pdf', v: { gross: 61000, monthly: 800 } }; it.gross = 61000; it.st = 'verify';
  if (o.typed) it.typed = { policyNo: true };
  docs.recordNums(s, 'astute', { investments: [{ provider: 'Kestrel Investments', product: 'Retirement annuity', policyNo: o.astute || GOOD }] }, 'Astute report - 01.11.26.pdf', '01/11/2026');
  if (o.classic !== null) docs.recordNums(s, 'classic', { blocks: [], investments: [{ provider: 'Kestrel Investments', policyNo: o.classic || '590 1234 5600' }] }, 'WR Overview - 15.10.26 - (Voss, Lena).xlsx', '15/10/2026');
  return { s, ff, it, fixed: docs.numberFix(s) };
}
const numProbs = s => check.run(s).problems.filter(p => /^number\./.test(p.id)).map(p => p.message);

test('(4) one digit dropped: the Astute and the classic overview AGREE (digits only, spaces ignored): the item takes their number; ONE amber check "Policy number corrected from <old> to <new> (...agree)"', () => {
  assert.ok(calc.oneEdit(GOOD, DROPPED) && calc.oneEdit('123456', '124356') && calc.oneEdit('123456', '1234567') && !calc.oneEdit('123456', '123457') && !calc.oneEdit('123456', '1256'));
  const { s, it, fixed } = numSetup();
  assert.strictEqual(fixed.length, 1); assert.strictEqual(calc.digitsOf(it.policyNo), GOOD);
  assert.deepStrictEqual(numProbs(s), ['Policy number corrected from ' + DROPPED + ' to 590 1234 5600 (Astute 01/11/2026 and classic overview 15/10/2026 agree).']);
  assert.ok(check.run(s).problems.filter(p => p.id === 'number.fixed').every(p => p.severity === 'amber'));
});

test('(4) only ONE document gives a number (or the two disagree): nothing changes, an amber check "Policy number differs: <item> vs <document> - check"', () => {
  const a = numSetup({ classic: null });
  assert.strictEqual(a.fixed.length, 0); assert.strictEqual(a.it.policyNo, DROPPED);
  assert.deepStrictEqual(numProbs(a.s), ['Policy number differs: ' + DROPPED + ' vs ' + GOOD + ' (Astute 01/11/2026) - check.']);
  const b = numSetup({ classic: '59012345611' });
  assert.strictEqual(b.fixed.length, 0); assert.strictEqual(b.it.policyNo, DROPPED);
  assert.strictEqual(numProbs(b.s).length, 2, JSON.stringify(numProbs(b.s)));
});

test('(4) a larger difference is only flagged; a number Paul typed is never changed', () => {
  const big = numSetup({ mine: '5901299999' });
  assert.strictEqual(big.fixed.length, 0); assert.strictEqual(big.it.policyNo, '5901299999');
  assert.ok(numProbs(big.s).length === 2 && numProbs(big.s).every(m => /^Policy number differs: 5901299999 vs /.test(m)), JSON.stringify(numProbs(big.s)));
  const typed = numSetup({ typed: true });
  assert.strictEqual(typed.fixed.length, 0); assert.strictEqual(typed.it.policyNo, DROPPED, 'typed: kept');
  assert.ok(numProbs(typed.s).every(m => /^Policy number differs: /.test(m)));
  const same = numSetup({ mine: GOOD });
  assert.deepStrictEqual(numProbs(same.s), [], 'the same number: nothing to say');
});

test('(4) Save: the Fact Find row follows (its notes carry the corrected number, with a history line); a new review starts with no record', () => {
  const { s, ff } = numSetup();
  const r = store.ffWriteBack(s, JSON.stringify(ff), '13/12/2026'), j = JSON.parse(r.text || JSON.stringify(ff));
  assert.match(String(j.l.ret_ra[0].d.notes), /policy number 590 1234 5600/);
  assert.ok((r.changes || []).some(c => /notes/.test(c.what) && /590 1234 5600/.test(c.new)), JSON.stringify(r.changes));
  const h = store.blank().header; assert.ok('astuteNums' in h && 'classicNums' in h);
  assert.match(doc('OVERVIEW-DATA-CONTRACT.md'), /Revision jjj[^\n]*astuteNums[^\n]*classicNums[^\n]*numFixed/);
  assert.match(app('js/ov-ui.js'), /D\.recordNums\(state, 'astute'/); assert.match(app('js/ov-ui.js'), /D\.recordNums\(state, 'classic'/);
});

test('3.10.30: the page version, the reader, the contract revision jjj and the tags', () => {
  assert.ok(['3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.ok(['3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER));
  assert.match(doc('OVERVIEW-DATA-CONTRACT.md'), /Revision jjj[^\n]*astuteNone/);
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pres', 'ov-store'].forEach(f => assert.ok(new RegExp('/' + f + '\\.js\\?v=(?:20261213[abcdefghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
});
