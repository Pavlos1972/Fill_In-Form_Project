/* The numbered priority areas, the Priorities to be Focused on box (empty, filling, Refresh in one tap, Claude's version), and Broker on record starting as Other broker. */
const { chromium } = require(process.argv[2] + '/playwright');
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  const fresh = async (ask) => {
    const c = await b.newContext({ viewport: { width: 1500, height: 1100 } }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + process.argv[3] + '/index.html');
    await p.evaluate(src => { const fn = eval('(' + src + ')'); window.__asked = []; FF.voiceBackend = { available: true, warm: () => Promise.resolve(), ask: (s, u) => { window.__asked.push(JSON.parse(u)); return Promise.resolve(fn(s, JSON.parse(u))); } }; }, ask || `(s, b) => JSON.stringify({ areas: {} })`);
    return p;
  };
  const nav = (p, sec) => p.click('.nav button[data-sec="' + sec + '"]').then(() => p.waitForTimeout(250));
  const val = (p, id) => p.evaluate(id => (document.querySelector('[data-f="' + id + '"]') || {}).value, id);

  // ---- numbered areas and the box at the top ----
  let p = await fresh();
  await nav(p, 'prio');
  const heads = await p.evaluate(() => [...document.querySelectorAll('.prio > header h3')].map(e => e.textContent.trim()));
  ok(heads.slice(0, 9).join(' | ') === '1. Personal Risk Covers | 2. Business Assurance | 3. Retirement Planning | 4. RGAR | 5. Investment Planning | 6. EGAR | 7. Medical Aid | 8. Will | 9. Short Term', 'the nine areas are numbered 1 to 9 (5.9: Business Assurance is 2): ' + heads.join(' | '));
  ok(heads.length === 9, 'no area without a number: ' + heads.length);
  // 6.8 (D1): a colour strip replaces the Priorities to be Focused on box (the box is kept in the file, off screen)
  const pos = await p.evaluate(() => { const t = document.querySelector('.pstrip'), a = document.querySelector('.prio'); return !!t && !!a && t.getBoundingClientRect().bottom <= a.getBoundingClientRect().top + 1; });
  ok(pos === true, 'the priorities strip is above the first area');
  ok(await p.evaluate(() => !document.querySelector('[data-f="focus"]')), 'the old Priorities to be Focused on box is off the screen');
  const chips = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pstrip .pchip')].map(e => [e.dataset.chip, e.className.replace('pchip', '').trim()])));
  ok(Object.values(await chips()).every(k => k === 'p0' || k === 'na'), 'at first no chip has a colour: ' + JSON.stringify(await chips()));

  // ---- the chips follow the decisions ----
  await p.click('[data-dec="life|Priority: client agrees"]'); await p.waitForTimeout(250);
  await p.click('[data-dec="med|Priority: client agrees"]'); await p.waitForTimeout(250);
  await p.click('[data-dec="will|Not a priority"]'); await p.waitForTimeout(250);
  await p.click('[data-dec="inv|Client not sure, needs to think about it"]'); await p.waitForTimeout(250);
  const c = await chips();
  ok(c.life === 'p1' && c.med === 'p1' && c.will === 'p2' && c.inv === 'p3', 'green for a priority, red for not a priority, yellow for not sure: ' + JSON.stringify(c));
  await p.click('.pstrip .pchip[data-chip="will"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const a = document.querySelector('[data-prio="will"]').getBoundingClientRect(); return a.top < innerHeight && a.bottom > 0; }), 'a chip takes the page to its area');

  // ---- Broker on record ----
  p = await fresh();
  await nav(p, 'cover'); await p.selectOption('[data-f="has_risk"]', 'Yes'); await p.click('button[data-add="risk"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => document.querySelector('[data-l="risk"][data-i="0"][data-k="broker"]').value) === 'Other broker', 'a new policy row starts with Broker on record = Other broker');
  await p.selectOption('[data-l="risk"][data-i="0"][data-k="broker"]', 'Paul K'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => FF.app.state.l.risk[0].d.broker) === 'Paul K', 'and it can be changed');
  await nav(p, 'other');
  const boxes = ['ma_broker', 'gap_broker', 'will_broker', 'sti_broker'];
  ok((await Promise.all(boxes.map(id => val(p, id)))).every(v => v === 'Other broker'), 'the four boxes in Medical, will & short-term start as Other broker, before any answer is given');
  await p.selectOption('[data-f="ma"]', 'Medical aid'); await p.selectOption('[data-f="gap"]', 'Yes'); await p.selectOption('[data-f="will"]', 'Yes'); await p.selectOption('[data-f="sti"]', 'Yes'); await p.waitForTimeout(300);
  ok((await Promise.all(boxes.map(id => val(p, id)))).every(v => v === 'Other broker'), 'and they stay Other broker when the answers above them open the boxes');
  const labels = await p.evaluate(() => [...document.querySelectorAll('.main .f .l > span:first-child')].map(e => e.textContent.trim()).filter(x => /broker/i.test(x)));
  ok(labels.length === 4 && labels.every(x => x === 'Broker on record'), 'all four are labelled Broker on record: ' + labels.join(' | '));
  await p.selectOption('[data-f="will_broker"]', 'Through company'); await p.selectOption('[data-f="ma"]', 'None'); await p.waitForTimeout(250);
  ok((await val(p, 'ma_broker')) === '' && (await val(p, 'will_broker')) === 'Through company', 'None takes the untouched default away; a chosen broker stays');
  await p.screenshot({ path: process.argv[4] + '/priorities-broker.png' });
  // ---- a file saved before these rules existed (the Rosalind file) ----
  p = await fresh();
  const json = await p.evaluate(() => {
    const s = FF.store.blank(), set = (id, v, st) => { s.f[id] = { v, st: st || 'heard' }; };
    set('fname', 'Rosalind'); set('d_desk', '90'); set('d_trav', '10'); set('pr_life', FF.schema.PRIORITY, 'confirmed'); set('pr_med', FF.schema.PRIORITY, 'confirmed'); set('has_risk', 'Yes'); set('has_inv', 'Yes'); set('ma', 'Medical aid'); set('pr_life_cm', 'First priority: relook at the risk covers');
    s.l.risk = [{ d: { prov: 'Liberty', spend: 'R 2 231.35', broker: '', notes: '' }, st: 'heard' }];
    s.l.inv = [{ d: { type: 'Other', prov: 'FNB', val: 'R 11 000.00', prem: 'R 200.00', broker: '' }, st: 'confirmed' }];
    const o = JSON.parse(FF.store.toJSON(s)); delete o.focus; return JSON.stringify(o);
  });
  await p.evaluate(j => { FF.app.setState(FF.store.fromJSON(j)); }, json);
  await nav(p, 'occ');
  ok((await Promise.all(['d_desk', 'd_supo', 'd_trav', 'd_sups', 'd_light', 'd_mod', 'd_heavy'].map(id => val(p, id)))).join(',') === '90,0,10,0,0,0,0', 'an older file opens with 0 in the empty duties when the others add up to 100%');
  await nav(p, 'prio'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => ['life', 'med'].every(k => document.querySelector('.pstrip .pchip[data-chip="' + k + '"]').classList.contains('p1'))), 'an older file opens with its green areas green on the strip');
  ok(await p.evaluate(() => FF.app.state.l.risk[0].d.broker === 'Other broker' && FF.app.state.l.inv[0].d.broker === 'Other broker' && FF.app.state.f.ma_broker.v === 'Other broker'), 'and the empty Broker on record in its policy rows, and in the Medical aid box, are Other broker');

  // ---- Lump Sum Disability on the BrightRock Risk Calculation page ----
  p = await fresh();
  await p.evaluate(() => { const s = FF.app.state; FF.store.setField(s, 'net', 'R 20 000.00'); FF.store.addRow(s, 'kids', { name: 'A', cost: 'R 5 950.00' }, 'confirmed'); FF.store.addRow(s, 'kids', { name: 'B', cost: 'R 5 150.00' }, 'confirmed'); FF.store.addRow(s, 'debts', { type: 'Credit card', inst: 'R 2 000.00', payer: 'Client' }, 'confirmed'); FF.store.addRow(s, 'debts', { type: 'Revolving credit', inst: 'R 700.00', payer: 'Client' }, 'confirmed'); FF.app.redraw(); });
  await nav(p, 'calc');
  const titles = await p.evaluate(() => [...document.querySelectorAll('.main .block-title')].map(e => e.textContent.trim()));
  ok(titles.includes('Lump Sum Disability: fractured cover') && !titles.some(t => /^Permanent disability: fractured/.test(t)), 'the block is called Lump Sum Disability: fractured cover: ' + titles.join(' | '));
  ok(!/same household income needed as the Life cover/.test(await p.evaluate(() => document.body.innerText)), 'and no longer says it is built on the Life cover');
  const pdv = await p.evaluate(() => ['pd_hh', 'pd_cc', 'pd_dr', 'pd_need', 'pd_hhabi', 'pd_ccabi'].map(id => (document.querySelector('[data-f="' + id + '"]') || {}).value));
  ok(pdv.join(' | ') === 'R 20 000.00 | R 11 100.00 | R 2 700.00 | R 6 200.00 | 5% | 5%', 'it shows its own four figures and the two ABIs: ' + pdv.join(' | '));
  ok(await p.evaluate(() => ['pd_hh', 'pd_cc', 'pd_dr', 'pd_need'].every(id => { const e = document.querySelector('[data-f="' + id + '"]'); return e && (e.readOnly || e.disabled); })), 'the four sums cannot be typed over');
  await p.screenshot({ path: process.argv[4] + '/priorities-lumpsum.png', clip: { x: 0, y: 100, width: 1500, height: 800 } });

  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  console.log(bad ? bad + ' FAILED' : 'all pass'); await b.close(); process.exit(bad ? 1 : 0);
})();
