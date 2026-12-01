/* Release 5.9, the real page (an invented client, Johan Pretorius, and a fake Claude).
   - the purpose of the next appointment, said in the meeting ("... to go through the quotes"), is in the follow-up action point (no new box);
   - the action points are in Paul's seven groups, each under a bold heading, with one schedule request per insurer and no "await client response";
   - Business Assurance is priority 2 on Client priorities and quotes needed, with a client decision, and one grey line (Not applicable) for a client who is not a business owner. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], shots = process.argv[4] || require('os').tmpdir();
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.evaluate(() => { localStorage.setItem('wr-fact-find-settings', JSON.stringify({ apiKey: 'sk-ant-test', model: 'claude-opus-5-5', voiceModel: 'claude-sonnet-5-5', expires: '2027-11-15' })); });
  await p.reload();
  await p.evaluate(() => {
    window.__script = {}; window.__points = null; window.__pointsAsked = 0;
    const reply = o => new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(o) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    window.fetch = async (url, init) => {
      const req = JSON.parse(init.body);
      if (req.max_tokens === 0) return new Response('{"content":[],"usage":{}}', { status: 200 });
      const sys = JSON.stringify(req.system || ''), parts = req.messages[0].content, body = JSON.parse(Array.isArray(parts) ? parts[parts.length - 1].text : parts);
      if (/action points for his personal assistant/.test(sys)) { window.__pointsAsked++; return reply(window.__points || { points: [] }); }
      if (body.facts) return reply({ areas: {}, lines: [] });
      if (body.said !== undefined) return reply({ points: [] });
      return reply({ actions: (body.newest && window.__script[body.newest.text]) || [] });
    };
  });
  await p.click('#btnVoice'); await p.waitForTimeout(200);
  const say = async (line, actions, who) => { await p.evaluate(([l, a]) => { window.__script[l] = a; }, [line, actions || []]); await p.evaluate(([l, w]) => FF.app.voiceHear(l, w), [line, who || 'me']); await p.waitForTimeout(450); };
  const S = () => p.evaluate(() => FF.app.state);

  await say('Your name is Johan Pretorius.', [{ do: 'fill', field: 'fname', value: 'Johan' }, { do: 'fill', field: 'sname', value: 'Pretorius' }]);
  await p.evaluate(() => {
    const s = FF.app.state, set = (id, v) => FF.store.setField(s, id, v, 'confirmed');
    set('loa', 'Yes'); set('has_risk', 'Yes'); FF.store.addRow(s, 'risk', { prov: 'Old Mutual' }); set('ps_risk', FF.schema.psClient.risk);
    set('has_inv', 'Yes'); FF.store.addRow(s, 'inv', { type: 'Endowment', prov: 'Old Mutual' }); set('ps_inv', FF.schema.psClient.inv);
    set('bf_fna_req', 'Request a quote'); set('bf_fna_type', 'New Business');
    FF.app.redraw();
  });

  // ---- the purpose of the next appointment, as it was said
  await say('We\'ll meet again next Tuesday at ten to go through the quotes.', [{ do: 'fill', field: 'next_appt', value: '08/12/2027' }, { do: 'fill', field: 'next_time', value: '10:00' }]);
  let s = await S();
  ok(s.f.next_appt.v === '08/12/2027' && s.f.next_time.v === '10:00', 'the date and time are filled: ' + s.f.next_appt.v + ' ' + s.f.next_time.v);
  ok(s.apptPurpose && s.apptPurpose.text === 'go through the quotes', 'the purpose is kept for the action points: ' + JSON.stringify(s.apptPurpose));
  ok(/kept the purpose of the next appointment for the action points: go through the quotes/.test(await p.evaluate(() => FF.app.voiceLog().lines.map(l => (l.page_did || []).join(' | ')).join(' || '))), 'the conversation log says so');
  ok(!(await p.evaluate(() => Object.keys(FF.schema.fieldsById))).some(id => /purpose/i.test(id)), 'no new box for it');

  // ---- the Admin page: the plain points first, in their groups
  await p.click('.nav button[data-sec="admin"]'); await p.waitForTimeout(1300);
  let box = (await S()).f.pa_actions.v;
  ok(/^Sitamah, please action these for the client Johan Pretorius:\n1\. Paperwork\n/.test(box), 'the box opens with the line to Sitamah and the first group: ' + box.split('\n').slice(0, 2).join(' | '));
  ok(/\n10\. Next meeting\n- Set up a follow-up appointment with the client Johan for Wednesday 08\/12\/2027 at 10:00 to go through the quotes\.$/.test(box) || /to go through the quotes\./.test(box), 'the follow-up point says why: ' + box.split('\n').slice(-1)[0]);
  ok((box.match(/Old Mutual policy schedule/g) || []).length === 1 && /Old Mutual policy schedules, asked for in the meeting: personal risk policy and endowment\./.test(box), 'ONE request for Old Mutual, naming both products');
  ok(!/await client response/i.test(box), 'no "await client response"');
  const heads = await p.evaluate(() => [...document.querySelectorAll('[data-field="pa_actions"] .rv .ln.hd')].map(e => e.textContent));
  ok(heads[0] === 'Sitamah, please action these for the client Johan Pretorius:' && heads.includes('1. Paperwork') && heads.includes('2. Personal risk') && heads.includes('10. Next meeting'), 'the group headings are bold in the read view: ' + heads.join(' | '));

  // ---- Claude's points: its groups are kept, and the box is grouped the same way
  await p.evaluate(() => { window.__points = { points: [
    { text: 'Set up a follow-up appointment with the client Johan for Wednesday 08/12/2027 at 10:00 to go through the quotes.', group: 7, from: 'appointment' },
    { text: 'Request a BrightRock Fractured FNA quote (New Business): BR FNA Quote based on Fact Find.', group: 2, from: 'quotes' },
    { text: 'Follow up with the client Johan for the Old Mutual policy schedules, asked for in the meeting: personal risk policy and endowment. Await client response.', group: 1, from: 'schedules' },
    { text: 'Send the client Johan the LOA to sign.', group: 1, from: 'loa' }] }; });
  await p.click('#paRefresh'); await p.waitForTimeout(1500);
  box = (await S()).f.pa_actions.v;
  const lines = box.split('\n');
  ok(lines[1] === '1. Paperwork' && lines.indexOf('2. Personal risk') > 1 && lines.indexOf('10. Next meeting') > lines.indexOf('2. Personal risk'), 'Claude\'s points are in Paul\'s order, whatever order Claude wrote them in: ' + lines.join(' | '));
  ok(!/await client response/i.test(box), 'the waiting Claude wrote is taken off');
  ok(await p.evaluate(() => window.__pointsAsked) >= 1, 'Claude was asked');
  await p.screenshot({ path: shots + '/r59-admin.png' });

  // ---- Business Assurance: priority 2, with a decision; one grey line for a client who is not a business owner
  await p.click('.nav button[data-sec="prio"]'); await p.waitForTimeout(500);
  let biz = await p.evaluate(() => { const s = [...document.querySelectorAll('section.prio')]; const i = s.findIndex(x => x.dataset.prio === 'biz'); return { i, title: s[i].querySelector('h3').textContent, chip: s[i].querySelector('.chip').textContent, na: s[i].classList.contains('na'), dec: !!s[i].querySelector('[data-f="pr_biz"]'), next: s[i + 1] && s[i + 1].querySelector('h3').textContent }; });
  ok(biz.i === 1 && biz.title === '2. Business Assurance' && biz.next === '3. Retirement Planning', 'second, numbered 2, Retirement Planning is 3: ' + JSON.stringify(biz));
  ok(biz.na && biz.chip === 'Not applicable' && !biz.dec, 'not a business owner: one grey line, Not applicable');
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'bizowner', 'Yes', 'confirmed'); FF.app.redraw(); });
  await p.waitForTimeout(300);
  biz = await p.evaluate(() => { const x = document.querySelector('section.prio[data-prio="biz"]'); return { chip: x.querySelector('.chip').textContent, na: x.classList.contains('na'), dec: !!x.querySelector('[data-f="pr_biz"]'), cm: !!x.querySelector('[data-f="pr_biz_cm"]'), opts: [...x.querySelectorAll('[data-f="pr_biz"] option')].map(o => o.value).filter(Boolean) }; });
  ok(!biz.na && biz.chip === 'Not yet discussed' && biz.dec && biz.cm, 'a business owner: the client decision and the comments box: ' + JSON.stringify(biz));
  ok(biz.opts.length === 4 && biz.opts.includes('Client needs to check their budget'), 'with the four answers: ' + biz.opts.join(' | '));
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'pr_biz', FF.schema.PRIORITY, 'confirmed'); FF.app.redraw(); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector('section.prio[data-prio="biz"]').classList.contains('p1')), 'a priority turns it green');
  await p.screenshot({ path: shots + '/r59-biz.png' });
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
