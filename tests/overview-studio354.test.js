'use strict';
/* Client Overview Studio 3.5.4 (Fix Skills chat, 3 December, Paul's GO at 08:51 after testing 3.5.3 on a real client). On the INVENTED model client Daniel Marsh and invented documents only.
   Every test fails on the released 3.5.3 (run with OV_APP pointing at a copy of 3.5.3's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];
const change = s => s.blocks.svChange ? s.blocks.svChange.quotes.filter(q => q.number === '120000002')[0] : calc.allQuotes(s).filter(q => q.number === '120000002')[0];
const ffWith = patch => { const ff = JSON.parse(JSON.stringify(DM.FF)); Object.assign(ff.f, patch.f || {}); if (patch.l) Object.assign(ff.l, patch.l); return ff; };
const fromFF = ff => { const s = store.blank(); s.header.overviewDate = '25/11/2026'; store.fillFromFactFind(s, JSON.stringify(ff), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json'); return s; };
const med = s => s.blocks.other.items.filter(i => i.key === 'medical')[0];

/* the PDF, drawn with a recorder in place of jsPDF (as tests/overview-studio353.test.js) */
let pages;
function makeDoc() {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 }; pages = [[]];
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage', 'link', 'setDisplayMode', 'setProperties'].forEach(n => { doc[n] = () => doc; });
  doc.text = s => { [].concat(s).forEach(x => pages[doc.cur].push(String(x))); return doc; }; doc.splitTextToSize = s => [String(s)];
  doc.addPage = () => { pages.push([]); doc.cur++; return doc; };
  doc.autoTable = o => { const cell = c => (c && typeof c === 'object' ? c.content : c); [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c)))));
    (o.body || []).forEach((r, ri) => r.forEach((c, ci) => { if (o.didDrawCell) o.didDrawCell({ section: 'body', doc, cell: { raw: c, x: 0, y: 0, width: 30, height: 10 }, row: { index: ri }, column: { index: ci } }); })); doc.lastAutoTable = { finalY: (o.startY || 0) + 20 }; return doc; };
  return doc;
}
global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: OV, jspdf: { jsPDF: function () { return makeDoc(); } } };
require(APP + '/js/ov-pdf.js'); const PDF = global.window.OV.pdf;

test('item 1: the broker mark follows the documents; the Fact Find and a document that disagree give amber "Broker on record differs", never a silent choice', () => {
  const b = (it, k) => calc.brokerOf(it, k);
  const d = b({ key: 'medical', ffBroker: 'Other broker', docBroker: 'Valerie (Wealth Revolution)' });
  assert.strictEqual(d.st, 'unknown', 'amber');
  assert.strictEqual(d.text, 'Broker on record differs: Fact Find says Another broker, schedule says Wealth Revolution (Valerie)');
  const f = b({ brokerFolder: 'pk', ffBroker: 'Other broker' }); assert.strictEqual(f.st, 'unknown'); assert.match(f.text, /^Broker on record differs: Fact Find says Another broker, folder says Linked to PK$/);
  assert.match(b({ kind: 'provident', docBroker: 'Paul Kafentzis', ffBroker: 'Other broker' }).text, /statement says Paul Kafentzis$/, 'a fund names its statement');
  assert.strictEqual(b({ key: 'medical', ffBroker: 'Paul K', docBroker: 'Valerie' }).st, 'wr', 'they agree: green');
  assert.strictEqual(b({ docBroker: 'Valerie' }, 'medical').st, 'wr', 'only the document: it decides');
});

test('item 1: the Fact Find\'s untouched starting "Other broker" (status preset) is not known; the note beside the mark never names a broker of its own', () => {
  const preset = fromFF(ffWith({ f: { ma_broker: { v: 'Other broker', st: 'preset' } } }));
  assert.ok(!('ffBroker' in med(preset)), 'an untouched box is not an answer');
  assert.strictEqual(calc.brokerOf(med(preset), 'medical').st, 'unknown', 'not known, amber');
  med(preset).docBroker = 'Valerie'; assert.strictEqual(calc.brokerOf(med(preset), 'medical').text, 'Wealth Revolution (Valerie)', 'the document then decides alone');
  const chosen = fromFF(ffWith({ f: { ma_broker: { v: 'Other broker', st: 'confirmed' } } }));
  assert.strictEqual(med(chosen).ffBroker, 'Other broker', 'a chosen Other broker is an answer');
  assert.ok(!/broker/i.test(med(chosen).note), 'the note does not say "broker Another broker": the broker column says who the broker is (' + med(chosen).note + ')');
  assert.strictEqual(calc.noteNoBroker('Medical aid; broker Another broker; Premium paid by the employer. (Fact Find 20/11)'), 'Medical aid; Premium paid by the employer. (Fact Find 20/11)', 'an older saved note drops its broker words on the screen, the PDF and the Presentation');
  assert.ok(/calc\.noteNoBroker\(it\.note\)/.test(app('js/ov-ui.js')) && (/calc\.noteNoBroker\(it\.note\)/.test(app('js/ov-pdf.js')) || /calc\.clientShown\(it\)/.test(app('js/ov-pdf.js'))) && (/calc\.noteNoBroker\(i\.note\)/.test(app('js/ov-present.js')) || /calc\.clientShown\(i\)/.test(app('js/ov-present.js'))));          /* Studio 3.10.19 (item u): the PDF and the Presentation print only the approved client text, never the raw note */
});

