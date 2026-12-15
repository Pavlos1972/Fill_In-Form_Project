/* The Client Overview, stage 6, on the real page (page 0.5): the change moment pay-out typed under a BrightRock quote and under one of our BrightRock policies (and then in the PDF and the Presentation), a comparative
   quote tailored to what the insurer prints, and a review year started from a saved overview (what carries over, the checks, last year's file untouched, unsaved changes refused). Invented client ("Test Client"): no real client data. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Test' }, sname: { v: 'Client' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '20/11/2031' }, dd_cover: { v: 'R 500 000.00' }, ma: { v: 'Medical aid' }, ma_prov: { v: 'Test Medical' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'Client', cost: 'R 5 000.00' } }, { d: { name: 'Ben', sname: 'Client', cost: 'R 5 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }, { d: { type: 'Vehicle finance', prov: 'Test Bank', desc: 'Car loan', inst: 'R 4 000.00', bal: '200000', term: '60' } }, { d: { type: 'Credit card', prov: 'Test Bank', desc: 'Credit card', inst: 'R 1 500.00', bal: '50000' } }],
    risk: [{ d: { prov: 'Other Insurer', spend: 'R 1 200.00', broker: 'Other broker' } }, { d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }], ret_pp: [], ret_ra: [{ d: { prov: 'Test RA Co', val: 'R 50 000.00', contrib: 'R 600.00', broker: 'Paul K' } }], inv: [{ d: { type: 'Unit trust', prov: 'Test Funds', val: 'R 20 000.00', prem: 'R 500.00', broker: 'Other broker' } }],
    bfred: [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 1 400.00' } }], raq: [{ d: { req: 'Request a quote', ins: 'Old Mutual', monthly: '5000', lump: '' } }], invq: [] } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1600, height: 900 } }); await require('./answer-type.js')(ctxA); await require('./allpages.js')(ctxA); const p = await ctxA.newPage();          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll());          // the page starts folded (See more); this test is about what is inside
  await p.evaluate(t => {
    const A = OV.app, s = A.state; A.fillFactFindText(t, 'ff.json'); s.header.overviewDate = '05/01/2027'; s.header.astuteDate = '20/12/2026';
    const q = OV.store.addQuote(s, 'fna'); q.number = '100000001'; q.aci = 10; q.premium = 2900; q.date = '02/01/2027';          /* Studio 3.0: a quote of this review (the review year is the overview date's); a 2026 FNA would be the last FNA, on Needs & shortfall */ q.lines.filter(l => l.type === 'household')[0].life.lump = 800000; q.lines.filter(l => l.type === 'household')[0].life.monthly = 5000;
    const mine = s.blocks.policies.items.filter(i => i.wr)[0]; mine.insurer = 'BrightRock'; mine.policyNo = 'P-555'; mine.premium = 900; mine.lines.push(OV.store.newLine('household', { life: { lump: 600000, monthly: 4000 } }));
    A.redraw();
  }, JSON.stringify(FFJ));
  const text = sel => p.evaluate(s => s === '#pSlide' && window.__allText ? window.__allText(s) : document.querySelector(s).innerText, sel);          // Studio 3.10.49: a Presentation page split into sub-tabs is read on every sub-tab
  const checks = () => p.evaluate(() => document.querySelector('#checks').textContent);                 // the folded list of every individual check is in it too

  /* ---- 1. a pay-out typed under a BrightRock quote ---- */
  await p.evaluate(() => OV.app.go('fna')); await p.waitForTimeout(60);
  /* Studio 3.5.1 (Paul 16:19, 16:21): nothing in the pay-out is typed: it comes only from a guide document (Add guide); here the block is set as a guide reading sets it */
  ok(await p.evaluate(() => !!document.querySelector('.cmpmiss [data-addguide]') && !document.querySelector('[data-addcmp]')), '1. a BrightRock quote without a pay-out offers Add guide (nothing to type)');
  ok(/No change moment pay-out guide on file, and the quote does not say whether it has one \(CP/.test(await checks()), '1. and the checks ask for the guide (Paul 16:23)');
  await p.evaluate(c => { OV.app.state.blocks.fna.quotes[0].cmp = c; OV.app.redraw(); }, { number: '100000001', asAt: '01/12/2026', rows: [{ key: 'total', today: 30000, projected: 80000, payoutText: '31/12/2046' }, { key: 'retirement', today: 20000, projected: 60000, payoutText: '31/12/2046' }], st: 'verify', by: 'page', src: { kind: 'cmp', file: 'BR CMPO - 100000001.pdf' } }); await p.waitForTimeout(60);
  ok(!/guide on file, and the quote does not say/.test(await checks()), '1. a pay-out read from the guide answers the check');
  ok(await p.evaluate(() => !document.querySelector('[data-addcmpchild]') && !document.querySelector('[data-delcmprow]') && !document.querySelector('details.fixq table.payout') && document.querySelectorAll('table.payout.guide thead tr:last-child th').length === 4 && !document.querySelector('table.payout.guide input')), '1. the pay-out table has four columns, no x, no + row and no box (rows come only from the guide)');
  await p.evaluate(() => { OV.app.state.blocks.fna.quotes[0].cmp.number = '999'; OV.app.redraw(); }); ok(/CP 999/.test(await checks()) && /not for this quote/.test(await checks()), '1. a pay-out for another CP number is flagged');
  await p.evaluate(() => { OV.app.state.blocks.fna.quotes[0].cmp.number = '100000001'; OV.app.redraw(); });
  await p.click('[data-delguide]'); await p.waitForTimeout(40); ok(await p.evaluate(() => OV.app.state.blocks.fna.quotes[0].cmp === null && !!document.querySelector('[data-addguide]')), '1. Remove guide takes the guide and its block out (after asking) and Add guide is back');
  await p.evaluate(c => { OV.app.state.blocks.fna.quotes[0].cmp = c; OV.app.redraw(); }, { number: '100000001', asAt: '01/12/2026', rows: [{ key: 'total', today: 30000, projected: 80000, payoutText: '31/12/2046' }, { key: 'retirement', today: 20000, projected: 60000, payoutText: '31/12/2046' }], st: 'verify', by: 'page', src: { kind: 'cmp', file: 'BR CMPO - 100000001.pdf' } }); await p.waitForTimeout(60);

  /* ---- 2. a comparative quote tailored to what the insurer prints ---- */
  await p.evaluate(() => { OV.app.go('comparative'); OV.store.addQuote(OV.app.state, 'comparative'); OV.app.redraw(); OV.app.openAll(); }); await p.waitForTimeout(60);          // round 2.0: a quote is added whole, from its document
  ok(/^Comparative/.test(await text('[data-sec="comparative"] .qcard')) && /Whole of life/.test(await p.evaluate(() => [...document.querySelectorAll('[data-sec="comparative"] .qcard input')].map(i => i.value).join(' ') + ' ' + [...document.querySelectorAll('[data-sec="comparative"] .qcard tr.ln')].map(r => r.textContent).join(' ')))          /* Studio 3.10.11 (item 9): the lines are plain text */, '2. a comparative quote is its own block on New policy quotes, its kind first (Studio 3.0, spec 8: the old typing hint is gone, the lines come from the document)');
  ok(await p.evaluate(() => document.querySelectorAll('[data-sec="comparative"] .qcard .adders .addrow').length === 0 && !document.querySelector('[data-sec="comparative"] .qcard .xbtn')), '2. no add buttons and no remove column: its lines come only from the quote');
  ok(await p.evaluate(() => { const l = OV.app.state.blocks.comparative.quotes[0].lines; return l.length === 1 && l[0].label === 'Cover' && l[0].term === 'Whole of life'; }) && await p.evaluate(() => { const i = document.querySelector('[data-sec="comparative"] .qcard tr.ln input[data-p$=".label"]'), b = document.querySelector('[data-sec="comparative"] .qcard tr.ln b.qlabel'); return i ? i.value : b ? b.textContent : ''; }) === 'Cover'          /* Studio 3.10.11 (item 9): plain text */, '2. it starts with one "Cover" line, whole of life');
  await p.evaluate(() => { OV.store.setPath(OV.app.state, 'blocks.comparative.quotes.0.lines.0.life.lump', '450000', 'money'); OV.store.setPath(OV.app.state, 'blocks.comparative.quotes.0.lines.0.sev.lump', '100000', 'money'); });          /* Studio 3.10.11 (item 9): quote lines are plain text: the figures as a reading gives them */ await p.evaluate(() => { OV.store.setPath(OV.app.state, 'blocks.comparative.quotes.0.insurer', 'Old Mutual', 'text'); OV.store.setPath(OV.app.state, 'blocks.comparative.quotes.0.premium', '1700', 'money'); OV.app.redraw(); OV.app.openAll(); });          // Studio 3.5.3: a quote's details come from its document (no fold to type them): as a reading would
  const tot = await p.evaluate(() => document.querySelector('[data-sec="comparative"] .qcard [data-comp^="qtot"]').innerText.replace(/\s+/g, ' '));
  ok(/R450,000/.test(tot) && /R100,000/.test(tot) && /R1,700/.test(tot), '2. the totals follow: ' + tot.slice(0, 120));
  ok(await p.evaluate(() => OV.app.state.blocks.comparative.quotes[0].lines.length) === 1, '2. and it still has its one Cover line (nothing can be added by hand to a quote that has lines)');

  /* ---- 3. one of our BrightRock policies ---- */
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(60);          /* Studio 3.10.9: each policy's See more details (and its pay-out with Add guide) open in its card's tr.pmore */
  ok(await p.evaluate(() => [...document.querySelectorAll('tr.pmore')].filter(c => c.querySelector('h3') && /BrightRock/.test(c.querySelector('h3').textContent) && c.querySelector('[data-addguide]')).length) === 1, '3. one of our BrightRock policies offers Add guide; another broker\'s policy does not');
  await p.evaluate(() => { const it = OV.app.state.blocks.policies.items.filter(i => i.wr)[0]; it.cmp = { number: 'P-555', rows: [{ key: 'total', today: 12000, projected: 33000 }], st: 'verify', by: 'page' }; OV.app.redraw(); }); await p.waitForTimeout(60);          /* Studio 3.5.1: as a guide reading sets it */

  /* ---- 4. the PDF and the Presentation show them, with the same figures ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/review-overview.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const page = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  const fnaPg = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids.indexOf('needs') + 1)          /* Studio 3.8 (Paul, item 1): the FNA and its pay-out are on Needs & shortfall (Studio 3.0 had New policy quotes) */, polPg = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids.indexOf('policies') + 1);          // round 2.0: the pages follow the four headings, so their numbers are looked up
  ok(fnaPg > 0 && /Your change moment pay-out/.test(page(fnaPg)) && /R30,000/.test(page(fnaPg)) && /R80,000/.test(page(fnaPg)) && /R20,000/.test(page(fnaPg)) && /31\/12\/2046/.test(page(fnaPg)), '4. the PDF prints the typed pay-out under the quote');
  ok(/Your change moment pay-out/.test(page(polPg)) && /R12,000/.test(page(polPg)) && /R33,000/.test(page(polPg)), '4. and under our BrightRock policy on the policies page');
  const cmpPage = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids.indexOf('newq') + 1);          /* Studio 3.0: the comparative quotes are on New policy quotes */                       // a page with nothing to say is left out, so the number is looked up
  ok(cmpPage > 0 && /Whole of life/.test(page(cmpPage)) && /R450,000/.test(page(cmpPage)) && /Cover/.test(page(cmpPage)), '4. a comparative quote with its own line is on the New policy quotes page (page ' + cmpPage + ')');
  await p.click('#btnPresent'); await p.waitForTimeout(150);
  await p.evaluate(() => { OV.present.go('fna'); const b = document.querySelector('#pSlide .psub[data-s="cmp"]'); if (b) b.click(); }); await p.waitForTimeout(100);          // Studio 3.8 (Paul, item 1): no FNA quote tab; the pay-out is a sub-tab of Needs & shortfall
  const pv = await text('#pSlide'); ok(/Total for all your needs/.test(pv) && /R30,000/.test(pv) && /R80,000/.test(pv) && /R20,000/.test(pv), '4. the Presentation shows the typed pay-out in its tab');
  const money = s => (s.match(/R\d[\d,]*(?:\.\d\d)?/g) || []);
  const got = new Set();
  for (const [id, pol] of [['policies', undefined], ['policies', 0], ['policies', 1]]) { await p.evaluate(a => OV.present.go(a[0], undefined, a[1]), [id, pol]); await p.waitForTimeout(40); money(await text('#pSlide')).forEach(x => got.add(x)); if (pol !== undefined && await p.evaluate(() => { const b = document.querySelector('#pSlide .psub[data-s="cmp"]'); if (b) b.click(); return !!b; })) { await p.waitForTimeout(40); money(await text('#pSlide')).forEach(x => got.add(x)); } }          // Studio 3.9.1 (Paul's ruling 15:48): a policy's pay-out is behind its sub-tab
  const pdfSet = new Set(money(page(2).replace(/\s+/g, ' '))), onlyP = [...got].filter(x => !pdfSet.has(x)), onlyF = [...pdfSet].filter(x => !got.has(x));
  ok(onlyP.length === 0 && onlyF.length === 0, '4. the policies page and the Presentation hold the same figures, the policy\'s pay-out included' + (onlyP.length ? ' (only in the Presentation: ' + onlyP + ')' : '') + (onlyF.length ? ' (only in the PDF: ' + onlyF + ')' : ''));
  await p.evaluate(() => { OV.present.go('policies', undefined, 1); });
  ok(/Your change moment pay-out/.test(await text('#pSlide')) || /Your change moment pay-out/.test(await p.evaluate(() => { OV.present.go('policies', undefined, 0); return document.querySelector('#pSlide').innerText; })), '4. a policy\'s lines in the Presentation are followed by its pay-out');
  await p.click('#pBtnClose'); await p.waitForTimeout(40);

  /* ---- 5. a review year ---- */
  const savedJson = await p.evaluate(() => { OV.check.settleAll(OV.app.state); return OV.store.toJSON(OV.app.state); });          // Studio 3.5: what the current Fact Find gives is filled before the file is saved (else opening it fills it and asks to save again)
  await p.evaluate(() => OV.app.redraw());
  await p.click('#moreMenu summary'); await p.click('#btnReview'); await p.waitForTimeout(60);
  ok(/Save this overview first/.test(await text('#toast')) && await p.evaluate(() => !OV.app.state.header.previous), '5. with unsaved changes a review is refused: "Save this overview first"');
  await p.setInputFiles('#fileIn', { name: 'WR Overview - 05.01.27 - (Client, Test).json', mimeType: 'application/json', buffer: Buffer.from(savedJson) }); await p.waitForTimeout(300);
  const oldBefore = await p.evaluate(() => { window.__old = OV.app.state; return JSON.stringify(OV.app.state); });
  await p.click('#moreMenu summary'); await p.click('#btnReview'); await p.waitForTimeout(150);
  const rv = await p.evaluate(() => { const s = OV.app.state; return { prev: s.header.previous, date: s.header.overviewDate, meet: s.header.meetingDate, astute: s.header.astuteDate, quotes: ['fna', 'shortfallQuote', 'reduced', 'comparative'].map(k => s.blocks[k].quotes.length).join(), pol: s.blocks.policies.items.length, grp: s.blocks.group.items.length, same: s === window.__old, name: document.querySelector('#meta .fn').innerText }; });
  ok(rv.prev && rv.prev.date === '05/01/2027' && /WR Overview - \(Client, Test\) - updated 05\.01\.27/.test(rv.prev.file) && !rv.same, '5. the new review is linked to last year\'s overview: ' + JSON.stringify(rv.prev));
  const shownQ = await p.evaluate(() => { const s = OV.app.state; return [].concat(...['fna', 'shortfallQuote', 'reduced', 'comparative'].map(k => s.blocks[k].quotes)).filter(q => OV.calc.quoteRole(s, q).role === 'proposal').length; });          // Studio 3.6: last year's quotes come along as History, none is this review's
  ok(shownQ === 0 && rv.meet === null && rv.astute === null && rv.pol === 2 && rv.grp === 1, '5. no quote of this review (last year\'s are History), the meeting date and the Astute date start empty; the policies and the group benefit are carried (' + rv.pol + ' policies)');
  ok(rv.date !== '05/01/2027' && !rv.name.includes('05.01.27'), '5. it has today\'s date and so a file name of its own: ' + rv.name);
  ok(/A review of the overview of 05\/01\/2027/.test(await text('#meta')) && /carried over from last year/.test(await checks()), '5. the side cards say it is a review and that items still wait for a document');
  ok(/items carried over from the overview of 05\/01\/2027/.test(await text('#toast')), '5. the message says how many items were carried over');
  ok(await p.evaluate(s => JSON.stringify(window.__old) === s, oldBefore), '5. last year\'s overview is exactly as it was');
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(40);
  const before = (await checks()).match(/(\d+) items? w/)[1];
  await p.fill('.qcard:nth-of-type(1) input[data-p$=".premium"]', '1250'); await p.evaluate(() => OV.app.redraw());
  const after = (await checks()).match(/(\d+) items? w/);
  ok(!after || +after[1] === +before - 1, '5. typing a figure checks that item: ' + before + ' waiting, then ' + (after ? after[1] : 'none'));
  const rtrip = await p.evaluate(() => { const s = OV.store.fromJSON(OV.store.toJSON(OV.app.state)); return s.header.previous && s.header.previous.date; });
  ok(rtrip === '05/01/2027', '5. the link survives saving and opening');
  ok(errs.length === 0, '6. no page error: ' + errs.join(' | '));
  await b.close(); process.exit(bad ? 1 : 0);
})();
