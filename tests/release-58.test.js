/* Release 5.8 (1 December 2026, Paul: "Yes, build the logging for 5.8"; the test log's four silent stretches of 16 to 30 seconds could not be explained because the speech side wrote nothing when sound never became a clip,
   when the speech service answered with nothing, or when an answer was cleaned away). LOGGING ONLY: what is heard, cut, sent, filled or dropped does not change; the saved voice log gains lines that say so.
   - the segmenter (listen.js) says what it threw away: a blip shorter than a word, and every stretch of 8 seconds or more in which no line began (loudest level, the level speech needs, the room's own level);
   - the OpenAI engine writes a line for every clip it sends (seconds, peak, when it began), for every answer that came to nothing (empty, or cleaned away, with the raw words), for a clip held back for the other speaker,
     for clips thrown away at stop and for an answer that came after stop;
   - the log header says which speech model and language the settings hold (ui.js, tried on the real page in tests/browser/t-release58.js);
   - (advisor review of the finished build) a stretch with no line is judged by the clock as well as by the sound that arrived (a microphone that stops delivering sound), the words of an answer travel apart from
     the detail so the page can leave them out when the log has moved on to another client, the diagnostic lines are not counted as talk (the catch-up checks) and have a cap of their own.
   No box, list, choice, sum or saved-file key changed. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/schema.js');
const L = require('../app/js/listen.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

const RATE = L.RATE;
const tone = (s, amp) => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => amp * Math.sin(i * 0.21));
const noise = s => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => 0.002 * Math.sin(i * 0.37) + 0.001 * Math.sin(i * 1.1));
const speech = s => Float32Array.from({ length: Math.round(s * RATE) }, (_, i) => 0.2 * Math.sin(i * 0.21) * (0.7 + 0.3 * Math.sin(i * 0.0013)));
const hush = (s, amp) => tone(s, amp == null ? 0.0085 : amp);                     // sine of amplitude a has a level (rms) of a / 1.414: 0.0085 is a level of 0.006, below the 0.0105 speech needs at first
const silence = s => new Float32Array(Math.round(s * RATE));
const wait = ms => new Promise(r => setTimeout(r, ms));

/* a segmenter with a clock that the test moves: 0.1 s of sound moves it 100 ms */
function rig(extra) {
  const T = { t: 1764576000000 }, notes = [];                                       // 1 December 2026 08:00:00 UTC
  const seg = L.segmenter(Object.assign({ now: () => T.t, note: (k, i) => notes.push([k, i]) }, extra));
  const out = [];
  return { T, notes, seg, out, feed: parts => parts.forEach(p => { for (let i = 0; i < p.length; i += 1600) { out.push(...seg.push(p.subarray(i, Math.min(p.length, i + 1600)))); T.t += 100; } }) };
}

test('the version is 5.8 and the changed scripts have a new tag', () => {
  assert.match(schema.version, /^(?:5\.[89]|6\.[012345678](?:\.[12])?)$/);
  assert.match(schema.released, /^December 2026$/);
  assert.match(app('js/build.js'), /var BUILD = '(?:5\.[89]|6\.[012345678](?:\.[12])?)'/);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /name="wr-build" content="(?:5\.[89]|6\.[012345678](?:\.[12])?)"/, f));
  ['listen.js', 'ui.js', 'schema.js', 'build.js'].forEach(f => assert.match(app('index.html'), new RegExp('js/' + f.replace('.', '\\.') + '\\?v=(?:20261201[bchjk]|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[bc]))))'), f));
});

