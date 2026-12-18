/* Client Overview Studio 3.10.40 (Paul's word 14/12 12:38-12:39, relayed by the Fix Skills chat), over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every name and number invented):
   the Presentation's Servicing quotes screen gets ONE TAB PER QUOTE of a policy, in the policy sub-tab style: the signed servicing quote and its counter offer (and a reduced counter offer) are no longer stacked on one
   scaled-down slide. The live one is open first; one quote = no tab row; 'Compared with what you have now' and 'Counter offer terms' are in BOTH tabs, each with its own quote; each slide fits 1280x720 at the
   normal (width) scale. The Studio and the PDF are unchanged. Every check of the tabs fails on 3.10.39. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const LETTER_NAME = 'BR COL - ' + LV.CP.shortfall + ' 130000006 - (L Voss).pdf', QUOTE_NAME = 'BR COL Quote - 130000006 - R5600.00 - 05.12.26 - (L Voss).pdf', RED_NAME = 'BR Reduced COL Quote - 130000008 - R4800.00 - 08.12.26 - (L Voss).pdf';
const LETTER = { originalNumber: LV.CP.shortfall, revisedNumber: '130000006', origPremium: 5000, revPremium: 5600, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 12, exclusions: [] }], exclusions: [] };
const reducedLines = () => { const l = LV.quoteLines(); l[0].life = { lump: 700000, monthly: 5000 }; l[0].ip = { monthly: 24000 }; return l; };
const COLQ = { insurer: 'BrightRock', number: '130000006', date: '05/12/2026', premium: 5600, lines: LV.quoteLines() }, REDQ = { insurer: 'BrightRock', number: '130000008', date: '08/12/2026', premium: 4800, lines: reducedLines() };
function base() { const s = LV.build(OVn), sv = calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0]; sv.premium = 5000; sv.status = 'accepted'; sv.uw = 'loadings'; sv.signedDate = '20/11/2026'; return { s, sv }; }
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const A = base(); docs.applyCounterLetter(A.s, A.sv, LETTER, LETTER_NAME); docs.applyQuote(A.s, 'svShortfall', COLQ, QUOTE_NAME, { counterOf: A.sv.id, onPolicy: A.sv.onPolicy }); check.settleAll(A.s);
const B = base(); docs.applyCounterLetter(B.s, B.sv, LETTER, LETTER_NAME); docs.applyQuote(B.s, 'svShortfall', COLQ, QUOTE_NAME, { counterOf: B.sv.id, onPolicy: B.sv.onPolicy }); check.settleAll(B.s);
{ const col = calc.allQuotes(B.s).filter(q => q.number === '130000006')[0]; docs.applyQuote(B.s, 'svShortfall', REDQ, RED_NAME, { counterOf: B.sv.id, reducedFrom: col.id, onPolicy: B.sv.onPolicy }); check.settleAll(B.s); }
const C = base(); Object.keys(C.s.blocks).forEach(k => { const bl = C.s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = bl.quotes.filter(q => !/^sv/.test(q.kind) || q === C.sv); });
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs of its own
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  const load = async st => { await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 12.12.26.json'), json(st)); await p.waitForTimeout(400); };
  const look = () => p.evaluate(() => { const sl = document.querySelector('#pSlide'), st = document.querySelector('#pStage'), m = /scale\(([\d.]+)\)/.exec(sl.style.transform || '');
    const tabs = [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim(), on: x.classList.contains('on'), cls: x.className }));
    return { tabs, chains: [...sl.querySelectorAll('.pchain')].map(c => c.innerText.replace(/\s+/g, ' ').slice(0, 200)), subs: [...sl.querySelectorAll('.psubs .psub')].map(x => ({ t: x.textContent.trim(), on: x.classList.contains('on') })),
      line: !!sl.querySelector('.pcolline'), views: sl.querySelectorAll('.pchain .hcard .dvbtn, .hcard .dvbtn').length, prem: !!sl.querySelector('.cprem'), counter: !!sl.querySelector('.pcounter'), excl: !!sl.querySelector('.pcounter'), red: !!sl.querySelector('.predtab'), uw: !!sl.querySelector('.uwv'), cmpr: !!sl.querySelector('table.ptbl') && /Monthly premium/.test(sl.innerText),
      sc: m ? +m[1] : null, full: st.clientWidth / 1240, text: window.__allText('#pSlide').replace(/\s+/g, ' ') }; });
  const clickTab = async id => { await p.click('#pSlide [data-svtab="' + id + '"]'); await p.waitForTimeout(350); };
  const clickSub = async t => { const h = await p.$$('#pSlide .psubs .psub'); for (const x of h) if ((await x.textContent()).trim() === t) { await x.click(); break; } await p.waitForTimeout(350); };
  const fits = r => r.sc && r.sc >= 0.55;          // the floor of a Presentation sub-tab (3.10.2)
  try {
    /* ---------- A: signed + COL ---------- */
    await load(A.s);
    const ids = await p.evaluate(() => { const all = OV.calc.rawAll(OV.app.state); return { signed: all.filter(x => x.number && !x.counterOf && x.kind === 'svshortfall')[0].id, col: all.filter(x => x.number === '130000006')[0].id }; });
    await p.evaluate(async () => { OV.present.open(); OV.present.go('svShortfall'); await new Promise(z => setTimeout(z, 600)); });
    let r = await look();
    ok(r.tabs.length === 4 && /^Signed quote/.test(r.tabs[0].t) && /^Counter offer \(COL\) 130000006/.test(r.tabs[1].t) && /^Servicing reduced quote/.test(r.tabs[2].t) && /^Straight increase quote/.test(r.tabs[3].t) && /\bpsub\b/.test(r.tabs[0].cls) && /\bpoltab\b/.test(r.tabs[0].cls), 'A: one tab per servicing quote of the policy (signed, counter offer, and the two other servicing kinds), in the policy sub-tab style: ' + JSON.stringify(r.tabs.map(x => x.t)));
    ok(r.tabs[1].on && !r.tabs[0].on, 'A: the live one (the counter offer) is open first');
    ok(r.chains.length === 1 && /130000006/.test(r.chains[0]) && !/130000001/.test(r.chains[0].slice(0, 60)), 'A: only the counter offer on its slide (never two full tables stacked): ' + JSON.stringify(r.chains.map(c => c.slice(0, 80))));
    ok(!r.line && r.prem && !r.counter, 'A COL tab: under its table the premium before / after / difference line, no amber Compared with the signed quote block (3.10.49 item 3; the before / after terms under Counter offer terms, so the slide keeps its size)');
    ok(/Pending client decision/i.test(r.text) && /31\/12\/2026/.test(r.text) && r.views >= 2, 'A COL tab: badge waiting for signature, expiry, View quote and View letter buttons: ' + r.views);
    ok(r.subs.some(s => s.t === 'Compared with what you have now') && r.subs.some(s => s.t === 'Counter offer terms'), 'A COL tab: both sub-tabs: ' + r.subs.map(s => s.t).join(' | '));
    ok(fits(r), 'A COL tab: the slide fits 1280x720 at the normal scale: ' + r.sc);
    await clickSub('Compared with what you have now'); r = await look();
    ok(r.tabs[1].on && r.cmpr && /130000006/.test(r.text), 'A COL tab: Compared with what you have now shows the counter offer\'s comparison');
    await clickSub('Counter offer terms'); r = await look();
    ok(r.tabs[1].on && r.uw && r.counter && /12%/.test(r.text) && /expires on 31\/12\/2026/.test(r.text), 'A COL tab: Counter offer terms: its loading, the before / after terms table, the exclusion wording and the expiry');
    await clickTab(ids.signed); r = await look();
    ok(r.tabs[0].on && !r.tabs[1].on, 'A: the signed quote tab opens');
    await clickSub('The quote'); r = await look();
    ok(r.chains.length === 1 && /^Signed/i.test(r.chains[0]) && /130000001/.test(r.chains[0]) && !r.line && !r.counter, 'A signed tab: the signed quote alone, badge Signed: ' + r.chains[0].slice(0, 120));
    ok(r.views >= 1, 'A signed tab: its View quote button');
    ok(r.subs.some(s => s.t === 'Compared with what you have now') && r.subs.some(s => s.t === 'Counter offer terms'), 'A signed tab: both sub-tabs too: ' + r.subs.map(s => s.t).join(' | '));
    ok(fits(r), 'A signed tab: fits at the normal scale: ' + r.sc);
    await clickSub('Compared with what you have now'); r = await look();
    ok(r.tabs[0].on && r.cmpr && /R5,000\.00/.test(r.text), 'A signed tab: its own comparison (premium R5,000.00)');
    await clickSub('Counter offer terms'); r = await look();
    ok(r.tabs[0].on && r.uw, 'A signed tab: Counter offer terms shows the signed quote\'s own terms');
    await p.evaluate(() => OV.present.close());
    /* ---------- B: signed + COL + reduced COL ---------- */
    await load(B.s); await p.evaluate(async () => { OV.present.open(); OV.present.go('svShortfall'); await new Promise(z => setTimeout(z, 600)); });
    r = await look();
    ok(r.tabs.length === 5 && /^Reduced COL 130000008/.test(r.tabs[2].t) && r.tabs[2].on, 'B: a tab each for the signed quote, the COL and the reduced COL (live, open first), and the other two: ' + JSON.stringify(r.tabs.map(x => [x.t, x.on])));
    ok(r.chains.length === 1 && !r.red && r.subs.some(s => s.t === 'Cover difference'), 'B reduced tab: its quote alone; the cover difference table under its own sub-tab');
    ok(fits(r), 'B reduced tab: fits at the normal scale: ' + r.sc);
    await clickSub('Cover difference'); r = await look();
    ok(r.red && r.tabs[2].on && fits(r), 'B reduced tab: the Cover difference sub-tab shows the table, at the normal scale: ' + r.sc);
    await clickSub('The quote');
    await clickTab(r.tabs[1].id); r = await look();
    ok(r.tabs[1].on && r.chains.length === 1 && /130000006/.test(r.chains[0]) && !r.red, 'B: the counter offer tab');
    await p.evaluate(() => OV.present.close());
    /* ---------- C: one servicing quote: no tab row ---------- */
    await load(C.s); await p.evaluate(async () => { OV.present.open(); OV.present.go('svShortfall'); await new Promise(z => setTimeout(z, 600)); });
    r = await look();
    ok(r.tabs.length === 0 && r.chains.length === 1, 'C: one quote: no tab row');
    await p.evaluate(() => OV.present.close());
    /* the Studio and the PDF are unchanged: both quotes in full */
    await load(A.s); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(300);
    const studio = await p.evaluate(() => { OV.app.go('review:servicing'); return [...document.querySelectorAll('#main .signedpair > article.qcard')].length; });
    ok(studio === 2, 'the Studio still shows both cards: ' + studio);
    const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const iS = pdf.indexOf('Servicing shortfall CP 130000001'); ok(iS >= 0 && pdf.indexOf('130000006', iS) > iS, 'the PDF still prints both quotes in full, the signed one first');
  } catch (e) { ok(false, 'ran to the end: ' + e.message); }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
