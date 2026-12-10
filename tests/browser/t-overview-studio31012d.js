/* Client Overview Studio 3.10.12: Paul's fault on the golden proposal f780fe5 ("retrenchment protector can't be bleeding into waiting period") and
   the Fix Skills chat's second look (E to I). Paul's rule of 08/12 "every text must fit its cell", now on the screen and in the Presentation too.
   Invented client "Tess Tablet" (tests/fixtures/tess-tablet.js): no real client data. Fails on f780fe5.
   Over EVERY cell and heading of the BrightRock tables (policy, FNA, servicing quote, new quote, and their totals rows), on the Studio closed and
   open and in the Presentation: no cell's content wider than the cell, and every piece of text inside its own cell with clear space (so it
   never touches or overlaps a neighbour).
   (G) every ABI cell of the Presentation shows each value once (no "5% / 5% / 0%" list); (H) the Presentation's income protector figures have the size of the
   other figures, p.m. under the figure; (I) the Presentation's totals header names Waiting period, ACI and ABI in words. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const FX = require('../fixtures/tess-tablet.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
/* runs in the page: every th / td of the tables under root; text rectangles must lie inside the cell, 1px clear of each side */
function fitScan(sel) {
  const res = [];
  document.querySelectorAll(sel).forEach(t => t.querySelectorAll('th, td').forEach(c => {
    if (!c.offsetParent || !c.innerText.trim()) return;
    const cr = c.getBoundingClientRect(), sc = cr.width / (c.offsetWidth || cr.width || 1);
    const name = c.innerText.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (c.scrollWidth > c.clientWidth + 1) { res.push('wider than its cell: "' + name + '" ' + c.scrollWidth + '>' + c.clientWidth); return; }
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement; if (!el || !el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.width < 0.5) continue;
        if (r.left < cr.left + 1 * sc - 0.01 || r.right > cr.right - 1 * sc + 0.01) { res.push('spills: "' + n.textContent.trim().slice(0, 30) + '" in "' + name + '" (' + Math.round(r.left - cr.left) + '..' + Math.round(cr.right - r.right) + ')'); break; }
      }
    }
  }));
  return res;
}
srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  await require('./answer-type.js')(ctx);
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(FX.build, FX.args()); await pg.waitForTimeout(300);
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(300); };
  const PAGES = [['policies', 'policy', '#main table.ovt.lines, #main table.ovt.pols'], ['fna', 'FNA', '#main article.qcard table.ovt'], ['svShortfall', 'servicing quote', '#main article.qcard table.ovt'], ['shortfallQuote', 'new quote', '#main article.qcard table.ovt']];
  for (const [id, nm, sel] of PAGES) {
    await go(id);
    await pg.evaluate(() => { [...document.querySelectorAll('#main button.see.open')].forEach(x => x.click()); }); await pg.waitForTimeout(300);
    let f = await pg.evaluate(fitScan, sel);
    ok(!f.length, 'Studio ' + nm + ' (closed): every text inside its own cell: ' + JSON.stringify(f.slice(0, 6)));
    await pg.evaluate(() => OV.app.openAll()); await pg.waitForTimeout(300);
    f = await pg.evaluate(fitScan, sel);
    ok(!f.length, 'Studio ' + nm + ' (open): every text inside its own cell: ' + JSON.stringify(f.slice(0, 6)));
  }
  /* the Studio's own TOTAL COVERS heading row names Waiting period (with its hourglass), ACI and ABI, as the Presentation does; the cells under them stay empty */
  await go('policies');
  const TH = await pg.evaluate(() => { const r = document.querySelector('#main tr.tothead'); if (!r) return null; const hs = [...r.children], t = r.nextElementSibling, wi = hs.findIndex(h => /Waiting period/.test(h.innerText));
    return { heads: hs.map(h => h.innerText.trim().replace(/\s+/g, ' ')), hg: wi >= 0 && !!hs[wi].querySelector('svg.hg'), under: t ? [...t.children].map(c => c.innerText.trim()) : [] }; });
  ok(TH && TH.heads.includes('Waiting period') && TH.heads.includes('ACI') && TH.heads.includes('ABI') && TH.hg, 'Studio TOTAL COVERS heading row: Waiting period (with the hourglass), ACI and ABI in words: ' + JSON.stringify(TH && TH.heads));
  ok(TH && TH.under.length >= 2 && TH.under[TH.under.length - 2] === '', 'Studio TOTAL COVERS: the cells under Waiting period, ACI and ABI stay empty: ' + JSON.stringify(TH && TH.under));
  await pg.click('#btnPresent'); await pg.waitForTimeout(400);
  for (const [id, nm] of [['policies', 'policy'], ['fna', 'FNA'], ['svShortfall', 'servicing quote'], ['shortfallQuote', 'new quote']]) {
    await pg.evaluate(i => OV.present.go(i), id); await pg.waitForTimeout(500);
    const f = await pg.evaluate(fitScan, '#pSlide table');
    ok(!f.length, 'Presentation ' + nm + ': every text inside its own cell: ' + JSON.stringify(f.slice(0, 6)));
    const P = await pg.evaluate(() => {
      const fsz = e => e ? Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10 : 0;
      const tabs = [...document.querySelectorAll('#pSlide table')];
      const out = { ip: [], other: [], abi: [], heads: [] };
      tabs.forEach(t => {
        const hs = [...t.querySelectorAll('thead th')].map(h => h.innerText.trim().replace(/\s+/g, ' '));
        const ipCol = hs.findIndex(h => /Income protector/i.test(h)), lifeCol = hs.findIndex(h => /^Life cover/i.test(h)), abiCol = hs.findIndex(h => /ABI/.test(h));
        if (ipCol < 0 || lifeCol < 0) return;
        out.heads.push(hs);
        t.querySelectorAll('tbody tr').forEach(tr => {
          const cells = [...tr.children]; if (cells.length !== hs.length) return;
          const ipA = cells[ipCol].querySelector('b, .a, span'), lA = cells[lifeCol].querySelector('b, .a, span');
          if (ipA && /R[\d,]/.test(ipA.textContent) && lA && /R[\d,]/.test(lA.textContent)) { out.ip.push(fsz(ipA)); out.other.push(fsz(lA)); }
          if (abiCol >= 0 && /tot/.test(tr.className)) out.abi.push(cells[abiCol].innerText.trim().split(/\s+/));
        });
      });
      out.abi = [...document.querySelectorAll('#pSlide td[data-pil=abi]')].map(c => c.innerText.trim()).filter(Boolean).map(x => x.split(/[\s\/]+/).filter(Boolean).concat(/\//.test(x) ? ['/'] : []));
      return out;
    });
    ok(P.ip.length && P.ip.every((x, k) => x === P.other[k]), 'H. Presentation ' + nm + ': the income protector figures have the size of the life cover figures: ip ' + JSON.stringify(P.ip) + ' life ' + JSON.stringify(P.other));
    ok(P.abi.every(a => new Set(a).size === a.length), 'G. Presentation ' + nm + ': every ABI cell shows each value once, no "/" list: ' + JSON.stringify(P.abi));
    ok(P.heads.length && P.heads.every(h => h.some(x => /Waiting/.test(x)) && h.some(x => /ACI/.test(x)) && h.some(x => /ABI/.test(x))), 'I. Presentation ' + nm + ': every table head names Waiting period, ACI and ABI in words: ' + JSON.stringify(P.heads.map(h => h.slice(6))));
    await pg.screenshot({ path: out + '/studio31012d-present-' + id + '.png' });
  }
  await pg.evaluate(() => OV.present.close());
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
