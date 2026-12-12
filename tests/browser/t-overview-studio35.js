/* Client Overview Studio 3.5: the audit the way Paul sees it (Fix Skills chat, 2 December; Paul 14:47, 14:55, 14:57, 14:58). A REAL "Load from client folder" on the real page, over a real folder tree of the INVENTED client
   "Marsh, Daniel" (tests/fixtures/daniel-marsh.js): FOURTEEN old overviews of different years with different figures (like his folder), two old-style Fact Finds and the PDF of the current one, one current BrightRock policy, his
   FNA and one servicing quote, each with its change moment pay-out guide (the guides' text layer DROPS the letters "ti", as the real ones do). The reading is a stand-in that answers by the marker in each test PDF; the guides
   carry no marker: they are read on the page from their own text.
   Checked: (A) the missing figures come from exactly three places, in order (the current Fact Find JSON, the NEWEST overview, the NEWEST old Fact Find), no other overview or Fact Find is ever read, one figure each, no reference text
   on any table, one Checks line per document; (B) the pay-out block in BrightRock's own format under the policy, under the FNA on Needs & shortfall and under the servicing quote, on the screen, in the PDF and in the Presentation;
   (C) every card starts closed; (D) the balance rule never judges the policy; (E) the household waiting period and income protector cells. Every page is screenshot at 1440 px (s35-*). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
function pdf(lines) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const c = 'BT /F1 10 Tf 14 TL 40 800 Td ' + lines.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET';
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const one = t => pdf(['READ:' + t]);
/* a change moment pay-out guide as its text layer reads: the letters "ti" dropped (rerement, acvated, projecons, illustrave); the golden figures of the relay (invented client, same shape) */
const guide = (cp, who) => pdf(['BrightRock change moment pay-out guide - illustrave', 'Cover Proposal number ' + cp, 'Rerement age: 65', 'Summary', 'Value of your change moment pay-out - ' + who, 'Your change moment pay-out value',
  'Today Projected value at your change moment date Pay-out date', 'Total for all your needs R77,992 R170,246', 'Your rerement needs R77,992 R170,246 30 April 2043',
  'Date this document was generated 05/11/2026', 'Pay-out values and projecons as at 01/12/2026', 'Date your change moment pay-out will be acvated 01/12/2026', 'Your current pay-out amount will grow by 5.0% at each policy anniversary',
  'Which cover feeds your change moment pay-out', 'Household needs R40,000 R90,000',
  'Growth projecons', 'Your rerement needs', 'Date Age next Rerement change moment pay-out amount', '1 December 2026 49 R77,992', '1 May 2027 50 R81,891', '1 May 2035 58 R120,991', '1 May 2040 63 R154,418',
  'Yearly pay-out increase 5.0%', 'Date your regular monthly pay-outs will begin 31 May 2043', 'Date monthly payments will end 30 April 2053', 'Monthly pay-outs', 'Date Age next Monthly rerement change moment pay-out', '31 May 2043 66 R1,128', '31 May 2044 67 R1,184', '31 May 2052 75 R1,750',
  'Contact us 0860 00 00 00']);