/* ---------------- the segmenter ---------------- */
test('a stretch of quiet sound with no line in it is told when the next line begins: how long, how loud, what speech needed', () => {
  const r = rig();
  r.feed([noise(0.5), hush(12), speech(1.5), noise(1.2)]);
  assert.strictEqual(r.out.length, 1, 'the clip itself is cut as before');
  const gaps = r.notes.filter(n => n[0] === 'gap');
  assert.strictEqual(gaps.length, 1, JSON.stringify(r.notes));
  const g = gaps[0][1];
  assert.ok(g.to - g.from >= 11000 && g.to - g.from <= 13500, 'length ' + (g.to - g.from));
  assert.ok(g.from >= 1764576000000 && g.from < 1764576001000, 'it began with the sound');
  assert.ok(g.peak > 0.005 && g.peak < 0.007, 'the loudest level was the quiet voice, not the clip that ended the gap: ' + g.peak);
  assert.ok(g.need >= 0.008, 'speech needs at least 0.008');
  assert.ok(g.peak < g.need, 'the quiet voice never reached the level of speech');
  assert.ok(g.floor > 0.003, 'the room level had crept up towards the quiet voice: ' + g.floor);
});

test('a gap of dead silence is told with a level of zero, and a short gap is not told at all', () => {
  const dead = rig();
  dead.feed([silence(10), speech(1.5), noise(1.2)]);
  const g = dead.notes.filter(n => n[0] === 'gap');
  assert.strictEqual(g.length, 1);
  assert.ok(g[0][1].peak < 0.0008, 'nothing came in: ' + g[0][1].peak);
  const brief = rig();
  brief.feed([noise(0.5), hush(5), speech(1.5), noise(1.2)]);
  assert.strictEqual(brief.notes.filter(n => n[0] === 'gap').length, 0, 'a pause of a few seconds is ordinary');
});

test('the gap that is still open when listening stops is told by end()', () => {
  const r = rig();
  r.feed([noise(0.5), hush(10)]);
  assert.strictEqual(r.notes.length, 0, 'nothing is told while the gap is still going');
  r.seg.end();
  const g = r.notes.filter(n => n[0] === 'gap');
  assert.strictEqual(g.length, 1);
  assert.ok(g[0][1].to - g[0][1].from >= 9000);
  r.seg.end();
  assert.strictEqual(r.notes.filter(n => n[0] === 'gap').length, 1, 'told once');
});

test('sound that rose above the room and was shorter than a word is told as a blip, with its length and loudness', () => {
  const r = rig();
  r.feed([noise(1), speech(0.15), noise(1.5)]);
  assert.strictEqual(r.out.length, 0, 'still no line');
  const b = r.notes.filter(n => n[0] === 'blip');
  assert.strictEqual(b.length, 1, JSON.stringify(r.notes));
  assert.ok(b[0][1].spoken > 0.05 && b[0][1].spoken < 0.24, 'spoken ' + b[0][1].spoken);
  assert.ok(b[0][1].peak > 0.05, 'peak ' + b[0][1].peak);
  assert.ok(b[0][1].at >= 1764576000000, 'when it began');
});

test('telling the log changes nothing: the same sound gives the same clips with and without a note, and a note that throws stops nothing', () => {
  const parts = () => [noise(0.5), hush(9), speech(1.2), noise(1), speech(0.15), noise(1.5), speech(2), noise(1.2)];
  const plain = rig({ note: null }), told = rig(), broken = rig({ note: () => { throw new Error('the log broke'); } });
  [plain, told, broken].forEach(x => x.feed(parts()));
  assert.deepStrictEqual(told.out.map(u => u.length), plain.out.map(u => u.length));
  assert.deepStrictEqual(broken.out.map(u => u.length), plain.out.map(u => u.length));
  assert.ok(plain.out.length >= 2);
});

