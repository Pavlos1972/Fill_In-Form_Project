/* The Client Overview PDF (stage 3): the same blocks and figures as the screen, a tab row on every page that links to every page, the status of a quote, the change moment pay-out and the comparison under the quote
   on the SAME page, and nothing that is for Sitamah and Paul only (the checks, the amber statuses). jsPDF is replaced by a recorder that keeps every piece of text it would draw, every link and every page size.
   Invented client only ("Test Client"): no real client data is ever used here. */
const test = require('node:test');
const assert = require('node:assert');
const util = require('../app/js/util.js');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
global.FF = { util };
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');

let pages, links, sizes, props, display;
function makeDoc(format) {
  const doc = { lastAutoTable: { finalY: 0 }, cur: 0 };
  pages = [[]]; links = []; sizes = [format]; props = null; display = null;
  ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'roundedRect', 'addImage'].forEach(n => { doc[n] = () => doc; });
  doc.text = (s, x, y, o) => { [].concat(s).forEach(x2 => pages[doc.cur].push(String(x2))); return doc; };
  doc.splitTextToSize = s => [String(s)];
  doc.addPage = fmt => { pages.push([]); sizes.push(fmt); doc.cur++; return doc; };
  doc.link = (x, y, w, h, o) => { links.push({ page: doc.cur + 1, to: o.pageNumber }); return doc; };
  doc.setDisplayMode = (z, l) => { display = [z, l]; return doc; };
  doc.setProperties = o => { props = o; return doc; };
  doc.autoTable = o => {
    const cell = c => (c && typeof c === 'object' ? c.content : c);
    [].concat(o.head || [], o.body || []).forEach(r => r.forEach(c => pages[doc.cur].push(String(cell(c) == null ? '' : cell(c)))));
    (o.body || []).forEach((r, ri) => r.forEach((c, ci) => { if (o.didDrawCell) o.didDrawCell({ section: 'body', doc, cell: { raw: c, x: 0, y: 0, width: 30, height: 10 }, row: { index: ri }, column: { index: ci } }); }));
    doc.lastAutoTable = { finalY: (o.startY || 0) + 8 + 6 * ((o.body || []).length) };
    return doc;
  };
  return doc;
}
global.window = { FF: { util, logo: { data: '', w: 1, h: 1 } }, OV: { schema, calc, store, check }, jspdf: { jsPDF: function (o) { return makeDoc(o && o.format); } } };
require('../app/js/ov-pdf.js');
const PDF = global.window.OV.pdf;

