'use strict';
/* Client Overview Studio 3.10.2 (Paul's GO 08/12 12:37, relayed by the Fix Skills chat), item 1: the classic overview (a PDF printed from Excel, or its .xlsx) is read ON THIS COMPUTER from its text, and the
   death-related (WOL) income portion of every BrightRock policy and quote is filled from the block with the same number; every policy and quote is reported. INVENTED client Lena Voss and invented figures only;
   the layout is the one the Fix Skills chat read from a real classic overview (the heading line with the insurer and number, DEATH RELATED NEEDS with the lump, On my death, (WOL) with the income portion). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, docs } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

/* The text layer of a classic overview as the page's PDF reader gives it: one line per row, the cells joined with ' | ' */
const PDF_TEXT = [
  'WR OVERVIEW | Lena Voss | 08/12/2026',
  'CURRENT PERSONAL COVERS',
  'BRIGHTROCK | 700700001 | DOC | 01/03/2020',
  'HOUSEHOLD | R 1,000,000.00 | R 500,000.00 | R 1,200,000.00 | 1 month',
  'R 25,000.00',
  'DEATH RELATED NEEDS | R 200,000.00',
  'On my death',
  '(WOL) | R 4,500.00',
  'FINANCIAL NEEDS ANALYSIS',
  'NOT ACCEPTED BRIGHTROCK FNA | 130000009 | 12/12/2023',
  'DEATH RELATED NEEDS | R 300,000.00',
  'On my death',
  '(WOL) | R 6,100.00',
  'PROPOSED PERSONAL COVER',
  'BRIGHTROCK SERVICING | 130000001 | on 700700001',
  'DEATH RELATED NEEDS | R 2,500,000.00',
  'On my death',
  '(WOL) | R 5,200.00',
  'BRIGHTROCK SERVICING | 130000002 | on 700700001',
  'DEATH RELATED NEEDS | R 2,500,000.00',
  'On my death',
].join('\n');

/* A stored (not compressed) .xlsx with one sheet holding the same rows, the figures as plain numbers the way Excel keeps them */
function xlsxOf(rows) {
  const ss = [], idx = t => { let i = ss.indexOf(t); if (i < 0) { ss.push(t); i = ss.length - 1; } return i; };
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const sheet = '<worksheet><sheetData>' + rows.map(r => '<row>' + r.map(c => typeof c === 'number' ? '<c><v>' + c + '</v></c>' : '<c t="s"><v>' + idx(c) + '</v></c>').join('') + '</row>').join('') + '</sheetData></worksheet>';
  const strings = '<sst>' + ss.map(t => '<si><t>' + esc(t) + '</t></si>').join('') + '</sst>';
  const files = [['xl/sharedStrings.xml', strings], ['xl/worksheets/sheet1.xml', sheet]].map(([n, d]) => [Buffer.from(n), Buffer.from(d)]);
  const parts = [], central = []; let off = 0;
  files.forEach(([name, data]) => {
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(0, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(0, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, name, data); central.push(ch, name); off += 30 + name.length + data.length;
  });
  const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat(parts.concat([cd, end])));
}
const XLSX_ROWS = [
  ['CURRENT PERSONAL COVERS', 'BRIGHTROCK', '700700001', 'DOC', 43891],
  ['DEATH RELATED NEEDS', 200000],
  ['On my death'],
  ['(WOL)', 4500],
  ['PROPOSED PERSONAL COVER', 'BRIGHTROCK SERVICING', '130000001', 'on 700700001'],
  ['DEATH RELATED NEEDS', 2500000],
  ['On my death'],
  ['(WOL)', 5200],
];
const inflate = u8 => zlib.inflateRawSync(Buffer.from(u8));

function lena() {
  const s = LV.build(OV), p = s.blocks.policies.items[0];
  p.lines.filter(l => l.type === 'death')[0].life.monthly = null;          // the schedule does not print it (Paul's real case: the box empty, red "Income portion p.m. needed")
  return s;
}
const quoteNo = (s, no) => { let hit = null; OV.schema.QUOTE_KINDS.forEach(k => calc.quotes(s, OV.schema.blockOfQuote[k]).forEach(q => { if (q.number === no) hit = q; })); return hit; };
const deathOf = x => x.lines.filter(l => l.type === 'death')[0];