/* ---------------- the OpenAI engine ---------------- */
function openai(extra) {
  const events = [], said = []; let chunk = null, calls = 0;
  const lsn = L.create(Object.assign({
    engine: 'openai', openaiKey: 'sk-test', openaiModel: 'gpt-4o-transcribe', openaiWarm: false,
    mic: onChunk => { chunk = onChunk; return Promise.resolve({ label: 'Test mic', close() {} }); },
    fetchImpl: () => { events.push(['request', '', false]); calls++; const t = (extra && extra.texts || [' My surname is Zeller. '])[Math.min(calls - 1, (extra && extra.texts || [0]).length - 1)]; return new Promise(r => setTimeout(() => r({ ok: true, status: 200, json: () => Promise.resolve({ text: t }) }), extra && extra.delay || 0)); },
    text: (t, m) => said.push([t, m]), note: () => {}, state: () => {}, event: (n, d, show, x) => events.push([n, d, show, x])
  }, extra && extra.opts));
  const talk = parts => parts.forEach(s => { for (let i = 0; i < s.length; i += 4096) chunk(s.subarray(i, Math.min(s.length, i + 4096))); });
  return { lsn, events, said, talk, names: () => events.map(e => e[0]) };
}

test('every clip sent is in the log before its answer: where it came from, how long, how loud, when it began', async () => {
  const r = openai();
  await r.lsn.start();
  r.talk([noise(0.5), speech(1.5), noise(1.2)]);
  await wait(60);
  const sent = r.events.filter(e => e[0] === 'clip sent');
  assert.strictEqual(sent.length, 1, JSON.stringify(r.events));
  assert.match(sent[0][1], /^the microphone: \d\.\d s of sound, peak 0\.\d{4}, began \d\d:\d\d:\d\dZ$/);
  assert.strictEqual(sent[0][2], false, 'it is for the saved log, not for the box');
  assert.ok(r.names().indexOf('clip sent') >= 0 && r.names().indexOf('clip sent') < r.names().indexOf('request'), 'the clip is in the log BEFORE the request goes out: ' + r.names().join(', '));
  assert.deepStrictEqual(sent[0][3].diag, true);
  assert.deepStrictEqual(r.said.map(s => s[0]), ['My surname is Zeller.']);
  r.lsn.stop();
});

test('an answer that comes to nothing says which way: empty from the service, or cleaned away (with the raw words)', async () => {
  const cases = [
    ['', 'no text from OpenAI', /empty answer/, ''],
    ['[BLANK_AUDIO]', 'dropped as noise', /cleaned away/, '[BLANK_AUDIO]'],
    ['Thank you.', 'dropped as noise', /cleaned away/, 'Thank you.'],
    ['Привіт, як справи', 'dropped as noise', /cleaned away/, 'Привіт, як справи']          // no Latin letter or digit: cleaned away too
  ];
  for (const [text, name, detail, words] of cases) {
    const r = openai({ texts: [text] });
    await r.lsn.start();
    r.talk([noise(0.5), speech(1.5), noise(1.2)]);
    await wait(60);
    const e = r.events.filter(x => x[0] === name);
    assert.strictEqual(e.length, 1, 'for "' + text + '": ' + JSON.stringify(r.events));
    assert.match(e[0][1], detail);
    assert.match(e[0][1], /^the microphone: \d\.\d s of sound began \d\d:\d\d:\d\dZ, peak 0\.\d{4}, answered in \d/);
    assert.strictEqual(e[0][2], false);
    assert.deepStrictEqual([e[0][3].diag, e[0][3].words], [true, words], 'the raw words travel apart from the detail');
    const nm = r.names(); assert.ok(nm.indexOf('clip sent') < nm.indexOf('request') && nm.indexOf('request') < nm.indexOf(name), 'sent, requested, answered, in that order: ' + nm.join(', '));
    assert.deepStrictEqual(r.said, [], 'nothing reached the page');
    r.lsn.stop();
  }
  const long = openai({ texts: ['[' + 'x'.repeat(400) + ']'] });
  await long.lsn.start(); long.talk([noise(0.5), speech(1.5), noise(1.2)]); await wait(60);
  assert.strictEqual(long.events.filter(x => x[0] === 'dropped as noise')[0][3].words.length, 200, 'the words are cut at 200 characters');
  long.lsn.stop();
});

