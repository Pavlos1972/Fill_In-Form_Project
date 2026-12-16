/* Client Overview Studio 3.10.49 (WR Skills Fixes 1, Paul's yes 15/12 14:19, his choice B; answer A: the 1.5 cap stays): ONE SIZING STANDARD FOR THE PRESENTATION, over the INVENTED client Lena Voss
   (tests/fixtures/lena-voss.js) with SIX invented BrightRock policies and an approved client sentence on each (so the page has an 'In short' list):
   (1) every page fills the width: at 1280x720 and 1600x900 (Key points off) every page of every tab is at least 95% of the screen's width; at 2560x1080 every page is drawn exactly at the 1.5 cap, centred;
   (2) a page taller than the screen is split into its own sub-tabs, never shrunk and never scrolled: nothing is drawn below the screen's bottom; the policies page gets 'Policies a-b' pages (whole rows,
       the heading row on each, every policy exactly once), 'Total covers' and 'In short';
   (3) one size per Presentation: the heading and the table text are the same size on every page (Key points on and off);
   (4) the tables' own markup is never touched (the goldens): nothing inside a table is hidden by a style of its own; a cell spanning lines is drawn again on the next page;
   (5) a click on a sub-tab and the arrow keys move through the pages. Every check fails on 3.10.48.
   RETEST FIXES (WR Skills Fixes 1, Paul's yes 15/12 15:29), on the same client WITHOUT servicing quotes (the retest's real client had none), each failing on e024f7d:
   (6) the Key points switch sits in the top bar on EVERY tab and starts OFF; no space is kept for the column while it does not show (95% of the width at 1280x720 and 1600x900);
   (7) on a wide, short screen (2576x1076, Paul's) the policies page gives at most 2 policy sub-tabs of at least 3 policy rows each, plus Total covers: the one scale comes down just enough, never below 1.0,
       the same on every page. The 2560x1080 'exactly 1.5' check of answer A gives way to (7) where 3 rows do not fit at the cap. */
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
const s0 = LV.build(OVn), P = s0.blocks.policies.items;
for (let k = 1; k < 6; k++) { const c = JSON.parse(JSON.stringify(P[0])); c.id = 'pp' + k; c.policyNo = '1219000' + (10 + k); P.push(c); }
P.forEach((x, i) => { x.clientText = 'Invented sentence ' + (i + 1) + ': your cover pays out on death, disability and severe illness.'; x.clientTextApproved = true; });
check.settleAll(s0);
const s1 = JSON.parse(JSON.stringify(s0)); ['svShortfall', 'svReduced', 'svIncrease'].forEach(k => { if (s1.blocks[k]) s1.blocks[k].quotes = []; });          // the retest's shape: no servicing quotes, so no quote page anywhere
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
/* every tab, every page: the scale, the width used, the bottom, the sizes, what is shown */
const walk = async p => p.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), out = [], st = document.querySelector('#pStage'), sl = document.querySelector('#pSlide');
  const tabs = [...document.querySelectorAll('#pTabs [data-tab]')].filter(b => !b.disabled).map(b => b.getAttribute('data-tab'));
  for (const t of tabs) {
    document.querySelector('#pTabs [data-tab="' + t + '"]').click(); await wait(350);
    const names = [...sl.querySelectorAll('[data-act="ppg"]')].map(x => x.textContent);
    for (let j = 0; j < Math.max(1, names.length); j++) {
      if (names.length) { sl.querySelector('[data-act="ppg"][data-pg="' + j + '"]').click(); await wait(150); }
      const m = /scale\(([\d.]+)\)/.exec(sl.style.transform || ''), sc = m ? +m[1] : 1, rc = sl.getBoundingClientRect(), sr = st.getBoundingClientRect();
      const vis = el => !!el.getClientRects().length, h = sl.querySelector('.phead h2.ptitle');          // the page's own heading (the front page has none: it is the menu)
      const td = [...sl.querySelectorAll('.ptbl td')].filter(vis)[0];
      const pols = [...sl.querySelectorAll('table.pols:not(.totcov) tbody tr')].filter(r => vis(r) && /BrightRock \d+/.test(r.textContent) && !/Total/.test(r.textContent)).map(r => (/BrightRock (\d+)/.exec(r.textContent) || [])[1]);
      const swb = document.querySelector('#pres .pbar .pswitch[data-act="keys"]');
      out.push({ t, pg: names[j] || '', n: names.length, sc, sw0: !!(swb && swb.getClientRects().length), swOff: !!(swb && swb.getAttribute('aria-checked') === 'false' && !swb.classList.contains('on')), swN: document.querySelectorAll('#pres .pswitch').length, panel: document.querySelector('#pMain').classList.contains('haspanel'), w: rc.width, sw: sr.width, cw: st.clientWidth, q: st.classList.contains('pscroll'), left: rc.left - sr.left, right: sr.right - rc.right, bottom: Math.round(rc.bottom - sr.bottom), head: h ? parseFloat(getComputedStyle(h).fontSize) * sc : null, td: td ? parseFloat(getComputedStyle(td).fontSize) * sc : null,
        pols, theads: [...sl.querySelectorAll('table.pols:not(.totcov) thead')].filter(vis).length, totcov: [...sl.querySelectorAll('table.totcov')].filter(vis).length, inshort: [...sl.querySelectorAll('.inshortl')].filter(vis).length,
        hiddenInTable: sl.querySelectorAll('table [data-pghid], table[data-pghid]').length + [...sl.querySelectorAll('.ptbl')].filter(t => /data-pgcol|data-pghid/.test(t.outerHTML)).length });
    }
  }
  return out;
});
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const open = async (w, h, keys, st) => {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 04.12.26.json'), json(st || s0)); await p.waitForTimeout(400);
      await p.evaluate(async () => { OV.present.open(); await new Promise(z => setTimeout(z, 400)); });
      if (keys) await p.evaluate(async () => { const k = document.querySelector('#pres .pswitch[data-act="keys"]:not(.on)'); if (k) { k.click(); await new Promise(z => setTimeout(z, 700)); } });          // Key points start off (6): switched on only where a check asks for it
      return { ctx, p };
    };
    const SIZES = [[1280, 720], [1600, 900], [2560, 1080], [2576, 1076]];
    for (const [w, h] of SIZES) {
      const { ctx, p } = await open(w, h, false, s1);
      const R = await walk(p), tag = w + 'x' + h;
      ok(R.length >= 5, tag + ': pages walked: ' + R.map(r => r.t + (r.pg ? '[' + r.pg + ']' : '')).join(', '));
      ok(R.every(r => r.sw0 && r.swOff && r.swN === 1 && !r.panel), '(6) ' + tag + ': the Key points switch in the top bar on every tab, off, one switch, no column: ' + R.filter(r => !(r.sw0 && r.swOff && r.swN === 1 && !r.panel)).map(r => r.t + JSON.stringify([r.sw0, r.swOff, r.swN, r.panel])).join(' '));
      if (w < 2560) ok(R.every(r => r.w >= 0.95 * r.sw - 0.5), '(1)(6) ' + tag + ': every page uses at least 95% of the width (no space kept for a column that does not show): ' + R.map(r => Math.round(r.w / r.sw * 100) + '%').join(' '));
      else {
        ok(R.every(r => r.sc >= 1 - 1e-6 && r.sc <= 1.5 + 1e-6 && Math.abs(r.left - r.right) <= 1.5), '(1)(7) ' + tag + ': every page between 1.0 and the 1.5 cap, centred: ' + R.map(r => r.sc + '/' + Math.round(r.left) + '-' + Math.round(r.right)).join(' '));
        const PS = R.filter(r => r.t === 'policies' && r.pols.length);
        ok(PS.length >= 1 && PS.length <= 2 && PS.every(r => r.pols.length >= 3), '(7) ' + tag + ': at most 2 policy sub-tabs, at least 3 policy rows each: ' + PS.map(r => r.pg + '=' + r.pols.length).join(' | '));
        ok(R.some(r => r.t === 'policies' && /Total covers/.test(r.pg)), '(7) ' + tag + ': plus Total covers');
      }
      ok(R.every(r => r.bottom <= 0 || r.q), '(2) ' + tag + ': nothing is drawn below the screen (no shrinking, no scrolling; a quote scrolls down, rule 51): ' + R.map(r => r.bottom).join(' '));
      ok(new Set(R.map(r => r.sc)).size === 1 && R.every(r => r.sc >= (w < 2560 ? Math.min(1.5, 1 / 1240 * R[0].cw) : 1) - 1e-4), '(3) ' + tag + ': one scale on every page, never below the width fit (wide screens: never below 1.0): ' + [...new Set(R.map(r => r.sc))].join(' '));
      const heads = R.filter(r => r.head).map(r => r.head.toFixed(2)), tds = R.filter(r => r.td).map(r => r.td.toFixed(2));
      ok(new Set(heads).size === 1 && new Set(tds).size === 1, '(3) ' + tag + ': the heading and the table text one size on every page: ' + [...new Set(heads)].join(' ') + ' / ' + [...new Set(tds)].join(' '));
      const PP = R.filter(r => r.t === 'policies'), seen = [].concat(...PP.map(r => r.pols));
      ok(PP.length >= 2 && PP.some(r => /^Policies \d+-\d+$/.test(r.pg)) && PP.some(r => r.pg === 'Total covers' || /Total covers/.test(r.pg)) && PP.some(r => /In short/.test(r.pg)), '(2) ' + tag + ': the policies page splits into its own sub-tabs: ' + PP.map(r => r.pg).join(' | '));
      ok(seen.length === 6 && new Set(seen).size === 6, '(2) ' + tag + ': every policy exactly once across the pages (whole rows): ' + seen.join(' '));
      ok(PP.filter(r => r.pols.length).every(r => r.theads === 1), '(2) ' + tag + ': the heading row on every Policies page');
      ok(PP.filter(r => r.totcov).length === 1 && PP.filter(r => r.inshort).length === 1, '(2) ' + tag + ': Total covers and In short each on one page');
      ok(R.every(r => r.hiddenInTable === 0), '(4) ' + tag + ': nothing inside a table hidden by a style of its own (the goldens\' markup untouched)');
      if (w === 1280) {
        await ctx.close(); const o2 = await open(w, h, false, s0); const p2 = o2.p;
        /* (4) the servicing quote: a cell spanning lines (the premium) drawn again at the top of its next page */
        const sv = await p2.evaluate(async () => { const wait = ms => new Promise(z => setTimeout(z, ms)), sl = document.querySelector('#pSlide'); document.querySelector('#pTabs [data-tab="servicing"]').click(); await wait(350);
          const n = sl.querySelectorAll('[data-act="ppg"]').length; if (n < 2) return { n }; sl.querySelector('[data-act="ppg"][data-pg="1"]').click(); await wait(150);
          const k = [...sl.querySelectorAll('td[data-pgclone]')].filter(x => x.getClientRects().length); return { n, clones: k.length, text: k.map(x => x.textContent.trim()).join(' | ') }; });
        ok(sv.n < 2 || (sv.clones >= 1 && /R[\d,]+\.\d\d/.test(sv.text)), '(4) the servicing quote\'s spanning premium cell is drawn again on its next page: ' + JSON.stringify(sv));
        /* (5) a click and the arrow keys */
        const nav = await p2.evaluate(async () => { const wait = ms => new Promise(z => setTimeout(z, ms)), sl = document.querySelector('#pSlide'), on = () => (sl.querySelector('[data-act="ppg"].on') || {}).textContent;
          document.querySelector('#pTabs [data-tab="policies"]').click(); await wait(350); const a = on();
          sl.querySelector('[data-act="ppg"][data-pg="1"]').click(); await wait(150); const bb = on();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await wait(200); const c = on();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); await wait(200); const d = on();
          return { a, bb, c, d, tab: document.querySelector('#pTabs .ptab.on').getAttribute('data-tab') }; });
        ok(nav.a && nav.bb && nav.a !== nav.bb && nav.c !== nav.bb && nav.d === nav.bb && nav.tab === 'policies', '(5) a click and the arrow keys move through the pages: ' + JSON.stringify(nav));
        await o2.ctx.close(); continue;
      }
      await ctx.close();
    }
    /* (3)(6) Key points switched on: the pages with no column keep the one size; a page that shows the column is drawn beside it (the only exception); nothing below the screen */
    { const { ctx, p } = await open(1280, 720, true); const R = await walk(p), off = R.filter(r => !r.panel), on = R.filter(r => r.panel);
      ok(on.length >= 1 && new Set(off.map(r => r.sc)).size === 1 && on.every(r => r.sc < off[0].sc) && R.every(r => r.bottom <= 0 || r.q), '(3)(6) 1280x720, Key points on: one scale on the pages without the column, smaller beside it, nothing below the screen: ' + [...new Set(off.map(r => r.sc))].join(' ') + ' | ' + [...new Set(on.map(r => r.sc))].join(' ') + ' / ' + R.map(r => r.bottom).join(' '));
      await ctx.close(); }
    ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } catch (e) { ok(false, 'the run: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
