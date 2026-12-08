/* Client Overview Studio 3.5.5 (Fix Skills chat, 3 December, Paul's GO 10:50): a number and a date on every heading, on the real page, the real PDF and the Presentation.
   The INVENTED client Daniel Marsh is shaped like the real one: his only FNA is from 2025 (an earlier review) and he has a servicing change on an existing BrightRock policy.
   Every quote, policy and contract heading is read on all three outputs; the test fails when a number or a date is missing (it fails on 3.5.4). Screenshots s355-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const st0 = DM.build(OVn); OVn.check.settleAll(st0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(st0));
/* what must be on every output (the fixture's own numbers and dates) */
const FNA = /BrightRock FNA CP 110000001 · 10\/12\/2025/, SENT = /no 2026 FNA on file, the latest FNA is from 2025/;
const SV = /Servicing change CP 120000002 · 05\/11\/2026 · on BrightRock policy 700000001/;          // the 2025 straight increase is History (an earlier review): never shown, so not checked
const POL = [/BrightRock 700000001/, /Start 01\/05\/2023/];
const INV = [['500002', '05/05/2023'], ['500003', '02/02/2021']], FUND = [['500001', '01/06/2015'], ['500004', '01/07/2020']];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
  const page = async id => { await p.evaluate(x => { OV.app.go(x); }, id); await p.waitForTimeout(300); return p.evaluate(() => document.querySelector('#main').innerText); };

  /* ---- the Studio ---- */
  const needs = await page('shortfall');
  const nh = await p.evaluate(() => { const h = document.querySelector('#main .needfna h3'); return h ? h.textContent : ''; });
  ok(FNA.test(nh) && SENT.test(nh), 'Studio, Needs & shortfall: the FNA heading has its CP number and date, with Paul\'s sentence: ' + nh);
  ok(/Shortfall\s*worked out from BrightRock FNA CP 110000001 · 10\/12\/2025/.test(needs), 'Studio: the shortfall says which FNA it is worked out from (CP and date)');
  await p.evaluate(() => { const h = document.querySelector('#main .needfna'); if (h) h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s355-studio-needs.png' });
  const sv = await page('svChange');
  const svh = await p.evaluate(() => [...document.querySelectorAll('#main .qcard h3[data-titlefor]')].map(h => h.textContent));
  ok(svh.some(t => SV.test(t)), 'Studio, Servicing quotes: the servicing change names its CP number, date AND the policy it is on: ' + svh.join(' | '));
  ok(svh.every(t => /CP \d+ · \d\d\/\d\d\/\d{4}/.test(t) && /on BrightRock policy \d+/.test(t)), 'Studio: every servicing quote heading has a CP number, a date and its policy');
  await p.evaluate(() => { const h = document.querySelector('#main .qcard h3[data-titlefor]'); if (h) h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s355-studio-servicing.png' });
  const pol = await page('policies');
  ok(POL.every(r => r.test(pol)), 'Studio, Personal risk policies: insurer, policy number and Start date');
  const inv = await page('investments');
  ok(INV.every(x => inv.includes(x[0]) && inv.includes(x[1])), 'Studio, Investments: every contract number and start date');
  const ret = await page('now:retire');
  ok(FUND.every(x => ret.includes(x[0]) && ret.includes(x[1])), 'Studio, Retirement funds: every contract number and start date');

  /* ---- the PDF ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s355.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
  const ptxt = cp.execFileSync('pdftotext', [fp, '-']).toString().replace(/\s+/g, ' ');
  ok(FNA.test(ptxt) && SENT.test(ptxt), 'PDF, Needs & shortfall: the FNA heading with its CP number and date and Paul\'s sentence');
  ok(/worked out from BrightRock FNA CP 110000001 · 10\/12\/2025/.test(ptxt), 'PDF: the shortfall names its FNA');
  ok(SV.test(ptxt) && (ptxt.match(/(Servicing \w+|Straight \w+) CP \d+ · \d\d\/\d\d\/\d{4} · on BrightRock policy \d+/g) || []).length >= 1, 'PDF, Servicing quotes: each servicing quote with its CP number, date and policy');
  ok(POL.every(r => r.test(ptxt)), 'PDF, policies: insurer, number and Start date');
  ok(INV.concat(FUND).every(x => ptxt.includes(x[0]) && ptxt.includes(x[1])), 'PDF, investments and retirement funds: every contract number and start date');
  try { const pg = cp.execFileSync('pdftotext', [fp, '-']).toString().split('\f').findIndex(t => /worked out from/.test(t)) + 1; if (pg > 0) cp.execFileSync('pdftoppm', ['-png', '-r', '90', '-f', String(pg), '-l', String(pg), fp, out + '/s355-pdf-needs']); } catch (e) { }

  /* ---- the Presentation ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  const slide = async id => { await p.evaluate(x => OV.present.go(x), id); await p.waitForTimeout(350); return p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' ')); };
  const pn = await slide('needs');
  ok(/BrightRock FNA · CP 110000001/.test(pn) && /Dated 10\/12\/2025/.test(pn) && /No 2026 FNA on file; the latest FNA is from 2025/.test(pn), 'Presentation, Needs & shortfall: the FNA with its CP number and date in its heading card and Paul\'s sentence as a note (Studio 3.9.2: once each)');
  await p.screenshot({ path: out + '/s355-pres-needs.png' });
  const ps = await slide('svChange');
  ok(/BrightRock Servicing quote · CP 120000002/.test(ps) && /Dated 05\/11\/2026 · changes BrightRock policy 700000001/.test(ps), 'Presentation, the servicing change: CP number, date and the policy it is on (Studio 3.9.2: the heading card, "<Insurer> Servicing quote · CP n" and the meta line "Dated ... · changes <insurer> policy <no>"): ' + (ps.match(/BrightRock Servicing[^R]*/) || [''])[0]);
  await p.screenshot({ path: out + '/s355-pres-servicing.png' });
  const pp = await slide('policies');
  ok(POL.every(r => r.test(pp)), 'Presentation, policies: insurer, number and Start date');
  const pi = await slide('investments');
  ok(INV.every(x => pi.includes(x[0]) && pi.includes(x[1])), 'Presentation, investments: every contract number and start date');
  const pr = await slide('retire');
  ok(FUND.every(x => pr.includes(x[0]) && pr.includes(x[1])), 'Presentation, retirement funds: every contract number and start date');
  await p.click('#pBtnClose'); await p.waitForTimeout(200);
  /* ---- item 4 (Paul 11:12): a Studio reading's cost comes off the Fact Find's own "credit left"; nothing new shows in the Studio ---- */
  const U = { input_tokens: 12000, output_tokens: 3000 }, MODEL = 'claude-opus-5-5';
  const C4 = await p.evaluate(async a => {
    localStorage.setItem('wr-fact-find-credit', JSON.stringify({ balance: 10, spent: 0 }));
    const fake = () => Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{}' }], usage: a.U }) });
    await OV.docs.readWithClaude({ apiKey: 'sk-test', model: a.MODEL, block: 'ffnotes', text: 'x', fetch: fake });
    const cr = JSON.parse(localStorage.getItem('wr-fact-find-credit') || '{}'), est = FF.lookup.addUsage({}, a.MODEL, a.U);
    OV.app.go && document.querySelector('#btnSettings') && document.querySelector('#btnSettings').click(); await new Promise(r => setTimeout(r, 200));
    const dlg = document.querySelector('#settingsDlg'), hasExp = !!(dlg && dlg.querySelector('input[type=date]')); if (dlg) dlg.querySelector('[data-no]').click();
    return { spent: cr.spent, est, keyBox: !!document.querySelector('#svcTable, #keyState, #costState'), hasExp, dlg: !!dlg };
  }, { U, MODEL });
  ok(C4.est > 0 && Math.abs(C4.spent - C4.est) < 1e-9, '4. a Studio reading with a known usage adds its estimate to the Fact Find\'s spent figure: ' + C4.spent + ' = ' + C4.est);
  ok(!C4.keyBox && C4.dlg && !C4.hasExp, '4. nothing new in the Studio: no key or cost box, no expiry date field in its Settings');
  const ff = await ctx.newPage(); await ff.goto(addr + 'index.html'); await ff.waitForTimeout(900);
  await ff.evaluate(() => FF.lookup.saveSettings(Object.assign({}, FF.lookup.getSettings(), { apiKey: 'sk-test' })));
  await ff.reload(); await ff.waitForTimeout(900);
  const left = await ff.evaluate(() => (document.querySelector('#costState') || {}).textContent || '');
  const want = 'about US$' + (10 - C4.est).toFixed(2) + ' left';
  ok(left.indexOf(want) >= 0, '4. the Fact Find\'s credit left is lower by the same estimate: "' + left + '" (expected "' + want + '")');
  await ff.close();
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
