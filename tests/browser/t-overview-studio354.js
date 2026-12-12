/* Client Overview Studio 3.5.4 (Fix Skills chat, 3 December, Paul's GO 08:51): a REAL "Load from client folder" on the real page over a folder tree shaped like the real client's (INVENTED client "Marsh, Daniel", invented numbers):
   items 1 (broker differs), 2 (PDF contribution cell), 3 (a text-PDF guide 3.5.3 left "on file" is read again on Load, with no key, never called a scan), 4 (the servicing quote's death-related income portion from the newest overview's QUOTE block),
   5 (no bank carried from another debt; the overview's bank for that debt) and 6 (Presentation labels wrap in their cell). Screenshots s354-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
/* the state Paul had on 3.5.3, built in Node from the invented fixture: the servicing change (death-related R0 beside the lump sum, its new bond with no bank printed), the FNA whose guide was "on file but could not be read",
   the medical aid's broker (the Fact Find says Other broker, chosen; the statement names Valerie), the provident fund's statement contributions */
const st0 = DM.build(OVn); OVn.check.settleAll(st0);
{ const sv = OVn.calc.allQuotes(st0).filter(q => q.number === '120000002')[0]; sv.lines.filter(l => l.type === 'debt')[0].bank = '';
  const fna = OVn.calc.allQuotes(st0).filter(q => q.number === '110000001')[0]; fna.cmp = null; fna.cmpFile = "BrightRock - Daniel Marsh's change moment pay-out guide (proposal) - Cover Proposal number 110000001.pdf";
  st0.blocks.other.items.filter(i => i.key === 'medical')[0].docBroker = 'Valerie (Wealth Revolution)';
  sv.lines.filter(l => l.type === 'debt')[0].ip = { monthly: 32000 };          // its Instalment Protector: "To be ceded to the bank" in the Presentation (item 6)
  st0.blocks.group.items.filter(i => /provident/i.test(i.kind || ''))[0].contribWords = 'Statement: EE 0.00% ER 3.450%'; }
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(st0));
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

/* the client's folder, shaped like the real one (invented client, invented numbers): the NEWEST old overview (a PDF in 1. Overview/2025 and an undated .xlsx) holds a policy block, a SERVICING quote block
   ("PROPOSED PERSONAL COVER / BRIGHTROCK SERVICING 120000002 on 700000001") and an FNA block; the FNA's pay-out guide is a TEXT PDF in Comparative Quotes/2025 - Review, recorded by 3.5.3 as "on file" with no pay-out read. */
