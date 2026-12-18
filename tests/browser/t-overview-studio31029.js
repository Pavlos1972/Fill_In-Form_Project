/* Client Overview Studio 3.10.29 (Paul's GO 12/12 22:44, relayed by the Fix Skills chat), over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every name and number invented):
   A. signed servicing quote CP 130000001 (R5,000.00) + its counter offer CP 130000006 with a 12% loading (R5,600.00): the Studio, the PDF and the Presentation all show BOTH in full, the signed quote first, and under the COL the
      highlighted line "premium R5,000.00 -> R5,600.00, +R600.00, +12.0%" with the added loading by pillar (item 1, the 3.10.21 rule withdrawn; item 2);
   B. the REAL "Load from client folder" over a folder tree in the browser's private file system: the policy's Counter Offer Letter \ 2026 folder holds the letter, the COL quote and a "BR Reduced COL Quote": the Reduced COL is read
      into the same chain (reducedFrom = the COL, contract iii), shown as a THIRD full card with the cover difference table directly below it (reductions marked there only), one decision for the whole chain; the PDF and the
      Presentation print the three quotes and the table (item 3). Every check fails on 3.10.28. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const F = require(path.resolve(dir) + '/js/folders.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(pages) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [' + pages.map((_, i) => (4 + i * 2) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((t, i) => { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + i * 2) + ' 0 R >>'); const c = 'BT /F1 14 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream'); });
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const POLDIR = 'BR Personal Covers - ' + LV.POLICY, REL = [POLDIR, 'Counter Offer Letter', '2026'];
const LETTER_NAME = 'BR COL - ' + LV.CP.shortfall + ' 130000006 - (L Voss).pdf', QUOTE_NAME = 'BR COL Quote - 130000006 - R5600.00 - 05.12.26 - (L Voss).pdf', RED_NAME = 'BR Reduced COL Quote - 130000008 - R4800.00 - 08.12.26 - (L Voss).pdf';
const LETTER = { originalNumber: LV.CP.shortfall, revisedNumber: '130000006', origPremium: 5000, revPremium: 5600, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 12, exclusions: [] }], exclusions: [] };
const reducedLines = () => { const l = LV.quoteLines(); l[0].life = { lump: 700000, monthly: 5000 }; l[0].ip = { monthly: 24000 }; return l; };
const COLQ = { insurer: 'BrightRock', number: '130000006', date: '05/12/2026', premium: 5600, lines: LV.quoteLines() }, REDQ = { insurer: 'BrightRock', number: '130000008', date: '08/12/2026', premium: 4800, lines: reducedLines() };
const LINE_TEXT = 'Compared with the signed quote CP ' + LV.CP.shortfall + ': premium R5,000.00 → R5,600.00, +R600.00, +12.0%. Added: Income protector: a 12% loading.';
/* A: the saved overview with the signed quote and its COL, built as the page builds it */
function base() { const s = LV.build(OVn), sv = calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0]; sv.premium = 5000; sv.status = 'accepted'; sv.uw = 'loadings'; sv.signedDate = '20/11/2026'; return { s, sv }; }
const A = base(); { docs.applyCounterLetter(A.s, A.sv, LETTER, LETTER_NAME); docs.applyQuote(A.s, 'svShortfall', COLQ, QUOTE_NAME, { counterOf: A.sv.id, onPolicy: A.sv.onPolicy }); check.settleAll(A.s); }
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const STATE_A = json(A.s), STATE_B = json(base().s);
const TREE = {
  NB: { 'Voss, Lena': { '1. Overview': {}, '2. Fact Find': {}, '3. Quotes': {}, '6. Policy Schedules': {},
    [POLDIR]: { [POLDIR + ' - Policy Schedule - 01.03.26.pdf']: pdf(['POLICYSCHEDDOC ' + LV.POLICY]), 'Counter Offer Letter': { '2026': { [LETTER_NAME]: pdf(['COLLETTERDOC 130000006']), [QUOTE_NAME]: pdf(['COLQUOTEDOC 130000006']), [RED_NAME]: pdf(['REDQUOTEDOC 130000008']) } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'Z - Files': {} }
};
const READ = { COLLETTERDOC: LETTER, COLQUOTEDOC: COLQ, REDQUOTEDOC: REDQ };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = ({ read: READ_ARG }) => {
    window.__api = []; window.__read = READ_ARG;
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let answer = {};
      if (c0.source && c0.source.data) { const text = atob(c0.source.data); window.__api.push(text); const k = Object.keys(window.__read).filter(x => text.indexOf(x) >= 0)[0]; answer = k ? window.__read[k] : {}; }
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, { read: READ });
  await require('./answer-type.js')(ctx);
  const errs = [];
  /* the three outputs of the page as it stands */
  const studio = pg => pg.evaluate(() => { OV.app.go('review:servicing'); const box = el => el ? el.getBoundingClientRect() : null;
    const cards = [...document.querySelectorAll('#main .signedpair > article.qcard')].map(a => ({ top: box(a).top, h: box(a).height, text: a.innerText.replace(/\s+/g, ' '), badge: ((a.querySelector('.statusbadge') || {}).textContent || '').trim(), dec: !!a.querySelector('.decision select'), one: !!a.querySelector('[data-onedec]') }));
    const line = document.querySelector('#main .signedpair .colline'), tab = document.querySelector('#main .signedpair .redtab');
    return { cards, line: line ? { top: box(line).top, text: line.textContent, bg: getComputedStyle(line).backgroundColor } : null,
      tab: tab ? { top: box(tab).top, rows: [...tab.querySelectorAll('tbody tr')].map(r => ({ t: r.innerText.replace(/\s+/g, ' ').trim(), less: r.classList.contains('less'), hi: [...r.querySelectorAll('td.lessv')].map(c => getComputedStyle(c).backgroundColor) })) } : null }; });
  const pdfText = pg => pg.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
  /* Studio 3.10.40 (Paul 14/12 12:38): one Presentation tab per quote of the chain; each tab is read in turn (its quote, the premium line, and the Cover difference sub-tab) */
  const pres = pg => pg.evaluate(async () => { OV.present.open(); OV.present.go('svShortfall'); const w = () => new Promise(z => setTimeout(z, 400)); await w(); const sl = document.querySelector('#pSlide') || document.querySelector('#pres');
    const r = { chain: [], line: '', tab: [], tabs: [...sl.querySelectorAll('[data-svtab]')].map(x => x.textContent.trim()), text: '' };
    const ids = [...sl.querySelectorAll('[data-svtab]')].map(x => x.getAttribute('data-svtab')).filter(id => /^(Signed|Counter|Reduced counter|Reduced COL)/.test(sl.querySelector('[data-svtab="' + id + '"]').textContent.trim()));
    for (const id of ids) { sl.querySelector('[data-svtab="' + id + '"]').click(); await w();
      const qb = [...sl.querySelectorAll('.psubs .psub')].filter(x => x.textContent.trim() === 'The quote')[0]; if (qb && !qb.classList.contains('on')) { qb.click(); await w(); }
      [...sl.querySelectorAll('.pchain')].forEach(c => r.chain.push({ id: c.getAttribute('data-chain'), tab: r.chain.length, head: c.innerText.replace(/\s+/g, ' ').slice(0, 260) }));
      if (sl.querySelector('.pcolline')) r.line = sl.querySelector('.pcolline').textContent; r.text += sl.innerText;
      const cd = [...sl.querySelectorAll('.psubs .psub')].filter(x => x.textContent.trim() === 'Cover difference')[0];
      if (cd) { cd.click(); await w(); r.tab = [...sl.querySelectorAll('.predtab tbody tr')].map(x => ({ t: x.innerText.replace(/\s+/g, ' ').trim(), less: x.classList.contains('less') })); } }
    OV.present.close(); return r; });
  try {
    /* ---------- A: signed + COL with a 12% loading ---------- */
    const pa = await ctx.newPage(); pa.on('pageerror', e => errs.push(String(e))); pa.on('dialog', d => d.accept());
    await pa.goto(addr + 'overview.html'); await pa.waitForTimeout(900); if (await pa.$('#restoreDraft')) await pa.click('#restoreNew');
    await pa.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 12.12.26.json'), STATE_A); await pa.waitForTimeout(400); await pa.evaluate(() => OV.app.openAll()); await pa.waitForTimeout(300);
    const SA = await studio(pa);
    ok(SA.cards.length === 2 && /130000001/.test(SA.cards[0].text) && /130000006/.test(SA.cards[1].text) && SA.cards[0].top < SA.cards[1].top, 'A Studio: the signed quote card on top, the COL card below it: ' + SA.cards.map(c => c.text.slice(0, 80)).join(' || '));
    ok(!SA.line && /What changed from the signed quote/.test(SA.cards[1].text) && /R5,000\.00 → R5,600\.00/.test(SA.cards[1].text), 'A Studio: no amber Compared with the signed quote line under the COL (3.10.49 item 3); its What changed box carries the premium: ' + (SA.line && SA.line.text));
    const PA = await pdfText(pa);
    const iS = PA.indexOf('Servicing shortfall CP 130000001'), iC = PA.indexOf('130000006', iS), iL = PA.indexOf('Compared with the signed quote CP 130000001: premium R5,000.00 -> R5,600.00, +R600.00, +12.0%');
    ok(iS >= 0 && iC > iS, 'A PDF: the signed quote is printed in full, before the COL');
    ok(iL < 0 && /Premium: before R\s?5,000\.00 p\.m\./.test(PA), 'A PDF: no amber Compared with the signed quote block (3.10.49 item 3); the counter offer head keeps the premium before / after');
    const RA = await pres(pa);
    ok(RA.chain.length === 2 && RA.chain[0].tab < RA.chain[1].tab && /Signed/i.test(RA.chain[0].head) && /130000001/.test(RA.chain[0].head) && /130000006/.test(RA.chain[1].head), 'A Presentation: the signed quote in full first, the COL in the next tab (3.10.40): ' + JSON.stringify(RA.chain.map(c => c.head.slice(0, 90))));
    ok(!RA.line, 'A Presentation: no amber Compared with the signed quote line (3.10.49 item 3): ' + RA.line);
    ok(RA.tab.length === 0 && SA.tab === null, 'A: no difference table without a Reduced COL');

    /* ---------- B: the REAL Load, with a Reduced COL in the Counter Offer Letter folder ---------- */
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
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 12.12.26.json'), STATE_B); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll());
    const waitDone = () => p.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 });
    await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForTimeout(1500); await waitDone(); await p.waitForTimeout(800); await waitDone();
    const toast = await p.evaluate(() => document.querySelector('#toast').textContent);
    ok(!/Loading stopped/.test(toast), 'B: the Load did not stop: ' + toast.slice(0, 160));
    const SB0 = await p.evaluate(sh => { const all = OV.calc.rawAll(OV.app.state), root = all.filter(x => x.number === sh && !x.counterOf)[0], cs = all.filter(x => x.counterOf);
      return { counters: cs.map(x => ({ n: x.number, of: x.counterOf === root.id, from: x.reducedFrom ? (all.filter(y => y.id === x.reducedFrom)[0] || {}).number : null, prem: x.premium })), log: OV.app.lastLog().map(x => x.msg) }; }, LV.CP.shortfall);
    ok(SB0.counters.length === 2 && SB0.counters.every(c => c.of) && SB0.counters.some(c => c.n === '130000006' && !c.from) && SB0.counters.some(c => c.n === '130000008' && c.from === '130000006'), 'B Load: the COL and the Reduced COL are read into ONE chain on the signed quote (the Reduced COL names the COL): ' + JSON.stringify(SB0.counters));
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(300);
    const SB = await studio(p);
    ok(SB.cards.length === 3 && /130000001/.test(SB.cards[0].text) && /130000006/.test(SB.cards[1].text) && /130000008/.test(SB.cards[2].text) && SB.cards[0].top < SB.cards[1].top && SB.cards[1].top < SB.cards[2].top, 'B Studio: three full cards, signed, COL, Reduced COL: ' + SB.cards.map(c => c.badge).join(' | '));
    ok(!SB.line, 'B Studio: no amber Compared with the signed quote line between the COL and the Reduced COL (3.10.49 item 3)');
    ok(SB.tab && SB.tab.top > SB.cards[2].top + SB.cards[2].h - 2, 'B Studio: the cover difference table directly below the Reduced COL card');
    const hh = SB.tab ? SB.tab.rows.filter(r => /^Household needs Life cover/.test(r.t))[0] : null, ip = SB.tab ? SB.tab.rows.filter(r => /^Household needs Income protector/.test(r.t))[0] : null, prem = SB.tab ? SB.tab.rows.filter(r => /^Monthly premium/.test(r.t))[0] : null;
    ok(hh && /R900,000\.00 R900,000\.00 R700,000\.00/.test(hh.t) && hh.less && hh.hi.length === 1 && hh.hi[0] !== 'rgba(0, 0, 0, 0)', 'B Studio: life cover reduced R900,000.00 -> R700,000.00, highlighted: ' + JSON.stringify(hh));
    ok(ip && /R30,000\.00 ?p\.m\. R30,000\.00 ?p\.m\. R24,000\.00 ?p\.m\./.test(ip.t) && ip.less, 'B Studio: the income protector reduction: ' + JSON.stringify(ip));
    ok(SB.tab && SB.tab.rows.filter(r => r.less).length === 2, 'B Studio: only the reductions are highlighted');
    ok(prem && /R5,000\.00 R5,600\.00 R4,800\.00/.test(prem.t), 'B Studio: the premium row signed vs COL vs Reduced COL: ' + (prem && prem.t));
    ok(SB.cards[1].one && !SB.cards[1].dec && SB.cards[2].dec && /Replaced by reduced counter offer CP 130000008/.test(SB.cards[1].badge) && /Reduced counter offer \u00b7 Pending client decision/.test(SB.cards[2].badge), 'B Studio: one decision for the whole chain (on the Reduced COL): ' + SB.cards.map(c => [c.badge, c.dec, c.one].join('/')).join(' | '));
    const PB = await pdfText(p);
    const j1 = PB.indexOf('Servicing shortfall CP 130000001'), j2 = PB.indexOf('130000006', j1), j3 = PB.indexOf('130000008', j2), jT = PB.indexOf('Cover difference: signed quote, counter offer and reduced counter offer');
    ok(j1 >= 0 && j2 > j1 && j3 > j2 && jT > j3, 'B PDF: signed, COL, Reduced COL, then the difference table: ' + [j1, j2, j3, jT].join(','));
    ok(/R700,000\.00/.test(PB.slice(jT)) && /R4,800\.00/.test(PB.slice(jT)), 'B PDF: the table prints the reduced cover and the premiums');
    const RB = await pres(p);
    ok(RB.chain.length === 3 && /130000001/.test(RB.chain[0].head) && /130000006/.test(RB.chain[1].head) && /130000008/.test(RB.chain[2].head), 'B Presentation: three quotes, one tab each, in order (3.10.40): ' + JSON.stringify(RB.chain.map(c => c.head.slice(0, 70))));
    ok(RB.tab.some(r => /^Household needs Life cover/.test(r.t) && r.less) && RB.tab.some(r => /^Monthly premium/.test(r.t) && /R4,800\.00/.test(r.t)), 'B Presentation: the cover difference table with the reduction marked: ' + JSON.stringify(RB.tab.slice(0, 3)));
    /* one acceptance: the client signs the Reduced COL */
    const acc = await p.evaluate(() => { const s = OV.app.state, qs = s.blocks.svShortfall.quotes, i = qs.findIndex(q => q.number === '130000008'); OV.store.setStatus(s, 'blocks.svShortfall.quotes.' + i, 'accepted'); OV.check.settleAll(s);
      return { col: qs.filter(q => q.number === '130000006')[0].status, waits: OV.check.run(s, { ran: true }).problems.filter(x => x.id === 'counter.wait').length }; });
    ok(acc.col !== 'notaccepted' && acc.waits === 0, 'B: accepting the Reduced COL settles the chain (the COL is not declined, nothing waits): ' + JSON.stringify(acc));
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