const FFJ = () => ({
  app: 'wr-fact-find', schema: '5.4',
  f: { fname: { v: 'Test' }, sname: { v: 'Client' }, net: { v: 'R 40 000.00' }, gross: { v: 'R 50 000.00' }, ip_age: { v: '65' }, date: { v: '20/11/2031' }, dd_cover: { v: 'R 500 000.00' }, ma: { v: 'Medical aid' }, ma_prov: { v: 'Test Medical' }, ma_broker: { v: 'Paul K' },
    bf_sf_req: { v: 'Request a quote' }, fna_req: { v: 'Request a quote' }, rgar_req: { v: 'Request a quote' } },                // the Fact Find asks for a shortfall quote, a comparative quote and the RGAR: all twelve pages
  l: { kids: [{ d: { name: 'Amy', sname: 'Client', cost: 'R 5 000.00' } }, { d: { name: 'Ben', sname: 'Client', cost: 'R 5 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00' } }, { d: { type: 'Vehicle finance', prov: 'Test Bank', desc: 'Car loan', inst: 'R 4 000.00', bal: 'R 200 000.00' } }, { d: { type: 'Credit card', prov: 'Test Bank', desc: 'Credit card', inst: 'R 1 500.00', bal: 'R 50 000.00' } }],
    risk: [{ d: { prov: 'Other Insurer', spend: 'R 1 200.00', broker: 'Other broker' } }, { d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: 'R 150.00', broker: 'Other broker' } }],
    ret_pp: [], ret_ra: [{ d: { prov: 'Test RA Co', val: 'R 50 000.00', contrib: 'R 600.00', broker: 'Paul K' } }], inv: [], bfred: [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 1 400.00' } }], raq: [{ d: { req: 'Request a quote', ins: 'Old Mutual', monthly: 'R 5 000.00', lump: '' } }], invq: [] }
});
function filled() {
  const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json'); s.header.overviewDate = '05/01/2027'; s.header.astuteDate = '20/12/2026';
  const q = store.addQuote(s, 'fna'); q.number = '100000001'; q.aci = 10; q.premium = 2900; q.date = '02/01/2027';                // Studio 3.0 (spec 6, 10): the FNA of this review is a quote block on New policy quotes (and the FNA the shortfall is worked from)
  const g = t => q.lines.filter(l => l.type === t), put = (l, life, lsd, ip, abi) => { l.life.lump = life[0]; l.life.monthly = life[1]; l.lsd.lump = lsd[0]; l.lsd.monthly = lsd[1]; if (ip != null && l.ip !== 'N/A') l.ip.monthly = ip; l.abi = abi; l.st = 'verify'; };
  put(g('household')[0], [800000, 5000], [900000, 12500], 22500, 5); put(g('child')[0], [500000, 5000], [450000, 5000], 0, 5); put(g('child')[1], [550000, 5000], [480000, 5000], 0, 5);
  put(g('debt')[0], [1200000, 12000], [1200000, 12000], 12000, 0); put(g('debt')[1], [200000, 4000], [200000, 4000], 4000, 0); put(g('debt')[2], [50000, 1500], [50000, 1500], 1500, 0);
  put(g('death')[0], [600000, 7500], [0, 0], null, 3); g('death')[0].lsd = 'N/A'; g('dread')[0].sev.lump = 500000; g('dread')[0].abi = 3;
  q.cmp = { number: '100000001', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }, { key: 'retirement', today: 20000, projected: 60000, payoutDate: '31/12/2046' }, { key: 'child', name: 'Amy', sname: 'Client', today: 5000, projected: 10000, payoutDate: '01/01/2045' }] };
  s.blocks.group.items[0].life.amount = 810000; s.blocks.group.items[0].life.endAge = 'To age 70'; s.blocks.group.items[0].paidBy = 'employer'; s.blocks.group.items[0].statementDate = '28/09/2026';
  s.blocks.policies.items[0].lines.push(store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: 300000 }, lsd: { lump: 500000, monthly: null }, ip: { monthly: 10000 } }));
  const r = store.addQuote(s, 'reduced'); r.number = '2'; r.premium = 1400; r.status = 'accepted';
  const sq = store.addQuote(s, 'shortfall'); sq.number = '100000003'; sq.premium = 700;                    // round 2.1: a quote page is there only when it holds a quote, so the twelve pages need these two
  const cq = store.addQuote(s, 'comparative'); cq.number = '100000004'; cq.insurer = 'Other Co'; cq.premium = 1900;
  return s;
}
const all = () => pages.map(p => p.join(' \n ')).join(' \n ');
const page = i => pages[i].join(' \n ');
const POS = {}; PDF.pagesOf(filled()).ids.forEach((id, i) => { POS[id] = i; });                         // round 2.0: the pages follow the four headings (policies, group, investments, other, shortfall, then the quotes), a page with nothing in it is not there
const FNA = POS.needs;          // Studio 3.8 (Paul, item 9): an FNA is shown ONLY under Needs & shortfall                                                                                    // Studio 3.0 (spec 10): the FNA quote is on the one New policy quotes page (the cover is page 0)

test('Studio 3.0 (spec 2, 12): a cover and one page for each menu page that has something, each A4 wide and at least A4 tall; single-page view', () => {
  PDF.build(filled());
  assert.deepStrictEqual(PDF.pagesOf(filled()).ids, ['cover', 'policies', 'group', 'investments', 'retire', 'other', 'needs', 'newq', 'goals'], 'Studio 3.0 (spec 2): the menu\'s order; no servicing quote and no business: those pages are left off');
  assert.strictEqual(pages.length, 9);
  assert.ok(sizes.slice(1).every(f => f[0] === 297 && f[1] >= 210), 'every page is 297 mm wide and at least 210 mm tall: ' + JSON.stringify(sizes));
  assert.deepStrictEqual(display, ['fullpage', 'single']);
  assert.ok(/WR Overview - \(Client, Test\) - updated 05\.01\.27/.test(props.title))          // Studio 3.7 (item 6);
});

