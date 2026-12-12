/* Client Overview Studio 3.7 (Paul's GO of 04/12/2026 09:18): a REAL "Load from client folder" on the real page over a folder tree shaped like the audited review client (INVENTED client "Dekker, Mira", invented numbers):
   group risk from the Group Risk Benefits analysis (1), every statement attached (2), ONE pension fund row (3), quotes of this review ticked and marked (4), the spouse's and the joint debt (5), this review's own overview never
   read as an old one (7), the policy's own guide by its policy number (8), the will line (9). Screenshots s37-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const MD = require('../fixtures/mira-dekker.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
/* Mira Dekker's overview as it stood before Load: filled from her Fact Find (group risk under her OLD employer, one provident row, a debt the spouse pays, one paid jointly) and her BrightRock policy */
const st0 = (() => { const s = OVn.store.blank(); s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026'; OVn.store.fillFromFactFind(s, JSON.stringify(MD.FF), MD.FILE); s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026';
  OVn.docs.applyPolicy(s, s.blocks.policies.items[0], { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700900001', doc: '01/03/2022', premium: 2100, aci: 10, baseIncrease: 3, lines: JSON.parse(JSON.stringify(MD.POLICY_LINES)) }, 'BR Personal Covers - 700900001 - Policy Schedule.pdf');
  OVn.check.settleAll(s); return s; })();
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

/* her folder (invented): this review's own overview made today and the newest one before the review (2025, with her Capital Legacy will number); in 6. Policy Schedules a fund booklet, the Group Risk Benefits analysis, a membership
   certificate and an Alex Forbes statement; in her policy folder the schedule, its own pay-out guide filed under the POLICY number, and two servicing quotes of this review the Fact Find did not ask for. */
const TREE = {
  NB: { 'Dekker, Mira': {
      '1. Overview': { '2026': { 'WR Overview - 04.12.26 - (Dekker, Mira).pdf': one('ovtoday') }, '2025': { 'WR Overview - 20.11.25 - (Dekker, Mira).pdf': one('ov25') } },
      '2. Fact Find': {},
      '6. Policy Schedules': { [MD.BOOKLET.name]: one('booklet'), [MD.ANALYSIS.name]: one('analysis'), 'Hartwell membership certificate - 01.03.26.pdf': one('cert'), [MD.FORBES.name]: one('forbes') },
      'BR Personal Covers - 700900001': {
        'Policy Schedules': { '2026': { 'BR Policy Schedule - 700900001 - 01.03.26.pdf': one('sched'), 'BR CMPO - 700900001.pdf': guide('700900001', 'Mira Dekker') } },
        'Comparative Quotes': { '2026 - Review': { 'BR Serv Shortfall - 127880001 - R2,400.00 - 02.12.26 - (M Dekker).pdf': one('svsf'), 'BR Serv Reduced - 127880002 - R1,950.00 - 02.12.26 - (M Dekker).pdf': one('svred') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'D - Files': {} }
};
const QL = JSON.parse(JSON.stringify(MD.POLICY_LINES));
const READS = {
  ovtoday: { date: '04/12/2026', blocks: [{ kind: 'fna', deathIncomePortion: 99999 }], will: { company: 'Capital Legacy', policyNo: 'PN5550001', startDate: '01/05/2021', premium: 151.2 } },          // Studio 3.8 (Paul, item 6): this review's overview is read; a block with no CP number gives nothing
  ov25: { date: '20/11/2025', blocks: [], will: { company: 'Capital Legacy', policyNo: 'PN5550001', startDate: '01/05/2021', premium: 151.2 } },
  booklet: MD.BOOKLET.data, analysis: MD.ANALYSIS.data, cert: { provider: 'Hartwell', statementDate: '01/03/2026', life: { amount: 900000 } },
  forbes: { provider: 'Alexander Forbes', statementDate: '30/09/2026', value: 562500, policyNo: '880011' },
  sched: { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700900001', doc: '01/03/2022', premium: 2100, aci: 10, baseIncrease: 3, lines: QL },
  svsf: { insurer: 'BrightRock', number: '127880001', date: '02/12/2026', premium: 2400, servicing: true, lines: QL },
  svred: { insurer: 'BrightRock', number: '127880002', date: '02/12/2026', premium: 1950, servicing: true, lines: QL }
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

  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); window.__api = []; }, STATE);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
  const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(l => (l.querySelector('input').checked ? '[x] ' : '[ ] ') + l.textContent.replace(/\s+/g, ' ').slice(0, 400)));
  const tk = re => listed.filter(x => re.test(x));
  ok(['Hartwell Pension Fund', 'Group Risk Benefits', 'membership certificate', 'Alex Forbes'].every(w => tk(new RegExp(w)).length && tk(new RegExp(w)).every(x => x.indexOf('[x]') === 0)), '1. every group-related document is ticked: ' + listed.filter(x => /Hartwell|Forbes|Group Risk/.test(x)).join(' | '));
  ok(tk(/Serv Shortfall|Serv Reduced/).length === 2 && tk(/Serv Shortfall|Serv Reduced/).every(x => x.indexOf('[x]') === 0) && tk(/Serv Shortfall/).some(x => /not asked for in the Fact Find/.test(x)), '4. both servicing quotes of this review are ticked, marked not asked for: ' + tk(/Serv/).join(' | '));
  await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1200);
  const api = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, 'other'])[1]));
  const A = await p.evaluate(() => {
    const s = OV.app.state, G = OV.calc.groupItems(s), r = G.filter(g => g.kind === 'risk'), f = G.filter(g => g.kind !== 'risk'), pol = s.blocks.policies.items[0], w = s.blocks.other.items.filter(i => i.key === 'will')[0];
    return { risks: r.map(g => [g.provider, g.life && g.life.amount, g.ip && g.ip.amount, g.src && g.src.file, (g.statements || []).length]), funds: f.map(g => [g.kind, g.provider, g.value, g.deathBenefit]),
      inv: s.blocks.investments.items.filter(i => !i.removed).map(i => i.provider), sv: ['svShortfall', 'svReduced'].map(b => OV.calc.quotes(s, b).length), notasked: OV.check.run(s, { ran: true }).problems.filter(x => x.id === 'notasked').map(x => x.block),
      cmp: pol.cmp && pol.cmp.rows && pol.cmp.rows.length, will: [w.company, w.policyNo, w.startDate, w.premium], retire: OV.calc.retirementFunds(s).length };
  });
  ok(api.indexOf('ovtoday') >= 0 && (api.indexOf('ov25') < 0 || api.indexOf('ov25') > api.indexOf('ovtoday')), '7 (Studio 3.8, Paul item 6; 3.10.25 item 4): the newest overview is read first, this review\'s own included; an older one only after it, for a figure still missing: ' + api.join(','));
  ok(A.risks.length === 1 && A.risks[0][0] === 'Hartwell Engineering' && A.risks[0][1] === 2400000 && A.risks[0][2] === 41000 && /Group Risk Benefits/.test(A.risks[0][3] || ''), '1. group risk from the analysis, provider from the document (not Northwind Ltd): ' + JSON.stringify(A.risks));
  ok(A.risks[0][4] >= 2, '2. the group risk item carries every statement found for it: ' + A.risks[0][4]);
  ok(A.funds.length === 1 && A.funds[0][0] === 'pension' && /Hartwell Pension Fund/.test(A.funds[0][1]) && A.funds[0][3] === 1800000 && A.retire === 1, '3. ONE fund row, a pension fund, its death benefit; the Alex Forbes statement updated it: ' + JSON.stringify(A.funds));
  ok(!A.inv.some(x => /forbes/i.test(x || '')), '3. no fund statement in Investments: ' + JSON.stringify(A.inv));
  ok(A.sv[0] === 1 && A.sv[1] === 1 && A.notasked.indexOf('svShortfall') >= 0 && A.notasked.indexOf('svReduced') >= 0, '4. both servicing quotes loaded, each marked not asked for: ' + JSON.stringify(A));
  ok(A.cmp >= 1, '8. the policy\'s own pay-out guide (BR CMPO - <policy no> in Policy Schedules) was found and read: ' + A.cmp);
  ok(A.will[1] === 'PN5550001' && A.will[2] === '01/05/2021' && A.will[3] === 151.2, '9. the will line from the newest overview: ' + JSON.stringify(A.will));

  /* the screen */
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(300);
  const S = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Monthly instalment paid by spouse/.test(S) && /50% of instalment paid by spouse/.test(S), '5. on the screen: the spouse and joint notes');
  await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr')].filter(t => /paid by spouse/.test(t.textContent))[0]; if (r) r.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s37-debts.png' });
  await p.evaluate(() => { OV.app.go('group'); OV.app.openAll(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('#main .stmts .stmt').length >= 2), '2. the group card lists its statements, each with a View button');
  await p.screenshot({ path: out + '/s37-group.png' });

  /* the PDF and the Presentation */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s37.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
  const ptxt = cp.execFileSync('pdftotext', ['-layout', fp, '-']).toString().replace(/\s+/g, ' ');
  ok(/Monthly instalment paid/.test(ptxt) && /50% of instalment paid/.test(ptxt) && /by spouse/.test(ptxt), '5. in the PDF: the spouse and joint notes (wrapped inside their cell)');
  ok(/Hartwell Engineering/.test(ptxt) && !/Northwind/.test(ptxt), '1. in the PDF: the group provider from the document, not the old employer');
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  /* Studio 3.10.2 (item 3): the policy's lines (and its debt notes) are on its own sub-tab of Your risk policy */
  await p.evaluate(() => OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700900001'))); await p.waitForTimeout(400);
  const P = await p.evaluate(async () => { const txt = document.querySelector('#pSlide').innerText; OV.present.go('group'); await new Promise(r => setTimeout(r, 300)); return { txt, views: document.querySelectorAll('#pSlide .grpviews .dvbtn').length }; });
  ok(/paid by spouse/.test(P.txt), '5. in the Presentation: the spouse note');
  await p.screenshot({ path: out + '/s37-pres-group.png' });
  await p.click('#pBtnClose'); await p.waitForTimeout(200);
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
