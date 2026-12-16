/* Client Overview Studio 3.10.55 (rule 51, Paul 16/12 17:21): ONE QUOTE = ONE SCREEN in the Presentation (invented client Lena Voss from the fixture, every number and figure invented). A servicing reduced quote of
   5 need lines (household, two child care, death-related, additional expense) and one of 9 lines, at 1280x720, 1600x900 and 2560x1080: no 'Lines' sub-tab, every line and the three total rows (Total covers,
   Total income protected, Monthly premium) on one slide, the slide scrolls when it is taller than the screen and the totals are reached by scrolling; the one width-fit scale stays (the same scale as a page that
   is not a quote). ADDED (Paul 16/12 17:33, 'the entire presentation'): the client's current policy with 6 and 9 lines, on its own tab and on All policies, at the same three sizes: no 'Lines' sub-tab anywhere,
   every line reached by scrolling; the All policies list keeps its own sub-tabs. Fails on 3.10.54 (its quotes were split into 'Lines 1-4' / 'Lines 5', the policy into 'Lines 1-5' / 'Lines 6'). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { store, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const L = (type, o) => store.newLine(type, Object.assign({ label: '', term: 'To age 65', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o));
const five = () => [
  L('household', { label: 'Household needs', life: { lump: 800000, monthly: 6100 }, lsd: { lump: 800000, monthly: 6100 }, ip: { monthly: 27000 }, waiting: '3 months' }),
  L('child', { label: 'Child care - first child', term: 'To age 21', life: { lump: 310000, monthly: 2400 }, lsd: { lump: 310000, monthly: 2400 }, ip: 'N/A' }),
  L('child', { label: 'Child care - second child', term: 'To age 21', life: { lump: 340000, monthly: 2600 }, lsd: { lump: 340000, monthly: 2600 }, ip: 'N/A' }),
  L('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump: 1700000, monthly: 0 }, lsd: 'N/A', ip: 'N/A' }),
  L('dread', { label: 'Additional expense needs (dread)', sev: { lump: 450000 }, life: 'N/A', lsd: 'N/A', ip: 'N/A', waiting: 'N/A' })];
const nine = () => five().concat([
  L('child', { label: 'Child care - third child', term: 'To age 21', life: { lump: 290000, monthly: 2200 }, lsd: { lump: 290000, monthly: 2200 }, ip: 'N/A' }),
  L('debt', { label: 'Debt', debt: 'Home loan', term: '240 months', life: { lump: 1100000, monthly: 10800 }, lsd: { lump: 1100000, monthly: 10800 }, ip: { monthly: 10800 }, abi: 0 }),
  L('debt', { label: 'Debt', debt: 'Vehicle finance', term: '60 months', life: { lump: 260000, monthly: 5300 }, lsd: { lump: 260000, monthly: 5300 }, ip: { monthly: 5300 }, abi: 0 }),
  L('household', { label: 'Household needs - spouse', life: { lump: 400000, monthly: 3100 }, lsd: { lump: 400000, monthly: 3100 }, ip: { monthly: 9000 }, waiting: '3 months' })]);
const six = () => five().concat([L('debt', { label: 'Debt', debt: 'Home loan', term: '240 months', life: { lump: 1100000, monthly: 10800 }, lsd: { lump: 1100000, monthly: 10800 }, ip: { monthly: 10800 }, abi: 0 })]);
function policyClient(n) {
  const s = LV.build(OVn);
  ['svShortfall', 'svReduced', 'svIncrease'].forEach(k => { if (s.blocks[k]) s.blocks[k].quotes = []; });
  const pol = s.blocks.policies.items[0]; pol.lines = n === 9 ? nine() : six(); pol.premium = n === 9 ? 2894.10 : 2071.65;
  check.settleAll(s); return s;
}
function client(n) {
  const s = LV.build(OVn);
  ['svShortfall', 'svIncrease'].forEach(k => { if (s.blocks[k]) s.blocks[k].quotes = []; });
  const q = s.blocks.svReduced.quotes[0]; q.lines = n === 9 ? nine() : five(); q.premium = n === 9 ? 3187.45 : 2216.35;
  s.blocks.svReduced.quotes = [q]; check.settleAll(s); return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const errs = [];
  try {
    for (const n of [5, 9]) for (const [w, h] of [[1280, 720], [1600, 900], [2560, 1080]]) {
      const tag = n + ' lines at ' + w + 'x' + h;
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(client(n))); await p.waitForTimeout(400);
      const r = await p.evaluate(async () => {
        const wait = ms => new Promise(z => setTimeout(z, ms)), vis = el => !!el.getClientRects().length;
        OV.present.open(); await wait(400); OV.present.go('svReduced'); await wait(600);
        const st = document.querySelector('#pStage'), sl = document.querySelector('#pSlide');
        const sc = +((/scale\(([\d.]+)\)/.exec(sl.style.transform) || [])[1] || 1);
        const subs = [...sl.querySelectorAll('[data-act="ppg"]')].map(x => x.textContent);
        const tb = sl.querySelector('table.std'), rows = tb ? [...tb.tBodies[0].rows] : [];
        const hidden = rows.filter(x => !vis(x)).length, txt = tb ? tb.innerText : '';
        const lines = rows.filter(x => vis(x) && /^(Household|Child care|Death|Additional|Debt)/.test((x.cells[0] || {}).innerText || '')).length;
        const tot = ['Total covers', 'Total income protected', 'Monthly premium'].filter(t => txt.indexOf(t) >= 0);
        const prem = [...sl.querySelectorAll('tr[data-keys="total-premium"]')].filter(vis)[0];
        const tall = sl.getBoundingClientRect().height > st.clientHeight + 1, oy = getComputedStyle(st).overflowY;
        const pb = prem ? prem.getBoundingClientRect().bottom - st.getBoundingClientRect().bottom : null;
        st.scrollTop = st.scrollHeight; await wait(100);
        const pa = prem ? prem.getBoundingClientRect().bottom - st.getBoundingClientRect().bottom : null, scrolled = st.scrollTop;
        document.querySelector('#pTabs [data-tab="policies"]').click(); await wait(400);
        const sc2 = +((/scale\(([\d.]+)\)/.exec(sl.style.transform) || [])[1] || 1), top2 = st.scrollTop;
        return { sc, sc2, subs, hidden, lines, tot, tall, oy, pb, pa, scrolled, top2, sw: st.clientWidth, w: sl.getBoundingClientRect().width };
      });
      ok(!r.subs.some(x => /^Lines/.test(x)) && r.hidden === 0, tag + ': no Lines sub-tab, no row of the quote hidden: [' + r.subs.join(', ') + '] hidden ' + r.hidden);
      ok(r.lines === n && r.tot.length === 3, tag + ': every line (' + r.lines + ') and the three total rows on one slide: ' + r.tot.join(', '));
      ok(!r.tall || (r.oy === 'auto' && r.scrolled > 0 && r.pa <= 1), tag + ': taller than the screen = the slide scrolls and the Monthly premium is reached (tall ' + r.tall + ', ' + r.oy + ', scrolled ' + r.scrolled + ', premium bottom ' + Math.round(r.pb) + ' -> ' + Math.round(r.pa) + ')');
      ok(Math.abs(r.sc - r.sc2) < 1e-6 && (w >= 2560 || r.w >= 0.95 * r.sw - 0.5), tag + ': the one width-fit scale, the same as a page that is not a quote (' + r.sc + ' / ' + r.sc2 + ', ' + Math.round(r.w / r.sw * 100) + '%)');
      ok(r.top2 === 0, tag + ': another tab opens at its top');
      if (n === 9 && w === 1280) ok(r.tall, tag + ': (the 9-line quote is taller than this screen, so the scroll is really tested)');
      await ctx.close();
    }
    for (const n of [6, 9]) for (const [w, h] of [[1280, 720], [1600, 900], [2560, 1080]]) {
      const tag = 'policy of ' + n + ' lines at ' + w + 'x' + h;
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(policyClient(n))); await p.waitForTimeout(400);
      const r = await p.evaluate(async () => {
        const wait = ms => new Promise(z => setTimeout(z, ms)), vis = el => !!el.getClientRects().length;
        OV.present.open(); await wait(400); OV.present.go('policies', 0, 0); await wait(600);
        const st = document.querySelector('#pStage'), sl = document.querySelector('#pSlide');
        const one = () => { const tb = sl.querySelector('table.std'), rows = tb ? [...tb.tBodies[0].rows] : [];
          return { subs: [...sl.querySelectorAll('[data-act="ppg"]')].map(x => x.textContent), hidden: rows.filter(x => !vis(x)).length, lines: rows.filter(x => vis(x) && /^(Household|Child care|Death|Additional|Debt)/.test((x.cells[0] || {}).innerText || '')).length,
            prem: rows.filter(vis).pop() }; };          // the table's last row (a policy's premium is in its heading card)
        const a = one(), tall = sl.getBoundingClientRect().height > st.clientHeight + 1, oy = getComputedStyle(st).overflowY;
        st.scrollTop = st.scrollHeight; await wait(100);
        const pa = a.prem ? a.prem.getBoundingClientRect().bottom - st.getBoundingClientRect().bottom : 99;
        OV.present.go('policies', 0, null); await wait(500);
        const allSubs = [...sl.querySelectorAll('[data-act="ppg"]')].map(x => x.textContent), lineSubs = [];
        for (let j = 0; j < allSubs.length; j++) { sl.querySelector('[data-act="ppg"][data-pg="' + j + '"]').click(); await wait(120); const tbs = [...sl.querySelectorAll('table.std')].filter(vis); tbs.forEach(tb => { if ([...tb.tBodies[0].rows].some(x => !vis(x))) lineSubs.push(allSubs[j]); }); }
        return { subs: a.subs, hidden: a.hidden, lines: a.lines, prem: !!a.prem, tall, oy, pa, allSubs, lineSubs };
      });
      ok(!r.subs.some(x => /^(Lines|Rows)/.test(x)) && r.hidden === 0 && r.lines === n && r.prem, tag + ': its own tab: no Lines sub-tab, every line (' + r.lines + ') on one slide: [' + r.subs.join(', ') + '] hidden ' + r.hidden);
      ok(!r.tall || (r.oy === 'auto' && r.pa <= 1), tag + ': taller than the screen = it scrolls and the premium is reached (tall ' + r.tall + ', ' + r.oy + ', ' + Math.round(r.pa) + ')');
      ok(!r.allSubs.some(x => /^(Lines|Rows)/.test(x)) && r.lineSubs.length === 0, tag + ': All policies: no Lines sub-tab, no policy table cut into lines (its sub-tabs: ' + r.allSubs.join(', ') + ')');
      if (n === 9 && w === 1280) ok(r.tall, tag + ': (taller than this screen, so the scroll is really tested)');
      await ctx.close();
    }
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
