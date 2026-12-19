/* Fact Find 6.0, the real page (an INVENTED review client): where Paul is broker on record we already have the schedule.
   Every policy of retirement annuities and investments has Paul K: their "Schedule(s) requested" boxes say Policy Schedules saved in Client File (a default, so Paul can change it);
   the provident fund through the company keeps its request. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], shots = process.argv[4] || require('os').tmpdir();
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /^6\.[012345678](?:\.[12])?$/.test(FF.schema.version) && document.querySelector('meta[name="wr-build"]').content === FF.schema.version), '0. the page is 6.0 or later (6.1: Studio 3.0) and the build matches');
  await p.evaluate(() => {
    const S = FF.app.state, set = (id, v) => FF.store.setField(S, id, v, 'confirmed');
    set('fname', 'Thandi'); set('sname', 'Invented');
    set('has_ra', 'Yes'); FF.store.addRow(S, 'ret_ra', { prov: 'Momentum', broker: 'Paul K' }); FF.store.addRow(S, 'ret_ra', { prov: 'NinetyOne', broker: 'Paul K' });
    set('has_pp', 'Yes'); FF.store.addRow(S, 'ret_pp', { type: 'Provident fund', prov: 'Northwind Provident Fund', broker: 'Through company' });
    FF.app.redraw();
  });
  const st = await p.evaluate(() => ({ ra: FF.app.state.f.ps_ra, pp: FF.app.state.f.ps_pp }));
  ok(st.ra.v === FF_SAVED() && st.ra.st === 'preset', '1. every RA has Paul K: the box says saved, as a default');
  function FF_SAVED() { return 'Policy Schedules saved in Client File'; }
  ok(st.pp.v === '', '1. the provident fund through the company keeps its box empty (to be asked for)');
  const pts = await p.evaluate(() => FF.actions.local(FF.app.state).filter(l => /schedule|statement/i.test(l)));
  ok(pts.length === 1 && /^Request the current Northwind Provident Fund provident fund statement from the client Thandi\.$/.test(pts[0]), '2. one request, for the provident fund only: ' + pts.join(' | '));
  await p.evaluate(() => { FF.store.addRow(FF.app.state, 'ret_ra', { prov: 'Allan Gray', broker: 'Other broker' }); FF.app.redraw(); });
  ok(await p.evaluate(() => FF.app.state.f.ps_ra.v === ''), '3. a row with another broker: the saved default goes again');
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'ps_ra', 'Other', 'confirmed'); FF.store.delRow(FF.app.state, 'ret_ra', 2); FF.app.redraw(); });
  ok(await p.evaluate(() => FF.app.state.f.ps_ra.v === 'Other'), '4. Paul\'s own choice is never replaced');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
