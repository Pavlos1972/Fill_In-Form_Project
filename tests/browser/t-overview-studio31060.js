/* Client Overview Studio 3.10.60 (WR Skills Fixes 1, Paul's yes 17/12 16:50): a NEW-BUSINESS counter offer (COL) whose letter carries 4 loadings / exclusions gets the red 'Loadings & exclusions (4)' button and its
   list on the Studio card, in the PDF and on EVERY tab and sub-tab of the Presentation that shows it; the signed quote with no terms of its own shows no button. Invented client Lena Voss, invented numbers and figures.
   Every check of the COL's terms fails on the released 3.10.59. */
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
const SIGNED = '130000060', REV = '130000061';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const HH = L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 800000, monthly: 6000 }, sev: { lump: 300000 }, lsd: { lump: 800000, monthly: 6000 }, ip: { monthly: 25000 }, waiting: '3 months' });
const clone = x => JSON.parse(JSON.stringify(x));
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 2400, revPremium: 2611.40, expires: '31/12/2026',
  cells: [{ need: 'needs', column: 'recover', loading: 25, exclusions: [] }, { need: 'needs', column: 'permanent', loading: 50, exclusions: [] }],
  exclusions: [{ no: '1', what: 'Invented lower back condition.', applies: [{ need: 'needs', column: 'permanent' }] }, { no: '2', what: 'Invented knee condition.', applies: [{ need: 'needs', column: 'recover' }] }] };
let COL = '';
function build() {
  const s = LV.build(OVn);
  Object.keys(s.blocks).forEach(k => { const bl = s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = []; });          // a new-business client
  const root = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 2400, lines: clone([HH]) }, 'BrightRock - Reduced Quote - ' + SIGNED + ' - R2400.00 - 25.11.26 - (L Voss).pdf').quote;
  root.status = 'accepted'; root.signedDate = '28/11/2026';
  docs.applyCounterLetter(s, root, LETTER, 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf');
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 2611.40, lines: clone([HH]) }, 'BR COL Quote - ' + REV + ' - R2611.40 - 10.12.26 - (L Voss).pdf', { counterOf: root.id });
  COL = calc.counterOffers(s, root)[0].id;
  check.settleAll(s);
  return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 17.12.26.json'), json(build())); await p.waitForTimeout(400);
    /* the Studio */
    await p.evaluate(() => { OV.app.go('reduced'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
    const st = await p.evaluate(id => { const t = document.querySelector('#main .under.terms[data-terms="q-' + id + '"]'); return { has: !!t, txt: t ? t.innerText.replace(/\s+/g, ' ') : '', blocks: [...document.querySelectorAll('#main article.qcard .under.terms')].map(x => x.getAttribute('data-terms') + ' ' + x.innerText.replace(/\s+/g, ' ').slice(0, 60)) }; }, COL);
    ok(st.has && /Loadings and exclusions/.test(st.txt) && !/Standard rates/.test(st.txt), 'Studio: the counter offer card has its Loadings and exclusions block: ' + st.txt.slice(0, 120));
    ok(st.blocks.filter(x => /\d+% loading/.test(x)).length === 1 && st.blocks.some(x => x.indexOf('q-' + COL + ' ') === 0 && /\d+% loading/.test(x)), 'Studio: of the quote cards only the counter offer lists loadings (the signed quote has no terms of its own): ' + JSON.stringify(st.blocks));
    const st2 = await p.evaluate(id => { const t = document.querySelector('#main .under.terms[data-terms="q-' + id + '"]'); return t ? { l: t.querySelectorAll('ul.tlist li').length, e: t.querySelectorAll('table.texcl tbody tr').length } : null; }, COL);
    ok(st2 && st2.l + st2.e === 4, 'Studio: open (See more), it lists the 4 (2 loadings, 2 exclusions): ' + JSON.stringify(st2));
    /* the PDF */
    const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const seg = pdf.slice(Math.max(0, pdf.indexOf('CP 130000061')));
    const blk = seg.indexOf('Loadings and exclusions'), uwd = seg.indexOf('Underwriting decision'), mid = blk >= 0 && uwd > blk ? seg.slice(blk, uwd) : '';
    ok(/Loading on/.test(mid) && /Exclusion 1/.test(mid) && /Exclusion 2/.test(mid), 'PDF: the counter offer prints its own Loadings and exclusions block (loadings table, Exclusion 1 and 2) below its premium, as a servicing counter offer does');
    /* the Presentation: every tab and sub-tab that shows the counter offer carries the red button (4) */
    await p.evaluate(async () => { OV.present.open(); OV.present.go('reduced'); await new Promise(z => setTimeout(z, 600)); });
    const look = () => p.evaluate(() => { const sl = document.querySelector('#pSlide');
      return { tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim(), on: x.classList.contains('on') })), subs: [...sl.querySelectorAll('.psubs .psub')].map(x => ({ s: x.getAttribute('data-s'), t: x.textContent.trim(), on: x.classList.contains('on') })),
        btn: [...sl.querySelectorAll('.hcard .termsbtn')].map(x => x.textContent.trim()), std: sl.querySelectorAll('.hcard .stdrates').length }; });
    let r = await look();
    ok(r.tabs.length === 2 && r.tabs[1].on, 'Presentation: the Signed quote and Counter offer (COL) tabs, the COL open: ' + JSON.stringify(r.tabs.map(x => x.t)));
    const seen = [];
    for (const sb of r.subs) {
      await p.click('#pSlide .psubs .psub[data-s="' + sb.s + '"]'); await p.waitForTimeout(300); const x = await look();
      seen.push(sb.t + ': ' + x.btn.join(','));
      ok(x.btn.length === 1 && x.btn[0] === 'Loadings & exclusions (4)', 'Presentation: the COL tab, sub-tab \'' + sb.t + '\': the red button reads Loadings & exclusions (4): ' + JSON.stringify(x.btn));
    }
    ok(r.subs.length >= 2, 'Presentation: the COL tab has its sub-tabs: ' + seen.join(' | '));
    await p.click('#pSlide .psubs .psub[data-s="quote"]'); await p.waitForTimeout(300);
    await p.click('#pSlide .hcard .termsbtn'); await p.waitForTimeout(400);
    const tv = await p.evaluate(() => { const v = document.querySelector('.termsov'); return v ? v.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Exclusion 1/.test(tv) && /Exclusion 2/.test(tv) && /25%/.test(tv) && /50%/.test(tv), 'Presentation: pressing the button lists the 2 loadings and 2 exclusions: ' + tv.slice(0, 160));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.click('#pSlide [data-svtab="' + r.tabs[0].id + '"]'); await p.waitForTimeout(400); r = await look();
    ok(r.btn.length === 0, 'Presentation: the Signed quote tab (no terms of its own) shows no red button: ' + JSON.stringify(r.btn));
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
