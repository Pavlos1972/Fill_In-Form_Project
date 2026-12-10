/* Client Overview Studio 3.10.14 (Paul's rule 10/12 17:12, his GO) on the real page. INVENTED only: the fixture client Lena Voss, invented CP numbers 9000000xx, invented file names and figures.
   A BrightRock servicing FNA printing "Total premium (including the policy fee): R2,345.60" and "Total premium (excluding policy fee of R20.00) R2,325.60", file name premium R2345.59:
   the Studio, the PDF and the Presentation show R2,345.60 (never R2,365.60) and never "R20.00 assumed". A second servicing quote whose file name says R2,345.00: a RED line in the Checks panel (red, not amber), the
   figure unchanged. A third quote saved by 3.10.13 with the false R2,365.60 (and a file name premium) opens as R2,345.60. Fails on f46bad5 (3.10.13). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const clone = x => JSON.parse(JSON.stringify(x));
const s = LV.build(OVn, clone(LV.FF)); OVn.check.settleAll(s);
const pol = s.blocks.policies.items[0], onPolicy = { id: pol.id, insurer: pol.insurer, number: pol.policyNo };
const LINES = () => [{ type: 'household', label: 'Household', life: { lump: 1000000, monthly: 5000 } }];
const read = no => ({ insurer: 'BrightRock', number: no, date: '10/12/2026', premium: 2345.60, premIncl: 2345.60, premExcl: 2325.60, policyFee: 20, lines: LINES() });
OVn.docs.applyQuote(s, 'svFna', read('900000032'), 'BR Serv FNA - 900000032 - R2345.59 - 10.12.26.pdf', { onPolicy });
OVn.docs.applyQuote(s, 'svShortfall', read('900000041'), 'BR Serv Shortfall - 900000041 - R2345.00 - 10.12.26.pdf', { onPolicy });
OVn.docs.applyQuote(s, 'svReduced', read('900000042'), 'BR Serv Reduced - 900000042 - R2345.60 - 10.12.26.pdf', { onPolicy });
{ const q = OVn.calc.allQuotes(s).filter(x => x.number === '900000042')[0]; delete q.premIncl; delete q.premExcl; q.premium = 2365.60; q.feeIn = 2365.60; }          // what 3.10.13 saved
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, dd) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(dd); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - 10.12.26.json'), STATE); await p.waitForTimeout(500);
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(300); await p.evaluate(() => { if (OV.app.openAll) OV.app.openAll(true); OV.app.go('review:servicing'); }); await p.waitForTimeout(500);          // every card open
    const main = await p.evaluate(() => document.querySelector('#main').innerText);
    await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(500);          // the FNA shown is drawn on the needs page
    const needs = await p.evaluate(() => document.querySelector('#main').innerText);
    ok(/900000032[\s\S]*R2,345\.60 p\.m\./.test(needs) && !/R2,365\.60/.test(needs) && !/assumed/i.test(needs), 'Studio (needs page): the servicing FNA shows the printed total including the policy fee, R2,345.60');
    ok(!/R2,365\.60/.test(main), 'Studio: never R2,365.60 (R20.00 added on top), also not for the quote 3.10.13 saved with it');
    ok(/900000042[\s\S]*R2,345\.60 p\.m\./.test(main), 'Studio: the quote 3.10.13 saved as R2,365.60 opens as R2,345.60 (its file name says R2345.60)');
    ok(!/assumed/i.test(main), 'Studio: no "R20.00 assumed" note');
    await p.evaluate(() => { const d = document.querySelector('#checks details.chkall'); if (d) d.open = true; const a = document.querySelector('#checks details.allchecks'); if (a) a.open = true; });
    const chk = await p.evaluate(() => [...document.querySelectorAll('#checks .chkline > button')].map(x => ({ cls: x.className, text: x.innerText, bg: getComputedStyle(x).backgroundColor, color: getComputedStyle(x).color })));
    const red = chk.filter(x => /file name says R2,345\.00/.test(x.text));
    ok(red.length === 1, 'Checks panel: one line for the quote whose file name says R2,345.00: ' + red.map(x => x.text).join(' | '));
    ok(red.length === 1 && red[0].cls === 'red' && /^rgb\((1[5-9]\d|2\d\d), ?\d{1,2}, ?\d{1,2}\)$/.test(red[0].color), 'Checks panel: the premium check is drawn RED (class red, red text): ' + JSON.stringify(red[0] || {}));
    ok(!chk.some(x => /900000032/.test(x.text) && /file name/.test(x.text)), 'Checks panel: no check for R2,345.59 in the file name (within R0.05)');
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/R2,345\.60/.test(PDF) && !/R2,365\.60/.test(PDF) && !/assumed/.test(PDF), 'PDF: R2,345.60, never R2,365.60 or "assumed"');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('servicing'); await new Promise(r => setTimeout(r, 500)); });
    const pres = await p.evaluate(() => document.body.innerText);
    ok(/R2,345\.60/.test(pres) && !/R2,365\.60/.test(pres) && !/assumed/i.test(pres), 'Presentation: R2,345.60, never R2,365.60 or "assumed"');
    await p.evaluate(() => OV.present.close());
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
