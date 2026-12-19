/* Release 4.0 on the real page, as Fact Find 6.8 has it (B1-B4, F): one Meeting line on Meeting info; the meetings held as stamps under it, from Meeting notes; the old meetings list kept in the file, off screen;
   First meeting completed stays the first meeting; the PDF lists the meetings of the year; a saved file opened on a later day and voice switched on asks whether today is another meeting (once), and a new form never asks. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const asked = []; let answer = true; p.on('dialog', d => { asked.push(d.message()); answer ? d.accept() : d.dismiss(); });
  await p.goto('file://' + dir + '/index.html');
  const val = id => p.evaluate(id => (document.querySelector('[data-f="' + id + '"]') || {}).value, id);
  const today = await p.evaluate(() => FF.util.todayDMY());
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'date', '12/11/2026'); FF.store.setField(FF.app.state, 'fname', 'Sam'); FF.store.setField(FF.app.state, 'sname', 'Test'); FF.app.redraw(); });
  const main = () => p.evaluate(() => document.getElementById('main').textContent);

  await p.click('.nav button[data-sec="mtginfo"]'); await p.waitForTimeout(300);
  let t = await main();
  ok(!/Meetings held/.test(t) && /No meeting held yet/.test(t), 'one Meeting line; no meeting notes yet: the stamps say so (retest 11c: no heading)');
  ok(await p.evaluate(() => !document.querySelector('[data-add="meetings"]') && !document.querySelector('.rc-meetings')), 'the old meetings list (4.0) is off the screen');
  ok(await p.evaluate(() => { const st = document.querySelector('#main .stamps'); const prev = st && st.previousElementSibling; const titles = [...document.querySelectorAll('#main .block-title')].map(e => e.textContent); return st && titles.indexOf('Meetings held') < 0 && (!prev || !prev.classList.contains('block-title')); }), 'the stamps sit directly under the Meeting line, no heading of their own');

  /* two meetings in Meeting notes: two stamps, newest on top; First meeting completed stays */
  await p.evaluate(() => { FF.store.addRow(FF.app.state, 'mtg', { date: '12/11/2026', type: 'Teams Meeting', gist: 'Client info' }); FF.store.addRow(FF.app.state, 'mtg', { date: '26/11/2026', type: 'Telephonic Meeting', gist: 'Cover, retirement and the will', notes: 'Others on the call: Mariette (spouse)' }); FF.app.redraw(); });
  await p.click('.nav button[data-sec="mtginfo"]'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => [...document.querySelectorAll('.stamps .stamp b')].map(e => e.textContent));
  ok(st.length === 2 && /26\/11\/2026/.test(st[0]) && /12\/11\/2026/.test(st[1]), 'two stamps, newest on top: ' + JSON.stringify(st));
  ok((await val('date')) === '12/11/2026', 'First meeting completed stays the first meeting');

  /* the PDF */
  const b64 = await p.evaluate(() => FF.pdf.build(FF.app.state).output('datauristring').split(',')[1]);
  fs.writeFileSync(out + '/r40.pdf', Buffer.from(b64, 'base64'));
  const raw = cp.execFileSync('pdftotext', ['-raw', out + '/r40.pdf', '-']).toString().replace(/\s+/g, ' ');
  ok(/Meetings of the year/.test(raw) && /12\/11\/2026/.test(raw) && /26\/11\/2026/.test(raw) && /Cover, retirement and the will/.test(raw) && /Mariette \(spouse\)/.test(raw), 'the PDF lists the meetings of the year with their dates, what was covered and who was on the call');

  /* the question on opening a saved file */
  await p.evaluate(() => { const s = FF.store.blank(); FF.store.setField(s, 'fname', 'Ann'); FF.store.setField(s, 'sname', 'Old'); FF.store.setField(s, 'date', '12/11/2026'); FF.app.setState(FF.store.fromJSON(FF.store.toJSON(s))); });
  const n0 = await p.evaluate(() => FF.app.state.l.mtg.length);
  asked.length = 0; await p.click('#btnVoice'); await p.waitForTimeout(500);
  ok(asked.length === 1 && /last worked on 12\/11\/2026/.test(asked[0]) && /another meeting/.test(asked[0]), 'a saved file from an earlier day, voice on: the form asks whether today is another meeting: ' + JSON.stringify(asked[0] || '').slice(0, 140));
  ok(await p.evaluate(([n, today]) => FF.app.state.l.mtg.length === n + 1 && FF.app.state.l.mtg.some(r => r.d.date === today), [n0, today]) && (await p.evaluate(() => FF.app.state.f.date.v)) === '12/11/2026', 'OK adds today to Meeting notes; First meeting completed stays 12/11/2026');
  await p.click('#btnVoice'); await p.waitForTimeout(300); asked.length = 0; await p.click('#btnVoice'); await p.waitForTimeout(400);
  ok(asked.length === 0, 'switching voice off and on again does not ask a second time');
  await p.click('#btnVoice'); await p.waitForTimeout(200);

  /* No, and a new form */
  await p.evaluate(() => { const s = FF.store.blank(); FF.store.setField(s, 'fname', 'Bob'); FF.store.setField(s, 'sname', 'Old'); FF.store.setField(s, 'date', '12/11/2026'); FF.app.setState(FF.store.fromJSON(FF.store.toJSON(s))); });
  const n1 = await p.evaluate(() => FF.app.state.l.mtg.length);
  answer = false; asked.length = 0; await p.click('#btnVoice'); await p.waitForTimeout(400);
  ok(asked.length === 1 && (await p.evaluate(() => FF.app.state.l.mtg.length)) === n1 && (await p.evaluate(() => FF.app.state.f.date.v)) === '12/11/2026', 'Cancel carries on as the same meeting: nothing is added');
  await p.click('#btnVoice'); await p.waitForTimeout(200);
  await p.evaluate(() => { FF.app.setState(FF.store.blank()); }); asked.length = 0; await p.click('#btnVoice'); await p.waitForTimeout(400);
  ok(asked.length === 0, 'a new form (dated today) never asks');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close(); process.exit(bad ? 1 : 0);
})();
