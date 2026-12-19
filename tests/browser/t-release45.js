/* Release 4.5 on the real page, as Fact Find 6.8 has it: the 4.5 meetings list (one line per meeting, folding) is kept in the file but off the screen; an older file with two meetings opens with both in
   Meeting notes (newest on top, each picked to show its notes), First meeting completed the earliest, and the stamps on Meeting info. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.evaluate(() => {                                                                   // an older (6.7) file with two meetings in the 4.5 list and no Meeting notes yet
    const S = FF.store.blank(); FF.store.setField(S, 'fname', 'Annabel'); FF.store.setField(S, 'date', '28/10/2026');
    const j = JSON.parse(FF.store.toJSON(S)); j.schema = '6.7.2'; j.l.mtg = undefined;
    j.l.meetings = [{ d: { date: '14/10/2026', type: 'Teams Meeting', who: 'Annabel Kuiper van Wyk', covered: 'Client info' }, st: 'confirmed' }, { d: { date: '28/10/2026', type: 'Teams Meeting', who: 'Annabel Kuiper van Wyk', covered: 'Cover' }, st: 'confirmed' }];
    FF.app.setState(FF.store.fromJSON(JSON.stringify(j)));
  });
  await p.click('.nav button[data-sec="mtginfo"]'); await p.waitForTimeout(300);
  ok(!(await p.$('details.fold[data-fold="meetings"]')) && (await p.$$('.rc-meetings')).length === 0, 'the 4.5 meetings list is off the screen');
  ok(await p.evaluate(() => FF.app.state.l.meetings.length === 2), 'and kept in the file');
  ok(await p.evaluate(() => FF.app.state.f.date.v === '14/10/2026'), 'First meeting completed is the earliest meeting: ' + await p.evaluate(() => FF.app.state.f.date.v));
  ok((await p.$$('.stamps .stamp')).length === 2, 'two stamps on Meeting info');
  await p.click('.nav button[data-sec="mtgnotes"]'); await p.waitForTimeout(300);
  const picks = await p.evaluate(() => [...document.querySelectorAll('.mtglist .mtgpick')].map(e => e.textContent));
  ok(picks.length === 2 && /28\/10\/2026/.test(picks[0]) && /14\/10\/2026/.test(picks[1]), 'Meeting notes: both meetings, newest on top: ' + JSON.stringify(picks));
  ok(await p.evaluate(() => /Annabel Kuiper van Wyk/.test(document.querySelector('.mtgwrap').textContent)), 'the picked meeting shows its notes (who was on the call)');
  await p.setViewportSize({ width: 800, height: 900 }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'at 800 wide the page does not scroll sideways');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await b.close(); process.exit(bad ? 1 : 0);
})();
