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
  const set = (id, v) => p.evaluate(([id, v]) => FF.store.setField(FF.app.state, id, v), [id, v]);

  // 1. a schedule request under each retirement list
  await nav('retire');
  const order = await p.evaluate(() => [...document.querySelectorAll('.block-title')].map(e => e.textContent.trim()).filter(t => /Retirement annuities|Pension and provident|Request Current/.test(t)));
  ok(order.join('|') === 'Retirement annuities|Request Current Policy Schedule(s)|Pension and provident funds|Request Current Policy Schedule(s)', 'a schedule request sits under each retirement list: ' + order.join(' | '));

  // 2-4. the notes under the BrightRock quotes
  // 6.8 (D4/D5): each BrightRock Fractured card carries its basis note, under its boxes; a standard card has none
  await set('pr_life', 'Priority: client agrees'); await set('has_group', 'Yes');
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'has_group', 'Yes'); ['fna', 'sf', 'lfl', 'red', 'chg'].forEach(k => FF.store.addCard(FF.app.state, k, { ins: 'BrightRock Fractured' })); FF.store.addCard(FF.app.state, 'fna', { ins: 'Sanlam' }); FF.app.redraw(); }); await nav('prio'); await p.waitForTimeout(200);
  const notes = await p.evaluate(() => [...document.querySelectorAll('.qcard.br .blocknote')].map(e => e.textContent.replace(/\. Built from the BrightRock Risk Calculation page\..*$/, '')));
  ok(notes.join('|') === 'BR FNA Quote based on Fact Find|BR Shortfall Quote based on BR FNA Quote minus Group Risk|BR Like-for-like Quote based on the current policy schedule|BR Reduced Quote based on BR Shortfall Quote (if BR Shortfall Quote is applicable)|BR quote that changes named benefits (no monthly amount): write what to change below', 'the five BrightRock notes (6.8: one per card, in the card order): ' + JSON.stringify(notes));
  ok(await p.evaluate(() => document.querySelectorAll('.qcard.std .blocknote').length === 0), 'the standard card has no note');
  ok(await p.evaluate(() => { const c = document.querySelector('.qcard.br'), n = c.querySelector('.blocknote'), f = c.querySelector('[data-cardbox$=":pol"]'); return n && f && n.getBoundingClientRect().top > f.getBoundingClientRect().bottom - 2; }), 'the FNA note is below the boxes');
  await set('has_group', 'No'); await p.evaluate(() => FF.app.redraw()); await nav('prio');
  ok(await p.evaluate(() => ![...document.querySelectorAll('.blocknote')].some(e => /BR Shortfall Quote based on BR FNA/.test(e.textContent))), 'with no group risk the shortfall block, and its note, go');

  // 5. the action points
  await p.evaluate(() => { FF.app.state.l.rq.slice().forEach(r => FF.store.delCard(FF.app.state, r.d.key)); });
  await set('has_group', 'Yes'); await set('fname', 'Thandi'); await set('bf_fna_req', 'Request a quote'); await p.evaluate(() => FF.app.redraw()); await nav('mtgnotes'); await p.waitForTimeout(900);
  const pa = await p.evaluate(() => (FF.app.paDraft(false), FF.app.state.f.pa_actions.v));
  ok(/BrightRock Fractured FNA quote.*BR FNA Quote based on Fact Find/.test(pa) && !/Shortfall Quote based|Reduced Quote based/.test(pa), 'the action points state the FNA basis and only that one: ' + pa.replace(/\n/g, ' | ').slice(0, 160));

  // 6. waiting period
  await nav('calc'); ok(await p.evaluate(() => document.querySelector('[data-f="ip_wait"]').value === '1 month'), 'the waiting period starts at 1 month');

  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close(); srv.close();
});
