/* Client Overview Studio 3.10.64 (WR Skills Fixes 1, Paul's word 18/12 12:03): every signed quote shows 'Signed dd/mm/yyyy' (the date read from its signed copy, or typed) on the Studio, the PDF and the
   Presentation; a reason drafted from the client's notes ('Reason for the change' on a servicing card, 'Why this quote' elsewhere) is amber on the Studio with its source and a 'Correct' tick, and reaches the PDF
   and the Presentation only once ticked or edited. The invented client Lena Voss, invented numbers, dates and notes. Fails on the released 3.10.63. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const NB = '130000094', SV = LV.CP.shortfall, DATE = '28/11/2026';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const LINES = () => [L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 0, monthly: 0 }, sev: { lump: 220000 }, lsd: { lump: 520000, monthly: 4100 }, ip: { monthly: 15000 }, waiting: '3 months' })];
const NOTE = 'Follow-Up Summary Notes - 26.11.26 - (L Voss).pdf';
const DR_SV = 'You asked to lower the cover to keep the premium within your invented budget.', DR_NB = 'You chose this quote for the lower invented premium.';
function build() {
  const s = LV.build(OVn);
  const nb = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: NB, date: '25/11/2026', premium: 1720, lines: LINES() }, 'BrightRock - Reduced Quote - ' + NB + ' - R1720.00 - 25.11.26 - (L Voss).pdf').quote;
  const sv = calc.allQuotes(s).filter(x => x.number === SV)[0];
  [nb, sv].forEach(q => { q.status = 'accepted'; q.statusBy = 'signed'; q.uw = 'pending'; q.signedDate = DATE; q.signedDateSrc = { file: 'x - ' + q.number + ' - signed.pdf', page: 'acceptance' }; });
  sv.reason = DR_SV; sv.reasonSrc = { file: NOTE, date: '26/11/2026', st: 'verify' };
  nb.why = DR_NB; nb.whySrc = { file: NOTE, date: '26/11/2026', st: 'verify' }; if (calc.whyMark) calc.whyMark(s, nb);
  check.settleAll(s);
  return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 18.12.26.json'), json(build())); await p.waitForTimeout(300);
    const card = (pg, num) => p.evaluate(a => { OV.app.go(a.pg); OV.app.openAll(true); const c = [...document.querySelectorAll('#main article.qcard')].filter(x => x.innerText.indexOf(a.num) >= 0 && !x.classList.contains('repline'))[0]; if (!c) return null;
      return { marks: [...c.querySelectorAll('.signedmark')].filter(x => !x.hidden).map(x => x.textContent.trim()), draft: [...c.querySelectorAll('[data-draftfor]')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
        okWhy: c.querySelectorAll('[data-whydraftok]').length, okRsn: c.querySelectorAll('[data-reasondraftok]').length, text: c.innerText.replace(/\s+/g, ' ') + ' ' + [...c.querySelectorAll('textarea')].map(x => x.value).join(' ') }; }, { pg, num });
    const pdfText = () => p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    const presText = async (pg) => { await p.evaluate(async a => { OV.present.open(); OV.present.go(a); await new Promise(z => setTimeout(z, 500)); }, pg); const r = await p.evaluate(() => { const sl = document.querySelector('#pSlide'); return { marks: [...sl.querySelectorAll('.signedmark')].map(x => x.textContent.trim()), txt: sl.innerText.replace(/\s+/g, ' ') }; }); await p.evaluate(() => OV.present.close && OV.present.close()); await p.waitForTimeout(200); return r; };
    /* (1) the Studio: Signed dd/mm/yyyy, the draft amber with its source and a tick */
    for (const [pg, num, ok1, nm] of [['review:servicing', SV, 'okRsn', 'servicing'], ['review:new', NB, 'okWhy', 'new business']]) {
      const c = await card(pg, num);
      ok(!!c && c.marks.indexOf('Signed ' + DATE) >= 0, nm + ': the Studio mark reads Signed ' + DATE + ': ' + JSON.stringify(c && c.marks));
      ok(!!c && c.draft.length === 1 && c.draft[0].indexOf(NOTE) >= 0 && c[ok1] === 1, nm + ': the draft is amber, names its source, has a Correct tick: ' + JSON.stringify(c && c.draft));
      ok(!!c && c.text.indexOf(num === SV ? DR_SV : DR_NB) >= 0, nm + ': the Studio shows the draft');
    }
    /* (2) the PDF and the Presentation: the date, never the amber draft */
    let pdf = await pdfText();
    ok(pdf.indexOf('(Signed ' + DATE + ') Tj') >= 0, 'PDF: Signed ' + DATE);
    ok(pdf.indexOf(DR_SV) < 0 && pdf.indexOf(DR_NB) < 0, 'PDF: no amber draft printed');
    for (const pg of ['svShortfall', 'reduced']) {
      const r = await presText(pg);
      ok(r.marks.indexOf('Signed ' + DATE) >= 0, 'Presentation ' + pg + ': Signed ' + DATE + ' ' + JSON.stringify(r.marks));
      ok(r.txt.indexOf(DR_SV) < 0 && r.txt.indexOf(DR_NB) < 0, 'Presentation ' + pg + ': no amber draft shown');
    }
    /* (3) Paul ticks both: the drafts reach the PDF and the Presentation; the amber line goes */
    for (const [pg, attr] of [['review:servicing', 'data-reasondraftok'], ['review:new', 'data-whydraftok']]) {
      await p.evaluate(a => { OV.app.go(a.pg); OV.app.openAll(true); }, { pg }); await p.waitForTimeout(200);
      await p.click('#main [' + attr + ']'); await p.waitForTimeout(250);
    }
    const st = await p.evaluate(() => OV.calc.allQuotes(OV.app.state).filter(q => q.reasonSrc || q.whySrc).map(q => (q.reasonSrc || q.whySrc).st));
    ok(st.length === 2 && st.every(x => x === 'confirmed'), 'the ticks confirm both drafts: ' + JSON.stringify(st));
    ok((await card('review:servicing', SV)).draft.length === 0 && (await card('review:new', NB)).draft.length === 0, 'the amber lines go once ticked');
    pdf = await pdfText();
    ok(pdf.indexOf('Reason: ' + DR_SV) >= 0 && pdf.indexOf('Why this quote: ' + DR_NB) >= 0, 'PDF: both reasons printed once ticked');
    ok((await presText('svShortfall')).txt.indexOf(DR_SV) >= 0, 'Presentation: the servicing reason shown once ticked');
    ok((await presText('reduced')).txt.indexOf(DR_NB) >= 0, 'Presentation: Why this quote shown once ticked');
    /* (4) typing: a typed Signed on and an edited reason are Paul's */
    await p.evaluate(() => { const s = OV.app.state, q = OV.calc.allQuotes(s).filter(x => x.reasonSrc)[0]; q.reasonSrc.st = 'verify'; });
    await p.evaluate(() => { OV.app.go('review:servicing'); OV.app.openAll(true); }); await p.waitForTimeout(200);
    const ta = await p.$('#main textarea[data-p$=".reason"]');
    if (ta) { await ta.click(); await p.keyboard.type(' Typed.'); await p.waitForTimeout(150); }
    const sd = await p.$('#main input[data-p$=".signedDate"]');
    if (sd) { await sd.fill('2026-12-01'); await sd.dispatchEvent('input'); await sd.dispatchEvent('change'); await p.waitForTimeout(200); }
    const q2 = await p.evaluate(sv => { const q = OV.calc.allQuotes(OV.app.state).filter(x => x.number === sv)[0]; return { rs: q.reasonSrc || null, ds: q.signedDateSrc || null, d: q.signedDate }; }, SV);
    ok(!!ta && q2.rs === null, 'typing in Reason for the change makes it Paul\'s (no draft source left)');
    ok(!!sd && q2.ds === null && q2.d === '01/12/2026', 'a typed Signed on is Paul\'s (no read source left): ' + JSON.stringify(q2));
    /* (5) WR Skills Fixes 1's retest (18/12 13:15): an e-signed copy of 29 pages, the signature box on page 24, the date stamped at the end of that page; read with pdf.js page by page */
    const es = await p.evaluate(async () => {
      const doc = new window.jspdf.jsPDF();
      for (let i = 1; i <= 29; i++) {
        if (i > 1) doc.addPage();
        doc.text('Invented cover proposal page ' + i + '. Quote date 2026/11/20.', 15, 20);
        if (i === 24) { doc.text('Signature of the policy owner', 15, 200); doc.text('Date', 110, 200); doc.text('Signature of the policy payer (if different to the policy owner)', 15, 215); }
        doc.text('Cover Proposal number: 139900099   Page ' + i + ' of 29', 15, 280);
        if (i === 24) { doc.text('2026/11/28', 15, 287); doc.text('Document Id: 0000-INVENTED-1111', 60, 293); }
      }
      const file = new File([doc.output('arraybuffer')], 'BR Cover Proposal - 139900099 - 20.11.26 - (L Voss) - signed.pdf', { type: 'application/pdf' });
      const pages = await OV.view.pdfPages(file, 200), first20 = await OV.view.pdfText(file, 20);
      return { n: pages.length, date: OV.docs.signedDateIn(pages), d20: OV.docs.signedDateIn(first20) };
    });
    ok(es.n === 29 && es.date === '28/11/2026', 'an e-signed copy, signature box on page 24 of 29: Signed on 28/11/2026 from the stamp at the page end: ' + JSON.stringify(es));
    ok(es.d20 === null, 'the first 20 pages alone never give a date (the 946aa10 fault)');
    await p.close(); await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
