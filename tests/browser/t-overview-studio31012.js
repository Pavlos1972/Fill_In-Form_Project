/* Client Overview Studio 3.10.12 (brief from WR Skills Fixes 2, Paul's GO 10/12) on the real page. Invented client ("Tess Tablet", child "Anna Marie"): no real client data. Each check fails on 3.10.11.
   (1) a need line's lump sum on its own line, the monthly figure under it, then its label (policy, FNA and servicing quote tables); (3) the same on a new policy quote;
   (4) nothing printed under a line, no amber tint and no "to check" chip on a line, every check once in the Checks panel; (5) a closed card's totals row shows Waiting period, ACI and ABI. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Tess' }, sname: { v: 'Tablet' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, fna_req: { v: 'Request a quote' } },
  l: { kids: [{ d: { name: 'Anna Marie', sname: 'Tablet', cost: 'R 5 000.00' } }], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 1 900.00', broker: 'Paul K' } }], grp: [], ret_ra: [], ret_pp: [], inv: [] } };
const LINES = () => [
  { type: 'household', life: { lump: 1250000, monthly: 7400 }, lsd: { lump: 900000, monthly: 12500 }, ip: { monthly: 17500 }, waiting: '3 months', abi: 5 },
  { type: 'child', name: 'Anna', sname: 'Tablet', life: { lump: 500000, monthly: 5000 }, lsd: { lump: 450000, monthly: 5000 }, abi: 5 },
  { type: 'debt', debt: 'Home loan', bank: 'Test Bank', life: { lump: 1200000, monthly: 12000 }, lsd: { lump: 1200000, monthly: 12000 }, ip: { monthly: 12000 }, waiting: '1 month', abi: 0 }];

srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  await require('./answer-type.js')(ctx);
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + 'overview.html'); await pg.waitForTimeout(500);
  await pg.evaluate(([ff, L]) => {
    const S = OV.store, D = OV.docs, st = S.blank(); S.fillFromFactFind(st, JSON.stringify(ff), 'ff.json');
    D.applyPolicy(st, st.blocks.policies.items[0], { insurer: 'BrightRock', product: 'Change Life Cover', policyNo: '400000001', premium: 1900, aci: 10, abi: 5, lines: L }, 'BR PS - 400000001.pdf');
    D.applyQuote(st, 'fna', { insurer: 'BrightRock', number: '100000011', date: '05/12/2026', aci: 10, premium: 2900, lines: L }, 'BR FNA - 100000011 - R2900.00 - 05.12.26 - (T Tablet).pdf');
    D.applyQuote(st, 'svFna', { insurer: 'BrightRock', number: '100000012', policyNo: '400000001', date: '05/12/2026', aci: 10, premium: 2400, lines: L }, 'BR Serv FNA - 100000012 - R2400.00 - 05.12.26 - (T Tablet).pdf');
    /* a check that names a line: the child's monthly cost differs from the Fact Find's on the new quote */
    const q = st.blocks.fna.quotes[0]; q.lines.filter(l => l.type === 'child')[0].life.monthly = 6100;
    OV.app.setState(st);
  }, [FFJ, LINES()]);
  const go = async id => { await pg.evaluate(i => OV.app.go(i), id); await pg.waitForTimeout(200); };
  const openAll = async () => { await pg.evaluate(() => OV.app.openAll()); await pg.waitForTimeout(250); };
  const closeAll = async () => { await pg.evaluate(() => { [...document.querySelectorAll('#main button.see.open')].forEach(x => x.click()); }); await pg.waitForTimeout(250); };
  const layout = () => pg.evaluate(() => {
    const res = { cells: 0, stacked: 0, joined: [], why: [], tint: [], chips: 0 };
    document.querySelectorAll('#main table.lines tr.ln, #main table.pcards tbody.plines tr.ln').forEach(tr => {
      tr.querySelectorAll('td.c').forEach(td => {
        const sp = [...td.querySelectorAll(':scope > span.a.ro.amt')]; if (sp.length < 2) return; res.cells++;
        const a = sp[0].getBoundingClientRect(), m = sp[1].getBoundingClientRect(), lab = td.querySelector('small.sm, small.pm');
        if (m.top >= a.bottom - 1 && (!lab || lab.getBoundingClientRect().top >= m.top)) res.stacked++;
        if (/R[\d,]+\.\d\dR\d/.test(td.innerText.replace(/\s+/g, ''))) { if (!/\n/.test(td.innerText.split(sp[1].textContent)[0])) res.joined.push(td.innerText); }
      });
      tr.querySelectorAll('small.why').forEach(w => { if (w.textContent.trim()) res.why.push(w.textContent.trim()); });
      tr.querySelectorAll('td').forEach(td => { const c = getComputedStyle(td).backgroundColor.match(/\d+/g).map(Number); if (c.length >= 3 && (c[3] === undefined || c[3] > 0) && c[0] > 235 && c[0] - c[2] > 14) res.tint.push(c.join(',')); });
      res.chips += tr.querySelectorAll('.badge.verify').length + (tr.classList.contains('ffdiff') ? 1 : 0) + (tr.title ? 1 : 0);
    });
    return res;
  });

  for (const [id, nm] of [['policies', 'policy schedule'], ['fna', 'new FNA quote'], ['svFna', 'servicing FNA quote']]) {
    await go(id); await openAll();
    const L = await layout();
    ok(L.cells >= 4 && L.stacked === L.cells && !L.joined.length, '1/3. ' + nm + ' (open): every need line\'s lump sum is on its own line and the monthly figure on the line under it, then its label: ' + JSON.stringify({ cells: L.cells, stacked: L.stacked, joined: L.joined.slice(0, 2) }));
    ok(!L.why.length && !L.tint.length && !L.chips, '4. ' + nm + ' (open): nothing printed under a line, no amber tint, no "to check" chip or tooltip on a line: ' + JSON.stringify({ why: L.why.slice(0, 2), tint: L.tint.slice(0, 2), chips: L.chips }));
    await pg.screenshot({ path: out + '/studio31012-' + id + '-open.png', fullPage: true });
    await closeAll();
    const C = await pg.evaluate(() => [...document.querySelectorAll('#main tr.closedtot')].map(tr => ({ w: (tr.querySelector('td.cwait') || {}).innerText || '', a: (tr.querySelector('td.caci') || {}).innerText || '', b: (tr.querySelector('td.cabi') || {}).innerText || '' })));
    ok(C.length >= 1 && C.every(c => /month/.test(c.w) && /\d/.test(c.a) && /%/.test(c.b)), '5. ' + nm + ' (closed): the one totals row shows the Waiting period, ACI and ABI: ' + JSON.stringify(C));
    await pg.screenshot({ path: out + '/studio31012-' + id + '-closed.png', fullPage: true });
  }
  /* 4. the check about the child's figure is in the Checks panel, once; the first-name child is the same child (no "not in the Fact Find") */
  const P = await pg.evaluate(() => { const ps = OV.app.lastChecks ? OV.app.lastChecks().problems : OV.check.run(OV.app.state, { ran: true }).problems; return ps.map(p => [p.id, p.where, p.message].join('|')); });
  ok(P.some(m => /quote\.children/.test(m) && /6,100/.test(m)), '4. the child\'s figure check is in the Checks panel: ' + JSON.stringify(P.filter(m => /children/.test(m))));
  ok(new Set(P).size === P.length, '4. every check once');
  ok(!P.some(m => /not in the Fact Find|not in the quote/.test(m) && /Anna/.test(m)), '4. "Anna" (quote) and "Anna Marie" (Fact Find) are the same child: ' + JSON.stringify(P.filter(m => /Anna/.test(m))));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
