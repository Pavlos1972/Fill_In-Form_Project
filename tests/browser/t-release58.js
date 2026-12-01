/* Release 5.8, the real page (a fake microphone that makes three bursts of tone, a fake OpenAI that answers each one with nothing, with a bracketed note, and with words).
   LOGGING ONLY. What the saved voice log must now hold:
   - the header names the speech engine, the OpenAI model in Settings, the language the engine was told and the model in use (the 5.6 test log said `moonshine-base` beside lines that all came from OpenAI);
   - a line for every clip sent, for each answer that came to nothing (empty, or cleaned away with the raw words) and the model in the 'listening on' line;
   - a number inside a cleaned-away answer is hidden in the saved log like any heard line (the adviser has not let Claude see numbers);
   - a line that reaches the page with Voice off is told in the log instead of being dropped without a word;
   - a line that is heard is still heard (nothing about what is read or filled changed). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ viewport: { width: 1500, height: 1000 }, permissions: ['microphone'] });
  await c.addInitScript(() => {
    /* three bursts of loud tone, 1.5 s each, with 1.8 s of silence between them */
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(), o = ctx.createOscillator(), g = ctx.createGain(), d = ctx.createMediaStreamDestination();
      o.frequency.value = 220; g.gain.value = 0; o.connect(g); g.connect(d); o.start();
      const t = ctx.currentTime;
      [0.4, 3.7, 7.0].forEach(s => { g.gain.setValueAtTime(0.5, t + s); g.gain.setValueAtTime(0, t + s + 1.5); });
      if (ctx.state !== 'running') ctx.resume();
      return d.stream;
    };
    window.__asked = [];
  });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.evaluate(() => {
    localStorage.setItem('wr-fact-find-settings', JSON.stringify({ openaiKey: 'sk-test-openai', openaiModel: 'gpt-4o-mini-transcribe', apiKey: '', model: 'claude-opus-5-5', voiceModel: 'claude-sonnet-5-5', expires: '2026-11-15' }));
    localStorage.setItem('wr-fact-find-speech-2', JSON.stringify({ engine: 'openai', model: 'moonshine-base' }));
  });
  await p.reload();
  await p.evaluate(() => {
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
  let lines = await p.evaluate(() => FF.app.voiceLog().lines.map(l => l.who + ': ' + l.heard));
  const late = lines.filter(l => /line not read/.test(l));
  ok(late.length === 1 && /^engine: \(listening\) line not read: voice was off when it arrived: My ID number is/.test(late[0]), 'a line with Voice off is told: ' + JSON.stringify(late));
  ok(!/8001015009087/.test(late.join(' ')), 'the number is hidden in the saved log: ' + late.join(' '));

  // ---- the real listener: three bursts, one answer each
  await p.click('#btnListen');
  await p.waitForFunction(() => window.__asked.length >= 3, null, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(800);
  lines = await p.evaluate(() => FF.app.voiceLog().lines.map(l => l.who + ': ' + l.heard));
  const eng = lines.filter(l => /^engine: /.test(l));
  const has = re => eng.filter(l => re.test(l));
  ok(await p.evaluate(() => window.__asked.length) === 3, 'three clips went to the speech service: ' + await p.evaluate(() => window.__asked.length));
  ok(await p.evaluate(() => window.__asked[0]) === 'gpt-4o-mini-transcribe', 'the model that was asked is the one in Settings');
  ok(has(/\(listening\) listening on: OpenAI \(gpt-4o-mini-transcribe; no language is sent/).length === 1, 'the listening-on line names the model: ' + JSON.stringify(has(/listening on/)));
  ok(has(/\(listening\) clip sent: the microphone: \d\.\d s of sound, peak 0\.\d{4}, began \d\d:\d\d:\d\dZ/).length === 3, 'every clip is in the log, three of them: ' + JSON.stringify(has(/clip sent/)));
  ok(has(/\(listening\) no text from OpenAI: the microphone: .*the service gave back an empty answer/).length === 1, 'the empty answer is told: ' + JSON.stringify(has(/no text/)));
  const dropped = has(/\(listening\) dropped as noise: /);
  ok(dropped.length === 1 && /cleaned away as noise/.test(dropped[0]), 'the cleaned-away answer is told: ' + JSON.stringify(dropped));
  ok(!/8001015009087/.test(lines.join(' ')), 'the number inside the cleaned-away answer is hidden in the saved log (and nowhere else in it)');
  ok(lines.some(l => /^(adviser|client|unclear): My first name is Jane\.$/.test(l)), 'a line that is heard is still a line of the conversation: ' + JSON.stringify(lines.filter(l => !/^engine/.test(l))));
  ok(await p.evaluate(() => FF.app.state.f.fname.v) === 'Jane', 'and it still filled the box: ' + await p.evaluate(() => FF.app.state.f.fname.v));
  await p.click('#btnListen'); await p.waitForTimeout(300);
  lines = await p.evaluate(() => FF.app.voiceLog().lines.map(l => l.who + ': ' + l.heard));
  ok(lines.filter(l => /\(listening\) listening stopped/.test(l)).length === 1, 'stopping is in the log once');
  ok(!errs.length, 'no script error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
