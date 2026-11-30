/* Client Overview Studio 2.4 (30 November, Paul's changes relayed at 12:47, approved on mock-ups): the real page, with an invented client ("Test, Gita"), checks what each part of the round does on the screen, in the PDF and in the Presentation.
   Section 1: the FNA is always the LATEST one: an FNA of an earlier review is still used and says so (an amber note on the card, the menu line "2025 · earlier review", the PDF page and the Presentation), an older one is kept in the file but
   not shown anywhere, and a newer FNA takes over (the note goes). The quote table itself is guarded by t-overview-golden.js. Screenshots (deviceScaleFactor 2): r24-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: { v: 'Gita' }, sname: { v: 'Test' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '04/01/2027' }, ma: { v: 'Medical aid' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'Test', cost: 'R 5 000.00' }}], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 900.00', broker: 'Paul K' } }], grp: [], ret_pp: [], ret_ra: [], inv: [] } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  const text = (file, n) => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  const pdfOf = async name => { const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/' + name; fs.writeFileSync(file, Buffer.from(bytes)); const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids); return { file, ids }; };
  const addFna = (kind, no, date, prem, life) => p.evaluate(a => { const q = OV.store.addQuote(OV.app.state, a[0]); q.number = a[1]; q.date = a[2]; q.premium = a[3]; q.aci = 10; const h = q.lines.filter(l => l.type === 'household')[0]; if (h) { h.life.lump = a[4]; h.life.monthly = 0; h.st = 'confirmed'; } return q.id; }, [kind, no, date, prem, life]);
  await p.evaluate(t => { OV.app.fillFactFindText(t, 'ff.json'); OV.app.state.header.overviewDate = '05/01/2027'; }, JSON.stringify(FFJ));
  const oldId = await addFna('fna', '100770101', '12/12/2025', 2900, 800000), olderId = await addFna('fna', '100770102', '20/11/2024', 2500, 700000);
  await p.evaluate(() => { OV.app.redraw(); OV.app.go('fna'); OV.app.openAll(); }); await p.waitForTimeout(250);

  /* ---- 1. the latest FNA is from an earlier review: used, labelled; the older one is not shown ---- */
  const scr = await p.evaluate(() => ({ cards: document.querySelectorAll('#main article.qcard').length, titles: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent), earlier: [...document.querySelectorAll('#main .earlierfna')].map(e => e.textContent), hidden: (e => e ? e.textContent : '')(document.querySelector('#main .hiddenfna')), menu: (e => e ? e.textContent : '')(document.querySelector('[data-state=fna]')), cls: (e => e ? e.className : '')(document.querySelector('[data-state=fna]')), cnt: (e => e ? e.textContent : '')(document.querySelector('[data-block=fna] .cnt')) }));
  ok(scr.cards === 1 && /100770101/.test(scr.titles[0]) && !scr.titles.some(t => /100770102/.test(t)), '1. the FNA page shows ONE quote card, the latest by its date (12/12/2025), never the 2024 one: ' + JSON.stringify(scr.titles));
  ok(scr.earlier.length === 1 && scr.earlier[0] === '2025 FNA, from an earlier review - not redone in 2027', '1. an amber note on the card says it: ' + JSON.stringify(scr.earlier));
  ok(/older FNA quote/i.test(scr.hidden) && /100770102/.test(scr.hidden) && /kept in this file but not shown here, in the PDF or in the Presentation/.test(scr.hidden), '1. one line says an older FNA is kept in the file and not shown, printed or presented: ' + scr.hidden);
  ok(scr.menu === '2025 · earlier review' && /earlier/.test(scr.cls) && scr.cnt === '1', '1. the menu line says "2025 · earlier review" and the count is 1: ' + JSON.stringify([scr.menu, scr.cnt]));
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#main .earlierfna')).backgroundColor) !== 'rgba(0, 0, 0, 0)', '1. the note is drawn as an amber box');
  await p.screenshot({ path: out + '/r24-fna-earlier.png', clip: { x: 0, y: 0, width: 1440, height: 520 } });
  /* the shortfall follows the latest FNA */
  ok(await p.evaluate(() => { const s = OV.calc.shortfall(OV.app.state); return s.has && s.quote.number === '100770101'; }), '1. the shortfall is worked out from the latest FNA');
  /* ---- the PDF ---- */
  let P = await pdfOf('golden-240.pdf'), pg = text(P.file, P.ids.indexOf('fna') + 1);
  ok(/2025 FNA, from an earlier review - not redone in 2027/.test(pg) && /100770101/.test(pg) && !/100770102/.test(pg), '1. the PDF page says it too and carries only the 2025 quote');
  /* ---- the Presentation ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('fna')); await p.waitForTimeout(200);
  const pv = await p.evaluate(() => ({ note: (e => e ? e.textContent : '')(document.querySelector('#pSlide .pearlier')), chips: document.querySelectorAll('#pSlide .pchip').length, all: document.querySelector('#pSlide').innerText }));
  ok(pv.note === '2025 FNA, from an earlier review - not redone in 2027' && pv.chips === 0 && /100770101/.test(pv.all) && !/100770102/.test(pv.all), '1. the Presentation shows the note, one quote and no chip for the older one: ' + JSON.stringify([pv.note, pv.chips]));
  await p.screenshot({ path: out + '/r24-present-fna-earlier.png' });
  await p.evaluate(() => OV.present.close());
  /* ---- a newer FNA takes over: the note goes, the 2025 one is hidden in its turn ---- */
  await addFna('fna', '100770103', '04/01/2027', 3100, 900000);
  await p.evaluate(() => { OV.app.redraw(); OV.app.go('fna'); OV.app.openAll(); }); await p.waitForTimeout(250);
  const s2 = await p.evaluate(() => ({ titles: [...document.querySelectorAll('#main article.qcard h3')].map(h => h.textContent), earlier: document.querySelectorAll('#main .earlierfna').length, hidden: (e => e ? e.textContent : '')(document.querySelector('#main .hiddenfna')), menu: document.querySelector('[data-state=fna]').textContent }));
  ok(s2.titles.length === 1 && /100770103/.test(s2.titles[0]) && !s2.earlier && /2 older FNA quotes/.test(s2.hidden) && s2.menu !== '2025 · earlier review', '2. a 2027 FNA takes over: one card, no earlier-review note, the two older ones are kept and named: ' + JSON.stringify(s2));
  P = await pdfOf('golden-240b.pdf'); pg = text(P.file, P.ids.indexOf('fna') + 1);
  ok(/100770103/.test(pg) && !/100770101|100770102|earlier review/.test(pg), '2. the PDF page carries only the 2027 FNA and no note');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
