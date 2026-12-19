const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'); const dir = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:' + srv.address().port + '/'); await p.click('.nav button[data-sec="info"]');   // 6.8: the form opens on Meeting info
  const draft = () => p.evaluate(() => ({ json: localStorage.getItem('wr-fact-find-draft'), dirty: localStorage.getItem('wr-fact-find-draft-dirty') }));
  const typeName = async n => { await p.fill('[data-f="fname"]', n); await p.press('[data-f="fname"]', 'Tab'); await p.waitForTimeout(200); };
  // a fake place to save to: a file handle that keeps what is written in memory
  const fakePicker = mode => p.evaluate(mode => {
    window.__file = { text: '' };
    const handle = { name: 'Thandi.json', requestPermission: () => Promise.resolve('granted'),
      createWritable: () => Promise.resolve({ write: blob => blob.text().then(t => { window.__file.pending = t; }), close: () => { window.__file.text = window.__file.pending; return Promise.resolve(); } }),
      getFile: () => mode === 'different' ? Promise.resolve({ text: () => Promise.resolve(window.__file.text + ' ') }) : mode === 'unreadable' ? Promise.reject(new Error('no')) : Promise.resolve({ text: () => Promise.resolve(window.__file.text) }) };
    window.showSaveFilePicker = o => { (window.__suggested = window.__suggested || []).push(o && o.suggestedName); return Promise.resolve(handle); };
  }, mode);

  // 1. work that is not saved is in the browser's draft
  await typeName('Thandi');
  let d = await draft(); ok(d.dirty === '1' && /Thandi/.test(d.json || ''), 'unsaved work is kept as a draft in the browser');

  // 2. a save that is read back and matches clears the draft, and the file holds the work
  await fakePicker('same'); await p.click('#btnSave'); await p.waitForTimeout(600);
  d = await draft(); ok(d.json === null && d.dirty === '0', 'after a verified save the draft (and the client\'s details) are gone from the browser: ' + JSON.stringify({ json: d.json && d.json.slice(0, 20), dirty: d.dirty }));
  ok(await p.evaluate(() => /Thandi/.test(window.__file.text)), 'the saved file holds the client\'s details');
  ok(await p.evaluate(() => FF.app.state.f.fname.v === 'Thandi'), 'the form on the screen is untouched');
  // the first save of a client's file, and the PDF, are suggested the same name: "Fact Find (Audio to Text) - dd.mm.yy - (Name Surname)"
  const p2 = await p.context().newPage(); await p2.goto('http://localhost:' + srv.address().port + '/');
  await p2.evaluate(() => {
    window.__s = []; const mem = { t: '', text: '' };
    const h = { name: 'f.json', requestPermission: () => Promise.resolve('granted'), createWritable: () => Promise.resolve({ write: b => b.text().then(t => { mem.t = t; }), close: () => { mem.text = mem.t; return Promise.resolve(); } }), getFile: () => Promise.resolve({ text: () => Promise.resolve(mem.text) }) };
    window.showSaveFilePicker = o => { window.__s.push(o && o.suggestedName); return Promise.resolve(h); };
    FF.store.setField(FF.app.state, 'date', '04/11/2026'); FF.store.setField(FF.app.state, 'fname', 'Sitamah'); FF.store.setField(FF.app.state, 'sname', 'Nathoo'); FF.app.redraw();
  });
  await p2.click('#btnSave'); await p2.waitForTimeout(500); await p2.click('#btnPdf'); await p2.waitForTimeout(800);
  const sug = await p2.evaluate(() => window.__s); await p2.close();
  const upd = (() => { const d = new Date(), t = n => (n < 10 ? '0' : '') + n; return ' - updated ' + t(d.getDate()) + '.' + t(d.getMonth() + 1) + '.' + t(d.getFullYear() % 100); })();          // Fact Find 6.2: saved on a later day than the first meeting
  ok(sug[0] === 'Fact Find (Audio to Text) - 04.11.26 - (Sitamah Nathoo)' + (new Date() > new Date(2026, 10, 4, 23, 59) ? upd : '') + '.json', 'the first save of the client\'s file is suggested the new name: ' + JSON.stringify(sug[0]));
  ok(sug[1] === 'Fact Find (Audio to Text) - 04.11.26 - (Sitamah Nathoo).pdf', 'Save PDF is suggested the same name, ending .pdf: ' + JSON.stringify(sug[1]));
  // 3. more typing makes a draft again
  await typeName('Thandi Z'); d = await draft(); ok(d.dirty === '1' && /Thandi Z/.test(d.json || ''), 'typing again keeps a draft again');

  // 4. a save whose file does not match: the draft stays, and the form says so
  await fakePicker('different'); await p.click('#btnSaveAs'); await p.waitForTimeout(600);                                   // Save as: a new file, so the (fake) picker is asked
  d = await draft(); ok(d.dirty === '1' && /Thandi Z/.test(d.json || ''), 'if the saved file does not match, the draft stays');
  ok(/does not match the form/.test(await p.evaluate(() => document.querySelector('#toast').textContent)), 'and the adviser is told');
  // 5. a file that cannot be read back: saved, but the draft stays (nothing was checked)
  await fakePicker('unreadable'); await p.click('#btnSaveAs'); await p.waitForTimeout(600);
  d = await draft(); ok(/Thandi Z/.test(d.json || ''), 'if the file cannot be checked, the draft stays');
  // 6. a plain download (a browser with no save window): the draft stays too
  await p.evaluate(() => { window.showSaveFilePicker = undefined; }); await typeName('Thandi Zulu');
  const dl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null); await p.click('#btnSave'); await dl; await p.waitForTimeout(400);
  d = await draft(); ok(/Thandi Zulu/.test(d.json || ''), 'after a plain download the draft stays (the download cannot be checked)');

  // 7. New: nothing is left; and after a verified save a reload offers nothing back
  await fakePicker('same'); await typeName('Sipho'); await p.click('#btnSaveAs'); await p.waitForTimeout(600);
  await p.reload(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById('restoreDraft') && FF.app.state.f.fname.v === ''), 'after a verified save, reopening the page offers nothing back and shows a blank form');
  d = await draft(); ok(d.json === null, 'and nothing of the client is left in the browser');

  // 8. two keys, two labels, two dates
  await p.evaluate(() => { const t = new Date(), add = n => { const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    FF.lookup.saveSettings({ apiKey: 'sk-ant-test', expires: add(27), openaiKey: 'sk-test', openaiExpires: add(9), voiceModel: 'claude-sonnet-5-5', model: 'claude-sonnet-5-5', openaiModel: 'gpt-4o-transcribe' }); FF.app.redraw(); });
  const chips = await p.evaluate(() => ['#keyState', '#keyState2'].map(s => { const e = document.querySelector(s); return { text: e.textContent, hidden: e.hidden, color: e.style.color }; }));
  ok(chips[0].text === '27 days left' && !chips[0].hidden && chips[1].text === '9 days left' && /warn/.test(chips[1].color), 'the top bar shows each key\'s days in its own row (4.3: the row says Anthropic or OpenAI): ' + JSON.stringify(chips));
  ok(await p.evaluate(() => [...document.querySelectorAll('#svcTable tbody tr')].map(r => r.cells[0].textContent).join('|') === 'Anthropic|OpenAI' && !document.getElementById('svcTable').hidden), 'the rows are named Anthropic and OpenAI (not Claude)');
  await p.click('#btnSettings'); await p.waitForTimeout(250);
  const labels = await p.evaluate(() => ['setExpires', 'setOpenaiExpires', 'setOpenaiPrice'].map(id => { const e = document.getElementById(id); return e && e.closest('label').innerText.trim().split('\n')[0]; }));
  ok(labels.join('|') === 'Anthropic key expires on|OpenAI key expires on|OpenAI speech price (US$ per minute)', 'Settings has both expiry dates, each labelled: ' + labels.join(' | '));
  ok(await p.evaluate(() => document.getElementById('setExpires').value !== '' && document.getElementById('setOpenaiExpires').value !== ''), 'both dates are filled in from what was saved');
  await p.click('#setForget'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('setExpires').value === '' && document.getElementById('setOpenaiExpires').value === '' && document.querySelector('#keyState').hidden && document.querySelector('#keyState2').hidden), 'Remove saved keys clears both dates and both chips');
  await p.click('#setCancel');

  // 9. the OpenAI speech cost
  await p.evaluate(() => { FF.lookup.saveSettings({ apiKey: '', openaiKey: 'sk-test', openaiModel: 'gpt-4o-transcribe', model: 'claude-sonnet-5-5', voiceModel: 'claude-sonnet-5-5' }); FF.app.redraw(); FF.app.spendSpeech(60, 'gpt-4o-transcribe'); FF.app.spendSpeech(30, 'gpt-4o-transcribe'); });
  const cost = await p.evaluate(() => { const e = document.querySelector('#speechCostState'); return { text: e.textContent, hidden: e.hidden, title: e.title, claudeHidden: document.querySelector('#costState').hidden }; });
  ok(!cost.hidden && cost.text === 'US$0.0090' && /2 spoken lines/.test(cost.title) && /1\.5 minutes/.test(cost.title), 'the OpenAI speech cost is shown, apart from Claude\'s: ' + cost.text + ' | ' + cost.title.slice(0, 70));
  await p.evaluate(() => { FF.lookup.saveSettings({ apiKey: '', openaiKey: 'sk-test', openaiModel: 'gpt-4o-transcribe', openaiPrice: '0.01', model: 'claude-sonnet-5-5', voiceModel: 'claude-sonnet-5-5' }); FF.app.spendSpeech(60, 'gpt-4o-transcribe'); });
  ok((await p.evaluate(() => document.querySelector('#speechCostState').textContent)) === 'US$0.019', 'a price typed in Settings is used for the next lines');
  const back = await p.evaluate(() => { const s = FF.store.fromJSON(FF.store.toJSON(FF.app.state)); return s.openai; });
  ok(back.calls === 3 && Math.round(back.seconds) === 150, 'the cost is saved with the Fact Find: ' + JSON.stringify(back));
  await p.evaluate(() => { FF.lookup.saveSettings({ apiKey: '', openaiKey: '', model: 'claude-sonnet-5-5', voiceModel: 'claude-sonnet-5-5' }); FF.app.setState(FF.store.blank()); });
  ok(await p.evaluate(() => document.querySelector('#speechCostState').hidden), 'with no OpenAI key and no spending, the chip is not shown');

  // the top bar still fits at a working width
  await p.evaluate(() => { FF.lookup.saveSettings({ apiKey: 'sk-ant-test', expires: '2027-01-01', openaiKey: 'sk-test', openaiExpires: '2027-01-01', model: 'claude-sonnet-5-5', voiceModel: 'claude-sonnet-5-5' }); FF.app.setState(Object.assign(FF.store.blank(), { openai: { usd: 0.0123, seconds: 120, calls: 4 }, claude: Object.assign(FF.store.blankTally(), { usd: 0.05, calls: 3 }) })); });
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scrolling with all four chips at 1280 wide');

  // the four chips sit together at the far right of the title row, in order
  const where = () => p.evaluate(() => {
    const top = document.querySelector('.top'), cs = getComputedStyle(top), right = top.getBoundingClientRect().right - parseFloat(cs.paddingRight), brand = document.querySelector('.top .brand').getBoundingClientRect();
    const ids = ['#keyState', '#keyState2', '#costState', '#speechCostState'], q = i => document.querySelector(i).getBoundingClientRect(), tb = document.querySelector('#svcTable').getBoundingClientRect();
    return { gap: right - tb.right, order: q('#keyState').right <= q('#costState').left + 1 && q('#keyState2').right <= q('#speechCostState').left + 1 && q('#keyState').bottom <= q('#keyState2').top + 2, sameRow: tb.top < brand.bottom, visible: ids.every(i => !document.querySelector(i).hidden) && !document.querySelector('#svcTable').hidden };
  });
  for (const w of [1280, 1500, 1920]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200);
    const c = await where();
    ok(c.visible && c.order && c.sameRow && c.gap >= -1 && c.gap < 6, 'the keys and costs table is at the far right of the title row, key left of its cost, Anthropic above OpenAI, at ' + w + ' wide ' + JSON.stringify(c));
  }

  // the client's name and the save state are centred directly above the meeting, voice and listen buttons, and nothing overlaps (also with a long name)
  const centred = () => p.evaluate(() => {
    const m = document.querySelector('.top .tmid').getBoundingClientRect(), g = document.querySelector('.top .actions .mid').getBoundingClientRect(), l = document.querySelector('.top .tleft').getBoundingClientRect(), c = document.querySelector('.top .chips').getBoundingClientRect();
    return { off: Math.round(((m.left + m.right) / 2) - ((g.left + g.right) / 2)), above: m.bottom <= g.top + 1, clear: l.right <= m.left + 1 && m.right <= c.left + 1 };
  });
  for (const long of [false, true]) {
    await p.evaluate(long => { const s = FF.app.state; FF.store.setField(s, 'fname', long ? 'Maria Magdalena' : 'Thandi'); FF.store.setField(s, 'sname', long ? 'van der Westhuizen-Smith' : 'Dlamini'); FF.app.redraw(); }, long);
    for (const w of [1366, 1500, 1920]) {
      await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(250);
      const c = await centred();
      ok(Math.abs(c.off) <= 2 && c.above && c.clear, 'the client name and save state are centred above the meeting buttons at ' + w + ' wide' + (long ? ' (long name)' : '') + ' ' + JSON.stringify(c));
    }
  }

  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close(); srv.close();
});
