/* Client Overview Studio 3.10.49, the six items ADDED by WR Skills Fixes 1 (Paul's yes 15/12 16:44), over a NEW-BUSINESS counter offer of the INVENTED client Lena Voss (every name, bank and figure invented):
   (2) the Presentation's New policy quotes give the signed quote, the counter offer and a reduced counter offer ONE TAB EACH ('Signed quote', 'Counter offer (COL)', 'Reduced COL'), the live one open first, each with its
       'Compared with what you have now' and 'Counter offer terms' sub-tabs; the heading reads 'Counter offer (COL)' on the Studio, the PDF and the Presentation;
   (3) no amber 'Compared with the signed quote CP ...' block on the Studio, the PDF or the Presentation (the card's What changed box, the premium line and the terms stay);
   (5) every need name, description and bank stays inside its own cell: each text box of every cell of the card tables is measured at 1366 and 1600 wide, on the Studio and in the Presentation.
   Every check of items 2, 3 and 5 fails on 3.10.48. */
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
const SIGNED = '130000020', REV = '130000021', RED = '130000022';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const STORE = L('debt', { label: 'Debt', debt: 'Combined: Pine Stores Group / Cedar card, Birchwood, Maple Outfitters and Elmtree Optical', bank: 'Pine Stores Group', term: '60 months', life: { lump: 50000, monthly: 1476 }, lsd: { lump: 50000, monthly: 1476 }, ip: { monthly: 1476 } });
const HOUSE = L('debt', { label: 'Debt', debt: 'House - freestanding house, Oakdale Heights, Riverbend', bank: 'Larch Mutual Bank', term: '240 months', life: { lump: 900000, monthly: 9100 }, lsd: { lump: 900000, monthly: 9100 }, ip: { monthly: 9100 } });
const HH = L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 800000, monthly: 6000 }, lsd: { lump: 800000, monthly: 6000 }, ip: { monthly: 25000 }, waiting: '3 months' });
const clone = x => JSON.parse(JSON.stringify(x));
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 2300, revPremium: 2511.84, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 15, exclusions: [] }], exclusions: [] };
function build(withReduced) {
  const s = LV.build(OVn);
  Object.keys(s.blocks).forEach(k => { const bl = s.blocks[k]; if (bl && Array.isArray(bl.quotes)) bl.quotes = []; });          // a new-business client: no servicing quotes
  const root = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 2300, lines: clone([HH, STORE, HOUSE]) }, 'BrightRock - Reduced Quote - ' + SIGNED + ' - R2300.00 - 25.11.26 - (L Voss).pdf').quote;
  root.status = 'accepted'; root.uw = 'loadings'; root.signedDate = '28/11/2026';
  docs.applyCounterLetter(s, root, LETTER, 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf');
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 2511.81, lines: clone([HOUSE, STORE, HH]) }, 'BR COL Quote - ' + REV + ' - R2511.81 - 10.12.26 - (L Voss).pdf', { counterOf: root.id });
  if (withReduced) { const col = calc.counterOffers(s, root)[0], rl = clone([HOUSE, STORE, HH]); rl[2].life = { lump: 600000, monthly: 4500 };
    docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: RED, date: '12/12/2026', premium: 2200, lines: rl }, 'BR Reduced COL Quote - ' + RED + ' - R2200.00 - 12.12.26 - (L Voss).pdf', { counterOf: root.id, reducedFrom: col.id }); }
  { const pl = s.blocks.policies.items[0].lines.filter(l => l.type === 'debt')[0]; if (pl) { pl.debt = HOUSE.debt; pl.bank = HOUSE.bank; } }          // the policy card's debt too
  check.settleAll(s);
  return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
