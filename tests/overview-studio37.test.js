'use strict';
/* Client Overview Studio 3.7 (Paul's GO of 04/12/2026 09:18, relayed by the Fix Skills chat; spec section 20.15): what Load from client folder got wrong on a real review client. On the INVENTED client Mira Dekker
   (tests/fixtures/mira-dekker.js) only. Every test fails on the released 3.6.1 (run with OV_APP pointing at a copy of 3.6.1's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, check, docs, store } = OV;
const MD = require('./fixtures/mira-dekker.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));

function mira() {
  const s = store.blank(); s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026';
  store.fillFromFactFind(s, JSON.stringify(MD.FF), MD.FILE);
  s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026';
  const pol = s.blocks.policies.items[0];
  docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700900001', doc: '01/03/2022', premium: 2100, aci: 10, baseIncrease: 3, lines: clone(MD.POLICY_LINES) }, 'BR Personal Covers - 700900001 - Policy Schedule.pdf');
  return s;
}
const place = (s, d) => (docs.placeGroupDoc ? docs.placeGroupDoc(s, clone(d.data), d.name) : null);
const funds = s => calc.groupItems(s).filter(g => g.kind !== 'risk');
const risks = s => calc.groupItems(s).filter(g => g.kind === 'risk');

test('item 1: the Group Risk Benefits analysis is the risk source, whatever order the documents are read in; the provider comes from it, never the old Fact Find name; a fund booklet never becomes the risk source', () => {
  [[MD.BOOKLET, MD.ANALYSIS], [MD.ANALYSIS, MD.BOOKLET]].forEach(order => {
    const s = mira(); order.forEach(d => place(s, d));
    const r = risks(s); assert.strictEqual(r.length, 1, 'ONE group risk item');
    assert.strictEqual(r[0].provider, 'Hartwell Engineering', 'the provider from the document (the Fact Find said Northwind Ltd, the old employer)');
    assert.strictEqual(r[0].life.amount, 2400000); assert.strictEqual(r[0].ip.amount, 41000); assert.strictEqual(r[0].ip.endAge, '65');
    assert.match(String(r[0].src && r[0].src.file), /Group Risk Benefits/, 'the analysis is the source, never the booklet');
  });
  const s = mira(); place(s, MD.ANALYSIS); place(s, { name: 'Hartwell benefit statement - 01.06.26.pdf', data: { provider: 'Hartwell', statementDate: '01/06/2026', life: { amount: 1000000 } } });
  assert.strictEqual(risks(s)[0].life.amount, 2400000, 'a weaker document read later is attached, not used for the figures');
});

test('item 2: a group item takes every statement found for it (one per document), each viewable', () => {
  const s = mira(); place(s, MD.ANALYSIS); place(s, { name: 'Hartwell membership certificate - 01.03.26.pdf', data: { provider: 'Hartwell', statementDate: '01/03/2026', life: { amount: 900000 } } });
  const r = risks(s)[0]; assert.deepStrictEqual(r.statements.map(x => x.file), [MD.ANALYSIS.name, 'Hartwell membership certificate - 01.03.26.pdf']);
  const j = store.fromJSON(store.toJSON(s)); assert.strictEqual(calc.groupItems(j).filter(g => g.kind === 'risk')[0].statements.length, 2, 'kept when the file is saved and opened');
  const v = app('js/ov-view.js'); assert.ok(/\\\.statements\\\.\(\\d\+\)/.test(v), 'View opens blocks.group.items.N.statements.K');
  assert.ok(/stmtsHTML\(it, p, 'studio'\)/.test(app('js/ov-ui.js')) && /\.statements\.' \+ k/.test(app('js/ov-present.js')), 'a View button for each statement on the screen and in the Presentation');
});

test('item 3: a fund booklet fills the Fact Find\'s ONE fund row (kind from the document: a Pension Fund), never a second row; its death benefit kept; the shortfall counts one fund', () => {
  const s = mira(); assert.strictEqual(funds(s).length, 1, 'the Fact Find has one provident row');
  place(s, MD.BOOKLET);
  const f = funds(s); assert.strictEqual(f.length, 1, 'updated, never a second row');
  assert.strictEqual(f[0].kind, 'pension', 'Hartwell Pension Fund is a pension fund (it was saved as provident)');
  assert.strictEqual(f[0].deathBenefit, 1800000);
  assert.strictEqual(calc.retirementFunds(s).length, 1, 'Retirement funds lists one fund, so the shortfall subtracts it once');
});

test('item 3: an Alex Forbes fund statement is a retirement fund document, never an investment', () => {
  const c = docs.classify(MD.FORBES.name, 'Mira Dekker \\ 6. Policy Schedules');
  assert.strictEqual(c && c.block, 'group');
  const ui = app('js/ov-ui.js'); assert.ok(/D\.placeGroupDoc\(state, gd, name[,)]/.test(ui) && /block === 'investments' && !o\.target && D\.fundKindOf/.test(ui), 'a fund statement read as an investment goes to its fund row');
});

test('item 4: a quote of this review the Fact Find did not ask for is ticked and loaded, and marked amber "not asked for in the Fact Find"', () => {
  const s = mira(); const q = store.addQuote(s, 'svshortfall'); q.insurer = 'BrightRock'; q.number = '127880001'; q.date = '02/12/2026';
  assert.strictEqual(calc.needed(s, 'svShortfall').by, 'added', 'the Fact Find asks for a new business FNA only');
  assert.ok(check.run(s).problems.some(p => p.id === 'notasked' && p.block === 'svShortfall' && /Not asked for in the Fact Find/.test(p.message)), 'an amber line');
  assert.match(calc.checklist(s).rows.svShortfall.text, /^Not asked for in the Fact Find/);
  assert.ok(!/notAsked\.has\(f\)\) return false/.test(app('js/ov-ui.js')), 'tickPlan no longer leaves it unticked');
});

test('item 5 (Studio 3.10.24 item 1: a schedule\'s instalment never the current Fact Find\'s): a debt the spouse pays shows its instalment N/A with a red note; a joint debt keeps its note; never counted, never missing', () => {
  const s = mira(); check.settleAll(s); const p = s.blocks.policies.items[0], T = calc.stdTable(p, s);
  const house = T.rows.filter(r => r.type === 'debt' && /Kloof/.test(r.line.debt))[0], car = T.rows.filter(r => r.type === 'debt' && /Car/.test(r.line.debt))[0];
  assert.strictEqual(house.cells.life.monthly, 'N/A'); assert.strictEqual(house.cells.lsd.monthly, 'N/A');
  assert.strictEqual(house.payNote, 'Monthly instalment paid by spouse');
  /* Studio 3.10.24 (item 1, Paul 12/12 14:53): on a policy SCHEDULE the instalment is never the current Fact Find's (it was 3100, the client's half); the payer rule and its note stay */
  assert.strictEqual(car.cells.life.monthly, calc.NO_INFO, 'no document of its time gives it: Not available, never the current Fact Find\'s half'); assert.strictEqual(car.payNote, '50% of instalment paid by spouse');
  assert.strictEqual(calc.totals(p).life.monthly, 30000, 'the spouse\'s instalment is not counted');
  assert.ok(!check.run(s).problems.some(x => x.line === house.line.id), 'never named as missing');
  assert.ok(/r\.payNote/.test(app('js/ov-pdf.js')) && /r\.payNote/.test(app('js/ov-present.js')) && /r\.payNote/.test(app('js/ov-ui.js')), 'on the screen, in the PDF and in the Presentation');
});

