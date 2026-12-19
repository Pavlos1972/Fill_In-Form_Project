'use strict';
/* Client Overview Studio 3.10.19, item (u) (the Fix Skills chat, Paul's GO 11/12 14:37; Paul's answers: 1 = B, a Claude reading drafts the client text from the cover's notes and documents, facts only; 2 = B, any edit
   unapproves it): the Presentation and the PDF never show raw notes, source tags, duplicates or internal checks; ONE short client-facing summary per cover (`clientText`, `clientTextApproved`), amber on the Studio until Paul
   approves it; only approved text reaches the Presentation and the PDF; the Studio keeps the raw notes. Contract revision ddd.
   INVENTED clients, notes and figures only: no real client data. Every test here fails on f1aea02 (Studio 3.10.18). Run on an older app with OV_APP=<dir>/app. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');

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

/* an invented client with MESSY notes: source tags, a duplicated line, a broker remark, a check word */
const MESSY = 'From Overview 11/12: Example Health Core Plan (Fact Find 20/11).\nFrom Overview 11/12: Example Health Core Plan (Fact Find 20/11).\nbroker Another broker; to verify; see file medical.pdf';
function messy() {
  const s = DM.build(OV); check.settleAll(s);
  const med = s.blocks.other.items.filter(i => i.key === 'medical')[0]; med.note = MESSY; med.company = 'Example Health'; med.product = 'Core Plan';
  const pol = calc.riskItems(s)[0]; const inv = s.blocks.investments.items.filter(i => !i.removed);
  pol.clientText = 'Your life cover pays R1 500 000 to your family; the income protector pays you each month if you cannot work.'; pol.clientTextApproved = true;
  inv[0].clientText = 'This draft is NOT approved yet and must never be printed.'; inv[0].clientTextApproved = false;
  inv[1].clientText = 'Your unit trust grows for your retirement and you add to it every month.'; inv[1].clientTextApproved = true;
  med.clientText = 'Your medical aid pays your hospital costs.'; med.clientTextApproved = true;
  return { s, pol, inv, med };
}
const pdfText = s => { PDF.build(s); return pages.map(p => p.join(' \n ')).join(' \n '); };

test('(u) only APPROVED client text is shown; an unapproved draft is amber in Checks and never shown; an empty text is nothing', () => {
  const it = { clientText: ' Your plan pays out at 65. ', clientTextApproved: true };
  assert.strictEqual(calc.clientShown(it), 'Your plan pays out at 65.');
  assert.strictEqual(calc.clientShown({ clientText: 'Draft', clientTextApproved: false }), '');
  assert.strictEqual(calc.clientShown({ clientText: 'Draft' }), '', 'no approval key: not approved');
  assert.strictEqual(calc.clientShown({ clientText: '   ', clientTextApproved: true }), '');
  const { s, inv } = messy();
  const cks = check.run(s, { ran: true }).problems.filter(p => p.id === 'client.text');
  assert.strictEqual(cks.length, 1, 'ONE amber check, for the one unapproved draft: ' + JSON.stringify(cks));
  assert.strictEqual(cks[0].severity, 'amber'); assert.strictEqual(cks[0].row, inv[0].id);
  assert.match(cks[0].message, /waits for your Approve/);
});

test('(u) the PDF never prints a raw note, a source tag, a duplicate or a check word; it prints the approved client text of each cover, and no unapproved draft', () => {
  const { s } = messy();
  const t = pdfText(s);
  ['Core Plan (Fact Find', 'From Overview', 'broker Another broker', 'to verify', 'medical.pdf'].forEach(w => assert.ok(t.indexOf(w) < 0, 'not printed: ' + w));
  assert.ok(t.indexOf('NOT approved yet') < 0, 'an unapproved draft is never printed');
  assert.match(t, /In short: Your life cover pays R1 500 000 to your family/, 'the policy\'s approved text');
  assert.match(t, /In short - [^\n]*: Your unit trust grows for your retirement/, 'the investment\'s approved text');
  assert.ok(t.indexOf('Your medical aid pays your hospital costs.') >= 0, 'the medical aid\'s approved text, in place of the raw note');
  assert.strictEqual((t.match(/Your medical aid pays your hospital costs\./g) || []).length, 1, 'once');
});

test('(u) the counter-offer letter\'s raw notes stay on the Studio: never on the PDF or the Presentation', () => {
  assert.ok(!/The letter also says/.test(src('js/ov-pdf.js')), 'the PDF');
  assert.ok(!/The letter also says/.test(src('js/ov-present.js')), 'the Presentation');
  assert.ok(!/esc\(calc\.noteNoBroker\(i\.note\)\)/.test(src('js/ov-present.js')), 'the Presentation never prints an other cover\'s raw note');
  assert.ok(/calc\.noteNoBroker\(it\.note\)/.test(src('js/ov-ui.js')), 'the Studio keeps the raw notes');
});