test('3.10.2 item 1: the classic overview\'s text is cut into blocks by heading (policy, FNA, servicing quote) with each block\'s death-related (WOL) income portion', () => {
  assert.strictEqual(typeof docs.classicBlocks, 'function', 'the page has a local reader of the classic overview');
  const r = docs.classicBlocks(PDF_TEXT), by = n => r.blocks.filter(b => b.number === n)[0];
  assert.deepStrictEqual([by('700700001').kind, by('700700001').deathIncomePortion], ['policy', 4500], 'the policy block: the figure on the line under DEATH RELATED NEEDS, not the lump');
  assert.deepStrictEqual([by('130000009').kind, by('130000009').deathIncomePortion], ['fna', 6100], 'the FNA block');
  assert.deepStrictEqual([by('130000001').kind, by('130000001').policyNo, by('130000001').deathIncomePortion], ['quote', '700700001', 5200], 'a servicing quote block: its own CP number, the policy it is on');
  assert.strictEqual(by('130000002').deathIncomePortion, null, 'a block that prints no income portion gives none (never the next block\'s)');
  assert.strictEqual(by('700700001').householdWaiting, '1 month', 'the household waiting period');
});

test('3.10.2 item 1: the policy and every BrightRock quote whose income portion is missing are filled from the block with THEIR number, with no model and no key', () => {
  const s = lena(), before = docs.deathMissing(s), file = 'WR Overview - 08.12.26 - (Voss, Lena).pdf';
  assert.ok(before.length >= 2, 'the policy and the servicing quotes are missing the figure');
  const data = docs.classicBlocks(PDF_TEXT);
  docs.applyOldFigures(s, data, file, '08/12/2026');
  assert.strictEqual(deathOf(s.blocks.policies.items[0]).life.monthly, 4500, 'the policy (the box was empty)');
  assert.strictEqual(deathOf(quoteNo(s, '130000001')).life.monthly, 5200, 'the servicing quote CP 130000001 (it said R0 beside the lump)');
  assert.notStrictEqual(deathOf(quoteNo(s, '130000003')).life.monthly, 5200, 'never another quote\'s figure');
  const rep = docs.oldReport(s, before, data, file);
  assert.ok(rep.some(m => /policy 700700001: death-related income portion R4,500\.00 filled from WR Overview/.test(m)), 'the report names the figure and the file: ' + rep.join(' / '));
  assert.ok(rep.some(m => /CP 130000002: the block for it in .* prints no death-related income portion/.test(m)), 'and exactly why not when the block prints none');
  assert.ok(rep.some(m => /CP 130000003: .* has no block for CP 130000003/.test(m)), 'and when the overview has no block for it');
});

test('3.10.2 item 1: the .xlsx of the same layout (figures as plain numbers) gives the same figures', async () => {
  const t = await docs.xlsxText(xlsxOf(XLSX_ROWS), inflate), r = docs.classicBlocks(t), by = n => r.blocks.filter(b => b.number === n)[0];
  assert.strictEqual(by('700700001').deathIncomePortion, 4500, 'the policy block, the DOC date serial number not taken for a figure');
  assert.strictEqual(by('130000001').deathIncomePortion, 5200);
  const s = lena(); docs.applyOldFigures(s, r, 'WR Overview - (Voss, Lena).xlsx', '');
  assert.strictEqual(deathOf(s.blocks.policies.items[0]).life.monthly, 4500);
});

test('3.10.2 item 1: an overview dated on the day this review started is still read (Paul 3.8: this review\'s own classic overview counts)', () => {
  const pk = docs.pickOldSources([{ name: 'WR Overview - 08.12.26 - (Voss, Lena).pdf', dir: '1. Overview \\ 2026', date: '08/12/2026', item: 'today' }], 20261208);
  assert.strictEqual(pk.overview && pk.overview.item, 'today');
});

test('3.10.2 item 1: the Load reads the overview\'s text first (the PDF\'s lines, the .xlsx\'s cells); the model only when it has no usable text; every policy and quote is reported', () => {
  const ui = app('js/ov-ui.js'), i = ui.indexOf('function intakeOld'), body = ui.slice(i, ui.indexOf('function intakeEmail'));
  assert.ok(body.indexOf('classicBlocks') > 0 && body.indexOf('classicBlocks') < body.indexOf('readWithClaude'), 'local reader before the model');
  assert.match(body, /pdfLines/, 'the PDF\'s text layer, row by row');
  assert.match(body, /oldReport/, 'the report');
  assert.match(app('js/ov-view.js'), /function pdfLines/);
  assert.match(ui, /no classic overview was found or ticked/, 'and when no overview was read at all');
});

