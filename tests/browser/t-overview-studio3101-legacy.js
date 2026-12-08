/* Client Overview Studio 3.10.1 addition (Paul's GO 08/12 11:21, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss with an invented
   Capital Legacy plan: the plan's own card after the personal policies on the Studio, the Presentation and the PDF, labelled and never in a total. Fails on 3.10. Screenshots s3101l-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), it0 = s0.blocks.other.items.filter(i => i.key === 'legacy')[0];
/* Studio 3.10.2: the totals are compared with the same client SETTLED without the plan (settleAll adds the R20.00 BrightRock policy fee to the schedule premium) */
const s1 = LV.build(OVn); OVn.check.settleAll(s1);
const tot0 = JSON.stringify(OVn.calc.policyTotals(s1));
OVn.docs.applyOther(s0, it0, { insurer: 'Capital Legacy', product: 'Platinum Legacy Protection Plan', underwriter: 'Guardrisk Life', policyNo: 'PN90001234', doc: '01/03/2023', scheduleDate: '05/02/2026', premium: 612.4,
  plan: [{ name: 'Fee Indemnification', amount: 180000, pct: 3.5 }, { name: 'Immediate Liquidity', amount: 250000 }, { name: 'Estate Overheads Protector', amount: 40000 }, { name: 'Estate Gap Cover (Integrated)', amount: 120000 }],
  planValue: 590000, term: 'Whole of life', increases: 'Not guaranteed', beneficiary: { name: 'Mr Tomas Voss', pct: 100 } }, 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf');
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const main = () => p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
  const pdfText = async (name) => { const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }); fs.writeFileSync(out + '/' + name, Buffer.from(b64, 'base64')); return cp.execFileSync('pdftotext', ['-layout', out + '/' + name, '-']).toString(); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 01.12.26.json'), STATE); await p.waitForTimeout(400);
    ok(await p.evaluate(t => JSON.stringify(OV.calc.policyTotals(OV.app.state)) === t, tot0), 'the personal totals are exactly as without the plan');
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    ok(!(await p.$('#main [data-legacy="1"]')) && !/Capital Legacy plan below/.test(await main()), 'Studio 3.10.5: nothing of the plan under Personal risk policies');
    await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(300);
    const card = await p.evaluate(() => { const c = document.querySelector('#main [data-legacy="1"]'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Capital Legacy - estate protection/.test(card) && /Not counted in totals/.test(card), 'Studio: the card with its label and the Not counted chip');
    ok(/Capital Legacy PN90001234/.test(card) && /Guardrisk Life/.test(card) && /R612\.40/.test(card), 'Studio: heading, underwriter, premium with two decimals (' + card.slice(0, 200) + ')');
    ok(/Fee Indemnification/.test(card) && /Immediate Liquidity/.test(card) && /Plan value/.test(card) && /R590,000\.00/.test(card), 'Studio: the benefit table and the plan value');
    ok(/Whole of life/.test(card) && /Tomas Voss/.test(card), 'Studio: the facts (term, beneficiary)');
    ok(await p.evaluate(() => { const c = document.querySelector('#main [data-legacy="1"]'), t = document.querySelector('#main table.oth'); return !!(c && t && (t.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'Studio (3.10.5): the card sits after the Medical aid, will & short-term table');
    await p.screenshot({ path: out + '/s3101l-studio.png', fullPage: true });
    const pdf = await pdfText('s3101l.pdf');
    ok(/Capital Legacy - estate protection/.test(pdf) && /Not part of your cover totals/.test(pdf) && /Immediate Liquidity/.test(pdf) && /Plan value/.test(pdf), 'PDF: the card, "Not part of your cover totals" and the benefit table');
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    /* Studio 3.10.2: the Capital Legacy card has its own sub-tab on Your risk policy */
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
    ok(!(await p.$('#pSlide [data-legacy="1"]')) && !(await p.evaluate(() => /Capital Legacy/.test(Array.from(document.querySelectorAll('#pSlide .poltab')).map(b => b.textContent).join(' ')))), 'Presentation (Studio 3.10.5): no card and no Capital Legacy sub-tab under Your risk policy');
    await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(400);
    const pc = await p.evaluate(() => { const c = document.querySelector('#pSlide [data-legacy="1"]'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Capital Legacy - estate protection/.test(pc) && /Not counted in totals/.test(pc) && /Estate Gap Cover/.test(pc) && /R590,000\.00/.test(pc), 'Presentation: the same card and benefit table (' + pc.slice(0, 160) + ')');
    await p.screenshot({ path: out + '/s3101l-pres.png' });
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
