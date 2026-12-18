/* Client Overview Studio 3.10.63 (WR Skills Fixes 1, Paul's word 18/12 10:48): 'Accepted at standard rates' ONLY when an accepted quote has no loading and no exclusion of any kind; with any (its own,
   the current policy's it changes, a counter offer's) it reads 'Accepted with terms', beside Signed, on the Studio (badge and Underwriting outcome line), in the PDF and on every tab and sub-tab of the
   Presentation; the green Standard rates label never shows on a quote with terms. Cases (a)-(d) on the invented client Lena Voss, invented numbers. Cases (b) and (c) fail on the released 3.10.62. */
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
const NB = '130000090', SV = LV.CP.shortfall;
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const LINES = () => [L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 0, monthly: 0 }, sev: { lump: 220000 }, lsd: { lump: 520000, monthly: 4100 }, ip: { monthly: 15000 }, waiting: '3 months' }), L('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump: 610000, monthly: 2050 } })];
const EX = no => ({ no: String(no), what: 'Invented condition number ' + no + '.', benefit: 'Lump sum disability' });
const STD = 'Accepted at standard rates', WITH = 'Accepted with terms';
function build(c) {
  const s = LV.build(OVn); let q, page, pres;
  if (c === 'a' || c === 'b') {
    Object.keys(s.blocks).forEach(k => { const bl = s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = []; });
    q = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: NB, date: '25/11/2026', premium: 1720, lines: LINES() }, 'BrightRock - Reduced Quote - ' + NB + ' - R1720.00 - 25.11.26 - (L Voss).pdf').quote;
    page = 'review:new'; pres = 'reduced';
    q.printedTerms = c === 'b' ? { status: 'printed', loadings: [], exclusions: [EX(3)], file: 'q.pdf', pages: [] } : { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  } else {
    const pol = s.blocks.policies.items[0];
    pol.terms = c === 'c' ? { loadings: [], exclusions: [EX(1), EX(2), EX(3), EX(4)] } : { loadings: [], exclusions: [] }; pol.termsCheck = { status: c === 'c' ? 'printed' : 'none', file: 'x.pdf', pages: [] };
    q = calc.allQuotes(s).filter(x => x.number === SV)[0]; page = 'review:servicing'; pres = 'svShortfall';
    q.printedTerms = { status: 'none', loadings: [], exclusions: [], file: 'q.pdf', pages: [] };
  }
  q.status = 'accepted'; q.uw = 'standard'; q.statusBy = 'person'; q.signedDate = '28/11/2026';
  check.settleAll(s);
  return { s, num: q.number, page, pres, want: c === 'b' || c === 'c' ? WITH : STD, terms: c === 'b' || c === 'c' };
}
const CASE = { a: '(a) new business, no terms', b: '(b) new business, its own exclusion', c: '(c) servicing, the policy has 4 exclusions', d: '(d) servicing, policy and quote clean' };
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    for (const c of ['a', 'b', 'c', 'd']) {
      const B = build(c), tag = CASE[c] + ': ', other = B.want === WITH ? STD : WITH;
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 18.12.26.json'), json(B.s)); await p.waitForTimeout(300);
      /* the Studio: the badge beside Signed and the Underwriting outcome line */
      await p.evaluate(pg => { OV.app.go(pg); OV.app.openAll(true); }, B.page); await p.waitForTimeout(300);
      const st = await p.evaluate(num => { const a = [...document.querySelectorAll('#main article.qcard')].filter(x => x.innerText.indexOf(num) >= 0)[0]; if (!a) return null;
        return { signed: [...a.querySelectorAll('.signedmark')].filter(x => !x.hidden).map(x => x.textContent.trim()), badge: (a.querySelector('[data-statusfor]:not(.signedmark)') || {}).textContent, uw: [...a.querySelectorAll('.uwblock .uwline')].map(x => x.textContent.trim()) }; }, B.num);
      ok(!!st && /^Signed( \d\d\/\d\d\/\d{4})?$/.test(st.signed[0]) && String(st.badge).trim() === B.want, tag + 'Studio: Signed + ' + B.want + ': ' + JSON.stringify(st));
      ok(!!st && st.uw.indexOf(B.want + '.') >= 0, tag + 'Studio: the Underwriting outcome line reads ' + B.want + '.');
      /* the PDF */
      const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
      const i0 = pdf.indexOf('CP ' + B.num + ' \u00b7 '), seg = i0 >= 0 ? pdf.slice(Math.max(0, i0 - 2500), i0 + 200) : '';
      ok(/\(Signed( \d\d\/\d\d\/\d{4})?\) Tj/.test(seg) && seg.indexOf('(' + B.want + ') Tj') >= 0 && seg.indexOf('(' + other + ') Tj') < 0, tag + 'PDF: Signed + ' + B.want + ' in the quote header' + (process.env.DBG ? ' ' + JSON.stringify((seg.match(/\(([^()]*)\) Tj/g) || []).slice(-12)) : ''));
      ok(pdf.indexOf(B.want + '.') >= 0 && pdf.indexOf(other + '.') < 0, tag + 'PDF: the Underwriting outcome line reads ' + B.want + '.');
      if (B.terms) ok(pdf.slice(i0, i0 + 20000).indexOf('(' + calc.STANDARD + ') Tj') < 0, tag + 'PDF: no green Standard rates on a quote with terms');
      /* the Presentation: every tab and sub-tab of the quote */
      await p.evaluate(async pg => { OV.present.open(); OV.present.go(pg); await new Promise(z => setTimeout(z, 500)); }, B.pres);
      const look = () => p.evaluate(() => { const sl = document.querySelector('#pSlide');
        return { tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim() })), subs: [...sl.querySelectorAll('.psubs .psub')].map(x => ({ s: x.getAttribute('data-s'), t: x.textContent.trim() })),
          marks: [...sl.querySelectorAll('.signedmark')].map(x => x.textContent.trim()), std: sl.querySelectorAll('[data-uni="std"]').length, txt: sl.innerText.replace(/\s+/g, ' ') }; });
      let r = await look(); const tabs = r.tabs.length ? r.tabs.filter(t => t.t.indexOf(B.num) >= 0) : [{ id: null, t: '(one quote)' }];
      ok(tabs.length === 1, tag + 'Presentation: the quote is found: ' + JSON.stringify(r.tabs.map(t => t.t)));
      for (const tb of tabs) {
        if (tb.id) { await p.click('#pSlide [data-svtab="' + tb.id + '"]'); await p.waitForTimeout(300); }
        const t0 = await look(); const subs = t0.subs.length ? t0.subs : [{ s: null, t: '(no sub-tab)' }];
        for (const sb of subs) {
          if (sb.s) { await p.click('#pSlide .psubs .psub[data-s="' + sb.s + '"]'); await p.waitForTimeout(250); }
          const x = await look(), up = x.txt.toUpperCase();
          ok(x.marks.some(m => /^Signed\b/.test(m)) && up.indexOf(B.want.toUpperCase()) >= 0 && up.indexOf(other.toUpperCase()) < 0, tag + 'Presentation ' + tb.t + ' / ' + sb.t + ': Signed + ' + B.want);
          if (B.terms) ok(x.std === 0, tag + 'Presentation ' + tb.t + ' / ' + sb.t + ': no green Standard rates label');
        }
      }
      await p.close();
    }
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