/* The Fix Skills chat's real-file test of 8bd05a2 (layout exact, figures invented): in an overview printed from Excel the figures sit on rows of their OWN above and below each label */
const EXCEL_ROWS = [
  'WR OVERVIEW | Lena Voss | 08/12/2026',
  'CURRENT PERSONAL COVERS',
  'BRIGHTROCK | 700700001 | DOC | 01/03/2020',
  'R900 000.00 | R900 000.00 | R0.00 | 10% | R2 517.08',
  'DEBT - Bond - Townname',
  '241 months | 1 Month',
  '(Accelerated)',
  'R8 000.00 | R8 000.00',
  'R3 000 000.00 | 3%',
  'DEATH RELATED NEEDS',
  'On my death',
  '(WOL)',
  'R20 000.00',
  'ADDITIONAL EXPENSE NEEDS',
  '(DREAD) | Whole of life | R500 000.00 | 3%',
  'FINANCIAL NEEDS ANALYSIS',
  'NOT ACCEPTED BRIGHTROCK FNA | 130000009 | 12/12/2023',
  'DEBT - Bond - Townname | R900 000.00 | R900 000.00 | R0.00',
  '241 months | 1 Month | 10% | R2 900.00',
  '(Accelerated)',
  'R8 000.00 | R8 000.00',
  'R7 000 000.00 | 3%',
  'DEATH RELATED NEEDS',
  'On my death',
  '(WOL)',
  'R19 000.00',
  'ADDITIONAL EXPENSE NEEDS',
].join('\n');

test('Excel-printed rows: the income portion is the lone figure after (WOL), a debt\'s instalment the row after (Accelerated); the premium row is never an instalment (fails on 8bd05a2)', () => {
  const r = docs.classicBlocks(EXCEL_ROWS), pol = r.blocks.find(b => b.number === '700700001'), fna = r.blocks.find(b => b.number === '130000009');
  assert.ok(pol && fna, 'both blocks');
  assert.strictEqual(pol.deathIncomePortion, 20000, 'the policy\'s income portion');
  assert.strictEqual(fna.deathIncomePortion, 19000, 'the FNA\'s income portion');
  assert.strictEqual(pol.debts.length, 1); assert.strictEqual(pol.debts[0].instalment, 8000, 'the policy\'s debt instalment');
  assert.strictEqual(fna.debts.length, 1); assert.strictEqual(fna.debts[0].instalment, 8000, 'the FNA\'s debt instalment, never the premium 2900');
  assert.strictEqual(pol.debts[0].name, 'Bond - Townname'); assert.strictEqual(fna.debts[0].name, 'Bond - Townname');
  [pol, fna].forEach(b => b.debts.forEach(d => assert.notStrictEqual(d.instalment, 2900)));
});

test('a debt named differently in the overview (Bond - Townname) still takes its instalment when the block and the policy each have ONE debt; with two debts nothing is guessed', () => {
  const s = lena(), p = s.blocks.policies.items[0], debts = calc.activeLines(p).filter(l => l.type === 'debt');
  debts.slice(1).forEach(l => { l.removed = true; });
  const d = calc.activeLines(p).filter(l => l.type === 'debt')[0]; d.debt = 'House - Riverside'; d.life.monthly = null; d.lsd.monthly = null;
  docs.applyOldFigures(s, docs.classicBlocks(EXCEL_ROWS), 'WR Overview - 08.12.26 - (Voss, Lena).pdf', '08/12/2026');
  assert.strictEqual(d.life.monthly, 8000, 'the one debt takes the one instalment');
});

test('a Fact Find premium equal to the printed premium BEFORE the policy fee is the same figure: no "document says" check; a different figure still is (Studio 3.10.14: the premium is never topped up)', () => {
  const s = lena(), p = s.blocks.policies.items[0]; p.src = Object.assign({}, p.src, { kind: 'schedule' }); p.st = 'confirmed'; p.premium = 2320; p.premIncl = 2320; p.premExcl = 2300; p.policyFee = 20; delete p.feeIn;
  OV.check.settleAll(s);
  assert.strictEqual(p.premium, 2320, 'the printed total including the policy fee, nothing added');
  const row = (s.factFind.facts.risk || []).find(r => r && /bright/i.test(r.prov || ''));
  assert.ok(row, 'the Fact Find lists the BrightRock policy');
  row.spend = 2300; let probs = OV.check.run(s).problems.filter(x => x.id === 'doc.vs.factfind' || x.kind === 'doc.vs.factfind');
  assert.strictEqual(probs.length, 0, 'R2,300 in the Fact Find is the printed premium without the fee: ' + JSON.stringify(probs));
  row.spend = 2500; probs = OV.check.run(s).problems.filter(x => x.id === 'doc.vs.factfind' || x.kind === 'doc.vs.factfind');
  assert.ok(probs.length >= 1, 'a really different figure is still checked');
});