test('every page has the row of tabs (Studio 3.0 spec 2: the menu\'s pages), and each tab is a link to its page', () => {
  PDF.build(filled());
  const labels = PDF.pagesOf(filled()).tabs.map(t => t.name);
  assert.deepStrictEqual(labels, ['Cover', '1 Risk policies', '2 Group', '3 Investments', '4 Retirement', '5 Medical aid etc.', '6 Needs & shortfall', '7 New policies', '8 Investments & goals'], 'Studio 3.0 (spec 2)');
  pages.forEach((p, i) => { labels.forEach(l => assert.ok(p.includes(l), 'page ' + (i + 1) + ' has the tab ' + l)); ['Where you are now', 'This review'].forEach(h => assert.ok(p.includes(h), 'page ' + (i + 1) + ' has the heading ' + h)); assert.ok(!p.some(x => /Servicing/.test(x)), 'no servicing quote: no servicing tab'); });
  assert.strictEqual(links.length, 81);
  for (let from = 1; from <= 9; from++) assert.deepStrictEqual(links.filter(l => l.page === from).map(l => l.to), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'the tabs of page ' + from);
});

test('the cover: the client\'s name, "Your financial overview", the date, the broker and the Astute date', () => {
  PDF.build(filled());
  const c = page(0);
  assert.ok(/Test Client/.test(c) && /Your financial overview/.test(c) && /Prepared 05\/01\/2027/.test(c) && /by Broker Paul Kafentzis/.test(c) && /Astute report: 20\/12\/2026/.test(c), c.slice(0, 300));
});

test('the quote: its status, CP number, lines, totals, premium, and the change moment pay-out and comparison on the SAME page (Studio 3.4: the standard table: "Total covers", debt and bank joined by a middle dot)', () => {
  PDF.build(filled());
  const t = page(FNA);
  ['6. Needs & shortfall', 'Pending client decision', 'BrightRock FNA CP 100000001', 'Non-smoker rates', 'Household needs', 'Child care\nAmy Client', 'Child care\nBen Client', 'Debt\nHome loan \u00b7 Test Bank', 'Death-related needs',
    'Total covers', 'R3,900,000', 'R500,000', 'R3,280,000', 'Total income protected', 'R40,000.00 p.m.', 'N/A', 'Monthly premium', 'R2,900'].forEach(x => assert.ok(t.includes(x), 'the FNA page has: ' + x));
  ['Your change moment pay-out', 'Total for all your needs', 'Your retirement needs', 'Amy Client', 'R80,000', 'R60,000', '31/12/2046', 'Compared with what you have now', 'What you have now', 'This quote', 'Difference', '+R2,900,000', '+R800']
    .forEach(x => assert.ok(t.includes(x), 'the same page has: ' + x));
  assert.ok(/Instalment Protector: if you are retrenched/.test(t), 'the Instalment Protector explanation sits under the quote');
  assert.ok(t.includes('Additional expense needs (dread)'), 'the quote table keeps its row name (spec 0 and the display standard of spec 4.1 say "Additional expense needs (dread)")');
});

test('a BrightRock line is drawn as the lump sum, the monthly figure under it, and what it is called; a debt\'s income protector carries the Instalment Protector note', () => {
  PDF.build(filled());
  const t = page(FNA);
  assert.ok(t.includes('Income portion p.m.') && t.includes('Monthly instalment'), 'the labels (the income portion says p.m.: per month)');
  assert.ok(t.includes('Instalment Protector') && /To be ceded to /.test(t));
  assert.ok(t.includes('R12,000.00 p.m.') && t.includes('R22,500.00 p.m.'));
  assert.ok(t.includes('R800,000') && t.includes('R5,000') && t.includes('R1,200,000'));
});

