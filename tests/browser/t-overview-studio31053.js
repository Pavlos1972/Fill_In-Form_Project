/* Client Overview Studio 3.10.53, item 3 on the page (invented client Lena Voss, every name and figure invented):
   (a) a typed 'Why this quote' box on every quote card of the Studio; the note printed under the quote in the PDF and shown on the quote's heading card in the Presentation;
   (b) the quote's effective date 'Starts dd/mm/yyyy' beside its premium on the Studio heading, the PDF and the Presentation's heading card, inside the card.
   Every check fails on 3.10.52. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { store, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const WHY = 'Asked for after a change of job';
let KEY = '';
function build() {
  const s = LV.build(OVn);
  Object.keys(s.blocks).some(k => { const bl = s.blocks[k]; const q = bl && Array.isArray(bl.quotes) && bl.quotes.filter(x => !x.removed)[0]; if (!q) return false; q.why = WHY; q.startDate = '01/02/2027'; KEY = k; return true; });
  check.settleAll(s);
  return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const errs = [];
  try {
    const st = build(); ok(!!KEY, 'the invented client has a quote to test on: ' + KEY);
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 16.12.26.json'), json(st)); await p.waitForTimeout(400);
    await p.evaluate(k => { OV.app.go(k); OV.app.openAll && OV.app.openAll(); }, KEY); await p.waitForTimeout(400);
    const sd = await p.evaluate(() => { const t = document.querySelector('#main textarea[data-p$=".why"]'), w = document.querySelector('#main [data-whybox] .whytext');          /* 3.10.59: the reason is shown with Edit and Clear; the box opens on Edit */
      return { box: !!(t || w), val: t ? t.value : w ? w.textContent : '', lab: t ? (t.closest('label') || t.parentNode).textContent : w ? w.closest('[data-whybox]').textContent : '', head: document.querySelector('#main').innerText.replace(/\s+/g, ' ') }; });
    ok(sd.box && sd.val === WHY && /Why this quote/.test(sd.lab), 'Studio (a): the Why this quote box on the quote card holds the typed note: ' + JSON.stringify([sd.box, sd.val]));
    ok(/Starts 01\/02\/2027/.test(sd.head), 'Studio (b): Starts 01/02/2027 beside the premium on the quote heading');
    const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    ok(/Why this quote: Asked for after a change of job/.test(pdf), 'PDF (a): the note printed under the quote');
    ok(/Starts 01\/02\/2027/.test(pdf), 'PDF (b): Starts 01/02/2027 beside the premium');
    await p.evaluate(async k => { OV.present.open(); OV.present.go(k); await new Promise(z => setTimeout(z, 600)); }, KEY);
    const pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide'), hc = sl && sl.querySelector('.hcard'), w = sl && sl.querySelector('.qwhy'), s = sl && sl.querySelector('.hprem .qstarts');
      const inside = (e) => { if (!e || !hc) return false; const r = e.getBoundingClientRect(), c = hc.getBoundingClientRect(); return r.width > 0 && r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1; };
      return { why: w ? w.textContent : '', starts: s ? s.textContent : '', whyIn: inside(w), startsIn: inside(s) }; });
    ok(/Why this quote:\s*Asked for after a change of job/.test(pr.why) && pr.whyIn, 'Presentation (a): the note on the heading card, inside it: ' + JSON.stringify([pr.why, pr.whyIn]));
    ok(/Starts 01\/02\/2027/.test(pr.starts) && pr.startsIn, 'Presentation (b): Starts beside the premium, inside the heading card: ' + JSON.stringify([pr.starts, pr.startsIn]));
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
