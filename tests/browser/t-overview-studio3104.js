/* Client Overview Studio 3.10.4 / Risk Application 1.9 / Investment Application 1.7 (Paul 08/12 17:18, relayed by the Fix Skills chat). INVENTED client Lena Voss, and an invented other client Otto Brink whose unsaved Risk and
   Investment Application drafts are in the browser. (3) The Application button opens and fills the application for the overview's own client with NO question; Otto's draft is kept (parked) and offered only when Otto's application
   is opened again. (1) and (2) on the Studio screen: a joint debt with unequal halves names who pays what; a quote's R0 instalment says "No instalment cover on this debt in this quote". Fails on 1e7a4f1. Screenshots s3104-*. */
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
// a joint debt with unequal halves, and the servicing shortfall quote prints R0 for its instalment (the instalment cover dropped)
const dd = s0.factFind.facts.debts[0]; dd.payer = 'Joint'; dd.inst = 6200; dd.sinst = 4100;
const svq = OVn.calc.allQuotes(s0).filter(q => q.number === LV.CP.shortfall)[0], dl = svq.lines.filter(l => l.type === 'debt' && !l.removed)[0]; dl.life.monthly = 0; if (dl.lsd && typeof dl.lsd === 'object') dl.lsd.monthly = 0;
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0)), FFTEXT = JSON.stringify(LV.FF);
const OTTO = JSON.parse(FFTEXT); OTTO.f.fname = { v: 'Otto', st: 'confirmed' }; OTTO.f.sname = { v: 'Brink', st: 'confirmed' }; const OTTOTEXT = JSON.stringify(OTTO);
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
    /* Otto Brink's unsaved Risk and Investment Application drafts are in this browser */
    await p.goto(addr + 'short-risk.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => { const st = SR.store.blank(); st.f.fname.v = 'Otto'; st.f.sname.v = 'Brink'; st.f.insurer.v = 'Old Mutual'; localStorage.setItem('wr-short-risk-draft', SR.store.toJSON(st)); localStorage.setItem('wr-short-risk-draft-dirty', '1'); localStorage.setItem('wr-short-risk-draft-file', ''); });
    await p.goto(addr + 'capture-sheet.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => { const st = CS.store.blank(); st.f.fname.v = 'Otto'; st.f.sname.v = 'Brink'; localStorage.setItem('wr-capture-sheet-draft', CS.store.toJSON(st)); localStorage.setItem('wr-capture-sheet-draft-dirty', '1'); localStorage.setItem('wr-capture-sheet-draft-file', ''); });
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(([j, t]) => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); OV.app.setFFText(t, 'Fact Find (Audio to Text) - 20.11.26 - (Lena Voss).json'); }, [STATE, FFTEXT]);
    /* (1) and (2) on the Studio screen */
    await p.evaluate(() => { OV.app.openAll && OV.app.openAll(); OV.app.go('review:servicing'); }); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const main = await p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
    ok(/ pays R6,200\.00, spouse pays R4,100\.00 of the instalment/.test(main) && !/Spouse pays R4,100/.test(main), '(1) Studio: a joint debt with unequal halves names who pays what');
    ok(/No instalment cover on this debt in this quote \(the Fact Find instalment is R6,200\.00\)/i.test(main), '(2) Studio: the quote\'s R0 says "No instalment cover on this debt in this quote"');
    ok(!/correct the Fact Find/i.test(main), '(2) Studio: never "correct the Fact Find" from a quote\'s debt');
    await p.screenshot({ path: out + '/s3104-debt.png' });
    /* (3) the Application button: the Risk Application for Lena and the FNA quote, no question */
    await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(300);
    await p.click('#main [data-appq]');
    let fr = await frame();
    ok(!!fr, 'the Risk Application opens');
    const sr = fr ? await fr.evaluate(() => { const f = SR.app.state.f; return { dlg: !!document.querySelector('#restoreDraft'), fname: f.fname.v, sname: f.sname.v, insurer: f.insurer.v, quote: f.quote.v }; }) : {};
    ok(!sr.dlg, '(3) no "Unsaved changes found" question about the other client');
    ok(sr.fname === LV.FF.f.fname.v && sr.sname === LV.FF.f.sname.v && sr.insurer === 'Brightrock' && sr.quote === '130000502', '(3) filled for the overview\'s own client and that quote: ' + JSON.stringify(sr));
    await p.screenshot({ path: out + '/s3104-risk-app.png' });
    const parked = await p.evaluate(() => JSON.parse(localStorage.getItem('wr-short-risk-draft-parked') || '[]').map(x => x.who.fname + ' ' + x.who.sname + ':' + (JSON.parse(x.text).f.insurer.v || '')));
    ok(parked.indexOf('Otto Brink:Old Mutual') >= 0, '(3) Otto Brink\'s draft is kept in the browser, not thrown away: ' + JSON.stringify(parked));
    await p.click('.appov [data-appclose]'); await p.waitForTimeout(300);
    /* the Investment Application the same way */
    await p.evaluate(() => OV.app.go('review:goals')); await p.waitForTimeout(300);
    const has = await p.$('#main [data-appq]');
    if (has) {
      await p.click('#main [data-appq]'); fr = await frame();
      const cs = fr ? await fr.evaluate(() => ({ dlg: !!document.querySelector('#restoreDraft'), fname: CS.app.state.f.fname.v, quote: CS.app.state.f.quote.v })) : {};
      ok(!cs.dlg && cs.fname === LV.FF.f.fname.v && cs.quote === 'Q7788', '(3) the Investment Application: no question, filled for the overview\'s client: ' + JSON.stringify(cs));
      const pk = await p.evaluate(() => JSON.parse(localStorage.getItem('wr-capture-sheet-draft-parked') || '[]').map(x => x.who.fname + ' ' + x.who.sname));
      ok(pk.indexOf('Otto Brink') >= 0, '(3) Otto Brink\'s Investment Application draft is kept too');
      await p.click('.appov [data-appclose]'); await p.waitForTimeout(300);
    } else ok(false, 'the proposed RA has an Application button');
    /* Otto's application opened again (from his Fact Find): his kept work is offered back */
    await p.evaluate(t => FF.handover.send(t, 'Fact Find (Audio to Text) - 20.11.26 - (Otto Brink).json'), OTTOTEXT);
    await p.goto(addr + 'short-risk.html?from=factfind'); await p.waitForTimeout(900);
    const dlg = await p.evaluate(() => { const d = document.querySelector('#restoreDraft'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Restore Otto Brink/.test(dlg), '(3) Otto\'s kept application is offered again when his application opens: ' + dlg.slice(0, 160));
    if (await p.$('#restoreYes')) await p.click('#restoreYes'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => SR.app.state.f.insurer.v === 'Old Mutual' && SR.app.state.f.fname.v === 'Otto'), '(3) Otto\'s own work comes back');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
