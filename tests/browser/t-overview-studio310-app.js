/* Client Overview Studio 3.10 item 7 (Paul's GO 04/12 14:50, corrected 14:54; restored 08/12): the Application button of a NEW quote, on the real page and the Presentation. The INVENTED client Lena Voss with a new business FNA quote (pending)
   and a proposed retirement annuity; her Fact Find linked. The risk quote opens the real Risk Application over the Presentation, filled from the Fact Find and the quote; Save writes the application's own file; Close returns to the same
   quote. The RA opens the real Investment Application the same way. No button on a servicing quote, none in the PDF. Screenshots s40-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), f = OVn.store.addQuote(s0, 'fna');
f.insurer = 'BrightRock'; f.number = '130000502'; f.date = '20/11/2026'; f.premium = 3150.5; f.status = 'pending'; f.lines = LV.quoteLines().map(l => OVn.store.newLine(l.type, l));
const it = OVn.store.newProposed(); it.type = 'Retirement annuity (RA)'; it.provider = 'Old Mutual'; it.quote = 'Q7788'; it.contribution = 'monthly'; it.monthly = 2500; it.st = 'verify'; s0.blocks.proposed.items.push(it);
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0)), FFTEXT = JSON.stringify(LV.FF);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const fp = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const frame = async () => { for (let i = 0; i < 40; i++) { const fr = p.frames().find(x => /short-risk|capture-sheet/.test(x.url())); if (fr) { try { if (await fr.evaluate(() => !!(window.SR && SR.app || window.CS && CS.app))) return fr; } catch (e) { /* loading */ } } await p.waitForTimeout(150); } return null; };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(([j, t]) => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); OV.app.setFFText(t, 'Fact Find (Audio to Text) - 20.11.26 - (Lena Voss).json'); }, [STATE, FFTEXT]);
    /* the Studio screen */
    await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.querySelector('#main [data-appq]')), 'Studio, Needs & shortfall (where this review\'s FNA is shown): the FNA quote has an Application button');
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.querySelector('#main [data-appq]')), 'Studio, Servicing quotes: no Application button (Paul 14:54)');
    /* the Presentation: the risk quote */
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    await p.evaluate(() => OV.present.go('fna')); await p.waitForTimeout(400);
    const before = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' ').slice(0, 300));
    ok(await p.$('#pSlide [data-act="appq"]') !== null, 'Presentation: the FNA quote has an Application button beside View quote');
    await p.click('#pSlide [data-act="appq"]');
    let fr = await frame();
    ok(!!fr && /short-risk\.html/.test(fr.url()), 'the real Risk Application opens over the Presentation: ' + (fr && fr.url()));
    ok(await p.evaluate(() => !!document.querySelector('#pres:not([hidden])') && !!document.querySelector('.appov')), 'the Presentation stays open underneath (no tab or screen change)');
    const sr = fr ? await fr.evaluate(() => { const f = SR.app.state.f; return { fname: f.fname.v, sname: f.sname.v, insurer: f.insurer.v, quote: f.quote.v, name: f.quote_name.v, premium: f.premium.v, st: f.quote.st }; }) : {};
    ok(sr.fname === LV.FF.f.fname.v && sr.sname === LV.FF.f.sname.v, 'filled from the Fact Find (the client): ' + JSON.stringify(sr));
    /* Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here) */
    ok(sr.insurer === 'Brightrock' && sr.quote === '130000502' && sr.name === 'BrightRock FNA CP 130000502, 20/11/2026' && /3 150\.50/.test(sr.premium) && sr.st === 'verify', 'filled from the quote (insurer, CP number, the quote\'s name and type, premium), amber to verify');
    await p.screenshot({ path: out + '/s40-risk-application.png' });
    /* Save works as on its own page */
    await fr.evaluate(() => {
      window.__file = { text: '' }; window.__sug = [];
      const handle = { name: 'saved.json', requestPermission: () => Promise.resolve('granted'), createWritable: () => Promise.resolve({ write: blob => blob.text().then(t => { window.__file.pending = t; }), close: () => { window.__file.text = window.__file.pending; return Promise.resolve(); } }), getFile: () => Promise.resolve({ text: () => Promise.resolve(window.__file.text) }) };
      window.showSaveFilePicker = o => { window.__sug.push(o && o.suggestedName); return Promise.resolve(handle); };
    });
    await fr.click('#btnSave'); await p.waitForTimeout(800);
    const sv = await fr.evaluate(() => ({ sug: window.__sug[0], quote: window.__file.text ? JSON.parse(window.__file.text).f.quote.v : '' }));
    ok(/Application/.test(sv.sug || '') && /\.json$/.test(sv.sug || '') && sv.quote === '130000502', 'Save writes the application\'s own file, with the quote in it: ' + JSON.stringify(sv));
    await p.click('.appov [data-appclose]'); await p.waitForTimeout(300);
    const after = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' ').slice(0, 300));
    ok(!(await p.$('.appov')) && after === before, 'Close returns to the same quote with nothing lost');
    /* the RA: the Investment Application */
    await p.evaluate(() => OV.present.go('proposed')); await p.waitForTimeout(400);
    ok(await p.$('#pSlide [data-act="appq"]') !== null, 'Presentation: the proposed RA has an Application button');
    await p.click('#pSlide [data-act="appq"]');
    fr = await frame();
    ok(!!fr && /capture-sheet\.html/.test(fr.url()), 'the real Investment Application opens: ' + (fr && fr.url()));
    const cs = fr ? await fr.evaluate(() => { const f = CS.app.state.f; return { fname: f.fname.v, provider: f.provider.v, quote: f.quote.v, product: f.product.v, contrib: f.contrib_type.v, amount: f.amount.v }; }) : {};
    ok(cs.fname === LV.FF.f.fname.v && cs.provider === 'Old Mutual' && cs.quote === 'Q7788' && cs.product === 'Retirement Annuity' && cs.contrib === 'Recurring (monthly)' && /2 500/.test(cs.amount), 'filled from the Fact Find and the quote: ' + JSON.stringify(cs));
    await p.screenshot({ path: out + '/s40-investment-application.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!(await p.$('.appov')) && !!(await p.$('#pres:not([hidden])')), 'Esc closes the application first; the Presentation stays');
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(300);
    ok(await p.$('#pSlide [data-act="appq"]') === null, 'Presentation, a servicing quote: no Application button');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.$('#pres:not([hidden])')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); fs.writeFileSync(out + '/s40.pdf', Buffer.from(bytes));
    ok(!/\bApplication\b/.test(cp.execFileSync('pdftotext', [out + '/s40.pdf', '-']).toString()), 'no Application button in the PDF');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
