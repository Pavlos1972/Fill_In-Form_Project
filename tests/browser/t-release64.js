/* Fact Find 6.4 (Paul's GO 08/12 11:29, option A), the real page (an INVENTED client, a fake Claude): the Estate protection (Capital Legacy) block on the Personal & group risk cover page,
   its details only when Yes, a legacy plan Claude put in Existing personal risk policies goes to the block instead, the will at Capital Legacy asks about it, and the PDF prints the block. Fails on 6.3. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], shots = process.argv[4] || require('os').tmpdir();
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.evaluate(() => { localStorage.setItem('wr-fact-find-settings', JSON.stringify({ apiKey: 'sk-ant-test', model: 'claude-opus-5-5', voiceModel: 'claude-sonnet-5-5', expires: '2026-11-15' })); });
  await p.reload();
  await p.evaluate(() => {
    window.__script = {};
    window.fetch = async (url, init) => {
      const req = JSON.parse(init.body);
      if (req.max_tokens === 0) return new Response('{"content":[],"usage":{}}', { status: 200 });
      const parts = req.messages[0].content, body = JSON.parse(Array.isArray(parts) ? parts[1].text : parts);
      if (body.said !== undefined) {                                                  // the notes call: the points, or a failure
        const pts = (window.__points || {})[body.said];
        if (pts === 'fail') return new Response('{}', { status: 500 });
        return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ points: pts || [] }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      const t = body.newest.text;
      const a = window.__script[t] || [];
      return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ actions: a }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  });
  await p.click('#btnVoice'); await p.waitForTimeout(200);
  const say = async (line, actions, who) => { await p.evaluate(([l, a]) => { window.__script[l] = a; }, [line, actions || []]); await p.evaluate(([l, w]) => FF.app.voiceHear(l, w), [line, who || 'me']); await p.waitForTimeout(250); };
  ok(await p.evaluate(() => /^6\.([45678]|7\.[12]|8\.1)$/.test(FF.schema.version)), '0. the page is 6.4 or later');
  await p.evaluate(() => { const S = FF.app.state; FF.store.setField(S, 'fname', 'Daniel'); FF.store.setField(S, 'sname', 'Invented'); FF.store.setField(S, 'has_risk', 'Yes'); FF.app.redraw(); const n = [...document.querySelectorAll('.nav button')].find(x => /Medical, will/.test(x.innerText)); if (n) n.click(); });
  await p.waitForTimeout(200);
  const blk = () => p.evaluate(() => /Estate protection \(Capital Legacy\)/i.test(document.querySelector('main, #main, .main').innerText));
  ok(await blk(), '1. the Estate protection (Capital Legacy) block is on the Medical, will & short-term page (Fact Find 6.6; on Personal & group risk cover in 6.4 and 6.5)');
  const vis = id => p.evaluate(i => { const e = document.querySelector('[data-f="' + i + '"]'); return !!e && e.checkVisibility(); }, id);
  ok(await vis('has_legacy') && !(await vis('leg_no')), '2. the question shows; its details stay hidden until Yes');
  await say('I also have a Capital Legacy plan, about six hundred a month.', [{ do: 'row', list: 'risk', values: { prov: 'Capital Legacy', notes: 'Legacy protection plan', spend: 'R 600.00' } }], 'client');
  const st = await p.evaluate(() => ({ risk: FF.app.state.l.risk.length, has: FF.app.state.f.has_legacy, prov: FF.app.state.f.leg_prov.v, prem: FF.app.state.f.leg_prem.v }));
  ok(st.risk === 0, '3. the legacy plan is NOT a personal risk row: ' + st.risk);
  ok(st.has.v === 'Yes' && st.has.st === 'heard' && st.prov === 'Capital Legacy' && /600/.test(st.prem), '3. it fills the Estate protection block (heard): ' + JSON.stringify(st));
  ok(await vis('leg_no') && await vis('leg_val'), '4. Yes opens the details');
  await p.screenshot({ path: shots + '/r64-block.png', fullPage: true });
  await p.evaluate(() => { const S = FF.app.state; FF.store.setField(S, 'has_legacy', ''); FF.store.setField(S, 'will', 'Yes'); FF.store.setField(S, 'will_where', 'Capital Legacy'); FF.app.redraw(); });
  ok(await p.evaluate(() => FF.validate.check(FF.store.ctxFor(FF.app.state)).some(x => x.id === 'has_legacy' && /Capital Legacy/.test(x.msg))), '5. the will at Capital Legacy with the block unanswered: an amber check');
  await p.evaluate(() => { const S = FF.app.state; FF.store.setField(S, 'has_legacy', 'Yes'); FF.store.setField(S, 'leg_no', 'PN90001234'); FF.store.setField(S, 'leg_val', 'R 590 000.00'); FF.app.redraw(); });
  const txt = await p.evaluate(() => { const rec = []; const mk = () => { const d = { lastAutoTable: { finalY: 0 }, pages: 1 }; ['setDrawColor', 'setLineWidth', 'line', 'setFont', 'setFontSize', 'setTextColor', 'setFillColor', 'rect', 'addImage', 'setPage', 'roundedRect', 'circle', 'setLineDash', 'link', 'setProperties'].forEach(n => { d[n] = () => d; }); d.text = s => { [].concat(s).forEach(x => rec.push(String(x))); return d; }; d.getTextWidth = s => String(s).length * 1.8; d.splitTextToSize = s => [String(s)]; d.addPage = () => { d.pages++; return d; }; d.getNumberOfPages = () => d.pages; d.autoTable = o => { [].concat(o.head || [], o.body || []).forEach(r => (Array.isArray(r) ? r : []).forEach(c => rec.push(String(c && typeof c === 'object' ? c.content : c)))); d.lastAutoTable = { finalY: d.lastAutoTable.finalY + 10 }; return d; }; d.output = () => ''; d.save = () => {}; return d; }; const keep = window.jspdf; window.jspdf = { jsPDF: function () { return mk(); } }; try { FF.pdf.build(FF.app.state); } finally { window.jspdf = keep; } return rec.join('\n'); });
  ok(/Estate protection \(Capital Legacy\)/.test(txt) && /PN90001234/.test(txt) && /590 000/.test(txt), '6. the PDF prints the block on that page');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close();
  process.exit(bad ? 1 : 0);
})();
