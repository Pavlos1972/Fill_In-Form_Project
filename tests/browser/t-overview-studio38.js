/* Client Overview Studio 3.8 (Paul's faults on 3.7, 04/12/2026 11:16, spec 20.16): a REAL "Load from client folder" on the real page over a folder tree shaped like the real client's FULL folder (INVENTED client
   "Voss, Lena", invented employers and numbers, tests/fixtures/lena-voss.js): an old employer's combined statement in the BrightRock policy folder's Policy Schedules/2023 never becomes a policy and is dropped (1, 2); the
   current employer's analysis, booklet and fund statement (3, 5); the headings (4); this review's overview read, figures only from the same CP number (6); the bank by the matched debt (7); no empty cell a source holds (8);
   the FNA only under Needs & shortfall (9); the PDF and the Presentation held to docs/OVERVIEW-CONTENT-STANDARD.md (10). Screenshots s38-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
/* Lena Voss's overview before Load: filled from her Fact Find (it still names her OLD employer) and her BrightRock policy; no servicing quote read yet */
const st0 = (() => { const s = LV.build(OVn); ['svShortfall', 'svReduced', 'svIncrease'].forEach(b => { s.blocks[b].quotes = []; }); OVn.check.settleAll(s); return s; })();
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

/* her folder (invented, the real one's shape): the old employer's combined statement inside the BrightRock policy folder's Policy Schedules/2023; the current employer's analysis, pension fund booklet and the administrator's
   statement in 6. Policy Schedules; a servicing FNA and three servicing quotes of this review with their guides; the 2025 overview (its only quote block is ANOTHER CP number) and the 2026 overview prepared for this review. */
