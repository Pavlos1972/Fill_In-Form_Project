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

  /* ---- 3. every quote page ends the same way: pay-out, compared with what you have now, and (servicing) what changed need by need ---- */
  await p.evaluate(() => {
    const A = OV.app, s = A.state, L = (type, life, o) => OV.store.newLine(type, Object.assign({ life: { lump: life, monthly: 0 }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, st: 'confirmed' }, o || {}));
    s.blocks.policies.items.forEach(it => { it.removed = true; });
    s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 1000, lines: [L('household', 500000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank' })], st: 'confirmed', wr: true, benefits: {} });
    s.blocks.policies.items.push({ id: 'p2', insurer: 'Other Co', product: 'Life', policyNo: '7000123', premium: 1200, lines: [OV.store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, st: 'confirmed' })], st: 'confirmed', wr: false, benefits: {} });
    const sq = OV.store.addQuote(s, 'svincrease'); sq.number = '300000771'; sq.premium = 1450; sq.date = '17/10/2026'; sq.reason = 'A car loan added to the policy';
    sq.lines = [L('household', 700000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank' }), L('debt', 300000, { debt: 'Car finance', bank: 'Test Bank' })]; OV.store.setOnPolicy(s, 'blocks.svIncrease.quotes.0', 'p1');
    sq.cmp = { number: '300000771', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }] };
    const rq = OV.store.addQuote(s, 'reduced'); rq.number = '100770041'; rq.premium = 800; rq.date = '04/01/2027'; rq.lines.filter(l => l.type === 'household')[0].life.lump = 600000; rq.repl = { answer: 'yes', policies: ['p2'] };
    rq.cmp = { number: '100770041', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 20000, projected: 60000, payoutDate: null }] };
    A.redraw(); A.go('svIncrease'); A.openAll();
  }); await p.waitForTimeout(250);
  const order = await p.evaluate(() => { const c = document.querySelector('#main .qcard'), pos = el => el ? [...c.querySelectorAll('*')].indexOf(el) : -1; return { lines: pos(c.querySelector('table.qlines')), payout: pos(c.querySelector('table.payout')), cmp: pos(c.querySelector('table.cmp:not(.payout)')), chg: pos(c.querySelector('ul.svchg')), oldTable: !!c.querySelector('table.svt'), cmpRows: [...c.querySelectorAll('table.cmp:not(.payout) tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), sentences: [...c.querySelectorAll('ul.svchg li')].map(l => l.textContent) }; });
  ok(order.lines > 0 && order.lines < order.payout && order.payout < order.cmp && order.cmp < order.chg && !order.oldTable, '3. the servicing quote page, in order: the quote table, the pay-out, compared with what you have now, what changed need by need; no old table: ' + JSON.stringify([order.lines, order.payout, order.cmp, order.chg]));
  ok(order.cmpRows.length === 3 && /What you have now/.test(order.cmpRows[0]) && /R1,400,000/.test(order.cmpRows[0]) && /R1,000/.test(order.cmpRows[0]) && !/R2,400,000/.test(order.cmpRows[0]) && /R1,900,000/.test(order.cmpRows[1]) && /\+R500,000/.test(order.cmpRows[2]) && /\+R450/.test(order.cmpRows[2]), '3. compared with the ONE policy it is on (R1,400,000 now, not the other insurer\'s R1,000,000 too): ' + order.cmpRows.join(' || '));
  ok(order.sentences.join('|') === 'Household needs: life cover is R500,000 now and R700,000 on the quote (+R200,000)|Debt (Car finance, Test Bank) (new): life cover R300,000', '3. one sentence for each need that changed or is new, the home loan (unchanged) not listed: ' + order.sentences.join(' | '));
  await p.screenshot({ path: out + '/r24-servicing.png', fullPage: true });
  await p.evaluate(() => { OV.app.go('reduced'); OV.app.openAll(); }); await p.waitForTimeout(200);
  const nb = await p.evaluate(() => [...document.querySelectorAll('#main .qcard table.cmp:not(.payout) tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  ok(nb.length === 4 && /What you have now/.test(nb[0]) && /R2,400,000/.test(nb[0]) && /After replacing Other Co 7000123/.test(nb[3]) && /R2,000,000/.test(nb[3]) && /R1,800/.test(nb[3]), '3. a new business quote is compared with ALL the cover, and a fourth row says what is left after replacing the named policy: ' + nb.join(' || '));
  P = await pdfOf('golden-240c.pdf'); let t1 = text(P.file, P.ids.indexOf('svIncrease') + 1), t2 = text(P.file, P.ids.indexOf('reduced') + 1);
  ok(/Compared with what you have now/.test(t1) && /What changed, need by need/.test(t1) && /Household needs: life cover is R500,000 now and R700,000 on the quote/.test(t1) && !/now to new/.test(t1) && t1.indexOf('Compared with what you have now') < t1.indexOf('What changed, need by need') && /R1,400,000/.test(t1), '3. the PDF servicing page: the comparison with that one policy, then what changed');
  ok(/After replacing Other Co 7000123/.test(t2) && /R2,000,000/.test(t2), '3. the PDF new business page: the "After replacing" row');
  await p.click('#btnPresent'); await p.waitForTimeout(300);
  await p.evaluate(() => { OV.present.go('svIncrease'); OV.present.applyMoves([{ sub: 'cmpr' }]); }); await p.waitForTimeout(250);
  const ps = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
  ok(/Compared with what you have now|What you have now/.test(ps) && /R1,400,000/.test(ps) && /What changed, need by need/.test(ps) && /Debt \(Car finance, Test Bank\) \(new\): life cover R300,000/.test(ps) && !/now → new/.test(ps), '3. the Presentation servicing page: the comparison with that policy and what changed: ' + ps.slice(0, 160));
  await p.screenshot({ path: out + '/r24-present-servicing.png' });
  await p.evaluate(() => { OV.present.go('reduced'); OV.present.applyMoves([{ sub: 'cmpr' }]); }); await p.waitForTimeout(250);
  ok(/After replacing Other Co 7000123/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '3. the Presentation new business page: the "After replacing" row');
  await p.evaluate(() => OV.present.close());
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