/* every text box (each element and each text run) inside each cell of the card tables: how far it reaches past its cell's right edge */
const MEASURE = sel => {
  const out = [];
  document.querySelectorAll(sel).forEach(td => {
    if (!td.getClientRects().length) return;
    const r = td.getBoundingClientRect(), w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); [...rg.getClientRects()].forEach(b => { if (b.width && b.right > r.right + 1) out.push({ t: n.textContent.trim().slice(0, 50), over: Math.round(b.right - r.right) }); }); }
    td.querySelectorAll('*').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.right > r.right + 1 && e.textContent.trim()) out.push({ t: e.textContent.trim().slice(0, 50), over: Math.round(b.right - r.right), el: e.tagName + '.' + e.className, in: ((td.closest('article') || {}).className || '') + ' td ' + Math.round(r.width) + ' ' + td.className }); });
  });
  return out;
};
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    for (const W of [[1366, 768], [1600, 900]]) {
      const ctx = await b.newContext({ viewport: { width: W[0], height: W[1] }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
      await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
      await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 15.12.26.json'), json(build(W[0] === 1600))); await p.waitForTimeout(400);
      await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
      const pol = await p.evaluate(m => { const f = new Function('return (' + m + ')')(); return { over: f('#main table.pcards tbody.plines td.need, #main table.pcards tbody.plines td:nth-child(2)'), cells: document.querySelectorAll('#main table.pcards tbody.plines td.need').length }; }, MEASURE.toString());
      await p.evaluate(() => { OV.app.go('reduced'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(400);
      const st = await p.evaluate(m => { const f = new Function('return (' + m + ')')(); return { over: f('#main table.ovt.lines td.need'), cells: document.querySelectorAll('#main table.ovt.lines td.need').length, col: !!document.querySelector('#main .colline'), changed: !!document.querySelector('#main .cochanged'),
        chips: [...document.querySelectorAll('#main article.qcard .kchip')].map(x => x.textContent.trim()), heads: [...document.querySelectorAll('#main article.qcard h3')].map(x => x.textContent.trim()) }; }, MEASURE.toString());
      const tag = W[0] + 'x' + W[1];
      ok(pol.cells >= 3 && pol.over.length === 0, tag + ' Studio (5): the policy card: every need name, description and bank stays inside its own cell (' + pol.cells + ' need cells): ' + JSON.stringify(pol.over.slice(0, 4)));
      ok(st.cells >= 6 && st.over.length === 0, tag + ' Studio (5): the quote cards: every need name, description and bank stays inside its own cell (' + st.cells + ' need cells): ' + JSON.stringify(st.over.slice(0, 4)));
      ok(!st.col && st.changed, tag + ' Studio (3): no amber \'Compared with the signed quote\' block; the What changed box stays');
      ok(st.chips.includes('Counter offer (COL)') && st.heads.some(h => /Counter offer \(COL\) CP 130000021/.test(h)), tag + ' Studio (2): the chip and the heading read Counter offer (COL): ' + JSON.stringify([st.chips, st.heads.map(h => h.slice(0, 70))]));
      ok(st.heads.some(h => /R2,511\.81/.test(h)) && !st.heads.some(h => /R2,511\.84/.test(h)), tag + ' Studio (1): the counter offer\'s heading carries the revised quote\'s own premium R2,511.81');
      if (W[0] === 1366) {
        const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
        ok(!/Compared with the signed quote/.test(pdf) && /Counter offer \(COL\) CP 130000021/.test(pdf) && /Premium: before R\s?2,300\.00 p\.m\./.test(pdf), 'PDF (2, 3): the heading reads Counter offer (COL), the premium before / after stays, no amber block');
      }
      /* the Presentation */
      await p.evaluate(async () => { OV.present.open(); OV.present.go('reduced'); await new Promise(z => setTimeout(z, 600)); });
      const look = () => p.evaluate(m => { const f = new Function('return (' + m + ')')(), sl = document.querySelector('#pSlide');
        return { tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => ({ id: x.getAttribute('data-svtab'), t: x.textContent.trim(), on: x.classList.contains('on') })), chains: [...sl.querySelectorAll('.pchain')].length,
          subs: [...sl.querySelectorAll('.psubs .psub')].map(x => x.textContent.trim()), line: !!sl.querySelector('.pcolline'), prem: !!sl.querySelector('.cprem'), head: ((sl.querySelector('.hcard') || {}).innerText || '').replace(/\s+/g, ' '),
          over: f('#pSlide table.ptbl td'), sc: +((/scale\(([\d.]+)\)/.exec(sl.style.transform || '') || [])[1] || 0), wide: sl.getBoundingClientRect().width / document.querySelector('#pStage').clientWidth }; }, MEASURE.toString());
      let r = await look();
      const want = W[0] === 1600 ? ['Signed quote', 'Counter offer (COL)', 'Reduced COL'] : ['Signed quote', 'Counter offer (COL)'];
      ok(r.tabs.length === want.length && want.every((w, i) => r.tabs[i].t.indexOf(w) === 0), tag + ' Presentation (2): one tab per quote of the chain: ' + JSON.stringify(r.tabs.map(x => x.t)));
      ok(r.tabs.length && r.tabs[r.tabs.length - 1].on && r.chains === 1, tag + ' Presentation (2): the live one is open first, one quote per slide (never stacked): ' + JSON.stringify([r.tabs.map(x => x.on), r.chains]));
      if (W[0] === 1366) {
        ok(/Counter offer \(COL\)/.test(r.head) && r.prem && !r.line, tag + ' Presentation (2, 3): the COL tab: heading Counter offer (COL), the premium line, no amber Compared with the signed quote block: ' + r.head.slice(0, 80));
        ok(r.subs.includes('Compared with what you have now') && r.subs.includes('Counter offer terms'), tag + ' Presentation (2): the COL tab has both sub-tabs: ' + r.subs.join(' | '));
        ok(r.wide >= 0.95 && r.sc >= 1, tag + ' Presentation (2): under the 3.10.49 sizing (95% of the width): ' + [r.wide.toFixed(3), r.sc]);
        ok(r.over.length === 0, tag + ' Presentation (5): every text box inside its cell: ' + JSON.stringify(r.over.slice(0, 4)));
        await p.click('#pSlide [data-svtab="' + r.tabs[0].id + '"]'); await p.waitForTimeout(400); r = await look();
        ok(r.tabs[0].on && r.chains === 1 && /signed/i.test(r.head) && r.subs.includes('Counter offer terms') && r.subs.includes('Compared with what you have now'), tag + ' Presentation (2): the Signed quote tab, with its own sub-tabs: ' + r.subs.join(' | ') + ' / ' + r.head.slice(0, 120));
        ok(r.over.length === 0, tag + ' Presentation (5): the signed quote\'s cells too: ' + JSON.stringify(r.over.slice(0, 4)));
      } else {
        ok(r.over.length === 0, tag + ' Presentation (5): every text box inside its cell (Reduced COL tab): ' + JSON.stringify(r.over.slice(0, 4)));
        const sub = [...r.subs]; ok(sub.includes('Cover difference'), tag + ' Presentation (2): the Reduced COL tab keeps its Cover difference sub-tab: ' + sub.join(' | '));
      }
      await ctx.close();
    }
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