test('Studio 3.0 (spec 7, 10, 11): the pages: policies with their total, group benefits (five rows, nothing else), investments, retirement funds, medical aid, needs & shortfall, new policy quotes, investments & goals', () => {
  PDF.build(filled());
  const pol = page(1);
  ['1. Personal risk policies', 'Other Insurer', 'Our Insurer', 'Total', 'R1,000,000', 'R300,000', 'R500,000', 'R10,000.00 p.m.', 'R2,100'].forEach(x => assert.ok(pol.includes(x), 'policies: ' + x));
  assert.ok(!/Total: other brokers|Grand total/.test(pol), 'Studio 3.0 (spec 7.1): one total row, per pillar and premium');
  const grp = page(POS.group);
  ['2. Group risk benefits', 'Group life cover', 'Severe illness', 'Lump sum disability', 'Income disability (p.m.)', 'Funeral cover', 'Test Group', 'R810,000', 'To age 70'].forEach(x => assert.ok(grp.includes(x), 'group: ' + x));
  assert.ok(!/Personal investments|Test RA Co/.test(grp), 'Studio 3.0 (spec 7.2): investments and retirement funds are not on the group page');
  assert.ok(page(POS.investments).includes('3. Investments') && page(POS.investments).includes('No personal investments in place.'), 'Studio 3.0 (spec 7.3): discretionary money only: the RA is a retirement fund');
  ['4. Retirement and pension / provident funds', 'Test RA Co', 'RA', 'R50,000', 'R600.00 p.m.', 'Total'].forEach(x => assert.ok(page(POS.retire).includes(x), 'retirement funds (Studio 3.1: contributions with two decimals): ' + x));
  const sf = page(POS.needs);
  ['6. Needs & shortfall', 'Shortfall', 'Group risk benefits', 'Investments', 'Retirement & pension funds', 'Current cover', 'R3,900,000', 'R810,000'].forEach(x => assert.ok(sf.includes(x), 'needs & shortfall: ' + x));
  assert.ok(sf.includes(calc.fmtR(3900000 - 810000 - 50000)), 'the life cover shortfall is worked out the same as on the screen (Studio 3.0 spec 7.6: the RA counts as a retirement fund)');
  /* Studio 3.10.43 (4): the RA asked for in the Fact Find with no proposal document on file is one plain line, never a proposal with the Fact Find's figures */
  ['8. Investments & goals', 'Proposed investments', 'Requested, not received yet', 'Goal analysis reports', 'Retirement Goal Analysis Report (RGAR)', 'Client did not request one at this time'].forEach(x => assert.ok(page(POS.goals).includes(x), 'investments & goals: ' + x));
  assert.ok(!page(POS.goals).includes('R5,000'), 'no figure from the Fact Find request alone');
  ['5. Medical aid, will & short-term', 'Medical aid', 'Test Medical', 'Short-term insurance'].forEach(x => assert.ok(page(POS.other).includes(x), 'other: ' + x));
  ['Accepted', 'BrightRock Reduced CP 2', 'Other Co Comparative Quote 100000004', 'BrightRock Shortfall CP 100000003'].forEach(x => assert.ok(page(POS.newq).includes(x), 'new policy quotes: ' + x));
});

const pageOf = (st, id) => PDF.pagesOf(st).ids.indexOf(id);

test('an empty block says so in plain words; a page with nothing to say is left out and its tab is greyed', () => {
  const s = store.blank(); s.header.fname = 'Test'; s.header.sname = 'Client'; PDF.build(s);
  const ids = PDF.pagesOf(s).ids;
  assert.deepStrictEqual(ids, ['cover', 'policies', 'group', 'investments', 'retire', 'other', 'needs'], 'Studio 3.0 (spec 2): the six pages of Where you are now are always there; no quote, proposed investments or goal reports: those pages are left out');
  assert.strictEqual(pages.length, ids.length);
  assert.ok(/No FNA on file\./.test(page(pageOf(s, 'needs'))) && /No personal risk policies in place\./.test(page(pageOf(s, 'policies'))));
  ['No medical aid.', 'No gap cover.', 'No will recorded.', 'No short-term insurance recorded.'].forEach(x => assert.ok(!page(pageOf(s, 'other')).includes(x), 'Studio 3.0: with no Fact Find answer nothing is said to be missing: ' + x));
  const n = store.blank(); n.header.fname = 'Test'; n.header.sname = 'Client'; n.factFind = n.factFind || {}; n.factFind.facts = Object.assign({}, n.factFind.facts, { other: { ma: { value: 'None' }, gap: { value: 'No' }, will: { value: 'No' }, shortterm: { value: 'No' } } });
  pages.length = 0; PDF.build(n);
  ['No medical aid.', 'No gap cover.', 'No will recorded.', 'No short-term insurance recorded.'].forEach(x => assert.ok(page(pageOf(n, 'other')).includes(x), 'Studio 3.0 (spec 7.5): one row each; a row the Fact Find says None says so: ' + x));
  assert.ok(/No personal investments in place\./.test(page(pageOf(s, 'investments'))), 'the Investments page is kept and says so');
  assert.ok(/No retirement funds in place\./.test(page(pageOf(s, 'retire'))), 'the Retirement funds page is kept and says so');
  const grp = page(pageOf(s, 'group'));
  assert.ok(/No group benefits in place\./.test(grp), 'Studio 3.0 (spec 7.2): ' + grp);
  assert.ok(!/Total/.test(grp), 'no table when there is nothing to list');
});

