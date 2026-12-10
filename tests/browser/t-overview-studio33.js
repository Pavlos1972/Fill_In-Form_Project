/* Client Overview Studio 3.3: Paul's final edit (relayed by the Fix Skills chat, 2 December 11:06), on the real page with the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js).
   Every Total row adds up its column (Studio cards open and closed, the Presentation, the PDF), every total sits under its pillar (2 px), the PDF's totals sit in a line column, the Premium button,
   group benefits never an empty table, the change moment pay-out block, the pay-out lines. Run against the released 3.2 it fails. Screenshots (deviceScaleFactor 2): s33-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const COLS = [['life', 'lump'], ['sev', 'lump'], ['lsd', 'lump'], ['life', 'monthly'], ['lsd', 'monthly'], ['ip', 'monthly']];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version 3\.(?:[3456789]|10)/ /* Studio 3.8 (Paul, item 3) */.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.3 or later (3.5)');
  await p.evaluate(([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    /* the failing case of the relay: a household income portion and a debt instalment filled from an old overview, with the schedule's printed total of the household alone */
    const po = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0], hh = po.lines.filter(l => l.type === 'household')[0], d = po.lines.filter(l => l.type === 'debt')[0];
    hh.lsd.monthly = 53550; d.life.monthly = null; d.lsd.monthly = null; po.printedTotals = { lsd: { monthly: 53550 } };
    s.factFind.facts.debts = [];          /* Studio 3.5 (Paul 14:57): the current Fact Find is source (1); this case is the newest overview's figure, so the Fact Find gives none here */
    OV.check.settleAll(s); OV.docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 15100 }] }] }, 'Client Overview 2025.xlsx', '01/06/2025');          /* Studio 3.5: the newest overview's policy block */
    OV.app.setState(s);
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForTimeout(400);

  /* item 1: every Total row of every table on every page is the lines of its column added up (worked out here from the lines, not by the page's own function), cards open and closed */
  for (const open of [false, true]) {
    const r = await p.evaluate(async ([open, COLS]) => {
      const s = OV.app.state, items = OV.calc.active(s.blocks.policies.items).concat(OV.calc.allQuotes(s));
      const sum = x => COLS.map(([pi, k]) => x.lines.filter(l => !l.removed).reduce((a, l) => a + (l[pi] && typeof l[pi][k] === 'number' ? l[pi][k] : 0), 0));
      const num = c => { const t = (c ? c.textContent : '').replace(/p\.m\./, '').trim(); if (!/R[\d,]/.test(t)) return /N\/A|^$|–|-/.test(t) ? 0 : NaN; return Math.round(parseFloat(t.replace(/[^\d.]/g, ''))); };
      const res = { seen: 0, bad: [] };
      for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) {
        OV.app.go(g); if (open) OV.app.openAll(); await new Promise(x => setTimeout(x, 100));
        document.querySelectorAll('#main tbody[data-comp^="qtot|"], #main tbody[data-comp^="ptot|"]').forEach(tb => {
          if (!tb.offsetParent && !open) return;
          const id = tb.dataset.comp.split('|')[1], it = items.filter(x => x.id === id)[0]; if (!it) return;
          const want = sum(it), lump = tb.querySelector('tr.tot.lump'), inc = tb.querySelector('tr.tot.inc'); if (!lump || !inc) return;
          const off = lump.cells[0].colSpan === 2 ? 1 : 1;          // the label cell is always the first
          const got = [num(lump.cells[off]), num(lump.cells[off + 1]), num(lump.cells[off + 2]), num(inc.cells[off]), num(inc.cells[off + 2]), num(inc.cells[off + 3])];
          res.seen++; COLS.forEach((c, i) => { if (got[i] !== Math.round(want[i])) res.bad.push(g + ' ' + id + ' ' + c.join('.') + ': shows ' + got[i] + ', the lines add up to ' + want[i]); });
        });
      }
      return res;
    }, [open, COLS]);
    ok(r.seen >= (open ? 3 : 0) && !r.bad.length,          /* Studio 3.5: every card, the Needs FNA too, starts closed: a closed page may show no lines table */ '1. ' + (open ? 'cards open' : 'cards closed') + ': every Total row adds up its column (' + r.seen + ' tables) ' + r.bad.slice(0, 4).join(' | '));
  }
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(250);
  ok(/R68,650/.test(await p.evaluate(() => document.querySelector('#main tbody[data-comp^="ptot|"] tr.tot.inc').textContent)), '1. the failing case: 53,550 + 15,100 shows R68,650 under lump sum disability');
  ok(!(await p.evaluate(() => [...document.querySelectorAll('#checks *, #main *')].some(e => /The schedule prints R53,550 for lump sum disability/.test(e.textContent)))), '1. Studio 3.5.3 (Paul): R53,550 is the household\'s own figure, not a printed total: no check');
  await p.evaluate(() => document.querySelector('#main tbody[data-comp^="ptot|"]').scrollIntoView({ block: 'center' })); await p.screenshot({ path: out + '/s33-policy-open.png' });

  /* item 2: every total cell under the header cell of its pillar in the table directly above, within 2 px, cards open and closed */
  for (const open of [false, true]) {
    const r = await p.evaluate(async (open) => {
      const res = { seen: 0, bad: [] }, name = c => (c.textContent || '').replace(/\s+/g, ' ').trim();
      for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) {
        OV.app.go(g); if (open) OV.app.openAll(); await new Promise(x => setTimeout(x, 100));
        document.querySelectorAll('#main tr.tot').forEach(tr => {
          if (!tr.offsetParent) return;
          const headOf = tr => { const t = tr.closest('table'), th = t.querySelector('thead tr'); if (th) return th; const tb = tr.closest('tbody'); if (tb.classList.contains('totbottom')) return tb.querySelector('tr.tothead'); for (let b = tb; b; b = b.previousElementSibling) { const h = [...b.querySelectorAll('tr.phd')].pop(); if (h) return h; } return null; };          /* Studio 3.10.9: a policy card's own heading row (tr.phd); the TOTAL COVERS table's heading row */
          const head = headOf(tr); if (!head) return;
          const hx = {}; [...head.cells].forEach(c => { const n = name(c), k = /^Life cover/.test(n) ? 'life' : /^Severe/.test(n) ? 'sev' : /^Lump sum/.test(n) ? 'lsd' : /^Income protector/.test(n) ? 'ip' : /^Premium/.test(n) ? 'prem' : /^Retrenchment/.test(n) ? 'retr' : null; if (k) { const q = c.getBoundingClientRect(); hx[k] = [q.left, q.right]; } });
          if (!Object.keys(hx).length) return;
          if (/Monthly premium/.test(tr.textContent) && !hx.prem) return;          // a quote's premium bar spans two columns: the quote table's layout is not changed (Paul's hard rule)
          /* Studio 3.10.2: the Monthly premium label cell now says "includes BrightRock policy fee R20.00": a label spanning the row, not a figure under a pillar */
          [...tr.cells].forEach(c => { const t = name(c); if (!/R[\d,]|N\/A/.test(t) || /includes BrightRock policy fee/.test(t)) return; const q = c.getBoundingClientRect(), cx = (q.left + q.right) / 2, k = Object.keys(hx).filter(k => cx >= hx[k][0] - 2 && cx <= hx[k][1] + 2)[0]; res.seen++;
            if (!k) res.bad.push(g + ' "' + t.slice(0, 18) + '" under no pillar'); else if (Math.abs((hx[k][0] + hx[k][1]) / 2 - cx) > 2) res.bad.push(g + ' ' + k + ' centre ' + Math.round(cx) + ' vs ' + Math.round((hx[k][0] + hx[k][1]) / 2)); });
        });
      }
      return res;
    }, open);
    ok(r.seen >= 10 && !r.bad.length, '2. ' + (open ? 'cards open' : 'cards closed') + ': every total cell sits under its pillar within 2 px (' + r.seen + ' cells) ' + r.bad.slice(0, 4).join(' | '));
  }
  /* the open policy card: its lines use the same grid as the policies table */
  /* Studio 3.10.9: every policy card's heading row (tr.phd) and the TOTAL COVERS heading row (its first heading spans Need and Term) share the one grid of the policies table */
  const grid = await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); const outer = [...document.querySelector('#main table.pols tbody.totbottom tr.tothead').cells].map(c => Math.round(c.getBoundingClientRect().left)), inner = document.querySelector('#main table.pols tr.phd'); const spans = [...document.querySelector('#main table.pols tbody.totbottom tr.tothead').cells].map(c => c.colSpan); return inner ? { outer, spans, inner: [...inner.cells].map(c => Math.round(c.getBoundingClientRect().left)) } : null; });
  /* Studio 3.4: the summary's "Policy" heading spans Need and Term (colspan 2), so its 9 headings stand over the lines table's 10: Policy over Need, then one for one from Life cover */
  const gridIdx = grid ? grid.spans.reduce((a, n, i) => a.concat([i ? a[i - 1] + grid.spans[i - 1] : 0]), []) : [];
  ok(grid && (grid.inner.length === 11 || grid.inner.length === 10) && grid.spans.reduce((a, n) => a + n, 0) === grid.inner.length &&          /* Studio 3.10.13 (item 2): ten when every policy is BrightRock */          /* Studio 3.10.8: the Retrenchment column */ grid.outer.every((x, i) => Math.abs(x - grid.inner[gridIdx[i]]) <= 2), '2. an open policy card\'s lines table has the policies table\'s columns (Studio 3.4: Policy spans Need and Term) (' + (grid ? grid.inner.join(',') + ' vs ' + grid.outer.join(',') : 'none') + ')');

  /* item 6 and item 1 in the Presentation */
  await p.evaluate(() => { OV.present.open(); }); await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
  const pb = await p.evaluate(() => { const btn = [...document.querySelectorAll('#pres button')].filter(x => x.textContent.trim() === 'Premium')[0]; if (!btn) return null; btn.click(); return { lit: document.querySelectorAll('#pres .hl[data-pil="prem"], #pres [data-pil="prem"].hl, #pres .pres-hl[data-pil="prem"]').length, any: document.querySelectorAll('#pres [data-pil="prem"]').length, after: [...document.querySelectorAll('#pres button')].map(x => x.textContent.trim()).join('|') }; });
  ok(pb && pb.any >= 2, '6. a Premium button on the Presentation, and the cells it lights (' + (pb ? pb.any : 0) + ')');
  await p.waitForTimeout(200); await p.screenshot({ path: out + '/s33-pres-premium.png' });
  const qbar = await p.evaluate(async () => { OV.present.go('fna'); await new Promise(r => setTimeout(r, 200)); const btn = [...document.querySelectorAll('#pres button')].filter(x => x.textContent.trim() === 'Premium')[0]; if (btn) btn.click(); await new Promise(r => setTimeout(r, 100)); const c = document.querySelector('#pres tr[data-keys="total-premium"] td:last-child'); const r = !!(c && c.classList.contains('hl')); OV.present.go('policies'); await new Promise(r => setTimeout(r, 200)); const b2 = [...document.querySelectorAll('#pres button')].filter(x => x.textContent.trim() === 'Premium')[0]; if (b2) b2.click(); return r; });
  ok(qbar, '6. the Premium button lights a quote\'s Monthly premium bar');
  const lit = await p.evaluate(() => { const els = [...document.querySelectorAll('#pres [data-pil="prem"]')]; return els.filter(e => { const st = getComputedStyle(e); return st.backgroundColor !== 'rgba(0, 0, 0, 0)' && st.backgroundColor !== 'rgb(255, 255, 255)'; }).length; });
  ok(lit >= 1, '6. the Premium column and the Monthly premium rows are lit (' + lit + ' cells)');
  /* Studio 3.10.2 (item 3): All policies shows only the summary; the policy's own table (with its Total rows) is on its sub-tab */
  await p.evaluate(() => OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001'))); await p.waitForTimeout(300);
  const prs = await p.evaluate(([COLS]) => {
    const s = OV.app.state, items = OV.calc.active(s.blocks.policies.items).concat(OV.calc.allQuotes(s)), want = items.map(x => COLS.map(([pi, k]) => x.lines.filter(l => !l.removed).reduce((a, l) => a + (l[pi] && typeof l[pi][k] === 'number' ? l[pi][k] : 0), 0)).slice(0, 3).join(','));
    const num = c => Math.round(parseFloat((c.textContent || '').replace(/p\.m\./, '').replace(/[^\d.]/g, '')) || 0);
    return [...document.querySelectorAll('#pres tr[data-keys="total-lump"]')].map(tr => { const c = [...tr.cells].slice(1, 4).map(num).join(','); return { c, ok: want.indexOf(c) >= 0 }; });
  }, [COLS]);
  ok(prs.length >= 1 && prs.every(x => x.ok), '1. the Presentation\'s Total lump sum rows add up their columns (' + prs.map(x => x.c).join(' / ') + ')');
  await p.evaluate(() => OV.present.close && OV.present.close());

  /* item 1 and item 2 in the PDF: the policy's Total income protected says R68,650; every total sits in a column of the lines above it */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = path.join(out, 's33.pdf'); fs.writeFileSync(file, Buffer.from(bytes));
  const html = cp.execFileSync('pdftotext', ['-bbox', file, '-']).toString();
  const pages = html.split('<page ').slice(1).map(pg => [...pg.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)].map(m => ({ x0: +m[1], y: +m[2], x1: +m[3], t: m[5] })));
  let pdfTot = 0, pdfBad = [], pdf68 = false;
  pages.forEach((ws, pi) => {
    ws.filter(w => w.t === 'Total' ).forEach(tw => {
      const row = ws.filter(w => Math.abs(w.y - tw.y) < 2 && w.x0 > tw.x0 && /^R[\d,]/.test(w.t)); if (!row.length) return;
      if (!ws.some(w => w.t === 'Life' && w.y < tw.y && w.y > tw.y - 400)) return;          // the pillar tables (Life cover ... Income protector): item 2's tables
      if (row.some(w => /^R68,650(?:\.00)?$/.test(w.t))) pdf68 = true;
      const edge = w => { const pm = ws.filter(v => Math.abs(v.y - w.y) < 2 && v.t === 'p.m.' && v.x0 > w.x1 && v.x0 - w.x1 < 6)[0]; return pm ? pm.x1 : w.x1; };          // a figure's cell ends after its "p.m."
      const above = ws.filter(w => w.y < tw.y - 3 && w.y > tw.y - (/^TOTAL$|^Total$/.test(tw.t) && ws.some(v => v.t === 'TOTAL' && Math.abs(v.y - tw.y) < 40) ? 1200 : 260) && /^R[\d,]|^N\/A$|^p\.m\.$/.test(w.t));          /* Studio 3.10.9: the ONE Total covers table sits below the last policy card (its Details table and pay-out between): its figures end in the columns of the cards' Policy total rows higher up the page */
      row.forEach(w => { pdfTot++; const e = edge(w); if (!above.some(a => Math.abs(a.x1 - e) <= 2)) pdfBad.push('page ' + (pi + 1) + ' ' + w.t + ' right edge ' + e.toFixed(1)); });
    });
  });
  ok(pdf68, '1. the PDF prints R68,650 in the policy\'s Total income protected');
  ok(pdfTot >= 6 && !pdfBad.length, '2. every total in the PDF ends in a column of the lines above it, 2 pt (' + pdfTot + ' figures) ' + pdfBad.slice(0, 4).join(' | '));

  /* item 3: group benefits: a certificate's figures shown with the year; none on file is said, never an empty table */
  await p.evaluate(() => { const s = OV.app.state, g = OV.calc.groupItems(s).filter(x => x.kind === 'risk')[0];
    OV.docs.applyGroup(s, g, { provider: 'Northwind Ltd', statementDate: '06/02/2024', salary: 600000, life: { amount: 2400000, endAge: '65', multiple: 4 }, ip: { amount: 37500, endAge: '65', period: '24 months' }, funeral: { amount: 30000, spouse: 30000, children: 15000, endAge: '65' } }, 'Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf');
    OV.app.setState(s); OV.app.go('group'); });
  await p.waitForTimeout(200);
  const gp = await p.evaluate(() => ({ text: document.querySelector('#main').innerText, table: !!document.querySelector('#main table') }));
  ok(gp.table && /2024/.test(gp.text) && /Annual benefit salary: R600,000\.00/.test(gp.text) && /Death benefit: 4 x salary = R2,400,000\.00 to age 65/.test(gp.text) && /spouse R30,000\.00, children R15,000\.00/.test(gp.text) && /initial period 24 months/.test(gp.text), '3. the 2024 certificate shows its figures, its year, the salary, the multiple, the funeral of spouse and children and the income period');
  await p.screenshot({ path: out + '/s33-group.png' });
  await p.evaluate(() => { const s = OV.app.state; OV.calc.groupItems(s).forEach(g => { delete g.salary; delete g.lifeMultiple; ['life', 'sev', 'lsd', 'ip', 'funeral'].forEach(k => { if (g[k]) { g[k].amount = null; delete g[k].multiple; delete g[k].period; delete g[k].spouse; delete g[k].children; } }); }); OV.app.setState(s); OV.present.open(); });
  await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(300);
  const pg = await p.evaluate(() => ({ text: document.querySelector('#pres').innerText, rows: document.querySelectorAll('#pres table tbody tr').length }));
  ok(/No group benefit figures are on file\./.test(pg.text) && !/You have group benefits through your employer/.test(pg.text), '3. the Presentation says no group benefit figures are on file, never "you have group benefits" over an empty table');
  await p.evaluate(() => OV.present.close && OV.present.close());

  /* item 4: the change moment pay-out block mirrors the guide */
  const cm = await p.evaluate(() => { const s = OV.app.state, fna = OV.calc.quotes(s, 'fna')[0];
    OV.docs.applyCmp(s, { number: fna.number, activationDate: '01/05/2027', activationText: '1 May 2027', asAt: '10 December 2025', growth: '5%', rows: [
      { key: 'total', label: 'Total for all your needs', today: 1200000, projected: 1900000, payoutDate: null },
      { key: 'retirement', label: 'Your retirement needs', today: 900000, projected: 1500000, payoutDate: 'From 1 June 2041' },
      { key: 'child', label: 'Your childcare needs for Mia', name: 'Mia', sname: 'Marsh', today: 300000, projected: 400000, payoutDate: '30 November 2034' }] }, 'BR CMPO - 110000001.pdf');
    OV.app.setState(s); return null; });
  const cmText = await p.evaluate(async () => { for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) { OV.app.go(g); OV.app.openAll(); await new Promise(r => setTimeout(r, 80)); const t = document.querySelector('#main').innerText; if (/Your current pay-out amount will grow by 5% at each policy anniversary/.test(t)) return t; } return ''; });
  const cmv = await p.evaluate(() => [...document.querySelectorAll('#main table.payout.guide tbody td')].map(i => i.textContent.trim()).join('|'));          // Studio 3.5.1: the dates as printed, in the guide's own table (no boxes any more)
  ok(/Total for all your needs[\s\S]*Your retirement needs[\s\S]*Your childcare needs for Mia/.test(cmText) && /From 1 June 2041/.test(cmv) && /30 November 2034/.test(cmv) && /Pay-out values and projections as at 10 December 2025/.test(cmText) && /Date your change moment pay-out will be activated 1 May 2027/.test(cmText) && /Your current pay-out amount will grow by 5% at each policy anniversary/.test(cmText), '4. the Studio shows the guide\'s rows in its order with its wording and the guide\'s own lines');
  await p.evaluate(() => { const e = [...document.querySelectorAll('#main *')].filter(x => /Your current pay-out amount will grow by 5% at each policy anniversary/.test(x.textContent) && !x.children.length)[0]; if (e) e.scrollIntoView({ block: 'center' }); }); await p.screenshot({ path: out + '/s33-cmp.png' });
  await p.evaluate(() => { OV.present.open(); }); await p.waitForTimeout(400);
  const pc = await p.evaluate(async () => { OV.present.go('needs'); await new Promise(r => setTimeout(r, 200)); const sub = [...document.querySelectorAll('#pres button')].filter(x => /pay-out/i.test(x.textContent))[0]; if (sub) sub.click(); await new Promise(r => setTimeout(r, 200)); return document.querySelector('#pres').innerText; });
  ok(/Total for all your needs/.test(pc) && /From 1 June 2041/.test(pc) && /30 November 2034/.test(pc) && /Your current pay-out amount will grow by 5% at each policy anniversary/.test(pc), '4. the Presentation shows the same block, each row\'s pay-out date as printed');
  await p.evaluate(() => OV.present.close && OV.present.close());

  const cb = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); fs.writeFileSync(path.join(out, 's33-cmp.pdf'), Buffer.from(cb));
  const ct = cp.execFileSync('pdftotext', ['-layout', path.join(out, 's33-cmp.pdf'), '-']).toString();
  ok(/Total for all your needs[\s\S]*Your retirement needs[\s\S]*Your childcare needs for Mia/.test(ct) && /From 1 June 2041/.test(ct) && /Your current pay-out amount will grow by 5% at each policy anniversary/.test(ct) && /Date your change moment pay-out will be activated 1 May 2027/.test(ct), '4. the PDF prints the same block with the guide\'s own lines');
  ok(!errs.length, 'no page errors (' + errs.join(' | ') + ')');
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
