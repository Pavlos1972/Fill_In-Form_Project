/* Client Overview Studio 3.10.12 item 6: the LOCKED GOLDEN of the BrightRock standard table (policy schedule, FNA, servicing quote, new quote),
   locked on Paul's own word of 10 December: "Yes to the golden pictures, lock them" (the pictures: docs/golden-proposal-3.10.12/, commit 4719d96).
   Invented client "Tess Tablet" (tests/fixtures/tess-tablet.js, the fixture the pictures were drawn from): no real client data.
   Kept as a GOLDEN, compared byte for byte (ids normalised): the Studio's tables closed and open (their markup, inline sizes included, and where
   each column starts as a share of the table: the look, not only the figures, CLAUDE.md rule 34), the Presentation's tables and the PDF's text of
   each table. Any change to that table fails here unless Paul approves it. To write a new golden (only on Paul's own word):
   GOLDEN=write node tests/browser/t-overview-golden-std.js <playwright dir> <app dir> <out dir>.
   Studio 3.10.13 (Paul's own words 10/12: "yes, rewrite the BrightRock golden for item 2"): the policy-schedule part rewritten (BrightRock has no Retrenchment protector column; pictures docs/golden-3.10.13/); FNA, servicing and new quote parts unchanged. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const FX = require('../fixtures/tess-tablet.js');
const GOLD = path.join(__dirname, '..', 'golden', 'overview-brightrock-standard.json');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const norm = s => String(s).replace(/\b[a-z]{1,2}-[a-z0-9]{6,}\b/g, 'ID').replace(/\s+/g, ' ').trim();
/* runs in the page: each table's markup and where each heading cell starts, as a share of the table's width */
function grab(sel) {
  return [...document.querySelectorAll(sel)].filter(t => t.offsetParent).map(t => {
    const tr = t.getBoundingClientRect(), heads = [...t.querySelectorAll('thead tr:last-child th, tr.phd th, tr.tothead th')];
    return { html: t.outerHTML, cols: heads.map(h => ((h.getBoundingClientRect().left - tr.left) / tr.width).toFixed(3)).join(' ') };
  });
}
srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  await require('./answer-type.js')(ctx);
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(FX.build, FX.args()); await pg.waitForTimeout(300);
  const G = { screen: {}, layout: {}, present: {}, pdf: {} };
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(300); };
  for (const [id, key, sel] of [['policies', 'policy', '#main table.ovt.pols.pcards'], ['fna', 'fna', '#main article.qcard table.ovt.lines'], ['svShortfall', 'servicing', '#main article.qcard table.ovt.lines'], ['shortfallQuote', 'newquote', '#main article.qcard table.ovt.lines']]) {
    await go(id);
    for (const st of ['closed', 'open']) {
      if (st === 'closed') await pg.evaluate(() => { [...document.querySelectorAll('#main button.see.open')].forEach(x => x.click()); });
      else await pg.evaluate(() => OV.app.openAll());
      await pg.waitForTimeout(300);
      const T = await pg.evaluate(grab, sel);
      G.screen[key + '-' + st] = norm(T.map(t => t.html).join(''));
      G.layout[key + '-' + st] = T.map(t => t.cols).join(' | ');
      ok(T.length >= 1 && /Total covers|Policy total/.test(G.screen[key + '-' + st]), '1. Studio ' + key + ' (' + st + '): the table is found (' + T.length + ' table(s), ' + G.screen[key + '-' + st].length + ' characters)');
    }
  }
  await pg.click('#btnPresent'); await pg.waitForTimeout(400);
  for (const [id, key] of [['policies', 'policy'], ['fna', 'fna'], ['svShortfall', 'servicing'], ['shortfallQuote', 'newquote']]) {
    await pg.evaluate(i => OV.present.go(i), id); await pg.waitForTimeout(500);
    G.present[key] = norm(await pg.evaluate(() => [...document.querySelectorAll('#pSlide .ptbl')].filter(t => /Total covers|Policy total/.test(t.textContent)).map(t => t.outerHTML).join('')));
    ok(G.present[key].length > 500, '2. Presentation ' + key + ': the tables are found (' + G.present[key].length + ' characters)');
  }
  await pg.evaluate(() => OV.present.close());
  const bytes = await pg.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/overview-golden-std.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await pg.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids);
  const text = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  for (const [key, page, start, end] of [['policy', 'policies', /Need\s+Term/, /Loadings|Value of your change moment|Instalment Protector:|TOTAL COVERS/], ['fna', 'needs', /Need\s+Term/, /(?:Value of y|Y)our change moment pay-out|Compared with what you have now|Shortfall\s*\n/], ['servicing', 'servicing', /Need\s+Term/, /(?:Value of y|Y)our change moment pay-out|Compared with what you have now|What changes|Loadings/], ['newquote', 'newq', /Need\s+Term/, /(?:Value of y|Y)our change moment pay-out|Compared with what you have now|What changes|Loadings/]]) {
    const t = ids.indexOf(page) >= 0 ? text(ids.indexOf(page) + 1) : '', a = t.search(start), rest = a >= 0 ? t.slice(a) : '', z = rest.search(end);
    G.pdf[key] = a >= 0 && z > 0 ? rest.slice(0, z).split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n') : '';
    ok(G.pdf[key].length > 200 && /Total covers|Policy total/.test(G.pdf[key]), '3. PDF ' + key + ': the table is found (' + G.pdf[key].length + ' characters)');
  }
  if (process.env.GOLDEN === 'write') { fs.mkdirSync(path.dirname(GOLD), { recursive: true }); fs.writeFileSync(GOLD, JSON.stringify(G, null, 1) + '\n'); console.log('golden written: ' + GOLD); }
  else {
    const W = fs.existsSync(GOLD) ? JSON.parse(fs.readFileSync(GOLD, 'utf8')) : {};
    for (const r of ['screen', 'layout', 'present', 'pdf']) for (const k of Object.keys(G[r])) {
      const w = (W[r] || {})[k], same = w === G[r][k];
      ok(same, '4. the ' + r + ' of the BrightRock standard table, ' + k + ', is exactly the golden (locked on Paul\'s word of 10/12, "Yes to the golden pictures, lock them")' + (same ? '' : ' (differs at character ' + [...String(w || '')].findIndex((c, i) => c !== G[r][k][i]) + ')'));
      if (!same) { fs.writeFileSync(out + '/golden-std-' + r + '-' + k + '.expected.txt', String(w || '')); fs.writeFileSync(out + '/golden-std-' + r + '-' + k + '.actual.txt', G[r][k]); }
    }
  }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