test('an answer that comes after listening was stopped is told, with its words, and not passed on', async () => {
  const r = openai({ delay: 120, texts: ['Late words from the speech service.'] });
  await r.lsn.start();
  r.talk([noise(0.5), speech(1.5), noise(1.2)]);
  await wait(10);
  r.lsn.stop();
  await wait(200);
  const e = r.events.filter(x => x[0] === 'answer after stop');
  assert.strictEqual(e.length, 1, JSON.stringify(r.events));
  assert.match(e[0][1], /came after listening was stopped/);
  assert.strictEqual(e[0][3].words, 'Late words from the speech service.');
  assert.deepStrictEqual(r.said, []);
});

test('listening on names the model and says that no language is sent', async () => {
  const r = openai({ opts: { openaiModel: 'gpt-4o-mini-transcribe' } });
  await r.lsn.start();
  const on = r.events.filter(e => e[0] === 'listening on');
  assert.strictEqual(on.length, 1);
  assert.match(on[0][1], /gpt-4o-mini-transcribe/);
  assert.match(on[0][1], /no language is sent/);
  r.lsn.stop();
});

test('a clip that waits for the other speaker is told, and clips still waiting when listening stops are told as thrown away', async () => {
  let T = 0, mic = null, call = null; const events = [], said = [];
  const lsn = L.create({
    engine: 'openai', openaiKey: 'sk-test', openaiModel: 'gpt-4o-transcribe', openaiWarm: false, call: true, now: () => T, holdMs: 5000,
    mic: onChunk => { mic = onChunk; return Promise.resolve({ label: 'Headset', close() {} }); },
    callCapture: onChunk => { call = onChunk; return Promise.resolve({ label: 'Teams', onEnded: () => {}, close() {} }); },
    fetchImpl: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ text: 'Okay.' }) }),
    text: (t, m) => said.push(t), note: () => {}, state: () => {}, event: (n, d, show, x) => events.push([n, d, show, x])
  });
  const push = (fn, parts) => parts.forEach(x => { for (let i = 0; i < x.length; i += 4096) fn(x.subarray(i, Math.min(x.length, i + 4096))); });
  await lsn.start();
  T = 0; push(call, [noise(0.3), speech(4.0)]);                                    // the client is still talking
  T = 2500; push(mic, [noise(0.3), speech(1.0), noise(1.2)]);                      // the adviser's short line began later and finished first
  await wait(30);
  const held = events.filter(e => e[0] === 'clip held');
  assert.strictEqual(held.length, 1, JSON.stringify(events));
  assert.match(held[0][1], /^the microphone: \d\.\d s began after the other speaker/);
  assert.strictEqual(events.filter(e => e[0] === 'clip sent').length, 0, 'nothing was sent while it waited');
  lsn.stop();
  const thrown = events.filter(e => e[0] === 'clips thrown away');
  assert.strictEqual(thrown.length, 1, JSON.stringify(events));
  assert.match(thrown[0][1], /^1 clip/);
});