const TREE = {
  NB: { 'Marsh, Daniel': {
      '1. Overview': { '2025': { 'WR Overview - 01.12.25 - (Marsh, Daniel).pdf': one('ov25') }, '2023': { 'WR Overview - 01.06.23 - (Marsh, Daniel).pdf': one('ov23') } },
      '2. Fact Find': {},
      '6. Policy Schedules': {},
      'BR Personal Covers - 700000001': {
        'Comparative Quotes': {
          '2025 - Review': { "BrightRock - Daniel Marsh's change moment pay-out guide (proposal) - Cover Proposal number 110000001.pdf": guide('110000001', 'Daniel Marsh') },
          '2026 - Review': { 'BR Serv Increase - 120000002 - R6,120.00 - 05.11.26 - (D Marsh).pdf': one('sv') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'M - Files': {} }
};
const READS = {
  ov25: { date: '01/12/2025', blocks: [
    { kind: 'policy', number: '700000001', deathIncomePortion: 38500, debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 11500 }] },
    { kind: 'quote', number: '120000002', policyNo: '700000001', deathIncomePortion: 41000, debts: [{ name: 'House - Riverside', bank: 'Standard Bank', instalment: 32000 }] },
    { kind: 'fna', number: '110000001', deathIncomePortion: 48500 }] },
  ov23: { date: '01/06/2023', blocks: [{ kind: 'quote', number: '120000002', deathIncomePortion: 23023, debts: [{ name: 'House - Riverside', bank: 'Old Bank', instalment: 1 }] }] }
};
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

  /* the state Paul had on 3.5.3: his overview with the servicing change (death-related R0 beside the lump sum, its new bond with no bank printed), the FNA whose guide was "on file but could not be read", the medical aid's broker */
  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); window.__api = []; }, STATE);
  const before = await p.evaluate(() => { const s = OV.app.state, sv = OV.calc.allQuotes(s).filter(q => q.number === '120000002')[0]; const d = sv.lines.filter(l => l.type === 'death')[0], stand = d.via && /^from policy /.test(d.via['life.monthly'] || '') && OV.calc.isNum(d.life.monthly) ? d.life.monthly : 0; return { death: d.life.monthly, life: OV.calc.totals(sv).life.monthly - stand, unread: document.body.innerText }; });          // Studio 3.10.24 (item 3): before the overview is read, the policy's income portion stands in (the same death lump sum); the overview's own quote figure replaces it
  await p.evaluate(() => { OV.app.go('shortfall'); OV.app.openAll(); }); await p.waitForTimeout(250);
  const unreadTxt = await p.evaluate(() => (document.querySelector('#main .cmpunread') || {}).textContent || '');
  ok(/has not been read yet: press Load from client folder/.test(unreadTxt) && !/scan/i.test(unreadTxt), '3. before Load: the guide 3.5.3 left "on file" is NOT called a scan: ' + unreadTxt.slice(0, 160));
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
  const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(l => (l.querySelector('input').checked ? '[x] ' : '[ ] ') + l.textContent.replace(/\s+/g, ' ').slice(0, 90)));
  await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1000);
  const api = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, /Total for all your needs/.test(t) ? 'GUIDE' : 'other'])[1]));
  const A = await p.evaluate(() => {
    const s = OV.app.state, sv = OV.calc.allQuotes(s).filter(q => q.number === '120000002')[0], fna = OV.calc.allQuotes(s).filter(q => q.number === '110000001')[0];
    const d = sv.lines.filter(l => l.type === 'death')[0], riv = sv.lines.filter(l => l.type === 'debt')[0], med = s.blocks.other.items.filter(i => i.key === 'medical')[0];
    return { death: d.life.monthly, dsrc: d.oldsrc && d.oldsrc['life.monthly'] && d.oldsrc['life.monthly'].file, life: OV.calc.totals(sv).life.monthly, bank: riv.bank, bsrc: riv.oldsrc && riv.oldsrc.bank && riv.oldsrc.bank.file,
      fnaCmp: fna.cmp && fna.cmp.rows && fna.cmp.rows.length, fnaFile: fna.cmpFile || '', broker: OV.calc.brokerOf(med, 'medical'), checks: OV.check.run(s, { ran: true }).problems.filter(x => x.id === 'oldfig').map(x => x.message) };
  });
  ok(api.indexOf('ov25') >= 0 && api.indexOf('ov23') < 0, '4. the NEWEST overview (2025) is read, never the older one behind it: ' + api.join(','));
  ok(api.indexOf('GUIDE') < 0, '3. the guide is read on the page from its own text, with no key: nothing sent');
  ok(A.death === 41000 && /01\.12\.25/.test(A.dsrc || ''), '4. the servicing quote\'s death-related income portion (R0 beside R3,000,000) is filled from the overview\'s SERVICING quote block (R41,000, never the policy\'s R38,500): ' + JSON.stringify([A.death, A.dsrc]));
  ok(A.life === before.life + 41000, '4. the Total income protected under Life follows: ' + before.life + ' -> ' + A.life);
  ok(A.checks.some(m => /01\.12\.25/.test(m)), '4. one line in the Checks panel names the overview: ' + A.checks.join(' | '));
  ok(A.bank === 'Standard Bank' && /01\.12\.25/.test(A.bsrc || ''), '5. the new bond\'s bank comes from the overview\'s block for THAT debt (Standard Bank), never the Fact Find\'s other debt (Nedbank): ' + JSON.stringify([A.bank, A.bsrc]));
  ok(A.fnaCmp === 2 && !A.fnaFile, '3. Load read the FNA\'s guide again (Comparative Quotes/2025 - Review, a text PDF, no key): ' + A.fnaCmp + ' rows; listed: ' + listed.filter(x => /pay-out guide/.test(x)).join(' | '));
  ok(A.broker.st === 'unknown' && A.broker.text === 'Broker on record differs: Fact Find says Another broker, schedule says Wealth Revolution (Valerie)', '1. medical aid: the Fact Find and the statement disagree: amber, both named: ' + A.broker.text);

  /* ---- the screen ---- */
  await p.evaluate(() => { OV.app.go('svChange'); OV.app.openAll(); }); await p.waitForTimeout(300);
  const S = await p.evaluate(() => { const m = document.querySelector('#main'); return { txt: m.innerText + ' ' + [...m.querySelectorAll('input')].map(i => i.value).join(' '), nk: !!m.querySelector('.banknk') }; });
  ok(/R41,000/.test(S.txt) && !/Income portion p\.m\. needed/.test(S.txt), '4. on the screen: the servicing change shows R41,000, no "Income portion p.m. needed" left');
  await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr')].filter(t => /Death-related/.test(t.textContent))[0]; if (r) { r.scrollIntoView({ block: 'center' }); } }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s354-servicing-change.png' });
  await p.evaluate(() => { OV.app.go('shortfall'); OV.app.openAll(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const t = document.querySelector('#main table.cmp.guide'); if (t) t.closest('.ovw').previousElementSibling.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); }); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !!document.querySelector('#main table.cmp.guide') && !document.querySelector('#main .cmpunread')), '3. Needs & shortfall: the FNA\'s pay-out block is drawn, the "could not be read" line is gone');
  await p.screenshot({ path: out + '/s354-fna-payout.png' });
  await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(250);
  const O = await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr.pol')].filter(t => /Medical aid/.test(t.textContent))[0]; return r ? { txt: r.innerText, bk: (r.querySelector('[data-bk]') || {}).getAttribute && r.querySelector('[data-bk]').getAttribute('data-bk') } : null; });
  ok(O && O.bk === 'unknown' && /Broker on record differs/.test(O.txt) && !/broker Another broker/i.test(O.txt), '1. the medical aid row: an amber mark with the differs words, and no "broker Another broker" note beside it: ' + JSON.stringify(O));
  await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr.pol')].filter(t => /Medical aid/.test(t.textContent))[0]; if (r) { r.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); } }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s354-other.png' });

  /* ---- the PDF ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s354.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
  const ptxt = cp.execFileSync('pdftotext', ['-layout', fp, '-']).toString();
  ok(!/R p\.m\. - POI needed/.test(ptxt) && /POI needed/.test(ptxt) && /Statement shows:/.test(ptxt) && /employee 0\.00%/.test(ptxt) && /employer 3\.450%/.test(ptxt), '2. the PDF\'s Retirement funds cell: "POI needed" alone, the statement\'s percentages on their own labelled line');
  ok(/R41,000/.test(ptxt) && /Standard Bank/.test(ptxt) && /record differs/.test(ptxt), '1, 4, 5 in the PDF: R41,000, Standard Bank, the broker differs line');
  try { const pg = ptxt.split('\f').findIndex(t => /Statement shows/.test(t)) + 1; if (pg > 0) cp.execFileSync('pdftoppm', ['-png', '-r', '110', '-f', String(pg), '-l', String(pg), fp, out + '/s354-pdf-retire']); } catch (e) { }

  /* ---- the Presentation: the label wraps inside its own cell ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('svChange')); await p.waitForTimeout(400);
  const W = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#pSlide table td small').forEach(sm => { const td = sm.closest('td'), a = sm.getBoundingClientRect(), b = td.getBoundingClientRect(); if (a.width && (a.right > b.right + 1 || a.left < b.left - 1)) out.push(sm.textContent + ' ' + Math.round(a.right - b.right)); });
    const ced = [...document.querySelectorAll('#pSlide small.red')].filter(x => /ceded/.test(x.textContent)).length;
    return { spill: out, ced };
  });
  ok(W.ced >= 1 && !W.spill.length, '6. Presentation, Servicing change: "To be ceded to the bank" (' + W.ced + ') and every other label stay inside their own cell: ' + W.spill.join(' | '));
  await p.screenshot({ path: out + '/s354-pres-servicing.png' });
  const W2 = await p.evaluate(async () => { const bad = []; for (const id of ['policies', 'needs', 'retire', 'fna']) { OV.present.go(id); await new Promise(r => setTimeout(r, 250)); document.querySelectorAll('#pSlide table td small').forEach(sm => { const td = sm.closest('td'), a = sm.getBoundingClientRect(), b = td.getBoundingClientRect(); if (a.width && a.right > b.right + 1) bad.push(id + ': ' + sm.textContent); }); } return bad; });
  ok(!W2.length, '6. no label spills on the other Presentation tables: ' + W2.join(' | '));
  await p.click('#pBtnClose'); await p.waitForTimeout(200);
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
