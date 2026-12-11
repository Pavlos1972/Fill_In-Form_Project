'use strict';
/* Client Overview Studio 3.10.20 (WR Skills Fixes 1, after the 3.10.19 merge): internal check text never reaches the Presentation or the PDF. Found on a real Load: the Medical aid, will & short-term page printed the amber
   "No Capital Legacy schedule found in the client's folder - request it from Capital Legacy". The sweep found four more: "No change moment pay-out guide on file ..." (the pay-out), the endowment listed among the risk
   policies and the PayBack "(date passed: check it was paid)". Each stays on the Studio and in Checks; the PDF prints none of them. The FNA balance sentence is KEPT: the content standard lists it for the PDF and the
   Presentation (Paul to say).
   INVENTED clients and figures only (tests/fixtures): no real client data. Every test here fails on 71f08ce (Studio 3.10.19). Run on an older app with OV_APP=<dir>/app. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check } = OV;
const DM = require('./fixtures/daniel-marsh.js'), LV = require('./fixtures/lena-voss.js'), LVB = require('./fixtures/lena-voss-biz.js');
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
const pdfText = s => { PDF.build(s); return pages.map(p => p.join(' \n ')).join(' \n '); };

/* Daniel (invented) with every one of the five internal checks raised: no Capital Legacy schedule, a BrightRock quote without its pay-out guide, an endowment among the risk policies, an FNA that does not balance,
   a PayBack whose due date has passed. */
const allChecks = () => {
  const s = DM.build(OV);
  s.blocks.policies.items.push({ id: 'e20', ffKey: null, notInFF: true, wr: null, insurer: 'Example Life', product: 'Example Endowment', policyNo: '7000000020', doc: '01/03/2015', broker: '', premium: 500, aci: null, abi: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL - 7000000020.pdf' }, removed: false });
  const pol = calc.riskItems(s).filter(p => p.id !== 'e20')[0]; pol.payback = { paid: 1000, nextDue: '01/06/2020', nextAmount: 2500 };
  const fna = s.blocks.fna.quotes[0], hh = fna.lines.filter(l => l.type === 'household')[0]; hh.life.monthly = (hh.life.monthly || 0) + 1000;
  check.settleAll && check.settleAll(s);
  return s;
};
/* a check message, and each long part of it, as text that must not be printed */
const parts = m => { m = String(m).replace(/\.$/, ''); const o = [m]; m.split(/: |; | - |\. /).forEach(f => { f = f.trim().replace(/\.$/, ''); if (f.length >= 28) o.push(f); }); return o; };
/* KEPT (not a leak): the FNA balance sentence, which the content standard (docs/OVERVIEW-CONTENT-STANDARD.md, "Does not balance:" yes / yes / yes) lists for the PDF and the Presentation; Paul to say */
const KEPT = ['balance'];
const leaks = (s, t) => check.run(s, { ran: true }).problems.filter(p => KEPT.indexOf(p.id) < 0).map(p => ({ id: p.id, hit: parts(p.message).filter(f => t.indexOf(f) >= 0)[0] })).filter(x => x.hit);

test('3.10.20 the invented client raises all five internal checks, and the Studio keeps them in Checks', () => {
  const ids = check.run(allChecks(), { ran: true }).problems.map(p => p.id);
  ['legacy.missing', 'gaps', 'risk.invest', 'balance', 'payback.due'].forEach(id => assert.ok(ids.indexOf(id) >= 0, 'check raised: ' + id + ' (' + ids.join(', ') + ')'));
});

test('3.10.20 the PDF prints no check text: the five internal checks, and any other check, for four invented clients', () => {
  [['all five', allChecks()], ['Daniel', DM.build(OV)], ['Lena', LV.build(OV)], ['Lena (business)', LVB.build(OV)]].forEach(([w, s]) => {
    check.settleAll && check.settleAll(s);
    const l = leaks(s, pdfText(s)); assert.deepStrictEqual(l, [], w + ': check text printed in the PDF: ' + JSON.stringify(l));
  });
});

test('3.10.20 the PDF: no Capital Legacy amber line in the Note column; no "guide not on file"; no endowment note; the PayBack in plain words', () => {
  const s = allChecks(), t = pdfText(s);
  ['request it from Capital Legacy', 'No Capital Legacy schedule', 'pay-out guide on file', 'is shown here, never as risk cover', 'check it was paid'].forEach(w => assert.ok(t.indexOf(w) < 0, 'not printed: ' + w));
  assert.ok(/Next PayBack R2,500\.00 was due 01\/06\/2020/.test(t), 'the PayBack itself is still printed, as a fact');
});

test('3.10.20 the Presentation code no longer draws any of the four (the screen is proved by tests/browser/t-overview-studio31020.js)', () => {
  const p = src('js/ov-present.js');
  ['calc.legacyMissing(', 'calc.cmpMissing(', 'calc.cmpUnread(', 'calc.investFromRiskText(', "o.amber ? ' amb'"].forEach(w => assert.ok(p.indexOf(w) < 0, 'ov-present.js still draws: ' + w));
  assert.match(p, /hasCmp = !!cmpView\(q\)/, 'no pay-out sub-tab without a guide (the tab only said "not on file")');
  const d = src('js/ov-pdf.js');
  ['calc.legacyMissing(', 'calc.cmpMissing(', 'calc.cmpUnread(', 'calc.investFromRiskText('].forEach(w => assert.ok(d.indexOf(w) < 0, 'ov-pdf.js still prints: ' + w));
});

test('3.10.20 the PayBack chip keeps its check wording for the Studio and has plain client words for the Presentation and the PDF', () => {
  const s = allChecks(), pol = calc.riskItems(s).filter(p => p.payback)[0], ch = calc.ownChips(pol).filter(c => /Next PayBack/.test(c.text))[0];
  assert.ok(ch && ch.amber && /check it was paid/.test(ch.text), 'the Studio chip: amber, with its check words');
  assert.strictEqual(ch.client, 'Next PayBack R2,500.00 was due 01/06/2020');
});