const P = LV.POLICY, CP = LV.CP, QD = 'Comparative Quotes';
const TREE = {
  NB: { 'Voss, Lena': {
      '1. Overview': { '2026': { 'WR Overview - 04.12.26 - (Voss, Lena).pdf': one('ov26') }, '2025': { 'WR Overview - 20.11.25 - (Voss, Lena).pdf': one('ov25') } },
      '2. Fact Find': {},
      '6. Policy Schedules': { 'Group Risk Benefits Corvane Logistics - 15.10.26.pdf': one('analysis'), 'Corvane Pension Fund - member booklet 2026.pdf': one('booklet'), 'Alex Forbes Statement - 30.09.26 (L Voss).pdf': one('forbes') },
      ['BR Personal Covers - ' + P]: {
        'Policy Schedules': { '2023': { 'Brennan Mills Benefit Statement - 31.03.23.pdf': one('oldst') } },
        [QD]: { '2026 - Review': {
          ['BR Serv FNA - ' + CP.fna + ' - R3400.00 - 20.11.26 - (L Voss).pdf']: one('svfna'), ['BR CMPO - ' + CP.fna + '.pdf']: guide(CP.fna, 'Lena Voss'),
          ['BR Serv Shortfall - ' + CP.shortfall + ' - R2900.00 - 20.11.26 - (L Voss).pdf']: one('svsf'), ['BR CMPO - ' + CP.shortfall + '.pdf']: guide(CP.shortfall, 'Lena Voss'),
          ['BR Serv Reduced - ' + CP.reduced + ' - R2100.00 - 20.11.26 - (L Voss).pdf']: one('svred'), ['BR CMPO - ' + CP.reduced + '.pdf']: guide(CP.reduced, 'Lena Voss'),
          ['BR Serv Increase - ' + CP.increase + ' - R2600.00 - 20.11.26 - (L Voss).pdf']: one('svinc'), ['BR CMPO - ' + CP.increase + '.pdf']: guide(CP.increase, 'Lena Voss') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'V - Files': {} }
};
const QL = LV.quoteLines();
const q = (number, premium) => ({ insurer: 'BrightRock', number: number, date: '20/11/2026', premium: premium, servicing: true, lines: QL });
const READS = {
  ov25: LV.OVERVIEW_2025, ov26: LV.OVERVIEW_2026,
  oldst: Object.assign({ docKind: 'group benefit statement' }, LV.OLD_COMBINED), analysis: LV.ANALYSIS, booklet: LV.BOOKLET,
  forbes: { provider: 'Alexander Forbes', fundName: 'Corvane Pension Fund', employerName: 'Corvane Logistics', statementDate: '30/09/2026', value: 214000, policyNo: '990022' },
  svfna: q(CP.fna, 3400), svsf: q(CP.shortfall, 2900), svred: q(CP.reduced, 2100), svinc: q(CP.increase, 2600)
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, READS); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs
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

  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); window.__api = []; }, STATE);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
  const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(l => (l.querySelector('input').checked ? '[x] ' : '[ ] ') + l.textContent.replace(/\s+/g, ' ').slice(0, 300)));
  /* Paul ticks every document of her folder (the old statement too: it must still never become a policy or show) */
  await p.evaluate(() => { [...document.querySelectorAll('dialog.fdlg[open] .flist label input')].forEach(i => { if (!i.checked) { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); } }); });
  await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1500);
  const api = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, 'other'])[1]));
  const A = await p.evaluate(cp => {
    const s = OV.app.state, G = OV.calc.groupItems(s), r = G.filter(g => g.kind === 'risk'), f = G.filter(g => g.kind !== 'risk'), Q = n => OV.calc.allQuotes(s).filter(x => x.number === n)[0];
    const death = n => { const x = Q(n); const l = x && x.lines.filter(l2 => l2.type === 'death' && !l2.removed)[0]; return l ? l.life.monthly : 'no quote'; };
    const bank = n => { const x = Q(n); const l = x && x.lines.filter(l2 => l2.type === 'debt' && !l2.removed)[0]; return l ? l.bank : 'no quote'; };
    return { pols: OV.calc.active(s.blocks.policies.items).map(i => [i.insurer, i.policyNo]), risks: r.map(g => [g.provider, g.life && g.life.amount, g.lsd && g.lsd.amount, (g.statements || []).map(x => x.file)]),
      funds: f.map(g => [g.kind, g.provider, g.docv && g.docv.v && g.docv.v.value, (g.statements || []).map(x => x.file)]), json: JSON.stringify(s),
      death: [cp.shortfall, cp.reduced, cp.increase].map(death), bank: [cp.shortfall, cp.reduced, cp.increase].map(bank), fna: OV.calc.fnaShown(s) && OV.calc.fnaShown(s).quote.number,
      svq: OV.calc.reviewQuotes(s, 'svFna').length + ':' + ['svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'].map(b => OV.calc.reviewQuotes(s, b).length).reduce((a, b) => a + b, 0) };
  }, CP);
  ok(A.pols.length === 1 && A.pols[0][1] === P, '1. the old employer\'s statement in the policy folder is NOT a second personal policy: ' + JSON.stringify(A.pols));
  ok(!/Brennan/.test(A.json) || !/Brennan Mills Benefit Statement/.test(JSON.stringify(A.risks.concat(A.funds))), '2. the old employer\'s statement is attached to nothing');
  ok(!/"value":95000/.test(A.json) && !/900000/.test(JSON.stringify(A.risks)), '2. none of its figures show anywhere');
  ok(A.risks.length >= 1 && A.risks[0][0] === 'Corvane Logistics' && A.risks[0][1] === 2100000 && A.risks[0][2] === 1400000, '5. group risk from the current employer\'s analysis, the EMPLOYER as provider (never Alexander Forbes): ' + JSON.stringify(A.risks));
  ok(A.funds.length === 1 && /Corvane Pension Fund/.test(A.funds[0][1]) && A.funds[0][2] === 214000, '3. ONE fund row from the booklet and the administrator\'s statement: ' + JSON.stringify(A.funds));
  ok(api.indexOf('ov26') >= 0, '6. this review\'s own overview is read: ' + api.join(','));
  ok(A.death[0] === 30000 && A.death[1] === 26000 && A.death[2] === 30000 && A.death.indexOf(21016) < 0, '6. each servicing quote\'s death-related income portion from ITS OWN CP block of this review\'s overview, never another quote\'s 21,016: ' + JSON.stringify(A.death));
  ok(A.bank.every(x => x === 'Absa'), '7. each quote\'s House - Ridgeway takes the bank of the Fact Find\'s House - Elmwood (Primary) (same balance and term): ' + JSON.stringify(A.bank));
  ok(A.fna === CP.fna && A.svq === '0:3', '9. the servicing FNA is on Needs & shortfall only; Servicing quotes holds the three others: ' + A.fna + ' ' + A.svq);

  /* the screen */
  const menu = await p.evaluate(() => document.querySelector('#nav').innerText);
  ok(/Group risk benefits/.test(menu) && /Retirement and pension \/ provident funds/.test(menu) && !/Group benefits/.test(menu), '4. the menu headings');
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(300);
  const G = await p.evaluate(() => ({ txt: document.querySelector('#main').innerText, dash: [...document.querySelectorAll('#main table.grp td')].filter(td => td.textContent.trim() === '–').length, stmts: document.querySelectorAll('#main .stmts .stmt').length }));
  ok(/Group risk benefits/.test(G.txt) && G.dash === 0 && /N\/A/.test(G.txt), '5. the group table: N/A in empty cells, never a dash (' + G.dash + ' dashes)');
  ok(G.stmts >= 1, '5. the statements on file show without See more: ' + G.stmts);
  await p.screenshot({ path: out + '/s38-group.png' });
  await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(300);
  const N = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(new RegExp(CP.fna).test(N), '9. Needs & shortfall shows the servicing FNA');
  await p.screenshot({ path: out + '/s38-needs.png' });
  await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(300);
  const SV = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(!new RegExp(CP.fna).test(SV) && new RegExp(CP.shortfall).test(SV), '9. Servicing quotes never shows the FNA');
  await p.evaluate(() => { OV.app.openAll(); }); await p.waitForTimeout(300);
  const SV2 = await p.evaluate(() => document.querySelector('#main').innerText + '\n' + [...document.querySelectorAll('#main input')].map(i => i.value).join('\n'));
  const holes = await p.evaluate(() => [...document.querySelectorAll('#main input.noinfo')].filter(i => !i.value).length);
  ok(/30,000/.test(SV2) && !/21,016/.test(SV2), '6. on the screen: R30,000, never R21,016');
  ok(holes === 0, '8. no figure a source holds is left as Not available on the screen: ' + holes);
  await p.screenshot({ path: out + '/s38-servicing.png' });

  /* the PDF and the Presentation, held to the content standard */
  const STD = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'OVERVIEW-CONTENT-STANDARD.md'), 'utf8').split('## Uniformity')[0].split('\n').filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l) && !/^\|\s*Section\s*\|/.test(l)).map(l => { const c = l.split('|').slice(1, -1).map(x => x.trim()); return { item: c[1], screen: c[2], pdf: c[3], pres: c[4] }; });
  const has = (t, item) => new RegExp('(^|[^A-Za-z])' + item.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(t);
  const want = (col, t, r) => col === 'if any' ? true : col === 'yes' ? has(t, r.item) : !has(t, r.item);
  /* Studio 3.8.1: the SCREEN column too: every Studio page with every card open, its text, its boxes' values and placeholders */
  const ST = await p.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); let all = ''; for (const pg of ['client', 'policies', 'group', 'investments', 'now:retire', 'other', 'now:needs', 'review:servicing', 'review:new', 'review:goals']) { OV.app.go(pg); OV.app.openAll(); await w(150); const m = document.querySelector('#main'); all += '\n' + m.innerText + '\n' + [...m.querySelectorAll('input, textarea')].map(i => (i.value || '') + ' ' + (i.placeholder || '')).join('\n'); } return all.replace(/\s+/g, ' '); });
  STD.forEach(r => ok(want(r.screen, ST, r), '10. screen ' + r.screen + ': ' + r.item));
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s38.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
  const ptxt = cp.execFileSync('pdftotext', ['-layout', fp, '-']).toString().replace(/\s+/g, ' '), ptxt2 = cp.execFileSync('pdftotext', [fp, '-']).toString().replace(/\s+/g, ' ');
  STD.forEach(r => ok(want(r.pdf, ptxt2, r), '10. PDF ' + r.pdf + ': ' + r.item));
  ok(/Corvane Logistics/.test(ptxt) && !/Brennan/.test(ptxt) && [...ptxt.matchAll(/Alexander Forbes/g)].every(m => /administered by/.test(ptxt.slice(Math.max(0, m.index - 160), m.index))),          /* Studio 3.8.1: the administrator only as its small line */ '2, 5. in the PDF: the current employer only, never the old one or the administrator');
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  const PT = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), s = OV.app.state; let all = '';
    for (const id of OV.pres.shownOrder(s)) { OV.present.go(id); await wait(150); all += '\n' + window.__allText('#pSlide') + '\n' + document.querySelector('#pres .pbar').innerText;
      const subs = [...document.querySelectorAll('#pSlide .psub')].map(b => b.getAttribute('data-s'));
      for (const sb of subs) { const btn = document.querySelector('#pSlide .psub[data-s="' + sb + '"]'); if (btn) { btn.click(); await wait(120); all += '\n' + window.__allText('#pSlide') + '\n' + document.querySelector('#pres .pbar').innerText; } } }
    return all;
  });
  STD.forEach(r => ok(want(r.pres, PT.replace(/\s+/g, ' '), r), '10. Presentation ' + r.pres + ': ' + r.item));
  await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(300); await p.screenshot({ path: out + '/s38-pres-group.png' });
  await p.click('#pBtnClose'); await p.waitForTimeout(200);
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
