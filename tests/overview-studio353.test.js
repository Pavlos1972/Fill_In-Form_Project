'use strict';
/* Client Overview Studio 3.5.3 (Fix Skills chat, 2 December, after Paul tested 3.5.2 on a real client at 18:21). On the INVENTED model client Daniel Marsh.
   Every test fails on the released 3.5.2 (run with OV_APP pointing at a copy of 3.5.2's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

/* the PDF, drawn with a recorder in place of jsPDF (as tests/overview-round200-pdf.test.js) */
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

test('item 1: rotation works in every way a document is drawn (pdf.js pages, a picture, Chrome\'s own viewer); the angle is shown, Reset goes back to 0, and a turn is remembered per FILE, not per kind of document', () => {
  const v = app('js/ov-view.js');
  assert.ok(/ctl\.useKey = function \(name\) \{ rkey = 'file:'/.test(v) && /if \(ctl\.useKey\) ctl\.useKey\(name\);/.test(v), 'the angle is remembered per file (3.5.2 kept one for every policy schedule)');
  assert.ok(/if \(!ctl\.pdf && !ctl\.img && !ctl\.native\) return;/.test(v) && /fr\.style\.transform = ctl\.rot \? 'rotate\('/.test(v), 'Chrome\'s own viewer turns too (3.5.2 did nothing there)');
  assert.ok(/class="dvang"/.test(v) && /data-z="rot0"/.test(v) && /aria-label="Rotate left" title="Rotate left/.test(v) && /aria-label="Rotate right" title="Rotate right/.test(v), 'the angle, Reset, and the labels');
  assert.ok(/isEvalSupported: false/.test(v) && /RenderingCancelledException/.test(v), 'a second try before Chrome\'s own viewer, and a page pdf.js cannot draw is never left blank');
  assert.ok(/Shown in Chrome’s own viewer/.test(v), 'the window says which viewer drew the file');
});

test('item 1 (the real Cover Summary MIXES orientations): each page has its own Rotate left / right; the top buttons turn every page; a page whose picture or text lies sideways opens upright by itself', async () => {
  const v = app('js/ov-view.js');
  assert.ok(/data-pr="-90"/.test(v) && /data-pr="90"/.test(v) && /ctl\.rotatePage = function \(n, d\)/.test(v), 'each page has its own Rotate left / right (3.5.2 and the first 3.5.3 build turned every page only)');
  assert.ok(/function rotOf\(p\) \{ return \(\(p\.pdfPage\.rotate \|\| 0\) \+ ctl\.rot \+ \(p\.auto \|\| 0\) \+ \(p\.man \|\| 0\)\) % 360; \}/.test(v), 'a page is turned by the file, by every page\'s turn, by itself and by its own turn');
  assert.ok(/PROT\[rkey\]/.test(v), 'a page\'s own turn is remembered per file for the visit');
  global.window = global.window || {}; const prevLib = global.window.pdfjsLib;
  const OPS = { save: 10, restore: 11, transform: 12, paintImageXObject: 85, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75 };
  global.window.pdfjsLib = { OPS };
  delete require.cache[require.resolve(APP + '/js/ov-view.js')]; const VIEW = require(APP + '/js/ov-view.js');
  const page = (ops, text, rotate) => ({ rotate: rotate || 0, view: [0, 0, 612, 792], getOperatorList: async () => ({ fnArray: ops.map(o => o[0]), argsArray: ops.map(o => o[1]) }), getTextContent: async () => ({ items: text || [] }) });
  const pic = m => [[OPS.save], [OPS.transform, m], [OPS.paintImageXObject, ['img']], [OPS.restore]];
  assert.strictEqual(await VIEW.autoTurn(page(pic([612, 0, 0, 792, 0, 0]))), 0, 'an upright picture: left as it is');
  assert.strictEqual(await VIEW.autoTurn(page(pic([0, 792, -612, 0, 612, 0]))), 90, 'a picture whose top runs down the LEFT edge: turned right once');
  assert.strictEqual(await VIEW.autoTurn(page(pic([0, -792, 612, 0, 0, 792]))), 270, 'its top on the right: turned left once');
  assert.strictEqual(await VIEW.autoTurn(page(pic([-612, 0, 0, -792, 612, 792]))), 180, 'upside down: turned twice');
  assert.strictEqual(await VIEW.autoTurn(page([[OPS.paintFormXObjectBegin, [[0, 1, -1, 0, 612, 0], [0, 0, 1, 1]]], ...pic([792, 0, 0, 612, 0, 0]), [OPS.paintFormXObjectEnd]])), 90, 'a picture inside a turned form is seen too');
  assert.strictEqual(await VIEW.autoTurn(page(pic([0, 100, -80, 0, 300, 300]))), 0, 'a small turned picture (a logo) does not turn the page');
  assert.strictEqual(await VIEW.autoTurn(page(pic([0, 792, -612, 0, 612, 0]), null, 90)), 0, 'the file already turns the page (/Rotate 90): nothing more');
  const words = (t, n) => Array.from({ length: n }, () => ({ str: 'Underwriting terms', transform: t }));
  assert.strictEqual(await VIEW.autoTurn(page([], words([0, 10, -10, 0, 50, 50], 5))), 90, 'text running up the page: turned right once');
  assert.strictEqual(await VIEW.autoTurn(page([], words([10, 0, 0, 10, 50, 50], 5))), 0, 'ordinary text: left as it is');
  assert.strictEqual(await VIEW.autoTurn(page([], words([0, 10, -10, 0, 50, 50], 1))), 0, 'too little text to say: left as it is');
  global.window.pdfjsLib = prevLib;
});

test('item 2: a check Paul accepts leaves the card, the count and the dot, stays in the Checks panel as accepted, survives Save and Open, and comes back when its figures change', () => {
  const s = marsh(), p = policy(s);
  p.printedTotals = { life: { lump: 9999999 } };
  const one = st => check.run(st, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id);
  const before = one(s); assert.strictEqual(before.length, 1, 'a real printed total that the lines do not add up to is a check');
  store.acceptCheck(s, check.checkKey(before[0]));
  const r = check.run(s, { ran: true });
  assert.strictEqual(r.problems.filter(x => x.id === 'totals.printed' && x.row === p.id).length, 0, 'gone from the checks the page counts');
  assert.ok(r.accepted.some(x => x.id === 'totals.printed' && x.accepted && x.accepted.by === 'Paul'), 'kept as accepted by Paul');
  const s2 = store.fromJSON(store.toJSON(s)); check.settleAll(s2);
  assert.strictEqual(check.run(s2, { ran: true }).problems.filter(x => x.id === 'totals.printed').length, 0, 'still accepted after Save and Open');
  policy(s2).printedTotals = { life: { lump: 8888888 } };
  assert.strictEqual(check.run(s2, { ran: true }).problems.filter(x => x.id === 'totals.printed').length, 1, 'new figures: the check comes back');
  store.acceptCheck(s, check.checkKey(before[0]), false); assert.strictEqual(one(s).length, 1, 'Undo');
  const u = app('js/ov-ui.js');
  assert.ok(/data-chkok="/.test(u) && /accepted by Paul<\/summary>/.test(u) && /data-chkundo=/.test(u), 'an Accept tick on every amber To check, the accepted list with Undo');
});

test('item 2: the schedule\'s HOUSEHOLD figure is not a printed total (household R53,550 + a debt instalment R15,100 = R68,650 is right); a figure printed as a total still is compared', () => {
  const s = marsh(), p = policy(s), hh = ofType(p, 'household'), d = ofType(p, 'debt');
  hh.lsd.monthly = 53550; d.lsd.monthly = 15100; p.printedTotals = { lsd: { monthly: 53550 } };
  assert.strictEqual(calc.shownTotals(p).lsd.monthly, 68650);
  assert.strictEqual(check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id).length, 0, 'no false alarm');
  p.printedTotals = { lsd: { monthly: 70000 } };
  assert.strictEqual(check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id).length, 1, 'a real total that differs is still flagged');
  assert.ok(/LABELS as a total/.test(app('js/ov-docs.js')), 'the reading is told: only a figure the document labels as a total');
});

