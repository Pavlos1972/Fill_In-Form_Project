/* Release 5.8, the real page (a fake microphone that makes three bursts of tone, a fake OpenAI that answers each one with nothing, with a bracketed note, and with words; a fake Claude for the catch-up checks).
   LOGGING ONLY. What the saved voice log must now hold:
   - the header names the speech engine, the OpenAI model in Settings, the language the engine was told and the model in use (the 5.6 test log said `moonshine-base` beside lines that all came from OpenAI);
   - a line for every clip sent, for each answer that came to nothing (empty, or cleaned away with the raw words) and the model in the 'listening on' line;
   - a number inside a cleaned-away answer is hidden in the saved log like any heard line (the adviser has not let Claude see numbers);
   - a line that reaches the page with Voice off is told in the log instead of being dropped without a word;
   - a line that is heard is still heard (nothing about what is read or filled changed).
   And, found by the advisor review of the finished build:
   - the short diagnostic lines are NOT talk: they do not decide when a catch-up check fires (a section with 2 spoken lines and 12 diagnostic lines is still "hardly anything said"), they are never sent to Claude, they
     do not make a log "unsaved" (no reminder bar for a client nothing was said about) and they have a cap of their own, so they never push the conversation out of the log;
   - an answer that comes after listening was stopped and after another client was started: its words are left out of the new client's log. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
/* three bursts of loud tone, 1.5 s each, with 1.8 s of silence between them, for each time the microphone is opened */
const MIC = () => {
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext(), o = ctx.createOscillator(), g = ctx.createGain(), d = ctx.createMediaStreamDestination();
    o.frequency.value = 220; g.gain.value = 0; o.connect(g); g.connect(d); o.start();
    const t = ctx.currentTime;
    [0.4, 3.7, 7.0].forEach(s => { g.gain.setValueAtTime(0.5, t + s); g.gain.setValueAtTime(0, t + s + 1.5); });
    if (ctx.state !== 'running') ctx.resume();
    return d.stream;
  };
};
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errs = [];
  /* a fresh browser context (fresh storage) with the given settings, on the page */
  const fresh = async (settings, speech, mic) => {
    const c = await b.newContext({ viewport: { width: 1500, height: 1000 }, permissions: ['microphone'] });
    if (mic) await c.addInitScript(MIC);
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('file://' + dir + '/index.html');
    await p.evaluate(([s, sp]) => { localStorage.setItem('wr-fact-find-settings', JSON.stringify(s)); if (sp) localStorage.setItem('wr-fact-find-speech-2', JSON.stringify(sp)); }, [settings, speech]);
    await p.reload();
    return p;
  };
  const OPENAI = { openaiKey: 'sk-test-openai', openaiModel: 'gpt-4o-mini-transcribe', apiKey: '', model: 'claude-opus-5-5', voiceModel: 'claude-sonnet-5-5', expires: '2026-11-15' };
  const logLines = p => p.evaluate(() => FF.app.voiceLog().lines.map(l => l.who + ': ' + l.heard));

  // =========================================================================================== 1. the header, the clips and the answers that came to nothing
  const p = await fresh(OPENAI, { engine: 'openai', model: 'moonshine-base' }, true);
  await p.evaluate(() => {
    window.__asked = [];
    const answers = ['', '(my ID number is 8001015009087)', 'My first name is Jane.'];
    window.fetch = async (url, init) => {
      if (String(url).indexOf('api.openai.com') < 0) return new Response('{}', { status: 200 });
      if (init.body.get('file').size < 40000) return new Response('{"text":""}', { status: 200, headers: { 'content-type': 'application/json' } });          // the half second of silence sent when Listen starts (the warm-up) is not a clip
      const n = window.__asked.length; window.__asked.push(init.body.get('model'));
      return new Response(JSON.stringify({ text: answers[Math.min(n, answers.length - 1)] }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  });

  // ---- the header names the model that is in use, not only the one for models that run on this computer
  const head = () => p.evaluate(() => FF.app.voiceLog().settings.speech);
  let sp = await head();
  ok(sp.engine === 'openai' && sp.model === 'moonshine-base', 'the old keys are still there: ' + JSON.stringify(sp));
  ok(sp.openai_model === 'gpt-4o-mini-transcribe', 'the OpenAI model in Settings is in the header: ' + sp.openai_model);
  ok(/none sent/.test(sp.language), 'the header says no language is sent: ' + sp.language);
  ok(sp.model_in_use === 'openai: gpt-4o-mini-transcribe', 'the header says which model is in use: ' + sp.model_in_use);
  await p.evaluate(() => localStorage.setItem('wr-fact-find-speech-2', JSON.stringify({ engine: 'chrome', model: 'moonshine-base' })));
  sp = await head();
  ok(sp.language === 'en-ZA' && /Chrome/.test(sp.model_in_use) && sp.openai_model === undefined, 'with Chrome as the engine the header says en-ZA and no OpenAI model: ' + JSON.stringify(sp));
  await p.evaluate(() => localStorage.setItem('wr-fact-find-speech-2', JSON.stringify({ engine: 'whisper', model: 'moonshine-base' })));
  sp = await head();
  ok(sp.model_in_use === 'on this computer: moonshine-base' && sp.language === undefined, 'with a model on this computer the header says so: ' + JSON.stringify(sp));
  await p.evaluate(() => localStorage.setItem('wr-fact-find-speech-2', JSON.stringify({ engine: 'openai', model: 'moonshine-base' })));

  // ---- a line that reaches the page with Voice off is told, with the number hidden
  await p.evaluate(() => FF.app.voiceHear('My ID number is 8001015009087 said just late.', 'me'));
  let lines = await logLines(p);
  const late = lines.filter(l => /line not read/.test(l));
  ok(late.length === 1 && /^engine: \(listening\) line not read: voice was off when it arrived: My ID number is/.test(late[0]), 'a line with Voice off is told: ' + JSON.stringify(late));
  ok(!/8001015009087/.test(late.join(' ')), 'the number is hidden in the saved log: ' + late.join(' '));

  // ---- the real listener: three bursts, one answer each
  await p.click('#btnListen');
  await p.waitForFunction(() => window.__asked.length >= 3, null, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(800);
  lines = await logLines(p);
  const eng = lines.filter(l => /^engine: /.test(l));
  const has = re => eng.filter(l => re.test(l));
  ok(await p.evaluate(() => window.__asked.length) === 3, 'three clips went to the speech service: ' + await p.evaluate(() => window.__asked.length));
  ok(await p.evaluate(() => window.__asked[0]) === 'gpt-4o-mini-transcribe', 'the model that was asked is the one in Settings');
  ok(has(/\(listening\) listening on: OpenAI \(gpt-4o-mini-transcribe; no language is sent/).length === 1, 'the listening-on line names the model: ' + JSON.stringify(has(/listening on/)));
  ok(has(/\(listening\) clip sent: the microphone: \d\.\d s of sound, peak 0\.\d{4}, began \d\d:\d\d:\d\dZ/).length === 3, 'every clip is in the log, three of them: ' + JSON.stringify(has(/clip sent/)));
  ok(has(/\(listening\) no text from OpenAI: the microphone: .*the service gave back an empty answer/).length === 1, 'the empty answer is told: ' + JSON.stringify(has(/no text/)));
  const dropped = has(/\(listening\) dropped as noise: /);
  ok(dropped.length === 1 && /cleaned away as noise/.test(dropped[0]) && /\(my ID number is \[number\]\)$/.test(dropped[0]), 'the cleaned-away answer is told with its words, the number hidden: ' + JSON.stringify(dropped));
  ok(!/8001015009087/.test(lines.join(' ')), 'the number inside the cleaned-away answer is hidden in the saved log (and nowhere else in it)');
  ok(lines.some(l => /^(adviser|client|unclear): My first name is Jane\.$/.test(l)), 'a line that is heard is still a line of the conversation: ' + JSON.stringify(lines.filter(l => !/^engine/.test(l))));
  ok(await p.evaluate(() => FF.app.state.f.fname.v) === 'Jane', 'and it still filled the box: ' + await p.evaluate(() => FF.app.state.f.fname.v));
  await p.click('#btnListen'); await p.waitForTimeout(300);
  lines = await logLines(p);
  ok(lines.filter(l => /\(listening\) listening stopped/.test(l)).length === 1, 'stopping is in the log once');
  await p.context().close();

  // =========================================================================================== 2. diagnostic lines are not talk: the catch-up checks, Claude, the unsaved reminder, the caps
  const CLAUDE = { openaiKey: '', apiKey: 'sk-ant-test', model: 'claude-opus-5-5', voiceModel: 'claude-sonnet-5-5', expires: '2027-01-31' };
  const q = await fresh(CLAUDE, null, false);
  await q.evaluate(() => {
    window.__sweeps = [];
    const resp = o => new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(o) }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    window.fetch = async (url, init) => {
      const req = JSON.parse(init.body);
      if (req.max_tokens === 0) return new Response('{"content":[],"usage":{}}', { status: 200 });
      const parts = req.messages[0].content, body = JSON.parse(Array.isArray(parts) ? parts[1].text : parts);
      if (body.transcript !== undefined) { window.__sweeps.push(body); return resp({ actions: [] }); }
      if (body.newest) return resp({ actions: [] });
      return resp({ points: [] });
    };
  });
  await q.click('#btnVoice'); await q.waitForTimeout(200);
  const diag = n => q.evaluate(n => { for (let i = 0; i < n; i++) FF.app.engineLog('clip sent', 'the microphone: 2.0 s of sound, peak 0.2000, began 08:00:00Z', false, { diag: true, words: '' }, 0); }, n);
  const say = async t => { await q.evaluate(t => FF.app.voiceHear(t, 'me'), t); await q.waitForTimeout(120); };
  const page = () => q.evaluate(() => document.querySelector('.nav button[aria-current="true"]').getAttribute('data-sec'));
  // two spoken lines and twelve diagnostic lines on Client info, then the adviser moves on by voice (only a move made by voice asks for a catch-up check): by the talk it is "hardly anything said"
  await say('My name is Jane Zeller.'); await say('I live in Pretoria.'); await diag(12);
  await say("Let's talk about your debts."); await q.waitForTimeout(300);
  ok(await page() === 'debts', 'the voice move took the talk to Debts: ' + await page());
  await q.waitForTimeout(3600);
  ok(await q.evaluate(() => window.__sweeps.length) === 0, 'two spoken lines and twelve diagnostic lines do not start a catch-up check: ' + await q.evaluate(() => window.__sweeps.length));
  // the control: five spoken lines on Debts do start one, and what is sent to Claude holds the talk and none of the diagnostic lines
  for (const t of ['He has a home loan.', 'It is with Capitec.', 'About nine thousand a month.', 'Over fifteen years.', 'And a car loan with Wesbank.']) await say(t);
  await diag(12);
  await say("Let's talk about your investments."); await q.waitForTimeout(300);
  ok(await page() === 'inv', 'the voice move took the talk to Investments: ' + await page());
  await q.waitForTimeout(3600);
  const sweeps = await q.evaluate(() => window.__sweeps);
  ok(sweeps.length === 1, 'five spoken lines still start the catch-up check (the control): ' + sweeps.length);
  const sent = JSON.stringify(sweeps);
  ok(/home loan/.test(sent) && /Wesbank/.test(sent), 'what Claude is sent holds the talk');
  ok(!/clip sent|listening|peak 0\.2000/.test(sent), 'what Claude is sent holds none of the diagnostic lines');
  const all = await logLines(q);
  ok(all.filter(l => /\(listening\) clip sent/.test(l)).length === 24, 'the diagnostic lines are all in the saved log: ' + all.filter(l => /clip sent/.test(l)).length);
  await q.context().close();

  // a diagnostic line alone does not make a log "unsaved": New shows no reminder bar; a spoken line does (the control)
  const r = await fresh(CLAUDE, null, false);
  await r.evaluate(() => { for (let i = 0; i < 5; i++) FF.app.engineLog('clip sent', 'x', false, { diag: true, words: '' }, 0); });
  await r.click('#btnNew'); await r.waitForTimeout(500);
  ok(await r.evaluate(() => { const bar = document.getElementById('logbar'); return !bar || bar.hidden; }), 'diagnostic lines alone leave no "log has not been saved" bar');
  await r.click('#btnVoice'); await r.waitForTimeout(150);
  await r.evaluate(() => { window.fetch = async () => new Response('{"content":[{"type":"text","text":"{\\"actions\\":[]}"}],"usage":{}}', { status: 200 }); FF.app.voiceHear('My name is Jane Zeller.', 'me'); });
  await r.waitForTimeout(400);
  await r.click('#btnNew'); await r.waitForTimeout(800);
  ok(await r.evaluate(() => { const bar = document.getElementById('logbar'); return !!bar && !bar.hidden; }), 'a spoken line does leave the bar (the control)');
  await r.context().close();

  // the caps: 12,000 diagnostic lines of their own, 5,000 of talk, and the one never pushes out the other
  const s = await fresh(CLAUDE, null, false);
  const caps = await s.evaluate(() => {
    for (let i = 1; i <= 10; i++) FF.app.engineLog('talk', 'T' + i, false);                                            // ten non-diagnostic engine lines stand for talk
    for (let i = 1; i <= 12100; i++) FF.app.engineLog('clip sent', 'D' + i, false, { diag: true, words: '' }, 0);
    const a = FF.app.voiceLog().lines.map(l => l.heard);
    const out = { talkAfterDiag: a.filter(x => /\) talk: T\d+$/.test(x)).length, diag: a.filter(x => /\) clip sent: D\d+$/.test(x)).length, firstDiag: (a.find(x => /clip sent: D\d+$/.test(x)) || '').replace(/.*: /, '') };
    for (let i = 11; i <= 5100; i++) FF.app.engineLog('talk', 'T' + i, false);
    const b2 = FF.app.voiceLog().lines.map(l => l.heard);
    out.talk2 = b2.filter(x => /\) talk: T\d+$/.test(x)).length; out.diag2 = b2.filter(x => /\) clip sent: D\d+$/.test(x)).length; out.firstTalk = (b2.find(x => /\) talk: T\d+$/.test(x)) || '').replace(/.*: /, '');
    return out;
  });
  ok(caps.talkAfterDiag === 10 && caps.diag === 12000 && caps.firstDiag === 'D101', 'twelve thousand and a hundred diagnostic lines keep 12,000 (the oldest go) and push none of the talk out: ' + JSON.stringify(caps));
  ok(caps.talk2 === 5000 && caps.diag2 === 12000 && caps.firstTalk === 'T101', 'five thousand one hundred lines of talk keep 5,000 (the oldest go) and push no diagnostic line out: ' + JSON.stringify(caps));
  await s.context().close();

  // =========================================================================================== 3. a late answer does not put the last client's words in the next client's log
  const m = await fresh(OPENAI, { engine: 'openai', model: 'moonshine-base' }, true);
  await m.evaluate(() => {
    window.__asked = 0; window.__held = [];
    window.fetch = async (url, init) => {
      if (String(url).indexOf('api.openai.com') < 0) return new Response('{}', { status: 200 });
      if (init.body.get('file').size < 40000) return new Response('{"text":""}', { status: 200, headers: { 'content-type': 'application/json' } });
      window.__asked++;
      await new Promise(r => window.__held.push(r));                                                                   // the answer waits until the test lets it go
      return new Response(JSON.stringify({ text: '(the private words of the client before)' }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  });
  const cycle = async newBetween => {
    const n0 = await m.evaluate(() => window.__asked);
    await m.click('#btnListen');
    await m.waitForFunction(n => window.__asked > n, n0, { timeout: 15000 }).catch(() => {});
    await m.click('#btnListen'); await m.waitForTimeout(200);                                                           // listening stopped with the answer still on its way
    if (newBetween) { await m.click('#btnNew'); await m.waitForTimeout(300); }
    await m.evaluate(() => window.__held.splice(0).forEach(f => f())); await m.waitForTimeout(500);
    return (await logLines(m)).filter(l => /answer after stop/.test(l));
  };
  let late1 = await cycle(false);
  ok(late1.length === 1 && /came after listening was stopped and was thrown away: \(the private words of the client before\)$/.test(late1[0]), 'with no new client in between, the late answer is told with its words: ' + JSON.stringify(late1));
  let late2 = await cycle(true);
  ok(late2.length === 1 && /the words are left out: another client or file was started or opened since/.test(late2[0]) && !/private words/.test(late2[0]), 'with a new client in between, the words are left out: ' + JSON.stringify(late2));
  ok(!(await logLines(m)).join(' ').includes('private words'), 'the new client\'s log holds none of the earlier words');
  await m.context().close();

  ok(!errs.length, 'no script error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