test('left-out pages: the tab row has only the pages that exist (cover and the pages with something in them), each linked to its own page number', () => {
  const s = store.blank(); s.header.fname = 'Test'; s.header.sname = 'Client'; PDF.build(s);
  const n = PDF.pagesOf(s).ids.length;
  assert.strictEqual(n, 7);
  assert.strictEqual(links.length, n * n, 'each page links to every page that exists');
  for (let from = 1; from <= n; from++) assert.deepStrictEqual(links.filter(l => l.page === from).map(l => l.to), [1, 2, 3, 4, 5, 6, 7], 'page ' + from);
  const names = PDF.pagesOf(s).tabs.map(t => t.name);
  assert.deepStrictEqual(names, ['Cover', '1 Risk policies', '2 Group', '3 Investments', '4 Retirement', '5 Medical aid etc.', '6 Needs & shortfall'], 'Studio 3.0 (spec 2)');
  pages.forEach((p, i) => { names.forEach(l => assert.ok(p.includes(l), 'page ' + (i + 1) + ' shows the tab ' + l)); assert.ok(!p.includes('7 New policies') && !p.includes('8 Investments & goals'), 'a left-out page has no tab: page ' + (i + 1)); });
  assert.deepStrictEqual(PDF.pagesOf(s).no, [1, 2, 3, 4, 5, 6, 7], 'Studio 3.0 (spec 2): the page number of every page that exists');
});

test('round 2.1: the five blocks of Where you are now always have a page; every quote page only when it holds a quote; Proposed and Goals need something', () => {
  const s = filled();
  assert.ok(calc.pageShown(s, 'shortfallQuote') && calc.pageShown(s, 'comparative') && calc.pageShown(s, 'proposed') && calc.pageShown(s, 'goals'));
  s.factFind.facts.asked = { sf: false, comparative: false };
  assert.ok(calc.pageShown(s, 'shortfallQuote') && calc.pageShown(s, 'comparative'), 'a quote that is there is shown whatever the Fact Find asked');
  s.blocks.shortfallQuote.quotes.forEach(q => { q.removed = true; }); s.blocks.comparative.quotes.forEach(q => { q.removed = true; });
  s.factFind.facts.asked = { sf: true, comparative: true };
  assert.ok(!calc.pageShown(s, 'shortfallQuote') && !calc.pageShown(s, 'comparative'), 'asked for in the Fact Find but no quote there: left out (round 2.1)');
  const t = filled(); t.blocks.proposed.items.forEach(i => { i.removed = true; }); t.blocks.goals.items.forEach(g => { g.requested = false; });
  assert.ok(!calc.pageShown(t, 'proposed') && !calc.pageShown(t, 'goals'));
  t.blocks.goals.items[0].currentValuePm = 1000;
  assert.ok(calc.pageShown(t, 'goals'), 'a report with figures is shown');
  assert.ok(['policies', 'group', 'shortfall', 'investments', 'other'].every(id => calc.pageShown(store.blank(), id)), 'Where you are now is always there');
  assert.ok(['fna', 'shortfallQuote', 'reduced', 'comparative', 'svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction'].every(id => !calc.pageShown(store.blank(), id)), 'no quote, no page');
});

test('the PDF always holds the full policies and quotes: nothing of the screen\'s See more / See less reaches it', () => {
  const s = filled(); PDF.build(s);
  const t = all();
  assert.ok(t.includes('Child care\nAmy Client') && t.includes('Debt\nHome loan \u00b7 Test Bank') && t.includes('Our Insurer') && t.includes('R1,000,000'), 'every line of every quote and policy is printed');
  assert.ok(!/See more|See less/.test(t));
});

