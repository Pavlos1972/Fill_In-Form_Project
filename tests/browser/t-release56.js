/* Release 5.6, the real page (invented debts and policies, a fake Claude).
   - The adviser asks "any kind of credit life with the bank?" while the talk is on debt 3; the page used to read "credit life" as the Credit card type,
     move the talk to the credit card row, and put the client's No (which Claude gave for debt 3) on the credit card's Credit life, which was Yes.
   - An endowment and a retirement optimizer that Claude put in Existing personal risk policies go to Investments and Retirement annuities, or are left out when those lists hold them already.
   - A note in Afrikaans is never written as it was heard: it is noted in English when Claude translates it, and not at all when Claude cannot.
   The other 5.6 fixes (the doubled "the client", the appointment point, filler words, the prompts) are pinned by unit tests: tests/release-56.test.js, action-points-sitamah.test.js, release-38.test.js. */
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
  const debts = () => p.evaluate(() => FF.app.state.l.debts.map(r => ({ type: r.d.type, prov: r.d.prov, cl: r.d.cl, term: r.d.term })));
  const cur = () => p.evaluate(() => FF.app.voice.rowCur.debts);

  // three invented debts; the first has credit life; the talk is on the third
  await p.evaluate(() => {
    const s = FF.app.state;
    FF.store.setField(s, 'has_debts', 'Yes');
    FF.store.addRow(s, 'debts', { type: 'Credit card', prov: 'Nedbank', desc: 'Credit card Nedbank', cl: 'Yes' }, 'confirmed');
    FF.store.addRow(s, 'debts', { type: 'Vehicle finance', prov: 'Nedbank', desc: 'Vehicle finance Nedbank bank' }, 'confirmed');
    FF.store.addRow(s, 'debts', { type: 'Home loan', prov: 'Capitec', desc: 'Home loan Capitec', term: '36' }, 'confirmed');
    FF.app.voice.rowCur.debts = 2; FF.app.redraw();
    const n = [...document.querySelectorAll('.nav button')].find(x => /Debts/.test(x.innerText)); if (n) n.click();
  });
  await p.waitForTimeout(200);

  await say('And do you have any kind of credit life with the bank?', [{ do: 'ask', list: 'debts', row: 3, col: 'cl' }], 'me');
  ok(await cur() === 2, 'the question about credit life leaves the talk on debt 3 (it used to move to the credit card row): row ' + await cur());
  ok(await p.evaluate(() => FF.app.voice.target === 'debts:2:cl'), 'the page points at Credit life of debt 3: ' + await p.evaluate(() => FF.app.voice.target));

  await say('No, nothing like that.', [{ do: 'cell', list: 'debts', row: 3, col: 'cl', value: 'No' }], 'client');
  let d = await debts();
  ok(d[2].cl === 'No', 'the client\'s No is on debt 3: ' + JSON.stringify(d));
  ok(d[0].cl === 'Yes', 'and the credit card still has its Yes: ' + JSON.stringify(d));

  await p.screenshot({ path: shots + '/r56-debts.png' });

  // a credit card can still be named
  await say('And on the credit card, any credit life?', [], 'me');
  ok(await cur() === 0, 'naming the credit card moves the talk to it: row ' + await cur());

  // an endowment and a retirement optimizer are not personal risk cover
  await p.evaluate(() => {
    const st = FF.app.state;
    ['has_risk', 'has_inv', 'has_ra'].forEach(k => FF.store.setField(st, k, 'Yes'));
    FF.app.redraw();
    const n = [...document.querySelectorAll('.nav button')].find(x => /risk cover/i.test(x.innerText)); if (n) n.click();
  });
  const lists = () => p.evaluate(() => ({ risk: FF.app.state.l.risk.map(r => r.d), inv: FF.app.state.l.inv.map(r => r.d), ra: FF.app.state.l.ret_ra.map(r => r.d) }));
  await say("Ek het 'n endowment en 'n retirement optimizer by Sanlam.", [
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Endowment' } },
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Retirement optimizer' } },
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Income protection' } }], 'client');
  let L = await lists();
  ok(L.risk.length === 1 && /Income protection/.test(L.risk[0].notes), 'only the income protection stays in Existing personal risk policies: ' + JSON.stringify(L.risk));
  ok(L.inv.length === 1 && L.inv[0].type === 'Endowment' && /Sanlam/.test(L.inv[0].prov), 'the endowment is a row of Investments: ' + JSON.stringify(L.inv));
  ok(L.ra.length === 1 && /Sanlam/.test(L.ra[0].prov), 'the retirement optimizer is a row of Retirement annuities: ' + JSON.stringify(L.ra));
  await say('And the same two again, Sanlam endowment and Sanlam RA.', [
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Endowment' } },
    { do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'RA' } }], 'client');
  L = await lists();
  ok(L.risk.length === 1 && L.inv.length === 1 && L.ra.length === 1, 'said again, nothing is added anywhere (the lists hold them already): risk ' + L.risk.length + ', investments ' + L.inv.length + ', retirement annuities ' + L.ra.length);
  await p.screenshot({ path: shots + '/r56-risk.png' });

  // a row that names a risk benefit as well stays in personal risk (the adviser splits it)
  await say('Life cover plus an endowment.', [{ do: 'row', list: 'risk', values: { prov: 'Sanlam', notes: 'Life cover plus an endowment' } }], 'client');
  L = await lists();
  ok(L.risk.length === 2 && L.inv.length === 1, 'a policy that names life cover as well as an endowment stays in personal risk: risk ' + L.risk.length + ', investments ' + L.inv.length);

  // an Afrikaans answer fills a box: a name, an amount said in Afrikaans words, a Nee
  await p.evaluate(() => { const st = FF.app.state; FF.store.setField(st, 'employed', 'Yes'); FF.app.redraw(); const n = [...document.querySelectorAll('.nav button')].find(x => /Occupation/.test(x.innerText)); if (n) n.click(); });
  await say('Ek werk by Laerskool Ons Kinders.', [{ do: 'fill', field: 'employer', value: 'Laerskool Ons Kinders' }], 'client');
  ok(await p.evaluate(() => FF.app.state.f.employer.v) === 'Laerskool Ons Kinders', 'an employer with an Afrikaans name is written as it is: ' + await p.evaluate(() => FF.app.state.f.employer.v));
  await p.evaluate(() => { const n = [...document.querySelectorAll('.nav button')].find(x => /Debts/.test(x.innerText)); if (n) n.click(); FF.app.voice.rowCur.debts = 2; });
  await say('Die paaiement is sewe duisend rand per maand.', [{ do: 'cell', list: 'debts', row: 3, col: 'inst', value: 'R 7000' }], 'client');
  d = await debts();
  ok(await p.evaluate(() => /7 000/.test(FF.app.state.l.debts[2].d.inst)), 'an amount said in Afrikaans words is written on the debt: ' + await p.evaluate(() => FF.app.state.l.debts[2].d.inst));
  await say('Nee, ek het nie.', [{ do: 'cell', list: 'debts', row: 3, col: 'surety', value: 'No' }], 'client');
  ok(await p.evaluate(() => FF.app.state.l.debts[2].d.surety) === 'No', 'a Nee fills a Yes / No box with No: ' + await p.evaluate(() => FF.app.state.l.debts[2].d.surety));

  // Afrikaans is never written as it was heard
  await p.evaluate(() => { window.__points = { 'Ons bly ook in Pretoria, jou suster.': 'fail', 'Ek dink hy is nie baie lekker met die plan nie.': ['Client is not very happy with the plan'] }; });
  await say('Let me take some notes.', [{ do: 'cmd', cmd: 'notes' }], 'me');
  const noteBox = () => p.evaluate(() => { const nm = FF.app.voice.noteMode; return nm ? String(FF.app.state.f[nm.id].v) : null; });
  ok(await noteBox() !== null, 'note taking is on');
  await say('Ons bly ook in Pretoria, jou suster.', [], 'client');
  await p.waitForTimeout(400);
  ok(!/bly|suster|Pretoria/i.test(await noteBox()), 'an Afrikaans line Claude cannot translate is not noted as it was heard: ' + JSON.stringify(await noteBox()));
  await say('Ek dink hy is nie baie lekker met die plan nie.', [], 'client');
  await p.waitForTimeout(400);
  const nb = await noteBox();
  ok(/not very happy with the plan/.test(nb) && !/lekker|baie/.test(nb), 'an Afrikaans line is noted in English when Claude translates it: ' + JSON.stringify(nb));

  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close();
  process.exit(bad ? 1 : 0);
})();