test('item 3: no "Correct the quote\'s details" on any quote (FNA, servicing, new business, counter offers): Replace quote / Remove quote only', () => {
  const u = app('js/ov-ui.js');
  assert.ok(!/Correct the quote/.test(u) && !/class="fixq"/.test(u));
  assert.ok(/Replace quote&hellip;/.test(u) && /Remove quote/.test(u));
});

test('items 4 and 5: the broker on record: green for Wealth Revolution and its specialists (named), red for another broker, amber when not known; folder, document and Fact Find', () => {
  const b = (it, k) => calc.brokerOf(it, k);
  assert.deepStrictEqual([b({ ffBroker: 'Paul K' }).st, b({ ffBroker: 'Paul K' }).text], ['wr', 'Paul Kafentzis']);          // Studio 3.9.4 (Paul, item 2): Wealth Revolution is shown as Paul Kafentzis
  assert.strictEqual(b({ ffBroker: 'Paul K', key: 'medical' }).text, 'Wealth Revolution (Valerie)', 'medical aid with us is Valerie');
  assert.strictEqual(b({ ffBroker: 'Paul K' }, 'gap').text, 'Wealth Revolution (Valerie)', 'gap cover too');
  assert.strictEqual(b({ ffBroker: 'Cameron Maritz', key: 'shortterm' }).text, 'Wealth Revolution (Cameron)', 'short-term with Cameron');
  assert.strictEqual(b({ docBroker: 'Valerie (Wealth Revolution)' }).st, 'wr');
  assert.strictEqual(b({ ffBroker: 'Paul K', key: 'will', company: 'Capital Legacy' }).text, 'Paul Kafentzis', 'a will with Capital Legacy where we are broker');
  assert.deepStrictEqual([b({ ffBroker: 'Other broker' }).st, b({ ffBroker: 'Other broker' }).text], ['not', 'Another broker']);
  assert.strictEqual(b({ ffBroker: 'Through company' }).text, 'Through the company');
  assert.deepStrictEqual([b({}).st, b({}).text], ['unknown', 'Broker on record not known'], 'never a guess');
  assert.strictEqual(b({ brokerFolder: 'pk' }).st, 'wr', 'the folder says Linked to PK');
  assert.strictEqual(b({ brokerFolder: 'not' }).st, 'not', 'the folder says Not linked to PK');
  assert.strictEqual(b({ brokerFolder: 'pk', ffBroker: 'Other broker' }).st, 'unknown', 'Studio 3.5.4 (item 1): the folder and the Fact Find disagree: amber, never a silent choice');
  const s = marsh();
  const funds = calc.retirementFunds(s); assert.ok(funds.length && funds.every(f => f.item.ffBroker), 'every retirement fund carries the Fact Find\'s broker');
  assert.ok(s.blocks.other.items.filter(i => i.key === 'shortterm')[0].ffBroker === 'Cameron Maritz');
  const u = app('js/ov-ui.js'), pr = app('js/ov-present.js');
  assert.ok(/bkIcon\(it\) \+ ' <b>' \+ esc\(calc\.tradeName\(f\.provider\)/.test(u) && /bkIcon\(x\.g\)/.test(u) && /bkCell\(it, it\.key\)/.test(u), 'Studio: retirement funds, group, medical aid etc.');
  assert.ok(/vp\(idxOf\(f\.block, 'items', f\.item\)\), f\.item\)/.test(pr) && /calc\.brokerOf\(i, i\.key\)/.test(pr), 'Presentation: retirement funds and the other cards');
});

