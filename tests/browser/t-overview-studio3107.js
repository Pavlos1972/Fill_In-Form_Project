/* Client Overview Studio 3.10.7 (the Fix Skills chat, Paul 09/12) on the real page, over the INVENTED client Lena Voss with an invented joint Liberty policy (invented spouse Piet Voss, invented figures):
   (A) each life's Retrenchment Protector shows under its income protector on the Studio and the Presentation, never in Total covers; (B) no Capital Legacy schedule on file: the amber line. Fails on f324b48. Screenshots s3107-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_fname = { v: 'Piet', st: 'confirmed' }; ff.f.sp_sname = { v: 'Voss', st: 'confirmed' };
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const LINES = ['Liberty | Lifestyle Protector | Policy Schedule', 'Policy Number: | ' + G('912345678'), 'Total Monthly Premium | R ' + G('2 345.67'),
  'Benefit Details - First Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('1 500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2056'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('12 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('6 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Benefit Details - Second Life Assured | MR P VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('2 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2054'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('20 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('9 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049')];
const s0 = LV.build(OVn, ff); OVn.check.settleAll(s0);
const it = { id: 'p-lib', lines: [] }; s0.blocks.policies.items.push(it); OVn.docs.applyPolicy(s0, it, OVn.docs.libertyFromText(LINES), 'Liberty PS - 912345678 - (L Voss).pdf');
const lg = s0.blocks.other.items.filter(i => i.key === 'legacy')[0]; lg.company = 'Capital Legacy'; delete lg.plan; lg.src = null;
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => { OV.app.go('policies'); if (OV.app.openAll) OV.app.openAll(); }); await p.waitForTimeout(500);
    const xs = await p.evaluate(() => Array.from(document.querySelectorAll('#main small.xbenip')).map(x => x.innerText.trim()));
    ok(xs.some(x => /R6,000\.00 p\.m\. Retrenchment Protector/.test(x)) && xs.some(x => /R9,000\.00 p\.m\. Retrenchment Protector/.test(x)), '(A) Studio: each life\'s Retrenchment Protector under its income protector: ' + JSON.stringify(xs));
    const tot = await p.evaluate(() => { const r = document.querySelector('#main tr.tot.grand'); return r ? r.innerText : ''; });
    ok(!/Retrenchment/.test(tot), '(A) never in Total covers');
    await p.screenshot({ path: out + '/s3107-policies.png', fullPage: true });
    await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(300);
    const lm = await p.evaluate(() => Array.from(document.querySelectorAll('#main small.legmiss')).map(x => x.innerText));
    ok(lm.length === 1 && /No Capital Legacy schedule found in the client's folder - request it from Capital Legacy/.test(lm[0]), '(B) Studio: the amber line on the Will / legacy row: ' + JSON.stringify(lm));
    await p.screenshot({ path: out + '/s3107-other.png', fullPage: true });
    await p.evaluate(() => OV.present.open()); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(500);
    await p.evaluate(() => { const t = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => /Liberty/.test(e.textContent))[0]; if (t) t.click(); }); await p.waitForTimeout(500);
    const px = await p.evaluate(() => Array.from(document.querySelectorAll('#pres small.xbenip')).map(x => x.innerText.trim()));
    ok(px.some(x => /Retrenchment Protector/.test(x)), '(A) Presentation: under the income protector: ' + JSON.stringify(px));
    await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /No Capital Legacy schedule found/.test(document.querySelector('#pres').innerText)), '(B) Presentation: the amber line');
    await p.screenshot({ path: out + '/s3107-pres.png' });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
