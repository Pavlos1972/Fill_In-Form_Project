'use strict';
/* Client Overview Studio 3.10.7 (the Fix Skills chat, Paul 09/12 on 3.10.6, a real joint Liberty client; the balance rule of 09:54 and 09:57). INVENTED clients only:
   Lena Voss (with an invented spouse Piet Voss, an invented joint Liberty policy 912345678) and Daniel Marsh; every figure is invented.
   (A) a Liberty schedule is read on this computer (its digits are glyphs), both lives and each life's Retrenchment Protector under its income protector, never in a total;
       a schedule read by an older reader is read again; the newest classic overview is read even when no figure is missing.
   (B) Capital Legacy: a Legacy Protection Plan or PN<number> file is a legacy document; none on file gives the amber line.
   (C) the balance rule: a debt instalment from the Fact Find, an income portion from the quote's own text, a quote that does not balance named.
   Every test fails on f324b48 (3.10.6). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

/* Liberty's font: 0 to 9 come out as ð ñ ò ó ô õ ö ÷ ø ù */
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const LIBERTY_LINES = [
  'Liberty | Lifestyle Protector | Policy Schedule',
  'Policy Number: | ' + G('912345678'),
  'Commencement Date | ' + G('01/03/2019'),
  'Total Monthly Premium | R ' + G('2 345.67'),
  'Smoker Status | Non-Smoker',
  'Benefit Increase | ' + G('5') + '% per year',
  'Premium Increase | ' + G('10') + '% per year',
  'Benefit Details - First Life Assured | MRS L VOSS',
  'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('1 500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2056'),
  'Absolute Protector (OOD) | R ' + G('1 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('12 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('6 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('3') + ' Months',
  'Benefit Details - Second Life Assured | MR P VOSS',
  'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('2 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2054'),
  'Living Lifestyle (Plus) | R ' + G('500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('20 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('9 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('3') + ' Months'
];

function joint() {
  const ff = clone(LV.FF); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_fname = { v: 'Piet', st: 'confirmed' }; ff.f.sp_sname = { v: 'Voss', st: 'confirmed' };
  const s = LV.build(OV, ff); check.settleAll(s); return s;
}
function readLiberty(s) {
  const data = docs.libertyFromText(LIBERTY_LINES);
  const it = store.newPolicyItem ? store.newPolicyItem() : { id: store.uid('p'), lines: [] };
  s.blocks.policies.items.push(it); docs.applyPolicy(s, it, data, 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf'); check.settleAll(s);
  return it;
}

test('(A, c) the Liberty reader maps the glyph digits and reads both lives, each with its own benefits and Retrenchment Protector', () => {
  assert.strictEqual(docs.libDigits(G('R 1 234.56 on 01/03/2019')), 'R 1 234.56 on 01/03/2019');
  const d = docs.libertyFromText(LIBERTY_LINES);
  assert.ok(d, 'a reading');
  assert.strictEqual(d.policyNo, '912345678');
  assert.strictEqual(d.premium, 2345.67);
  assert.strictEqual(d.doc, '01/03/2019');
  assert.strictEqual(d.rates, 'Non-smoker rates');
  assert.strictEqual(d.abi, 5); assert.strictEqual(d.aci, 10); assert.strictEqual(d.aciText, '10% fixed');
  assert.strictEqual(d.lines.length, 2, 'one line per life');
  const [a, b] = d.lines;
  assert.strictEqual(a.life.lump, 1500000); assert.strictEqual(a.lsd.lump, 1000000); assert.strictEqual(a.ip.monthly, 12000); assert.strictEqual(a.waiting, '1 month');
  assert.strictEqual(b.life.lump, 2000000); assert.strictEqual(b.sev.lump, 500000); assert.strictEqual(b.ip.monthly, 20000);
  assert.ok(/VOSS/.test(a.lifeAssured) && /MRS/.test(a.lifeAssured) && /MR P/.test(b.lifeAssured), 'each life as printed');
  assert.deepStrictEqual(d.extras.map(x => [x.name, x.monthly, /MRS/.test(x.lifeAssured)]), [['Retrenchment Protector', 6000, true], ['Retrenchment Protector', 9000, false]]);
  assert.strictEqual(docs.libertyFromText(['BrightRock | Cover Summary']), null, 'not a Liberty schedule: null (the model reads it)');
});

test('(A, d) each life’s Retrenchment Protector (Studio 3.10.8: in its own Retrenchment column, on that life’s row); the client’s own counts in Total covers, never the other life’s; the income protector keeps its figure', () => {
  const s = joint(), it = readLiberty(s), T = calc.stdTable(it, s);
  const rr = T.rows.filter(r => calc.isNum(r.retr));
  assert.strictEqual(rr.length, 2, 'both lives carry one');
  assert.ok(rr.some(r => r.retr === 6000) && rr.some(r => r.retr === 9000), JSON.stringify(rr.map(r => [r.other, r.retr])));
  assert.ok(!T.rows.some(r => r.cells.ip && r.cells.ip.xben), 'not under the income protector any more');
  assert.ok(!T.extras || !/Retrenchment/.test(String(T.extras.text || T.extras)), 'not again in the Other benefits line once placed');
  const own = calc.stdTable(it, s).rows.filter(r => !r.other).reduce((t, r) => t + (calc.isNum(r.cells.ip.monthly) ? r.cells.ip.monthly : 0), 0);
  assert.strictEqual(own, 12000, 'the income protector figure stays the benefit itself');
  const mine = rr.filter(r => !r.other)[0].retr;
  assert.strictEqual(calc.policySummaryTotals(s).retr, mine, 'Total covers carries only the client\'s own Retrenchment Protector');
  assert.ok(/data-retr=/.test(app('js/ov-ui.js')) && /'retr'\)/.test(app('js/ov-present.js')) && /PM\(r\.retr\)/.test(app('js/ov-pdf.js')), 'Studio, Presentation and PDF draw the column');
});

test('(A, a) a policy schedule read by an older reader (3.9.3) is stale and read again once; the reader asks for extras and joint', () => {
  assert.match(docs.READER, /^3\.10\.(7|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/);
  assert.ok(docs.READS.extras && docs.READS.joint);
  const s = joint(), it = readLiberty(s);
  s.documents = [{ file: it.src.file, block: 'policies', how: 'read', reader: '3.9.3' }];
  it.terms = { loadings: [], exclusions: [] }; it.termsCheck = 'read'; it.rates = 'Non-smoker rates';
  assert.ok(docs.stalePolicy(it, s), 'read again');
  s.documents.push({ file: it.src.file, block: 'policies', how: 'read', reader: '3.10.7' });
  assert.ok(!docs.stalePolicy(it, s), 'and only once');
});

test('(A, b) the newest classic overview is read even when no figure is missing (any insurer); an old Fact Find only for a missing figure', () => {
  const u = app('js/ov-ui.js'), body = u.slice(u.indexOf('function intakeOld'), u.indexOf('function intakeEmail'));
  assert.ok(!/^\s*if \(!oldMissingAny\(\)\) return Promise\.resolve\(\{ skip: true \}\);/m.test(body), 'no BrightRock-only gate for an overview');
  assert.ok(/isFF && !missing/.test(body), 'an old Fact Find still needs a missing figure');
  assert.ok(/libertyFromText/.test(u), 'Load reads a Liberty schedule locally first');
});

test('(B) a Legacy Protection Plan or PN<number> file is a legacy document; with none on file the amber line shows (Studio and Checks; since 3.10.20 never the PDF or the Presentation)', () => {
  assert.strictEqual((docs.classify('Legacy Protection Plan - Schedule 2025.pdf', '6. Policy Schedules') || {}).block, 'other');
  assert.strictEqual((docs.classify('PN12345678 - 03.02.2025.pdf', '6. Policy Schedules') || {}).block, 'other');
  const s = joint();
  const lg = s.blocks.other.items.filter(i => i.key === 'legacy')[0];
  lg.company = 'Capital Legacy'; delete lg.plan; lg.src = null;
  assert.strictEqual(calc.legacyMissing(s), calc.LEGACY_MISSING);
  assert.ok(check.run(s).problems.some(p => p.id === 'legacy.missing'));
  assert.ok(/legacyMissing/.test(app('js/ov-ui.js')) && !/calc\.legacyMissing\(/.test(app('js/ov-pdf.js')) && !/calc\.legacyMissing\(/.test(app('js/ov-present.js')), 'Studio 3.10.20: the amber line on the Studio and in Checks only, never in the PDF or the Presentation');
  lg.plan = { benefits: [] }; lg.src = { kind: 'schedule', file: 'CL PS - PN12345678 - 03.02.25 - (L Voss).pdf' };
  assert.strictEqual(calc.legacyMissing(s), '', 'a schedule on file: no line');
});

function marsh() { const s = DM.build(OV); check.settleAll(s); return { s, q: calc.quotes(s, 'fna')[0] }; }

test('(C2 a) a debt instalment misread on an FNA is corrected from the Fact Find and named', () => {
  const { s, q } = marsh(), d = calc.activeLines(q).find(l => l.type === 'debt');
  const right = d.life.monthly; d.life.monthly = right - 1; d.lsd.monthly = right - 1;
  assert.ok(!calc.incomeBalance(q).ok, 'off by R1');
  const r = check.findBalanceMistake(s, q, '');
  assert.ok(r.ok, 'balanced after the correction');
  assert.strictEqual(d.life.monthly, right);
  assert.strictEqual(d.fixed['life.monthly'].from, 'factfind');
  assert.ok(check.run(s).problems.some(p => p.id === 'balance.fixed' && /corrected from the Fact Find: was R/.test(p.message)));
});

test('(C2 b) an income portion R1 off is corrected from the quote’s own text layer and named', () => {
  const { s, q } = marsh(), hh = calc.activeLines(q).find(l => l.type === 'household');
  const right = hh.lsd.monthly; hh.lsd.monthly = right - 1;
  const text = 'Household needs R12 000 000 ' + calc.fmtR(right).replace(/,/g, ' ') + ' R60 000 per month\nDebt House R1 150 000 R11 500\nDeath R9 000 000 R48 500';
  const r = check.findBalanceMistake(s, q, text);
  assert.ok(r.ok, r.sentence);
  assert.strictEqual(hh.lsd.monthly, right);
  assert.strictEqual(hh.fixed['lsd.monthly'].from, 'quote');
  assert.ok(check.run(s).problems.some(p => p.id === 'balance.fixed' && /corrected from the quote: was R/.test(p.message)));
});

test('(C) a quote that itself does not balance: the line and the figures are named, never "information is missing"', () => {
  const { s, q } = marsh(), hh = calc.activeLines(q).find(l => l.type === 'household');
  hh.lsd.monthly = hh.lsd.monthly - 1;
  const text = 'Household ' + calc.fmtR(hh.lsd.monthly).replace(/,/g, ' ') + ' R60 000\nDeath R48 500 House R11 500';
  const r = check.findBalanceMistake(s, q, text);
  assert.ok(!r.ok);
  assert.ok(/on the quote itself/.test(r.sentence) && /Household/.test(r.sentence), r.sentence);
  assert.ok(!/information is missing/.test(r.sentence));
});

test('(C) the one rule is written into the content standard', () => {
  const cs = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-CONTENT-STANDARD.md'), 'utf8');
  assert.ok(/corrected from the Fact Find/.test(cs) && /corrected from the quote/.test(cs));
});

test('(WOL, Paul 10:25) a cease date of 99/99/9999 is Whole of life (WOL): the reader, any description, a file saved before; the number is never shown', () => {
  const d = docs.libertyFromText(LIBERTY_LINES.map(l => l.replace(G('01/03/2056'), G('99/99/9999'))));
  assert.strictEqual(d.lines[0].term, 'Whole of life (WOL)');
  assert.strictEqual(calc.wolText('Life cover with no cease date printed (99/99/9999)'), 'Life cover, whole of life (WOL)');
  assert.strictEqual(calc.wolText('Life Cover, whole of life (no cease date)'), 'Life Cover, whole of life (WOL)');
  assert.strictEqual(calc.wolTerm('to 31/12/9999'), 'Whole of life (WOL)');
  const s = joint(), it = readLiberty(s);
  it.lines[0].term = 'to 99/99/9999'; it.benefits = { life: 'Life cover with no cease date printed (99/99/9999)' }; it.extras[0].period = 'cease 99/99/9999';
  const back = store.fromJSON((j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s))); check.settleAll(back);
  assert.ok(!/99\/99\/9999|no cease date/.test(JSON.stringify(back.blocks.policies.items)), 'cleaned when the file opens');
  const b = back.blocks.policies.items.filter(x => x.policyNo === '912345678')[0];
  assert.strictEqual(b.lines[0].term, 'Whole of life (WOL)'); assert.strictEqual(b.benefits.life, 'Life cover, whole of life (WOL)');
});

/* Paul 10:36 (relayed): (1) an FNA must balance; (2) every other BrightRock quote need not balance but each line must match the Fact Find and the quote; (3) a current policy schedule: no balance check */
function quoteOf(s, kind) { return calc.allQuotes(s).filter(q => q.kind === kind && /bright/i.test(q.insurer || ''))[0]; }
test('(Paul 10:36, rule 1) an FNA that does not balance: the mistake found as built (the Fact Find, then the quote), then named', () => {
  const { s, q } = marsh(); assert.ok(calc.balanceApplies(q) && !calc.lineQuoteCheck(q));
  const d = calc.activeLines(q).find(l => l.type === 'debt'), right = d.life.monthly; d.life.monthly = right - 1; d.lsd.monthly = right - 1;
  assert.ok(check.findBalanceMistake(s, q, '').ok);
});
test('(Paul 10:36, rule 2) any other BrightRock quote: no balance warning, but a debt instalment is the Fact Find\'s and an income portion the quote\'s printed figure (corrected was / now, or named)', () => {
  const { s } = marsh(); const all = calc.allQuotes(s).filter(q => /bright/i.test(q.insurer || '') && !calc.balanceApplies(q));
  assert.ok(all.length, 'Daniel Marsh has another BrightRock quote');
  const q = all[0]; assert.ok(calc.lineQuoteCheck(q));
  const hh = calc.activeLines(q).find(l => l.type === 'household' && l.lsd && calc.isNum(l.lsd.monthly) && l.lsd.monthly > 0);
  assert.ok(hh, 'a line with an income portion');
  const right = hh.lsd.monthly; hh.lsd.monthly = right - 1;
  check.settleAll(s);
  assert.ok(!check.run(s).problems.some(p => p.id === 'balance' && p.row === q.id), 'no balance warning on it');
  const text = 'Household needs ' + calc.fmtR(right).replace(/,/g, ' ') + ' per month';
  check.findBalanceMistake(s, q, text);
  assert.strictEqual(hh.lsd.monthly, right, 'corrected from the quote\'s printed figure');
  assert.strictEqual(hh.fixed['lsd.monthly'].from, 'quote');
  assert.ok(check.run(s).problems.some(p => p.id === 'balance.fixed' && /corrected from the quote: was R/.test(p.message)));
  hh.lsd.monthly = right + 5000; delete hh.fixed; check.findBalanceMistake(s, q, text);
  assert.ok(check.run(s).problems.some(p => p.id === 'quote.printed' && /is not printed on the quote/.test(p.message)), 'a figure far from any printed one is named');
  const dl = calc.activeLines(q).find(l => l.type === 'debt' && l.life && calc.isNum(l.life.monthly) && l.life.monthly > 0);
  /* the servicing quote's debt made the Fact Find's own debt (House - Oakview, R11,500.00 a month), misread by R7 */
  dl.debt = 'House - Oakview'; dl.bank = 'Nedbank'; dl.life.lump = 1100000; dl.term = '230'; dl.life.monthly = 11507; dl.lsd.monthly = 11507;
  check.findBalanceMistake(s, q, '');
  assert.strictEqual(dl.life.monthly, 11500, 'the debt instalment is the Fact Find\'s'); assert.strictEqual(dl.fixed['life.monthly'].from, 'factfind');
  assert.ok(check.run(s).problems.some(p => p.id === 'balance.fixed' && /corrected from the Fact Find: was R11,507\.00, the Fact Find says R11,500\.00/.test(p.message)));
});
test('(Paul 10:36, rule 3) a current policy schedule: no balance check', () => {
  const { s } = marsh(); const pol = calc.active(s.blocks.policies.items).filter(p => /bright/i.test(p.insurer || ''))[0];
  assert.ok(pol); assert.strictEqual(calc.incomeBalance(pol), null); assert.ok(!calc.lineQuoteCheck(pol));
  assert.ok(!check.run(s).problems.some(p => p.id === 'balance' && p.block === 'policies'));
});

test('(Paul 10:41) a schedule read AGAIN keeps what Paul ticked or typed; a different fresh figure is kept beside it and named', () => {
  const s = joint(), it = readLiberty(s), path = 'blocks.policies.items.' + s.blocks.policies.items.indexOf(it);
  store.setPath(s, path + '.lines.0.life.lump', '1600000', 'money');
  docs.applyPolicy(s, it, docs.libertyFromText(LIBERTY_LINES), 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf'); check.settleAll(s);
  assert.strictEqual(it.lines[0].life.lump, 1600000, 'his figure kept'); assert.strictEqual(it.lines[0].st, 'confirmed');
  assert.deepStrictEqual(it.lines[0].keptDiff['life.lump'], { kept: 1600000, doc: 1500000 });
  assert.ok(check.run(s).problems.some(p => p.id === 'reread.diff' && /you ticked or typed R1,600,000\.00; the document read again gives R1,500,000\.00/.test(p.message)));
  assert.ok(/rereadAll = true;\s+\/\* Studio 3\.10\.7 \(Paul 10:41/.test(fs.readFileSync(path_ui(), 'utf8')), 'every Load reads everything again');
});
function path_ui() { return path.join(APP, 'js', 'ov-ui.js'); }
