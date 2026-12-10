/* (Studio 3.10.12, Paul 10/12: "Yes, rewrite the quote golden screen and Presentation parts": rewritten once, the PDF part unchanged.) (Studio 3.9.2, Paul GO 04/12 16:37: the golden rewritten once for his three table changes: the bar without the rates, the Instalment Protector note in red, the hourglass Waiting period column.) Client Overview Studio 2.4, the HARD RULE (Paul, 30 November): "the quote table itself does NOT change". This script is the guard. It renders one invented BrightRock FNA quote (every line type: household, two children,
   three debts with an Instalment Protector, death-related, additional expense) and one other insurer's whole-of-life quote through the real page and keeps, as a GOLDEN, exactly what each of the three renderers prints for the
   QUOTE TABLE ONLY (the lines, the totals rows and the premium bar): the entry screen's table, the Presentation's table and the PDF's text between the table's heading row and the change moment pay-out. The golden file
   (tests/golden/overview-quote-table.json) was written from the released Studio 2.3 and is compared byte for byte; ids are normalised. A build that moves the compare table, the pay-out, the servicing table or any
   N/A rule is allowed to change everything around the table but not the table. To write a new golden (only when Paul changes the table himself): GOLDEN=write bash tests/browser/run.sh. Invented client: no real data. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const GOLD = path.join(__dirname, '..', 'golden', 'overview-quote-table.json');
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: { v: 'Gita' }, sname: { v: 'Golden' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '20/11/2031' }, ma: { v: 'Medical aid' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'Golden', cost: 'R 5 000.00' } }, { d: { name: 'Ben', sname: 'Golden', cost: 'R 5 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }, { d: { type: 'Vehicle finance', prov: 'Test Bank', desc: 'Car loan', inst: 'R 4 000.00', bal: '200000', term: '60' } }, { d: { type: 'Credit card', prov: 'Test Bank', desc: 'Card', inst: 'R 1 500.00', bal: '50000', term: '36' } }],
    risk: [{ d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [], ret_pp: [], ret_ra: [], inv: [] } };
const norm = s => String(s).replace(/\b[a-z]{1,2}-[a-z0-9]{6,}\b/g, 'ID').replace(/\s+/g, ' ').trim();
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1440, height: 900 } }); await require('./answer-type.js')(ctxA); const p = await ctxA.newPage();          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  await p.evaluate(t => {
    const A = OV.app, s = A.state; A.fillFactFindText(t, 'ff.json'); s.header.overviewDate = '05/01/2027'; s.header.meetingDate = '19/11/2026';
    const q = OV.store.addQuote(s, 'fna'); q.number = '100000901'; q.aci = 10; q.premium = 2900; q.date = '19/11/2026';
    const g = ty => q.lines.filter(l => l.type === ty), put = (l, life, lsd, ip, abi) => { l.life.lump = life[0]; l.life.monthly = life[1]; l.lsd.lump = lsd[0]; l.lsd.monthly = lsd[1]; if (ip != null && l.ip !== 'N/A') l.ip.monthly = ip; l.abi = abi; l.st = 'confirmed'; };
    put(g('household')[0], [800000, 5000], [900000, 12500], 22500, 5); put(g('child')[0], [500000, 5000], [450000, 5000], 0, 5); put(g('child')[1], [550000, 5000], [480000, 5000], 0, 5);
    put(g('debt')[0], [1200000, 12000], [1200000, 12000], 12000, 0); put(g('debt')[1], [200000, 4000], [200000, 4000], 4000, 0); put(g('debt')[2], [50000, 1500], [50000, 1500], 1500, 0);
    put(g('death')[0], [600000, 7500], [0, 0], null, 3); g('death')[0].lsd = 'N/A'; g('dread')[0].sev.lump = 500000; g('dread')[0].abi = 3;
    q.cmp = { number: '100000901', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }, { key: 'retirement', today: 20000, projected: 60000, payoutDate: '31/12/2046' }] };
    const cq = OV.store.addQuote(s, 'comparative'); cq.number = '100000902'; cq.insurer = 'Other Co'; cq.premium = 1900; cq.date = '19/11/2026'; cq.lines[0].life.lump = 1500000; cq.lines[0].sev.lump = 300000; cq.lines[0].lsd.lump = 500000; cq.lines[0].ip.monthly = 10000; cq.lines[0].st = 'confirmed';
    A.redraw();
  }, JSON.stringify(FFJ));
  /* ---- the entry screen: the quote table of each quote ---- */
  const G = { screen: {}, present: {}, pdf: {} };
  for (const [id, key] of [['fna', 'fna'], ['comparative', 'comparative']]) {          // Studio 3.0: both quotes are on New policy quotes; each table is found in its own quote block
    await p.evaluate(i => { OV.app.go(i); OV.app.openAll(); }, id); await p.waitForTimeout(150);
    G.screen[key] = norm(await p.evaluate(i => { const t = document.querySelector('#main [data-row="blocks.' + i + '.quotes.0"] table.ovt.lines.qlines'); return t ? t.outerHTML : ''; }, id));
  }
  ok(G.screen.fna.length > 500 && /Total covers/.test(G.screen.fna) && /Monthly premium/.test(G.screen.fna) && /Instalment/.test(G.screen.fna), '1. the screen\'s FNA quote table is found (' + G.screen.fna.length + ' characters)');
  ok(G.screen.comparative.length > 300 && /Total covers/.test(G.screen.comparative), '1. the screen\'s comparative quote table is found (' + G.screen.comparative.length + ' characters)');
  /* ---- the Presentation: the tables that hold the quote's lines and totals ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(300);
  for (const [id, key] of [['fna', 'fna'], ['comparative', 'comparative']]) {
    await p.evaluate(i => OV.present.go(i), id); await p.waitForTimeout(150);
    G.present[key] = norm(await p.evaluate(() => [...document.querySelectorAll('#pSlide .ptbl')].filter(t => /Total covers/.test(t.textContent)).map(t => t.outerHTML).join('')));
  }
  ok(G.present.fna.length > 500 && G.present.comparative.length > 300, '2. the Presentation\'s quote tables are found (' + G.present.fna.length + ' and ' + G.present.comparative.length + ' characters)');
  await p.evaluate(() => OV.present.close());
  /* ---- the PDF: from the heading row of the table down to the change moment pay-out (or the comparison) ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/overview-golden.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids);
  const text = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  {          // Studio 3.0 (spec 15): the PDF follows the menu: both quotes are on the New policy quotes page, the FNA first, then the comparative quote
    /* the FNA of this fixture is dated 2026 under a 2027 overview: it is the LAST FNA, printed on Needs & shortfall (its table ends where the shortfall begins); the comparative quote is on New policy quotes */
    for (const [id, page, end] of [['fna', 'needs', /(?:Value of y|Y)our change moment pay-out|Shortfall\s*\n/], ['comparative', 'newq', /(?:Value of y|Y)our change moment pay-out|Compared with what you have now|What changes/]]) {
      const t = text(ids.indexOf(page) + 1), a = t.search(/Need\s+Term/), rest = a >= 0 ? t.slice(a) : '', z = rest.search(end);
      G.pdf[id] = a >= 0 && z > 0 ? rest.slice(0, z).split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n') : '';
    }
  }
  ok(G.pdf.fna.length > 300 && /Total covers/.test(G.pdf.fna) && /Monthly premium/.test(G.pdf.fna), '3. the PDF\'s FNA quote table is found (' + G.pdf.fna.length + ' characters)');
  ok(G.pdf.comparative.length > 100 && /Total covers/.test(G.pdf.comparative), '3. the PDF\'s comparative quote table is found (' + G.pdf.comparative.length + ' characters)');
  if (process.env.GOLDEN === 'write') { fs.mkdirSync(path.dirname(GOLD), { recursive: true }); fs.writeFileSync(GOLD, JSON.stringify(G, null, 1) + '\n'); console.log('golden written: ' + GOLD); }
  else {
    const W = JSON.parse(fs.readFileSync(GOLD, 'utf8'));
    for (const r of ['screen', 'present', 'pdf']) for (const k of ['fna', 'comparative']) {
      const same = W[r][k] === G[r][k];
      ok(same, '4. the ' + r + '\'s ' + k + ' quote table is exactly the golden table (written from 3.4 on the word of Paul, 2 December: the standard table; rewritten for 3.5.1 on his word of 16:14: only Total covers under Income protector filled, and an empty totals cell N/A; rewritten ONCE for 3.10 item 6 on his word of 08/12: two decimals on every rand amount; rewritten ONCE for 3.10.3 item 7 on his word of 08/12 15:49: the other insurer\'s comparative quote loses its Total income protected row, nothing else; rewritten ONCE for 3.10.5 item 4 on his word of 08/12 18:39: the red note of a debt names its bank (To be ceded to <bank>), nothing else; rewritten ONCE for 3.10.11 item 9 on his word of 10/12: the screen’s quote lines are plain text (no typing boxes) and its totals rows now match the PDF and the Presentation, the PDF and the Presentation unchanged; rewritten ONCE for 3.10.12 on his word of 10/12 ("Yes, rewrite the quote golden screen and Presentation parts"): no check chip on a line, the child\'s name on one line, p.m. under its figure and the cover figures one size (screen and Presentation), the PDF unchanged)' + (same ? '' : ' (differs at character ' + [...W[r][k]].findIndex((c, i) => c !== G[r][k][i]) + ')'));
      if (!same) { fs.writeFileSync(out + '/golden-' + r + '-' + k + '.expected.txt', W[r][k]); fs.writeFileSync(out + '/golden-' + r + '-' + k + '.actual.txt', G[r][k]); }
    }
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