const OVY = []; for (let y = 2012; y <= 2025; y++) OVY.push(y);                                                    // fourteen old overviews, 2012 to 2025
const ovFolder = {}; OVY.forEach(y => { ovFolder[String(y)] = { ['WR Overview - 01.06.' + String(y).slice(2) + ' - (Marsh, Daniel).pdf']: one('ov' + y) }; });
const TREE = {
  NB: { 'Marsh, Daniel': {
      '1. Overview': ovFolder,
      '2. Fact Find': { 'WR Fact Find - 05.03.24 - (Daniel Marsh).pdf': one('ff24'), 'WR Fact Find - 01.02.19 - (Daniel Marsh).pdf': one('ff19'), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).pdf': one('cur') },
      '3. Quotes': { 'BR FNA - 110000001 - R10,400.00 - 10.12.25 - (D Marsh).pdf': one('fna'), "BrightRock - Daniel Marsh's change moment pay-out guide (proposal) - Cover Proposal number 110000001.pdf": guide('110000001', 'Daniel Marsh') },
      '6. Policy Schedules': {},
      'BR Personal Covers - 700000001': {
        'Policy Schedules': { '2026': { 'BR Policy Summary 01.05.26.pdf': one('sched') } },
        'Comparative Quotes': { '2026 - Review': {
          'BR Serv Increase - 120000002 - R6,120.00 - 05.11.26 - (D Marsh).pdf': one('sv'),
          'BR CMPO - 120000002 - R6,120.00 - 05.11.26 - (D Marsh).pdf': guide('120000002', 'Daniel Marsh'),
          'BR CMPO - 990000700 - 01.05.23 - (D Marsh).pdf': guide('990000700', 'Daniel Marsh') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'M - Files': {} }
};
const J = x => JSON.parse(JSON.stringify(x));
const pol = J(DM.POLICY_LINES); pol[0].waiting = 'N/A'; pol[1].life.monthly = null; pol[1].lsd.monthly = null; pol[2].life.monthly = null;          // the schedule leaves out the household waiting period, the debt's instalment and the death-related income portion
const fnaL = J(DM.FNA_LINES); fnaL[1].life.monthly = null; fnaL[1].lsd.monthly = null; fnaL[2].life.monthly = null;
const svL = J(DM.CHANGE_LINES); svL[1].life.monthly = null; svL[1].lsd.monthly = null;                                                                 // House - Riverside: not in the current Fact Find
const OVREAD = y => ({ date: '01/06/' + y, blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 30000 + y, householdWaiting: y + ' months', debts: [{ name: 'House - Oakview', instalment: 90000 + y }] }, { kind: 'fna', number: '110000001', deathIncomePortion: 40000 + y }] });
const READS = {
  sched: { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700000001', quoteNo: '990000700', doc: '01/05/2023', scheduleDate: '01/05/2026', premium: 4850, aci: 10, lines: pol },
  fna: { insurer: 'BrightRock', number: '110000001', date: '10/12/2025', premium: 10400, rates: 'Non-smoker', aci: 10, lines: fnaL },
  sv: { insurer: 'BrightRock', number: '120000002', date: '05/11/2026', premium: 6120, rates: 'Non-smoker', aci: 10, servicing: true, lines: svL },
  ff24: { date: '05/03/2024', blocks: [{ kind: 'factfind', debts: [{ name: 'House - Riverside', instalment: 32000 }, { name: 'House - Oakview', instalment: 77777 }] }] },
  ff19: { date: '01/02/2019', blocks: [{ kind: 'factfind', debts: [{ name: 'House - Riverside', instalment: 19019 }] }] },
  cur: { date: '20/11/2026', blocks: [{ kind: 'factfind', debts: [{ name: 'House - Riverside', instalment: 26026 }] }] }
};
OVY.forEach(y => { READS['ov' + y] = OVREAD(y); });
READS.ov2025.blocks[0].deathIncomePortion = 38500; READS.ov2025.blocks[0].householdWaiting = '1 month'; READS.ov2025.blocks[1].deathIncomePortion = 48500;          // the newest overview's figures

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = reads => {
    window.__api = []; window.__reads = reads;
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let txt = '';
      if (c0.source && c0.source.data) txt = atob(c0.source.data); else if (c0.text) txt = c0.text;
      window.__api.push(txt);
      const m = /READ:(\w+)/.exec(txt), reply = m && window.__reads[m[1]] ? window.__reads[m[1]] : {};
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
    };
    let fo; const FFo = {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(x) {
      fo = x;
      x.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); };
      x.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } });
    window.FF = FFo;
  };
  const wireOn = pg => pg.evaluate(async () => { const root = await navigator.storage.getDirectory(); window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') }; });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, READS);
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [];
  const rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
  await rp.evaluate(async spec => {
    const root = await navigator.storage.getDirectory();
    for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
    async function mk(d, s) { for (const [n, x] of Object.entries(s)) { if (typeof x === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(x); await w.close(); } else { const sub = await d.getDirectoryHandle(n, { create: true }); await mk(sub, x); } } }
    await mk(root, spec);
  }, TREE);
  await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
  await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250);
  await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);

  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
  const waitDone = pg => pg.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 90000 });
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json'); s.header.overviewDate = '25/11/2026'; s.header.meetingDate = '20/11/2026'; OV.app.setState(s); window.__api = []; }, DM.FF);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
  await p.evaluate(() => { const d = document.querySelector('dialog.fdlg[open]'); d.querySelectorAll('.flist input[type=checkbox]').forEach(c => { if (/Overview|Fact Find|CMPO|pay-out guide/i.test(c.closest('label').textContent) && !c.checked) c.click(); }); });          // as Paul would: every old document ticked, so the page itself must choose
  await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(800);
  const api = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, /Total for all your needs/.test(t) ? 'GUIDE' : 'other'])[1]));

  /* ---- A. which documents were read for figures ---- */
  ok(api.indexOf('ov2025') >= 0 && OVY.filter(y => y !== 2025).every(y => api.indexOf('ov' + y) < 0), 'A. of the fourteen overviews ONLY the newest (2025) is read: ' + api.filter(x => /^ov/.test(x)).join(','));
  ok(api.indexOf('ff24') >= 0 && api.indexOf('ff19') < 0 && api.indexOf('cur') < 0, 'A. of the old Fact Finds ONLY the newest (2024) is read; never the older one behind it, never the PDF of the current Fact Find: ' + api.filter(x => /^ff|^cur/.test(x)).join(','));
  ok(api.indexOf('GUIDE') < 0, 'A. the three guides are read on the page from their own text: none is sent to the reading');
  const F = await p.evaluate(() => {
    const s = OV.app.state, P = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0], Q = OV.calc.quotes(s, 'fna')[0], SV = OV.calc.allQuotes(s).filter(q => q.number === '120000002')[0];
    const ln = (x, t, d) => OV.calc.activeLines(x).filter(l => l.type === t && (!d || l.debt === d))[0], src = (l, k) => (l && l.oldsrc && l.oldsrc[k]) || {};
    const pd = ln(P, 'debt'), pde = ln(P, 'death'), ph = ln(P, 'household'), fd = ln(Q, 'debt'), fde = ln(Q, 'death'), sd = ln(SV, 'debt', 'House - Riverside');
    return { found: !!(P && Q && SV), pd: [pd.life.monthly, pd.lsd.monthly, src(pd, 'life.monthly').kind, src(pd, 'life.monthly').file], pde: [pde.life.monthly, src(pde, 'life.monthly').file], ph: [ph.waiting, src(ph, 'waiting').file],
      fd: [fd.life.monthly, src(fd, 'life.monthly').kind], fde: [fde.life.monthly, src(fde, 'life.monthly').file], sd: [sd && sd.life.monthly, sd && sd.lsd.monthly, src(sd, 'life.monthly').file],
      cmp: [P.cmp && P.cmp.rows.length, Q.cmp && Q.cmp.rows.length, SV.cmp && SV.cmp.rows.length], bal: OV.calc.incomeBalance(P) };
  });
  ok(F.found, 'A. the policy, the FNA and the servicing quote were loaded');
  /* Studio 3.8 (Paul, item 5): the newest overview's block with the SAME policy number comes before the current Fact Find */
  ok(F.pd[0] === 92025 && F.pd[1] === 92025 && F.pd[2] !== 'factfind-json' && /WR Overview - 01\.06\.25/.test(F.pd[3] || ''), 'A (Studio 3.10.24 item 1, replacing 3.10.5 for schedules): the policy schedule\'s debt instalment is the newest overview\'s R92,025 (a document of its time), never the current Fact Find\'s R11,500: ' + JSON.stringify(F.pd));
  ok(F.pde[0] === 38500 && /01\.06\.25/.test(F.pde[1]), 'A. the policy\'s death-related income portion: from source (2), the newest overview\'s POLICY block (R38,500): ' + JSON.stringify(F.pde));
  ok(F.ph[0] === '1 month' && /01\.06\.25/.test(F.ph[1]), 'A. the policy\'s household waiting period the schedule left out: 1 month, from the newest overview: ' + JSON.stringify(F.ph));
  ok(F.fd[0] === 11500 && F.fd[1] === 'factfind-json' && F.fde[0] === 48500 && /01\.06\.25/.test(F.fde[1]), 'A. the FNA: the debt from the current Fact Find, the death-related income portion from the overview\'s FNA block (R48,500, never the policy block\'s): ' + JSON.stringify([F.fd, F.fde]));
  ok(F.sd[0] === 32000 && F.sd[1] === 32000 && /05\.03\.24/.test(F.sd[2]), 'A. the servicing quote\'s new debt (not in the Fact Find, not in the overview): from source (3), the newest old Fact Find (2024: R32,000), never 2019\'s: ' + JSON.stringify(F.sd));
  ok(F.cmp[0] === 2 && F.cmp[1] === 2 && F.cmp[2] === 2, 'B. all three guides were read and matched by their CP number (the policy\'s by the cover proposal it was issued from): ' + JSON.stringify(F.cmp));
  ok(F.bal === null, 'D. the balance rule never judges the policy');

  /* ---- every page at 1440 px, as Paul sees it; no reference text anywhere ---- */
  const pages = await p.evaluate(() => [...document.querySelectorAll('#nav [data-block]')].map(e => e.getAttribute('data-block')).filter((v, i, a) => a.indexOf(v) === i));
  /* Studio 3.10.9: a policy's lines are always on its card now; the amber check of Studio 3.10.5 (1a) under a debt ("Monthly instalment: the Fact Find has R a, the classic overview has R b") names both figures: it is a check, not a reference note */
  const REF = /Use R[\d,]|old documents differ|from the old (overview|Fact Find)|taken from the|from the (newest |current )?(overview|Fact Find) [A-Z0-9]/i;
  let refHits = [], openHits = [];
  for (const pg of pages) {
    await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ text: document.querySelector('#main').innerText + (document.querySelector('#main small.via') ? ' taken from the (a via note)' : '') + ([...document.querySelectorAll('#main small.why')].some(x => /from the|overview|fact find/i.test(x.textContent) && !/\bhas R[\d,.]+.*\bhas R[\d,.]+/.test(x.textContent)) ? ' taken from the (a note under a need)' : ''), open: [...document.querySelectorAll('#main button.see')].filter(x => /See less/.test(x.textContent)).length }));
    if (REF.test(r.text)) refHits.push(pg + ': ' + REF.exec(r.text)[0]);
    if (r.open) openHits.push(pg + ': ' + r.open);
    await p.screenshot({ path: out + '/s35-page-' + pg.replace(/[^a-z0-9]+/gi, '_') + '.png', fullPage: true });
  }
  ok(pages.length >= 8, 'every page of the menu was opened and screenshot: ' + pages.join(', '));
  ok(!refHits.length, 'A. no reference text on any page (no Use buttons, no "old documents differ", no "from the ..." note): ' + refHits.join(' | '));
  ok(!openHits.length, 'C. every policy schedule and quote starts closed on every page (See more): ' + openHits.join(' | '));
  const chk = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'oldfig' || x.id === 'src.note').map(x => x.message));
  ok(chk.filter(m => /newest overview WR Overview - 01\.06\.25/.test(m)).length === 1 && chk.filter(m => /newest old Fact Find WR Fact Find - 05\.03\.24/.test(m)).length === 1 && !chk.some(m => /current Fact Find/.test(m) && /monthly instalment/.test(m)), 'A. the Checks panel: ONE line per document (the newest overview, the newest old Fact Find; Studio 3.10.5: a debt instalment from the current Fact Find is not listed): ' + chk.join(' || '));

  /* ---- B. the pay-out block under the policy, the FNA and the servicing quote ---- */
  const block = async (pg, openSel, shot) => {
    await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(250);
    await p.evaluate(sel => { const b2 = document.querySelector(sel); if (b2) b2.click(); }, openSel); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#main table.cmp.guide')].pop(); if (!t) return { none: document.querySelector('#main').innerText.slice(0, 300) };
      t.scrollIntoView({ block: 'center' });
      const wrap = t.closest('.ovw'), hp = wrap.previousElementSibling, head = hp && hp.matches('h4.cmph') ? hp : null;
      const rows = [...t.tBodies[0].rows].map(tr => [...tr.cells].map(c => c.innerText.trim()));
      const lines = [...(wrap.parentElement.querySelectorAll(':scope > ul.cmplines li'))].map(li => li.innerText.trim());
      const fix = wrap.parentElement.querySelector(':scope > details.fixq'), mt = wrap.parentElement.querySelector(':scope > .ovw > table.cmp.monthly'), pf = wrap.parentElement.querySelector(':scope > details.projf');
      const monthly = mt ? [...mt.tBodies[0].rows].map(tr => [...tr.cells].map(c => c.innerText.trim())) : null, proj = pf ? [...pf.querySelectorAll('table.proj')].map(tb => [...tb.tBodies[0].rows].map(tr => [...tr.cells].map(c => c.textContent.trim()).join('|')).join(';')).join('#') : '';
      return { head: head ? head.innerText : '', band: t.querySelector('thead tr.band') ? t.querySelector('thead tr.band').innerText.trim() : '', cols: [...t.querySelectorAll('thead tr:last-child th')].map(x => x.innerText.trim()), rows, lines, inputs: t.querySelectorAll('input').length, fixClosed: !fix,          /* Studio 3.5.1 (Paul 16:19): no Correct by hand fold at all */ monthly, proj, projClosed: !!pf && !pf.open };
    });
    await p.waitForTimeout(150); await p.screenshot({ path: out + '/' + shot });
    return r;
  };
  const want = r => r && /^Value of your change moment pay-out - Daniel Marsh\b/.test(r.head) && r.band === 'Your change moment pay-out value' && r.cols.join('|') === '|Today|Projected value at your change moment date|Pay-out date' &&
    JSON.stringify(r.rows) === JSON.stringify([['Total for all your needs', 'R77,992', 'R170,246', ''], ['Your retirement needs', 'R77,992', 'R170,246', '30 April 2043']]) &&
    r.lines.join('|') === 'Date this document was generated 05/11/2026|Pay-out values and projections as at 01/12/2026|Date your change moment pay-out will be activated 01/12/2026|Your current pay-out amount will grow by 5.0% at each policy anniversary|Retirement age 65' && r.inputs === 0 && r.fixClosed &&
    JSON.stringify(r.monthly) === JSON.stringify([['Monthly payments begin', '31 May 2043'], ['First monthly payment', 'R1,128'], ['Yearly increase of the monthly payment', '5.0%'], ['Monthly payments end (10 years)', '30 April 2053']]) && r.projClosed && r.proj === '1 December 2026|49|R77,992;1 May 2027|50|R81,891;1 May 2035|58|R120,991;1 May 2040|63|R154,418#31 May 2043|66|R1,128;31 May 2044|67|R1,184;31 May 2052|75|R1,750';
  const polId = await p.evaluate(() => OV.app.state.blocks.policies.items.filter(i => i.policyNo === '700000001')[0].id);
  const B1 = await block('policies', '#main button.see[data-see="' + polId + '"]', 's35-payout-policy.png');
  ok(want(B1), 'B. under the POLICY (its guide BR CMPO - 990000700): the heading, the grey band, Today | Projected | Pay-out date, R77,992 as printed, the date only on the retirement row, the guide\'s four lines, no box, no Correct by hand (3.5.1): ' + JSON.stringify(B1));
  await p.evaluate(() => { const t = [...document.querySelectorAll('#main table.cmp.guide')].pop(); t.closest('.ovw').previousElementSibling.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); }); await p.waitForTimeout(150); await p.screenshot({ path: out + '/s35-payout-block-closed.png' });
  await p.evaluate(() => { const f = [...document.querySelectorAll('#main details.projf')].pop(); f.querySelector('summary').click(); }); await p.waitForTimeout(250);
  ok(await p.evaluate(() => { const f = [...document.querySelectorAll('#main details.projf')].pop(); return f.open && f.querySelectorAll('table.proj tbody tr').length === 7; }), 'B. a click opens Year-by-year projections: the guide\'s seven rows (four before the pay-out date, the years it skips not filled; three monthly)');
  await p.evaluate(() => { const t = [...document.querySelectorAll('#main table.cmp.guide')].pop(); t.closest('.ovw').previousElementSibling.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); }); await p.waitForTimeout(150); await p.screenshot({ path: out + '/s35-payout-block-open.png', fullPage: false });
  const fnaId = await p.evaluate(() => OV.calc.quotes(OV.app.state, 'fna')[0].id);
  const B2 = await block('now:needs', '#main button.see[data-see="nf:' + fnaId + '"]', 's35-payout-fna.png');
  ok(want(B2), 'B. under the FNA on Needs & shortfall (its guide "BrightRock - Daniel Marsh\'s change moment pay-out guide (proposal) - Cover Proposal number 110000001"): the same block: ' + JSON.stringify(B2));
  const svPage = await p.evaluate(() => { const q = OV.calc.allQuotes(OV.app.state).filter(x => x.number === '120000002')[0]; return { page: [...document.querySelectorAll('#nav [data-block]')].map(e => e.getAttribute('data-block')).filter(x => /^review:sv/.test(x))[0] || 'review:servicing', id: q.id }; });
  const B3 = await block(svPage.page, '#main button.see[data-see="' + svPage.id + '"]', 's35-payout-servicing.png');
  ok(want(B3), 'B. under the SERVICING quote (its guide BR CMPO - 120000002): the same block: ' + JSON.stringify(B3));
  const order = await p.evaluate(() => { const c = document.querySelector('#main .qcard.open, #main .qcard'); const h = c ? c.innerHTML : ''; return [h.indexOf('class="ovt lines'), h.indexOf('cmp payout guide'), h.indexOf('Compared with what you have now')]; });
  ok(order[0] >= 0 && order[0] < order[1] && order[1] < order[2], 'B. on the quote: the quote table, then the pay-out block, then "Compared with what you have now": ' + order.join(','));

  /* ---- E. the household cells of the policy ---- */
  const E = await p.evaluate(() => { const s = OV.app.state, P = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0], T = OV.calc.stdTable(P, s), h = T.rows.filter(r => r.type === 'household')[0]; return { wait: h.wait, ip: h.cells.ip }; });
  ok(E.wait.v === '1 month' && E.ip.monthly === 50000, 'E. the household waiting period reads 1 month (no N/A beside an income protector) and its income protector R50,000: ' + JSON.stringify(E));
  const E2 = await p.evaluate(() => { const s = OV.app.state, P = JSON.parse(JSON.stringify(s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0])); P.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip.monthly = l.type === 'household' ? 0 : null; }); const h = OV.calc.stdTable(P, s).rows.filter(r => r.type === 'household')[0]; return h.cells.ip; });
  ok(E2.na === true, 'E. a household income protector printed R0 (or none on the policy) is an N/A cell, never an empty white box: ' + JSON.stringify(E2));

  /* ---- the PDF and the Presentation show the same pay-out blocks ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s35.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
  const ptxt = cp.execFileSync('pdftotext', ['-layout', fp, '-']).toString();
  const heads = (ptxt.match(/Value of your change moment pay-out - Daniel Marsh/g) || []).length;
  ok(heads >= 3 && /Your change moment pay-out value/.test(ptxt) && /30 April 2043/.test(ptxt) && /R77,992/.test(ptxt) && /grow by 5\.0% at each policy anniversary/.test(ptxt) && /Retirement age 65/.test(ptxt) && !/Monthly payments after the pay-out date/.test(ptxt) && !/Year-by-year projections/.test(ptxt) && !/R154,418/.test(ptxt) && !/Contact us|Which cover feeds/.test(ptxt), 'B. the PDF: the block under the policy, the FNA and the servicing quote (' + heads + ' headings), as printed, the value table and its lines only: no monthly payments, no year-by-year tables (Studio 3.8, Paul, item 6) (never the guide\'s explanation, contact page or which cover feeds it)');
  ok(!REF.test(ptxt), 'A. the PDF carries no reference text');
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('needs')); await p.waitForTimeout(250); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#pres .psub')].filter(x => /pay-out/.test(x.textContent))[0]; if (b2) b2.click(); }); await p.waitForTimeout(300);
  const PR = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/Value of your change moment pay-out - Daniel Marsh/.test(PR) && /R77,992/.test(PR) && /30 April 2043/.test(PR) && !/Monthly payments after the pay-out date/.test(PR) && !/Year-by-year projections/.test(PR) && !/R154,418/.test(PR) && !REF.test(PR), 'B. the Presentation: the FNA\'s pay-out block, the same format, the value table only (Studio 3.8, Paul, item 6: no monthly payments, no year-by-year fold); no reference text');
  await p.screenshot({ path: out + '/s35-pres-payout.png' });
  /* Studio 3.10.2 (item 3): the policy's lines are on its own sub-tab of Your risk policy; there its pay-out is behind the "Your change moment pay-out" sub-tab button */
  await p.evaluate(() => OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001'))); await p.waitForTimeout(300); await p.screenshot({ path: out + '/s35-pres-policies.png' });
  const PA = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(!/Value of your change moment pay-out - Daniel Marsh/.test(PA) && !!(await p.$('#pSlide [data-act="psub"][data-s="cmp"]')), 'B. the Presentation (Studio 3.9.1, Paul\'s ruling 15:48): the policies page has no pay-out under the lines, one button opens it');
  await p.click('#pSlide [data-act="psub"][data-s="cmp"]'); await p.waitForTimeout(300);
  const PP = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/Value of your change moment pay-out - Daniel Marsh/.test(PP) && !REF.test(PP) && !!(await p.$('#pSlide .psub.on[data-s="cmp"]')), 'B. the Presentation: the policy\'s pay-out block behind its own sub-tab');
  await p.click('#pBtnClose'); await p.waitForTimeout(200);
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
