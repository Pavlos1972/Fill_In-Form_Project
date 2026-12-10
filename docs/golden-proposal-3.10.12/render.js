/* Studio 3.10.12 item 6: renders the PROPOSED golden pictures of the BrightRock standard table (invented client "Tess Tablet", tests/fixtures/tess-tablet.js). NOT a lock.
   node docs/golden-proposal-3.10.12/render.js <playwright dir> app <out dir> tests/browser */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const FX = require(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'tess-tablet.js'));
srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const pg = await ctx.newPage();
  await require(path.resolve(process.argv[5] || path.join(__dirname, '..', '..', 'tests', 'browser'), 'answer-type.js'))(ctx);
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(FX.build, FX.args());
  await pg.waitForTimeout(300);
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(300); };
  const shots = [];
  for (const [id, nm, sel] of [['policies', 'policy', '#main table.pols'], ['fna', 'fna', '#main article.qcard'], ['svShortfall', 'servicing', '#main article.qcard'], ['shortfallQuote', 'newquote', '#main article.qcard']]) {
    await go(id);
    await pg.evaluate(() => { [...document.querySelectorAll('#main button.see.open')].forEach(x => x.click()); }); await pg.waitForTimeout(250);
    let el = await pg.$(sel); if (el) { await el.screenshot({ path: out + '/studio-' + nm + '-closed.png' }); shots.push('studio-' + nm + '-closed'); } else console.log('missing ' + id + ' closed');
    await pg.evaluate(() => OV.app.openAll()); await pg.waitForTimeout(300);
    el = await pg.$(sel); if (el) { await el.screenshot({ path: out + '/studio-' + nm + '-open.png' }); shots.push('studio-' + nm + '-open'); }
  }
  await go('fna'); { const el = await pg.$('#main table.ovt.sf'); if (el) { await el.screenshot({ path: out + '/studio-shortfall.png' }); shots.push('studio-shortfall'); } }
  /* the Presentation */
  await pg.click('#btnPresent'); await pg.waitForTimeout(400);
  const pids = await pg.evaluate(() => (OV.present.pages ? OV.present.pages() : []).map(x => x.id || x));
  console.log('present pages: ' + JSON.stringify(pids));
  for (const [id, nm] of [['policies', 'policy'], ['fna', 'fna'], ['svShortfall', 'servicing'], ['shortfallQuote', 'newquote']]) {
    try { await pg.evaluate(i => OV.present.go(i), id); await pg.waitForTimeout(400); } catch (e) { console.log('present go ' + id + ': ' + e.message); continue; }
    const n = await pg.evaluate(() => [...document.querySelectorAll('#pSlide .ptbl')].filter(t => /Total covers|Policy total|TOTAL/i.test(t.textContent)).length);
    const el = await pg.$('#pSlide'); if (el) { await el.screenshot({ path: out + '/present-' + nm + '.png' }); shots.push('present-' + nm + ' (' + n + ' tables)'); }
  }
  await pg.evaluate(() => OV.present.go('shortfall')); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const x = document.querySelector('[data-act=nsub][data-s=sf]'); if (x) x.click(); }); await pg.waitForTimeout(400);
  { const el = await pg.$('#pSlide'); if (el) { await el.screenshot({ path: out + '/present-shortfall.png' }); shots.push('present-shortfall'); } }
  await pg.evaluate(() => OV.present.close());
  /* the PDF */
  const bytes = await pg.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/proposal.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await pg.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids); console.log('pdf pages: ' + JSON.stringify(ids));
  cp.execFileSync('pdftoppm', ['-png', '-r', '110', file, out + '/pdf-page']);
  console.log(shots.join('\n')); console.log('errors: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(0);
});
