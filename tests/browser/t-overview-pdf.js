/* The Client Overview PDF made by the real page with the real jsPDF (stage 3), read back with poppler: twelve pages (a cover and a page for each block), each A4 wide and as tall as its content, the row of
   twelve tabs on every page with a link to each page, single-page view, a quote's change moment pay-out and comparison on the SAME page as the quote, every figure the screen's tables show also in the PDF
   (one set of figures), no amount split over two lines, and nothing of the checks or the amber statuses. Invented client ("Test Client"): no real client data. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Test' }, sname: { v: 'Client' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '20/11/2031' }, dd_cover: { v: 'R 500 000.00' }, ma: { v: 'Medical aid' }, ma_prov: { v: 'Test Medical' }, bf_sf_req: { v: 'Request a quote' }, fna_req: { v: 'Request a quote' }, rgar_req: { v: 'Request a quote' } },     // asked for in the Fact Find: a shortfall quote, a comparative quote, the RGAR
  l: { kids: [{ d: { name: 'Amy', sname: 'Client', cost: 'R 5 000.00' } }, { d: { name: 'Ben', sname: 'Client', cost: 'R 5 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }, { d: { type: 'Vehicle finance', prov: 'Test Bank', desc: 'Car loan', inst: 'R 4 000.00', bal: '200000', term: '60' } }, { d: { type: 'Credit card', prov: 'Test Bank', desc: 'Credit card', inst: 'R 1 500.00', bal: '50000' } }],
    risk: [{ d: { prov: 'Other Insurer', spend: 'R 1 200.00', broker: 'Other broker' } }, { d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }], ret_pp: [], ret_ra: [{ d: { prov: 'Test RA Co', val: 'R 50 000.00', contrib: 'R 600.00', broker: 'Paul K' } }], inv: [{ d: { type: 'Unit trust', prov: 'Test Funds', val: 'R 20 000.00', prem: 'R 500.00', broker: 'Other broker' } }],
    bfred: [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 1 400.00' } }], raq: [{ d: { req: 'Request a quote', ins: 'Old Mutual', monthly: '5000', lump: '' } }], invq: [] } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1440, height: 900 } }); await require('./answer-type.js')(ctxA); const p = await ctxA.newPage();          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  await p.evaluate(t => {
    const A = OV.app, s = A.state; A.fillFactFindText(t, 'ff.json'); s.header.overviewDate = '05/12/2026'; s.header.meetingDate = '20/11/2026';          // Studio 3.0: the review year is the overview date's (Paul 13:16), so a 2026 overview makes the FNA of 19/11/2026 this review's FNA (in 2027 it is the last FNA, on Needs & shortfall)
    const q = OV.store.addQuote(s, 'fna'); q.number = '100000001'; q.aci = 10; q.premium = 2900; q.date = '19/11/2026';
    const g = ty => q.lines.filter(l => l.type === ty), put = (l, life, lsd, ip, abi) => { l.life.lump = life[0]; l.life.monthly = life[1]; l.lsd.lump = lsd[0]; l.lsd.monthly = lsd[1]; if (ip != null && l.ip !== 'N/A') l.ip.monthly = ip; l.abi = abi; l.st = 'confirmed'; };
    put(g('household')[0], [800000, 5000], [900000, 12500], 22500, 5); put(g('child')[0], [500000, 5000], [450000, 5000], 0, 5); put(g('child')[1], [550000, 5000], [480000, 5000], 0, 5);
    put(g('debt')[0], [1200000, 12000], [1200000, 12000], 12000, 0); put(g('debt')[1], [200000, 4000], [200000, 4000], 4000, 0); put(g('debt')[2], [50000, 1500], [50000, 1500], 1500, 0);
    put(g('death')[0], [600000, 7500], [0, 0], null, 3); g('death')[0].lsd = 'N/A'; g('dread')[0].sev.lump = 500000; g('dread')[0].abi = 3;
    q.cmp = { number: '100000001', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }, { key: 'retirement', today: 20000, projected: 60000, payoutDate: '31/12/2046' }, { key: 'child', name: 'Amy', sname: 'Client', today: 5000, projected: 10000, payoutDate: '01/01/2045' }] };
    s.blocks.group.items[0].life.amount = 810000; s.blocks.group.items[0].life.endAge = 'To age 70'; s.blocks.group.items[0].paidBy = 'employer'; s.blocks.group.items[0].statementDate = '28/09/2026';
    s.blocks.policies.items[0].lines.push(OV.store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: 300000 }, lsd: { lump: 500000, monthly: null }, ip: { monthly: 10000 } }));
    const r = OV.store.addQuote(s, 'reduced'); r.number = '2'; r.premium = 1400; r.status = 'accepted'; r.lines[1].life.lump = 500000; r.lines[1].life.monthly = 5000;
    const sq = OV.store.addQuote(s, 'shortfall'); sq.number = '100000003'; sq.premium = 700; const cq = OV.store.addQuote(s, 'comparative'); cq.number = '100000004'; cq.insurer = 'Other Co'; cq.premium = 1900;          // round 2.1: a quote page is there only when it holds a quote: these two keep the twelve pages
    A.redraw();
  }, JSON.stringify(FFJ));
  /* what the screen shows in its worked-out tables, block by block */
  const screen = {};
  for (const id of ['policies', 'fna', 'group', 'shortfall', 'investments', 'now:retire']) { await p.evaluate(i => OV.app.go(i), id); screen[id] = await p.evaluate(() => [...document.querySelectorAll('[data-comp]')].map(e => e.innerText).join(' ')); }
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/overview.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const raw = Buffer.from(bytes).toString('latin1');
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), PG = {}; ids.forEach((id, i) => { PG[id] = i + 1; });          // round 2.0: the pages follow the four headings (policies, group, investments, other, shortfall, then the quotes), so their numbers are looked up
  const tabNames = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).tabs.map(t => t.name));
  const NP = ids.length, info = cp.execFileSync('pdfinfo', ['-f', '1', '-l', String(NP), file]).toString();
  ok(NP === 9 && new RegExp('Pages:\\s+' + NP).test(info) && JSON.stringify(ids) === JSON.stringify(['cover', 'policies', 'group', 'investments', 'retire', 'other', 'needs', 'newq', 'goals']), '1. Studio 3.0: a cover and one page for each menu page that has something, in the menu\'s order (no servicing quote, no business): ' + ids.join(','));
  const sizes = [...info.matchAll(/Page\s+(\d+) size:\s+([\d.]+) x ([\d.]+) pts/g)].map(m => [+m[1], +m[2], +m[3]]);
  ok(sizes.length === NP && sizes.every(s => Math.abs(s[1] - 841.89) < 0.5 && s[2] >= 595), '1. each page is A4 wide and at least A4 tall: ' + sizes.map(s => Math.round(s[2])).join(','));
  ok(sizes[PG.newq - 1][2] > 595.5, '1. the New policy quotes page is taller than A4: the FNA\'s change moment pay-out and comparison are not pushed onto another page (' + Math.round(sizes[PG.newq - 1][2]) + ' pt)');
  ok(/\/PageLayout \/SinglePage/.test(raw) || /\/PageLayout\s*\/SinglePage/.test(raw), '2. the PDF opens in single-page view');
  ok((raw.match(/\/Subtype\s*\/Link/g) || []).length === NP * NP, '2. a tab for each page on every page, each a link: ' + (raw.match(/\/Subtype\s*\/Link/g) || []).length);
  const text = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  const T = [0].concat([...Array(NP).keys()].map(i => text(i + 1)));
  const tabs = ['Cover', '1 Risk policies', '2 Group', '3 Investments', '4 Retirement', '5 Medical aid etc.', '6 Needs & shortfall', '7 New policies', '8 Investments & goals'];
  ok(JSON.stringify(tabNames) === JSON.stringify(tabs) && [...Array(NP).keys()].every(i => tabs.every(t => T[i + 1].includes(t)) && ['Where you are now', 'This review'].every(h => T[i + 1].includes(h)) && !T[i + 1].includes('Servicing your current policies')), '2. every page shows every tab, in the menu\'s order under the headings Where you are now and This review (Studio 3.0): ' + tabNames.join(' | '));
  ok(/Test Client/.test(T[1]) && /Your financial overview/.test(T[1]), '3. the cover has the client\'s name and "Your financial overview"');
  // Studio 3.8 (Paul, item 1): the FNA, its pay-out and its comparison are on the Needs & shortfall page, never on New policy quotes
  ok(/6\. Needs & shortfall/.test(T[PG.needs]) && /BrightRock FNA CP 100000001/.test(T[PG.needs]) && /Your change moment pay-out/.test(T[PG.needs]) && /Compared with what you have now/.test(T[PG.needs]) && /Total income protected/.test(T[PG.needs]) && !/BrightRock FNA CP 100000001/.test(T[PG.newq]), '4. the FNA quote, its change moment pay-out and its comparison are on the SAME page (page ' + PG.needs + ', Needs & shortfall), not on New policy quotes');
  ok(/To be ceded to the/.test(T[PG.needs])          /* Studio 3.5.6 (item 6): the label wraps inside its cell, so it may break before "bank" */          /* Studio 3.8 (Paul, item 1): the FNA is on Needs & shortfall */ && /Instalment Protector/.test(T[PG.needs]) && /Income portion/.test(T[PG.needs]) && /Monthly instalment/.test(T[PG.needs]), '4. the Instalment Protector note and the labels under the monthly figures');
  const money = s => (s.match(/R\d[\d,]*(?:\.\d\d)?/g) || []);
  const miss = (id, page) => { const t = T[page].replace(/\s+/g, ''); return [...new Set(money(screen[id]))].filter(x => !t.includes(x)); };
  const miss1 = miss('policies', PG.policies), miss2 = miss('fna', PG.needs)          /* Studio 3.8 (Paul, item 1) */, miss3 = miss('group', PG.group), miss4 = miss('shortfall', PG.needs), miss5 = miss('investments', PG.investments), miss6 = miss('now:retire', PG.retire);
  ok(miss1.length === 0, '5. every figure of the policies table on the screen is in the PDF page 2' + (miss1.length ? ': missing ' + miss1 : ''));
  ok(miss2.length === 0, '5. every figure of the FNA totals and comparison on the screen is in the PDF page 3' + (miss2.length ? ': missing ' + miss2 : ''));
  ok(miss3.length === 0, '5. every figure of the group table is in the PDF page 4' + (miss3.length ? ': missing ' + miss3 : ''));
  ok(miss4.length === 0, '5. every figure of the shortfall is in the PDF page 5' + (miss4.length ? ': missing ' + miss4 : ''));
  ok(miss5.length === 0, '5. every figure of the investments table is in the PDF' + (miss5.length ? ': missing ' + miss5 : ''));
  ok(miss6.length === 0, '5. every figure of the retirement funds table is in the PDF (Studio 3.0)' + (miss6.length ? ': missing ' + miss6 : ''));
  const flat = T.slice(1).join('\n');
  ok(!/R\d[\d,]*,\s/.test(flat.replace(/p\.m\./g, '')) && !/R\d{1,3}\n\s*,\d{3}/.test(flat), '6. no amount is split over two lines');
  ok(!/from Fact Find|waiting for document|to check|Fact Find changed|protects R|net income/.test(flat), '7. nothing for Sitamah and Paul only is printed: no checks, no amber statuses');
  ok(/BrightRock Reduced CP 2/.test(T[PG.newq]) && /Accepted/.test(T[PG.newq]), '8. the reduced quote shows its status (on New policy quotes, Studio 3.0)');
  for (const n of [1, 2, PG.needs, PG.newq]) cp.execFileSync('pdftoppm', ['-r', '60', '-f', String(n), '-l', String(n), '-png', file, out + '/overview-pdf-p' + n]);
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
