/* Release 5.7, the real page (invented debts and policies, a fake Claude whose replies have the shape of the replies in a test meeting's voice log).
   - "Okay, I also want to talk about your investments." did not move the screen (the small word "also" broke both the move command and the words that let the screen move);
   - what is filled on a page that is not open says so on the screen (one note for a line), and a row made from a line is in the conversation log;
   - a lender said on its own ("Old Mutual") right after the adviser STATED another ("He has a car loan with Wesbank.") no longer replaces it: it is held, with a note and a "heard but not placed" item;
     a correction with a word of correction, a name that answers a question, and a name said twice in a row still replace it.
   The echo of the speech service's hint is pinned in tests/listen.test.js (the engine) and tests/release-57.test.js. */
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
      if (body.said !== undefined) return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ points: [] }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
      const a = window.__script[body.newest.text] || [];
      return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ actions: a }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  });
  await p.click('#btnVoice'); await p.waitForTimeout(200);
  const say = async (line, actions, who) => { await p.evaluate(([l, a]) => { window.__script[l] = a; }, [line, actions || []]); await p.evaluate(([l, w]) => FF.app.voiceHear(l, w), [line, who || 'me']); await p.waitForTimeout(450); };
  const page = () => p.evaluate(() => { const b = document.querySelector('.nav button[aria-current="true"]'); return b ? b.getAttribute('data-sec') : null; });
  const debts = () => p.evaluate(() => FF.app.state.l.debts.map(r => ({ type: r.d.type, prov: r.d.prov, inst: r.d.inst, term: r.d.term })));
  const toast = () => p.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; });
  const did = () => p.evaluate(() => FF.app.voiceLog().lines.map(l => (l.page_did || []).join(' | ')).join(' || '));
  const unplaced = () => p.evaluate(() => (FF.app.state.unplaced || []).map(u => u.text + ' / ' + u.why).join(' || '));

  // ---- on Client info the talk is about other pages: they are filled there, the screen stays, and the screen says so
  ok(await page() === 'mtginfo', 'the test starts on Meeting info (6.8): ' + await page());
  await say('He has a home loan with Capitec, nine thousand rand a month over fifteen years.', [{ do: 'section', section: 'debts' }, { do: 'row', list: 'debts', values: { type: 'Home loan', prov: 'Capitec', inst: '9000', term: '15 years' } }], 'me');
  let d = await debts(), t1 = await toast();
  ok(await page() === 'mtginfo', 'the screen stays on Meeting info: ' + await page());
  ok(d.length === 1 && d[0].prov === 'Capitec' && d[0].term === '180', 'debt 1 is made with its values: ' + JSON.stringify(d));
  ok(/Filled on another page/.test(t1) && /Debts/.test(t1) && /Capitec/.test(t1) && /stays on Meeting info/.test(t1), 'a note on the screen says where it went: "' + t1 + '"');
  ok(/filled debts row 1: Home loan, Capitec, R 9 000.00, 180 months/.test(await did()), 'the conversation log says the row was made: ' + (await did()).slice(0, 200));
  await p.screenshot({ path: shots + '/r57-note.png' });

  await say('He has a car loan with Wesbank.', [{ do: 'row', list: 'debts', values: { type: 'Vehicle finance', prov: 'Wesbank' } }], 'me');
  d = await debts();
  ok(d.length === 2 && d[1].prov === 'Wesbank', 'debt 2 is the car loan with Wesbank: ' + JSON.stringify(d));

  await say('You also have a Discovery endowment and Discovery retirement annuity.', [
    { do: 'section', section: 'inv' }, { do: 'fill', field: 'has_inv', value: 'Yes' }, { do: 'row', list: 'inv', values: { type: 'Endowment', prov: 'Discovery Invest' } },
    { do: 'section', section: 'retire' }, { do: 'fill', field: 'has_ra', value: 'Yes' }, { do: 'row', list: 'ret_ra', values: { prov: 'Discovery' } }], 'me');
  const t2 = await toast();
  ok(await page() === 'mtginfo', 'still on Meeting info after the investment line: ' + await page());
  ok(/Investments \(/.test(t2) && /Retirement funding \(/.test(t2) && (t2.match(/Filled on another page/g) || []).length === 1, 'ONE note for the line names both pages: "' + t2 + '"');
  ok(await p.evaluate(() => FF.app.state.l.inv.length === 1 && FF.app.state.l.ret_ra.length === 1 && FF.app.state.l.risk.length === 0), 'the endowment and the retirement annuity are in their own lists, not in personal risk');

  // ---- a lender said on its own does not replace the one the adviser stated
  await say('Old Mutual', [{ do: 'cell', list: 'debts', row: 2, col: 'prov', value: 'Old Mutual', correction: true }], 'me');
  d = await debts();
  ok(d[1].prov === 'Wesbank', 'debt 2 keeps Wesbank (it used to become Old Mutual): ' + d[1].prov);
  const t3 = await toast();
  ok(/Heard "Old Mutual" on its own/.test(t3) && /stays Wesbank/.test(t3) && /no, it is Old Mutual/.test(t3), 'the screen says it was held and how to change it: "' + t3 + '"');
  ok(/Old Mutual was said on its own/.test(await unplaced()), 'it is in the "heard but not placed" list: ' + await unplaced());
  ok(/did not change Loan provider \/ bank of debts row 2/.test(await did()), 'and in the conversation log');

  await say('No, it is Old Mutual.', [{ do: 'cell', list: 'debts', row: 2, col: 'prov', value: 'Old Mutual', correction: true }], 'me');
  ok((await debts())[1].prov === 'Old Mutual', 'a correction with a word of correction replaces it: ' + (await debts())[1].prov);

  // a name that answers a read-back replaces it
  await say('A personal loan with Investec?', [{ do: 'row', list: 'debts', values: { type: 'Personal loan', prov: 'Investec' } }], 'me');
  ok((await debts())[2] && (await debts())[2].prov === 'Investec', 'debt 3 is made from the read-back: ' + JSON.stringify(await debts()));
  await say('Capitec', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'Capitec', correction: true }], 'me');
  ok((await debts())[2].prov === 'Capitec', 'a name that answers a question replaces the one asked about: ' + (await debts())[2].prov);

  // said twice in a row, it was meant
  await say('The personal loan is with Nedbank.', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'Nedbank', correction: true }], 'me');
  ok((await debts())[2].prov === 'Nedbank', 'a full sentence is a statement and replaces: ' + (await debts())[2].prov);
  await say('FNB', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'FNB', correction: true }], 'me');
  ok((await debts())[2].prov === 'Nedbank', 'FNB on its own is held: ' + (await debts())[2].prov);
  await say('FNB', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'FNB', correction: true }], 'me');
  ok((await debts())[2].prov === 'FNB', 'FNB said twice in a row is meant: ' + (await debts())[2].prov);

  // the client's own bare line is not held (it is the client putting right what the adviser said)
  await say('The car loan is with Standard Bank.', [{ do: 'cell', list: 'debts', row: 2, col: 'prov', value: 'Standard Bank', correction: true }], 'me');
  await say('Wesbank', [{ do: 'cell', list: 'debts', row: 2, col: 'prov', value: 'Wesbank', correction: true }], 'client');
  ok((await debts())[1].prov === 'Wesbank', 'the client\'s bare line replaces what the adviser said: ' + (await debts())[1].prov);

  // the lender is STATED BY THE CLIENT (on a call the client is tagged), then a stray bare name from the adviser: held too
  await say('The personal loan is with Absa.', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'Absa', correction: true }], 'client');
  ok((await debts())[2].prov === 'ABSA', 'the client stated the lender of debt 3 (nobody else in the last lines said it): ' + (await debts())[2].prov);
  await say('Sanlam', [{ do: 'cell', list: 'debts', row: 3, col: 'prov', value: 'Sanlam', correction: true }], 'me');
  ok((await debts())[2].prov === 'ABSA', 'a bare name from the adviser does not replace a lender the CLIENT stated: ' + (await debts())[2].prov);

  // one line that fills five pages: one note, with a cap, and an Undo button that is showing is not wiped
  await say('Several things were said at once: he has high blood sugar, and about the family and the policies.', [      // 6.7.2: a health Yes from the adviser needs words that the client has it
    { do: 'fill', field: 'h_dia', value: 'Yes' }, { do: 'row', list: 'kids', values: { name: 'Anna' } },
    { do: 'row', list: 'inv', values: { type: 'Tax-Free', prov: 'Discovery Invest' } }, { do: 'row', list: 'ret_ra', values: { prov: 'Sanlam' } },
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Income protection' } }], 'me');
  const tm = await toast();
  ok((tm.match(/Filled on another page/g) || []).length === 1 && /and 1 more/.test(tm) && tm.length < 420, 'five pages are one note, four named and "and 1 more": "' + tm + '"');
  p.once('dialog', d => d.accept());
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'fname', 'Testa', 'verify'); FF.app.redraw(); document.getElementById('btnVerifyAll').click(); });
  await p.waitForTimeout(150);
  ok(await p.evaluate(() => !!document.querySelector('#toast .toast-undo')), 'Verify All shows its Undo button');
  await say('And his cholesterol is high.', [{ do: 'fill', field: 'h_chol', value: 'Yes' }], 'me');
  ok(await p.evaluate(() => FF.app.state.f.h_chol.v === 'Yes'), 'the off-page fill itself went through');
  ok(await p.evaluate(() => !!document.querySelector('#toast .toast-undo') && /Verified/.test(document.getElementById('toast').textContent)), 'a voice note does not wipe the Undo button: "' + await toast() + '"');

  // ---- "I also want to talk about ..." moves the screen, on the real page
  await p.evaluate(() => { const n = document.querySelector('.nav button[data-sec="debts"]'); n.click(); });
  await p.waitForTimeout(200);
  ok(await page() === 'debts', 'on the Debts page: ' + await page());
  await say('Okay, I also want to talk about your investments.', [{ do: 'section', section: 'inv' }], 'me');
  ok(await page() === 'inv', 'the sentence of the log moves the screen to Investments (it stayed on Debts): ' + await page());
  await p.screenshot({ path: shots + '/r57-moved.png' });

  await say('You also have a Discovery endowment.', [{ do: 'section', section: 'debts' }], 'me');
  ok(await page() === 'inv', 'a line that only says "also have" does not move it: ' + await page());
  await say('Once we are done here I also want to talk about your debts.', [{ do: 'section', section: 'debts' }], 'me');
  ok(await page() === 'inv', 'a plan for later ("once we are done here I also want to ...") does not move it: ' + await page());
  await say('I also want to talk about your debts.', [{ do: 'section', section: 'debts' }], 'client');
  ok(await page() === 'inv', 'the client\'s words never move the screen: ' + await page());
  await say("Let's just move on to the debts.", [], 'me');
  ok(await page() === 'debts', '"let\'s just move on to the debts" moves it: ' + await page());

  ok(errs.length === 0, 'no script errors: ' + errs.slice(0, 3).join(' / '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