test('items 4 and 5 in the PDF: the Retirement funds page and every other page say who the broker on record is', () => {
  const s = marsh(), med = s.blocks.other.items.filter(i => i.key === 'medical')[0]; med.ffBroker = 'Paul K';
  PDF.build(s); const ids = PDF.pagesOf(s).ids, pg = id => pages[ids.indexOf(id)].join(' \n ');
  assert.ok(/Broker on record: Another broker/.test(pg('retire')), 'Retirement funds: ' + pg('retire').slice(0, 300));
  assert.ok(/Broker on record: Paul Kafentzis/.test(pg('policies')), 'Personal risk policies');
  assert.ok(/Wealth Revolution \(Valerie\)/.test(pg('other')) && /Wealth Revolution \(Cameron\)/.test(pg('other')) && /Broker on record not known/.test(pg('other')), 'Medical aid, will & short-term');
});

test('item 6: "Compared with what you have now": an income protector nobody has is N/A, never R0 (screen, PDF and Presentation)', () => {
  const s = marsh(), p = policy(s); p.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip.monthly = 0; });
  const q = calc.allQuotes(s).filter(x => x.kind === 'svincrease' && calc.servicingPolicy(s, x) === p)[0] || calc.allQuotes(s).filter(x => x.kind === 'svincrease')[0];
  const c = calc.compare(s, q);
  assert.strictEqual(c.now.ip, 0, 'the figure stays a number (the saved comparison)');
  assert.strictEqual(c.view.now.ip, 'N/A', 'shown N/A');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/\.view\./.test(app(f)) || /V = c\.view/.test(app(f)), f + ' shows the view'));
});

test('the page is 3.5.3, the layout stays 0.1; the changed files carry new tags', () => {
  assert.ok(/^3\.(5\.[3456]|6(?:\.[12])?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(OV.schema.pageVersion)); assert.strictEqual(OV.schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-view'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261202[gh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])))').test(html), f));
  ['overview', 'present', 'view'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:20261202[gh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])))').test(html), f + '.css'));
});