/* ---------------- a microphone that stops delivering sound (advisor review of the finished build) ---------------- */
test('sound that stops being delivered is told by the clock, with how little arrived, and a gap that began at clock zero is told too', () => {
  const r = rig();
  r.feed([noise(0.5)]);
  r.T.t += 20000;                                                                                // twenty seconds go by and nothing is fed
  r.feed([speech(1.5), noise(1.2)]);
  const g = r.notes.filter(n => n[0] === 'gap');
  assert.strictEqual(g.length, 1, JSON.stringify(r.notes));
  assert.ok(g[0][1].to - g[0][1].from >= 19000, 'the clock span: ' + (g[0][1].to - g[0][1].from));
  assert.ok(g[0][1].received < 1.5, 'only a fraction of a second of sound arrived: ' + g[0][1].received);
  const stopped = rig();
  stopped.feed([noise(0.5)]); stopped.T.t += 20000; stopped.seg.end();
  assert.strictEqual(stopped.notes.filter(n => n[0] === 'gap').length, 1, 'told at stop too: ' + JSON.stringify(stopped.notes));
  const zero = L.segmenter({ now: () => 0, note: (k, i) => zero.notes.push([k, i]) }); zero.notes = [];
  for (let i = 0; i < 400; i++) zero.push(tone(0.1, 0.0085));                                    // 40 s of quiet sound at clock 0: the gap began at 0, which is a time, not "not begun"
  zero.end();
  assert.strictEqual(zero.notes.filter(n => n[0] === 'gap').length, 1, 'a gap that began at clock zero is told: ' + JSON.stringify(zero.notes.map(n => n[0])));
  assert.strictEqual(zero.notes[0][1].from, 0);
});
test('the words of the line say that little sound arrived when it did, and the wording of a normal quiet gap is unchanged', async () => {
  const events = []; let T = 1764576000000, chunk = null;
  const lsn = L.create({ engine: 'openai', openaiKey: 'sk-test', openaiWarm: false, now: () => T, mic: onChunk => { chunk = onChunk; return Promise.resolve({ label: 'm', close() {} }); }, fetchImpl: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ text: 'Yes.' }) }), text: () => {}, note: () => {}, state: () => {}, event: (n, d, s, x) => events.push([n, d, s, x]) });
  await lsn.start();
  const push = parts => parts.forEach(x => { for (let i = 0; i < x.length; i += 4096) { chunk(x.subarray(i, Math.min(x.length, i + 4096))); T += 256; } });
  push([noise(0.5)]); T += 30000; push([speech(1.5), noise(1.2)]);
  const g = events.filter(e => e[0] === 'no clip cut');
  assert.strictEqual(g.length, 1, JSON.stringify(events.map(e => e[0])));
  assert.match(g[0][1], /^the microphone: \d\d:\d\d:\d\dZ to \d\d:\d\d:\d\dZ \(3\d s by the clock, 0\.\d s of sound arrived, no speech cut out\)/);
  assert.match(g[0][1], /little sound arrived in that time: the sound stopped being delivered/);
  lsn.stop();
});
test('when the call\'s sound ends the gap of the call ends then, not at stop, and is told once', async () => {
  let T = 0; const events = [];
  let callChunk = null, ended = null;
  const lsn = L.create({ engine: 'openai', openaiKey: 'sk-test', openaiWarm: false, call: true, now: () => T,
    mic: () => Promise.resolve({ label: 'Headset', close() {} }),
    callCapture: onChunk => { callChunk = onChunk; return Promise.resolve({ label: 'Teams', onEnded: cb => { ended = cb; }, close() {} }); },
    fetchImpl: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ text: 'Yes.' }) }), text: () => {}, note: () => {}, state: () => {}, event: (n, d, s, x) => events.push([n, d, s, x]) });
  await lsn.start();
  T = 0; for (let i = 0; i < 5; i++) { callChunk(silence(0.256)); T += 256; }
  T = 12000; ended();
  T = 90000; lsn.stop();
  const g = events.filter(e => e[0] === 'no clip cut' && /^the call:/.test(e[1]));
  assert.strictEqual(g.length, 1, JSON.stringify(events.map(e => e[0] + ' ' + e[1].slice(0, 40))));
  assert.match(g[0][1], /^the call: 00:00:00Z to 00:00:12Z /, 'it ends when the share ended: ' + g[0][1]);
});

