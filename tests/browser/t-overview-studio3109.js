/* Client Overview Studio 3.10.9 (the Fix Skills chat, Paul's GO 09/12 16:26, his approved mock-up) on the real page over the INVENTED client Lena Voss and an invented joint
   Liberty policy 912345678 with an invented spouse Piet Voss (invented figures): (3, 4) one card per policy, ONE column grid, every Policy total and the TOTAL COVERS row under their pillars,
   open and closed; (1, 5) the joint card names each life one way, the other life greyed and not counted, the premium once; (6) the terms choice and the box of terms with its source,
   Expand / Minimise; the PDF and the Presentation follow. Fails on 3.10.8. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_name = { v: 'Piet Voss', st: 'confirmed' };
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const LINES = ['Liberty | Lifestyle Protector | Policy Schedule', 'Policy Number: | ' + G('912345678'), 'Total Monthly Premium | R ' + G('2 345.67'),
  'Benefit Details - First Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('1 500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2056'),
  'Absolute Protector (OOD) | R ' + G('1 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('12 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('6 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Benefit Details - Second Life Assured | MR P VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('2 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2054'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('20 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('9 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049')];
const s0 = LV.build(OVn, ff); OVn.check.settleAll(s0);
const it = { id: 'p-lib', lines: [] }; s0.blocks.policies.items.push(it); OVn.docs.applyPolicy(s0, it, OVn.docs.libertyFromText(LINES), 'Liberty PS - 912345678 - (L Voss).pdf');
it.extras.push({ name: 'Funeral Benefit', lump: 20000 });
OVn.check.settleAll(s0);
const own = OVn.calc.policySummary(OVn.calc.policies(s0)[0].item), LIFE = OVn.calc.fmtR2(OVn.calc.r2((OVn.calc.isNum(own.life) ? own.life : 0) + 1500000));
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    /* (3, 4) one card per policy, ONE grid, the TOTAL COVERS row on the same columns, open and closed */
    const grid = async () => p.evaluate(() => { const t = document.querySelector('#main table.pols'); if (!t) return null; const heads = [...t.querySelectorAll('tr.phd')].map(r => [...r.children].map(c => Math.round(c.getBoundingClientRect().left)));
      const tot = [...t.querySelectorAll('tr.grand td')].map(c => Math.round(c.getBoundingClientRect().left)), pt = [...t.querySelectorAll('tr.tot.covers.ptotal')].map(r => [...r.children].map(c => Math.round(c.getBoundingClientRect().left)));
      return { heads, tot, pt, summary: t.querySelectorAll('tbody[data-comp^="polrow"] tr.pol td.c').length, cards: t.querySelectorAll('tr.pol.ph').length, plines: t.querySelectorAll('tbody.plines').length }; });
    const same = g => g && g.heads.length >= 2 && g.heads.every(h => JSON.stringify(h) === JSON.stringify(g.heads[0])) && g.tot.every(x => g.heads[0].indexOf(x) >= 0) && g.pt.every(r => r.every(x => g.heads[0].indexOf(x) >= 0));
    let g = await grid();
    ok(g && g.cards === 2 && g.plines === 2 && g.summary === 0, '(3) closed: one card per policy, the figures always shown, no summary rows: ' + JSON.stringify(g && [g.cards, g.plines, g.summary]));
    ok(same(g), '(4) closed: every card, every Policy total and TOTAL COVERS on the same columns: ' + JSON.stringify(g && [g.heads[0], g.tot]));
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(400); g = await grid();
    ok(same(g), '(4) open: the same columns with the details shown');
    const order = await p.evaluate(() => { const b = document.querySelector('#main tbody.plines'); const seq = []; let n = b; for (let i = 0; i < 3 && n; i++) { seq.push(n.className || n.getAttribute('data-comp')); n = n.nextElementSibling; } const pa = b.nextElementSibling.nextElementSibling; return { seq, after: [...pa.querySelectorAll(':scope > tr')].map(r => r.className) }; });
    ok(order.seq[1] && /^ptot\|/.test(order.seq[1]) && order.seq[2] === 'pafter' && order.after[0] === 'pterms' && order.after[1] === 'pmore', '(3) figures, Policy total, Loadings and exclusions, then the details below: ' + JSON.stringify(order));
    /* (1, 5) the joint card: Mrs L Voss first, Mr P Voss greyed and not counted, the premium once */
    const J = await p.evaluate(() => { const b = [...document.querySelectorAll('#main tbody.plines')].filter(x => x.querySelector('tr.spouse'))[0]; if (!b) return null; const r = [...b.querySelectorAll('tr.ln')]; return { names: r.map(x => (x.querySelector('.jneed') || {}).innerText), spouse: (b.querySelector('tr.spouse .spnote') || {}).innerText, prem: b.querySelectorAll('td.prem1c').length, label: (b.querySelector('.jprem') || {}).innerText, head: (b.closest('table').querySelector('tr.pol.ph') || {}).innerText }; });
    ok(J && /^Mrs L Voss$/.test(J.names[0]) && /^Mr P Voss$/.test(J.names[1]), '(1, 5) each life named one way, the client first: ' + JSON.stringify(J && J.names));
    ok(J && /not counted in Lena's totals/.test(J.spouse) && J.prem === 1 && /Joint premium, covers both lives/.test(J.label), '(1) the other life greyed and not counted, the premium once: ' + JSON.stringify(J));
    /* (6) the terms choice on another insurer's card: Loadings opens a box; typing is saved with its source; Expand / Minimise */
    await p.evaluate(() => { const b = [...document.querySelectorAll('#main [data-tchoice$="|terms"]')][0]; b.click(); }); await p.waitForTimeout(300);
    ok(await p.$('#main textarea.ttext'), '(6) Loadings and/or exclusions opens the box');
    await p.fill('#main textarea.ttext', 'Exclusion 3 - Severe illness - any condition of the spine'); await p.dispatchEvent('#main textarea.ttext', 'change'); await p.waitForTimeout(300);
    const T6 = await p.evaluate(() => { const it = OV.app.state.blocks.policies.items.filter(i => i.termsText)[0]; return { it: it && { ch: it.termsChoice, tx: it.termsText.text, src: it.termsText.src.kind }, foot: (document.querySelector('#main .oterms .lexbox .src') || {}).innerText, chip: (document.querySelector('#main .oterms .lexchip') || {}).innerText }; });
    ok(T6.it && T6.it.ch === 'terms' && /Exclusion 3/.test(T6.it.tx) && T6.it.src === 'typed' && /Typed by Paul on/.test(T6.foot) && /\(1\)/.test(T6.chip), '(6) saved with the policy, its source named: ' + JSON.stringify(T6));
    await p.click('#main [data-texp]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => document.querySelector('#main textarea.ttext').rows === 12 && /Minimise/.test(document.querySelector('#main [data-texp]').innerText)), '(6) Expand / Minimise');
    const pdf6 = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Exclusion 3/.test(pdf6) && /Typed by Paul on/.test(pdf6) && /Details/.test(pdf6) && /Lives covered/.test(pdf6), '(6, 3) the PDF: the typed terms with their source, each card\'s details');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 400)); });
    const pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); const tc = sl.querySelector('table.totcov'); return { t: sl.innerText, cols: tc ? tc.querySelectorAll('colgroup col').length : 0, jo: sl.querySelectorAll('tr.jother').length }; });
    ok(pr.cols === 11 && pr.jo === 1 && /not counted in Lena's totals/.test(pr.t), '(1, 4) the Presentation: TOTAL COVERS on the eleven policy columns, the joint policy\'s other life greyed: ' + JSON.stringify([pr.cols, pr.jo]));
    await p.evaluate(() => OV.present.close());
    await p.screenshot({ path: out + '/s3109-cards.png', fullPage: true });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
