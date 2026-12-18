/* Client Overview Studio 3.10.62 (WR Skills Fixes 1, Paul's yes 18/12 09:04; answer A 09:07): SIGNED QUOTE + COUNTER OFFER STATUS MARKERS on the Studio, in the PDF and on every
   tab and sub-tab of the Presentation, for a new-business signed quote and a servicing signed quote, at each stage: 1 no counter offer (Signed + Accepted · Pending underwriting),
   2 a counter offer waiting (Signed + Underwriting terms issued; the counter offer Counter offer · Pending client decision (expires 31/12/2026)), 3 the counter offer accepted
   (Signed + Replaced by counter offer CP n, greyed; the counter offer Counter offer accepted). Invented client Lena Voss, invented numbers. The stage checks fail on the released 3.10.61. */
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
const NB = '130000080', NBREV = '130000081', SV = LV.CP.shortfall, SVREV = '130000006';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const LINES = () => [L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 0, monthly: 0 }, sev: { lump: 200000 }, lsd: { lump: 500000, monthly: 4000 }, ip: { monthly: 14000 }, waiting: '3 months' }), L('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump: 640000, monthly: 2100 } })];
const letter = (o, r) => ({ originalNumber: o, revisedNumber: r, origPremium: 1700, revPremium: 1811.40, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 25, exclusions: [] }], exclusions: [] });
function build(kind, n) {
  const s = LV.build(OVn); let q, page, pres, rev;
  if (kind === 'nb') {
    Object.keys(s.blocks).forEach(k => { const bl = s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = []; });
    q = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: NB, date: '25/11/2026', premium: 1700, lines: LINES() }, 'BrightRock - Reduced Quote - ' + NB + ' - R1700.00 - 25.11.26 - (L Voss).pdf').quote;
    page = 'review:new'; pres = 'reduced'; rev = NBREV;
  } else { q = calc.allQuotes(s).filter(x => x.number === SV)[0]; page = 'review:servicing'; pres = 'svShortfall'; rev = SVREV; }
  q.status = 'accepted'; q.uw = 'pending'; q.signedDate = '28/11/2026';
  if (n >= 2) {
    docs.applyCounterLetter(s, q, letter(q.number, rev), 'BR COL - ' + q.number + ' ' + rev + ' - (L Voss).pdf');
    if (kind === 'nb') docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: rev, date: '10/12/2026', premium: 1811.40, lines: LINES() }, 'BR COL Quote - ' + rev + ' - R1811.40 - 10.12.26 - (L Voss).pdf', { counterOf: q.id });
    if (n >= 3) calc.counterOffers(s, q)[0].status = 'accepted';
  }
  check.settleAll(s);
  return { s, num: q.number, rev, page, pres };
}
const STAGE = { 1: 'Accepted · Pending underwriting', 2: 'Underwriting terms issued', 3: 'Replaced by counter offer CP ' };
const COL = { 2: 'Counter offer · Pending client decision (expires 31/12/2026)', 3: 'Counter offer accepted' };
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    for (const kind of ['nb', 'sv']) for (const n of [1, 2, 3]) {
      const B = build(kind, n), tag = (kind === 'nb' ? 'new business' : 'servicing') + ' stage ' + n + ': ', want = STAGE[n] + (n === 3 ? B.rev : '');
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 18.12.26.json'), json(B.s)); await p.waitForTimeout(300);
      /* the Studio */
      await p.evaluate(pg => { OV.app.go(pg); }, B.page); await p.waitForTimeout(300);
      const st = await p.evaluate(nn => [...document.querySelectorAll('#main article.qcard')].filter(a => nn.some(num => a.innerText.indexOf(num) >= 0)).map(a => ({
        signed: [...a.querySelectorAll('.signedmark')].filter(x => !x.hidden).map(x => x.textContent.trim()),
        badges: [...a.querySelectorAll('[data-statusfor], .statusbadge')].filter(x => !x.hidden && !x.classList.contains('signedmark')).map(x => x.textContent.trim()), txt: a.innerText.replace(/\s+/g, ' ') })), [B.num, B.rev]);
      const sq = st.filter(c => c.signed.length)[0];
      ok(!!sq && /^Signed( \d\d\/\d\d\/\d{4})?$/.test(sq.signed[0]) && sq.badges.some(t => t === want), tag + 'Studio: the signed quote shows Signed + ' + want + ': ' + JSON.stringify(st.map(c => [c.signed, c.badges])));
      if (n >= 2) ok(st.some(c => c.txt.indexOf(COL[n]) >= 0), tag + 'Studio: the counter offer shows ' + COL[n]);
      const lay = await p.evaluate(num => { const a = [...document.querySelectorAll('#main article.qcard')].filter(x => x.innerText.indexOf(num) >= 0 && x.querySelector('.signedmark:not([hidden])'))[0]; if (!a) return null;
        const m = a.querySelector('.signedmark:not([hidden])').getBoundingClientRect(), g = a.querySelector('[data-statusfor]:not(.signedmark)').getBoundingClientRect(); return { gap: g.left - m.right, dy: Math.abs((g.top + g.bottom) / 2 - (m.top + m.bottom) / 2), w: g.width }; }, B.num);
      ok(!!lay && lay.gap >= 0 && lay.dy < 4 && lay.w > 20, tag + 'Studio layout: Signed sits left of the stage badge on the same line, never over it: ' + JSON.stringify(lay));
      /* the PDF */
      const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
      const i0 = pdf.indexOf('CP ' + B.num + ' \u00b7 '), seg = i0 >= 0 ? pdf.slice(Math.max(0, i0 - 2500), i0 + 200) : '';          // the quote's own header: its badges are drawn just before it
      ok(/\(Signed( \d\d\/\d\d\/\d{4})?\) Tj/.test(seg), tag + 'PDF: the Signed badge beside the signed quote');
      ok(seg.indexOf(n === 1 ? 'Pending underwriting' : n === 2 ? 'Underwriting terms issued' : 'Replaced by counter offer CP ' + B.rev) >= 0, tag + 'PDF: ' + want);
      if (n >= 2) ok(pdf.indexOf(n === 2 ? 'Pending client decision (expires 31/12/2026)' : 'Counter offer accepted') >= 0, tag + 'PDF: the counter offer reads ' + COL[n]);
      /* the Presentation: every tab and sub-tab */
      await p.evaluate(async pg => { OV.present.open(); OV.present.go(pg); await new Promise(z => setTimeout(z, 500)); }, B.pres);
      const look = () => p.evaluate(() => { const sl = document.querySelector('#pSlide');
        return { tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim() })), subs: [...sl.querySelectorAll('.psubs .psub')].map(x => ({ s: x.getAttribute('data-s'), t: x.textContent.trim() })),
          marks: [...sl.querySelectorAll('.signedmark')].map(x => x.textContent.trim()), txt: sl.innerText.replace(/\s+/g, ' ') }; });
      let r = await look(); const tabs = r.tabs.length ? r.tabs.filter(t => t.t.indexOf(B.num) >= 0 || t.t.indexOf(B.rev) >= 0) : [{ id: null, t: '(one quote)' }];
      ok(tabs.length === (r.tabs.length ? (n >= 2 ? 2 : 1) : 1), tag + 'Presentation: the signed quote' + (n >= 2 ? ' and the counter offer tabs' : '') + ': ' + JSON.stringify(r.tabs.map(t => t.t)));
      for (const tb of tabs) {
        if (tb.id) { await p.click('#pSlide [data-svtab="' + tb.id + '"]'); await p.waitForTimeout(300); }
        const t0 = await look(); const subs = t0.subs.length ? t0.subs : [{ s: null, t: '(no sub-tab)' }];
        for (const sb of subs) {
          if (sb.s) { await p.click('#pSlide .psubs .psub[data-s="' + sb.s + '"]'); await p.waitForTimeout(250); }
          const x = await look(), isCol = tb.t.indexOf(B.rev) >= 0, up = x.txt.toUpperCase();          // the slide's badges are drawn in capitals
          if (isCol) ok(up.indexOf(COL[n].toUpperCase()) >= 0, tag + 'Presentation ' + tb.t + ' / ' + sb.t + ': ' + COL[n]);
          else ok(x.marks.some(m => /^Signed\b/.test(m)) && up.indexOf(want.toUpperCase()) >= 0, tag + 'Presentation ' + tb.t + ' / ' + sb.t + ': Signed + ' + want + ' (' + x.marks.join(',') + ')');
          if (!isCol) { const lp = await p.evaluate(() => { const sl = document.querySelector('#pSlide'), m = sl.querySelector('.signedmark'); if (!m) return null; const g = m.nextElementSibling; if (!g) return null; const a = m.getBoundingClientRect(), c = g.getBoundingClientRect(); return { gap: c.left - a.right, dy: Math.abs(c.top - a.top) }; });
            ok(!!lp && lp.gap >= 0 && lp.dy < 4, tag + 'Presentation layout ' + tb.t + ' / ' + sb.t + ': Signed beside the stage badge, not over it: ' + JSON.stringify(lp)); }
        }
      }
      await p.close();
    }
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
