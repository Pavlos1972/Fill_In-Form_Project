/* Client Overview Studio 3.10.17 (Paul's GO 11/12 13:11, WR Skills Fixes 1's brief) on the real page: (e) rule D3, a retirement annuity with no value and no contribution on file shows "Not on file" (and "N/A" for the employer)
   on the Total row of the Studio and of the Presentation, never "R0.00"; the Studio's two total sentences say the same. (d) the Will row carries the Capital Legacy plan's number ONCE. Invented client ("Client W"). Fails on
   1e05e57 (3.10.16). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); await require('./answer-type.js')(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Client'; S.header.sname = 'W'; S.header.overviewDate = '11/12/2026';
    S.blocks.investments.items.push({ id: 'ra1', provider: 'Test Funds', product: 'Retirement annuity', policyNo: 'RA0001', gross: null, monthly: null, removed: false, st: 'verify', by: 'page' });
    const will = S.blocks.other.items.find(x => x.key === 'will'), leg = S.blocks.other.items.find(x => x.key === 'legacy');
    Object.assign(leg, { company: 'Capital Legacy', product: 'Legacy plan', policyNo: 'CL000777', premium: 245, st: 'verify', by: 'page' });
    Object.assign(will, { company: 'Capital Legacy', policyNo: 'CL000777', premium: 245, st: 'verify', by: 'page' });
    OV.app.redraw(); OV.app.go('now:retire');
  });
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => { const t = document.querySelector('#main table.ovt.ret'); const tot = t && t.querySelector('tr.tot'); return { tot: tot ? tot.innerText.replace(/\s+/g, ' ') : '', foot: [...document.querySelectorAll('#main p.sumline')].map(x => x.innerText).join(' | ') }; });
  ok(st.tot && !/R0\.00/.test(st.tot) && /Not on file/.test(st.tot) && /N\/A/.test(st.tot), '(e) Studio: the Total row says Not on file / N/A, never R0.00: ' + st.tot);
  ok(/Total employee contributions: Not on file/.test(st.foot) && /Total employer contributions: N\/A/.test(st.foot) && !/R0\.00/.test(st.foot), '(e) Studio: the total sentences: ' + st.foot);
  await p.evaluate(() => { OV.app.go('other'); }); await p.waitForTimeout(300);
  const will = await p.evaluate(() => { const r = [...document.querySelectorAll('#main table.ovt.oth tr.pol')].find(x => /(^|\n)Will(\n|$)/.test(x.cells[0].innerText)); return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
  ok((will.match(/CL000777/g) || []).length === 1, '(d) the Will row carries the Capital Legacy plan\'s number once: ' + will);
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('retire')); await p.waitForTimeout(300);
  const pr = await p.evaluate(() => { const t = document.querySelector('#pSlide tr.tot'); return t ? t.innerText.replace(/\s+/g, ' ') : ''; });
  ok(pr && !/R0\.00/.test(pr) && /Not on file/.test(pr) && /N\/A/.test(pr), '(e) Presentation: the Total row says Not on file / N/A, never R0.00: ' + pr);
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
