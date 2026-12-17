/* Client Overview Studio 3.10.58 (WR Skills Fixes 1, Paul's GO 17/12 13:53; a freeze fix): the INVENTED client Lena Voss (invented figures). Her Fact Find's home loan is 'Elmwood Home' (Absa, R900,000, R12,400 a
   month, 144 months); the first quote prints it in those words; the two later quotes print 'Bond' over 'Maximum term (to age 70)' at the same instalment, and were saved with no bank; every quote covers R1,500,000, MORE than the Fact Find's balance (the real-file shape of
   WR Skills Fixes 1's retest of 49edc7f, 17/12 14:23).
   Opened on 3.10.58: the Studio's debt boxes, the PDF and every Presentation quote slide show 'Elmwood Home' (Absa) for all three quotes, never 'Bond' and never 'Bank not known'. Fails on 3.10.57 and on 49edc7f. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store } = OVn;
const LV = require('../fixtures/lena-voss.js');
const ff = JSON.parse(JSON.stringify(LV.FF));
ff.l.debts = [{ d: { type: 'Home loan', prov: 'Absa', desc: 'Elmwood Home', bal: 'R 900 000.00', inst: 'R 12 400.00', term: '144 months', payer: 'Client' } }];
const s0 = LV.build(OVn, ff);
const debtOf = q => calc.activeLines(q).filter(l => l.type === 'debt')[0];
const QS = calc.allQuotes(s0).filter(q => debtOf(q));
QS.forEach((q, i) => { const l = debtOf(q); delete l.docDebt; delete l.via; delete l.oldsrc; l.bank = ''; l.life.lump = 1500000; l.lsd.lump = 1500000; l.life.monthly = 12400; l.lsd.monthly = 12400;
  if (i === 0) { l.debt = 'Elmwood Home'; l.term = '144 months'; } else { l.debt = 'Bond'; l.term = 'Maximum term (to age 70)'; } });
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    ok(QS.length === 3, 'the invented client has three quotes with a debt line: ' + QS.length);
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 17.12.26.json'), STATE); await p.waitForTimeout(500);
    const S = await p.evaluate(async () => {
      const w = ms => new Promise(z => setTimeout(z, ms)), st = OV.app.state, out = { quotes: [], boxes: [], banknk: 0 };
      OV.calc.allQuotes(st).forEach(q => { const l = OV.calc.activeLines(q).filter(x => x.type === 'debt')[0]; if (l) out.quotes.push([q.number, l.debt, l.bank, l.term]); });
      const blocks = [...new Set(OV.calc.allQuotes(st).map(q => OV.schema.blockOfQuote[q.kind]))];
      for (const bk of blocks) { OV.app.go(bk); OV.app.openAll && OV.app.openAll(); await w(400);
        [...document.querySelectorAll('#main .two')].forEach(x => { const f = x.firstElementChild; if (!f) return; const v = f.tagName === 'INPUT' ? (/\.debt$/.test(f.getAttribute('data-p') || '') ? f.value : null) : null; const t = v != null ? v : (x.innerText || '').split('\n')[0].trim(); if (v != null || /Elmwood|Bond/.test(t)) out.boxes.push(t); });
        out.banknk += document.querySelectorAll('#main .banknk').length; }
      return out; });
    ok(S.quotes.length === 3 && S.quotes.every(x => x[1] === 'Elmwood Home' && x[2] === 'Absa'), 'the Studio: every quote\u2019s debt is the Fact Find\u2019s Elmwood Home (Absa): ' + JSON.stringify(S.quotes));
    ok(S.quotes.filter(x => x[3] === 'Maximum term (to age 70)').length === 2, 'the term stays as the later quotes print it');
    ok(S.boxes.filter(v => v === 'Elmwood Home').length >= 3 && !S.boxes.includes('Bond'), 'the Studio\u2019s debt boxes on the quote pages: ' + JSON.stringify(S.boxes));
    ok(S.banknk === 0, 'the Studio\u2019s quote pages: no "Bank not known": ' + S.banknk);
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    const pc = (PDF.match(/Elmwood Home/g) || []).length;
    ok(pc >= 3 && !/\bBond\b/.test(PDF), 'the PDF prints Elmwood Home for every quote (' + pc + '), never "Bond"');
    const P = await p.evaluate(async () => {
      const w = ms => new Promise(z => setTimeout(z, ms)), st = OV.app.state, out = [];
      const blocks = [...new Set(OV.calc.allQuotes(st).map(q => OV.schema.blockOfQuote[q.kind]))];
      OV.present.open(); await w(400);
      for (const bk of blocks) { const n = OV.calc.quotes(st, bk).length;
        for (let i = 0; i < n; i++) { OV.present.go(bk, i); await w(350);
          const rows = [...document.querySelectorAll('#pSlide table.std tbody tr')].filter(r => /^Debt/.test(((r.cells[0] || {}).innerText || '').trim()));
          rows.forEach(r => out.push(r.innerText.replace(/\s+/g, ' '))); } }
      OV.present.close(); return out; });
    ok(P.length >= 3 && P.every(t => /Elmwood Home/.test(t) && !/\bBond\b/.test(t) && !/Bank not known/.test(t)), 'the Presentation: every quote slide\u2019s debt row shows Elmwood Home: ' + JSON.stringify(P));
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
