'use strict';
/* Client Overview Studio 3.8 (Paul, 04/12/2026 11:16, spec 20.16, relayed by the Fix Skills chat: "fix this once and for all"). On the INVENTED client Lena Voss (tests/fixtures/lena-voss.js),
   shaped like the real client's full folder. Every test fails on the released 3.7 (run with OV_APP pointing at a copy of 3.7's app folder). */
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
const clone = x => JSON.parse(JSON.stringify(x));
const names = LV.FILES.map(f => f.name);
const place = (s, data, name) => docs.placeGroupDoc(s, clone(data), name, { names });
const risks = s => calc.groupItems(s).filter(g => g.kind === 'risk');
const funds = s => calc.groupItems(s).filter(g => g.kind !== 'risk');
const sv = (s, cp) => calc.allQuotes(s).filter(q => q.number === cp)[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('item 1: a group or fund document is never a personal risk policy, whatever folder it is filed in (an old benefit statement in the BrightRock policy folder\'s Policy Schedules/2023)', () => {
  const old = LV.FILES[0];
  assert.strictEqual(docs.classify(old.name, old.dir).block, 'group', 'its name says what it is');
  const ui = app('js/ov-ui.js');
  assert.ok(/block = o\.block \|\| \(cls && cls\.block === 'group' \? 'group' : file\.wrBlock\)/.test(ui), 'the folder never makes a group document a policy');
  assert.ok(/data\.docKind/.test(ui) && /"docKind"/.test(app('js/ov-docs.js')), 'a document read as a schedule that says it is a group or fund statement is read again as one');
  const s = LV.build(OV), before = calc.active(s.blocks.policies.items).length;
  place(s, LV.OLD_COMBINED, old.name);
  assert.strictEqual(calc.active(s.blocks.policies.items).length, before, 'no second personal policy');
});

test('item 2: only the CURRENT employer\'s group documents load (the newest Group Risk Benefits analysis names it, even when the Fact Find still names the old one); an old employer\'s are dropped, not shown', () => {
  const s = LV.build(OV);
  assert.strictEqual(docs.currentEmployer(s, names), 'Corvane Logistics');
  const r = place(s, LV.OLD_COMBINED, LV.FILES[0].name);
  assert.ok(r.dropped, 'the old employer\'s statement is dropped'); assert.match(r.why, /Brennan Mills/);
  assert.ok(!calc.groupItems(s).some(g => (g.statements || []).some(x => /Brennan/.test(x.file))), 'never attached to anything');
  assert.ok(!calc.groupItems(s).some(g => calc.isNum(g.value) && g.value === 95000), 'its fund value is nowhere');
  place(s, LV.ANALYSIS, LV.FILES[1].name);
  assert.strictEqual(risks(s)[0].life.amount, 2100000, 'the current employer\'s analysis fills the group risk');
});

test('item 3: a combined statement (group risk + fund) fills BOTH: risk benefits to Group risk benefits, the fund to its row, the SAME document attached to both', () => {
  const s = LV.build(OV), name = 'Corvane Pension Fund - benefit statement - 30.09.26.pdf';
  const r = place(s, LV.COMBINED_NOW, name);
  assert.strictEqual(r.role, 'both');
  const rk = risks(s)[0], fd = funds(s)[0];
  assert.strictEqual(rk.lsd.amount, 1400000); assert.strictEqual(rk.ip.amount, 38000);
  assert.strictEqual(fd.docv.v.value, 214000, 'the statement\'s fund value on the fund row (the newer Fact Find figure still shows beside it, the 3.0 rule)'); assert.strictEqual(funds(s).length, 1, 'the Fact Find\'s one fund row, updated');
  assert.ok(!calc.isNum(rk.value), 'no fund value on the risk item');
  assert.ok(rk.statements.some(x => x.file === name) && fd.statements.some(x => x.file === name), 'the same document on both');
});

test('item 4: the headings read Group risk benefits and Retirement and pension / provident funds (menu, screen, PDF, Presentation)', () => {
  assert.strictEqual(schema.pagesById.group.title, 'Group risk benefits');
  assert.strictEqual(schema.pagesById['now:retire'].title, 'Retirement and pension / provident funds');
  assert.strictEqual(schema.blocksById.group.title, 'Group risk benefits');
  const pres = app('js/ov-pres.js'); assert.ok(/l: 'Group risk benefits'/.test(pres) && /l: 'Retirement and pension \/ provident funds'/.test(pres));
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js', 'js/ov-pres.js', 'js/ov-schema.js'].forEach(f => assert.ok(!/'Group benefits'|>Group benefits<|'Retirement funds'/.test(app(f)), f + ' has no old heading'));
});

test('item 5: the group scheme\'s provider is the EMPLOYER the Group Risk Benefits document names (never the administrator); empty cells N/A; the statements are on the page, not only under See more', () => {
  const s = LV.build(OV); place(s, LV.ANALYSIS, LV.FILES[1].name);
  assert.strictEqual(risks(s)[0].provider, 'Corvane Logistics');
  const ui = app('js/ov-ui.js');
  assert.ok(!/<span class="none">&ndash;<\/span>'\)\);\s*\n\s*var ends/.test(ui) && /: '<span class="na">N\/A<\/span>'\)\);/.test(ui), 'an empty amount cell is N/A');
  assert.ok(/\(o \? groupCard\(it, i\) : stmtsHTML\(it, 'blocks\.group\.items\.' \+ i, 'studio'\)\)/.test(ui), 'the statements card shows without See more');
  assert.ok(/zero \? 'Not supplied' : 'N\/A'\)/.test(app('js/ov-pdf.js')), 'the PDF too');
});

test('item 6: a figure the quote does not print comes from the newest overview INCLUDING this review\'s, only from the block with the SAME CP number; never another quote\'s; none: Not available', () => {
  const pk = docs.pickOldSources(LV.FILES.filter(f => /Overview/.test(f.name)).map(f => ({ name: f.name, dir: f.dir, item: f.name })), 20261201);
  assert.match(pk.overview.item, /04\.12\.26/, 'this review\'s own overview is read');
  const s = LV.build(OV);
  docs.applyOldFigures(s, clone(LV.OVERVIEW_2025), LV.FILES[10].name, '20/11/2025');
  [LV.CP.shortfall, LV.CP.reduced, LV.CP.increase].forEach(cp => assert.notStrictEqual(ofType(sv(s, cp), 'death').life.monthly, 21016, cp + ': never the figure of another quote number (the 2025 overview\'s only quote block is CP ' + LV.CP.other + ')'));
  assert.strictEqual(calc.cellVal(ofType(sv(s, LV.CP.shortfall), 'death'), 'life', 'monthly', sv(s, LV.CP.shortfall)), 'Not available', 'nothing for that number: Not available');
  docs.applyOldFigures(s, clone(LV.OVERVIEW_2026), LV.FILES[11].name, '04/12/2026');
  assert.strictEqual(ofType(sv(s, LV.CP.shortfall), 'death').life.monthly, 30000, 'the same CP number\'s block of this review\'s overview');
  assert.strictEqual(ofType(sv(s, LV.CP.reduced), 'death').life.monthly, 26000);
});

test('item 6: the order is the quote\'s e-mail, then the newest overview (same CP), then the current Fact Find, then the older Fact Find', () => {
  const s = LV.build(OV), q = sv(s, LV.CP.increase), d = ofType(q, 'death');
  docs.applyOldFigures(s, clone(LV.OVERVIEW_2026), LV.FILES[11].name, '04/12/2026');
  assert.strictEqual(d.life.monthly, 30000);
  docs.applyBrEmail(s, { quotes: [{ number: LV.CP.increase, deathIncomePortion: 31500 }] }, 'BrightRock e-mail.eml', { date: '03/12/2026' });
  assert.strictEqual(d.life.monthly, 31500, 'the quote\'s own e-mail comes before the overview');
  const s2 = LV.build(OV), dl = ofType(sv(s2, LV.CP.increase), 'debt'); dl.life.monthly = null; dl.lsd.monthly = null; check.settleAll(s2);
  assert.strictEqual(dl.oldsrc['life.monthly'].kind, 'factfind-json', 'the current Fact Find fills an empty instalment');
  docs.applyOldFigures(s2, { date: '04/12/2026', blocks: [{ kind: 'quote', number: LV.CP.increase, debts: [{ name: 'House - Ridgeway', instalment: 12650 }] }] }, LV.FILES[11].name, '04/12/2026');
  const ffv = s2.factFind.facts.debts.filter(x => x.inst)[0] ? dl.life.monthly : null; assert.strictEqual(dl.oldsrc['life.monthly'].kind, 'factfind-json', 'Studio 3.10.5 (Paul 18:34): the Fact Find comes before the overview for a debt\'s instalment'); assert.strictEqual(dl.ovInst.v, 12650, 'the overview\'s figure is kept for the check');
  docs.applyOldFigures(s2, { date: '01/02/2019', blocks: [{ kind: 'factfind', debts: [{ name: 'House - Ridgeway', instalment: 1 }] }] }, 'WR Fact Find - 01.02.19 - (Lena Voss).pdf', '01/02/2019');
  assert.strictEqual(dl.life.monthly, ffv, 'an older Fact Find never replaces it');
});

test('item 7: a debt line matched to a Fact Find debt by its balance and term (named differently) takes that debt\'s bank', () => {
  const s = LV.build(OV); check.settleAll(s);
  const d = ofType(sv(s, LV.CP.shortfall), 'debt');
  assert.strictEqual(d.debt, 'House - Elmwood (Primary)'); assert.strictEqual(d.docDebt, 'House - Ridgeway', 'Studio 3.10.16 (rule B4): the Fact Find\'s name, the quote\'s kept in docDebt'); assert.strictEqual(d.bank, 'Absa', 'the quote\'s House - Ridgeway is the Fact Find\'s House - Elmwood (Primary): same balance and term');
  const s2 = LV.build(OV), d2 = ofType(sv(s2, LV.CP.shortfall), 'debt'); d2.life.lump = 1900000; check.settleAll(s2);
  assert.ok(!d2.bank, 'another balance is another debt (a new bond): no bank carried');
});

test('item 8: no cell is left empty while a source on file holds it (every death-related income portion, every instalment, every bank of every BrightRock quote)', () => {
  const s = LV.build(OV); check.settleAll(s);
  docs.applyOldFigures(s, clone(LV.OVERVIEW_2026), LV.FILES[11].name, '04/12/2026'); check.settleAll(s);
  const blocks = LV.OVERVIEW_2026.blocks, ff = LV.FF.l.debts[0].d, holes = [];
  calc.allQuotes(s).forEach(q => calc.activeLines(q).forEach(l => {
    const b = blocks.filter(x => x.number === q.number)[0];
    if (l.type === 'death' && b && calc.isNum(b.deathIncomePortion) && !calc.isNum(l.life.monthly)) holes.push(q.number + ' death income');
    if (l.type === 'death' && b && l.life.monthly === 0) holes.push(q.number + ' death income R0');
    if (l.type === 'debt' && !calc.isNum(l.life.monthly)) holes.push(q.number + ' instalment');
    if (l.type === 'debt' && ff.prov && !l.bank) holes.push(q.number + ' bank');
  }));
  assert.deepStrictEqual(holes, [], 'every value a source on file holds is on the page');
});

test('item 9: an FNA (servicing or new business) is shown ONLY under Needs & shortfall', () => {
  const s = LV.build(OV), f = store.addQuote(s, 'svfna'); f.insurer = 'BrightRock'; f.number = LV.CP.fna; f.date = '20/11/2026'; f.lines = LV.quoteLines().map(l => store.newLine(l.type, l));
  assert.deepStrictEqual(calc.reviewQuotes(s, 'svFna'), [], 'never on Servicing quotes'); assert.deepStrictEqual(calc.reviewQuotes(s, 'fna'), []);
  assert.strictEqual(calc.fnaShown(s).quote, f, 'on Needs & shortfall');
  assert.strictEqual(calc.reviewQuotes(s, 'svShortfall').length, 1, 'the servicing shortfall, reduced and increase quotes stay on Servicing quotes');
  assert.ok(/if \(id === 'fna' \|\| id === 'svFna'\) return NEEDS;/.test(app('js/ov-ui.js')), 'the screen');
  assert.ok(/if \(!fs\.last\) \{ chainOf\(state, q(?:, schema\.blockOfQuote\[q\.kind\])?\)\.forEach/.test(app('js/ov-pdf.js')), 'the PDF draws the whole FNA quote block, with its counter offers, on Needs & shortfall');
});

test('item 10 and 3.7.1: the PDF and the Presentation show only the Value of your change moment pay-out table; a single Fact Find contribution shows on the pension row (POI needed only for the employer)', () => {
  assert.ok(/var CONTENT_ONLY_VALUE = true;/.test(app('js/ov-pdf.js')) && /if \(CONTENT_ONLY_VALUE\) return y;/.test(app('js/ov-pdf.js')), 'the PDF stops after the value table');
  assert.ok(/function cmpMoreView\(cb\) \{\n    if \(cb\) return '';/.test(app('js/ov-present.js')), 'the Presentation shows no monthly payments or projections');
  const s = LV.build(OV), f = calc.retirementFunds(s).filter(x => x.block === 'group')[0];
  assert.strictEqual(f.employee, 3100, 'the Fact Find\'s one contribution figure'); assert.strictEqual(f.employeeFrom, 'Fact Find'); assert.strictEqual(f.employer, null, 'the employer split stays POI needed');
  assert.ok(fs.existsSync(path.join(APP, '..', 'docs', 'OVERVIEW-CONTENT-STANDARD.md')), 'the content standard is written down');
});

test('the page is 3.8, the layout stays 0.1; the changed scripts carry new tags', () => {
  assert.ok(/^3\.(8(\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-pres'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261204[bcdefghij]|20261205[ab]|20261208[abcdef]|20261209[abcdfghijk]|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(app('overview.html')), f));
});