/* ---------------- the listener's own door ---------------- */
test('a line that reaches the listener while it is not on is told, not dropped silently (a recognition that answers after stop)', async () => {
  const recs = [], events = [];
  function FakeRec() { recs.push(this); } FakeRec.prototype.start = function () { const me = this; setTimeout(() => { if (me.onstart) me.onstart(); }, 5); }; FakeRec.prototype.abort = function () {};
  function FakeAudio() {} FakeAudio.prototype.createMediaStreamSource = () => ({ connect() {}, disconnect() {} }); FakeAudio.prototype.createAnalyser = () => ({ connect() {}, fftSize: 0, getFloatTimeDomainData(b) { b.fill(0); } }); FakeAudio.prototype.resume = function () {}; FakeAudio.prototype.close = function () {};
  global.window = { webkitSpeechRecognition: FakeRec, AudioContext: FakeAudio };
  const stream = { getTracks: () => [{ stop() {} }], getAudioTracks: () => [{}] };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } } });
  try {
    const said = [], lsn = L.create({ engine: 'chrome', startSecs: 60, text: t => said.push(t), note: () => {}, event: (n, d, show, x) => events.push([n, d, show, x]), state: () => {} });
    await lsn.start();
    const rec = recs[0];
    lsn.stop();
    rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'the client answered just now' }], { isFinal: true })] });
    assert.deepStrictEqual(said, [], 'not passed on');
    const e = events.filter(x => x[0] === 'line dropped');
    assert.strictEqual(e.length, 1, JSON.stringify(events));
    assert.match(e[0][1], /^listening was off when it arrived$/);
    assert.deepStrictEqual([e[0][3].diag, e[0][3].words], [true, 'the client answered just now']);
  } finally { delete global.window; delete globalThis.navigator; }
});

/* ---------------- the local speech models ---------------- */
test('the local engine tells an answer that came to nothing, and the room it heard', async () => {
  const events = []; let chunk = null;
  const lsn = L.create({
    engine: 'whisper', model: 'tiny.en',
    loader: () => Promise.resolve({ where: 'test', pipe: async () => ({ text: ' [BLANK_AUDIO] ' }) }),
    mic: onChunk => { chunk = onChunk; return Promise.resolve({ label: 'Test mic', close() {} }); },
    text: () => {}, note: () => {}, state: () => {}, event: (n, d, show, x) => events.push([n, d, show, x])
  });
  await lsn.start();
  for (let i = 0; i < 3; i++) { const x = speech(1.5); for (let k = 0; k < x.length; k += 4096) chunk(x.subarray(k, Math.min(x.length, k + 4096))); const q = noise(1.2); for (let k = 0; k < q.length; k += 4096) chunk(q.subarray(k, Math.min(q.length, k + 4096))); await wait(30); }
  await wait(60);
  const e = events.filter(x => x[0] === 'dropped as noise');
  assert.ok(e.length >= 1, JSON.stringify(events));
  assert.strictEqual(e[0][3].words.trim(), '[BLANK_AUDIO]');
  lsn.stop();
});

/* ---------------- the page ---------------- */
test('the page says which speech model and language the settings hold, and a line that arrives with voice off is told', () => {
  const ui = app('js/ui.js');
  assert.match(ui, /function speechSettings\(set\)/);
  assert.match(ui, /speech: speechSettings\(set\)/);
  assert.match(ui, /vmEngineLog\('line not read', 'voice was off when it arrived', false, \{ diag: true, words:/);
  assert.match(ui, /function cvSaid\(since\)/);
  assert.match(ui, /if \(cvSaid\(since\) < 5\) return;/);
  assert.match(ui, /cvSaid\(vm\.sweptAll\) >= 6/);
  assert.strictEqual((ui.match(/cv\.all\.length - since|cv\.all\.length - vm\.sweptAll/g) || []).length, 0, 'no sweep decision counts the diagnostic lines');
  assert.strictEqual((ui.match(/cv\.all\.push\(/g) || []).length, 1, 'one place adds to the log, with the two caps');
  assert.strictEqual((ui.match(/function speechSettings\(/g) || []).length, 1, 'defined once (a second definition silently replaces the first)');
  assert.strictEqual((ui.match(/function speechPrefs\(/g) || []).length, 1);
  const listen = app('js/listen.js');
  ['segNote', 'stamp', 'lvl', 'tenths'].forEach(f => assert.strictEqual((listen.match(new RegExp('function ' + f + '\\(', 'g')) || []).length, 1, f + ' is defined once'));
});
