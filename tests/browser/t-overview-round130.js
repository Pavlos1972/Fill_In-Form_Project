/* Client Overview Studio 1.3 on the real page: Paul's FOUR PILLARS and, from 25 November 08:30, loadings and exclusions PER PILLAR, not per line ("a loading would apply NOT to individual line items BUT to pillars: life, disability, severe and
   ICB"). One invented client ("Pillar, Pia"), an accepted FNA quote with a counter offer whose letter has a loading under each of the four pillars and two exclusions, every line type with real amounts (household, child care, a debt with an
   instalment protector, death-related, additional expense). What it proves, on the Studio's screen, in the Presentation and in the PDF:
   (1) NO red reference sits on any line's cell (household, child care, debt, death-related, additional expense); (2) the Loadings and exclusions row under the totals carries each PILLAR's loading and exclusion once, in the pillar's column
       (Life cover, Severe illness, Lump sum disability, Income protector); (3) the terms table says one pillar for each loading (Income protector, Lump sum disability, Life cover, Severe illness), an exclusion printed in two cells lists
       its two pillars, and the words "severe illness and income protector" appear nowhere.
   Screenshots r16-pillars-studio, r16-pillars-pres, r16-pillars-terms, r16-pillars-pdf, r16-overview-cards. */
const cp = require('child_process');
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const v = x => ({ v: x });
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: v('Pia'), sname: v('Pillar'), net: v('R 90 000.00'), ip_age: v('65'), date: v('20/11/2026') }, l: { kids: [], debts: [], risk: [] } };
const LINE = { type: 'household', life: { lump: 500000, monthly: 4000 }, sev: { lump: 200000 }, lsd: { lump: 300000, monthly: 2000 }, ip: { monthly: 15000 }, abi: 5 };
const CHILD = { type: 'child', name: 'Ann', sname: 'Pillar', life: { lump: 100000, monthly: 3000 }, abi: 5 };
const DEBT = { type: 'debt', debt: 'Home loan', bank: 'Test Bank', life: { lump: 1000000, monthly: 14000 }, ip: { monthly: 14000 }, abi: 0, accelerated: false };
const DEATH = { type: 'death', life: { lump: 500000, monthly: 2500 }, abi: 3 };
const DREAD = { type: 'dread', sev: { lump: 150000 }, abi: 3 };
const LETTER = { originalNumber: '400500600', revisedNumber: '400500777', origPremium: 5000, revPremium: 5420, startDate: '01/12/2026', expires: '20/12/2026', termsPage: 3, exclusionsPage: 4, cells: [
  { need: 'needs', column: 'recover', loading: 9, exclusions: ['4*'] }, { need: 'needs', column: 'permanent', loading: 14, exclusions: ['5*'] }, { need: 'needs', column: 'death', loading: 6, exclusions: [] }, { need: 'dread', column: 'recover', loading: 11, exclusions: ['4*'] }],
  exclusions: [{ no: '4*', type: 'Medical', what: 'No cover for conditions of the lower back', page: 4 }, { no: '5*', type: 'Occupational', what: 'No cover for a hazardous pursuit', page: 4 }], notes: null };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs of its own
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [];
  const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); }); p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 400)); }); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  /* Studio 3.8 (Paul, item 1): an FNA has no quote tab in the Presentation and its counter offers are shown with it on Needs & shortfall, so this
     pillar test uses a REDUCED quote and its counter offer (the same tables, the same references, the same terms) */
  await p.evaluate(({ ff, LINE, CHILD, DEBT, DEATH, DREAD, LETTER }) => {
    const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json');
    const lines = () => [LINE, CHILD, DEBT, DEATH, DREAD].map(l => JSON.parse(JSON.stringify(l)));
    const q = OV.docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: '400500600', date: '19/11/2026', premium: 5000, lines: lines() }, 'BR FNA - 400500600.pdf').quote;
    OV.store.setStatus(s, 'blocks.reduced.quotes.0', 'accepted'); OV.store.setUw(s, 'blocks.reduced.quotes.0', 'both');
    OV.docs.applyCounterLetter(s, q, LETTER, 'Pia cover terms (Cover Proposal 400500600 400500777).pdf');
    OV.docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: '400500777', date: '28/11/2026', premium: 5420, aciText: 'Premiums rise with the age adjuster', lines: lines() }, 'Pia Cover Proposal 400500777.pdf', { counterOf: q.id });
    OV.app.setState(s); OV.app.openAll();
  }, { ff: FFJ, LINE, CHILD, DEBT, DEATH, DREAD, LETTER });
  await p.evaluate(() => OV.app.go('reduced')); await p.waitForTimeout(600);
  const S = await p.evaluate(() => OV.app.state), cnt = S.blocks.reduced.quotes[1];
  ok(S.blocks.reduced.quotes.length === 2 && cnt.counterOf === S.blocks.reduced.quotes[0].id && cnt.lines.length === 5 && cnt.terms.loadings.length === 4 && cnt.terms.exclusions.length === 2, '0. the counter offer has its five lines, four loadings (one under each pillar) and two exclusions');

  /* ---- 1 and 2. the Studio's table ---- */
  const grid = await p.evaluate(() => [...document.querySelectorAll('[data-row="blocks.reduced.quotes.1"] table.qlines tr.ln')].map(r => ({ label: r.querySelector('td').textContent.replace(/\s+/g, ' ').trim(), cells: [...r.querySelectorAll('td.c')].slice(0, 4).map(td => ({ refs: [...td.querySelectorAll('small.rednote.ref')].map(x => x.textContent).join('|'), main: ([...td.querySelectorAll('input')].map(i => i.value).join(' ') + ' ' + [...td.childNodes].filter(n => !(n.nodeType === 1 && /ref|foot|bd|via|rednote/.test(n.className || ''))).map(n => n.textContent).join(' ')).replace(/\s+/g, ' ').trim() })) })));
  ok(grid.length === 5, '1. the Studio draws the five lines: ' + grid.map(g => g.label.slice(0, 18)).join(' / '));
  ok(grid.every(g => g.cells.every(c => !c.refs)), '1. NO red reference on any line of the Studio\u2019s table (household, child care, debt, death-related, additional expense): ' + JSON.stringify(grid.map(g => g.cells.map(c => c.refs))));
  ok(await p.evaluate(() => document.querySelectorAll('[data-row="blocks.reduced.quotes.1"] table.qlines tr.ln small.rednote.ref').length === 0 && document.querySelectorAll('[data-row="blocks.reduced.quotes.1"] table.qlines tr.tot.refs small.rednote.ref').length === 7), '1. and none anywhere but the Loadings and exclusions row (seven references: four loadings, and the two exclusions in the columns of the pillars they apply to: exclusion 4* is under two)');
  const tot = await p.evaluate(() => [...document.querySelectorAll('[data-row="blocks.reduced.quotes.1"] tr.tot.refs td.c')].map(td => [...td.querySelectorAll('small.rednote.ref')].map(x => x.textContent).join('|')));
  ok(JSON.stringify(tot) === JSON.stringify(['+6% loading', '+11% loading|Exclusion 4*', '+14% loading|Exclusion 5*', '+9% loading|Exclusion 4*']), '2. the Loadings and exclusions row carries each pillar’s loading and exclusion once, in its column (life, severe illness, lump sum disability, income protector): ' + JSON.stringify(tot));
  /* Studio 3.8.1 (Paul's rule of 02/12/2026): no Correct by hand fold, so the loadings and exclusions are read from the one summary every page shows */
  const terms = await p.evaluate(() => { const c = document.querySelector('[data-row="blocks.reduced.quotes.1"]'); return { ld: [...c.querySelectorAll('ul.uwld li')].map(li => [li.getAttribute('data-pillar'), li.querySelector('b').textContent.trim()]), ex: [...c.querySelectorAll('.uwex .pil')].map(e => e.textContent.trim()) }; });
  ok(terms.ld.length === 4 && ['life', 'sev', 'lsd', 'ip'].every(k => terms.ld.some(x => x[0] === k)) && terms.ld.every(x => !/,| and /.test(x[1])), '4. each loading names ONE pillar: ' + terms.ld.map(x => x.join('=')).join(' | '));
  ok(terms.ld.filter(x => x[0] === 'sev').every(x => !/recover from/i.test(x[1])), '4. the additional expense loading is severe illness, never "recover from": ' + JSON.stringify(terms.ld.filter(x => x[0] === 'sev')));
  ok(terms.ex.length === 2 && terms.ex.some(t => /,/.test(t) && /Severe illness/i.test(t) && /income protector/i.test(t)) && terms.ex.some(t => /^Lump sum disability$/i.test(t)), '4. an exclusion printed in two cells lists its two pillars, one in one: ' + terms.ex.join(' | '));
  const all = await p.evaluate(() => document.body.innerText + ' ' + document.body.textContent);
  ok(!/severe illness and income protector/i.test(all), '4. the combined label is nowhere on the screen');
  await p.locator('[data-row="blocks.reduced.quotes.1"]').screenshot({ path: out + '/r16-pillars-studio.png' });

  /* ---- the Presentation ---- */
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(700);
  const card = await p.evaluate(() => [...document.querySelectorAll('#pSlide .pcard')].map(c => c.querySelector('.cth').textContent + ' | ' + c.querySelector('.cs').textContent).filter(t => /^New policy: reduced quote/.test(t))[0] || '');          // Studio 3.0: the card heading is "New policy: reduced quote"
  ok(/The insurer has sent a counter offer for this more affordable cover, and we.ll go through it with you\./.test(card), '4b. the Overview page\u2019s reduced quote card says what stands: "' + card + '"');
  await p.screenshot({ path: out + '/r16-overview-cards.png' });
  await p.evaluate(() => OV.present.go('reduced')); await p.waitForTimeout(500);
  await p.evaluate(() => { const c = document.querySelector('#pres .pchip[data-act=q][data-i="1"]'); if (c) c.click(); });          /* Studio 3.10.29 (item 1): the signed quote and its counter offer are on ONE page (the 3.10.21 rule withdrawn); the counter offer's table is the last of the chain */ await p.waitForTimeout(600);
  const pg = await p.evaluate(() => [...((function () { const c = [...document.querySelectorAll('#pres .pchain')].pop(); return c || document.querySelector('#pres'); })()).querySelectorAll('.ptbl tr[data-label]')].map(r => ({ label: r.getAttribute('data-label'), cells: [...r.children].slice(2, 6).map(td => ({ refs: [...td.querySelectorAll('small.rednote.ref')].map(x => x.textContent).join('|'), main: [...td.childNodes].filter(n => !(n.nodeType === 1 && /ref|foot|bd|via|rednote|bdesc/.test(n.className || ''))).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() })) })));
  ok(pg.length === 5, '5. the Presentation draws the five lines: ' + pg.map(g => g.label).join(' / '));
  ok(pg.every(g => g.cells.every(c => !c.refs)) && await p.evaluate(() => document.querySelectorAll('#pres .ptbl tr[data-label] small.rednote.ref').length === 0), '5. NO red reference on any line of the Presentation\u2019s table');
  const ptot = await p.evaluate(() => { const r = document.querySelector('#pres .ptbl tr.tot.refs'); return r ? [...r.children].slice(1, 5).map(td => [...td.querySelectorAll('small.rednote.ref')].map(x => x.textContent).join('|')) : null; });
  ok(JSON.stringify(ptot) === JSON.stringify(['+6% loading', '+11% loading|Exclusion 4*', '+14% loading|Exclusion 5*', '+9% loading|Exclusion 4*']), '5. the Presentation\u2019s Loadings and exclusions row carries the same, pillar by pillar: ' + JSON.stringify(ptot));
  await p.screenshot({ path: out + '/r16-pillars-pres.png' });
  await p.click('#pres .psub[data-s=uw]'); await p.waitForTimeout(500);
  const pu = await p.evaluate(() => window.__allText('#pres').replace(/\s+/g, ' '));
  ok(/Income protector/.test(pu) && /Lump sum disability/.test(pu) && /Life cover/.test(pu) && /Severe illness/.test(pu) && /Severe illness, income protector/.test(pu) && !/severe illness and income protector/i.test(pu), '5. the Presentation’s terms tab names one pillar for each loading and lists the two pillars of the exclusion');
  await p.screenshot({ path: out + '/r16-pillars-terms.png' }); await p.evaluate(() => OV.present.close());

  /* ---- the PDF ---- */
  const pdfFile = out + '/r16-pillars.pdf', bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); fs.writeFileSync(pdfFile, Buffer.from(bytes));
  const pages = parseInt(/Pages:\s+(\d+)/.exec(cp.execFileSync('pdfinfo', [pdfFile]).toString())[1], 10), raw = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-raw', pdfFile, '-']).toString().replace(/\s+/g, ' ');
  let qp = 0; for (let i = 1; i <= pages; i++) { if (!qp && /Counter offer to BrightRock quote CP 400500600/.test(raw(i))) qp = i; }
  const qt = qp ? raw(qp) : '', after = qt.indexOf('Counter offer'), cqi = qt.search(/Counter offer (\(COL\) )?CP 400500777/), cq = after >= 0 && cqi >= 0 ? qt.slice(cqi) : '';          // Studio 3.10.49 item 2: the heading reads 'Counter offer (COL)'          // Studio 3.0: the heading reads "BrightRock Counter offer 400500777 · ..." (spec 8)
  ok(qp > 0 && ['+6% loading', '+14% loading', '+9% loading', '+11% loading', 'Exclusion 4*', 'Exclusion 5*'].every(t => cq.indexOf(t) >= 0), '6. the PDF carries every reference of the four pillars (page ' + qp + ')');
  ok(/Loadings and exclusions/.test(cq) && /Life cover \+6% loading/.test(qt) && /Severe illness \+11% loading/.test(qt) && /Lump sum disability \+14% loading/.test(qt) && /Income protector \+9% loading/.test(qt), '6. the PDF’s underwriting summary has a line for each pillar with its loading');
  ok(/4\* Severe illness, income protector No cover for conditions of the lower back/.test(qt) && /5\* Lump sum disability No cover for a hazardous pursuit/.test(qt), '6. and its exclusions: the two pillars of one, the one pillar of the other');
  ok(!/severe illness and income protector/i.test(qt), '6. the combined label is not in the PDF');
  if (qp) cp.execFileSync('pdftoppm', ['-f', String(qp), '-l', String(qp), '-r', '80', '-png', '-singlefile', pdfFile, out + '/r16-pillars-pdf']);

  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
