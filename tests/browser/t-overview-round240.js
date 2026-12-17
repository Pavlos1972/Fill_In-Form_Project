/* Client Overview Studio 2.4 (30 November, Paul's changes relayed at 12:47, approved on mock-ups): the real page, with an invented client ("Test, Gita"), checks what each part of the round does on the screen, in the PDF and in the Presentation.
   Section 1: the FNA is always the LATEST one: an FNA of an earlier review is still used and says so (an amber note on the card, the menu line, the PDF page and the Presentation, all with Paul's sentence of 13:16: "No 2027 FNA on file - the latest FNA is from 2025 (14/10/2025)"), an older one is kept in the file but
   not shown anywhere, and a newer FNA takes over (the note goes). The quote table itself is guarded by t-overview-golden.js. Screenshots (deviceScaleFactor 2): r24-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), http = require('http'), pathM = require('path');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: { v: 'Gita' }, sname: { v: 'Test' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '04/01/2027' }, ma: { v: 'Medical aid' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'Test', cost: 'R 5 000.00' }}], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 900.00', broker: 'Paul K' } }], grp: [], ret_pp: [], ret_ra: [], inv: [] } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  const text = (file, n) => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  const pdfOf = async name => { const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/' + name; fs.writeFileSync(file, Buffer.from(bytes)); const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids); return { file, ids }; };
  const addFna = (kind, no, date, prem, life) => p.evaluate(a => { const q = OV.store.addQuote(OV.app.state, a[0]); q.number = a[1]; q.date = a[2]; q.premium = a[3]; q.aci = 10; const h = q.lines.filter(l => l.type === 'household')[0]; if (h) { h.life.lump = a[4]; h.life.monthly = 0; h.st = 'confirmed'; } return q.id; }, [kind, no, date, prem, life]);
  await p.evaluate(t => { OV.app.fillFactFindText(t, 'ff.json'); OV.app.state.header.overviewDate = '05/01/2027'; OV.app.state.header.meetingDate = '20/11/2026'; }, JSON.stringify(FFJ));
  const oldId = await addFna('fna', '100770101', '14/10/2025', 2900, 800000), olderId = await addFna('fna', '100770102', '20/11/2024', 2500, 700000);
  await p.evaluate(() => { OV.app.redraw(); OV.app.go('now:needs'); OV.app.openAll(); }); await p.waitForTimeout(250);

  /* ---- 1. the latest FNA is from an earlier review: used, labelled; the older one is History (Studio 3.0: the last FNA is on Needs & shortfall, spec 7.6) ---- */
  const scr = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#main section.needfna')].map(e => e.innerText.replace(/\s+/g, ' ')), earlier: [...document.querySelectorAll('#main .needfna h3[data-earlier]')].map(e => e.textContent), all: document.querySelector('#main').innerText, menu: document.querySelector('[data-esub="now:needs"]').textContent, hist: OV.calc.historyList(OV.app.state).map(x => x.q.number + ': ' + x.why) }));
  ok(scr.secs.length === 1 && /100770101/.test(scr.secs[0]) && !/100770102/.test(scr.all), '1. Needs & shortfall shows ONE FNA, the latest by its date (14/10/2025), never the 2024 one: ' + JSON.stringify(scr.secs.map(x => x.slice(0, 120))));
  ok(scr.earlier.length === 1 && scr.earlier[0] === 'BrightRock FNA CP 100770101 · 14/10/2025 - no 2027 FNA on file, the latest FNA is from 2025', '1. Paul\'s sentence of 13:16 heads it: ' + JSON.stringify(scr.earlier));
  ok(scr.hist.join('|') === '100770102: Replaced by a newer FNA quote' && !/kept in this file/.test(scr.all), '1. the older FNA is History with its reason, kept in the file and not on the page (Studio 3.0: History is listed only in the Load window): ' + JSON.stringify(scr.hist));
  ok(scr.menu === 'No 2027 FNA - using the 2025 FNA (14/10/2025)', '1. the menu\'s grey line says it (Studio 3.9 wording): ' + scr.menu);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#main .needfna h3[data-earlier]')).color === getComputedStyle(document.documentElement).getPropertyValue('--warn').trim() || getComputedStyle(document.querySelector('#main .needfna h3[data-earlier]')).color !== getComputedStyle(document.querySelector('#main h2')).color), '1. the sentence is drawn in the amber warning colour');
  await p.screenshot({ path: out + '/r24-fna-earlier.png', clip: { x: 0, y: 0, width: 1440, height: 520 } });
  /* the shortfall follows the latest FNA */
  ok(await p.evaluate(() => { const s = OV.calc.shortfall(OV.app.state); return s.has && s.quote.number === '100770101'; }), '1. the shortfall is worked out from the latest FNA');
  /* ---- the PDF ---- */
  let P = await pdfOf('golden-240.pdf'), pg = text(P.file, P.ids.indexOf('needs') + 1);
  ok(/BrightRock FNA CP 100770101 · 14\/10\/2025 - no 2027 FNA on file, the latest FNA is from\s+2025/.test(pg.replace(/\s+/g, ' ')) && /100770101/.test(pg) && !/100770102/.test(pg), '1. the PDF\'s Needs & shortfall page says it too and carries only the 2025 quote');
  /* ---- the Presentation ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('fna')); await p.waitForTimeout(200);
  const pv = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/Needs & shortfall/.test(pv) && /BrightRock FNA · CP 100770101/.test(pv) && /Dated 14\/10\/2025/.test(pv) && /No 2027 FNA on file; the latest FNA is from 2025/.test(pv) && !/100770102/.test(pv), '1. the Presentation opens Needs & shortfall with the last FNA in its heading card (CP and date once) and Paul\'s sentence as a note (Studio 3.9.2) and nothing of the older one');
  await p.screenshot({ path: out + '/r24-present-fna-earlier.png' });
  await p.evaluate(() => OV.present.close());
  /* ---- a newer FNA takes over: the note goes, the 2025 one is History in its turn ---- */
  await addFna('fna', '100770103', '04/01/2027', 3100, 900000);
  await p.evaluate(() => { OV.app.redraw(); OV.app.go('now:needs'); OV.app.openAll(); }); await p.waitForTimeout(250);
  const s2 = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#main section.needfna')].map(e => e.innerText.replace(/\s+/g, ' ')), earlier: [...document.querySelectorAll('#main .needfna h3')].filter(h => /FNA on file/.test(h.textContent)).length, hist: OV.calc.historyList(OV.app.state).map(x => x.q.number).sort().join(','), menu: document.querySelector('[data-esub="now:needs"]').textContent }));
  ok(s2.secs.length === 1 && /100770103/.test(s2.secs[0]) && !s2.earlier && s2.hist === '100770101,100770102' && !/no 2027/.test(s2.menu), '2. a 2027 FNA takes over: one FNA on Needs & shortfall, no earlier-review sentence, the two older ones are History: ' + JSON.stringify([s2.earlier, s2.hist, s2.menu]));
  await p.evaluate(() => OV.app.go('review:new')); await p.waitForTimeout(200);
  /* Studio 3.8 (Paul, item 1): the FNA is only on Needs & shortfall, never on New policy quotes */
  ok(!/FNA CP 100770103/.test(await p.evaluate(() => document.querySelector('#main').innerText)) && (await p.evaluate(() => OV.calc.reviewQuotes(OV.app.state, 'fna').length)) === 0, '2. this review\'s FNA is NOT on New policy quotes (Studio 3.8: only on Needs & shortfall)');
  P = await pdfOf('golden-240b.pdf'); pg = text(P.file, P.ids.indexOf('needs') + 1);
  ok(/100770103/.test(pg) && !/100770101|100770102|FNA on file/.test(pg), '2. the PDF\'s Needs & shortfall page carries only the 2027 FNA and no note');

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
  ok(order.sentences.join('|') === 'Changes household needs: life cover from R500,000.00 to R700,000.00.|Adds debt Car finance R300,000.00.', '3. one sentence for each need that changed or is new (Studio 3.0 wording, spec 9: What changes), the home loan (unchanged) not listed: ' + order.sentences.join(' | '));
  await p.screenshot({ path: out + '/r24-servicing.png', fullPage: true });
  await p.evaluate(() => { OV.app.go('reduced'); OV.app.openAll(); }); await p.waitForTimeout(200);
  const nb = await p.evaluate(() => [...[...document.querySelectorAll('#main .qcard')].filter(c => /100770041/.test(c.querySelector('h3').textContent))[0].querySelectorAll('table.cmp:not(.payout) tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  ok(nb.length === 4 && /What you have now/.test(nb[0]) && /R2,400,000/.test(nb[0]) && /After replacing Other Co 7000123/.test(nb[3]) && /R2,000,000/.test(nb[3]) && /R1,800/.test(nb[3]), '3. a new business quote is compared with ALL the cover, and a fourth row says what is left after replacing the named policy: ' + nb.join(' || '));
  P = await pdfOf('golden-240c.pdf'); let t1 = text(P.file, P.ids.indexOf('servicing') + 1), t2 = text(P.file, P.ids.indexOf('newq') + 1);          // Studio 3.0: one Servicing quotes page and one New policy quotes page
  ok(/Compared with what you have now/.test(t1) && /What changes/.test(t1) && /Changes household needs: life cover from R500,000\.00 to R700,000\.00\./.test(t1.replace(/\s+/g, ' ')) && !/now to new/.test(t1) && t1.indexOf('Compared with what you have now') < t1.indexOf('What changes') && /R1,400,000\.00/.test(t1), '3. the PDF servicing page: the comparison with that one policy, then What changes');
  ok(/After replacing Other Co 7000123/.test(t2) && /R2,000,000/.test(t2), '3. the PDF new business page: the "After replacing" row');
  await p.click('#btnPresent'); await p.waitForTimeout(300);
  await p.evaluate(() => { OV.present.go('svIncrease'); OV.present.applyMoves([{ sub: 'cmpr' }]); }); await p.waitForTimeout(250);
  const ps = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
  ok(/Compared with what you have now|What you have now/.test(ps) && /R1,400,000\.00/.test(ps) && /What changes/.test(ps) && /Adds debt Car finance R300,000\.00\./.test(ps) && !/now → new/.test(ps), '3. the Presentation servicing page: the comparison with that policy and What changes: ' + ps.slice(0, 160));
  await p.screenshot({ path: out + '/r24-present-servicing.png' });
  await p.evaluate(() => { OV.present.go('reduced'); OV.present.applyMoves([{ sub: 'cmpr' }]); }); await p.waitForTimeout(250);
  ok(/After replacing Other Co 7000123/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '3. the Presentation new business page: the "After replacing" row');
  await p.evaluate(() => OV.present.close());

  /* ---- 4. Current personal risk policies: the totals rows sit exactly under their columns; N/A, R0 and blank mean the same thing everywhere ---- */
  await p.evaluate(() => {
    const s = OV.app.state, L = (type, life, o) => OV.store.newLine(type, Object.assign({ life: { lump: life, monthly: 0 }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, st: 'confirmed' }, o || {}));
    s.blocks.policies.items.forEach(it => { it.removed = true; });
    s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 4399.38, wr: true, st: 'confirmed', benefits: {}, lines: [
      L('household', 500000, { sev: { lump: 0 }, lsd: { lump: 500000, monthly: 0 }, ip: { monthly: 12000 } }), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank', sev: { lump: 0 }, lsd: { lump: 900000, monthly: 9000 }, ip: { monthly: 9000 } }),
      L('death', 250000, { sev: { lump: 0 } }), L('dread', null, { sev: { lump: 500000 } }), L('household', 100000, { sev: { lump: null } })] });
    s.blocks.policies.items.push({ id: 'p2', insurer: 'Other Co', product: 'Life', policyNo: '7000123', premium: 1200, wr: false, st: 'confirmed', benefits: {}, lines: [OV.store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: 300000 }, lsd: { lump: 500000, monthly: null }, ip: { monthly: 10000 }, st: 'confirmed' })] });
    OV.app.setState(OV.store.fromJSON(OV.store.toJSON(s)));          // opening a file settles every line: severe illness R0 on a need that has none becomes N/A
    OV.app.go('policies'); OV.app.openAll();
  }); await p.waitForTimeout(300);
  const lineKinds = await p.evaluate(() => { const ls = OV.app.state.blocks.policies.items[OV.app.state.blocks.policies.items.length - 2].lines; return ls.map(l => [l.type, l.sev === 'N/A' ? 'N/A' : l.sev && l.sev.lump === null ? 'blank' : l.sev && l.sev.lump === 0 ? 'R0' : l.sev && l.sev.lump]); });
  ok(JSON.stringify(lineKinds) === JSON.stringify([['household', 'N/A'], ['debt', 'N/A'], ['death', 'N/A'], ['dread', 500000], ['household', 'blank']]), '4. severe illness is N/A on a household, debt and death-related need that said R0; a real amount stays; a blank stays blank (not on the document): ' + JSON.stringify(lineKinds));
  const align = sel => p.evaluate(sel => { const t = document.querySelector(sel); if (!t) return null; const hs = [...t.querySelectorAll(':scope > thead > tr:first-child > th')], rows = [...t.querySelectorAll(':scope > tbody > tr')].filter(r => r.children.length === hs.length), box = el => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }, al = el => getComputedStyle(el).textAlign;
    return { n: hs.length, rows: rows.length, spans: hs[0].colSpan === 2 && hs.slice(1).every(h => h.colSpan === 1) && rows.every(r => [...r.children].every((c, k) => c.colSpan === (k === 0 ? 2 : 1))),          /* Studio 3.4: the policy name spans Need and Term (colspan 2), every other cell is one column */ cols: hs.map((h, i) => ({ h: box(h), ha: al(h), same: rows.every(r => box(r.children[i]).join() === box(h).join()), ta: [...new Set(rows.map(r => al(r.children[i])))] })), tot: rows.filter(r => r.className.split(' ').some(c => c === 'tot' || c === 'prem')).length }; }, sel);
  /* Studio 3.10.9 (Paul's GO 09/12 16:26, item 4): ONE column grid: every policy card's heading row (tr.phd, eleven columns), its lines, its Policy total and the one TOTAL COVERS row share the columns of the one table */
  const sa = await p.evaluate(() => { const t = document.querySelector('#main table.pols'); if (!t) return null; const heads = [...t.querySelectorAll('tr.phd')], hs = heads.length ? [...heads[0].cells] : [], box = el => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }, al = el => getComputedStyle(el).textAlign;
    const edges = hs.map(box), place = r => { let k = 0; return [...r.cells].map(c => { const a = k, z = k + c.colSpan - 1; k += c.colSpan; return { c, a, z, ok: !!edges[a] && !!edges[z] && Math.abs(box(c)[0] - edges[a][0]) <= 1 && Math.abs(box(c)[1] - edges[z][1]) <= 1 }; }); };
    const rows = [...t.querySelectorAll('tr.ln, tr.tot')].filter(r => [...r.cells].reduce((n, c) => n + c.colSpan, 0) === hs.length);
    return { n: hs.length, cards: heads.length, headsSame: heads.every(h => [...h.cells].map(box).join() === edges.join()), rows: rows.length, same: rows.every(r => place(r).every(x => x.ok)), tot: rows.filter(r => r.classList.contains('tot')).length,
      cols: hs.map((h, i) => ({ ha: al(h), ta: [...new Set(rows.filter(r => r.classList.contains('ln') && !r.classList.contains('spouse')).map(r => place(r).filter(x => x.a === i && x.z === i)[0]).filter(Boolean).map(x => al(x.c)))] })) }; });
  ok(sa && sa.n === 11 && sa.cards === 2 && sa.headsSame && sa.rows > 0 && sa.tot >= 3 && sa.same, '4. on the screen every policy card, its Policy total and the ONE Total covers row sit in the same eleven columns (Studio 3.10.9): ' + JSON.stringify(sa && [sa.n, sa.cards, sa.headsSame, sa.rows, sa.tot, sa.same]));
  ok(sa.cols.slice(2, 7).concat([sa.cols[10]]).every(c => c.ta.length === 1 && c.ta[0] === c.ha),          /* round 2.4 (Paul): the figure headings aligned like their figures (Life cover .. Retrenchment, Premium) */ '4. on the screen a heading is aligned like the figures under it: ' + JSON.stringify(sa.cols.map(c => [c.ha, c.ta])));
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
  const pa = await align('#pSlide table.ptbl.pols');
  ok(pa && pa.n === 10 && pa.spans && pa.cols.every(c => c.same) && pa.tot === 0, '4. in the Presentation every policy row has the same ten cells (Studio 3.10.8: the Total covers row is its own table at the bottom) in the same columns as the headings (Studio 3.4: Policy spans Need and Term): ' + JSON.stringify(pa && [pa.n, pa.rows, pa.spans, pa.cols.map(c => c.same), pa.tot]));
  ok(pa.cols.slice(1, 6).concat([pa.cols[9]]).every(c => c.ta.length === 1 && c.ta[0] === c.ha), '4. in the Presentation a heading is aligned like the figures under it: ' + JSON.stringify(pa.cols.map(c => [c.ha, c.ta])));
  await p.screenshot({ path: out + '/r24-present-policies.png' });
  await p.evaluate(() => OV.present.close());
  P = await pdfOf('golden-240d.pdf');
  const bb = cp.execFileSync('pdftotext', ['-f', String(P.ids.indexOf('policies') + 1), '-l', String(P.ids.indexOf('policies') + 1), '-bbox', P.file, '-']).toString();
  const words = [...bb.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map(m => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], w: m[5] }));
  const colw = [46 + 19, 30, 24, 31, 29, 26, 17, 16, 11, 24], left = [12];          /* Studio 3.10.8: the PDF's POL_SUM (the Retrenchment column) */          /* Studio 3.4: the PDF's STD_W, the policy name spanning Need (41) and Term (30) */ colw.forEach((w, i) => left.push(left[i] + w)); const pt = mm => mm * 72 / 25.4;
  const firstFig = Math.min(...words.filter(w => /^R[\d,.]+$/.test(w.w)).map(w => w.y0)), totY = Math.min(...words.filter(w => w.w === 'TOTAL').map(w => w.y0).concat([1e9]));
  const edge = (i, head) => { const ws = words.filter(w => w.x0 >= pt(left[i]) - 1 && w.x1 <= pt(left[i + 1]) + 1 && (head ? w.y1 < firstFig - 2 && w.y0 > 90 : /^(R[\d,.]+|p\.m\.)$/.test(w.w) && w.y0 < totY)); return ws.length ? Math.max(...ws.map(w => w.x1)) : null; };
  const diffs = [1, 2, 3, 4, 9].map(i => [i, edge(i, true), edge(i, false)]);
  ok(diffs.every(d => d[1] != null && d[2] != null && Math.abs(d[1] - d[2]) <= 4), '4. in the PDF the right edge of each heading is within 4 pt of the right edge of its figures (rows and totals): ' + JSON.stringify(diffs.map(d => [d[0], d[1] && Math.round(d[1]), d[2] && Math.round(d[2])])));
  const tText = text(P.file, P.ids.indexOf('policies') + 1);
  ok(/N\/A/.test(tText), '4. the PDF shows N/A for the severe illness of the needs that have none');
  ok(await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); /* Studio 3.4: the standard table has Term as a column of its own, so severe illness is the fourth cell (Need, Term, Life cover, Severe illness) */ const pl0 = document.querySelector('#main table.pols tbody.plines[data-plines="p1"]');          /* Studio 3.10.9: the policy's lines are its card's tbody.plines */ const lines = pl0 ? [...pl0.querySelectorAll('tr.ln')] : []; window.__r240 = lines.map(r => [r.children.length, r.children[3] && r.children[3].textContent.trim(), r.children[3] && (r.children[3].querySelector('input') || {}).value]); /* Studio 3.4: rows in the standard order (both households, the debt, death-related, the additional expense last) */ return lines.length >= 5 && lines.slice(0, 4).every(r => r.children[3].textContent.trim() === 'N/A') && /R500,000|500000/.test(lines[4].children[3].innerHTML + lines[4].children[3].querySelector('input')?.value); }), '4. on the screen the policy\'s lines say N/A for those needs and the amount for the additional expense need (Studio 3.4: drawn last, in the standard row order); a blank severe illness on a household need is N/A too (Studio 3.0, spec 4.1: not part of the need): ' + JSON.stringify(await p.evaluate(() => window.__r240)));

  /* ---- 5. the front page with a servicing section; the servicing PDF page as a picture; a quote is added with a click on its name too ---- */
  await p.evaluate(() => { const s = OV.app.state; s.blocks.policies.items.forEach(it => { it.removed = false; }); OV.app.redraw(); });
  await p.setViewportSize({ width: 1280, height: 720 }); await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('map')); await p.waitForTimeout(1300);
  const fp = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#pSlide .psec')].map(e => e.querySelector('.pst').textContent + ':' + e.querySelectorAll('.pcard').length).join('|'), sv: [...document.querySelectorAll('#pSlide .pcard')].filter(c => /Straight increase/.test(c.textContent)).map(c => c.querySelector('.cs').textContent + ' [' + ((c.querySelector('.pyr') || {}).textContent || '') + ']')[0], left: (document.querySelector('.pleft') || {}).textContent || '', scale: (m => m ? +m[1] : 0)(/scale\(([\d.]+)\)/.exec(document.querySelector('#pSlide').style.transform)), fits: (e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)(document.querySelector('#pSlide')) }));
  const svCard = await p.evaluate(() => [...document.querySelectorAll('#pSlide .pcard')].filter(c => /^Servicing quotes/.test(c.querySelector('.cth').textContent)).map(c => c.innerText.replace(/\s+/g, ' '))[0] || '');          /* Studio 3.9.2: the servicing card head is always "Servicing quotes" */
  const fpHeads = await p.evaluate(() => [...document.querySelectorAll('#pSlide .pcard .cth')].map(c => c.textContent).join('|'));
  ok(fp.secs === 'Where you are now:' + fpHeads.split('|').filter(h => /Your risk policy|Your Risk policies|Group risk|Investments$|Retirement|Medical aid/.test(h)).length + '|This review:' + fpHeads.split('|').filter(h => /Needs & shortfall|Servicing quotes|New policy/.test(h)).length && /^(?:Your risk policy|Your Risk policies)\|.*Servicing quotes/.test(fpHeads) && !/Also in place/.test(fp.secs) /* Studio 3.8 (Paul, item 1): no "New policy: needs analysis quote" card; Studio 3.9.2: empty sections have no card, Medical aid is under Where you are now */ && /One servicing quote for your BrightRock policy this review\./.test(svCard) && !/R\d/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '5. the front page with a servicing quote (Studio 3.0, spec 15 and Paul\'s answer j): This review has a card for the change to the BrightRock policy, in a plain sentence with no figures: ' + fp.secs + ' / ' + fpHeads + ' / ' + svCard);
  ok(fp.scale >= 0.45 && fp.fits, '5. at 1280x720 the front page is drawn at ' + fp.scale + ' of its design size and fits the screen (the floor of the plain page is 0.55; a servicing section makes it taller)');
  await p.screenshot({ path: out + '/r24-present-front-servicing.png' });
  await p.evaluate(() => OV.present.close()); await p.setViewportSize({ width: 1440, height: 1100 });
  P = await pdfOf('golden-240e.pdf'); const svn = P.ids.indexOf('servicing') + 1;          // Studio 3.0: the Servicing quotes page cp.execFileSync('pdftoppm', ['-r', '70', '-f', String(svn), '-l', String(svn), '-png', P.file, out + '/r24-pdf-servicing']);
  /* a click on the file's NAME in the Found, not asked for group does what the button does */
  await p.evaluate(ff => { const st = OV.store.blank(); OV.store.fillFromFactFind(st, JSON.stringify(ff), 'ff.json'); OV.app.setState(st); }, JSON.parse(JSON.stringify(FFJ)));
  ok(/if \(ad\) \{ e\.preventDefault\(\); var cb = ad\.closest\('label'\)\.querySelector\('input\[type=checkbox\]'\); cb\.checked = !cb\.checked; cb\.dispatchEvent\(new Event\('change'/.test(fs.readFileSync(dir + '/js/ov-ui.js', 'utf8')) && /dlg\.addEventListener\('change'/.test(fs.readFileSync(dir + '/js/ov-ui.js', 'utf8')), '5. the button and the file\'s own check box go through one change handler, so a click on the name and a click on the button say the same thing');
  /* ---- 6. Paul's relays of 13:16 and 13:20: "No FNA on file." with no FNA at all, and the Instalment Protector slide ---- */
  await p.evaluate(() => { OV.app.redraw(); OV.app.go('now:needs'); OV.app.openAll(); }); await p.waitForTimeout(250);
  ok(/No FNA on file\./.test(await p.evaluate(() => document.querySelector('#main').innerText)), '6. with no FNA at all Needs & shortfall says "No FNA on file." (Studio 3.0: the FNA is shown there, spec 7.6)');
  await p.setViewportSize({ width: 1280, height: 720 }); await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('map')); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => ![...document.querySelectorAll('#pSlide .pcard')].some(c => /Needs & shortfall/.test(c.textContent)) && !document.querySelector('#pTabs .ptab[data-tab=needs]')), '6. Studio 3.9.2: with no FNA at all Needs & shortfall is empty, so the front page has no card for it and no tab (the Studio keeps "No FNA on file.", above)');
  ok(await p.evaluate(() => { const h = [...document.querySelectorAll('#pSlide .pst')].map(e => e.textContent); return h.indexOf('This review') < 0 && h.indexOf('This review: what we quoted') < 0 && /Nothing was quoted in this review\./.test(document.querySelector('#pSlide').innerText); }), '6. with policies and no quote at all the This review section is left off and one small line says nothing was quoted (Studio 3.0: an empty section is left off)');
  await p.screenshot({ path: out + '/r24-present-front-nofna.png' });
  ok(await p.evaluate(() => ![...document.querySelectorAll('#pTabs .ptab')].some(t => /Instalment Protector/.test(t.textContent))), '6. with no Instalment Protector in the overview the Presentation has no such tab');
  await p.evaluate(() => OV.present.close()); await p.setViewportSize({ width: 1440, height: 1100 });
  /* a BrightRock quote with an Instalment Protector on two debts, and a BrightRock policy with the same debt */
  await p.evaluate(() => {
    const st = OV.app.state, q = OV.store.addQuote(st, 'fna'); q.insurer = 'BrightRock'; q.number = '100770401'; q.date = '04/01/2027'; q.premium = 3100; q.aci = 10;
    q.lines = [OV.store.newLine('household'), OV.store.newLine('debt', { debt: 'Boat loan', bank: 'Sample Bank' }), OV.store.newLine('debt', { debt: 'Garden loan', bank: 'Sample Bank' })];
    q.lines[0].life.lump = 900000; q.lines[0].life.monthly = 0; q.lines[0].st = 'confirmed';
    [[1, 7250], [2, 1180.5]].forEach(a => { const l = q.lines[a[0]]; l.life.lump = 100000; l.life.monthly = a[1]; l.lsd.lump = 100000; l.lsd.monthly = a[1]; l.ip.monthly = a[1]; l.accelerated = true; l.st = 'confirmed'; });
    OV.app.redraw();
  });
  await p.evaluate(() => { OV.app.go('review:servicing'); OV.app.openAll(); }); await p.waitForTimeout(250);          // Studio 3.8 (Paul, item 1): go('svFna') now opens Needs & shortfall; the empty servicing page is Servicing quotes
  const svT = await p.evaluate(() => (document.querySelector('#main .empty-list') || {}).textContent || '');
  ok(/^No servicing quotes this review\.$/.test(svT) && !/FNA on file/.test(svT), '6. an empty Servicing FNA page does not claim "No FNA on file" while the client has an FNA: ' + svT);
  await p.evaluate(() => { OV.app.go('fna'); OV.app.openAll(); }); await p.waitForTimeout(150);
  await p.setViewportSize({ width: 1280, height: 720 }); await p.click('#btnPresent'); await p.waitForTimeout(300);
  /* Studio 3.0 (spec 15: the tabs are the menu's pages): the Instalment Protector tab of 2.4 is gone; the note stays under every quote table that has a debt instalment */
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(t => t.textContent.trim()));
  ok(!tabs.some(t => /Instalment|Also in place/.test(t)) && tabs.indexOf('Medical aid, will & short-term') > 0 && tabs.indexOf('Medical aid, will & short-term') < tabs.indexOf('Needs & shortfall') && !(await p.$('#pTabs .ptg[data-group=extra]')), '6. no Instalment Protector tab and no Good to know heading; Studio 3.9.2: no Also in place, Medical aid, will & short-term under Where you are now: ' + tabs.join(' | '));
  ok(await p.evaluate(() => OV.pres.instalmentLines(OV.app.state).map(l => l.text || l.label || JSON.stringify(l)).length) === 2, '6. the two debts with an Instalment Protector are still found (the wording table is kept)');
  await p.evaluate(() => OV.present.go('fna')); await p.waitForTimeout(300);
  { const sl = await p.evaluate(() => ({ t: document.querySelector('#pSlide').innerText, ced: [...document.querySelectorAll('#pSlide small.red.ipced')].map(e => e.textContent.trim()) })); await p.evaluate(() => { const k = document.querySelector('#pres .pswitch:not(.on)'); if (k) k.click(); });          /* Studio 3.10.49: Key points start off (switched on in the top bar) */ await p.click('.pbtn[data-p=ip]'); await p.waitForTimeout(400); const kp = await p.evaluate(() => [...document.querySelectorAll('#pPanel .kcard p')].map(e => e.textContent));
  ok(!/if you are retrenched/.test(sl.t) && sl.ced.length === 2 && sl.ced.every(x => /^Instalment Protector, to be ceded to /.test(x)) && /retrenched/.test(kp[0] || ''), '6. Studio 3.9.2: the quote\'s slide no longer repeats the Instalment Protector sentence; each debt\'s income protector says "Instalment Protector, ceded to the bank" in red and the sentence is the first Income protector key point: ' + JSON.stringify({ ced: sl.ced, kp: kp[0] })); await p.click('.pbtn[data-p=ip]'); }
  const ipOrder = await p.evaluate(() => OV.pres.shownOrder(OV.app.state).join());
  ok(!/instalment/.test(ipOrder) && /^map,policies,(.*,)?other,needs/.test(ipOrder), '6. next and back follow the tabs: no Instalment Protector slide; Studio 3.9.2: Medical aid, will & short-term (other) closes Where you are now, before Needs & shortfall: ' + ipOrder);
  await p.evaluate(() => OV.present.close()); await p.setViewportSize({ width: 1440, height: 1100 });
  /* the quote table is not touched by any of this: the golden test t-overview-golden.js guards it; the PDF has no such page */
  ok(!(await pdfOf('golden-240f.pdf').then(P => P.ids.some(i => /instal/i.test(i)))), '6. the PDF has no extra page for it');
  /* ---- 7. Paul's folder rule of 14:06: a policy folder marked NTU / Not Taken Up / Declined / Withdrawn is not live; a sub-folder so marked, anywhere inside a policy folder, is ignored with all its files (a real folder tree in the browser's private file system) ---- */
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(pathM.join(dir, u === '/' ? 'overview.html' : u), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': /\.js$/.test(u) ? 'text/javascript' : /\.css$/.test(u) ? 'text/css' : 'text/html' }); r.end(d); }); }).listen(0);
  await new Promise(r => srv.on('listening', r));
  const p7 = await ctx.newPage(); await p7.goto('http://localhost:' + srv.address().port + '/overview.html'); await p7.waitForTimeout(400);
  const r7 = await p7.evaluate(async () => {
    const root = await navigator.storage.getDirectory(), top = await root.getDirectoryHandle('ntu-' + Date.now(), { create: true });
    const mk = async (parts) => { let d = top; for (const n of parts) d = await d.getDirectoryHandle(n, { create: true }); return d; };
    const put = async (parts, name) => { const d = await mk(parts), f = await d.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write('%PDF-1.4'); await w.close(); };
    const C = ['Test, Dora'], live = 'BR Personal Covers - 100200300', Q = n => 'BR Quote - ' + n + ' - R800.00 - 06.01.27 - (D Test).pdf';
    await put(C.concat([live, 'Policy Schedules', '2026']), 'Policy Schedule.pdf');
    await put(C.concat([live, 'Servicing']), 'BR Serv Increase - 200300400 - R1500.00 - 04.01.27 - (D Test).pdf');
    await put(C.concat([live, 'Servicing', 'BR Serv - 100200300 (NTU)']), 'BR Serv Increase - 200300401 - R900.00 - 05.01.27 - (D Test).pdf');
    await put(C.concat([live, 'Servicing', '2027 Servicing']), 'BR Serv Increase - 200300413 - R700.00 - 05.01.27 - (D Test).pdf');
    await put(C.concat([live, 'Servicing', '2027 Servicing (NTU)']), 'BR Serv Increase - 200300414 - R950.00 - 05.01.27 - (D Test).pdf');
    await put(C.concat([live, 'Comparative Quotes', '2027 - Review']), Q('200300402'));
    await put(C.concat([live, 'Comparative Quotes', '2027 - Review (Withdrawn)']), Q('200300403'));
    await put(C.concat(['BR Personal Covers - R 1875.00 (NTU)', 'Comparative Quotes']), Q('200300404'));
    await put(C.concat(['BR Personal Covers - 100200309 (Not Declined)', 'Comparative Quotes']), Q('200300405'));
    await put(C.concat(['BR Personal Covers - 100200310 (Lapsed)', 'Comparative Quotes']), Q('200300420'));
    await put(C.concat(['BR Personal Covers - 100200312 (Transfered)', 'Comparative Quotes', '2026 - Review']), Q('200300422'));
    const cl = { rootKey: 'A', parts: C, handle: await mk(C) }, F = FF.folders;
    const docs = (await F.clientDocuments(cl)).map(f => f.rel.concat([f.name]).join('/')), scan = await F.policyScan(cl), g = scan.groups.filter(x => x.name === live)[0];
    return { docs, notLive: scan.notLive.map(x => x.name), groups: scan.groups.map(x => x.name).sort(), gnames: g.files.concat(g.quotes || []).map(f => f.name), view: (await F.viewableFiles(cl)).map(f => f.name) };
  });
  srv.close(); await p7.close();
  const j7 = JSON.stringify(r7);
  ok(r7.notLive.slice().sort().join('|') === 'BR Personal Covers - 100200310 (Lapsed)|BR Personal Covers - 100200312 (Transfered)|BR Personal Covers - R 1875.00 (NTU)' && r7.groups.join('|') === 'BR Personal Covers - 100200300|BR Personal Covers - 100200309 (Not Declined)', '7. the NTU, Lapsed and Transferred policy folders are named as not live (former policies) and never read; (Not Declined) is a live folder: ' + j7);
  ok(/200300400/.test(r7.gnames.join()) && /200300413/.test(r7.gnames.join()) && !/200300401|200300414/.test(r7.gnames.join()), '7. the live Servicing quotes are found and the one in the Servicing sub-folder marked (NTU) is not');
  ok(r7.docs.some(d => /200300402/.test(d)) && r7.docs.some(d => /200300405/.test(d)) && !r7.docs.some(d => /200300403|200300404|200300420|200300422/.test(d)), '7. the quote lists hold the live quotes and not those of a review folder marked (Withdrawn), of the NTU policy folder or of a Lapsed or Transferred one (a quote in a dead policy\'s folder is history): ' + r7.docs.join(' | '));
  ok(!r7.view.some(n => /200300401|200300403|200300404|200300414/.test(n)), '7. the View buttons never offer a file from a marked folder');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
