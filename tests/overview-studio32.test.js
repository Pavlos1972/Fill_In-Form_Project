'use strict';
/* Client Overview Studio 3.2: Paul's nine items found on a real client in 3.1 (relayed by the Fix Skills chat, 2 December 09:22), on the INVENTED model client Daniel Marsh.
   Each test names the item it proves; every one fails on the released 3.1 (run with OV_APP pointing at a copy of 3.1's app folder to see it). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];

test('item 1: every See more card and fold starts closed: on load, on an opened or restored file and when the page changes; a document read leaves its card closed', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/function closeAll\(\) \{ openSet = \{\}; keepOpen = \{\}; \}/.test(ui), 'one function closes every card and fold');
  assert.ok((ui.match(/closeAll\(\); cur = /g) || []).length >= 3, 'the menu, the pager and the Checks list close the cards when the page changes');
  assert.ok((ui.match(/closeAll\(\); state = /g) || []).length >= 4, 'a new, opened, restored or handed file starts closed');
  assert.ok(!/openSet\[r\.quote\.id\] = true/.test(ui) && !/openSet\[pr\.item\.id\] = true/.test(ui) && !/openSet\[gl\.item\.id\] = true/.test(ui), 'a quote, proposal or goal report read stays closed');
});

test('item 2 (Studio 3.5, Paul 14:57): a missing debt instalment and an FNA\'s death-related income portion come from the newest overview\'s matching block, then the newest old Fact Find; one figure, no candidates, amber until ticked', () => {
  const s = marsh(), q = calc.quotes(s, 'fna')[0], d = q.lines.find(l => l.type === 'debt'), de = q.lines.find(l => l.type === 'death');
  d.life.monthly = 'Not found'; d.lsd.monthly = 'Not found'; de.life.monthly = 'Not found'; delete d.oldsrc;
  assert.deepStrictEqual(docs.classify('Client Overview - 2024.xlsx', '1. Overview').block, 'oldfig', 'an overview in Excel');
  assert.deepStrictEqual(docs.classify('WR Overview - 10.12.25 - (Marsh, Daniel).pdf', '1. Overview \\ 2025').block, 'oldfig', 'an overview PDF');
  assert.deepStrictEqual(docs.classify('Fact Find (Audio to Text) - 01.06.25 - (Daniel Marsh).pdf', '2. Fact Find \\ 2025').block, 'oldfig', 'an old Fact Find PDF');
  docs.applyOldFigures(s, { date: '01/03/2025', blocks: [{ kind: 'policy', number: '700000001', debts: [{ name: d.debt, instalment: 99 }], deathIncomePortion: 1 }, { kind: 'fna', number: q.number, debts: [{ name: d.debt, instalment: 11000 }], deathIncomePortion: 15000 }] }, 'Client Overview - 2025.xlsx', '');
  assert.strictEqual(d.life.monthly, 11000, 'from the FNA block, never the policy block'); assert.strictEqual(de.life.monthly, 15000); assert.strictEqual(d.oldsrc['life.monthly'].file, 'Client Overview - 2025.xlsx');
  assert.ok(!d.via || !d.via['life.monthly'], 'no reference text on the table');
  const probs = check.run(s, { ran: true }).problems.filter(p => p.id === 'oldfig'); assert.strictEqual(probs.length, 1, 'ONE line in the Checks panel per document'); assert.match(probs[0].message, /newest overview Client Overview - 2025\.xlsx/);
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'factfind', debts: [{ name: d.debt, instalment: 11800 }] }] }, 'Fact Find - 01.06.25.pdf', '');
  assert.strictEqual(d.life.monthly, 11000, 'the old Fact Find only gives what the overview did not');
  const ui = app('js/ov-ui.js'); assert.ok(!/data-oldpick|useOldFigure|old documents differ/.test(ui + app('js/ov-check.js') + app('js/ov-docs.js')), 'the pick-list code is gone');
  store.accept(s, 'blocks.fna.quotes.0.lines.' + q.lines.indexOf(d)); assert.ok(!check.run(s, { ran: true }).problems.some(p => p.id === 'oldfig' && p.line === d.id), 'ticked: no longer to check');
  const typed = marsh(), tq = calc.quotes(typed, 'fna')[0], td = tq.lines.find(l => l.type === 'debt'), before = td.life.monthly;
  docs.applyOldFigures(typed, { date: '01/03/2024', blocks: [{ kind: 'fna', debts: [{ name: td.debt, instalment: 99 }] }] }, 'Client Overview - 2024.xlsx', ''); assert.strictEqual(td.life.monthly, before, 'a figure the quote printed is never replaced');
});

test('item 2: an old overview saved as Excel is read in the page as text, read only', async () => {
  const xml = (s) => Buffer.from(s, 'utf8');
  const files = { 'xl/sharedStrings.xml': xml('<sst><si><t>Home loan</t></si><si><t>Instalment</t></si></sst>'), 'xl/worksheets/sheet1.xml': xml('<worksheet><sheetData><row><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c><v>11500</v></c></row></sheetData></worksheet>') };
  const parts = [], central = []; let off = 0;
  Object.keys(files).forEach(name => { const raw = files[name], comp = zlib.deflateRawSync(raw), nm = Buffer.from(name); const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26); parts.push(lh, nm, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42); central.push(ch, nm); off += 30 + nm.length + comp.length; });
  const cd = Buffer.concat(central), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(Object.keys(files).length, 8); eo.writeUInt16LE(Object.keys(files).length, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  const zip = new Uint8Array(Buffer.concat(parts.concat([cd, eo])));
  const text = await docs.xlsxText(zip, u8 => zlib.inflateRawSync(Buffer.from(u8)));
  assert.strictEqual(text, 'Home loan | Instalment | 11500');
});

test('item 3: one ACI box on a policy (10% fixed or 7.5% + age rated); disability to 65 unless the schedule says 70; cession read; a policy\'s premium at the right end', () => {
  const ui = app('js/ov-ui.js');
  const pcs = ui.indexOf('function policyCard0(') >= 0 ? ui.indexOf('function policyCard0(') : ui.indexOf('function policyCard('),          /* Studio 3.10.19: the card's body is policyCard0 (policyCard adds the client text) */ pc = ui.slice(pcs, ui.indexOf('\n  function ', pcs + 10));
  assert.ok(/lab\('ACI', aciBox\(p, it\)\)/.test(pc) && !/ACI in short points/.test(pc) && !/lab\('ACI \(%\)'/.test(pc), 'the policy card: one ACI box; the percentage and short points boxes are gone (a quote keeps its own)');
  const s = marsh(), p = policy(s), at = s.blocks.policies.items.indexOf(p);
  store.setPath(s, 'blocks.policies.items.' + at + '.aciText', '7.5% + age rated', 'text'); assert.strictEqual(p.aci, 7.5); assert.strictEqual(calc.fmtAci(p), '7.5% + age rated');
  store.setPath(s, 'blocks.policies.items.' + at + '.aciText', '10% fixed', 'text'); assert.strictEqual(p.aci, 10);
  const pol = { lines: [], benefits: {} }; docs.applyPolicy(s, pol, { insurer: 'BrightRock', lines: [] }, 'BR schedule.pdf'); assert.strictEqual(pol.ipAge, 65); assert.strictEqual(pol.cession, false);
  docs.applyPolicy(s, pol, { insurer: 'BrightRock', ipAge: 70, ceded: true, lines: [] }, 'BR schedule.pdf'); assert.strictEqual(pol.ipAge, 70); assert.strictEqual(pol.cession, true);
  // Studio 3.10.2: the Monthly premium label may carry the small policy-fee line
  assert.ok(/'<tr class="tot prem"><td colspan="(?:9|' \+ \(N - 1\) \+ ')">Monthly premium' \+ \(T\.feeNote [^\n]*'<\/td><td class="c">' \+ \(calc\.isNum\(T\.premium\)/.test(ui), 'the Studio (Studio 3.4: the label over nine columns, the premium in the Premium column at the right end, for a policy and a quote alike; Studio 3.9.2: no rates in the bar, they show once in the heading)');
  assert.ok(/rows\.push\(\[\{ content: t\('Monthly premium'( \+ \(T\.feeNote[^\n]*?)?\)[^\n]*colSpan: (?:9|N - 1)[^\n]*\{ content: t\(AP\(T\.premium\)\), styles: \{ halign: 'right'/.test(app('js/ov-pdf.js')) && !/t\('Monthly premium' \+ \(T\.rates/.test(app('js/ov-pdf.js')), 'the PDF (Studio 3.9.2: the label alone, the rates once beside the number)');
});

test('item 4: the group benefits come from the newest statement found, with a plain note of its year until this review\'s statement replaces it', () => {
  const s = marsh();
  assert.match(calc.groupYearNote(s), /^These are 2025 benefits \(the newest group statement found, dated 15\/12\/2025\); a 2026 statement will replace them\.$/);
  s.blocks.group.items.filter(g => g.kind === 'risk')[0].statementDate = '10/02/2026'; assert.strictEqual(calc.groupYearNote(s), '', 'a 2026 statement: no note');
  assert.ok(/calc\.groupYearNote\(state\)/.test(app('js/ov-pdf.js')) && /calc\.groupYearNote\(s\)/.test(app('js/ov-present.js')) && /calc\.groupYearNote\(state\)/.test(app('js/ov-ui.js')), 'Studio, PDF and Presentation');
  assert.ok(/when no group statement is ticked, the newest found is/.test(app('js/ov-ui.js')), 'the Load always ticks the newest group statement');
});

test('item 5: the number beside a menu entry says "to check"', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/d\.n \+ ' to check<\/small>/.test(ui) && /c\.textContent = d\.n \+ ' to check'/.test(ui));
});

test('item 6: the Presentation shows every BrightRock policy\'s lines without a click', () => {
  const pr = app('js/ov-present.js');
  assert.ok(/every BrightRock policy shows ALL its lines/.test(pr) && /\+ lineTabs(?: \+ totTbl)?(?: \+ inShortList\([\s\S]{0,160}?\)\))?(?: \+ post)?;/.test(pr));
});

test('item 7: Client details keeps only who the client is and the three dates, as cards; the other keys stay in the file', () => {
  const ui = app('js/ov-ui.js'), cl = ui.slice(ui.indexOf('function clientHTML()'), ui.indexOf('/* ---------- the lines of a quote or a policy ---------- */'));
  ['First names', 'Surname', 'Date of birth', 'Broker', 'Overview date', 'Date of the meeting', 'Astute report date'].forEach(l => assert.ok(cl.indexOf("lab('" + l + "'") >= 0, l));
  ['header.netIncome', 'header.grossIncome', 'header.disabilityAge', 'header.sevRequest', 'header.premiumBudget'].forEach(k => assert.ok(cl.indexOf(k) < 0, k + ' is off the page'));
  assert.ok(/class="ccard"/.test(cl), 'cards');
  const s = store.blank(); s.header.netIncome = 90000; assert.strictEqual(store.fromJSON(store.toJSON(s)).header.netIncome, 90000, 'the key is kept');
});

test('item 8 (already the rule since Studio 2.5, kept): from the past only the newest: an old reduced or shortfall quote is not shown, the newest FNA is shown with its year, every investment and fund', () => {
  const s = marsh();
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: '190000009', date: '10/03/2025', premium: 2000, lines: [{ type: 'household', life: { lump: 100000 } }] }, 'BR Reduced - 190000009 - R2000.00 - 10.03.25 - (D Marsh).pdf');
  assert.strictEqual(calc.quotes(s, 'reduced').length, 0); assert.strictEqual(calc.rawQuotes(s, 'reduced').length, 1, 'kept in the file, out of view');
  assert.match(calc.earlierOf(s, calc.quotes(s, 'fna')[0]).text, /latest FNA is from 2025/);
  assert.strictEqual(calc.retirementFunds(s).length, 2);
});

test('item 9: Another broker on the Business page\'s Keyman row', () => {
  assert.ok(/bkCell\(\{ ffBroker: p\.broker \}, 'business'\)/.test(app('js/ov-ui.js')), 'Studio 3.5.3: the business row\'s broker through calc.brokerOf');
  assert.strictEqual(calc.brokerWord('Other broker', 'business').text, 'Another broker');
});

/* Item 10 (Paul, 2 December 09:42): the BrightRock income balance rule, on the initial FNA and the current policy schedule only */
const fna = s => calc.quotes(s, 'fna')[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];
const balanceChecks = s => check.run(s, { ran: true }).problems.filter(x => x.id === 'balance');

test('item 10: a balanced FNA shows no red and no balance check; Studio 3.5 (Paul): a current policy schedule is never judged', () => {
  const s = marsh();
  assert.ok(calc.incomeBalance(fna(s)).ok); assert.strictEqual(calc.incomeBalance(policy(s)), null, 'the policy is never judged');
  assert.deepStrictEqual(calc.incomeBalance(fna(s)).totals, { life: 60000, lsd: 60000, ip: 60000 });
  assert.strictEqual(balanceChecks(s).length, 0);
});

test('item 10: an FNA with a missing debt instalment is red under life cover AND lump sum disability, with the short sentence and one amber check; the schedule is not', () => {
  const s = marsh();
  [fna(s), policy(s)].forEach(x => { const d = ofType(x, 'debt'); d.life.monthly = null; d.lsd.monthly = 'Not found'; delete d.oldsrc; });
  const b = calc.incomeBalance(fna(s));
  assert.strictEqual(b.ok, false); assert.strictEqual(b.red.life, true); assert.strictEqual(b.red.lsd, true); assert.strictEqual(b.red.ip, false);
  assert.strictEqual(b.sentence, 'Does not balance: the monthly instalment of House - Oakview is missing (No information available).', 'Studio 3.10.7: the missing figure is named, never the vague sentence');
  assert.strictEqual(calc.incomeBalance(policy(s)), null);
  const ch = balanceChecks(s); assert.strictEqual(ch.length, 1, 'one check, the FNA\'s');
  assert.ok(/Missing: the monthly instalment of House - Oakview\./.test(ch[0].message), ch[0].message);
  assert.strictEqual(calc.cellVal(ofType(policy(s), 'debt'), 'life', 'monthly', policy(s)), calc.NO_INFO, 'the schedule\'s missing instalment reads No information available');
});

test('item 10: the missing instalment is filled from the newest overview into BOTH life cover and lump sum disability, each from its own block; never worked out from the rule', () => {
  const s = marsh();
  [fna(s), policy(s)].forEach(x => { const d = ofType(x, 'debt'); d.life.monthly = null; d.lsd.monthly = null; delete d.via; delete d.oldsrc; });
  assert.ok(!/incomeBalance|net income/.test(app('js/ov-docs.js').split('function applyOldFigures')[1].split('\n  function ')[0]), 'the fill never uses the rule');
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', debts: [{ name: 'House - Oakview', instalment: 11500 }] }, { kind: 'fna', number: '110000001', debts: [{ name: 'House - Oakview', instalment: 11500 }] }] }, 'Client Overview 2025.xlsx', '01/06/2025');
  [fna(s), policy(s)].forEach(x => { const d = ofType(x, 'debt'); assert.strictEqual(d.life.monthly, 11500); assert.strictEqual(d.lsd.monthly, 11500); assert.strictEqual(d.oldsrc['lsd.monthly'].file, 'Client Overview 2025.xlsx'); });
  assert.ok(calc.incomeBalance(fna(s)).ok);
});

test('item 10: a missing death-related income portion shows "No information available" under life cover only (plain amber), out of the total; the FNA row stays red, the schedule is never judged', () => {
  const s = marsh();
  [fna(s), policy(s)].forEach(x => {
    const dl = ofType(x, 'death'); dl.life.monthly = null;
    assert.strictEqual(calc.cellVal(dl, 'life', 'monthly', x), x.kind ? calc.NO_INFO : 'N/A', 'Studio 3.8.1 (Paul): a quote shows Not available; a current policy with no income portion shows N/A');
    assert.strictEqual(calc.cellVal(dl, 'lsd', 'monthly', x), 'N/A');
  });
  const b = calc.incomeBalance(fna(s)); assert.strictEqual(b.red.life, true); assert.strictEqual(b.red.lsd, false); assert.deepStrictEqual(b.missing.map(m => m.pillars), [['life']]);
  assert.strictEqual(calc.incomeBalance(policy(s)), null);
  balanceChecks(s).forEach(c => assert.ok(/Missing: the death-related income portion\./.test(c.message)));
});

test('item 10: a servicing change, a reduced, shortfall or comparative quote and a counter offer are never judged', () => {
  const s = marsh(), sv = calc.allQuotes(s).filter(q => q.kind === 'svchange')[0], t = calc.shownTotals(sv);
  assert.ok(t.life.monthly !== t.lsd.monthly, 'its totals differ');
  assert.strictEqual(calc.incomeBalance(sv), null);
  ['reduced', 'shortfall', 'comparative', 'svreduced'].forEach(k => assert.strictEqual(calc.balanceApplies({ kind: k, insurer: 'BrightRock', lines: [] }), false, k));
  assert.strictEqual(calc.balanceApplies({ kind: 'svfna', insurer: 'BrightRock', lines: [] }), true, 'an FNA filed as a Servicing FNA');
  assert.strictEqual(calc.balanceApplies({ kind: 'fna', insurer: 'BrightRock', counterOf: 'q1', lines: [] }), false);
  assert.strictEqual(calc.balanceApplies({ insurer: 'Liberty', lines: [] }), false, 'another insurer');
  assert.strictEqual(balanceChecks(s).length, 0);
});

test('item 10: the Studio draws the red totals and the sentence from the one function (since 3.10.20 never the PDF or the Presentation)', () => {
  assert.ok(/calc\.incomeBalance\(/.test(app('js/ov-ui.js')) && /bal\.sentence/.test(app('js/ov-ui.js')), 'the Studio');
  ['js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(!/bal\.sentence/.test(app(f)), f + ': Studio 3.10.20: the balance sentence is an internal check, never in the PDF or the Presentation'));
  ['js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.NO_INFO/.test(app(f)), f + ': No information available'));
});
