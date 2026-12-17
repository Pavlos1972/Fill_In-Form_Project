/* Client Overview Studio 3.10.59 on the page (invented client Lena Voss, every name and number invented):
   (1) 'Why this quote' is shown on the quote card with Edit and Clear; a reason naming a quote that is later removed, or written before the status changed, gets an amber line on the card and in Checks until Paul edits it,
       clears it or ticks Still correct; the text is never changed by itself; the PDF and the Presentation show only the current text (nothing once cleared).
   (2) 'Accepted · Reduction in progress' chosen in the Studio: its own badge on the Studio, the PDF and the Presentation.
   Every check fails on 3.10.58. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const SF = '130000001', RD = '130000002';
const WHY = 'Asked for after the shortfall quote CP ' + SF + ' was too dear.', NEW = 'The client chose the lower premium for now.';
let P = '';
function build() {
  const s = LV.build(OVn), q = calc.allQuotes(s).filter(x => x.number === RD)[0];
  q.why = WHY; if (calc.whyMark) calc.whyMark(s, q);
  P = 'blocks.svReduced.quotes.' + s.blocks.svReduced.quotes.indexOf(q);
  check.settleAll(s); return s;
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
srv.listen(0, async () => {
  const addr = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const errs = [];
  try {
    const st = build();
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 17.12.26.json'), json(st)); await p.waitForTimeout(400);
    const show = async () => { await p.evaluate(() => { OV.app.go('svReduced'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(300); };
    const card = () => p.evaluate(pp => { const w = document.querySelector('#main [data-whybox="' + pp + '"]'), wt = w && w.querySelector('.whytext'), cks = document.querySelector('#checks, .checks'), bd = document.querySelector('#main [data-statusfor="' + pp + '"]');
      return { has: !!w, text: wt && !wt.querySelector('.whynone') ? wt.textContent : '', none: !!(wt && wt.querySelector('.whynone')), edit: !!(w && w.querySelector('[data-whyedit]')), clear: !!(w && w.querySelector('[data-whyclear]')), ok: !!(w && w.querySelector('[data-whyok]')),
        amber: w && w.querySelector('.whyamber') ? w.querySelector('.whyamber').textContent : '', checks: cks ? cks.textContent : '', badge: bd ? bd.textContent : '' }; }, P);
    await show();
    let c = await card();
    ok(c.has && c.text === WHY && c.edit && c.clear && !c.ok && !c.amber, 'Studio: the reason shown on the card with Edit and Clear, no amber line yet: ' + JSON.stringify(c));
    /* the quote the reason names is removed */
    await p.evaluate(sf => { const s = OV.app.state, q = OV.calc.allQuotes(s).filter(x => x.number === sf)[0], b = 'svShortfall'; OV.store.setRemoved(s, 'blocks.' + b + '.quotes.' + s.blocks[b].quotes.indexOf(q), true); }, SF); await show();
    c = await card();
    ok(/written before CP 130000001 was removed or is no longer shown - check it still holds/.test(c.amber) && c.ok && c.text === WHY, 'Studio: removed quote: the amber line names it, Still correct offered, the text untouched: ' + JSON.stringify([c.amber, c.text]));
    ok(/Why this quote: check it still holds|Why this quote was written before/.test(c.checks), 'Checks: the why.stale line');
    await p.click('#main [data-whyok="' + P + '"]'); await p.waitForTimeout(300);
    c = await card(); ok(!c.amber && c.text === WHY, 'Still correct clears the amber line, the text kept: ' + JSON.stringify([c.amber, c.text]));
    /* the status changes: Accepted, then Reduction in progress */
    await p.selectOption('#main select[data-p="' + P + '.status"]', 'accepted'); await p.waitForTimeout(300);
    await p.selectOption('#main select[data-p="' + P + '.uw"]', 'reduction'); await p.waitForTimeout(300); await show();
    c = await card();
    ok(/Accepted · Reduction in progress/.test(c.badge), 'Studio badge: Accepted · Reduction in progress: ' + c.badge);
    ok(/written before the status changed to Accepted · Reduction in progress/.test(c.amber), 'status change: amber line: ' + c.amber);
    const ac = await p.evaluate(rd => { const q = OV.calc.allQuotes(OV.app.state).filter(x => x.number === rd)[0]; return [q.status, q.uw, OV.calc.accepted(q)]; }, RD);
    ok(ac[0] === 'accepted' && ac[1] === 'reduction' && ac[2] === true, 'counted as accepted: ' + JSON.stringify(ac));
    /* Edit: rewrite it */
    await p.click('#main [data-whyedit="' + P + '"]'); await p.waitForTimeout(300);
    await p.fill('#main textarea[data-whyta="' + P + '"]', NEW); await p.click('#main [data-whysave="' + P + '"]'); await p.waitForTimeout(300);
    c = await card(); ok(c.text === NEW && !c.amber, 'Edit + Save: the new text, no amber line: ' + JSON.stringify([c.text, c.amber]));
    let pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    ok(/Why this quote: [^\n]*lower premium for now/.test(pdf) && pdf.indexOf('too dear') < 0, 'PDF: only the current text: ' + JSON.stringify((pdf.match(/Why this quote[^\n]{0,80}/g) || []).concat(pdf.match(/.{0,60}too dear.{0,20}/g) || [])));
    ok(/Reduction in progress/.test(pdf), 'PDF: the new status printed');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('svReduced'); await new Promise(z => setTimeout(z, 600)); });
    let pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide'); return { why: [].map.call(sl.querySelectorAll('.qwhy'), e => e.textContent).join(' | '), text: sl.textContent }; });
    ok(pr.why.indexOf(NEW) >= 0 && pr.why.indexOf('too dear') < 0, 'Presentation: only the current text: ' + pr.why);
    ok(/Reduction in progress/.test(pr.text), 'Presentation: the new status on the badge');
    await p.evaluate(() => OV.present.close && OV.present.close()); await p.waitForTimeout(300); await show();
    /* Clear */
    await p.click('#main [data-whyclear="' + P + '"]'); await p.waitForTimeout(300);
    c = await card(); ok(c.text === '' && c.none && !c.clear && !c.amber, 'Clear: no reason (shown as none), no Clear button, no amber line: ' + JSON.stringify(c));
    pdf = await p.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
    ok(pdf.indexOf('lower premium for now') < 0 && pdf.indexOf('too dear') < 0, 'PDF: nothing once cleared');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('svReduced'); await new Promise(z => setTimeout(z, 600)); });
    pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide'); return sl.textContent; });
    ok(pr.indexOf(NEW) < 0 && pr.indexOf('too dear') < 0, 'Presentation: nothing once cleared');
    const saved = await p.evaluate(rd => { const j = JSON.parse(OV.store.toJSON(OV.app.state)); let q = null; Object.keys(j.blocks).forEach(b => (j.blocks[b].quotes || []).forEach(x => { if (x.number === rd) q = x; })); return [q.why, q.whyBase === undefined]; }, RD);
    ok(saved[0] === '' && saved[1], 'saved exactly: why empty, no base: ' + JSON.stringify(saved));
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
