/* Client Overview Studio 2.0 (25 November, Paul's decisions relayed by the Fix Skills chat at 17:20 after he approved the mock-ups). A real folder tree of an invented client ("Test, Sia") with a BrightRock policy folder whose review folder holds a bare Serv quote, a
   Decrease quote, an FNA quote, a premium increase letter and a Discovery comparative quote, an investment policy folder with a Serv quote, and a numbered 3. Quotes folder with a new business FNA quote. Checked on the real page: Load sends each quote to its
   servicing block tied to the policy (never to Comparative quotes), the menu is under four headings, the servicing card shows the policy and the old and the new side by side, no line can be added or removed by hand, a "+ Add ..." button ends every block,
   Back and Next pass the empty servicing pages by, a schedule the Fact Find does not list is added and marked, the PDF and the Presentation carry the same headings in the same order, and nothing is written to the folders. Screenshots (deviceScaleFactor 2): r20-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(t) {                                                                                            // a small valid PDF: one line of big text; the text says what the stand-in reading will answer (READ:name)
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); const c = 'BT /F1 26 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const one = t => pdf('READ:' + t);
const TREE = {
  NB: { 'Test, Sia': {
      '1. Overview': {}, '2. Fact Find': {}, '3. Quotes': { 'FNA Quote 100000099 12.01.26.pdf': one('nbfna') }, '6. Policy Schedules': {},
      'BR Personal Covers - 900100200': {
        'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('sched') } },
        'Comparative Quotes': { '2026 - Review': { 'BR Serv Quote - 123456789 - R1450.00 - 17.10.26.pdf': one('svinc'), 'Decrease Quote 987654321 02.11.26.pdf': one('svdec'), 'FNA Quote 555000111 10.11.26.pdf': one('svfna'), 'Premium Increase Letter 2026.pdf': one('letter'), 'BR CMPO - 123456789.pdf': one('cmpo') },
          'Discovery Quote 12.03.26.pdf': one('disc') } },
      'BR Life Cover - 900300400': { 'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('schedb') } }, 'Comparative Quotes': { '2026 - Review': { 'Decrease Quote 777888999 20.10.26.pdf': one('svdecb') } } },
      'BR Old Cover - 555666777': { 'Comparative Quotes': { '2026 - Review': { 'Decrease Quote 111000222 21.10.26.pdf': one('svdecc') } } },
      'Sanlam Invest - 889977': { 'Comparative Quotes': { 'Serv quote 444555666.pdf': one('none') } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'T - Files': {} }
};
const v = x => ({ v: x });
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: v('Sia'), sname: v('Test'), net: v('R 60 000.00'), ip_age: v('65'), date: v('10/11/2026'), bf_sf_req: v('Request a quote') },
  l: { kids: [], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 8 000.00', bal: 'R 900 000.00' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 1 000.00', broker: 'Paul K' } }, { d: { prov: 'BrightRock', spend: 'R 650.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }], ret_pp: [], ret_ra: [], inv: [] } };
const L = (type, lump, monthly, o) => Object.assign({ type, life: { lump, monthly }, abi: type === 'household' ? 5 : 0 }, o || {});
const READS = {
  sched: { insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', doc: '01/06/2026', premium: 1000, aci: 10, lines: [L('household', 500000, 0), L('debt', 900000, 8000, { debt: 'Home loan', bank: 'Test Bank' })] },
  svinc: { insurer: 'BrightRock', number: '123456789', date: '17/10/2026', rates: 'Non-smoker rates', aci: 10, premium: 1450, lines: [L('household', 700000, 0), L('debt', 900000, 8000, { debt: 'Home loan', bank: 'Test Bank' }), L('debt', 300000, 2500, { debt: 'Car finance', bank: 'Test Bank' })] },
  svdec: { insurer: 'BrightRock', number: '987654321', date: '02/11/2026', rates: 'Non-smoker rates', aci: 10, premium: 900, lines: [L('household', 400000, 0), L('debt', 900000, 8000, { debt: 'Home loan', bank: 'Test Bank' })] },
  svfna: { insurer: 'BrightRock', number: '555000111', date: '10/11/2026', rates: 'Non-smoker rates', aci: 10, premium: 1800, lines: [L('household', 900000, 0), L('debt', 900000, 8000, { debt: 'Home loan', bank: 'Test Bank' })] },
  schedb: { insurer: 'BrightRock', product: 'Life cover', policyNo: '900300400', doc: '01/06/2026', premium: 650.5, lines: [L('household', 200000, 0)] },
  svdecb: { insurer: 'BrightRock', number: '777888999', date: '20/10/2026', rates: 'Non-smoker rates', aci: 10, premium: 500, lines: [L('household', 150000, 0)] },
  svdecc: { insurer: 'BrightRock', number: '111000222', date: '21/10/2026', rates: 'Non-smoker rates', aci: 10, premium: 100, lines: [L('household', 50000, 0)] },
  cmpo: { number: '123456789', activationDate: '01/01/2027', rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }] },
  nbfna: { insurer: 'BrightRock', number: '100000099', date: '12/01/2026', rates: 'Non-smoker rates', aci: 10, premium: 2500, lines: [L('household', 800000, 0)] },
  nobody: { insurer: 'Nobody Assurance', product: 'Life plan', policyNo: 'Z-9', premium: 300, lines: [] }
};

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = reads => {
    window.__api = []; window.__writes = 0; window.__reads = reads;
    const DP = FileSystemDirectoryHandle.prototype, FP = FileSystemFileHandle.prototype, gd = DP.getDirectoryHandle, gf = DP.getFileHandle, re = DP.removeEntry, cw = FP.createWritable;
    DP.getDirectoryHandle = function (n, o) { if (o && o.create) window.__writes++; return gd.call(this, n, o); }; DP.getFileHandle = function (n, o) { if (o && o.create) window.__writes++; return gf.call(this, n, o); };
    DP.removeEntry = function (n, o) { if (window.__tracking) window.__writes++; return re.call(this, n, o); }; FP.createWritable = function (o) { if (window.__tracking) window.__writes++; return cw.call(this, o); };
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let txt = '';
      if (c0.source && c0.source.data) { txt = atob(c0.source.data); window.__api.push(txt); }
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }); await ctx.addInitScript(init, READS);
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
  await rp.fill('dialog.fdlg [data-key="A"] [data-path]', 'C:\\Users\\tester\\Company\\New Business'); await rp.fill('dialog.fdlg [data-key="B"] [data-path]', 'C:\\Users\\tester\\Company\\Client Files');
  await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);

  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json'); delete s.factFind.facts.asked.blocks; OV.app.setState(s); OV.app.openAll(); window.__tracking = true; window.__writes = 0; }, FFJ);
  const waitDone = pg => pg.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });

  /* ---- 1. Load from client folder: the pick list ---- */
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  const L1 = await p.evaluate(() => {
    const d = document.querySelector('dialog.fdlg[open]'), res = { heads: [], rows: [] };
    [...d.querySelectorAll('.flist > *')].forEach(e => { if (e.classList.contains('pkh')) { res.cur = e.querySelector('b').textContent; res.heads.push(res.cur); } else if (e.tagName === 'LABEL') res.rows.push({ g: res.cur || '', t: e.textContent.replace(/\s+/g, ' ').trim(), on: e.querySelector('input').checked }); });
    return res;
  });
  const row = re => L1.rows.filter(r => re.test(r.t))[0] || null;
  const sv = row(/BR Serv Quote - 123456789/), dec = row(/Decrease Quote 987654321/), fna = row(/FNA Quote 555000111/), letter = row(/Premium Increase Letter/), disc = row(/Discovery Quote 12\.03\.26/), nbf = row(/3\. Quotes \\ FNA Quote 100000099|FNA Quote 100000099/), sl = row(/Serv quote 444555666/);
  ok(sv && sv.on && /Straight increase quote/.test(sv.t) && /its premium tells increase from reduction/.test(sv.t), '1. a bare "BR Serv Quote" in the policy folder is a straight quote, ticked, and says its premium tells increase from reduction: ' + (sv && sv.t));
  ok(dec && dec.on && /Straight reduction quote/.test(dec.t), '1. "Decrease Quote" is a straight reduction quote: ' + (dec && dec.t));
  ok(fna && fna.on && /Servicing FNA quote/.test(fna.t), '1. an FNA quote inside the policy folder is a SERVICING FNA quote: ' + (fna && fna.t));
  ok(letter && !letter.on && /paperwork about a change/.test(letter.t), '1. the premium increase letter is paperwork, not a quote, not ticked: ' + (letter && letter.t));
  ok(disc && /Comparative quote/.test(disc.t) && !/Servicing|Straight/.test(disc.t), '1. a Discovery quote in the same folder stays a comparative quote (nothing in its name says servicing): ' + (disc && disc.t));
  ok(nbf && /FNA quote/.test(nbf.t) && !/Servicing/.test(nbf.t) && nbf.on, '1. the new business FNA quote in the client\'s own 3. Quotes folder stays a new business FNA quote: ' + (nbf && nbf.t));
  ok(!sl || !/Servicing|Straight/.test(sl.t), '1. a Serv quote in an investment policy folder is not routed to a servicing block (there is none for investments): ' + (sl && sl.t));
  await p.screenshot({ path: out + '/r20-list.png' });
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);

  /* ---- 2. what Load put where ---- */
  const S = await p.evaluate(() => { const s = OV.app.state, q = (b) => s.blocks[b].quotes.filter(x => !x.removed).map(x => ({ n: x.number, k: x.kind, tie: x.onPolicy && x.onPolicy.number, found: (OV.calc.servicingPolicy(s, x) || {}).policyNo || null, lines: x.lines.length, serv: x.servicing, cmp: x.cmp ? x.cmp.rows.length : 0 })); return { svInc: q('svIncrease'), svDec: q('svReduction'), svFna: q('svFna'), svSf: q('svShortfall'), svRed: q('svReduced'), fna: q('fna'), cmp: q('comparative'), pol: s.blocks.policies.items.map(i => i.insurer + '|' + i.policyNo + '|' + i.premium + '|' + i.lines.length), docs: s.documents.map(d => d.block).sort().join(',') }; });
  ok(S.svInc.length === 1 && S.svInc[0].n === '123456789' && S.svInc[0].k === 'svincrease' && S.svInc[0].tie === '900100200' && S.svInc[0].serv === true && S.svInc[0].lines === 3, '2. the bare Serv quote is in Straight increase (its premium R1,450 is above the policy\'s R1,000), tied to policy 900100200: ' + JSON.stringify(S.svInc));
  const dec3 = n => S.svDec.filter(x => x.n === n)[0] || {};
  ok(S.svDec.length === 3 && dec3('987654321').found === '900100200' && dec3('777888999').found === '900300400' && dec3('111000222').tie === '555666777' && dec3('111000222').found === null, '2. the three Decrease quotes are in Straight reduction, each tied to the policy whose NUMBER is in the name of its folder; the one whose folder names a policy that is not in Current personal risk policies is tied to none of ours (never the only BrightRock policy): ' + JSON.stringify(S.svDec));
  ok(S.svInc[0].cmp === 1, '2. the pay-out guide beside the quote (BR CMPO - 123456789) was read into it (the guide follows the quote number): ' + JSON.stringify(S.svInc[0]));
  ok(S.svFna.length === 1 && S.svFna[0].n === '555000111' && S.svFna[0].tie === '900100200' && S.fna.length === 1 && S.fna[0].n === '100000099', '2. the FNA quote of the policy folder is a servicing FNA quote, the one of 3. Quotes a new business FNA quote: ' + JSON.stringify([S.svFna, S.fna]));
  ok(S.svSf.length === 0 && S.svRed.length === 0 && S.cmp.every(x => !/^sv/.test(x.k)), '2. nothing in the other servicing blocks; nothing servicing among the comparative quotes: ' + JSON.stringify([S.svSf, S.svRed, S.cmp]));
  /* Studio 3.10.2: BrightRock premiums read from a schedule or a quote include the R20.00 policy fee (1,000 -> 1,020; 650.50 -> 670.50; 1,450 -> 1,470); the difference stays +R450 */
  ok(S.pol.some(x => /^BrightRock\|900100200\|1020\|2$/.test(x)) && S.pol.some(x => /^BrightRock\|900300400\|670\.5\|1$/.test(x)), '2. both BrightRock schedules were read into their own policies, the second one with a premium (R650.50) that differs a little from the Fact Find\'s (R650): ' + S.pol.join(' ; '));
  const w = await p.evaluate(() => window.__writes);
  ok(w === 0, '2. nothing was created, written or removed in any folder (a counter on the browser\'s folder calls: ' + w + ')');

  /* ---- 3. the menu under four headings, Back and Next ---- */
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); });
  /* Studio 3.0 (spec section 2): the menu is the spec's pages; the five servicing kinds and the four new business kinds are all on ONE page each (no sub-lists); every block keeps its own dot (the checks) */
  const nav = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#nav .sep.grp')].map(e => e.textContent), btns: [...document.querySelectorAll('#nav button[data-block]')].map(x => x.getAttribute('data-block')), dots: OV.check.run(OV.app.state).dots, cnt: (document.querySelector('[data-ecnt="review:servicing"]') || {}).textContent, sub: (document.querySelector('[data-esub="review:servicing"]') || {}).textContent }));
  ok(nav.heads.join('|') === 'Where the client is now|This review', '3. the menu has the spec\'s headings (Studio 3.0; Business only for a business owner): ' + nav.heads.join(' | '));
  ok(nav.btns.join(',') === '_client,policies,group,investments,now:retire,other,now:needs,review:servicing,review:new,review:goals', '3. the menu is exactly the spec\'s pages, with no quote-kind sub-lists: ' + nav.btns.join(','));
  ok(nav.dots.svFna !== 'grey' && nav.dots.svIncrease !== 'grey' && nav.dots.svReduction !== 'grey' && nav.dots.svShortfall === 'na' && nav.dots.svReduced === 'na', '3. each servicing block still has its own dot (the checks): the three with a quote are not grey, the two empty ones nobody asked for are dashed (round 2.2): ' + JSON.stringify(nav.dots));
  const pager = async id => { await p.evaluate(i => OV.app.go(i), id); await p.waitForTimeout(80); return p.evaluate(() => [...document.querySelectorAll('#main .pagenav button')].map(x => x.textContent.replace(/\s+/g, ' ').trim())); };
  ok((await pager('now:needs'))[1] === 'Next: Servicing quotes \u203a' && (await pager('svIncrease'))[1] === 'Next: New policy quotes \u203a' && (await pager('review:new'))[1] === 'Next: Investments & goals \u203a', '3. Next follows the menu: Needs & shortfall, Servicing quotes (every servicing kind on one page, an old block address opens it), New policy quotes');
  const PB = [(await pager('fna'))[0], (await pager('svFna'))[0], (await pager('review:servicing'))[0]];
  /* Studio 3.8 (Paul, item 1): an FNA (new business or servicing) opens Needs & shortfall, whose Back is the page before it; Servicing quotes goes back to Needs & shortfall */
  ok(PB[0] === '\u2039 Back: Medical aid, will & short-term' && PB[1] === PB[0] && PB[2] === '\u2039 Back: Needs & shortfall', '3. and Back does the same: ' + JSON.stringify(PB));
  await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(80);
  const nt = await p.evaluate(() => ({ page: document.querySelector('#main h2').textContent, cards: [...document.querySelectorAll('#main .qcard .kchip')].map(k => k.textContent), red: [...document.querySelectorAll('#main .rednote')].filter(e => /servicing shortfall|servicing reduced|none found/i.test(e.textContent)).length }));
  ok(nt.page === 'Servicing quotes' && nt.cards.filter(k => k === 'Straight reduction').length === 3 && nt.cards.filter(k => k === 'Straight increase').length === 1 && nt.cards.filter(k => k === 'Servicing FNA').length === 0 && nt.red === 0 && /4/.test(nav.sub + nav.cnt), '3. (Studio 3.8, Paul, item 1: the servicing FNA is on Needs & shortfall, not here, and is not counted) an empty servicing kind says nothing red (round 2.4: nothing is known) and the Servicing quotes entry counts its quotes: ' + JSON.stringify(nt) + ' / ' + nav.cnt + ' / ' + nav.sub);
  await p.screenshot({ path: out + '/r20-menu.png', clip: { x: 0, y: 0, width: 330, height: 1100 } });

  /* ---- 4. the servicing card ---- */
  await p.evaluate(() => { OV.app.go('svIncrease'); OV.app.openAll(); }); await p.waitForTimeout(150);
  const CARD = '#main [data-row="blocks.svIncrease.quotes.0"]';          // Studio 3.0: every servicing quote is on the one Servicing quotes page: this card is the straight increase
  const C = await p.evaluate(sel => {
    const c = document.querySelector(sel), rows = [...c.querySelectorAll('ul.svchg li')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), oldTable = !!c.querySelector('table.svt'), cmpRows = [...c.querySelectorAll('table.cmp:not(.payout) tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim());
    return { title: c.querySelector('h3').textContent, kind: c.querySelector('.kchip').textContent, payout: !!c.querySelector('table.payout'), typeSel: !!c.querySelector('select[data-svtype]'), sel: c.querySelector('select[data-svpol]').selectedOptions[0].textContent, onpol: (c.querySelector('.onpol') || {}).textContent || '', rows, oldTable, cmpRows,
      addl: c.querySelectorAll('[data-addl]').length, x: c.querySelectorAll('.xbtn').length, kindSel: [...c.querySelectorAll('.f .l')].some(e => /Kind of quote/.test(e.textContent)), repl: c.querySelectorAll('[data-replans], [data-replpick]').length, replace: !!c.querySelector('[data-replace]'), btn: [...document.querySelectorAll('#main [data-upc]')].map(x => x.textContent).join('|') };
  }, CARD);
  /* Studio 3.10.2: BrightRock premiums read from a schedule or a quote include the R20.00 policy fee (1,000 -> 1,020; 650.50 -> 670.50; 1,450 -> 1,470); the difference stays +R450 */
  ok(/^BrightRock Straight increase CP 123456789 \u00b7 17\/10\/2026 \u00b7 on BrightRock policy 900100200 \u00b7 R1,470\.00 p\.m\.$/.test(C.title) && C.kind === 'Straight increase' && /BrightRock/.test(C.sel) && /900100200/.test(C.sel), '4. the card is headed "<Insurer> <kind> <number> \u00b7 <date> \u00b7 R<premium> p.m." (spec 8) and names the ONE policy it is about: ' + C.title + ' / ' + C.sel);
  ok(C.rows.length === 2 && /^Changes household needs: life cover from R500,000\.00 to R700,000\.00\.$/.test(C.rows[0]) && /^Adds debt Car finance R300,000\.00\.$/.test(C.rows[1]) && !C.rows.some(r => /Home loan/.test(r)), '4. What changes (Studio 3.0 wording): one sentence for the household raised and one for the car finance added; the home loan, unchanged, is not listed: ' + C.rows.join(' / '));
  ok(!C.oldTable, '4. the table of what changes on the current policy (now to new, struck-through figures) is gone');
  /* Studio 3.10.2: BrightRock premiums read from a schedule or a quote include the R20.00 policy fee (1,000 -> 1,020; 650.50 -> 670.50; 1,450 -> 1,470); the difference stays +R450 */
  ok(C.cmpRows.length === 3 && /What you have now/.test(C.cmpRows[0]) && /R1,020/.test(C.cmpRows[0]) && /This quote/.test(C.cmpRows[1]) && /R1,470/.test(C.cmpRows[1]) && /Difference/.test(C.cmpRows[2]) && /\+R450/.test(C.cmpRows[2]), '4. "Compared with what you have now" is there for the servicing quote too: the ONE policy now (R1,000), the quote (R1,450), the difference: ' + C.cmpRows.join(' / '));
  ok(/^On BrightRock 900100200/.test(C.onpol), '4. the card says which policy it is on: ' + C.onpol);
  ok(C.addl === 0 && C.x === 0 && !C.kindSel && C.repl === 0 && C.replace, '4. no add-line button, no x on a line, no Servicing / New business selector, no replacement question; Replace quote… is there: ' + JSON.stringify({ addl: C.addl, x: C.x, kindSel: C.kindSel, repl: C.repl, replace: C.replace }));
  ok(C.payout && !C.typeSel, '4. the pay-out guide that sits beside the quote is under it; there is no Type of servicing box (Studio 3.0, spec 9: the kind follows the quote\'s lines): ' + JSON.stringify({ payout: C.payout, typeSel: C.typeSel }));
  ok(C.btn === '+ Add quote…', '4. the button at the bottom of the page says + Add quote… (spec 3): ' + C.btn);
  await p.fill(CARD + ' textarea[data-p$=".reason"]', 'A car loan added to the policy'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => OV.app.state.blocks.svIncrease.quotes[0].reason === 'A car loan added to the policy'), '4. the reason is typed and kept');
  await p.evaluate(() => { OV.store.setPath(OV.app.state, 'blocks.svIncrease.quotes.0.premium', '1500', 'money'); OV.app.redraw(); }); await p.waitForTimeout(250);          // Studio 3.5.3: no fold to correct a quote by hand: the premium as a reading would set it
  ok((t => /R1,500/.test(t) && /\+R480/.test(t))(await p.evaluate(sel => [...document.querySelectorAll(sel + ' table.cmp:not(.payout) tbody tr')].map(r => r.textContent).join(' '), CARD)), '4. the comparison follows what is typed (premium R1,500 kept exactly as typed, Studio 3.10.7: +R480 against R1,020)');
  await p.evaluate(() => { const q = OV.app.state.blocks.svIncrease.quotes[0]; q.premium = 1450; delete q.feeIn; delete q.feeTyped; OV.check.settleAll(OV.app.state); OV.app.redraw(); });          // back to the premium as the reading gave it (the fee added) await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/r20-servicing.png', fullPage: true });
  await p.selectOption(CARD + ' select[data-svpol]', ''); await p.waitForTimeout(200);
  ok(await p.evaluate(() => OV.app.state.blocks.svIncrease.quotes[0].onPolicy === null) && /ONE current policy/.test(await p.evaluate(() => document.querySelector('#checks').textContent)) && /Not tied to a current policy yet/.test(await p.evaluate(sel => document.querySelector(sel + ' .onpol').textContent, CARD)), '4. with no policy chosen every line is new, the card and the Checks say to choose the ONE current policy');
  await p.selectOption(CARD + ' select[data-svpol]', { index: 1 }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => OV.app.state.blocks.svIncrease.quotes[0].onPolicy && OV.app.state.blocks.svIncrease.quotes[0].onPolicy.number === '900100200'), '4. choosing the policy ties the quote to it again');
  await p.evaluate(() => { OV.app.go('svFna'); OV.app.openAll(); }); await p.waitForTimeout(100);
  /* Studio 3.8 (Paul, item 1): the servicing FNA opens Needs & shortfall and is drawn there as its whole quote card */
  ok(await p.evaluate(() => { const c = document.querySelector('#main [data-row="blocks.svFna.quotes.0"]'); return document.querySelector('#main h2').textContent === 'Needs & shortfall' && !!c && c.querySelectorAll('table.cmp:not(.payout)').length === 1; }), '4. the servicing FNA is drawn on Needs & shortfall as its whole quote card (Studio 3.8)');

  await p.evaluate(() => { OV.app.go('svIncrease'); OV.app.openAll(); }); await p.waitForTimeout(100);
  await p.evaluate(() => { OV.store.setServicingType(OV.app.state, 'blocks.svIncrease.quotes.0', 'svreduction'); OV.app.redraw(); }); await p.waitForTimeout(300);          // Studio 3.0: no Type of servicing box on the page (spec 9); the store's move is still how a quote changes block
  ok(await p.evaluate(() => OV.app.state.blocks.svIncrease.quotes.length === 0 && OV.app.state.blocks.svReduction.quotes.some(q => q.number === '123456789' && q.kind === 'svreduction' && q.onPolicy.number === '900100200' && q.reason === 'A car loan added to the policy') ), '4. the Type of servicing moves the quote to the other block with its policy and its reason, and the page follows it');
  ok(await p.evaluate(() => !document.querySelector('#main .qcard select[data-svtype]') || ![...document.querySelectorAll('#main .qcard h3')].some(h => /123456789/.test(h.textContent))) && (await p.evaluate(() => OV.calc.historyList(OV.app.state).some(h => h.q.number === '123456789' && /Replaced by a newer straight reduction quote/.test(h.why)))), '4. Studio 2.5: in Straight reduction it is older than the reduction already on that policy, so it is History (a newer quote of the same kind on the same policy replaces it)');
  await p.evaluate(() => { const S = OV.app.state, i = S.blocks.svReduction.quotes.findIndex(q => q.number === '123456789'); OV.store.setServicingType(S, 'blocks.svReduction.quotes.' + i, 'svincrease'); OV.app.redraw(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => OV.app.state.blocks.svIncrease.quotes.length === 1 && OV.app.state.blocks.svReduction.quotes.length === 3), '4. and back again');

  /* ---- 5. the other blocks: no line buttons, + Add ... at the bottom, a schedule not in the Fact Find ---- */
  const adds = {};
  for (const id of ['policies', 'review:new', 'review:servicing', 'review:goals']) { await p.evaluate(i => OV.app.go(i), id); await p.waitForTimeout(40); adds[id] = await p.evaluate(() => [...document.querySelectorAll('#main [data-upc]')].map(x => x.textContent).join('|') + '#' + document.querySelectorAll('#main [data-addl], #main .xbtn').length); }          // Studio 3.0: one page per menu entry
  ok(adds.policies === '+ Add policy schedule…#0' && adds['review:new'] === '+ Add FNA quote…|+ Add shortfall quote…|+ Add reduced quote…|+ Add comparative quote…#0' && adds['review:servicing'] === '+ Add quote…#0' && /#0$/.test(adds['review:goals']) && adds['review:goals'].split('#')[0].length > 0, '5. a "+ Add ..." button ends every page and no page has a line button or an x: ' + JSON.stringify(adds));
  ok(await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); return document.querySelectorAll('#main table.lines .xbtn, #main table.lines thead th:empty').length === 0; }), '5. the policies\' lines have no remove column');
  await p.evaluate(() => OV.app.ingest([new File(['%PDF-1.4 READ:nobody'], 'Nobody Policy Schedule.pdf', { type: 'application/pdf' })], { block: 'policies' })); await p.waitForTimeout(900);
  const nb = await p.evaluate(() => { const it = OV.app.state.blocks.policies.items.filter(i => i.notInFF)[0]; return it ? { ins: it.insurer, no: it.policyNo, ffKey: it.ffKey, mark: [...document.querySelectorAll('#main .rednote')].map(e => e.textContent).join('|'), count: OV.app.state.blocks.policies.items.length } : null; });
  ok(nb && nb.ins === 'Nobody Assurance' && nb.no === 'Z-9' && nb.ffKey === null && /Not in the Fact Find - add it there too/.test(nb.mark), '5. a schedule the Fact Find does not list is added to Current personal risk policies and marked in red "Not in the Fact Find - add it there too": ' + JSON.stringify(nb));
  await p.screenshot({ path: out + '/r20-policies.png', fullPage: true });

  /* ---- 6. the PDF: the same four headings ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/r20-overview.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), pg = id => ids.indexOf(id) + 1;
  const text = n => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();
  ok(ids.indexOf('servicing') > ids.indexOf('needs') && ids.indexOf('servicing') < ids.indexOf('newq') && ids.filter(x => x === 'servicing').length === 1, '6. the PDF has ONE Servicing quotes page (Studio 3.0: the menu\'s pages), between Needs & shortfall and New policy quotes: ' + ids.join(','));
  const t1 = text(pg('servicing')).replace(/\s+/g, ' '), t1i = t1.slice(t1.indexOf('Straight increase CP 123456789'), t1.indexOf('Straight reduction CP 987654321'));
  ok(/Where you are now/.test(t1) && /This review/.test(t1) && /7\. Servicing quotes/.test(t1) && /BrightRock 900100200/.test(t1), '6. every page carries the headings over its tabs; the servicing quotes are grouped under their policy');
  /* Studio 3.10.2: BrightRock premiums read from a schedule or a quote include the R20.00 policy fee (1,000 -> 1,020; 650.50 -> 670.50; 1,450 -> 1,470); the difference stays +R450 */
  ok(t1i.length > 0 && /On BrightRock 900100200/.test(t1i) && /Compared with what you have now/.test(t1i) && /R1,020/.test(t1i) && /R1,470/.test(t1i) && /\+R450/.test(t1i) && /What changes/.test(t1i) && /Adds debt Car finance R300,000/.test(t1i), '6. the straight increase in the PDF names its policy, compares with that policy (R1,000, R1,450, +R450) and says what changes');
  ok(/Reason: A car loan added to the policy/.test(t1i), '6. the PDF prints the servicing quote\'s reason (as 2.9 did; the Presentation says Why:)');
  cp.execFileSync('pdftoppm', ['-r', '70', '-f', String(pg('servicing')), '-l', String(pg('servicing')), '-png', file, out + '/r20-pdf-servicing']);

  /* ---- 7. the Presentation ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(250);
  const P = await p.evaluate(() => ({ heads: [...document.querySelectorAll('#pTabs .ptgh')].map(e => e.textContent), tabs: [...document.querySelectorAll('#pTabs .ptab')].map(t => t.textContent + ':' + (t.disabled ? 'off' : 'on')).join('|') }));
  ok(/^Where you are now\|This review/.test(P.heads.join('|')) && /Servicing quotes:on/.test(P.tabs) && P.tabs.indexOf('Servicing') < P.tabs.indexOf('New policy quotes')          /* Studio 3.9.2: always "Servicing quotes" */, '7. the tabs follow the menu (Studio 3.0), the servicing tab among them: ' + P.heads.join(' | ') + ' // ' + P.tabs);
  await p.evaluate(() => OV.present.go('svIncrease')); await p.waitForTimeout(200);
  const V = await p.evaluate(() => ({ title: document.querySelector('#pSlide h2.ptitle').textContent, chips: [...document.querySelectorAll('#pSlide .pchips.blk .pchip')].map(x => x.textContent), sw: (e => e ? e.textContent.replace(/\s+/g, ' ').trim() : '')(document.querySelector('#pSlide .svsw')), swBtns: document.querySelectorAll('#pSlide .svsw [data-act=svgo]').length, svN: OV.pres.TABS.filter(t => t.id === 'servicing')[0].blocks.filter(id => OV.pres.blockOn(OV.app.state, id)).reduce((n, id) => n + OV.calc.shownQuotes(OV.app.state, id).length, 0), tab: document.querySelector('#pTabs .ptab.on').textContent, subs: [...document.querySelectorAll('#pSlide .psub')].map(x => x.textContent), repl: !!document.querySelector('#pSlide .replv, #pSlide [data-act=repl]') }));
  ok(V.title === 'Servicing quotes' && V.tab === 'Servicing quotes' && V.chips.length === 0 && V.svN > 1 && V.sw === '‹1 of ' + V.svN + '›' && V.swBtns === 1, '7. (Studio 3.8, Paul, item 1: the servicing tab never holds the servicing FNA) the Presentation shows the straight increase under the Servicing quotes tab; Studio 3.9.2: the kind chips are one compact "‹ 1 of n ›" selector over every servicing quote: ' + JSON.stringify(V));
  ok(V.subs.includes('The quote') && V.subs.includes('Compared with what you have now') && !V.subs.some(x => /What changes on your policy/.test(x)), '7. its sub-tabs (the old "What changes on your policy" is now "Compared with what you have now"): ' + V.subs.join(' | '));
  const TQ = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));          // Studio 3.0 (spec 8): the policy and the reason are on the quote's own sub-tab, under its heading
  ok(/changes BrightRock policy 900100200/.test(TQ) && !/On BrightRock 900100200/.test(TQ) && /Why: A car loan added to the policy/.test(TQ), '7. the quote sub-tab says which policy it is on (Studio 3.9.2: in the heading card\'s meta line, no separate On line) and why');
  await p.evaluate(() => OV.present.applyMoves([{ sub: 'cmpr' }])); await p.waitForTimeout(200);
  const T = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
  /* Studio 3.10.2: BrightRock premiums read from a schedule or a quote include the R20.00 policy fee (1,000 -> 1,020; 650.50 -> 670.50; 1,450 -> 1,470); the difference stays +R450 */
  ok(/R1,020\.00/.test(T) && /R1,470\.00/.test(T) && /\+R450\.00/.test(T) && /What changes/.test(T) && /Changes household needs: life cover from R500,000\.00 to R700,000\.00/.test(T) && /Adds debt Car finance R300,000\.00/.test(T) && !/will be replaced/.test(T), '7. "Compared with what you have now": the comparison with the one policy, and what changes: ' + T.slice(T.indexOf('Compared'), T.indexOf('Compared') + 700));
  await p.screenshot({ path: out + '/r20-present.png' });
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(250);
  const sc = await p.evaluate(() => { const m = /scale\(([\d.]+)\)/.exec(document.querySelector('#pSlide').style.transform); return m ? +m[1] : 0; });
  ok(sc >= 0.5, '7. the servicing page is drawn at a readable size at 1280x720 (scale ' + sc + ')');
  await p.screenshot({ path: out + '/r20-present-1280.png' });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
