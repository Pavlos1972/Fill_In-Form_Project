/* Fact Find 6.7.2 (Paul 16/12, a real review meeting: 8 of 10 page changes were clicks): on the real page, a page named first by the adviser moves the screen as the line is heard; "let's go to the next
   section" moves; the client's words, a question about one box and the Client priorities talk never move it; a decrease is written as a decrease; medical aid being cancelled is Not a priority with the reason.
   Claude is faked: it answers from a table, the way the real one did in the meeting. Invented values only. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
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
      const parts = req.messages[0].content, body = JSON.parse(Array.isArray(parts) ? parts[parts.length - 1].text : parts), t = body.newest.text;
      await new Promise(r => setTimeout(r, 400));                                             // Claude takes a moment: the move must not wait for it
      return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ actions: window.__script[t] || [] }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  });
  await p.click('#btnVoice'); await p.waitForTimeout(200);
  const page = () => p.evaluate(() => (document.querySelector('.nav button[aria-current="true"]') || {}).dataset.sec);
  const say = async (line, actions, who, wait) => { await p.evaluate(([l, a]) => { window.__script[l] = a; }, [line, actions || []]); await p.evaluate(([l, w]) => FF.app.voiceHear(l, w), [line, who || 'me']); await p.waitForTimeout(wait == null ? 900 : wait); };
  const goto = sec => p.click('.nav button[data-sec="' + sec + '"]');

  ok(await page() === 'mtginfo', 'starts on Meeting info (6.8: the first page)');
  await say('Occupation, I\'m going to leave you down with the same', [{ do: 'cmd', cmd: 'next' }], 'me', 150);
  ok(await page() === 'occ', 'a page named first moves the screen as it is heard, before Claude answers: ' + await page());
  await p.waitForTimeout(800);
  await say('Okay, let\'s go to the next section');
  ok(await page() === 'income', '"let\'s go to the next section" moves on: ' + await page());
  await say('And your debts?', [{ do: 'section', section: 'debts' }]);
  ok(await page() === 'debts', 'a heading put as a question moves too: ' + await page());
  await say('And your medical aid?', [{ do: 'section', section: 'other' }, { do: 'ask', field: 'ma' }], 'client');
  ok(await page() === 'debts', 'the client\'s words never move the screen');
  await say('And the balance?', [{ do: 'section', section: 'retire' }]);
  ok(await page() === 'debts', 'a question about a box does not move the screen');
  await goto('retire'); await p.waitForTimeout(200);
  await say('And your medical aid?', [{ do: 'section', section: 'other' }, { do: 'ask', field: 'ma' }]);
  ok(await page() === 'other', 'the meeting\'s "And your medical aid?" moves to Medical, will and short-term: ' + await page());
  ok(await p.evaluate(() => FF.app.voice.target === 'ma'), 'and points at the medical aid box (Claude\'s move is not made twice)');

  await goto('prio'); await p.waitForTimeout(200);
  await say('Medical aid is going to be cancelled.', [{ do: 'fill', field: 'pr_med', value: 'Priority: client agrees' }]);
  ok(await page() === 'prio', 'on Client priorities the talk about medical aid stays on that page');
  const f = id => p.evaluate(i => FF.app.state.f[i].v, id);
  ok(await f('pr_med') === 'Not a priority', 'a product being cancelled is Not a priority: ' + await f('pr_med'));
  ok(/going to be cancelled/i.test(await f('pr_med_cm')), 'with the reason in its comments (the box drops its own name, as always): ' + await f('pr_med_cm'));
  await say('Retirement planning, that\'s not a priority.', [{ do: 'fill', field: 'pr_ra', value: 'Not a priority' }]);
  ok(await page() === 'prio', 'a priority area named first does not leave Client priorities');

  await p.evaluate(() => { FF.store.setField(FF.app.state, 'bf_chg_req', 'Request a quote', 'typed'); FF.store.setField(FF.app.state, 'bf_chg_type', 'Servicing', 'typed'); FF.app.redraw(); });
  // 6.8 (D5): What to change is a text box on the card (bf_chg_what); the old list stays in the file, off screen and off voice
  await say('We are going to decrease the whole of life cover.', [{ do: 'fill', field: 'bf_chg_what', value: 'Life cover: decrease the whole of life cover' }]);
  ok(/decrease the whole of life cover/i.test(await f('bf_chg_what')), 'a decrease is written into What to change: ' + await f('bf_chg_what'));
  ok(await p.evaluate(() => FF.app.state.l.rq.some(r => r.d.kind === 'chg' && /decrease/i.test(r.d.what)) && !document.querySelector('[data-add="bfchg"]')), 'What to change is the text of the Benefit change card, not the old list');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); process.exit(bad ? 1 : 0);
})();
