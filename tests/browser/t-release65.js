/* Fact Find 6.5 (Paul 09/12 11:58, relayed by the Fix Skills chat), the real page (an INVENTED client): a Capital Legacy plan in Existing personal risk policies (a file saved by 6.4)
   moves into the Estate protection (Capital Legacy) boxes when the file is opened, out of the risk list and its total; typing Capital Legacy into a risk row moves it at once,
   with Undo; the PDF shows the plan under Estate protection only. Fails on 6.4. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], shots = process.argv[4] || require('os').tmpdir();
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  ok(await p.evaluate(() => /^6\.([5678]|7\.[12]|8\.1)$/.test(FF.schema.version)), '0. the page is 6.5 or 6.6');
  const file = await p.evaluate(() => {
    const S = FF.store.blank(), set = (id, v) => FF.store.setField(S, id, v);
    set('fname', 'Lena'); set('sname', 'Voss'); set('date', '01/12/2026'); set('has_risk', 'Yes');
    FF.store.addRow(S, 'risk', { prov: 'BrightRock', spend: 'R 2 300.00', broker: 'Paul K' });
    FF.store.addRow(S, 'risk', { prov: 'Capital Legacy', spend: 'R 640.00', broker: 'Other broker', notes: 'Platinum Legacy Protection Plan PN90004321' });
    const j = JSON.parse(FF.store.toJSON(S)); j.schema = '6.4'; return JSON.stringify(j);
  });
  await p.evaluate(t => FF.app.openFile(new File([t], 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json', { type: 'application/json' })), file);
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => { const S = FF.app.state; return { risk: S.l.risk.map(r => r.d.prov), has: S.f.has_legacy.v, prov: S.f.leg_prov.v, no: S.f.leg_no.v, prem: S.f.leg_prem.v, st: S.f.leg_prem.st }; });
  ok(st.risk.join() === 'BrightRock', '1. opened: the Capital Legacy row has left Existing personal risk policies: ' + st.risk.join());
  ok(st.has === 'Yes' && st.prov === 'Capital Legacy' && st.no === 'PN90004321' && st.prem === 'R 640.00' && st.st === 'verify', '2. it is in the Estate protection boxes, amber: ' + JSON.stringify(st));
  await p.evaluate(() => { const n = [...document.querySelectorAll('.nav button')].find(x => /Personal & group risk/.test(x.innerText)); if (n) n.click(); });
  await p.waitForTimeout(250);
  const total = await p.evaluate(() => { const t = document.body.innerText; return /R\s?2[\s,]?300\.00/.test(t) && !/R\s?2[\s,]?940\.00/.test(t); });
  ok(total, '3. the risk spend total is R 2 300.00, no longer R 2 940.00');
  await p.screenshot({ path: shots + '/r65-moved.png', fullPage: true });
  /* typing Capital Legacy into a new risk row moves it at once, with Undo */
  await p.evaluate(() => { const S = FF.app.state; FF.store.setField(S, 'has_legacy', ''); FF.store.addRow(S, 'risk', {}); FF.app.redraw(); });
  await p.waitForTimeout(200);
  const inp = p.locator('[data-l="risk"][data-i="1"][data-k="prov"]');
  await inp.fill('Capital Legacy'); await inp.dispatchEvent('change'); await p.waitForTimeout(300);
  const typed = await p.evaluate(() => ({ rows: FF.app.state.l.risk.length, has: FF.app.state.f.has_legacy.v, toast: (document.querySelector('#toast') || {}).innerText || '' }));
  ok(typed.rows === 1 && typed.has === 'Yes' && /Estate protection/.test(typed.toast) && /Undo/.test(typed.toast), '4. typed: moved at once with Undo: ' + JSON.stringify(typed));
  await p.click('#toast .toast-undo'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => FF.app.state.l.risk.length === 2), '5. Undo puts the row back');
  /* the PDF: the plan under Estate protection, never as a personal risk row */
  await p.evaluate(() => { const S = FF.app.state; S.l.risk.splice(1, 1); FF.app.redraw(); });
  const txt = await p.evaluate(() => { const rec = []; const mk = () => { const d = { lastAutoTable: { finalY: 0 }, pages: 1 }; ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'addImage', 'setPage', 'roundedRect', 'circle', 'setLineDash', 'link', 'setProperties'].forEach(n => { d[n] = () => d; }); d.text = s => { [].concat(s).forEach(x => rec.push(String(x))); return d; }; d.getTextWidth = s => String(s).length * 1.8; d.splitTextToSize = s => [String(s)]; d.addPage = () => { d.pages++; return d; }; d.getNumberOfPages = () => d.pages; d.autoTable = o => { const rows = [].concat(o.head || [], o.body || []); rows.forEach(r => rec.push((Array.isArray(r) ? r : []).map(c => String(c && typeof c === 'object' ? c.content : c)).join(' | '))); d.lastAutoTable = { finalY: d.lastAutoTable.finalY + 10 }; return d; }; d.output = () => ''; d.save = () => {}; return d; }; const keep = window.jspdf; window.jspdf = { jsPDF: function () { return mk(); } }; try { FF.pdf.build(FF.app.state); } finally { window.jspdf = keep; } return rec.join('\n'); });
  ok(/PN90004321/.test(txt) && !/^Capital Legacy \|/m.test(txt), '6. the PDF has the plan number under Estate protection and no Capital Legacy risk row');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close();
  process.exit(bad ? 1 : 0);
})();
