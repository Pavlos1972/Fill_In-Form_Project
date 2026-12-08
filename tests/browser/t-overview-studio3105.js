/* Client Overview Studio 3.10.5 (Paul 08/12 18:30 to 18:44, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss with invented banks and figures:
   (1) the reduced quote's debt shows the Fact Find's instalment (its quote printed R0 recover-from cover); (2a) the Legacy protection plan under Medical aid, will & short-term with Upload / View / Remove
   policy schedule; (3) Total covers under the policy summary; (4) a BrightRock cession letter: the green "Ceded to" badge (it opens the letter's viewer), "Cession letters (1)" beside View policy schedule,
   the Presentation the same, the PDF its words. Fails on a4e7fec. Screenshots s3105-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn); OVn.check.settleAll(s0);
const pol = s0.blocks.policies.items.filter(i => i.policyNo === LV.POLICY)[0], pd = pol.lines.filter(l => l.type === 'debt')[0]; pd.bank = 'Absa';
const red = OVn.calc.allQuotes(s0).filter(q => q.number === LV.CP.reduced)[0], rd = red.lines.filter(l => l.type === 'debt')[0]; rd.life.monthly = 0; rd.lsd.monthly = 0; rd.ip.monthly = 0;
const ffInst = OVn.calc.lineVal(pd, 'life', 'monthly');
const leg = s0.blocks.other.items.filter(i => i.key === 'legacy')[0];
OVn.docs.applyOther(s0, leg, { insurer: 'Capital Legacy', product: 'Platinum Legacy Protection Plan', underwriter: 'Guardrisk Life', policyNo: 'PN90001234', doc: '01/03/2023', scheduleDate: '05/02/2026', premium: 612.4,
  plan: [{ name: 'Fee Indemnification', amount: 180000, pct: 3.5 }, { name: 'Immediate Liquidity', amount: 250000 }, { name: 'Estate Overheads Protector', amount: 40000 }, { name: 'Estate Gap Cover (Integrated)', amount: 120000 }], planValue: 590000 }, 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf');
const LETTER = 'BrightRock 8 December 2026 Our service request number: 55501234 Bond/Loan account number: 3000 1234 56 We confirm that the policy below has been ceded (partial cession) to Absa Bank Limited. ' +
  'The amounts ceded are R88 000.00 (2.46%) of Permanent disability benefit and R3 000 of Temporary benefit. This policy covers: Ms L Voss Policy number ' + LV.POLICY + ' Purpose: Bond';
OVn.docs.applyCession(s0, OVn.docs.cessionFromText(LETTER), 'Cession confirmation letter - Lena Voss - ' + LV.POLICY + ' - 55501234.pdf');
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const money = v => 'R' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const main = () => p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 08.12.26.json'), STATE); await p.waitForTimeout(400);
    /* (3) and (4) on Personal risk policies */
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
    let m = await main();
    ok(/Total covers/.test(m) && !(await p.$('#main [data-legacy="1"]')), '(3) Total covers under the summary; (2) no Capital Legacy card here');
    ok(/Cession letters \(1\)/.test(m), '(4c) "Cession letters (1)" on the policy\'s heading card');
    ok(/✓ Ceded to Absa Bank Limited · 08\/12\/2026/.test(m) && !/To be ceded to/.test(m), '(4b) the green "Ceded to Absa Bank Limited · 08/12/2026" replaces the red note');
    const badge = await p.evaluate(() => { const s = Array.from(document.querySelectorAll('#main small.ced.ok')).filter(x => /Ceded to/.test(x.textContent))[0]; const btn = s && s.closest('[data-vw]'); return btn ? btn.getAttribute('data-vw') : ''; });
    ok(/\.cessions\.0$/.test(badge), '(4b) the badge opens the letter in the viewer: ' + badge);
    const col = await p.evaluate(() => { const s = document.querySelector('#main small.ced.ok'); return s ? getComputedStyle(s).color : ''; });
    ok(/rgb\(45, 106, 62\)/.test(col), '(4b) green: ' + col);
    await p.screenshot({ path: out + '/s3105-policy.png', fullPage: true });
    /* (1) the reduced quote's debt: the Fact Find's instalment, never the quote's R0 cover */
    const v = await p.evaluate(n => { const q = OV.calc.allQuotes(OV.app.state).filter(x => x.number === n)[0], l = q.lines.filter(x => x.type === 'debt')[0]; return [OV.calc.lineVal(l, 'life', 'monthly'), OV.calc.lineVal(l, 'lsd', 'monthly')]; }, LV.CP.reduced);
    ok(v[0] === ffInst && v[1] === ffInst, '(1) the reduced quote\'s Monthly instalment boxes hold the Fact Find\'s ' + ffInst + ': ' + JSON.stringify(v));
    await p.evaluate(() => { OV.app.go('review:servicing'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
    ok(!/No instalment cover on this debt/i.test(await main()), '(1) no "No instalment cover" note');
    /* (2a) the legacy plan under Medical aid, will & short-term */
    await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(300);
    const card = await p.evaluate(() => { const c = document.querySelector('#main [data-legacy="1"]'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Capital Legacy PN90001234/.test(card) && /Fee Indemnification/.test(card) && /Plan value/.test(card) && /R590,000\.00/.test(card) && /Upload policy schedule/.test(card) && /Remove policy schedule/.test(card), '(2a) the card with its benefits, Upload and Remove policy schedule: ' + card.slice(0, 160));
    await p.screenshot({ path: out + '/s3105-legacy.png', fullPage: true });
    await p.click('#main [data-legacy="1"] [data-delsched]'); await p.waitForTimeout(300);
    ok(/policy schedule was removed; the row stays/.test(await main()) && await p.evaluate(() => !OV.app.state.blocks.other.items.filter(i => i.key === 'legacy')[0].plan), '(2a) Remove policy schedule works there, with its notice');
    await p.click('#main [data-undosched]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!OV.app.state.blocks.other.items.filter(i => i.key === 'legacy')[0].plan) && !!(await p.$('#main [data-legacy="1"]')), '(2a) Undo puts the schedule back');
    /* the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
    const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('#pSlide .poltab')).map(b => b.textContent).join(' | '));
    ok(!/Capital Legacy/.test(tabs), '(2) no Capital Legacy sub-tab under Your risk policy: ' + tabs);
    await p.evaluate(() => { const b = document.querySelector('#pSlide .poltab:not(.on)'); if (b) b.click(); }); await p.waitForTimeout(400);
    const ps = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(/✓ Ceded to Absa Bank Limited · 08\/12\/2026/.test(ps) && /Cession letters \(1\)/.test(ps), '(4e) the Presentation: the green badge and Cession letters (1)');
    await p.screenshot({ path: out + '/s3105-pres.png' });
    await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(400);
    ok(!!(await p.$('#pSlide [data-legacy="1"]')), '(2) the Presentation: the card on Medical aid, will & short-term');
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    /* (4e) the PDF's words */
    const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); });
    fs.writeFileSync(out + '/s3105.pdf', Buffer.from(b64, 'base64'));
    let pdf = ''; try { pdf = cp.execFileSync('pdftotext', [out + '/s3105.pdf', '-']).toString().replace(/\s+/g, ' '); } catch (e) { pdf = ''; }
    ok(/Ceded to Absa Bank Limited \(08\/12\/2026\)/.test(pdf), '(4e) PDF: "Ceded to Absa Bank (08/12/2026)"');
    ok(/Total covers/.test(pdf) && /Fee Indemnification/.test(pdf), '(3) PDF: Total covers; (2) the legacy plan is still printed');
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
