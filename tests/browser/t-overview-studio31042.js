/* Client Overview Studio 3.10.42 (the Fix Skills chat, Paul's GO 14/12 16:46), over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every name, number and wording invented):
   (1) LOADING REASON INHERITED: her policy has a 25% severe illness loading and its underwriting reason; two servicing quotes on it carry exactly that loading and take the policy's reason ('from the policy's underwriting
       reason'), amber like the policy (no 'not found' check for them), ticked when the policy's is ticked; the third carries a different loading and keeps its own 'not found' check; Studio, PDF (only once ticked), Presentation.
   (2) ONE QUOTE SIZE IN THE PRESENTATION: a 9-line servicing shortfall quote and a 6-line servicing reduced quote are drawn at ONE scale (the taller one's): equal row height, table font and heading size at 1280x720 and 1600x900.
   Every check fails on 3.10.41. */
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
const clone = x => JSON.parse(JSON.stringify(x));
const s0 = LV.build(OVn), pol = s0.blocks.policies.items[0];
pol.terms = { loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev', st: 'confirmed' }], exclusions: [], src: { kind: 'schedule', file: 'BR Personal Covers - ' + LV.POLICY + ' - Policy Schedule.pdf', date: '01/02/2021' },
  reason: { text: 'The severe illness cover was loaded because of a back operation.', kind: 'medical', src: { kind: 'uwemail', file: 'BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml', date: '02/03/2021', sender: 'Underwriting Team' }, st: 'verify', by: 'page' } };
