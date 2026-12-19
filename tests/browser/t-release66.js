/* Fact Find 6.6 (the Fix Skills chat, Paul 09/12 12:38 and his approved mock-up of 12:45), the real page (an INVENTED client): the Estate protection (Capital Legacy) block is gone
   from Personal & group risk cover and sits on Medical, will & short-term, after the Will and before Short-term insurance, with the values a file saved by 6.5 holds; the PDF prints it
   there. Fails on 6.5. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], shots = process.argv[4] || require('os').tmpdir();
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + dir + '/index.html');
  ok(await p.evaluate(() => /^6\.([678]|7\.[12]|8\.1)$/.test(FF.schema.version)), '0. the page is 6.6 or later');
  const file = await p.evaluate(() => {
    const S = FF.store.blank(), set = (id, v) => FF.store.setField(S, id, v);
    set('fname', 'Lena'); set('sname', 'Voss'); set('date', '01/12/2026'); set('has_risk', 'Yes');
    FF.store.addRow(S, 'risk', { prov: 'Liberty', spend: 'R 1 520.45', broker: 'Paul K' });
    set('will', 'Yes'); set('has_legacy', 'Yes'); set('leg_no', 'PN90004321'); set('leg_prem', 'R 455.10'); set('n_legacy', 'Invented legacy note');
    const j = JSON.parse(FF.store.toJSON(S)); j.schema = '6.5'; return JSON.stringify(j);
  });
  await p.evaluate(t => FF.app.openFile(new File([t], 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json', { type: 'application/json' })), file);
  await p.waitForTimeout(500);
  const go = async re => { await p.evaluate(src => { const r = new RegExp(src); const n = [...document.querySelectorAll('.nav button')].find(x => r.test(x.innerText)); if (n) n.click(); }, re); await p.waitForTimeout(300); };
  await go('Personal & group risk');
  const risk = await p.evaluate(() => document.querySelector('main, #main, body').innerText);
  ok(!/Estate protection \(Capital Legacy\)/i.test(risk) && !/PN90004321/.test(risk), '1. Personal & group risk cover has no Estate protection block');
  await p.screenshot({ path: shots + '/r66-risk.png', fullPage: true });
  await go('Medical, will');
  const o = await p.evaluate(() => { const t = document.body.innerText, w = t.search(/\bWill\b/), e = t.search(/Estate protection \(Capital Legacy\)/i), s = t.search(/Short-term insurance/i); const v = id => { const el = document.querySelector('[data-id="' + id + '"] input, [data-id="' + id + '"] select, [data-id="' + id + '"] textarea, #f_' + id); return el ? el.value : (FF.app.state.f[id] || {}).v; }; return { w, e, s, no: v('leg_no'), prem: FF.app.state.f.leg_prem.v, st: FF.app.state.f.leg_no.st }; });
  ok(o.e > o.w && o.s > o.e, '2. Medical, will & short-term: the Estate protection block after the Will, before Short-term insurance (' + o.w + ' < ' + o.e + ' < ' + o.s + ')');
  ok(o.no === 'PN90004321' && /455/.test(o.prem) && o.st === 'confirmed', '3. the values a 6.5 file held are kept, with their status: ' + JSON.stringify(o));
  await p.screenshot({ path: shots + '/r66-medical.png', fullPage: true });
    const txt = await p.evaluate(() => { const rec = []; const mk = () => { const d = { lastAutoTable: { finalY: 0 }, pages: 1 }; ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'addImage', 'setPage', 'roundedRect', 'circle', 'setLineDash', 'link', 'setProperties'].forEach(n => { d[n] = () => d; }); d.text = s => { [].concat(s).forEach(x => rec.push(String(x))); return d; }; d.getTextWidth = s => String(s).length * 1.8; d.splitTextToSize = s => [String(s)]; d.addPage = () => { d.pages++; return d; }; d.getNumberOfPages = () => d.pages; d.autoTable = o => { const rows = [].concat(o.head || [], o.body || []); rows.forEach(r => rec.push((Array.isArray(r) ? r : []).map(c => String(c && typeof c === 'object' ? c.content : c)).join(' | '))); d.lastAutoTable = { finalY: d.lastAutoTable.finalY + 10 }; return d; }; d.output = () => ''; d.save = () => {}; return d; }; const keep = window.jspdf; window.jspdf = { jsPDF: function () { return mk(); } }; try { FF.pdf.build(FF.app.state); } finally { window.jspdf = keep; } return rec.join('\n'); });
  const iW = txt.search(/\nWill\b|WILL/), iE = txt.indexOf('PN90004321'), iS = txt.search(/SHORT-TERM INSURANCE|Short-term insurance/), iR = txt.search(/PERSONAL & GROUP RISK|Personal & group risk/);
  ok(iE > iW && iE < iS && iE > iR, '4. the PDF prints the plan on Medical, will & short-term, after the Will (' + [iR, iW, iE, iS].join(' ') + ')');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close();
  process.exit(bad ? 1 : 0);
})();
