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
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version (2\.[56789]|3\.[0123456789](?:\.[123456])?)/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 2.5');
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    const add = (k, n, d, x) => { const q = OV.store.addQuote(S, k); q.number = n; q.date = d; q.premium = 1000; Object.assign(q, x || {}); return q; };
    add('reduced', '120000101', '21/11/2026');
    add('reduced', '120000102', '21/11/2026');          // Studio 3.0: turned down on the page below, so the page's own message offers Back to this review
    add('comparative', '120000103', '14/06/2025', { insurer: 'Other Co' });
    S.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000 }, removed: false, st: 'verify', by: 'person' });
    OV.app.redraw(); OV.app.go('reduced'); OV.app.openAll();
  });
  await p.waitForTimeout(250);
  /* Studio 3.0 (spec 6 and 14, Paul's answer i): History is never on a page or in the menu; a decision that sends a quote there says so with Back to this review, and the Load window's folded "Not used (earlier years)" list is the only place it is listed */
  await p.selectOption('#main select[data-p="blocks.reduced.quotes.1.status"]', 'notaccepted'); await p.waitForTimeout(250);
  const scr = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | '), toast: document.querySelector('#toast').innerText, nav: document.querySelector('#nav').innerText, hist: OV.calc.historyList(OV.app.state).map(x => x.q.number + ': ' + x.why) }));
  ok(/120000101/.test(scr.cards) && !/120000102/.test(scr.cards) && !/120000103/.test(scr.cards), '1. the page shows the open quote and no card for the one the client did not take up or the one from an earlier review: ' + scr.cards);
  ok(/120000102/.test(scr.toast) && /went to History/.test(scr.toast) && /did not take it up/i.test(scr.toast) && /Back to this review/.test(scr.toast), '1. the decision says the quote went to History, with the reason and Back to this review: ' + scr.toast.slice(0, 160));
  ok(scr.hist.length === 2 && scr.hist.some(h => /^120000102: .*did not take it up/i.test(h)) && scr.hist.some(h => /^120000103: .*2025/.test(h)) && !/History/.test(scr.nav) && !(await p.$('#navhist')), '1. both are History with their reasons, and the menu does not list them (Studio 3.0: only the Load window does): ' + JSON.stringify(scr.hist));
  await p.screenshot({ path: out + '/r25-history.png', clip: { x: 0, y: 0, width: 1440, height: 900 } });
  /* the PDF and the Presentation carry none of it */
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/r25.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString();
  ok(/120000101/.test(all) && !/120000102/.test(all) && !/120000103/.test(all), '2. the PDF prints the open quote and neither History quote');
  ok(/Northwind Ltd scheme[^\n]*R5,800,000.*Statement 30\/06\/2024 \[2024\]/.test(all), '2. the PDF marks the 2024 group statement with its year (Studio 3.0: in the Source and date column)');
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('reduced')); await p.waitForTimeout(200);
  const pv = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/120000101/.test(pv) && !/120000102/.test(pv), '2. the Presentation shows only the open quote');
  await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const c = document.querySelector('#pSlide .ychip'); return !!c && c.textContent === '2024'; }), '2. the Presentation\'s group page carries the 2024 chip');
  await p.evaluate(() => OV.present.close());
  /* the screen's group page carries the chip */
  await p.evaluate(() => { OV.app.go('group'); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const c = document.querySelector('#main .ychip'); return !!c && c.textContent === '2024' && getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)'; }), '3. the group page on the screen carries a coloured 2024 chip');
  /* back to this review: the page's own message */
  await p.evaluate(() => { OV.app.go('reduced'); }); await p.waitForTimeout(200);
  await p.selectOption('#main select[data-p="blocks.reduced.quotes.0.status"]', 'notaccepted'); await p.waitForTimeout(250);
  await p.click('#toast [data-toastlink="0"]'); await p.waitForTimeout(250);
  const back = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent).join(' | '), hist: OV.calc.historyList(OV.app.state).map(x => x.q.number) }));
  ok(/120000101/.test(back.cards) && back.hist.join(',') === '120000102,120000103', '4. Back to this review shows the quote again and History keeps the other two: ' + back.hist.join(','));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
