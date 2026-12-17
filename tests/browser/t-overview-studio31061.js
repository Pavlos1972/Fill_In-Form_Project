/* Client Overview Studio 3.10.61 (WR Skills Fixes 1, Paul's yes 17/12 17:42): a NEW-BUSINESS counter offer (COL) with the signed quote's death-related lump sum and no income portion of its own takes the signed
   quote's (its classic overview line) on the Studio, in the PDF and on every tab and sub-tab of the Presentation; its Total income protected follows; never 'Income portion p.m. needed'.
   Invented client Lena Voss, invented numbers and figures. Every check of the COL's figure fails on the released 3.10.60. */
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
const SIGNED = '130000070', REV = '130000071';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const HH = () => L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 0, monthly: 0 }, sev: { lump: 200000 }, lsd: { lump: 500000, monthly: 4000 }, ip: { monthly: 14000 }, waiting: '3 months' });
const DR = m => L('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump: 640000, monthly: m } });
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 1700, revPremium: 1811.40, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 25, exclusions: [] }], exclusions: [] };
const FIG = /R\s?2[ ,]?950\.00/, NEED = /Income portion p\.m\. needed/;
let COL = '';
function build() {
  const s = LV.build(OVn);
  Object.keys(s.blocks).forEach(k => { const bl = s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = []; });          // a new-business client
  const root = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 1700, lines: [HH(), DR(null)] }, 'BrightRock - Reduced Quote - ' + SIGNED + ' - R1700.00 - 25.11.26 - (L Voss).pdf').quote;
  const rl = calc.activeLines(root).filter(l => l.type === 'death')[0]; rl.life.monthly = 2950; rl.oldsrc = { 'life.monthly': { file: 'Voss L - Overview 2026.xlsx', date: '01/12/2026', kind: 'overview' } };
  root.status = 'accepted'; root.signedDate = '28/11/2026';
  docs.applyCounterLetter(s, root, LETTER, 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf');
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 1811.40, lines: [HH(), DR(null)] }, 'BR COL Quote - ' + REV + ' - R1811.40 - 10.12.26 - (L Voss).pdf', { counterOf: root.id });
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
    const st = await p.evaluate(id => { const s = OV.app.state; const q = OV.calc.allQuotes(s).filter(x => x.id === id)[0]; const l = q && OV.calc.activeLines(q).filter(x => x.type === 'death')[0];
      return { v: l && OV.calc.lineVal(l, 'life', 'monthly'), via: l && l.via && l.via['life.monthly'], tot: q && OV.calc.totals(q).life.monthly }; }, COL);
    ok(st.v === 2950 && /^from CP 130000070, same lump sum$/.test(st.via || '') && st.tot === 2950, 'Studio: the counter offer\'s death-related income portion R2,950.00 from CP 130000070, Total income protected follows: ' + JSON.stringify(st));
    await p.evaluate(() => { OV.app.go('reduced'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
    const card = await p.evaluate(id => { const c = [...document.querySelectorAll('#main article.qcard')].filter(a => a.innerText.indexOf('130000071') >= 0 && a.innerText.indexOf('Death-related') >= 0); return c.map(a => a.innerText.replace(/\s+/g, ' ')); }, COL);
    ok(card.length >= 1 && card.every(t => !NEED.test(t)), 'Studio: no \'Income portion p.m. needed\' on the counter offer\'s card: ' + card.length);
    const nums = await p.evaluate(() => [...document.querySelectorAll('#main article.qcard')].map(a => [...a.querySelectorAll('input')].map(i => i.value).concat([a.innerText]).join(' ')).filter(t => /Death-related/.test(t)).map(t => (t.match(/2[ ,]?950(\.00)?\b/g) || []).length));
    ok(nums.length >= 2 && nums.every(n => n >= 2), 'Studio: the signed quote and the counter offer each show R2,950.00 (the line and Total income protected): ' + JSON.stringify(nums));
    /* the PDF */
    const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const i0 = pdf.indexOf('CP 130000071'), seg = i0 >= 0 ? pdf.slice(i0, i0 + 20000) : '';
    const di = seg.indexOf('Death-related'), dseg = di >= 0 ? seg.slice(di, di + 3000) : '';
    ok(FIG.test(dseg) && !NEED.test(dseg), 'PDF: the counter offer\'s death-related line prints R2,950.00, never Income portion p.m. needed');
    /* the Presentation: every tab and sub-tab */
    await p.evaluate(async () => { OV.present.open(); OV.present.go('reduced'); await new Promise(z => setTimeout(z, 600)); });
    const look = () => p.evaluate(() => { const sl = document.querySelector('#pSlide');
      return { tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim(), on: x.classList.contains('on') })), subs: [...sl.querySelectorAll('.psubs .psub')].map(x => ({ s: x.getAttribute('data-s'), t: x.textContent.trim() })), txt: sl.innerText.replace(/\s+/g, ' ') }; });
    let r = await look();
    ok(r.tabs.length === 2, 'Presentation: the Signed quote and Counter offer (COL) tabs: ' + JSON.stringify(r.tabs.map(x => x.t)));
    for (const tb of r.tabs) {
      await p.click('#pSlide [data-svtab="' + tb.id + '"]'); await p.waitForTimeout(400); const t0 = await look();
      for (const sb of t0.subs) {
        await p.click('#pSlide .psubs .psub[data-s="' + sb.s + '"]'); await p.waitForTimeout(300); const x = await look();
        ok(!NEED.test(x.txt), 'Presentation: ' + tb.t + ' / ' + sb.t + ': no Income portion p.m. needed');
        if (sb.s === 'quote') ok((x.txt.match(/R\s?2[ ,]?950\.00/g) || []).length >= 2, 'Presentation: ' + tb.t + ' / ' + sb.t + ': R2,950.00 on the death-related line and in Total income protected');
      }
    }
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
