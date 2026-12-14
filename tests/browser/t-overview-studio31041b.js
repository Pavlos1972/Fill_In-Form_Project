/* Client Overview Studio 3.10.41, ADDED (the Fix Skills chat, Paul's GO 14/12 15:38, a HARD rule; a real client's fault, shape only): servicing and new-policy quotes show ONLY this review's. The INVENTED client Lena Voss: her policy with
   LAST year's accepted servicing reduced quote and last year's not-accepted one, THIS year's servicing change, and last year's servicing FNA as her latest FNA. Only the servicing change shows under Servicing quotes; the FNA stays
   (Needs & shortfall, 'No 2026 FNA on file'); Studio, PDF and Presentation. Fails on 3.10.40. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const addQ = (s, kind, num, date, extra) => { const q = store.addQuote(s, kind); q.number = num; q.date = date; q.premium = 1000; q.insurer = 'BrightRock'; q.lines = LV.quoteLines(); Object.assign(q, extra || {}); return q; };
const s0 = LV.build(OVn), pol = s0.blocks.policies.items[0], on = { id: pol.id, insurer: 'BrightRock', number: pol.policyNo };
OVn.schema.QUOTE_KINDS.forEach(k => { const b = OVn.schema.blockOfQuote[k]; if (s0.blocks[b] && s0.blocks[b].quotes) s0.blocks[b].quotes = []; });
s0.header.meetingDate = '01/12/2026'; s0.header.overviewDate = '04/12/2026';
addQ(s0, 'svreduced', '125000001', '20/11/2025', { status: 'accepted', onPolicy: on, startDate: '01/01/2026' });
addQ(s0, 'svreduced', '125000002', '20/11/2025', { status: 'notaccepted', onPolicy: on });
addQ(s0, 'svchange', '130000050', '25/11/2026', { onPolicy: on });
addQ(s0, 'svfna', '125000009', '20/11/2025', { onPolicy: on });
check.settleAll(s0);
const OLD = ['125000001', '125000002'];
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(s0)); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(400);
    /* the Studio */
    const studio = await p.evaluate(() => { OV.app.go('svReduced'); return document.querySelector('#main') ? document.querySelector('#main').innerText : document.body.innerText; });
    const all = await p.evaluate(() => document.body.innerText);
    ok(OLD.every(n => all.indexOf(n) < 0), 'Studio: last year\'s accepted and not-accepted servicing reduced quotes are not shown anywhere on the page');
    const sv = await p.evaluate(() => { const r = []; ['svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'].forEach(b => OV.calc.clientQuotes(OV.app.state, b).forEach(q => r.push(b + ':' + q.number))); return r; });
    ok(sv.join() === 'svFna:125000009,svChange:130000050', 'Studio: under Servicing quotes only this year\'s servicing change (and the latest FNA, used for Needs & shortfall): ' + sv.join());
    /* the PDF */
    const pdf = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(OLD.every(n => pdf.indexOf(n) < 0), 'PDF: neither of last year\'s reduced quotes is printed');
    ok(pdf.indexOf('130000050') >= 0, 'PDF: this year\'s servicing change is printed');
    ok(/no 2026 FNA on file, the latest FNA is from 2025/i.test(pdf) && pdf.indexOf('125000009') >= 0, 'PDF: the latest FNA (2025) is still printed and says so');
    /* the Presentation */
    const pres = await p.evaluate(async () => { OV.present.open(); const out = {}; for (const t of ['svReduced', 'svChange', 'needs']) { OV.present.go(t); await new Promise(z => setTimeout(z, 400)); out[t] = { tab: OV.present.ps.tab, text: (document.querySelector('#pSlide') || {}).innerText || '' }; } const tabs = [...document.querySelectorAll('#pres [data-tab], #pres .ptab')].map(x => x.textContent.trim()).join('|'); OV.present.close(); out.tabs = tabs; return out; });
    ok(pres.svReduced.tab !== 'svReduced' || OLD.every(n => pres.svReduced.text.indexOf(n) < 0), 'Presentation: no screen shows last year\'s reduced quotes (' + pres.svReduced.tab + ')');
    ok(pres.svChange.tab === 'svChange' && pres.svChange.text.indexOf('130000050') >= 0, 'Presentation: this year\'s servicing change is shown');
    ok(OLD.every(n => pres.svChange.text.indexOf(n) < 0 && pres.needs.text.indexOf(n) < 0), 'Presentation: nor on the servicing change or Needs & shortfall screens');
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
