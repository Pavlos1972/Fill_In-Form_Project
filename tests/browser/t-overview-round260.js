/* Client Overview Studio 2.6 (1 December, the Overview framework rulebook, step 2: the menu and the rename): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   The menu: Where you are now (Current personal risk policies; Your last needs analysis while the FNA is Background), This review (one entry for the policy with a servicing quote; New policies),
   Investments & goals; the pages of This review; the block entries folded. Studio 3.0 replaced that menu with the spec's (section 2): the checks now assert the 3.0 menu and pages on the same client. Screenshot (deviceScaleFactor 2): r26-menu. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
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
  /* Studio 3.0 (spec section 2) replaces the 2.6 menu: the same client and quotes, the spec's pages */
  const nav = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#nav .sep.grp')].map(e => e.textContent), h2: document.querySelector('#main h2').textContent, entries: [...document.querySelectorAll('#nav button.entry')].map(e => e.getAttribute('data-block') + '=' + e.innerText.replace(/\s+/g, ' ').trim()) }));
  ok(JSON.stringify(nav.heads) === JSON.stringify(['Where the client is now', 'This review']), '1. the menu has the spec\'s headings (Business only for a business owner): ' + JSON.stringify(nav.heads));
  ok(nav.h2 === 'Personal risk policies' && nav.entries[0] === 'policies=Personal risk policies 1 policy', '1. the first page is Personal risk policies (Studio 3.0)');
  ok(nav.entries.some(e => /^now:needs=Needs & shortfall (?:1 to check )?No 2026 FNA - using the 2025 FNA \(/.test(e)), '1. the FNA from an earlier review is on Needs & shortfall (Studio 3.9: at the top of This review), its grey line says so: ' + JSON.stringify(nav.entries));
  ok(nav.entries.some(e => e === 'review:servicing=Servicing quotes 1 quote') && nav.entries.some(e => /^review:new=New policy quotes (?:1 to check )?1 quote$/.test(e))          /* Studio 3.10.44 (2): the reduced quote's budget note may be the one to check */, '1. This review: Servicing quotes and New policy quotes, one quote each');
  await p.screenshot({ path: out + '/r26-menu.png', clip: { x: 0, y: 0, width: 1440, height: 1100 } });
  /* the last FNA's page */
  await p.click('#nav button[data-block="now:needs"]'); await p.waitForTimeout(250);
  const nd = await p.evaluate(() => [...document.querySelectorAll('#main h3.secth')].map(h => h.textContent));
  ok(nd[0] === 'BrightRock FNA CP 120000201 · 10/12/2025 - no 2026 FNA on file, the latest FNA is from 2025', '2. Needs & shortfall says Paul\'s sentence for the last FNA: ' + JSON.stringify(nd));
  /* the servicing quotes, grouped by policy */
  await p.click('#nav button[data-block="review:servicing"]'); await p.waitForTimeout(250);
  const sv = await p.evaluate(() => ({ h2: document.querySelector('#main h2').textContent, secs: [...document.querySelectorAll('#main h3.secth')].map(h => h.textContent), cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | ') }));
  ok(sv.h2 === 'Servicing quotes' && JSON.stringify(sv.secs) === '["BrightRock 700000001"]' && /Straight increase CP 120000202 · 21\/11\/2026 · on BrightRock policy 700000001/.test(sv.cards), '2. Servicing quotes holds the straight increase under its policy: ' + JSON.stringify(sv));
  /* New policy quotes */
  await p.click('#nav button[data-block="review:new"]'); await p.waitForTimeout(250);
  const nb = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Reduced CP 120000203/.test(nb) && !/120000201/.test(nb), '2. New policy quotes: the reduced quote, the FNA of an earlier review not among them');
  /* no folds: one entry for each page, one dot each */
  const fold = await p.evaluate(() => ({ n: document.querySelectorAll('#nav details.navsub').length, dots: document.querySelectorAll('#nav [data-edot]').length }));
  ok(fold.n === 0 && fold.dots === 9, '3. no quote-kind sub-lists; one dot for each of the nine pages: ' + JSON.stringify(fold));
  /* Back and Next follow the menu */
  const pg = await p.evaluate(() => [...document.querySelectorAll('#main .pagenav button')].map(b => b.textContent));
  ok(pg.some(t => /Back: Servicing quotes/.test(t)) && pg.some(t => /Next: Investments & goals/.test(t)), '3. Back and Next follow the menu: ' + JSON.stringify(pg));
  /* a 2026 FNA: it is this review's FNA */
  await p.evaluate(() => { const q = OV.store.addQuote(OV.app.state, 'fna'); q.number = '120000204'; q.date = '23/11/2026'; q.premium = 1000; OV.app.redraw(); });
  await p.waitForTimeout(200);
  /* Studio 3.8 (Paul, item 1): the FNA is shown only on Needs & shortfall, never on New policy quotes */
  const nt = await p.evaluate(() => document.querySelector('#main').innerText);
  await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(150);
  const nn = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(!/120000204/.test(nt) && /120000203/.test(nt) && /FNA CP 120000204/.test(nn) && !/120000201/.test(nn) && !/no 2026 FNA/.test(await p.evaluate(() => document.querySelector('#nav').innerText)), '4. with a 2026 FNA it is on Needs & shortfall (not on New policy quotes), the 2025 one leaves, and the menu no longer says no 2026 FNA');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