test('item 2: the PDF\'s Retirement funds contribution cell says "POI needed" alone, and the statement\'s percentages are on their own labelled line', () => {
  const s = marsh(), fund = s.blocks.group.items.filter(i => /provident/i.test(i.kind || ''))[0];
  fund.contribWords = 'Statement: EE 0.00% ER 3.450%';
  PDF.build(s); const ids = PDF.pagesOf(s).ids, txt = pages[ids.indexOf('retire')].join(' \n ');
  assert.ok(!/R p\.m\. - POI needed/.test(txt), 'never "R p.m. - POI needed"');
  assert.ok(/POI needed\nStatement shows: employee 0\.00%, employer 3\.450%/.test(txt), txt.slice(0, 600));
  assert.strictEqual(calc.contribLine('Statement: EE 0.00% ER 3.450%'), 'Statement shows: employee 0.00%, employer 3.450%');
  assert.ok(!/R p\.m\. - POI needed/.test(app('js/ov-ui.js')) && !/R p\.m\. - POI needed/.test(app('js/ov-present.js')), 'the Studio and the Presentation the same');
});

test('item 3: a guide on file that was not read says WHY; "scanned" only when its text layer is empty; Load reads such a guide again', () => {
  const g = (why) => calc.cmpUnread({ cmpFile: 'BR CMPO - 110000001.pdf', cmpWhy: why });
  assert.match(g('open'), /could not be opened: OneDrive may still be fetching it\. Open the client’s folder once and press Load again\./);
  assert.match(g('scan'), /is a scanned copy with no text: it needs your Anthropic key/);
  assert.match(g('table'), /the reader could not find the pay-out table/);
  assert.match(g(undefined), /has not been read yet: press Load from client folder/, 'a file saved before 3.5.4 is never called a scan');
  ['open', 'table', undefined].forEach(w => assert.ok(!/scan/i.test(g(w)), 'no "scan" for ' + w));
  const s = marsh(), fna = calc.allQuotes(s).filter(q => q.number === '110000001')[0]; fna.cmp = null; fna.cmpFile = 'BR CMPO - 110000001.pdf'; fna.cmpWhy = 'open';
  const ui = app('js/ov-ui.js');
  assert.ok(/lwhy = 'scan'/.test(ui) && /lwhy = 'table'/.test(ui) && /lwhy = 'open'/.test(ui), 'the reason comes from the guide\'s own text layer');
  assert.ok(/\(!x\.cmp && x\.cmpFile\)/.test(ui) && /q\.cmpFile && !q\.cmp/.test(ui), 'Load reads a guide on file with no pay-out again (also the FNA\'s on Needs & shortfall)');
  assert.ok(/q\.cmpWhy = 'open'/.test(ui), 'a file that cannot be opened is never called a scan');
  assert.ok(!/a scanned guide needs your Anthropic key/.test(ui), 'the old message is gone');
});

