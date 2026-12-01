/* Client Overview Studio 2.6 (1 December, the Overview framework rulebook, step 2: the menu and the rename): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   The menu: Where you are now (Current personal risk policies; Your last needs analysis while the FNA is Background), This review (one entry for the policy with a servicing quote; New policies),
   Investments & goals; the pages of This review; the block entries folded. Screenshot (deviceScaleFactor 2): r26-menu. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    S.blocks.policies.items.push(Object.assign(OV.store.newItem ? OV.store.newItem('policy') : {}, { id: 'p1', insurer: 'BrightRock', policyNo: '700000001', product: 'Personal Covers', premium: 4850, lines: [], removed: false, st: 'verify', by: 'person' }));
    const add = (k, n, d, x) => { const q = OV.store.addQuote(S, k); q.number = n; q.date = d; q.premium = 1000; Object.assign(q, x || {}); return q; };
    add('fna', '120000201', '10/12/2025');
    add('svincrease', '120000202', '21/11/2026', { onPolicy: { id: 'p1', insurer: 'BrightRock', number: '700000001' }, reason: 'A new bond' });
    add('reduced', '120000203', '22/11/2026');
    OV.app.redraw(); OV.app.go('policies');
  });
  await p.waitForTimeout(250);
  const nav = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#nav .sep.grp')].map(e => e.textContent), text: document.querySelector('#nav').innerText, h2: document.querySelector('#main h2').textContent, entries: [...document.querySelectorAll('#nav button.entry')].map(e => e.getAttribute('data-block') + '=' + e.innerText.replace(/\s+/g, ' ').trim()) }));
  ok(JSON.stringify(nav.heads) === JSON.stringify(['Where you are now', 'This review', 'Investments & goals']), '1. the menu has the rulebook\'s three headings: ' + JSON.stringify(nav.heads));
  ok(nav.h2 === 'Current personal risk policies' && /Current personal risk policies/.test(nav.text), '1. the first page is Current personal risk policies');
  const where = await p.evaluate(() => { const s = document.querySelector('#nav [data-group="now"]'), r = document.querySelector('#nav [data-group="review"]'), out = []; let e = s.nextElementSibling; while (e && e !== r) { out.push(e.innerText.split('\n')[0]); e = e.nextElementSibling; } return out; });
  ok(where[1] === 'Your last needs analysis', '1. Your last needs analysis sits under Where you are now while the FNA is from an earlier review: ' + JSON.stringify(where));
  ok(nav.entries.some(e => /^review:sv:p1=BrightRock 700000001/.test(e) && /Straight increase/.test(e)) && nav.entries.some(e => /^review:new=New policies/.test(e)), '1. This review: one entry for the policy with a servicing quote, then New policies: ' + JSON.stringify(nav.entries));
  await p.screenshot({ path: out + '/r26-menu.png', clip: { x: 0, y: 0, width: 1440, height: 1100 } });
  /* the policy's page */
  await p.click('#nav button[data-block="review:sv:p1"]'); await p.waitForTimeout(250);
  const sv = await p.evaluate(() => ({ h2: document.querySelector('#main h2').textContent, secs: [...document.querySelectorAll('#main .revsec h3.secth')].map(h => h.textContent), cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | ') }));
  ok(sv.h2 === 'BrightRock 700000001' && JSON.stringify(sv.secs) === '["Straight increase"]' && /120000202/.test(sv.cards), '2. the policy\'s page holds its straight increase under its heading: ' + JSON.stringify(sv));
  /* New policies */
  await p.click('#nav button[data-block="review:new"]'); await p.waitForTimeout(250);
  const nb = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#main .revsec h3.secth')].map(h => h.textContent), cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | ') }));
  ok(JSON.stringify(nb.secs) === JSON.stringify(['Shortfall quote', 'Reduced quotes', 'Comparative quotes']) && /120000203/.test(nb.cards) && !/120000201/.test(nb.cards), '2. New policies: the new business kinds under their headings, the Background FNA not among them: ' + JSON.stringify(nb.secs));
  /* the folds keep every block entry */
  const fold = await p.evaluate(() => ({ n: document.querySelectorAll('#nav details.navsub button[data-block]').length, dots: document.querySelectorAll('#nav .dot[data-dot]').length }));
  ok(fold.n === 8 && fold.dots === 16, '3. every block entry is still in the menu (5 servicing and 3 new business kinds folded; 16 block dots): ' + JSON.stringify(fold));
  /* Back and Next follow the menu */
  const pg = await p.evaluate(() => [...document.querySelectorAll('#main .pagenav button')].map(b => b.textContent));
  ok(pg.some(t => /Back: BrightRock 700000001/.test(t)) && pg.some(t => /Next: Proposed investments/.test(t)), '3. Back and Next follow the menu: ' + JSON.stringify(pg));
  /* a 2026 FNA: it goes back to This review */
  await p.evaluate(() => { const q = OV.store.addQuote(OV.app.state, 'fna'); q.number = '120000204'; q.date = '23/11/2026'; q.premium = 1000; OV.app.redraw(); });
  await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => /Your last needs analysis/.test(document.querySelector('#nav').innerText))) && await p.evaluate(() => [...document.querySelectorAll('#main .revsec h3.secth')].map(h => h.textContent)[0] === 'FNA quote'), '4. with a 2026 FNA the entry leaves Where you are now and the FNA is the first section of New policies');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
