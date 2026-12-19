const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'); const dir = process.argv[3], shots = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:' + srv.address().port + '/');
  const nav = sec => p.click('.nav button[data-sec="' + sec + '"]');
  const has = sel => p.evaluate(s => !!document.querySelector(s), sel);

  const order = await p.evaluate(() => [...document.querySelectorAll('.nav button[data-sec]')].map(x => x.dataset.sec).join(' '));
  ok(order === 'mtginfo info occ income debts kids cover retire inv other health prio calc admin mtgnotes', 'the pages are in the 6.8 order (Meeting info first, Meeting notes last): ' + order);

  await nav('health'); ok(!(await has('[data-f="smoker"]')), 'Smoker is not on Health');
  await nav('info'); ok(await has('[data-f="smoker"]'), 'Smoker is on Client info');
  await p.selectOption('[data-f="smoker"]', 'Smoker'); ok(await p.evaluate(() => FF.app.state.f.smoker.v === 'Smoker'), 'and can be answered there');

  await nav('cover'); ok(!(await has('[data-f="loa"]')), 'the LOA is not on the cover page');
  for (const sec of ['mtginfo', 'admin', 'mtgnotes']) { await nav(sec); ok(!(await has('[data-f="loa"]')), '6.8: the LOA is kept in the file but on no page (' + sec + ')'); }
  await nav('mtgnotes'); ok(await has('.mtgpa'), 'the action points are on Meeting notes (6.8 retest: the chosen meeting\u2019s, read only)');

  await nav('retire');
  const heads = await p.evaluate(() => [...document.querySelectorAll('.block-title')].filter(e => /Request Current Policy Schedule/.test(e.textContent)).length);
  ok(heads === 2 && (await has('[data-msb="ps_ra"]')) && (await has('[data-msb="ps_pp"]')), 'Retirement has a schedule request under each list: ' + heads);

  await nav('kids'); await p.selectOption('[data-f="has_kids"]', 'Yes'); await p.click('button[data-add="kids"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => /Childcare \(R p\.m\.\)/.test(document.body.innerText) && /whatever amount is agreed on the call/.test(document.body.innerText)), 'Children shows Childcare (R p.m.) and says what goes in it');

  await nav('prio'); await p.evaluate(() => { FF.store.setField(FF.app.state, 'pr_will', 'Priority: client agrees'); FF.store.setField(FF.app.state, 'pr_st', 'Priority: client agrees'); FF.app.redraw(); }); await nav('prio'); await p.waitForTimeout(200);
  const ref = await p.evaluate(() => ['ref_will', 'ref_sti'].map(id => { const e = document.querySelector('[data-f="' + id + '"]'); return e ? [...e.options].map(o => o.textContent.trim()).filter(Boolean).join(' / ') : null; }));
  ok(ref[0] === 'Capital Legacy to contact client / Not required' && ref[1] === 'Cameron to contact client / Not required / Already with Cameron (broker on record)', 'the referral choices no longer restate a box above: ' + JSON.stringify(ref));

  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close(); srv.close();
});