pol.termsCheck = { status: 'printed', file: 'x.pdf', pages: [] };
const qs = calc.allQuotes(s0), qSh = qs.filter(q => q.number === LV.CP.shortfall)[0], qRed = qs.filter(q => q.number === LV.CP.reduced)[0], qInc = qs.filter(q => q.number === LV.CP.increase)[0];
const same = () => ({ status: 'printed', loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev' }], exclusions: [], file: 'q.pdf', pages: [] });
qSh.printedTerms = same(); qRed.printedTerms = same(); qInc.printedTerms = { status: 'printed', loadings: [{ pct: 50, need: 'needs', column: 'permanent', pillar: 'lsd' }], exclusions: [], file: 'q.pdf', pages: [] };
/* (2): the shortfall quote 9 lines, the reduced quote 6 (the four standard lines and invented extra debts) */
const debt = n => { const l = clone(LV.quoteLines()[1]); l.id = 'xd' + n; l.debt = 'Loan ' + n; l.life = { lump: 100000 * n, monthly: 1000 * n }; l.lsd = { lump: 100000 * n, monthly: 1000 * n }; l.ip = { monthly: 1000 * n }; return l; };
qSh.lines = LV.quoteLines().concat([1, 2, 3, 4, 5].map(debt)); qRed.lines = LV.quoteLines().concat([1, 2].map(debt));
check.settleAll(s0);
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(s0)); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(400);
    /* ---- (1) the Studio ---- */
    try {
    const R = await p.evaluate(n => { const s = OV.app.state, all = OV.calc.rawAll(s), q = x => all.filter(y => y.number === x)[0], T = x => OV.calc.quoteTerms(s, q(x)), r = x => { const t = T(x); return t && t.reason ? { text: t.reason.text, src: OV.calc.reasonSrcWords(t.reason), st: t.reason.st } : null; };
      return { sh: r(n.sh), red: r(n.red), inc: r(n.inc), ids: { sh: q(n.sh).id, red: q(n.red).id, inc: q(n.inc).id } }; }, { sh: LV.CP.shortfall, red: LV.CP.reduced, inc: LV.CP.increase });
    ok(R.sh && R.red && /back operation/.test(R.sh.text) && /back operation/.test(R.red.text) && R.sh.src === 'from the policy’s underwriting reason', '(1) the two quotes with the policy\'s 25% severe illness loading take its reason, from the policy\'s underwriting reason: ' + JSON.stringify([R.sh, R.red]));
    ok(!R.inc, '(1) the quote with a different loading (50% lump sum disability) does not: ' + JSON.stringify(R.inc));
    const studio = await p.evaluate(async ids => { const out = {}, pg = { sh: 'svShortfall', red: 'svReduced', inc: 'svIncrease' }; for (const k of ['sh', 'red', 'inc']) { OV.app.go(pg[k]); await new Promise(z => setTimeout(z, 300)); const e = [...document.querySelectorAll('[data-terms="q-' + ids[k] + '"] .uwreason')][0]; out[k] = e ? { t: e.textContent.replace(/\s+/g, ' '), amber: e.classList.contains('tocheck') } : null; } return out; }, R.ids);
    ok(studio.sh && studio.sh.amber && /back operation/.test(studio.sh.t) && /from the policy.s underwriting reason/.test(studio.sh.t) && studio.red && studio.red.amber, '(1) Studio: under each of the two quotes\' loadings, amber like the policy: ' + JSON.stringify(studio.sh));
    ok(!studio.inc, '(1) Studio: none under the quote with the other loading');
    /* the 'not found' check: a Load's reason hunt, run on this page with no folders (nothing found anywhere) */
    const probs = await p.evaluate(() => { const s = OV.app.state; s.guardFix = []; OV.calc.reasonTargets(s).forEach(t => { if (OV.calc.itemReason(t.item) || (t.kind === 'quote' && OV.calc.inheritedReason && OV.calc.inheritedReason(s, t.item))) return; s.guardFix.push({ kind: 'noreason', block: 'policies', id: t.item.id, who: t.item.number || 'policy', text: (t.item.number || 'policy') + ': Reason for the loading not found' }); }); return s.guardFix.map(x => x.who); });
    ok(probs.length === 1 && probs[0] === LV.CP.increase, '(1) only the quote with the other loading is left without a reason (its own check): ' + JSON.stringify(probs));
    const ui = fs.readFileSync(path.join(dir, 'js/ov-ui.js'), 'utf8');
    ok(/t\.kind === 'quote' && calc\.inheritedReason\(state, t\.item\)/.test(ui), '(1) the Load\'s reason hunt skips a quote that takes the policy\'s reason');
    /* PDF and Presentation: only once ticked */
    const pdfText = () => p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const presTerms = id => p.evaluate(async id => { OV.present.open(); OV.present.go('svShortfall'); await new Promise(z => setTimeout(z, 500)); const bt = [...document.querySelectorAll('[data-act="tview"]')].filter(x => x.getAttribute('data-k') === 'q-' + id)[0]; let t = 'NOBUTTON'; if (bt) { bt.click(); await new Promise(z => setTimeout(z, 300)); const v = document.querySelector('.termsov'); t = v ? v.textContent.replace(/\s+/g, ' ') : ''; const c = v && v.querySelector('[data-tvclose]'); if (c) c.click(); } OV.present.close(); return t; }, id);
    let pd = await pdfText(), pt = await presTerms(R.ids.sh);
    ok((pd.match(/back operation/g) || []).length === 0, '(1) PDF: nothing while the policy\'s reason is not ticked');
    ok(pt !== 'NOBUTTON' && pt.indexOf('back operation') < 0, '(1) Presentation: nothing while not ticked');
    await p.evaluate(() => OV.app.go('svShortfall')); await p.waitForTimeout(300);
    await p.click('[data-terms="q-' + R.ids.sh + '"] [data-reasonok]'); await p.waitForTimeout(400);
    const tick = await p.evaluate(n => { const s = OV.app.state, q = OV.calc.rawAll(s).filter(y => y.number === n)[0], t = OV.calc.quoteTerms(s, q); return { pol: s.blocks.policies.items[0].terms.reason.st, q: t.reason.st, own: !!(q.terms && q.terms.reason) }; }, LV.CP.reduced);
    ok(tick.pol === 'confirmed' && tick.q === 'confirmed' && !tick.own, '(1) Reason checked under a quote ticks the POLICY\'s reason; both quotes follow (nothing saved on the quote): ' + JSON.stringify(tick));
    pd = await pdfText(); pt = await presTerms(R.ids.sh);
    ok((pd.match(/back operation/g) || []).length >= 3 && /from the policy's underwriting reason/.test(pd), '(1) PDF: once ticked, printed under the policy and both quotes (' + (pd.match(/back operation/g) || []).length + ' times)');
    ok(/back operation/.test(pt), '(1) Presentation: once ticked, in the quote\'s Loadings and exclusions box');
    } catch (e) { ok(false, '(1) ran to the end: ' + String(e).slice(0, 200)); }
    await ctx.close();
    /* ---- (2) one quote size ---- */
    for (const vp of [{ width: 1280, height: 720 }, { width: 1600, height: 900 }]) {
      const c2 = await b.newContext({ viewport: vp, deviceScaleFactor: 1 }), q2 = await c2.newPage(); q2.on('pageerror', e => errs.push(String(e))); q2.on('dialog', d => d.accept());
      await q2.goto(addr + 'overview.html'); await q2.waitForTimeout(900); if (await q2.$('#restoreDraft')) await q2.click('#restoreNew');
      await q2.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(s0)); await q2.waitForTimeout(400);
      const look = () => q2.evaluate(() => { const sl = document.querySelector('#pSlide'), m = /scale\(([\d.]+)\)/.exec(sl.style.transform || ''), sc = m ? +m[1] : 1;
        const rows = [...sl.querySelectorAll('.ptbl.std tbody tr')].filter(r => !/\btot\b/.test(r.className)), td = rows[0] && rows[0].querySelector('td'), h = sl.querySelector('.hcard .htitle');
        return { sc, rows: rows.length, rowH: rows[0] ? Math.round(rows[0].getBoundingClientRect().height * 10) / 10 : 0, font: td ? Math.round(parseFloat(getComputedStyle(td).fontSize) * sc * 100) / 100 : 0, head: h ? Math.round(h.getBoundingClientRect().height * 10) / 10 : 0, headFont: h ? Math.round(parseFloat(getComputedStyle(h).fontSize) * sc * 100) / 100 : 0, title: h ? h.textContent : '' }; });
      await q2.evaluate(async () => { OV.present.open(); await new Promise(z => setTimeout(z, 300)); });
      const open = async num => { await q2.evaluate(async num => { const st = OV.app.state, q = OV.calc.rawAll(st).filter(x => x.number === num)[0]; const b = OV.schema.blockOfQuote[q.kind]; OV.present.go(b, 0); await new Promise(z => setTimeout(z, 300)); const t = [...document.querySelectorAll('#pSlide [data-svtab]')].filter(x => x.getAttribute('data-svtab') === q.id)[0]; if (t && !t.classList.contains('on')) { t.click(); await new Promise(z => setTimeout(z, 300)); } }, num); await q2.waitForTimeout(300); return look(); };
      const a = await open(LV.CP.shortfall), r2 = await open(LV.CP.reduced);
      const tag = vp.width + 'x' + vp.height;
      ok(a.rows >= 9 && r2.rows >= 6 && a.rows > r2.rows, tag + ': the 9-line and the 6-line quote are both drawn (' + a.rows + ' / ' + r2.rows + ' rows)');
      ok(Math.abs(a.sc - r2.sc) < 0.001, tag + ': ONE scale for both quote slides (' + a.sc + ' / ' + r2.sc + ')');
      ok(Math.abs(a.rowH - r2.rowH) <= 0.2 && Math.abs(a.font - r2.font) <= 0.05, tag + ': equal row height and table font (' + a.rowH + '/' + r2.rowH + ' px, ' + a.font + '/' + r2.font + ' px)');
      ok(Math.abs(a.headFont - r2.headFont) <= 0.05 && a.headFont > 0, tag + ': equal heading size (' + a.headFont + ' / ' + r2.headFont + ' px)');
      const st2 = await q2.evaluate(() => { const sl = document.querySelector('#pSlide'), stg = document.querySelector('#pStage'); return { bottom: sl.getBoundingClientRect().bottom, stage: stg.getBoundingClientRect().bottom, scroll: stg.classList.contains('pscroll'), measure: !!document.querySelector('[data-measure]') }; });
      ok((st2.bottom <= st2.stage + 1 || st2.scroll) && !st2.measure, tag + ': the shorter quote leaves space below inside the screen, or (Studio 3.10.55, rule 51) scrolls down whole; nothing left over from the measuring');
      await c2.close();
    }
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
