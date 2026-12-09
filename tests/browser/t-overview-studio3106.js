/* Client Overview Studio 3.10.6 (the Fix Skills chat, Paul's screenshots 09/12 on 3.10.5) on the real page, over the INVENTED client Lena Voss whose Fact Find lists a Capital Legacy plan as a personal risk row:
   (1) no Capital Legacy row on Personal risk policies, Total covers and the total premium unchanged; (2) the Will row shows "Upload policy schedule..." without See more; once a schedule is attached the row shows
   View policy schedule and Remove policy schedule, and Remove works. Fails on 08d5f58. Screenshots s3106-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.risk.push({ d: { prov: 'Capital Legacy', spend: 'R 412.50', broker: 'Other broker', notes: '' } });
const s0 = LV.build(OVn, ff); OVn.check.settleAll(s0);
const base = LV.build(OVn); OVn.check.settleAll(base);
const basePrem = OVn.calc.policyTotals(base).premium.all;
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const PLAN = { insurer: 'Capital Legacy', product: 'Legacy Protection Plan', underwriter: 'Guardrisk Life', policyNo: 'PN90005678', doc: '01/03/2023', scheduleDate: '05/02/2026', premium: 412.5,
  plan: [{ name: 'Fee Indemnification', amount: 150000, pct: 3.5 }, { name: 'Immediate Liquidity', amount: 60000 }], planValue: 210000 };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const main = () => p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
  const willRow = () => p.evaluate(() => { const r = Array.from(document.querySelectorAll('#main table.oth tr.pol')).filter(x => /(^|\s)Will(\s|$)/.test(x.querySelector('td b') ? x.querySelector('td b').innerText : ''))[0]; return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    /* (1) Personal risk policies */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400);
    const m = await main();
    ok(!/Capital Legacy/.test(m) && !/waiting for schedule/.test(m), '(1) no Capital Legacy row and no "waiting for schedule" on Personal risk policies');
    const prem = await p.evaluate(() => OV.calc.policyTotals(OV.app.state).premium.all);
    ok(prem === basePrem, '(1) the total premium does not count the plan: ' + prem + ' = ' + basePrem);
    await p.screenshot({ path: out + '/s3106-policies.png', fullPage: true });
    /* (2) the Will row, no See more */
    await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(300);
    let row = await willRow();
    ok(/Upload policy schedule/.test(row), '(2) "Upload policy schedule..." on the Will row itself: ' + row);
    const vis = await p.evaluate(() => { const bt = document.querySelector('#main table.oth tr.pol button.legup'); return !!(bt && bt.checkVisibility() && bt.classList.contains('dvbtn') && getComputedStyle(bt).borderTopStyle === 'solid'); });
    ok(vis, '(2) the button is visible without See more, an outlined button like View policy schedule');
    await p.screenshot({ path: out + '/s3106-will.png', fullPage: true });
    /* attach a schedule (the reading's result), then View and Remove on the row */
    await p.evaluate(plan => { const s = OV.app.state, it = s.blocks.other.items.filter(i => i.key === 'legacy' && !i.removed)[0]; OV.docs.applyOther(s, it, plan, 'CL PS - PN90005678 - 05.02.26 - (L Voss).pdf'); OV.app.go('policies'); OV.app.go('other'); }, PLAN); await p.waitForTimeout(400);
    row = await willRow();
    ok(/Remove policy schedule/.test(row) && !/Upload policy schedule/.test(row), '(2) once attached: Remove policy schedule on the row: ' + row);
    ok(await p.evaluate(() => !!document.querySelector('#main table.oth tr.pol [data-vw]')), '(2) View policy schedule on the row');
    ok(await p.evaluate(() => { const it = OV.app.state.blocks.other.items.filter(i => i.key === 'legacy' && !i.removed)[0]; return it.policyNo === 'PN90005678' && it.premium === 412.5 && it.startDate === '01/03/2023'; }), '(2) the read fills plan number, start date and premium');
    await p.click('#main table.oth tr.pol [data-delsched]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !OV.app.state.blocks.other.items.filter(i => i.key === 'legacy' && !i.removed)[0].plan) && /Upload policy schedule/.test(await willRow()), '(2) Remove works and the Upload button is back on the row');
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