test('item 4: a servicing quote\'s death-related income portion of R0 beside a lump sum is filled from the newest overview\'s QUOTE block (by the quote\'s number); the Life total follows; one Checks line', () => {
  const s = marsh(), q = change(s), death = ofType(q, 'death');
  assert.ok(death.life.monthly === 0 || (death.via && /^from policy /.test(death.via['life.monthly'])), 'the fixture: the servicing change prints R0 beside R3,000,000 (Studio 3.10.24 item 3: the policy\u2019s figure stands in until an overview gives the quote\u2019s own)');
  const before = calc.totals(q).life.monthly - (death.life.monthly || 0);
  const r = docs.applyOldFigures(s, { date: '01/12/2025', blocks: [
    { kind: 'policy', number: '700000001', deathIncomePortion: 38500 },
    { kind: 'quote', number: '120000002', policyNo: '700000001', deathIncomePortion: 41000, debts: [] },
    { kind: 'fna', number: '110000001', deathIncomePortion: 48500 }] }, 'Client Overview - Daniel Marsh - 01.12.25.pdf', '01/12/2025');
  check.settleAll(s);
  assert.strictEqual(death.life.monthly, 41000, 'the quote block\'s figure, never the policy\'s or the FNA\'s');
  assert.strictEqual(death.oldsrc['life.monthly'].file, 'Client Overview - Daniel Marsh - 01.12.25.pdf');
  assert.strictEqual(calc.totals(q).life.monthly, before + 41000, 'Total income protected under Life follows');
  assert.ok(r.filled.indexOf(death) >= 0);
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'oldfig' && /Client Overview - Daniel Marsh - 01\.12\.25\.pdf/.test(p.message)), 'one line in the Checks panel');
  /* the reading may file the servicing block under another kind: matched by the quote's number all the same */
  const s2 = marsh(), q2 = change(s2);
  docs.applyOldFigures(s2, { date: '01/12/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 38500 }, { kind: 'policy', number: '120000002', deathIncomePortion: 41000 }] }, 'Client Overview.pdf', '01/12/2025');
  assert.strictEqual(ofType(q2, 'death').life.monthly, 41000);
  /* Studio 3.8 (Paul, item 6): a block with NO quote number is never taken for this quote, even when it is the one quote block on its policy (never a figure of another quote number) */
  const s3 = marsh(), q3 = change(s3);
  docs.applyOldFigures(s3, { date: '01/12/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 38500 }, { kind: 'quote', number: null, policyNo: '700000001', deathIncomePortion: 41000 }] }, 'Client Overview.pdf', '01/12/2025');
  assert.notStrictEqual(ofType(q3, 'death').life.monthly, 41000);
  assert.ok(/"policyNo": "for a quote block on an existing policy/.test(app('js/ov-docs.js')), 'the reading asks for the policy a servicing block is on, and the quote number apart');
});

test('item 5: a debt\'s bank is never carried from another debt: from the Fact Find\'s debt of THAT name, else the newest overview\'s block, else blank and "Bank not known"', () => {
  const s = marsh(), q = change(s), riv = ofType(q, 'debt');
  riv.bank = ''; check.settleAll(s);
  assert.strictEqual(riv.debt, 'House - Riverside');
  assert.strictEqual(riv.bank, '', 'the Fact Find\'s House - Oakview (Nedbank) is another debt: its bank is not carried to the new bond (3.5.3 carried it)');
  const row = calc.stdTable(q, s).rows.filter(r => r.type === 'debt')[0]; assert.strictEqual(row.bankNA, true, 'the table says Bank not known');
  /* a bank the page itself carried earlier is taken away again */
  riv.bank = 'Nedbank'; riv.via = { bank: 'from the Fact Find' }; check.settleAll(s); assert.strictEqual(riv.bank, undefined);
  /* the newest overview names it for THAT debt */
  docs.applyOldFigures(s, { date: '01/12/2025', blocks: [{ kind: 'quote', number: '120000002', debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 11500 }, { name: 'House - Riverside', bank: 'Standard Bank', instalment: 32000 }] }] }, 'Client Overview.pdf', '01/12/2025');
  assert.strictEqual(riv.bank, 'Standard Bank'); assert.strictEqual(riv.oldsrc.bank.file, 'Client Overview.pdf');
  assert.strictEqual(calc.stdTable(q, s).rows.filter(r => r.type === 'debt')[0].bankNA, false);
  /* Studio 3.10.24 (item 1, Paul 12/12 14:53): a policy SCHEDULE's bank is never the current Fact Find's, even of the same name (was 'Nedbank'); a quote's still does (tests/overview-studio31024.test.js) */
  const pol = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0], oak = ofType(pol, 'debt'); oak.bank = ''; check.settleAll(s); assert.strictEqual(oak.bank, '');
  /* the shape seen on the real client: the Fact Find names the old bond "House" (Nedbank); the servicing quote adds "House - Riverside" and prints no bank. 3.5.3 matched the two by the word House and carried Nedbank. */
  const s2 = fromFF(ffWith({ l: { debts: [{ d: { type: 'Home loan', prov: 'Nedbank', desc: 'House', inst: 'R 11 500.00', bal: 'R 1 100 000.00', term: '230' } }] } }));
  const nq = docs.applyQuote(s2, 'svIncrease', { insurer: 'BrightRock', number: '120000077', date: '05/11/2026', premium: 6120, servicing: true, lines: [{ type: 'debt', debt: 'House - Riverside', life: { lump: 3900000, monthly: 32000 }, lsd: { lump: 3900000, monthly: 32000 }, abi: 0 }] }, 'BR Serv Increase - 120000077.pdf').quote;
  check.settleAll(s2); assert.ok(!ofType(nq, 'debt').bank, 'the new bond does not get the old bond\'s Nedbank (3.5.3: "' + ofType(nq, 'debt').bank + '")');
  assert.ok(/Bank not known/.test(app('js/ov-ui.js')) && /Bank not known/.test(app('js/ov-pdf.js')) && /Bank not known/.test(app('js/ov-present.js')));
});

test('item 6: a long label wraps inside its own Presentation cell (To be ceded to the bank never runs into Waiting period)', () => {
  const css = app('css/present.css');
  assert.ok(/\.pres \.ptbl small \{[^}]*white-space: normal;[^}]*overflow-wrap: break-word;/.test(css), 'the small labels of every Presentation table wrap');
  assert.ok(/\.pres \.ptbl small\.pm, \.pres \.ptbl \.a \+ small\.pm \{ white-space: nowrap; \}/.test(css), 'p.m. beside a figure stays on its line');
});

test('the page is 3.5.4, the layout stays 0.1; the changed files carry new tags', () => {
  assert.ok(/^3\.(5\.[456]|6(?:\.[12])?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(OV.schema.pageVersion)); assert.strictEqual(OV.schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(html), f));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(html), f + '.css'));
});
