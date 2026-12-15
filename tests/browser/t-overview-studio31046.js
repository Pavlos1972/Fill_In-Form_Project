/* Client Overview Studio 3.10.46 (the Fix Skills chat, Paul's yes, after its real-folder retest of 3.10.45; invented clients only). (1) Every ticked quote is read, or the Load says why: two servicing reduced quotes of one
   policy (17/11 R2,000.00 and 18/11 R2,500.00) with their pay-out guides are both loaded; when the page stops on one file the Load goes on with the next, and the file is named in the load messages and in Checks
   (guard.notread). (2) A claim payment file read by an older Load is listed 'claim payment, not a policy' and NOT ticked. (3) Opening another client's overview drops the previous client's linked Fact Find and links
   this client's own. Each check fails on 3.10.45. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(t) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); const c = 'BT /F1 26 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const one = t => pdf('READ:' + t);
const FFN = (f, s, d) => 'Fact Find (Audio to Text) - ' + d + ' - (' + f + ' ' + s + ').json';
const v = x => ({ v: x });
const ffOf = (f, s, pol) => JSON.stringify({ app: 'wr-fact-find', schema: '5.5', f: { fname: v(f), sname: v(s), net: v('R 60 000.00'), ip_age: v('65'), date: v('10/11/2026') },
  l: { kids: [], debts: [], risk: [{ d: { prov: 'BrightRock', pol: pol, spend: 'R 3 000.00', broker: 'Paul K' } }, { d: { prov: 'Liberty', desc: 'Income Disability Payment', broker: 'Paul K' } }], grp: [], ret_pp: [], ret_ra: [], inv: [] } });
const TREE = {
  NB: {
    'Test, Rex': {
      '1. Overview': {}, '2. Fact Find': { [FFN('Rex', 'Test', '10.11.26')]: ffOf('Rex', 'Test', '900100300') }, '6. Policy Schedules': {}, '3. Quotes': {},
      'Liberty Lifestyle Protector - 445566778': { 'Policy Schedules': { '2026': { 'Lib ICB Payments - 445566778 - 01.10.26 - (R Test).pdf': one('claim') } } },
      'BR Personal Covers - 900100300': {
        'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('sched') } },
        'Comparative Quotes': { '2026': {
          'BR Reduced Quote - 120000001 - R2000.00 - 17.11.26 - (R Test).pdf': one('red1'),
          'BR CMPO - 120000001 - R2000.00 - 17.11.26 - (R Test).pdf': one('cmpo1'),
          'BR Reduced Quote - 120000002 - R2500.00 - 18.11.26 - (R Test).pdf': one('red2'),
          'BR CMPO - 120000002 - R2500.00 - 18.11.26 - (R Test).pdf': one('cmpo2') } } } },
    'Test, Ann': { '1. Overview': {}, '2. Fact Find': { [FFN('Ann', 'Test', '09.11.26')]: ffOf('Ann', 'Test', '900100400') } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'T - Files': {} }
};
const L = (type, lump, monthly, o) => Object.assign({ type, life: { lump, monthly }, abi: type === 'household' ? 5 : 0 }, o || {});
const base = (no, d, prem, lines) => ({ insurer: 'BrightRock', number: no, date: d, rates: 'Non-smoker rates', aci: 10, premium: prem, lines });
const READS = {
  sched: { insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100300', doc: '01/06/2026', premium: 3000, aci: 10, lines: [L('household', 900000, 0)] },
  red1: base('120000001', '17/11/2026', 2000, [L('household', 500000, 0)]),
  red2: base('120000002', '18/11/2026', 2500, [L('household', 700000, 0)]),
  cmpo1: { number: '120000001', activationDate: '01/01/2027', rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }] },
  cmpo2: { number: '120000002', activationDate: '01/01/2027', rows: [{ key: 'total', today: 40000, projected: 90000, payoutDate: null }] },
  claim: { insurer: 'Liberty', product: 'Income Disability Payment', policyNo: '445566778' }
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
  const waitDone = pg => pg.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
  const text = (file, n) => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();

  const RED1 = 'BR Reduced Quote - 120000001 - R2000.00 - 17.11.26 - (R Test).pdf', CM1 = 'BR CMPO - 120000001 - R2000.00 - 17.11.26 - (R Test).pdf', CLAIM = 'Lib ICB Payments - 445566778 - 01.10.26 - (R Test).pdf';
  const list = () => p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), on: e.querySelector('input').checked })));
  const quotes = () => p.evaluate(() => { const s = OV.app.state, out = []; Object.keys(s.blocks).forEach(b => (s.blocks[b].quotes || []).forEach(q => { if (!q.removed) out.push({ b, n: q.number, cmp: q.cmp ? q.cmp.rows.length : 0 }); })); return out; });
  const checks = () => p.evaluate(() => OV.check.run(OV.app.state).problems.map(x => x.id + ' ' + x.message));
  const openOv = (s) => p.evaluate(j => OV.app.openText(j, 'Overview - ' + JSON.parse(j).header.fname + '.json', null), s);

  /* ---- 1. a first Load: both servicing reduced quotes of the policy, each with its own pay-out guide ---- */
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, ff, 'ff.json'); s.header.overviewDate = '20/11/2026'; OV.app.setState(s); OV.app.openAll(); }, ffOf('Rex', 'Test', '900100300'));
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  let L1 = await list();
  const r1 = L1.filter(x => x.t.indexOf(RED1) >= 0)[0], r2 = L1.filter(x => /120000002 - R2500/.test(x.t) && /Reduced Quote/.test(x.t))[0];
  ok(r1 && r1.on && r2 && r2.on, '1. both servicing reduced quotes of this review are ticked: ' + JSON.stringify([r1, r2]));
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  let Q = await quotes();
  ok(Q.filter(q => q.b === 'svReduced').length === 2 && Q.every(q => q.cmp === 1), '1. both quotes are loaded, each with its own pay-out guide: ' + JSON.stringify(Q));
  const saved = await p.evaluate(() => OV.store.toJSON(OV.app.state));

  /* ---- 2. the page stops on one quote (an error while reading it): the Load goes on, the file is named in the load messages and in Checks ---- */
  await p.evaluate(j => { const s = OV.store.fromJSON(typeof j === 'string' ? j : JSON.stringify(j)); Object.keys(s.blocks).forEach(b => { if (s.blocks[b].quotes) s.blocks[b].quotes = s.blocks[b].quotes.filter(q => q.number !== '120000001'); }); s.documents = s.documents.filter(d => !/120000001/.test(d.file)); OV.app.setState(s); OV.app.openAll();
    const D = OV.docs, real = D.applyQuote; window.__realApply = real; D.applyQuote = function (st, blk, data, name) { if (/120000001/.test(String(name))) throw new Error('test: a reading the page could not place'); return real.apply(this, arguments); }; }, saved);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  await p.click('dialog.fdlg [data-yes]'); let ended = true; await waitDone(p).catch(() => { ended = false; }); await p.waitForTimeout(1200);
  ok(ended, '2. the Load ends (no block is left reading) when the page stops on one file');
  Q = await quotes(); const LOG = await p.evaluate(() => OV.app.lastLog().map(x => x.msg)), C2 = await checks();
  ok(Q.some(q => q.n === '120000002' && q.cmp === 1), '2. the other quote is still loaded with its guide: ' + JSON.stringify(Q));
  ok(LOG.some(m => m.indexOf(RED1) >= 0 && /could not be loaded/.test(m)), '2. the load messages name the file the page stopped on and why: ' + LOG.filter(m => m.indexOf('120000001') >= 0).join(' | '));
  ok(C2.some(c => /^guard\.notread /.test(c) && c.indexOf(RED1) >= 0), '2. a Checks line names it (guard.notread): ' + C2.filter(c => /notread/.test(c)).join(' | '));
  ok(LOG.some(m => m.indexOf(CM1) >= 0), '2. its pay-out guide is not dropped silently either (a message names it): ' + LOG.filter(m => /CMPO - 120000001/.test(m)).join(' | '));
  await p.evaluate(() => { OV.docs.applyQuote = window.__realApply; });

  /* ---- 3. the claim payment file read by an older Load: listed, labelled and NOT ticked ---- */
  await p.evaluate(() => { OV.app.state.documents.push({ id: 'dclaim', file: 'Lib ICB Payments - 445566778 - 01.10.26 - (R Test).pdf', block: 'policies', how: 'read', at: '2026-12-14T08:00:00Z', reader: '3.10.38' }); });
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  L1 = await list(); const cl = L1.filter(x => x.t.indexOf(CLAIM) >= 0)[0];
  ok(cl && !cl.on && /claim payment, not a policy: not ticked/.test(cl.t), '3. the claim payment file read by an older Load is labelled and its box is NOT ticked: ' + JSON.stringify(cl));
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  Q = await quotes();
  ok(Q.filter(q => q.b === 'svReduced').length === 2, '3. that Load reads both reduced quotes again: ' + JSON.stringify(Q));

  /* ---- 4. a stale Fact Find link: client A opened and linked, then client B's overview opened in the same tab ---- */
  const A = await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, ff, 'ff.json'); return OV.store.toJSON(s); }, ffOf('Ann', 'Test', '900100400'));
  const B = await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, ff, 'ff.json'); return OV.store.toJSON(s); }, ffOf('Rex', 'Test', '900100300'));
  await openOv(A); await p.waitForTimeout(1500);
  const la = await p.evaluate(() => OV.app.linkedFactFind);
  ok(/\(Ann Test\)/.test(la), '4. client A\'s overview links A\'s own Fact Find: ' + la);
  await openOv(B); await p.waitForTimeout(1500);
  const lb = await p.evaluate(() => ({ h: OV.app.linkedFactFind, f: OV.app.state.factFind && OV.app.state.factFind.file }));
  ok(!/Ann/.test(lb.h) && /\(Rex Test\)/.test(lb.h), '4. opening client B\'s overview drops A\'s linked Fact Find and links B\'s own: ' + JSON.stringify(lb));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