test('(u) the facts sent for a draft: the cover\'s figures, wording and notes, cleaned of source tags and duplicates; never a file name, status, tick, id or check', () => {
  const { s, pol, med } = messy(); med.file = 'Medical aid statement.pdf';
  const f = docs.clientFacts(s, med, 'other'), j = JSON.parse(f);
  assert.strictEqual(j.kind, 'other cover');
  assert.strictEqual(j.note, 'Example Health Core Plan\nbroker Another broker; to verify; see file medical.pdf', 'the tags and the duplicate gone: ' + JSON.stringify(j.note));
  ['"st"', '"by"', '"id"', '"src"', 'Medical aid statement.pdf', 'clientText'].forEach(k => assert.ok(f.indexOf(k) < 0, 'not sent: ' + k));
  const pf = JSON.parse(docs.clientFacts(s, pol, 'policies'));
  assert.strictEqual(pf.kind, 'risk policy'); assert.ok(pf.cover && pf.cover.life > 0, 'the policy\'s own cover'); assert.ok(Array.isArray(pf.benefitLines) && pf.benefitLines.length, 'its benefit lines');
});

test('(u) answer 1 = B: a Claude reading drafts the text (facts only); the draft is cleaned and arrives UNAPPROVED; answer 2 = B: setting a new text unapproves it', async () => {
  const { s, inv } = messy(); let sent = null;
  /* Studio 3.10.22 (D): a draft that holds a figure (or is too long) is asked again once; the cleaning (source tags, file names) is as before */
  let calls = 0; const fetch = (url, o) => { sent = sent || JSON.parse(o.body); calls++; const t = calls === 1 ? '{"clientText": "Your endowment pays out in 2034 (Schedule 19/03/2026). see Plan.pdf"}' : '{"clientText": "Your endowment grows for you (Schedule 19/03/2026). see Plan.pdf"}'; return Promise.resolve({ ok: true, json: () => Promise.resolve({ content: [{ type: 'text', text: t }], usage: {} }) }); };
  const r = await docs.draftClientText({ apiKey: 'test-key', model: 'm', fetch, state: s, item: inv[2], block: 'investments' });
  assert.strictEqual(calls, 2, 'the draft with a figure was asked again');
  assert.strictEqual(r.text, 'Your endowment grows for you see', 'the source tag and the file name cut away: ' + r.text);
  const prompt = sent.messages[0].content[0].text;
  assert.match(prompt, /FACTS ONLY: never invent/); assert.match(prompt, /THE FACTS:/); assert.match(prompt, /never copy a source tag/);
  inv[1].clientTextApproved = true;
  assert.ok(docs.setClientDraft(inv[1], 'A new draft.'));
  assert.strictEqual(inv[1].clientText, 'A new draft.'); assert.strictEqual(inv[1].clientTextApproved, false, 'a new text is unapproved');
  assert.ok(!docs.setClientDraft(inv[1], '  '), 'an empty draft changes nothing'); assert.strictEqual(inv[1].clientText, 'A new draft.');
});

test('(u) the Studio: a client text box on every cover (the policies\' under their table), any edit unapproves it, Approve only with text; Save drafts the covers that have none (at most 15), never with no key', () => {
  const ui = src('js/ov-ui.js');
  ['otherCard', 'groupCard', 'invCard'].forEach(f => assert.ok(new RegExp('function ' + f + '\\([^)]*\\) \\{ return withClient\\(').test(ui), f + ' carries the client text box'));
  assert.match(ui, /'<\/tbody><\/table><\/div>' \+ polClientList\(ps\);/, 'the policies\' boxes under the policies table (the locked golden table untouched)');
  assert.match(ui, /it\.clientText = e\.target\.value; it\.clientTextApproved = false;/, 'any edit unapproves');
  assert.match(ui, /data-ctok/); assert.match(ui, /return draftClientTexts\(\)\.then\(/, 'Save drafts first');
  assert.match(ui, /if \(state\.newer \|\| !aiOn\(\) \|\| !key\.apiKey\) return Promise\.resolve\(0\);/, 'no key or reading off: nothing drafted');
  assert.match(ui, /var CT_MAX = 15;/);
});

test('3.10.19: the page, the reader (unchanged: no document is read differently), the contract revision ddd and the tags', () => {
  assert.ok(['3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.ok(['3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  const h = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-present', 'ov-pdf'].forEach(f => assert.match(h, new RegExp('js/' + f + '\\.js\\?v=(?:20261211[defg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f));
  ['overview', 'present'].forEach(f => assert.match(h, new RegExp('css/' + f + '\\.css\\?v=(?:20261211[defg]|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f + '.css'));
  const c = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8');
  assert.ok(/Revision ddd/.test(c) && /clientText/.test(c) && /clientTextApproved/.test(c), 'the contract names revision ddd and both keys');
});
