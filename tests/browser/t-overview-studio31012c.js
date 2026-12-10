/* Client Overview Studio 3.10.12: the golden-proposal audit of WR Skills Fixes 2 (on 07085a4), on the real page. Invented client "Tess Tablet"
   (tests/fixtures/tess-tablet.js, the fixture of docs/golden-proposal-3.10.12/render.js): no real client data. Fails on 07085a4.
   (A) the FNA of the proposal balances: no "Does not balance" warning (the fixture itself is proved in tests/overview-studio31012.test.js);
   (B) on a quote's table the child's name and surname sit on ONE line, as in the Presentation and the PDF;
   (C) on a quote's table the income protector figure has the size of the other figures, in its line and in the totals rows;
   (D) the Shortfall table prints N/A, never "-", in an empty Group risk / Investments / Retirement cell: Studio, Presentation and PDF. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const FX = require('../fixtures/tess-tablet.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };

srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  await require('./answer-type.js')(ctx);
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(FX.build, FX.args()); await pg.waitForTimeout(300);
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(250); };
  for (const [id, nm] of [['fna', 'FNA'], ['svShortfall', 'servicing quote'], ['shortfallQuote', 'new quote']]) {
    await go(id); await pg.evaluate(() => OV.app.openAll()); await pg.waitForTimeout(300);
    const R = await pg.evaluate(() => {
      const t = document.querySelector('#main article.qcard table.lines.qlines'); if (!t) return null;
      const fs = e => e ? parseFloat(getComputedStyle(e).fontSize) : 0;
      const rows = [...t.querySelectorAll('tr.ln')], hh = rows[0], ch = rows.filter(r => /Child care/.test(r.children[0].innerText))[0];
      const sp = ch ? [...ch.children[0].querySelectorAll('.two span')] : [];
      const gap = sp.length === 2 ? Math.round(sp[1].getBoundingClientRect().left - sp[0].getBoundingClientRect().right) : -1;
      const tots = [...t.querySelectorAll('tr.tot')].map(tr => [...tr.querySelectorAll('td.c .a')].map(fs)).filter(a => a.length > 1);
      return { unbal: /Does not balance/.test(document.querySelector('#main article.qcard').innerText),
        child: ch ? ch.children[0].innerText.split('\n').map(x => x.trim()).filter(Boolean) : [], tops: sp.map(s => Math.round(s.getBoundingClientRect().top)), gap, words: sp.map(s => s.innerText.trim()),
        life: fs(hh.children[2].querySelector('.a')), ip: fs(hh.children[5].querySelector('.a')), tots };
    });
    if (!R) { ok(false, nm + ': quote table not found'); continue; }
    if (id === 'fna') ok(!R.unbal, 'A. the FNA balances: no "Does not balance" warning');
    ok(R.tops.length === 2 && R.tops[0] === R.tops[1] && R.gap >= 2 && R.words.join(' ') === 'Anna Tablet', 'B. ' + nm + ': the child "Anna Tablet" on one line, a space between: ' + JSON.stringify(R.words) + ' tops ' + JSON.stringify(R.tops) + ' gap ' + R.gap);
    ok(R.ip > 0 && R.ip === R.life, 'C. ' + nm + ': the income protector figure has the size of the life cover figure: ip ' + R.ip + 'px, life ' + R.life + 'px');
    ok(R.tots.length >= 1 && R.tots.every(a => a.every(x => x === a[0])), 'C. ' + nm + ': every figure of a totals row has one size: ' + JSON.stringify(R.tots));
  }
  /* D. the Shortfall table: Studio */
  await go('fna');
  const S = await pg.evaluate(() => { const t = document.querySelector('#main table.ovt.sf'); return t ? [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].slice(2, 5).map(td => td.innerText.trim())) : null; });
  ok(S && S.length === 4 && S.every(r => r.every(x => x === 'N/A')), 'D. Studio Shortfall table: the empty Group risk / Investments / Retirement cells print N/A: ' + JSON.stringify(S));
  /* the Presentation */
  await pg.click('#btnPresent'); await pg.waitForTimeout(400);
  await pg.evaluate(() => OV.present.go('shortfall')); await pg.waitForTimeout(400);
  await pg.evaluate(() => { const x = document.querySelector('#pSlide [data-act=nsub][data-s=sf], [data-act=nsub][data-s=sf]'); if (x) x.click(); }); await pg.waitForTimeout(400);
  const P = await pg.evaluate(() => [...document.querySelectorAll('#pSlide tr[data-pil]')].map(tr => [...tr.children].slice(2, 5).map(td => td.innerText.trim())));
  ok(P.length === 4 && P.every(r => r.every(x => x === 'N/A')), 'D. Presentation Shortfall table: N/A in the empty cells: ' + JSON.stringify(P));
  await pg.evaluate(() => OV.present.close());
  /* the PDF: the four pillar rows of the Shortfall table */
  const txt = await pg.evaluate(() => { const d = OV.app.makePdf(); const out = []; const pages = d.internal.pages; for (let i = 1; i < pages.length; i++) out.push((pages[i] || []).join('\n')); return out.join('\n'); });
  const s0 = txt.indexOf('(Shortfall)'), names = ['Life cover', 'Severe illness', 'Lump sum disability', 'Income protector \\(R p.m.\\)'];
  const at = names.map(n => txt.indexOf('(' + n + ')', s0)), end = txt.indexOf('Shortfall quote', s0);
  const rows = at.slice(0, 3).map((i, k) => i < 0 ? '' : txt.slice(i, at[k + 1] > i ? at[k + 1] : i + 3000));
  ok(rows.every(r => r && (r.match(/\(N\/A\)/g) || []).length >= 3 && !/\(-\)/.test(r)), 'D. PDF Shortfall table: N/A, never "-", in the empty cells: ' + JSON.stringify(rows.map(r => (r.match(/\((N\/A|-)\)/g) || []).join(' '))));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
