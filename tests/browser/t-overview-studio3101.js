/* Client Overview Studio 3.10.1 (Paul 08/12 10:57, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss with an Astute-only Liberty keyman
   policy and a scheduled Old Mutual buy and sell policy (tests/fixtures/lena-voss-biz.js): each business policy is drawn exactly like a personal risk policy on the Studio,
   the PDF and the Presentation (row, detail, lines, View and Remove buttons), Business cover has its own totals and the personal totals stay unchanged. Fails on 3.10. Screenshots s3101-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LVB = require('../fixtures/lena-voss-biz.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LVB.build(OVn);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs of its own
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const main = () => p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
  const pdfText = async (name) => { const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }); fs.writeFileSync(out + '/' + name, Buffer.from(b64, 'base64')); return cp.execFileSync('pdftotext', ['-layout', out + '/' + name, '-']).toString(); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 01.12.26.json'), STATE); await p.waitForTimeout(400);
    /* the personal page: its total is the personal policies' own */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    const pers = await main();
    ok(!/660011|770022/.test(pers), 'Personal risk policies: no business policy on it');
    const persTot = await p.evaluate(() => { const r = document.querySelector('#main table.pols tr.tot.grand'); return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
    const want = await p.evaluate(() => OV.calc.fmtR(OV.calc.policyTotals(OV.app.state).premium.all));
    ok(persTot.indexOf(want) >= 0 && /^Total\b/.test(persTot), 'Personal risk policies: the Total row is the personal policies\' own (' + persTot + ')');
    /* the Studio's Business page: the personal table's rows, buttons, detail and its own totals */
    await p.evaluate(() => OV.app.go('biz:main')); await p.waitForTimeout(300);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#main table.bizpols tr.pol')].map(r => r.innerText.replace(/\s+/g, ' ')));
    ok(rows.length === 2 && /Liberty 660011/.test(rows[0]) && /Old Mutual 770022/.test(rows[1]), 'Studio Business cover: both policies as full policy rows (' + rows.length + ')');
    ok(/Keyman policy/.test(rows[0]) && /Buy and sell policy/.test(rows[1]), 'Studio: each row carries its type label');
    ok(/Astute 01\/11\/2026/.test(rows[0]), 'Studio: the Astute-only policy names its source and date');
    ok(await p.evaluate(() => [...document.querySelectorAll('#main table.bizpols tr.pol')].every(r => r.querySelector('[data-delsched], [data-delpol]') && r.querySelector('.dvrow'))), 'Studio: each business policy has the Remove buttons and its View / See more buttons');
    ok(await p.evaluate(() => { const hs = [...document.querySelectorAll('#main table.bizpols tr.phd')]; return hs.length === 2 && hs.every(h => h.cells.length === 11 && /Retrenchment protector/.test(h.innerText) && /Waiting period/.test(h.innerText)); }), 'Studio: the standard table\'s columns');          /* Studio 3.10.9: no summary thead; each policy card has the standard heading row (eleven columns) */
    const bt = await p.evaluate(() => { const r = document.querySelector('#main table.bizpols tr.tot.grand'); return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Total business cover/.test(bt) && /R3,500,000\.00/.test(bt) && /R2,150\.00/.test(bt), 'Studio: Business cover has its own Total row (' + bt + ')');
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(300);
    const det = await p.evaluate(() => [...document.querySelectorAll('#main table.bizpols .qcard')].map(c => ({ t: c.innerText, sel: !!c.querySelector('select[data-ptype]'), ins: !!c.querySelector('input[data-p$=".insurer"], [data-p$=".insurer"]') })));
    ok(det.length === 2 && det.every(d => d.sel), 'Studio See more: the full detail with the Type of policy box on both (' + det.length + ')');
    ok(/Cession/.test(det.map(d => d.t).join(' ')) && /Disability to age/.test(det.map(d => d.t).join(' ')), 'Studio See more: the detail fields (Cession, Disability to age)');
    ok(await p.evaluate(() => [...document.querySelectorAll('#main table.bizpols input, #main table.bizpols td')].some(e => /Buy and sell life cover/.test(e.value || e.innerText || ''))), 'Studio See more: the buy and sell policy\'s own lines');
    await p.screenshot({ path: out + '/s3101-studio.png', fullPage: true });
    /* the PDF */
    const pdf = await pdfText('s3101.pdf');
    const bizPg = pdf.split('\f').filter(x => /Business cover/.test(x)).join('\n');
    ok(/Total business cover/.test(bizPg) && /Liberty 660011/.test(bizPg) && /Old Mutual 770022/.test(bizPg) && /Waiting/.test(bizPg), 'PDF: Business cover printed with the standard table and its own Total row');
    ok(/Buy and sell life cover/.test(bizPg), 'PDF: the buy and sell policy\'s lines');
    /* the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('business')); await p.waitForTimeout(400);
    const pr = await p.evaluate(() => { const t = document.querySelector('#pSlide table.bizpols'); return t ? { rows: t.querySelectorAll('tbody tr[data-act="pol"]').length, txt: t.innerText.replace(/\s+/g, ' '), views: t.querySelectorAll('.dvbtn, .dvp').length, all: window.__allText('#pSlide').replace(/\s+/g, ' ') } : null; });
    ok(pr && pr.rows === 2 && /Total business cover/.test(pr.all), 'Presentation Business: both policies in the policies table with its own Total row');
    ok(pr && pr.views >= 2, 'Presentation: each business policy has its View button (or Document not linked)');
    ok(/Keyman policy/.test(pr ? pr.txt : '') && /Buy and sell policy/.test(pr ? pr.txt : ''), 'Presentation: the type labels');
    await p.screenshot({ path: out + '/s3101-pres.png' });
    await p.click('#pSlide table.bizpols tr[data-act="pol"][data-i="1"]'); await p.waitForTimeout(400);
    const one = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(/Old Mutual.*770022/.test(one) && /All policies/.test(one) && /Buy and sell life cover/.test(one), 'Presentation: a click opens the business policy on its own, as a personal one opens: ' + one.slice(0, 300));
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
