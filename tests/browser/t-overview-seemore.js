/* The Client Overview Studio 0.7 on the real page (Paul's changes of 22 November after using 0.6): See more / See less under each row or heading, a quote's lines without the remove column and the add buttons, ABI with its %,
   the ACI as the quote words it ("7.5% + age rater" / "10% fixed"), child care waiting N/A, the R in every box, one Checks line for each document read, the Undo notice that goes after about 10 seconds, block 11 "from Fact Find"
   with no upload (except the legacy plan), the PDF without the pages that have nothing to say (grey tabs) and a cover that is white with a blue strip, and the white Presentation with the logo and the same pages left out.
   Invented client ("See, Sam"): no real client data. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Sam' }, sname: { v: 'See' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, bf_sf_req: { v: 'Request a quote' }, fna_req: { v: 'Request a quote' }, rgar_req: { v: 'Request a quote' }, egar_req: { v: 'Not required' },
  ma: { v: 'Medical aid' }, ma_prov: { v: 'Test Medical' }, ma_broker: { v: 'Paul K' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'See', cost: 'R 5 000.00' } }], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }],
    risk: [{ d: { prov: 'Other Insurer', spend: 'R 1 200.00', broker: 'Other broker' } }, { d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }],
    ret_ra: [{ d: { prov: 'Test RA Co', status: 'Current', val: 'R 50 000.00', contrib: 'R 600.00', broker: 'Paul K' } }], inv: [], raq: [{ d: { req: 'Request a quote', ins: 'Old Mutual', monthly: 'R 5 000.00', lump: '' } }], invq: [], bfred: [] } };

srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(ff => {
    const S = OV.store, D = OV.docs, st = S.blank(); S.fillFromFactFind(st, JSON.stringify(ff), 'ff.json');
    D.applyPolicy(st, st.blocks.policies.items[0], { insurer: 'Other Insurer', policyNo: 'P-100', premium: 1200, aci: 10, aciText: 'CPI + 2%', abi: 5, lines: [{ type: 'other', label: 'Cover', life: { lump: 1000000 }, ip: { monthly: 10000 } }] }, 'sched.pdf');
    st.blocks.proposed.items.forEach(x => { x.st = 'verify'; x.src = { kind: 'proposed', file: 'OM RA Quote - 18.11.26.pdf' }; });          // Studio 3.10.43 (4): a proposal is shown only with its own document
    const fna = D.applyQuote(st, 'fna', { insurer: 'BrightRock', number: '100000001', date: '19/11/2026', aci: 7.5, aciText: '7.5% + age rater', premium: 2900, lines: [
      { type: 'household', life: { lump: 800000, monthly: 5000 }, lsd: { lump: 800000, monthly: 17500 }, ip: { monthly: 17500 }, abi: 5 }, { type: 'child', name: 'Amy', sname: 'See', life: { lump: 500000, monthly: 5000 }, abi: 5 }, { type: 'debt', debt: 'Home loan', bank: 'Test Bank', life: { lump: 1200000, monthly: 12000 }, ip: { monthly: 12000 }, abi: 0 },          // Studio 3.2 (item 10): it balances, R29,500 p.m. under all three
      { type: 'death', life: { lump: 600000, monthly: 7500 }, abi: 3 }, { type: 'dread', sev: { lump: 500000 }, abi: 3 }] }, 'fna.pdf').quote;
    D.applyQuote(st, 'reduced', { insurer: 'BrightRock', number: '100000002', aci: 10, premium: 1400, lines: [{ type: 'household', life: { lump: 300000, monthly: 2000 }, abi: 5 }] }, 'red.pdf');
    const cmp = S.addQuote(st, 'comparative'); cmp.insurer = 'Other Co'; cmp.number = '555';
    const bare = S.addQuote(st, 'shortfall'); bare.number = '777'; bare.lines = [];
    OV.app.setState(st);
  }, FFJ);
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(150); await pg.evaluate(() => { window.__card = no => [...document.querySelectorAll('#main .qcard')].find(c => c.querySelector('h3') && c.querySelector('h3').textContent.indexOf(no) >= 0); }); };          // Studio 3.0: the New policy quotes page holds every kind of new policy quote, so a card is found by its number

  /* ---- 1. block 1: the summary at the top, the detail cards hidden, See more opens a policy's detail directly under its row ---- */
  await go('policies');
  ok(await pg.evaluate(() => document.querySelectorAll('table.pols button.see').length === 2 && !document.querySelector('#main .qcard')), '1. the summary table has a See more button on each policy row and no detail card is showing');
  await pg.click('table.pols button.see >> nth=0'); await pg.waitForTimeout(150);
  const geo = await pg.evaluate(() => { const rows = [...document.querySelectorAll('table.pols tr.pol')], dtl = document.querySelector('table.pols tr.pmore'), r0 = rows[0].getBoundingClientRect(), r1 = rows[1].getBoundingClientRect(), d = dtl.getBoundingClientRect();          /* Studio 3.10.9: every policy is a card; See more opens its details row (tr.pmore) below its own figures, Policy total and terms, above the next card */ return { under: d.top >= r0.bottom - 1, pushed: r1.top >= d.bottom - 1 && document.querySelector('table.pols tbody[data-comp="poltot|"]').getBoundingClientRect().top >= d.bottom - 1,          /* Studio 3.10.8 (Paul's mock-up): the ONE Total covers row is below the last card */ text: document.querySelector('table.pols button.see').textContent, card: !!dtl.querySelector('.qcard') }; });
  ok(geo.card && geo.under && geo.pushed && geo.text === 'See less', '1. See more opens that policy\'s whole detail below its card (above the next policy), and the ONE Total covers row stays at the bottom below it (Studio 3.10.8, Paul\'s mock-up); the button then says See less: ' + JSON.stringify(geo));
  await pg.fill('#main table.pols tr.pmore [data-p$=".premium"]', '1500'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => document.activeElement && /\.premium$/.test(document.activeElement.getAttribute('data-p') || '') && /R1,500/.test(document.querySelector('table.pols tbody[data-comp^="ptot|"]').textContent)), '1. typing in the open detail updates the card\'s Policy total (its premium) and keeps the cursor in the box');          /* Studio 3.10.9: a policy's premium sits in its Policy total row */
  await pg.evaluate(() => document.activeElement.blur()); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => document.querySelector('table.pols tr.pmore [data-p$=".premium"]').value === 'R1,500.00' && document.querySelector('table.pols tr.pmore [data-p$=".aciText"]').value === 'CPI + 2%')          /* the schedule's own words */          /* Studio 3.2 (item 3): ONE ACI box on the policy */, '1. an amount box shows its R and a percentage its % when the box is left (R1,500.00 for a premium since Studio 3.1, 10%): ' + await pg.evaluate(() => [...document.querySelectorAll('table.pols tr.pmore [data-p*="aci"], table.pols tr.pmore [data-p$=".premium"]')].map(i => i.dataset.p + '=' + i.value).join(' ')));
  await pg.screenshot({ path: out + '/seemore-policies.png' });
  await pg.click('table.pols button.see.open'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => !document.querySelector('table.pols tr.pmore') && document.querySelector('table.pols button.see').textContent === 'See more'), '1. See less folds it again');
  await pg.evaluate(() => { const b = document.querySelector('table.pols button.see'); if (b) b.click(); }); await pg.waitForTimeout(200);          /* Studio 3.10.11 (item 8): the ACI is on the open card */
  ok(await pg.evaluate(() => /CPI \+ 2%/.test(document.querySelector('table.pols tbody.plines .aci').textContent)), '1. the policy\'s ACI shows the schedule\'s own words (short enough to stay whole: Studio 3.10.9)');

  /* ---- 2. a quote: heading only when folded; open: no remove column, no add buttons, ABI with %, ACI words, child waiting N/A, R in every box ---- */
  await go('fna');
  const f = await pg.evaluate(() => { const c = __card('100000001'); return { folded: c.classList.contains('folded'), title: c.querySelector('h3').textContent, table: !!c.querySelector('table:not(.closedtab)'), totrow: c.querySelectorAll('table.closedtab tr.closedtot').length, see: c.querySelector('.see').textContent }; });
  ok(f.folded && !f.table && f.totrow === 1 && /^BrightRock FNA CP 100000001 · 19\/11\/2026 · R2,900\.00 p\.m\.$/.test(f.title) && f.see === 'See more', '2. a folded quote shows its heading and ONE totals row (Studio 3.10.11 item 8; Studio 3.0, spec 8: <Insurer> <kind> <number> · <date> · R<premium> p.m.): ' + JSON.stringify(f));
  await pg.evaluate(() => __card('100000001').querySelector('.see').click()); await pg.waitForTimeout(150);
  const q = await pg.evaluate(() => {
    const c = __card('100000001'), t = c.querySelector('table.lines'), heads = [...t.querySelectorAll('thead th')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
    const abi = [...t.querySelectorAll('tr.ln')].map(r => r.cells[r.cells.length - (r.querySelector('td.prem1c') ? 2 : 1)].textContent.trim()).filter(v => /%$/.test(v) || /\d/.test(v)), money = [...t.querySelectorAll('tr.ln .a.ro.amt')].map(i => i.textContent.trim()).filter(v => v && !/%$/.test(v));          /* Studio 3.10.11 (item 9): the lines are plain text */
    const kid = [...t.querySelectorAll('tr.ln')].find(r => /Child care/.test(r.textContent)), debtRow = [...t.querySelectorAll('tr.ln')].find(r => /Debt/.test(r.textContent) || /Home loan/.test([...r.querySelectorAll('input')].map(i => i.value).join(' ')));
    return { debtAbi: debtRow ? debtRow.cells[debtRow.cells.length - 1].textContent.trim() + (debtRow.cells[debtRow.cells.length - 1].querySelector('input') ? ' (box)' : '') : null, heads, xbtn: t.querySelectorAll('.xbtn').length, adders: c.querySelectorAll('.adders .addrow').length, abi, money, moneyOk: money.length > 5 && money.every(v => /^R[\d,.]+$/.test(v) || v === 'Not on document'), /* Studio 3.0 (spec 4.1): a figure the document did not print says Not on document */ aci: t.querySelector('tbody td .aci').textContent, kidWait: kid.cells[6].textContent.trim(),
      totals: t.querySelector('tr.tot.lump').textContent, cols: t.querySelectorAll('colgroup col').length };
  });
  ok(q.heads.length === 10 && q.heads[8] === 'ABI' && q.heads[9] === 'Premium' && q.xbtn === 0 && q.cols === 10, '2. Studio 3.4: a quote\'s lines have the ten standard columns (ABI, then the merged Premium): no remove (X) column: ' + JSON.stringify(q.heads));
  ok(q.adders === 0, '2. no + Household needs / + Child care / + Debt / + Death-related needs / + Additional expense needs / + Other line buttons under a filled quote');
  ok(q.abi.length >= 4 && q.abi.every(v => /%$/.test(v)) && q.abi.includes('3%') && q.abi.includes('5%') && q.debtAbi === 'N/A', '2. ABI always shows its % sign; a debt\'s ABI is N/A with no box (Studio 3.4): ' + JSON.stringify(q.abi) + ' / debt: ' + q.debtAbi);
  ok(q.aci === '7.5% + age rater', '2. the ACI copies the quote\'s own words: ' + q.aci);
  ok(q.kidWait === 'N/A', '2. a child care line\'s waiting period is N/A by default: ' + q.kidWait);
  ok(q.moneyOk, '2. every rand amount on the lines shows the R in front (a figure not on the document says so): ' + JSON.stringify(q.money));
  ok(await pg.evaluate(() => { const l = [...__card('100000001').querySelectorAll('table.lines tr.ln small.sm')].map(x => x.textContent); return l.includes('Income portion p.m.') && l.includes('Monthly instalment'); }), '2. the monthly figure under a lump sum says "Income portion p.m." (per month)');
  await pg.screenshot({ path: out + '/seemore-fna.png' });
  await go('reduced'); await pg.evaluate(() => __card('100000002').querySelector('.see').click()); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => __card('100000002').querySelector('table.lines tbody td .aci').textContent === '10% fixed' && /^BrightRock Reduced CP 100000002/.test(__card('100000002').querySelector('h3').textContent)), '2. a quote that gives only a figure shows 10% fixed, under the heading BrightRock Reduced 100000002 …');
  await go('shortfallQuote'); await pg.evaluate(() => { const c = __card('777'); if (c.classList.contains('folded')) c.querySelector('.see').click(); }); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => __card('777').querySelectorAll('.adders .addrow').length === 0 && !__card('777').querySelector('.xbtn') && /Nothing was read into this quote yet/.test(__card('777').textContent)), '2. a quote with nothing in it yet has no add-line buttons either (round 2.0): it says to load its document');
  await go('comparative'); await pg.evaluate(() => { const c = __card('555'); if (c.classList.contains('folded')) c.querySelector('.see').click(); }); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => __card('555').querySelectorAll('.adders .addrow').length === 0 && !__card('555').querySelector('.xbtn')), '2. a comparative quote with its Cover line has no add buttons and no remove column either');

  /* ---- 3. the other blocks: See more on investments, proposed investments, goal reports; block 11 ---- */
  await go('now:retire');          // Studio 3.0 (spec 7.4): a retirement annuity is on Retirement funds, not Investments
  ok(await pg.evaluate(() => document.querySelectorAll('table.ret button.see').length === 1 && !document.querySelector('#main .qcard')), '3. the retirement annuity: a See more on the row, no card showing');
  await pg.click('table.ret button.see'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => !!document.querySelector('table.ret tbody.dtl .qcard') && /R50,000/.test(document.querySelector('table.ret tbody.dtl [data-p$=".gross"]').value)), '3. it opens the fund\'s detail under its row (amounts with their R)');
  await go('proposed');
  ok(await pg.evaluate(() => document.querySelectorAll('table.prop button.see').length === 1 && !document.querySelector('table.prop input')), '3. proposed investments: a read-only summary with a See more on each row');
  await pg.click('table.prop button.see'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => !!document.querySelector('table.prop tbody.dtl .qcard [data-p$=".monthly"]') && /^R5,000/.test(document.querySelector('table.prop tbody.dtl [data-p$=".monthly"]').value)), '3. it opens the proposal\'s boxes under its row');
  await go('goals');
  ok(await pg.evaluate(() => { const c = [...document.querySelectorAll('#main .qcard')].filter(x => /Goal Analysis Report/.test(x.querySelector('h3').textContent)); return c.length === 2 && c.every(x => x.classList.contains('folded') && !x.querySelector('.grid')) && /Retirement Goal Analysis Report/.test(c[0].querySelector('h3').textContent); }), '3. goal analysis reports (Studio 3.0: on Investments & goals, under the proposals): folded, only the heading shows');
  await pg.evaluate(() => __card('Retirement Goal Analysis Report').querySelector('.see').click()); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => !!__card('Retirement Goal Analysis Report').querySelector('.grid [data-p$=".currentValuePm"]')), '3. See more opens the report\'s boxes');
  await go('other');
  const o = await pg.evaluate(() => ({ text: document.querySelector('#main').textContent, badges: [...document.querySelectorAll('#main .badge.ff')].map(x => x.textContent), ups: [...document.querySelectorAll('#main [data-upi]:not(.legup)')].map(x => x.getAttribute('data-upi')), cards: document.querySelectorAll('#main .qcard').length }));
  ok(!/waiting for document/.test(o.text) && o.badges.length >= 1 && o.badges.every(t => t === 'Fact Find') && /From the Fact Find \(there is no document for this\)/.test(await pg.evaluate(() => document.querySelector('#main .badge.ff').title)), '4. block 11 says it is from the Fact Find (short badge since Studio 3.0) and never "waiting for document": ' + JSON.stringify(o.badges));
  ok(o.ups.length === 0 && /a legacy protection plan is the only document read here/.test(o.text), '4. no upload on this page apart from the Will row\'s Upload policy schedule (Studio 3.10.6): a legacy protection plan is the only document read here, and this client has none (Studio 3.0, spec 7.5: no empty legacy row): ' + JSON.stringify(o.ups));
  await pg.click('#main .badge.ff >> nth=0'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => OV.app.state.blocks.other.items.filter(i => i.st === 'confirmed').length === 1), '4. a click on "from Fact Find" confirms it');

  /* ---- 5. the Checks panel: one line per document read; the Undo notice goes after about 10 seconds ---- */
  await go('fna');
  const ck = await pg.evaluate(() => ({ lines: [...document.querySelectorAll('#checks .docline')].map(x => x.textContent.trim()), all: !!document.querySelector('#checks details.allchecks'), open: !!document.querySelector('#checks details.allchecks[open]') }));
  ok(ck.lines.some(t => /^BrightRock FNA CP 100000001: \d+ to check/.test(t)) && ck.lines.some(t => /^BrightRock Reduced Quote CP 100000002/.test(t)) && ck.lines.some(t => /Other Insurer P-100/.test(t)), '5. one Checks line for each document read: ' + JSON.stringify(ck.lines));
  ok(ck.all && !ck.open, '5. the long list of individual checks is folded, one click away');
  await pg.evaluate(() => { const s = OV.app.state; s.settings.tolerance = 1e9; OV.store.acceptAll(s); OV.check.run(s).problems.filter(p => p.id === 'notasked').forEach(p => OV.store.acceptCheck(s, OV.check.checkKey(p)));          /* Studio 3.7: the fixture's Fact Find asks for no FNA; that line accepted */ const q = s.blocks.fna.quotes[0]; q.aci = 10; q.cmp = { number: q.number, activationDate: null, reason: null, rows: [{ key: 'total', today: 1, projected: 2 }], st: 'confirmed', by: 'person', src: { kind: 'typed' } }; OV.app.redraw(); });
  await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => [...document.querySelectorAll('#checks .docline.ok')].some(x => /BrightRock FNA CP 100000001 checked/.test(x.textContent)) && [...document.querySelectorAll('#checks .docline.ok')].some(x => /BrightRock FNA CP 100000001 change moment pay-out checked/.test(x.textContent))), '5. "BrightRock FNA CP 100000001 checked" and one for its change moment pay-out');
  if (!await pg.evaluate(() => !!document.querySelector('#main .qcard [data-del]'))) { await pg.click('#main .qcard .see'); await pg.waitForTimeout(100); }
  await pg.click('#main .qcard [data-del]'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => /BrightRock FNA CP 100000001 removed\./.test((document.querySelector('#main .gone') || {}).textContent || '') && !!document.querySelector('#main .gone [data-undo]')), '6. "BrightRock FNA … removed. Undo" shows after removing a quote');
  await pg.waitForTimeout(10500);
  ok(await pg.evaluate(() => !document.querySelector('#main .gone')), '6. the notice has gone after about 10 seconds');

  /* ---- 7. the PDF: the pages that have nothing to say are left out and their tab is greyed; a white cover with a blue strip ---- */
  const pdfInfo = await pg.evaluate(() => { const st = OV.app.state; st.blocks.fna.quotes[0].removed = false; OV.app.setState(st); const d = OV.app.makePdf(); return { pages: d.internal.getNumberOfPages(), ids: OV.pdf.pagesOf(st).ids }; });
  ok(pdfInfo.pages === pdfInfo.ids.length && pdfInfo.ids.join(',') === 'cover,policies,group,investments,retire,other,needs,newq,goals', '7. with new policy quotes, a proposal and a goal report, the PDF has the cover and the pages of the menu in its order (Studio 3.0): ' + pdfInfo.ids.join(','));
  const lean = await pg.evaluate(() => { const st = OV.store.blank(); st.header.fname = 'Lean'; st.header.sname = 'Client'; OV.app.setState(st); const d = OV.app.makePdf(); const pdf = d.output('datauristring'); return { pages: d.internal.getNumberOfPages(), ids: OV.pdf.pagesOf(st).ids, pdf }; });
  ok(lean.pages === 7 && lean.ids.join(',') === 'cover,policies,group,investments,retire,other,needs', '7. with none of those (no quote, no proposal, no goal report) only the cover and the six pages of Where the client is now are printed (Studio 3.0): ' + lean.ids.join(', '));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seemore-')), pf = path.join(tmp, 'lean.pdf'); fs.writeFileSync(pf, Buffer.from(lean.pdf.split(',')[1], 'base64'));
  const txt = cp.execFileSync('pdftotext', ['-layout', pf, '-'], { encoding: 'utf8' });
  ok(/No group benefits in place\./.test(txt) && /No personal investments in place\./.test(txt) && /No retirement funds in place\./.test(txt), '7. the empty group, investments and retirement funds pages say so in one line (Studio 3.0 wording)');
  ok(/by Broker Paul Kafentzis/.test(txt), '7. the cover says "Prepared … by Broker Paul Kafentzis"');
  cp.execFileSync('pdftoppm', ['-r', '30', '-png', '-f', '1', '-l', '1', pf, path.join(tmp, 'cover')]);
  const png = fs.readdirSync(tmp).filter(n => /^cover.*\.png$/.test(n))[0], data = fs.readFileSync(path.join(tmp, png)).toString('base64');
  const px = await pg.evaluate(async d => {
    const img = new Image(); await new Promise(r => { img.onload = r; img.src = 'data:image/png;base64,' + d; });
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const at = (fx, fy) => [...g.getImageData(Math.floor(img.width * fx), Math.floor(img.height * fy), 1, 1).data].slice(0, 3);
    let blue = 0, white = 0; for (let y = 0; y < img.height; y++) { const p = g.getImageData(Math.floor(img.width * 0.05), y, 1, 1).data; if (p[2] > 200 && p[0] < 90) blue++; else if (p[0] > 245 && p[1] > 245 && p[2] > 245) white++; }
    return { top: at(0.5, 0.2), strip: at(0.05, 0.5), bottom: at(0.5, 0.9), blueFrac: blue / img.height, whiteFrac: white / img.height };
  }, data);
  const isW = p => p.every(v => v > 245), isB = p => p[2] > 200 && p[0] < 90;
  ok(isW(px.top) && isB(px.strip) && isW(px.bottom) && px.blueFrac > 0.15 && px.blueFrac < 0.45 && px.whiteFrac > 0.5, '7. the cover is white with a blue strip across the middle, not blue all over: ' + JSON.stringify(px));
  fs.copyFileSync(path.join(tmp, png), out + '/seemore-cover.png');

  /* ---- 8. the Presentation: white, the logo, the same pages left out ---- */
  await pg.evaluate(() => { OV.app.setState(OV.store.blank()); const st = OV.app.state; st.header.fname = 'Lean'; st.header.sname = 'Client'; OV.app.setState(st); });
  await pg.click('#btnPresent'); await pg.waitForTimeout(500);
  const pr = await pg.evaluate(() => {
    const root = document.querySelector('#pres'), cs = getComputedStyle(root), logo = root.querySelector('img.plogo'), tabs = [...root.querySelectorAll('#pTabs .ptab')], cards = [...root.querySelectorAll('.pcard')];
    return { bg: cs.backgroundColor, logo: !!logo && logo.complete && logo.naturalWidth > 0 && logo.getBoundingClientRect().width > 20, tabs: tabs.map(t => t.textContent).join(), off: root.querySelectorAll('.ptab.off, .ptab:disabled, .pcard.off, .pcard:disabled').length, cards: cards.length };
  });
  ok(pr.bg === 'rgb(255, 255, 255)', '8. the Presentation has a white background: ' + pr.bg);
  ok(pr.logo, '8. the Wealth Revolution logo is in the bar');
  const frontTxt = await pg.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(pr.tabs === 'Front page' && pr.off === 0 && pr.cards === 0 && /Nothing was quoted in this review\./.test(frontTxt) && !/R\d/.test(frontTxt), '8. Studio 3.9.2: with nothing in the overview the Presentation shows only the Front page (empty sections are left off, no greyed tab, no "No ... recorded" card, no figures) and one small line saying nothing was quoted: ' + JSON.stringify(pr));
  await pg.screenshot({ path: out + '/seemore-present-map.png' });
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => OV.present.ps.tab === 'map'), '8. next stays on the Front page: there is no page with something to show (Studio 3.9.2: empty pages are left off the Presentation, the PDF keeps them)');
  await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => OV.present.ps.tab === 'map' && document.querySelectorAll('.pcard').length === 0 && /Nothing was quoted in this review\./.test(document.querySelector('#pSlide').innerText)), '8. back returns to the Front page: no card for a quote, one small line says nothing was quoted (Studio 3.0)');
  await pg.keyboard.press('Escape');
  await pg.evaluate(ff => { const S = OV.store, D = OV.docs, st = S.blank(); S.fillFromFactFind(st, JSON.stringify(ff), 'ff.json');
    D.applyQuote(st, 'fna', { insurer: 'BrightRock', number: '100000001', aci: 7.5, aciText: '7.5% + age rater', premium: 2900, lines: [{ type: 'household', life: { lump: 800000, monthly: 5000 }, abi: 5 }, { type: 'child', name: 'Amy', sname: 'See', life: { lump: 500000, monthly: 5000 }, abi: 5 }] }, 'fna.pdf'); OV.app.setState(st); }, FFJ);
  await pg.click('#btnPresent'); await pg.waitForTimeout(400);
  await pg.evaluate(() => OV.present.go('fna')); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => /7\.5% \+ age rater/.test(document.querySelector('#pSlide').textContent) && /R800,000/.test(document.querySelector('#pSlide').textContent)), '8. the Presentation shows the full quote with the ACI in the quote\'s words');
  await pg.screenshot({ path: out + '/seemore-present-quote.png' });
  await pg.keyboard.press('Escape');
  ok(errs.length === 0, '9. no script error on the page' + (errs.length ? ': ' + errs.join(' | ') : ''));
  fs.rmSync(tmp, { recursive: true, force: true });
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
