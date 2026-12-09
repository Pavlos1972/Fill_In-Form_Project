/* Client Overview Studio 3.4: THE RULE ABOVE ALL (Paul, 2 December, relayed by the Fix Skills chat): every policy schedule, FNA, servicing quote and new quote, on the entry screen, in the PDF
   and in the Presentation, uses the SAME layout, columns, order, wording and alignment. The audit draws the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js) with a child,
   three debts and two policies and compares, across every table on all three outputs: the column positions, the row structure and the wording. Then the ABI, the N/A cells, Total covers,
   the pay-out under a policy and fault 6 (no button that opens the Fact Find's JSON). Run against the released 3.3 it fails. Screenshots (deviceScaleFactor 2): s34-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const HEAD = ['Need', 'Term', 'Life cover', 'Severe illness', 'Lump sum disability', 'Income protector', 'Waiting period', 'ACI', 'ABI', 'Premium'];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version 3\.(?:[456789]|10)/ /* Studio 3.8 (Paul, item 3) */.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.4');
  await p.evaluate(([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    /* a child and three debts on every table, and a second BrightRock policy */
    const add = x => {
      const L = OV.store.newLine; let i = x.lines.findIndex(l => l.type === 'debt');
      const kid = L('child', { name: 'Mia', sname: 'Marsh', life: { lump: 500000, monthly: 4000 }, lsd: { lump: 500000, monthly: 4000 }, abi: 5, st: 'verify', by: 'page' });
      const d2 = L('debt', { debt: 'Vehicle - Polo', bank: 'WesBank', accelerated: false, term: '60', life: { lump: 250000, monthly: 6200 }, lsd: { lump: 250000, monthly: 6200 }, st: 'verify', by: 'page' });
      const d3 = L('debt', { debt: 'Credit card', bank: 'FNB', accelerated: true, term: '36', life: { lump: 40000, monthly: 1500 }, lsd: { lump: 40000, monthly: 1500 }, st: 'verify', by: 'page' });
      x.lines.splice(i, 0, kid); i = x.lines.findIndex(l => l.type === 'death'); x.lines.splice(i, 0, d2, d3);
    };
    const pol = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
    add(pol); OV.calc.allQuotes(s).forEach(add);
    pol.baseIncrease = 3; pol.lines.filter(l => l.type === 'household')[0].tracker = 2; pol.lines.filter(l => l.type === 'death')[0].tracker = 0;
    const two = JSON.parse(JSON.stringify(pol)); two.id = 'pol-two'; two.ffKey = 'two'; two.policyNo = '700000002'; two.premium = 1210; two.cmp = { number: '700000002', activationDate: '01/05/2034', rows: [{ key: 'total', today: 120000, projected: 300000, payoutDate: '01/05/2034' }], st: 'verify' };
    s.blocks.policies.items.push(two);
    /* fault 6: the RA's value came from the Fact Find */
    const ra = s.blocks.investments.items.filter(i => i.provider === 'Allan Gray')[0]; ra.valueSource = { kind: 'factfind', file: 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json' }; ra.src = { kind: 'factfind', file: ra.valueSource.file };
    OV.check.settleAll(s); OV.app.setState(s);
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForTimeout(400);

  /* what a lines table looks like: the header words, each column's left edge as a share of the table's width, the need of each row, the label of each totals row */
  const READ = `(t) => {
    const r = t.getBoundingClientRect(), th = [...t.querySelectorAll('thead th')];
    const rows = [...t.querySelectorAll('tbody tr')].filter(tr => tr.classList.contains('ln') || tr.hasAttribute('data-ben'));
    return { head: th.map(x => x.textContent.replace(/\\s+/g, ' ').trim()), x: th.map(x => +((x.getBoundingClientRect().left - r.left) / r.width).toFixed(3)),
      needs: rows.map(tr => tr.cells[0].textContent.replace(/\\s+/g, ' ').replace(/^(?:(?:\u2713|to check)\\s*)+/, '').trim()),
      dread: rows.filter(tr => /Additional expense/i.test(tr.cells[0].textContent)).map(tr => [...tr.cells].filter((c, k) => k !== th.findIndex(x => /^Retrenchment/.test(x.textContent.trim()))).slice(2, 7).map(c => [/N\\/A/.test(c.textContent), !!c.querySelector('input')])),
      aci: t.querySelectorAll('td[rowspan]').length, tots: [...t.querySelectorAll('tr.tot:not(.prem):not(.balnote):not(.refs):not(.feerow)')].map(tr => tr.cells[0].textContent.trim()), text: t.textContent };
  }`;
  const studio = await p.evaluate(async (READ) => {
    const read = eval(READ), outT = [];
    /* Studio 3.10.9: every policy is a card of the ONE policies table: its heading row (tr.phd), its lines (tbody.plines) and its Policy total (tbody ptot|id) are read as one standard table, measured against the whole table's width */
    const card = pl => { const tbl = pl.closest('table'), parts = [pl], nx = pl.nextElementSibling; if (nx && /^ptot\|/.test(nx.getAttribute('data-comp') || '')) parts.push(nx); return { getBoundingClientRect: () => tbl.getBoundingClientRect(), querySelectorAll: q => q === 'thead th' ? pl.querySelectorAll('tr.phd th') : parts.reduce((a, x) => a.concat([...x.querySelectorAll(q)]), []), textContent: parts.map(x => x.textContent).join(' '), offsetParent: pl.offsetParent }; };
    for (const g of ['policies', 'now:needs', 'review:servicing', 'review:new']) { OV.app.go(g); OV.app.openAll(); await new Promise(x => setTimeout(x, 150)); document.querySelectorAll('#main table.lines.std').forEach(t => { if (t.offsetParent) outT.push(Object.assign({ page: g }, read(t))); }); document.querySelectorAll('#main table.pols tbody.plines').forEach(pl => { if (pl.offsetParent) outT.push(Object.assign({ page: g }, read(card(pl)))); }); }
    return outT;
  }, READ);
  ok(studio.length >= 4, '1a. the entry screen draws ' + studio.length + ' standard tables (two policies, the FNA, the servicing quote and more)');
  const noRetr = h => h.filter(x => !/^Retrenchment protector/.test(x));          /* Studio 3.10.8: a POLICY's table has one more column, the Retrenchment protector (a quote's keeps ten) */
  const headOk = h => HEAD.every((w, i) => noRetr(h)[i] && noRetr(h)[i].indexOf(w) === 0) && (h.length === 10 || h[6] === 'Retrenchment protector');
  ok(studio.every(t => headOk(t.head)), '1b. every table on the screen has the ten columns in Paul\'s order: ' + JSON.stringify(studio.map(t => t.head).filter(h => !headOk(h))));
  const x0 = studio[0] && studio[0].x, near = (a, bb, tol) => a && bb && a.length === bb.length && a.every((v, i) => Math.abs(v - bb[i]) <= tol);
  const x0p = (studio.filter(t => t.head.length === 11)[0] || {}).x, x0q = (studio.filter(t => t.head.length === 10)[0] || {}).x;
  ok(studio.every(t => near(t.x, t.head.length === 11 ? x0p : x0q, 0.005)), '1c. every column starts at the same share of the table on every screen table');
  const want = ['Household', 'Child', 'Debt', 'Debt', 'Debt', 'Death-related', 'Additional expense'];
  const shape = t => { const n = t.needs.map(x => (want.filter(w => x.indexOf(w) === 0)[0] || x.split(' ')[0])); return n; };
  ok(studio.filter(t => t.needs.length).every(t => JSON.stringify(shape(t)) === JSON.stringify(want)), '1d. the rows are Household, the child, one Debt per debt, Death-related, Additional expense on every table: ' + JSON.stringify(studio.map(shape)));
  ok(studio.every(t => t.dread.every(r => r.every((c, i) => i === 1 ? !c[0] : (c[0] && !c[1])))), '1e. the additional expense line has one valid cell (Severe illness); Life cover, Lump sum disability, Income protector and Waiting period are N/A with no box');
  ok(studio.every(t => t.aci === 2), '1f. the ACI and the premium are each ONE cell for the whole table');
  ok(studio.every(t => { const l = t.tots.slice(-2); return (l[0] === 'Total covers' || /^Policy total/.test(l[0])) && l[1] === 'Total income protected'; }) && !studio.some(t => /Total lump sum/.test(t.text)), '1g. the totals rows are Total covers and Total income protected (never Total lump sum): ' + JSON.stringify(studio.map(t => t.tots)));
  /* the ABI: base increase 3% plus the need's tracker */
  const abi = await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); const t = document.querySelector('#main table.pols tbody.plines');          /* Studio 3.10.9: the first policy card's lines */ return [...t.querySelectorAll('tbody tr.ln')].map(tr => { const c = [...tr.cells], i = { 11: 9, 10: 8, 9: 8, 8: 7 }[c.length]; const inp = c[i].querySelector('input'); return (inp ? inp.value + (inp.value ? '%' : '') : c[i].textContent).replace(/%%/, '%').trim(); }); });
  ok(abi[0] === '5%' && abi.slice(2, 5).every(x => /N\/A|^0%$/.test(x)) && abi[5] === '3%', '2. ABI = base increase + tracker on the screen (household 5%, a debt N/A or, Studio 3.7, the 0% its schedule prints; death 3%): ' + abi.join(' / '));
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); document.querySelector('#main table.pols tbody.plines').scrollIntoView(); }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(out, 's34-studio.png') });

  /* the Presentation */
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(400);
  const pres = await p.evaluate(async (READ) => {
    const read = eval(READ), outT = [], grab = () => document.querySelectorAll('#pres table.lines.std').forEach(t => outT.push(read(t)));
    OV.present.go('policies'); await new Promise(x => setTimeout(x, 250));
    const rows = [...document.querySelectorAll('#pres tr[data-act="pol"]')].length;
    for (let i = 0; i < rows; i++) { OV.present.go('needs'); await new Promise(x => setTimeout(x, 150)); OV.present.go('policies'); await new Promise(x => setTimeout(x, 200)); const r = document.querySelectorAll('#pres tr[data-act="pol"]')[i]; if (r) { r.click(); await new Promise(x => setTimeout(x, 250)); grab(); } }
    for (const g of ['needs', 'fna', 'svChange', 'svIncrease']) { try { OV.present.go(g); } catch (e) { continue; } await new Promise(x => setTimeout(x, 250)); grab(); }
    return outT;
  }, READ);
  ok(pres.length >= 3, '3a. the Presentation draws ' + pres.length + ' standard tables');
  ok(pres.every(t => headOk(t.head)), '3b. the same ten columns in the same order in the Presentation');
  const p0p = (pres.filter(t => t.head.length === 11)[0] || {}).x, p0q = (pres.filter(t => t.head.length === 10)[0] || {}).x;
  ok(pres.every(t => near(t.x, t.head.length === 11 ? (x0p || p0p) : (x0q || p0q), 0.01)), '3c. every column starts at the same share of the table as on the screen');
  ok(pres.filter(t => t.needs.length).every(t => JSON.stringify(shape(t)) === JSON.stringify(want)), '3d. the same rows in the same order');
  ok(pres.every(t => { const l = t.tots.slice(-2); return t.aci === 2 && (l[0] === 'Total covers' || /^Policy total/.test(l[0])) && l[1] === 'Total income protected'; }), '3e. one ACI cell, one premium cell, Total covers and Total income protected');
  const payout = await p.evaluate(async () => { OV.present.go('needs'); await new Promise(x => setTimeout(x, 150)); OV.present.go('policies'); await new Promise(x => setTimeout(x, 200)); const r = document.querySelectorAll('#pres tr[data-act="pol"]')[1]; if (r) r.click(); await new Promise(x => setTimeout(x, 250)); const tab = [...document.querySelectorAll('#pres button')].filter(x => /pay-out/i.test(x.textContent))[0]; if (tab) tab.click(); await new Promise(x => setTimeout(x, 250)); return document.querySelector('#pres').innerText; });
  ok(/change moment pay-out/i.test(payout) && /R300,000/.test(payout), '4. the second policy\'s own pay-out guide is shown under it in the Presentation');
  await p.screenshot({ path: path.join(out, 's34-pres.png') });
  await p.evaluate(() => OV.present.close());

  /* the PDF: the same columns on every table (the left edge of Severe, Waiting and ABI the same on every header) and the same wording */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = path.join(out, 's34.pdf'); fs.writeFileSync(file, Buffer.from(bytes));
  const html = cp.execFileSync('pdftotext', ['-bbox', file, '-']).toString(), words = [].concat(...html.split('<page ').map((pg, pi) => [...pg.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)<\/word>/g)].map(m => ({ x: +m[1], y: +m[2], w: m[3], pg: pi }))));
  const std = wd => words.some(o => o.pg === wd.pg && o.w === 'Term' && Math.abs(o.y - wd.y) < 12) && words.some(o => o.pg === wd.pg && o.w === 'ABI' && Math.abs(o.y - wd.y) < 12);          /* a standard table's header row carries Term and ABI */
  const heads = words.filter((wd, i) => wd.w === 'Severe' && words[i + 1] && words[i + 1].w === 'illness' && std(wd)).map(wd => wd.x), wait = words.filter((wd, i) => wd.w === 'Waiting' && std(wd)).map(wd => wd.x);
  const retrRow = wd => words.some(o => o.pg === wd.pg && o.w === 'Retrenchment' && Math.abs(o.y - wd.y) < 12), hq = words.filter((wd, i) => wd.w === 'Severe' && words[i + 1] && words[i + 1].w === 'illness' && std(wd) && !retrRow(wd)).map(wd => wd.x), hp = words.filter((wd, i) => wd.w === 'Severe' && words[i + 1] && words[i + 1].w === 'illness' && std(wd) && retrRow(wd)).map(wd => wd.x), same = a => !a.length || Math.max(...a) - Math.min(...a) <= 1;          /* Studio 3.10.8: policy tables (with the Retrenchment column) and quote tables each keep one position */
  ok(heads.length >= 4 && same(hq) && same(hp) && hq.length + hp.length === heads.length, '5a. the PDF\'s Severe illness column starts at the same place on every table (' + heads.length + ' headers, ' + heads.map(x => x.toFixed(1)).join(', ') + ')');
  const wq = words.filter(wd => wd.w === 'Waiting' && std(wd) && !retrRow(wd)).map(wd => wd.x), wp = words.filter(wd => wd.w === 'Waiting' && std(wd) && retrRow(wd)).map(wd => wd.x);
  ok(wait.length >= 4 && same(wq) && same(wp), '5b. the Waiting period column too (' + wait.map(x => x.toFixed(1)).join(', ') + ')');
  const txt = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString();
  ok(/Total covers/.test(txt) && /Total income protected/.test(txt) && !/Total lump sum/.test(txt), '5c. the PDF says Total covers and Total income protected (never Total lump sum)');
  const pw = HEAD.map(h => h.split(' ')[0]); ok(pw.every(w => txt.indexOf(w) >= 0), '5d. the PDF\'s headers carry the same words');

  /* fault 6: no button opens the Fact Find's JSON */
  const v6 = await p.evaluate(async () => { OV.app.go('now:retire'); await new Promise(x => setTimeout(x, 300)); const s = OV.app.state, ix = s.blocks.investments.items.findIndex(i => i.provider === 'Allan Gray'); const r = OV.view.refFor(s, 'blocks.investments.items.' + ix); return { name: r.name, soft: !!r.soft, json: [...document.querySelectorAll('[data-view]')].some(bn => /\.json/i.test(bn.getAttribute('data-file') || bn.title || '')) }; });
  ok(!/\.json$/i.test(v6.name || '') && v6.soft && !v6.json, '6. a retirement fund whose value came from the Fact Find never offers to open the Fact Find\'s JSON');

  ok(!errs.length, 'no page errors (' + errs.join(' | ') + ')');
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