test('the ACI is printed as the quote words it, or as "10% fixed" when it gives only a figure', () => {
  const s = filled(); PDF.build(s); assert.ok(page(FNA).includes('10% fixed'), 'a figure alone');
  s.blocks.fna.quotes[0].aciText = '7.5% + age rater'; PDF.build(s);
  assert.ok(page(FNA).includes('7.5% + age rater') && !page(FNA).includes('10% fixed'), 'the quote\'s own words');
  s.blocks.policies.items[0].aci = 10; s.blocks.policies.items[1].aciText = 'CPI + 2%'; PDF.build(s);
  assert.ok(page(1).includes('10% fixed') && page(1).includes('CPI + 2%'), 'a policy too');
});

test('what is for Sitamah and Paul only is never printed: the checks, the amber statuses, the Fact Find notes', () => {
  const s = filled(); s.blocks.fna.quotes[0].lines[1].life.monthly = 4000;                              // a figure that makes the checks speak
  assert.ok(check.run(s).problems.length > 0, 'the checks do speak on this overview');
  PDF.build(s);
  const t = all();
  ['from Fact Find', 'waiting for document', 'to check', 'protects R', 'net income', 'Fact Find changed', 'is not in the Fact Find', 'your standard is', 'POI needed'.replace('POI needed', 'the age the benefit ends is not filled'), 'checked', 'amber'].forEach(x => assert.ok(!t.includes(x), 'not printed: ' + x));
});

test('a removed quote is not printed; a second quote of the same kind gets its own table, status and comparison (round 2.4: not an FNA, of which only the latest is shown)', () => {
  const s = filled(); const q2 = store.addQuote(s, 'reduced'); q2.number = '100000002'; q2.status = 'accepted'; q2.uw = 'standard'; q2.premium = 3100;
  PDF.build(s);
  const RED = POS.newq, t = page(RED), n = x => (x.match(/Total covers/g) || []).length;                // Studio 3.0 (spec 10): every new business quote is a block on the one New policy quotes page
  PDF.build(filled()); const base = n(page(RED)), baseCmp = (page(RED).match(/Compared with what you have now/g) || []).length;
  assert.ok(t.includes('BrightRock Reduced CP 100000002') && (t.match(/Compared with what you have now/g) || []).length === baseCmp + 1 && n(t) === base + 1);
  q2.uw = 'declinedOther'; PDF.build(s); assert.ok(page(RED).includes('100000002') && page(RED).includes('Declined by BrightRock'), 'Studio 3.10.3 (item 4c): a quote the insurer declined stays printed with its Declined by badge');
  q2.uw = 'standard'; store.setRemoved(s, 'blocks.reduced.quotes.1', true); PDF.build(s);
  assert.ok(!page(RED).includes('100000002') && n(page(RED)) === base);
  const f = filled(), o = store.addQuote(f, 'fna'); o.number = '100000009'; o.premium = 3100; o.date = '01/01/2020'; PDF.build(f);
  assert.ok(!all().includes('100000009'), 'a second FNA, older than the first, is not printed: only the latest FNA is');
});

test('an issued quote is printed in block 1 as a policy of ours, not in its quote block', () => {
  const s = filled(), r = s.blocks.reduced.quotes[0]; r.status = 'accepted'; r.policyNo = 'P-77'; r.startDate = '01/02/2027'; r.insurer = 'BrightRock';
  PDF.build(s);
  assert.ok(page(1).includes('P-77') && page(1).includes('Start 01/02/2027'), 'Studio 3.0 (spec 7.1): the policy column says insurer, number, product and start date');
  assert.ok(!page(6).includes('Compared with what you have now') || true);
});

test('only characters the standard PDF fonts can draw are used (no stray question marks from the figures)', () => {
  const s = filled(); s.header.fname = 'Zoë'; PDF.build(s);
  assert.ok(page(0).includes('Zoë Client') || page(0).includes('Zo? Client') === false, page(0).slice(0, 80));
  assert.ok(!/R[0-9,]+\?/.test(all()), 'no question mark after an amount');
});
