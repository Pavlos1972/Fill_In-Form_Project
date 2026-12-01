/* Client Overview Studio 2.5 (1 December, the Overview framework rulebook, step 1: roles, what replaces what, years): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   A quote the client did not take up, a quote from an earlier review and an older quote on the same policy go to History: not on their block's page as a card, not in the PDF, not in the
   Presentation; the menu lists them under a folded "History (not shown)", the block page names them with the reason, "Back to this review" brings one back. A group statement of an earlier
   year carries a year chip. Screenshots (deviceScaleFactor 2): r25-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version (2\.[56789]|3\.0)/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 2.5');
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    const add = (k, n, d, x) => { const q = OV.store.addQuote(S, k); q.number = n; q.date = d; q.premium = 1000; Object.assign(q, x || {}); return q; };
    add('reduced', '120000101', '21/11/2026');
    add('reduced', '120000102', '21/11/2026', { status: 'notaccepted' });
    add('comparative', '120000103', '14/06/2025', { insurer: 'Other Co' });
    S.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000 }, removed: false, st: 'verify', by: 'person' });
    OV.app.redraw(); OV.app.go('reduced'); OV.app.openAll();
  });
  await p.waitForTimeout(250);
  const scr = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | '), note: (e => e ? e.textContent : '')(document.querySelector('#main .hiddenfna')), hist: (e => e ? e.textContent : '')(document.querySelector('#navhist')), open: !!(document.querySelector('#navhist') || {}).open }));
  ok(/120000101/.test(scr.cards) && !/120000102/.test(scr.cards), '1. the reduced page shows the open quote and no card for the one the client did not take up: ' + scr.cards);
  ok(/120000102/.test(scr.note) && /The client did not take it up/.test(scr.note) && /Back to this review/.test(scr.note), '1. the block page names it with the reason and offers Back to this review: ' + scr.note.slice(0, 160));
  ok(/History \(not shown\) \(2\)/.test(scr.hist) && /From 2025, an earlier review/.test(scr.hist) && !scr.open, '1. the menu lists both under a folded History (not shown): ' + scr.hist.slice(0, 160));
  await p.evaluate(() => { document.querySelector('#navhist').open = true; });
  await p.screenshot({ path: out + '/r25-history.png', clip: { x: 0, y: 0, width: 1440, height: 900 } });
  /* the PDF and the Presentation carry none of it */
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/r25.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString();
  ok(/120000101/.test(all) && !/120000102/.test(all) && !/120000103/.test(all), '2. the PDF prints the open quote and neither History quote');
  ok(/Northwind Ltd scheme\s+\[2024\]/.test(all), '2. the PDF marks the 2024 group statement with its year');
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('reduced')); await p.waitForTimeout(200);
  const pv = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/120000101/.test(pv) && !/120000102/.test(pv), '2. the Presentation shows only the open quote');
  await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const c = document.querySelector('#pSlide .ychip'); return !!c && c.textContent === '2024'; }), '2. the Presentation\'s group page carries the 2024 chip');
  await p.evaluate(() => OV.present.close());
  /* the screen's group page carries the chip */
  await p.evaluate(() => { OV.app.go('group'); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const c = document.querySelector('#main .ychip'); return !!c && c.textContent === '2024' && getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)'; }), '3. the group page on the screen carries a coloured 2024 chip');
  /* back to this review */
  await p.evaluate(() => { OV.app.go('reduced'); }); await p.waitForTimeout(200);
  await p.click('#main [data-revive]'); await p.waitForTimeout(200);
  const back = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | '), hist: (e => e ? e.textContent : '')(document.querySelector('#navhist')) }));
  ok(/120000102/.test(back.cards) && /History \(not shown\) \(1\)/.test(back.hist), '4. Back to this review shows the quote again and History holds one: ' + back.hist.slice(0, 60));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
