/* Client Overview Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08; contract revision ooo): THE REASON FOR A LOADING, hunted for on Load. Driven through the REAL "Load from client folder" over a REAL folder tree in the
   browser's private file system (as t-overview-studio31028.js), for the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every name, number and wording invented):
   A. her CURRENT POLICY (issued from CP 121900002, a 25% severe illness loading on its schedule): the reason sits in '<policy folder> \ Counter Offer Letter \ 2021 \ BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml' in FREE
      words (an exclusion removed, the severe illness loaded instead): read by the keyed reading of the e-mail's TEXT; an OLDER year's e-mail (2019) with another reason never wins; amber on the Studio with Reason checked;
      not on the PDF or the Presentation until ticked, then on both;
   B. her servicing shortfall quote CP 130000001 (an exclusion on its own terms page): the reason in BrightRock's own wording ('Our decision is based on the information we received -') in a Comparative Quotes folder: read on this
      computer, its text never sent;
   C. her servicing reduced quote CP 130000002 (a loading on its own terms page), no e-mail anywhere: ONE amber Studio check 'Reason for the loading not found - save the BrightRock e-mail in the policy's Counter Offer Letter folder.'
   Every check of A-C fails on 3.10.40. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(pages) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [' + pages.map((_, i) => (4 + i * 2) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((t, i) => { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + i * 2) + ' 0 R >>'); const c = 'BT /F1 14 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream'); });
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const POLDIR = 'BR Personal Covers - ' + LV.POLICY;
const FREE_NAME = 'BR Underwriting reason - 121900002 - 02.03.21 (L Voss).eml', OLD_NAME = 'BR Underwriting reason - 121900002 - 10.06.19 (L Voss).eml', BR_NAME = 'BR Underwriting reason - ' + LV.CP.shortfall + ' - 25.11.26 (L Voss).eml';
const FREE = 'Subject: Re: Counter-offer for L Voss (Cover Proposal: 121700001 121900002)\r\nFrom: Underwriting Team <uw@example.invalid>\r\nDate: Tue, 2 Mar 2021 10:00:00 +0200\r\nContent-Type: text/plain\r\n\r\nHi, we took the spine exclusion off and loaded the severe illness cover by 25% instead, because of the back operation.\r\n';
const OLD = 'Subject: Re: Counter-offer for L Voss (Cover Proposal: 121700001 121900002)\r\nFrom: Underwriting Team <uw@example.invalid>\r\nDate: Mon, 10 Jun 2019 10:00:00 +0200\r\nContent-Type: text/plain\r\n\r\nOLDMAIL an older reason that must never win.\r\n';
const BRW = 'Subject: Counter-offer (Cover Proposal: ' + LV.CP.shortfall + ')\r\nFrom: BrightRock Underwriting <uw@example.invalid>\r\nDate: Wed, 25 Nov 2026 09:00:00 +0200\r\nContent-Type: text/plain\r\n\r\nOur decision is based on the information we received - a knee condition noted at the medical.\r\n\r\nHere\'s a summary of the terms we offered\r\n';
const TREE = {
  NB: { 'Voss, Lena': { '1. Overview': {}, '2. Fact Find': {}, '3. Quotes': {}, '6. Policy Schedules': {},
    [POLDIR]: { [POLDIR + ' - Policy Schedule - 01.03.26.pdf']: pdf(['POLICYSCHEDDOC ' + LV.POLICY]),
      'Counter Offer Letter': { '2021': { [FREE_NAME]: FREE }, '2019': { [OLD_NAME]: OLD } },
      'Comparative Quotes': { '2026 - Review': { [BR_NAME]: BRW } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'Z - Files': {} }
};
const FREE_REASON = 'The spine exclusion was taken off and the severe illness cover loaded by 25% instead, because of the back operation.';
/* the saved overview: the policy issued from CP 121900002 with its 25% severe illness loading; the shortfall quote with an exclusion, the reduced quote with a loading, both on their own terms pages */
const s0 = LV.build(OVn), pol = s0.blocks.policies.items[0];
pol.quoteNo = '121900002';
pol.terms = { loadings: [{ pct: 25, need: 'dread', column: 'recover', pillar: 'sev', st: 'confirmed' }], exclusions: [], src: { kind: 'schedule', file: POLDIR + ' - Policy Schedule - 01.03.26.pdf', date: '01/03/2026' } };
pol.termsCheck = { status: 'printed', file: POLDIR + ' - Policy Schedule - 01.03.26.pdf', pages: [], date: '01/03/2026' };
const qs = calc.allQuotes(s0), qShort = qs.filter(q => q.number === LV.CP.shortfall)[0], qRed = qs.filter(q => q.number === LV.CP.reduced)[0];
qShort.printedTerms = { status: 'printed', loadings: [], exclusions: [{ no: '3', what: 'Any condition of the knee.', benefit: 'Lump sum disability', applies: [] }], file: 'shortfall.pdf', pages: [] };
qRed.printedTerms = { status: 'printed', loadings: [{ pct: 50, need: 'needs', column: 'permanent', pillar: 'lsd' }], exclusions: [], file: 'reduced.pdf', pages: [] };
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = ({ reason }) => {
    window.__api = []; window.__mail = [];
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c = body.messages[0].content, last = c[c.length - 1]; let answer = {};
      if (c[0].source && c[0].source.data) window.__api.push(atob(c[0].source.data));
      else if (last && last.text && last.text.indexOf('THE E-MAIL') >= 0 && last.text.indexOf('any wording') >= 0) { window.__mail.push(last.text); if (last.text.indexOf('spine exclusion off') >= 0) answer = { subject: 'Re: Counter-offer for L Voss (Cover Proposal: 121700001 121900002)', from: 'Underwriting Team', date: '02/03/2021', numbers: ['121700001', '121900002'], reason: reason, kind: 'medical' }; else if (last.text.indexOf('OLDMAIL') >= 0) answer = { numbers: ['121900002'], reason: 'an older reason that must never win', date: '10/06/2019' }; }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
    };
    let fo; const FFo = {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(x) {
      fo = x;
      x.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); return true; };
      x.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } });
    window.FF = FFo;
  };
  const wireOn = pg => pg.evaluate(async () => { const root = await navigator.storage.getDirectory(); window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') }; });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, { reason: FREE_REASON });
  await require('./answer-type.js')(ctx);
  const errs = [];
  try {
    const rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
    await rp.evaluate(async spec => {
      const root = await navigator.storage.getDirectory();
      for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
      async function mk(d, s) { for (const [n, x] of Object.entries(s)) { if (typeof x === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(x); await w.close(); } else await mk(await d.getDirectoryHandle(n, { create: true }), x); } }
      await mk(root, spec);
    }, TREE);
    await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
    await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250);
    await rp.fill('dialog.fdlg [data-key="A"] [data-path]', 'C:\\Users\\tester\\Company\\New Business'); await rp.fill('dialog.fdlg [data-key="B"] [data-path]', 'C:\\Users\\tester\\Company\\Client Files');
    await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);

    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll());
    const waitDone = () => p.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });

    /* ---- the REAL Load from client folder ---- */
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 });
    await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForFunction(() => { const s = OV.app.state, it = s.blocks.policies.items[0]; return !!(it.terms && it.terms.reason) || (s.guardFix || []).some(x => x.kind === 'noreason'); }, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(800);
    const S = await p.evaluate(nums => { const s = OV.app.state, it = s.blocks.policies.items[0], all = OV.calc.rawAll(s), q = n => all.filter(x => x.number === n && !x.counterOf)[0];
      return { pol: it.terms && it.terms.reason, sh: q(nums.sh).terms && q(nums.sh).terms.reason, red: q(nums.red).terms && q(nums.red).terms.reason, mail: window.__mail.slice(), log: OV.app.lastLog().map(x => x.msg),
        probs: OV.check.run(s).problems.filter(x => x.id === 'guard.noreason').map(x => x.message) }; }, { sh: LV.CP.shortfall, red: LV.CP.reduced });
    ok(S.pol && S.pol.text === FREE_REASON, 'A. the policy\'s reason from the free-word e-mail in its Counter Offer Letter \\ 2021 folder: ' + JSON.stringify(S.pol && S.pol.text));
    ok(S.pol && S.pol.st === 'verify' && S.pol.src && S.pol.src.kind === 'uwemail' && S.pol.src.file === FREE_NAME && S.pol.src.sender === 'Underwriting Team' && S.pol.src.date === '02/03/2021', 'A. amber (verify) with its file, sender and date: ' + JSON.stringify(S.pol && S.pol.src));
    ok(S.mail.some(t => t.indexOf('spine exclusion off') >= 0), 'A. the free-word e-mail was sent to the reading as TEXT (any wording)');
    ok(!S.mail.some(t => t.indexOf('OLDMAIL') >= 0) && !/older reason/.test(JSON.stringify(S.pol)), 'A. the older year\'s (2019) e-mail never wins: the newest year is read first');
    ok(S.sh && S.sh.text === 'a knee condition noted at the medical.' && S.sh.src && S.sh.src.file === BR_NAME, 'B. the shortfall quote\'s reason from BrightRock\'s own wording in the Comparative Quotes folder: ' + JSON.stringify(S.sh));
    ok(!S.mail.some(t => t.indexOf('knee condition') >= 0), 'B. BrightRock\'s own wording is read on this computer: its text is never sent');
    ok(!S.red, 'C. no e-mail for the reduced quote: no reason is made up');
    ok(S.probs.length === 1 && /Servicing reduced/i.test(S.probs[0]) && /Reason for the loading not found - save the BrightRock e-mail in the policy\u2019s Counter Offer Letter folder\./.test(S.probs[0]), 'C. ONE amber Studio check for it: ' + JSON.stringify(S.probs));
    ok(S.log.some(t => t.indexOf(FREE_NAME) >= 0 && /amber until you tick Reason checked/.test(t)), 'A. the Load\'s list names the e-mail read');

    /* ---- the Studio: amber with Reason checked; the PDF and the Presentation only once ticked ---- */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    const st1 = await p.evaluate(id => { const e = document.querySelector('[data-reason-of="' + id + '"]'); return e ? { t: e.textContent.replace(/\s+/g, ' '), amber: e.classList.contains('tocheck'), btn: !!e.querySelector('[data-reasonok]') } : null; }, await p.evaluate(() => OV.app.state.blocks.policies.items[0].id));
    ok(st1 && st1.amber && st1.btn && st1.t.indexOf('back operation') >= 0 && /underwriter.s e-mail, 02\/03\/2021/.test(st1.t), 'Studio: the reason under the policy\'s loadings, amber, with Reason checked and its source: ' + JSON.stringify(st1));
    const pdfText = () => p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const termsView = async () => { const id = await p.evaluate(() => OV.app.state.blocks.policies.items[0].id); return p.evaluate(async id => { OV.present.open(); OV.present.go('policies', undefined, 0); await new Promise(z => setTimeout(z, 500)); const bt = [...document.querySelectorAll('[data-act="tview"]')].filter(x => x.getAttribute('data-k') === id)[0]; if (!bt) { const dbg = OV.present.ps.tab + ' / ' + (document.querySelector('#pSlide')||{}).innerText.slice(0,600) + ' / ' + [...document.querySelectorAll('[data-act="tview"]')].map(x => x.getAttribute('data-k')).join(','); OV.present.close(); return 'NOBUTTON ' + dbg; } bt.click(); await new Promise(z => setTimeout(z, 300)); const v = document.querySelector('.termsov'); const t = v ? v.textContent.replace(/\s+/g, ' ') : ''; const c = v && v.querySelector('[data-tvclose]'); if (c) c.click(); OV.present.close(); return t; }, id); };
    let pd = await pdfText(), tv = await termsView();
    ok(pd.indexOf('back operation') < 0, 'PDF: the unticked reason is not printed');
    ok(tv && tv.indexOf('NOBUTTON') < 0 && tv.indexOf('Loadings') >= 0 && tv.indexOf('back operation') < 0, 'Presentation: the unticked reason is not in the Loadings and exclusions of this policy box: ' + String(tv).slice(0, 160));
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    await p.click('[data-reasonok]'); await p.waitForTimeout(400);
    const R2 = await p.evaluate(() => OV.app.state.blocks.policies.items[0].terms.reason);
    ok(R2.st === 'confirmed' && R2.by === 'person', 'Reason checked ticks it');
    pd = await pdfText(); tv = await termsView();
    ok(pd.indexOf('Reason: ' + FREE_REASON.slice(0, 30)) >= 0 || pd.indexOf('back operation') >= 0, 'PDF: the ticked reason is printed in the policy\'s terms block');
    ok(tv && /Reason/.test(tv) && tv.indexOf('back operation') >= 0, 'Presentation: the ticked reason is in the Loadings and exclusions of this policy box: ' + String(tv).slice(0, 200));
    /* ---- a second Load keeps the ticked reason (rule 24: Paul's ticks are kept) ---- */
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 }); await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForTimeout(2500);
    const R3 = await p.evaluate(() => OV.app.state.blocks.policies.items[0].terms.reason);
    ok(R3 && R3.st === 'confirmed' && R3.text === FREE_REASON, 'a second Load keeps the ticked reason');
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
