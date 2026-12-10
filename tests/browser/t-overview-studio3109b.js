/* Client Overview Studio 3.10.9, the Fix Skills chat's real-file audit of a37a2c7, on the real page over the INVENTED client Lena Voss (invented figures):
   (2) a single-life card: the life's name in bold with the product small under it, no input boxes in the figure cells of a closed card (See more opens them); (3) "Whole Life" shows Whole of life (WOL);
   (4) a long ACI wording reads "Age rated"; (5) ABI 3.5%, never 3.50; (6) the Retrenchment protector heading never breaks inside a word at 1440 px; (8) Cession: Ceded when a letter is on file;
   (9) a scanned PDF with no text layer is drawn page by page and each page turned upright. Fails on a37a2c7. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
const scannedCoverPdf = require('./scanned-cover-pdf.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.marital = { v: 'Married ANC', st: 'confirmed' };
const s0 = LV.build(OVn, ff); OVn.check.settleAll(s0);
const it = { id: 'p-ex', lines: [] }; s0.blocks.policies.items.push(it);
OVn.docs.applyPolicy(s0, it, { insurer: 'Example Life', product: 'Whole Life Plan', policyNo: '555000111', premium: 1050.25, aciText: 'Each year with age and the yearly increase of the cover', abi: 3.5, baseIncrease: 3.5,
  lines: [{ type: 'other', label: 'Whole Life Plan', life: { lump: 1200000 }, term: 'Whole Life', abi: 3.5 }] }, 'Example PS - 555000111 - 01.03.19 - (L Voss).pdf');
it.cessions = [{ bank: 'Example Bank Ltd', date: '01/02/2026', file: 'Cession confirmation letter - 555000111.pdf', policyNo: '555000111', benefits: [] }];
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const SCAN = scannedCoverPdf(3, { upright: [1], pixel: [2] }).toString('base64');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    await p.evaluate(() => { const bt = [...document.querySelectorAll('#main [data-see="p-ex"]')][0]; if (bt) bt.click(); }); await p.waitForTimeout(400);          /* Studio 3.10.11 (item 8): every card opens closed; See more shows its lines */
    const card = () => p.evaluate(() => { const bd = [...document.querySelectorAll('#main tbody.plines')].filter(x => /555000111/.test((x.previousElementSibling && x.previousElementSibling.innerText) || '') || x.getAttribute('data-plines') === 'p-ex')[0]; if (!bd) return null;
      const r = bd.querySelector('tr.ln'); if (!r) return null; const tds = [...r.children]; return { name: (r.querySelector('td.need b') || {}).innerText, desc: (r.querySelector('td.need small.pdesc') || {}).innerText, inputs: r.querySelectorAll('input, select').length,
        term: tds[1].innerText.trim(), aci: (r.querySelector('td.aci1c') || {}).innerText, abi: tds[tds.length - 2].innerText.trim(), headBreak: (() => { const th = bd.querySelector('tr.phd th.retrh'); if (!th) return 'none'; const cs = getComputedStyle(th); return cs.overflowWrap + '/' + cs.wordBreak; })() }; });
    let c = await card();
    ok(c && c.name === 'Mrs L Voss' && /Whole Life Plan/.test(c.desc || ''), '(2) the life\'s name in bold, the product small under it: ' + JSON.stringify(c && [c.name, c.desc]));
    ok(c && c.inputs === 0, '(2) no input boxes in the card\'s figure cells: ' + (c && c.inputs));
    ok(c && c.term === 'Whole of life (WOL)', '(3) Whole Life shows Whole of life (WOL): ' + (c && c.term));
    ok(c && c.aci.trim() === 'Age rated', '(4) the ACI short, the full wording on hover: ' + (c && c.aci));
    ok(c && c.abi === '3.5%', '(5) ABI 3.5%: ' + (c && c.abi));
    ok(c && c.headBreak === 'normal/normal', '(6) the Retrenchment protector heading wraps between words only: ' + (c && c.headBreak));
    c = await card();
    ok(c && c.inputs === 0, '(2, Studio 3.10.11 item 9) the open card\'s lines are never boxes: ' + (c && c.inputs));
    const ced = await p.evaluate(() => { const e = document.querySelector('#main [data-dtl="p-ex"] .cedeon'); return e ? e.innerText : ''; });
    ok(/^Ceded \(1 cession letter on file\)$/.test(ced), '(8) the Cession box says Ceded: ' + ced);
    await p.screenshot({ path: out + '/s3109b-card.png', fullPage: false });
    /* (9) the scan: page 1 upright, page 2 sideways in its pixels, page 3 sideways by its placement: each sent upright */
    const sc = await p.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const f = new File([u], 'Liberty scan.pdf', { type: 'application/pdf' });
      const r = await OV.view.pageImagesUpright(f, 12); return { n: r.pages.length, text: r.text, turns: r.pages.map(x => x.turn), wide: r.pages.map(x => x.width > x.height) }; }, SCAN);
    ok(sc.n === 3 && sc.text === 0, '(9) three pages drawn, no text layer: ' + JSON.stringify(sc));
    ok(sc.turns[0] === 0 && sc.turns[1] === 90 && sc.turns[2] === 90, '(9) each page turned upright (0, 90, 90): ' + JSON.stringify(sc.turns));
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