test('item 6: the overview\'s saved file and its PDF are "WR Overview - (Surname, Name) - updated dd.mm.yy", never the office\'s "WR Overview - dd.mm.yy - (Surname, Name)"', () => {
  const s = mira();
  assert.strictEqual(schema.fileName(s), 'WR Overview - (Dekker, Mira) - updated 04.12.26');
  assert.ok(schema.sitamahName('WR Overview - 04.12.26 - (Dekker, Mira).pdf') && !schema.sitamahName(schema.fileName(s)));
  assert.ok(/function pdfName\(\) \{ return ovJsonName\(\) \+ '\.pdf'; \}/.test(app('js/ov-ui.js')), 'the PDF has the overview\'s own name');
});

test('item 7 (REPLACED by Studio 3.8, Paul item 6): the newest overview is read, INCLUDING the one prepared for this review; a figure is taken only from its block with the same CP number', () => {
  const pk = docs.pickOldSources([{ name: 'WR Overview - 04.12.26 - (Dekker, Mira).pdf', dir: '1. Overview \\ 2026', date: '04/12/2026', item: 'today' }, { name: 'WR Overview - 20.11.25 - (Dekker, Mira).pdf', dir: '1. Overview \\ 2025', date: '20/11/2025', item: 'last' }], 20261201);
  assert.strictEqual(pk.overview && pk.overview.item, 'today');
  assert.ok(pk.older.some(x => x.item === 'last') && !pk.skipped.some(x => x.item === 'last'), 'Studio 3.10.25 (item 4): the older one is read only while a figure is still missing (it was never read)');
});

test('item 8: the policy\'s own guide is also looked for by its policy number (BR CMPO - <policy no>, Policy Schedules); the schedule\'s annual benefit increase per need, the debt\'s 0% shown', () => {
  const ui = app('js/ov-ui.js'); assert.ok(/function policyGuideSearch\(client, nums\)/.test(ui) && /q\.quoteNo[^;]*q\.policyNo/.test(ui), 'both numbers');
  assert.ok(/ANNUAL BENEFIT INCREASE/.test(app('js/ov-docs.js')), 'the schedule reading asks for each need\'s increase');
  const s = mira(), p = s.blocks.policies.items[0];
  assert.deepStrictEqual(calc.stdTable(p, s).rows.map(r => r.abi.na ? 'N/A' : r.abi.v), [3, 0, 0, 3, 3]);
});

test('item 9: a Capital Legacy will number, start date and premium from an older overview fill the empty will line; a Capital Legacy document is a will document, never a personal risk policy', () => {
  const s = mira(); docs.applyOldFigures(s, { date: '20/11/2025', blocks: [], will: { company: 'Capital Legacy', policyNo: 'PN5550001', startDate: '01/05/2021', premium: 151.2 } }, 'WR Overview - 20.11.25 - (Dekker, Mira).pdf', '20/11/2025');
  const w = s.blocks.other.items.filter(i => i.key === 'will')[0];
  assert.deepStrictEqual([w.company, w.policyNo, w.startDate, w.premium, w.st], ['Capital Legacy', 'PN5550001', '01/05/2021', 151.2, 'verify']);
  assert.strictEqual(docs.classify('Capital Legacy - Will - PN5550001.pdf', 'Mira Dekker').block, 'other');
});

test('the page is 3.7 or later, the layout stays 0.1; the changed scripts carry new tags', () => {
  assert.ok(/^3\.[789](\.[12])?$|^3\.9\.[134]$|^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-view'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261204[abcdefghij]|20261205[ab]|20261208[abcdef]|20261209[abcdfghijk]|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(app('overview.html')), f));
});
