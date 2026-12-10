/* Client Overview Studio 3.10.12, item 2: the REAL cause (WR Skills Fixes 2, 10/12): a policy's quote folder holds "BR Serv Quote - <CP>" and "BR CMPO - <CP>" (the change moment pay-out guide of that quote, saved the same minute).
   The 3.10.11 Load read the CMPO as a SECOND servicing quote. Rule: a file named "BR CMPO - <CP>" is attached as the pay-out of the quote with the same CP, never shown as a quote; one pay-out per quote.
   The Anthropic call is a stand-in that answers by what is in the document (no document leaves the machine). Invented client ("Cmpo, Cara") and numbers: no real client data. Fails on 3.10.11. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Cara' }, sname: { v: 'Cmpo' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' } },
  l: { kids: [], debts: [], risk: [{ d: { prov: 'BrightRock', spend: 'R 1 500.00', broker: 'Paul K' } }], grp: [], ret_ra: [], inv: [] } };
const READ = {
  SERV: { insurer: 'BrightRock', number: '100000001', date: '05/12/2026', aci: 10, premium: 1999.99, abi: 5, servicing: true, lines: [{ type: 'household', life: { lump: 900000, monthly: 6000 } }] },
  CMPO: { number: '100000001', activationDate: '01/02/2028', rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: '31/12/2046' }] }
};
const SERVN = 'BR Serv Quote - 100000001 - R1999.99 - 05.12.26 - (X Cmpo).pdf', CMPON = 'BR CMPO - 100000001 - R1999.99 - 05.12.26 - (X Cmpo).pdf', DIR = 'BrightRock 400000001 \\ 2026 - Review';
srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = R => {
    window.__read = R; const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), text = atob(body.messages[0].content[0].source.data);
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(window.__read[text] || {}) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
    };
  };
  for (const [nm, opts] of [['a Load of the servicing quotes (one block)', { block: 'svIncrease' }], ['a Load of the whole folder', {}]]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await ctx.addInitScript(init, READ);
    await require('./answer-type.js')(ctx);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(base + 'overview.html'); await p.waitForTimeout(500);
    await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
    await p.evaluate(t => OV.app.fillFactFindText(t, 'ff.json'), JSON.stringify(FFJ));
    await p.evaluate(() => { const S = OV.store, st = OV.app.state; OV.docs.applyPolicy(st, st.blocks.policies.items[0], { insurer: 'BrightRock', policyNo: '400000001', premium: 2500, lines: [{ type: 'household', life: { lump: 800000, monthly: 5000 } }] }, 'BR PS - 400000001.pdf'); OV.app.setState(st); });
    /* the CMPO first (it sorts first in the folder), then the quote: both from the policy's review folder */
    await p.evaluate(([a, b2, d, o]) => { const mk = (t, n) => { const f = new File([t], n, { type: 'application/pdf' }); f.wrDir = d; return f; }; return OV.app.ingest([mk('CMPO', a), mk('SERV', b2)], o); }, [CMPON, SERVN, DIR, opts]);
    await p.waitForTimeout(1500);
    const R = await p.evaluate(() => { const s = OV.app.state, all = OV.schema.QUOTE_KINDS.reduce((a, k) => a.concat((s.blocks[OV.schema.blockOfQuote[k]].quotes || []).filter(q => !q.removed).map(q => ({ kind: q.kind, number: q.number, file: q.src && q.src.file, cmp: q.cmp ? q.cmp.number : null, cmpFile: q.cmp && q.cmp.src ? q.cmp.src.file : null }))), []); return all; });
    const mine = R.filter(q => q.number === '100000001');
    ok(mine.length === 1 && /^sv/.test(mine[0].kind), '2. ' + nm + ': ONE servicing quote for CP 100000001 (the CMPO is never a quote): ' + JSON.stringify(R));
    ok(mine.length === 1 && mine[0].cmp === '100000001' && /CMPO/.test(mine[0].cmpFile || '') && /Serv Quote/.test(mine[0].file || ''), '2. ' + nm + ': the quote is the Serv Quote file and its change moment pay-out is the CMPO file: ' + JSON.stringify(mine));
    ok(!errs.length, '2. ' + nm + ': no page errors: ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
