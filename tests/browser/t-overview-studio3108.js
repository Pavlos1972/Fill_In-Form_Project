/* Client Overview Studio 3.10.8 (the Fix Skills chat, Paul's approved mock-up of 09/12 12:45) on the real page, over the INVENTED client Lena Voss: her own policy and an invented joint
   Liberty policy 912345678 with an invented spouse Piet Voss (invented figures). (A) the summary table has the Retrenchment protector column, the joint row is Lena's life, no total row at
   the top; (B) every policy card ends in "Policy total" ("Policy total (Lena)" on the joint one), has the Retrenchment column, Piet's row greyed "spouse, not counted"; (C) ONE Total covers
   row at the bottom, below the last card, heading, five client-only figures and a note; (E) no Capital Legacy on the page. Screen, PDF and Presentation. Fails on 3.10.7. */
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs of its own
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    const D = () => p.evaluate(() => {
      const t = document.querySelector('#main table.ovt.pols'), heads = [...t.querySelector('tr.phd').cells].map(c => c.innerText.replace(/\s+/g, ' ').trim());          /* Studio 3.10.9: one card per policy, the column heads on each card */
      const kids = [...t.children].filter(x => x.tagName === 'TBODY'), polIdx = kids.map((k, i) => k.querySelector('tr.pol') ? i : -1).filter(i => i >= 0), dtlIdx = kids.map((k, i) => k.classList.contains('plines') ? i : -1).filter(i => i >= 0);
      const grand = [...t.querySelectorAll('tr.tot.grand')], gi = grand.length ? kids.indexOf(grand[0].closest('tbody')) : -1;
      const totCov = [...t.querySelectorAll('tr')].filter(r => /^Total covers/.test((r.cells[0] || {}).innerText || ''));
      const cards = dtlIdx.map(i => { const k = kids[i], tk = kids[i + 1] || k, pt = [...tk.querySelectorAll('tr.tot.covers')].map(r => r.cells[0].innerText.trim()); return { pt, spouse: [...k.querySelectorAll('tr.ln.spouse')].map(r => r.innerText.replace(/\s+/g, ' ')), retrH: [...k.querySelectorAll('tr.phd th')].map(h => h.innerText.trim()).indexOf('Retrenchment protector'), xben: (tk.querySelector('small.xben') || {}).innerText || '', self: k.querySelector('tr.ln:not(.spouse)') }; });
      const jc0 = cards.filter(c => c.spouse.length)[0], jrow = jc0 && jc0.self; cards.forEach(c => delete c.self);
      return { heads, polIdx, dtlIdx, gi, last: kids.length - 1, nGrand: grand.length, nTotCov: totCov.length, cards, jretr: jrow ? ((jrow.querySelector('td.retr') || {}).innerText || '').trim() : '', jlife: jrow ? jrow.cells[2].innerText.trim() + ' ' + ((jrow.cells[2].querySelector('input') || {}).value || '') : '',
        grandCells: grand[0] ? [...grand[0].cells].map(c => c.innerText.replace(/\s+/g, ' ').trim()) : [], tothead: (t.querySelector('tr.tothead th.tch') || {}).innerText || '', note: (t.querySelector('tr.totnote') || {}).innerText || '', page: document.querySelector('#main').innerText };
    });
    await p.evaluate(() => { OV.app.openAll(true); OV.app.go('policies'); }); await p.waitForTimeout(400);          /* Studio 3.10.11 (item 8): every card opens closed */
    let d = await D();
    ok(d.heads.join(' | ').replace(/ \(?Age \d+\)?/g, '') === 'Need | Term | Life cover | Severe illness | Lump sum disability | Income protector | Retrenchment protector | Waiting period | ACI | ABI | Premium', '(A) the card columns (3.10.9: one grid, no summary table): ' + d.heads.join(' | '));
    ok(/R6,000\.00/.test(d.jretr) && /1,500,000\.00/.test(d.jlife), '(A) the joint row: Lena\'s life and her Retrenchment protector in its own column: ' + d.jlife + ' / ' + d.jretr);
    ok(d.nGrand === 1 && d.nTotCov === 1 && d.gi === d.last && d.gi > Math.max.apply(null, d.polIdx), '(A, C) closed: ONE Total covers row, the last thing in the table, after every policy (no total at the top): ' + JSON.stringify([d.nGrand, d.nTotCov, d.gi, d.last, d.polIdx]));
    await p.screenshot({ path: out + '/s3108-closed.png', fullPage: true });
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(500);
    d = await D();
    ok(d.dtlIdx.length === 2 && d.gi === d.last && d.gi > Math.max.apply(null, d.dtlIdx), '(C) open: the Total covers row is below the LAST policy card: ' + JSON.stringify([d.dtlIdx, d.gi, d.last]));
    ok(d.nTotCov === 1, '(C) exactly one row says Total covers (none inside a card): ' + d.nTotCov);
    ok(d.cards.every(c => c.pt.length === 1 && /^Policy total/.test(c.pt[0])) && d.cards.some(c => c.pt[0] === 'Policy total (Lena)'), '(B) every card ends in Policy total, the joint one "Policy total (Lena)": ' + JSON.stringify(d.cards.map(c => c.pt)));
    ok(d.cards.every(c => c.retrH > 0), '(B) every card has the Retrenchment column');
    const jc = d.cards.filter(c => c.spouse.length)[0];
    ok(jc && jc.spouse.length === 1 && /not counted in Lena's totals/.test(jc.spouse[0]) && /R9,000\.00/.test(jc.spouse[0]), '(B) Piet\'s row greyed, "spouse, not counted", his Retrenchment shown: ' + (jc && jc.spouse[0]));
    ok(jc && /Funeral Benefit/.test(jc.xben) && !/Retrenchment/.test(jc.xben), '(B) the Other benefits line keeps only the Funeral Benefit: ' + (jc && jc.xben));
    ok(d.tothead === 'TOTAL COVERS: Lena, across all 2 personal risk policies', '(C) the heading: ' + d.tothead);
    ok(d.grandCells[0] === 'Total covers' && d.grandCells[1] === LIFE && /R6,000\.00\s*p\.m\./.test(d.grandCells[5]) && !/R9,000|2,000,000/.test(d.grandCells.join(' ')), '(C) five client-only figures, Retrenchment its own: ' + d.grandCells.join(' | '));
    ok(/Piet's figures are never added/.test(d.note) && /never added to the income protector/.test(d.note), '(C) the note: ' + d.note);
    ok(!/Capital Legacy/.test(d.page), '(E) no Capital Legacy on Personal risk policies');
    await p.screenshot({ path: out + '/s3108-open.png', fullPage: true });
    const pdf = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');          // a PDF string escapes its brackets
    ok(/Retrenchment protector/.test(pdf) && /Policy total \(Lena\)/.test(pdf) && pdf.indexOf('TOTAL COVERS: Lena') > pdf.lastIndexOf('Policy total') && !/\(Total covers\)[\s\S]{0,40}\(Policy total/.test(pdf), '(PDF) the Retrenchment column, Policy total on the cards, the Total covers heading after the last card');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 400)); });
    const pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide') || document.querySelector('#pres'), ws = [...sl.querySelectorAll('.ptw')]; return { t: sl.innerText, last: ws.length ? ws[ws.length - 1].innerText : '', n: (sl.innerText.match(/Total covers/g) || []).length }; });
    ok(/Retrenchment protector/.test(pr.t) && /TOTAL COVERS: Lena/.test(pr.last) && pr.n === 1, '(Presentation) the column, ONE Total covers, the last table on the page: ' + pr.last.slice(0, 120).replace(/\n/g, ' '));
    await p.screenshot({ path: out + '/s3108-present.png' });
    await p.evaluate(async () => { const t = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => /912345678/.test(e.textContent))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 300)); });
    const pj = await p.evaluate(() => (document.querySelector('#pSlide') || document.querySelector('#pres')).innerText);
    ok(/Policy total \(Lena\)/.test(pj) && /not counted in Lena's totals/.test(pj), '(Presentation) the joint policy: Policy total (Lena), the spouse row not counted');
    await p.screenshot({ path: out + '/s3108-present-joint.png' });
    /* (second fault, Paul 13:04) the latest-dated source wins: a March schedule, a November Astute report with the post-anniversary figures and an extra benefit */
    await p.evaluate(() => { try { OV.present.close(); } catch (e) {} });
    const L = await p.evaluate(async () => {
      const s = OV.app.state; s.header.date = '09/12/2026';
      const it = { id: 'p-lat', lines: [] }; s.blocks.policies.items.push(it);
      OV.docs.applyPolicy(s, it, { insurer: 'Example Life', product: 'Life Plan', policyNo: '987650001', doc: '01/11/2019', scheduleDate: '19/03/2026', premium: 1000, lines: [{ type: 'other', label: 'Life cover', life: { lump: 1000000 }, lsd: { lump: 800000 }, ip: { monthly: 10000 }, waiting: '1 month' }] }, 'Example PS - 987650001 - 19.03.26 - (L Voss).pdf');
      OV.docs.applyAstutePolicies(s, { policies: [{ insurer: 'Example Life', policyNo: '987650001', life: 1050000, lsd: 840000, ip: 10500, premium: 1100, extras: [{ name: 'Guaranteed Dependant Protector', lump: 250000 }], page: 3 }] }, 'Astute report 26.11.26.pdf', '26/11/2026');
      OV.check.settleAll(s); OV.app.redraw(); OV.app.go('policies'); await new Promise(r => setTimeout(r, 400));
      const hr = [...document.querySelectorAll('#main tr.pol')].filter(r => /987650001/.test(r.innerText))[0];          /* Studio 3.10.9: the card's heading and its figures table */
      let nx = hr && hr.closest('tbody'); while (nx && !(nx.classList && nx.classList.contains('plines'))) nx = nx.nextElementSibling;
      const row = hr ? { innerText: hr.innerText + ' ' + (nx ? nx.innerText + ' ' + [...nx.querySelectorAll('input')].map(i => i.value).join(' ') : '') } : null;
      const pdf = OV.app.makePdf().output().replace(/\\([()])/g, '$1');
      const chk = OV.check.run(s, { ran: true }).problems.filter(x => x.id === 'latest.diff').map(x => x.message).join(' ');
      OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 400)); const pres = window.__allText('#pSlide'); OV.present.close();
      return { row: row ? row.innerText.replace(/\s+/g, ' ') : '', pdf: /Astute 26\/11\/2026/.test(pdf) && /1,050,000\.00/.test(pdf) && /Guaranteed Dependant Protector/.test(pdf), chk, pres: /Astute 26\/11\/2026/.test(pres) && /1,050,000\.00/.test(pres) };
    });
    ok(/1,050,000\.00/.test(L.row) && /Astute 26\/11\/2026/.test(L.row), '(latest) the Studio row shows the November figures and names Astute: ' + L.row.slice(0, 160));
    ok(L.pdf && L.pres, '(latest) the PDF and the Presentation show the November figures, Astute named and the extra benefit');
    ok(/Schedule 19\/03: R1,000,000\.00, Astute 26\/11: R1,050,000\.00 \(used\)/.test(L.chk), '(latest) ONE amber check lists the old values: ' + L.chk.slice(0, 160));
    await p.screenshot({ path: out + '/s3108-latest.png', fullPage: true });
  } catch (e) { ok(false, 'ran: ' + e.stack); }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
});
