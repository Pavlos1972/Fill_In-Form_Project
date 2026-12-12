/* Client Overview Studio 3.10.27 (WR Skills Fixes 1's post-install audit of 3.10.26; a freeze fix, rule 38): the Capital Legacy Welcome Letter on the REAL Load path (OV.app.ingest, the 'other' block intake), not the reader
   alone. The letter's text is in the private font code and its table has two rows ("Legacy Services | n/a | 3x Available", then "Gold | R 123.45 | R1 234 567.89"); pdf.js gives it flat through pdfText and in cells
   through pdfLines. 3.10.26 read it with pdfText: product "Legacy Protection Plan", no plan value, no start date, and a benefit taken from a running sentence. Invented client and figures. Fails on 3.10.26. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const ROWS = [['Capital Legacy'], ['Legacy Protection Plan'], ['Welcome Letter'], ['Dear Ms L Voss'], ['Plan number: PN5512345'],
  ['We accept your Application with restriction on the following Benefits: Immediate Liquidity of R16 302.00 is not available in the first year.'],
  ['Product Name', 'Monthly Premium', 'Plan Value'], ['Legacy Services', 'n/a', '3x Available'], ['Gold', 'R 123.45', 'R1 234 567.89'],
  ['Commencement Date', '2019-03-01'], ['Your total premium of R 123.45 will be debited on the first of each month.'], ['Benefits'],
  ['Executor Fee Cover', 'R150 000.00'], ['Estate Costs Cover', 'R100 000.00'], ['Immediate Liquidity', 'R16 302.00'], ['Funeral Cover', 'R20 000.00'], ['Kind regards']];
const pua = t => t.replace(/[\x20-\x7e]/g, c => String.fromCharCode(0xF000 + c.charCodeAt(0)));
const LINES = ROWS.map(r => r.map(pua).join(' | ')).join('\n'), FLAT = ROWS.map(r => r.map(pua).join(pua(' '))).join(pua(' '));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(([lines, flat]) => {
      const s = OV.store.blank(); OV.app.setState(s);
      OV.view.pdfText = () => Promise.resolve(flat); OV.view.pdfLines = () => Promise.resolve(lines);          // what pdf.js gives for the real letter: flat, or in cells
      const f = new File(['%PDF-1.4 invented'], 'Capital Legacy Welcome Letter.pdf', { type: 'application/pdf' }); f.wrDir = 'Voss, Lena \\ CL Will - PN5512345'; f.wrTarget = s.blocks.other.items.filter(i => i.key === 'legacy')[0];          // as the Load does for a file in the legacy plan's own folder
      window.__done = false; Promise.resolve(OV.app.ingest([f], {})).then(() => { window.__done = true; }, e => { window.__err = String(e); window.__done = true; });
    }, [LINES, FLAT]);
    await p.waitForFunction(() => window.__done, null, { timeout: 20000 }); await p.waitForTimeout(300);
    const L = await p.evaluate(() => { const it = OV.app.state.blocks.other.items.filter(i => !i.removed && i.key === 'legacy'); const x = it[0] || {}; return { n: it.length, company: x.company, product: x.product, policyNo: x.policyNo, premium: x.premium, start: x.startDate, value: x.plan && x.plan.planValue, ben: ((x.plan && x.plan.benefits) || (Array.isArray(x.plan) ? x.plan : []) || []).map(b => b.name), raw: JSON.stringify(x).slice(0, 600) }; });
    ok(L.n === 1 && /capital legacy/i.test(L.company || '') && L.policyNo === 'PN5512345', 'one Will & legacy row, Capital Legacy, PN5512345: ' + [L.n, L.company, L.policyNo].join(' / '));
    ok(L.product === 'Gold', 'the product from the table row with a rand premium: ' + L.product);
    ok(L.premium === 123.45, 'the monthly premium: ' + L.premium);
    ok(L.value === 1234567.89, 'the plan value: ' + L.value);
    ok(L.start === '01/03/2019', 'the commencement date as dd/mm/yyyy: ' + L.start);
    ok(!L.ben.some(n => /accept|application|restriction|following/i.test(n)), 'no benefit from a running sentence: ' + L.ben.join(' | '));
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
    if (bad) console.log('ITEM ' + L.raw);
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
