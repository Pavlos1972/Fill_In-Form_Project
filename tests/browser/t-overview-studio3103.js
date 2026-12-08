/* Client Overview Studio 3.10.3 and Risk Application 1.8 (Paul 08/12 14:37 to 14:48, relayed by the Fix Skills chat) on the real pages, over the INVENTED client Lena Voss:
   item 1c: the red "Income portion p.m. needed" goes as soon as a figure is typed in the box;
   item 4b: accepting the FNA sets the Pending reduced and comparative quotes to Not accepted, with a one-line message and Undo; Undo puts them back;
   item 4: a quote set to Not accepted stays on its page with its badge;
   item 2: the Risk Application's Beneficiary details has "Add spouse" (from the Fact Find's spouse) beside "Add beneficiary". Fails on 3.10.2 / 1.7. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), clone = x => JSON.parse(JSON.stringify(x));
const mk = (k, no, ins) => { const q = OVn.store.addQuote(s0, k); Object.assign(q, { insurer: ins || 'BrightRock', number: no, date: '25/11/2026', premium: 1584.88, status: 'pending' }); q.lines = clone(LV.quoteLines()).map(l => OVn.store.newLine(l.type, l)); return q; };
const F = mk('fna', '130000901'); F.lines.find(l => l.type === 'death').life.monthly = null;
mk('reduced', '130000902'); mk('comparative', '130000903', 'Other Co');
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const ffStore = require(path.resolve(dir) + '/js/store.js');
function factFindText() { const f = ffStore.blank(); ffStore.setField(f, 'fname', 'Lena'); ffStore.setField(f, 'sname', 'Voss'); ffStore.setField(f, 'sp_name', 'Tomas'); return ffStore.toJSON(f); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript', '.json': 'application/json', '.pfb': 'application/octet-stream' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 01.12.26.json'), STATE); await p.waitForTimeout(400);
    ok(await p.evaluate(() => OV.schema.pageVersion === '3.10.3'), 'page 3.10.3');
    await p.click('[data-block="now:needs"]'); await p.waitForTimeout(300); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const sel = 'input[data-p^="blocks.fna.quotes.0.lines."][data-p$=".life.monthly"]';
    const lab = () => p.evaluate(s => { const els = Array.from(document.querySelectorAll(s)).filter(e => e.closest('tr') && e.closest('tr').querySelector('small.sm')); const tr = els.map(e => e.closest('tr')).find(t => /needed/.test(t.innerText)) || (window.__tr || null); if (tr) window.__tr = tr; return tr ? { text: tr.querySelector('small.sm').textContent, need: tr.querySelector('small.sm').classList.contains('need'), p: (tr.querySelector(s) || {}).getAttribute && tr.querySelector(s).getAttribute('data-p') } : null; }, sel);
    const before = await lab();
    ok(before && before.need && /Income portion p\.m\. needed/.test(before.text), 'item 1c: the death line shows the red label before (' + JSON.stringify(before) + ')');
    if (before) { const inp = await p.$('input[data-p="' + before.p + '"]'); await inp.fill('980'); await inp.press('Tab'); await p.waitForTimeout(300); }
    const after = await p.evaluate(() => { const tr = window.__tr; const sm = tr && tr.querySelector('small.sm'); return sm ? { text: sm.textContent, need: sm.classList.contains('need') } : null; });
    ok(after && !after.need && after.text === 'Income portion p.m.', 'item 1c: typed 980, the label goes at once (' + JSON.stringify(after) + ')');
    await p.screenshot({ path: path.join(out, 's3103-label.png') });

    /* item 4b: accept the FNA */
    await p.evaluate(() => { const s = document.querySelector('select[data-p="blocks.fna.quotes.0.status"]'); s.value = 'accepted'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(400);
    const t1 = await p.evaluate(() => document.querySelector('#toast').innerText);
    ok(/Set to Not accepted because .*130000901.*was accepted/.test(t1) && /130000902/.test(t1) && /130000903/.test(t1) && /Undo/.test(t1), 'item 4b: one line names the two quotes, with Undo: ' + t1);
    const st = await p.evaluate(() => [OV.app.state.blocks.reduced.quotes[0].status, OV.app.state.blocks.comparative.quotes[0].status]);
    ok(st[0] === 'notaccepted' && st[1] === 'notaccepted', 'item 4b: both set to Not accepted (' + st + ')');
    await p.screenshot({ path: path.join(out, 's3103-auto.png') });
    await p.click('#toast [data-toastlink="0"]'); await p.waitForTimeout(300);
    const st2 = await p.evaluate(() => [OV.app.state.blocks.reduced.quotes[0].status, OV.app.state.blocks.comparative.quotes[0].status]);
    ok(st2[0] === 'pending' && st2[1] === 'pending', 'item 4b: Undo puts them back (' + st2 + ')');

    /* item 4: Not accepted keeps the FNA on its page */
    await p.evaluate(() => { const s = document.querySelector('select[data-p="blocks.fna.quotes.0.status"]'); s.value = 'notaccepted'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(400);
    const main = await p.evaluate(() => document.querySelector('#main').innerText);
    ok(/130000901/.test(main) && !/No FNA on file/.test(main), 'item 4: the Not accepted FNA stays on Needs & shortfall');
    ok(await p.evaluate(() => OV.calc.shortfall(OV.app.state).has), 'item 4: the shortfall is still worked from it');

    /* item 2: the Risk Application */
    await p.goto(addr + 'short-risk.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew').catch(() => {});
    await p.evaluate(t => SR.app.loadFactFindText(t, 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json'), factFindText()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => SR.schema.version === '1.8'), 'Risk Application 1.8');
    await p.evaluate(() => { const g = document.querySelector('#nav [data-page="family"]'); g && g.click(); }); await p.waitForTimeout(300);
    const btn = await p.$('[data-addspouse]');
    ok(!!btn && /Add spouse/.test(await btn.innerText()), 'item 2: "Add spouse" beside "Add beneficiary"');
    if (btn) { await btn.click(); await p.waitForTimeout(300); }
    const row = await p.evaluate(() => (SR.app.state.l.benef[0] || {}));
    ok(row.d && row.d.name === 'Tomas Voss' && row.d.relation === 'Spouse' && row.st === 'verify', 'item 2: the spouse row, amber (' + JSON.stringify(row) + ')');
    await p.screenshot({ path: path.join(out, 's3103-spouse.png') });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
