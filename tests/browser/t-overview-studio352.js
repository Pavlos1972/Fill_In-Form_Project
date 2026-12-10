/* Client Overview Studio 3.5.2 (Fix Skills chat, 2 December, after Paul tested 3.5.1 on his real client at 17:22). On the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js).
   Checked on the real page: (1) Rotate turns the page content on the drawn canvas (a band down the left of a sideways page is at the top after one Rotate right), also when clicked while the page is drawing, and a picture file too;
   (2) the menu's "n to check" is the list a click on it opens, every item on a row of the page with an amber chip, a click goes to the row; (3) the policies summary and Total say N/A for an income protector of R0 or none;
   (4) a death-related line with no income portion says "Income portion p.m. needed" in red; (5) a line with no income protector has no waiting period; (6) the Presentation's key points show for every column on the policies,
   Needs & shortfall and Servicing pages with Key points on, never with it off. Screenshots s352-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
const APP = path.resolve(dir);
const OVn = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
function pdf(lines) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const c = 'BT /F1 9 Tf 12 TL 30 820 Td ' + lines.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET';
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF';
  return body;
}
/* a portrait page whose dark band runs down its left side, like a scanned page whose text reads bottom to top */
function pdfBand() {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  const c = '0 0 0 rg 0 0 60 842 re f';
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>'); add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF';
  return body;
}
/* the state, built in Node from the invented fixture, then given to the page */
const s = DM.build(OVn); OVn.check.settleAll(s);
const P = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
P.lines.forEach(l => { if (l.type === 'household') { l.ip = 'N/A'; l.waiting = '1 month'; } if (l.type === 'debt' && l.ip && typeof l.ip === 'object') l.ip.monthly = 0; if (l.type === 'death') l.life.monthly = null; });
P.printedTotals = { life: { lump: 9999999 } };          // a check on the policy itself (the schedule prints a total the lines do not add up to): it must show on the policy's row
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s));

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 }); await require('./answer-type.js')(ctxA); const p = await ctxA.newPage();          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(800); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); }, STATE);

  /* ---- item 1: Rotate turns the page CONTENT: a page whose dark band runs down its LEFT side (text read sideways) has the band at the TOP after one Rotate right, on the drawn canvas itself; also when the click comes while the page is still being drawn; a picture file the same ---- */
  const rot = await p.evaluate(async bytes => {
    const lib = await OV.view.loadPdfJs(), data = new Uint8Array(bytes), wait = ms => new Promise(r => setTimeout(r, ms));
    const band = cv => { const g = cv.getContext('2d'), W = cv.width, H = cv.height, dark = (x, y) => { const d = g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data; return d[0] + d[1] + d[2] < 200; };
      return { w: W, h: H, top: dark(W / 2, H * 0.03), left: dark(W * 0.03, H / 2), right: dark(W * 0.97, H / 2), bottom: dark(W / 2, H * 0.97) }; };
    const canvas = () => document.querySelector('.dvo .dvpage canvas');
    let ctl = OV.view.show({ title: 'Sideways scan A', mode: 'pres' }); await ctl.showPdf(await lib.getDocument({ data: data.slice() }).promise); await wait(600);
    const before = band(canvas());
    document.querySelector('.dvo [data-z="rotr"]').click(); await wait(600); const after = band(canvas()), box = document.querySelector('.dvo .dvpage').getBoundingClientRect(), paper = document.querySelector('.dvo .dvpaper') || document.querySelector('.dvo');
    const fits = box.width <= paper.getBoundingClientRect().width + 1;
    ctl.close();
    /* the click while the page is still being drawn (no wait at all after opening) */
    ctl = OV.view.show({ title: 'Sideways scan B', mode: 'pres' }); const pr = ctl.showPdf(await lib.getDocument({ data: data.slice() }).promise); document.querySelector('.dvo [data-z="rotr"]').click(); await pr; document.querySelector('.dvo [data-z="rotr"]').click(); document.querySelector('.dvo [data-z="rotl"]').click(); await wait(900);
    const race = band(canvas()), n = document.querySelectorAll('.dvo .dvpage canvas').length; ctl.close();
    /* a picture file with the band on its left */
    const c0 = document.createElement('canvas'); c0.width = 300; c0.height = 420; const g0 = c0.getContext('2d'); g0.fillStyle = '#fff'; g0.fillRect(0, 0, 300, 420); g0.fillStyle = '#000'; g0.fillRect(0, 0, 40, 420);
    const blob = await new Promise(r => c0.toBlob(r, 'image/png')); ctl = OV.view.show({ title: 'Sideways picture', mode: 'pres' }); ctl.showImage(new File([blob], 'scan.png', { type: 'image/png' })); await wait(400);
    document.querySelector('.dvo [data-z="rotr"]').click(); await wait(200); const im = document.querySelector('.dvo canvas.dvimg'), pic = im ? band(im) : null; ctl.close();
    return { before, after, fits, race, n, pic };
  }, [...Buffer.from(pdfBand(), 'latin1')]);
  ok(rot.before.left && !rot.before.top && rot.before.h > rot.before.w, 'item 1: the sideways page opens with its band down the left: ' + JSON.stringify(rot.before));
  ok(rot.after.top && !rot.after.left && !rot.after.bottom && rot.after.w > rot.after.h, 'item 1: after Rotate right the CANVAS itself is turned: the band is at the top, the page is wide: ' + JSON.stringify(rot.after));
  ok(rot.fits, 'item 1: the turned page fits the window width');
  ok(rot.race.top && !rot.race.left && rot.n === 1, 'item 1: clicks while the page is still being drawn: one canvas, turned the right way: ' + JSON.stringify(rot.race) + ' canvases ' + rot.n);
  ok(rot.pic && rot.pic.top && !rot.pic.left && rot.pic.w > rot.pic.h, 'item 1: a picture file is turned in its pixels on a canvas: ' + JSON.stringify(rot.pic));

  /* ---- item 2: the menu counts only checks you can see; each sits on a row with an amber chip; a click on the count lists them and goes to each ---- */
  const audit = async page => p.evaluate(pg => {
    const c = document.querySelector('[data-ecnt="' + pg + '"]'), n = c && !c.hidden ? +c.getAttribute('data-n') : 0; return n;
  }, page);
  for (const [page, name] of [['policies', 'Personal risk policies'], ['now:retire', 'Retirement funds']]) {
    const n = await p.evaluate(pg => { const c = document.querySelector('[data-ecnt]') && [...document.querySelectorAll('[data-ecnt]')].filter(x => x.closest('[data-block]').getAttribute('data-block') === pg || x.getAttribute('data-ecnt') === pg)[0]; return c && !c.hidden ? { n: +c.getAttribute('data-n'), id: c.getAttribute('data-ecnt') } : { n: 0, id: null }; }, page);
    if (!n.id) { ok(false, 'item 2: ' + name + ' has a count to click (none found)'); continue; }
    await p.click('[data-ecnt="' + n.id + '"]'); await p.waitForTimeout(300);
    const L = await p.evaluate(() => { const box = document.querySelector('#main .pgchecks'); if (!box) return null; const its = [...box.querySelectorAll('[data-chkgo]')].map(x => x.getAttribute('data-chkgo'));
      return { its, rows: its.map(pa => { const el = document.querySelector('#main [data-row="' + pa + '"]') || document.querySelector('#main [data-row="' + pa.replace(/\.lines\.\d+$/, '') + '"]'); return el ? { seen: el.checkVisibility(), chip: !!el.querySelector('.badge.verify') } : null; }) }; });
    ok(L && L.its.length === n.n, 'item 2: ' + name + ': the count (' + n.n + ') is the list a click on it opens (' + (L && L.its.length) + ')');
    ok(L && L.rows.every(r => r && r.seen && r.chip), 'item 2: ' + name + ': every listed check sits on a row on the page with an amber chip: ' + JSON.stringify(L && L.rows));
    if (L && L.its.length) { await p.click('#main [data-chkgo]'); await p.waitForTimeout(100); ok(await p.evaluate(() => !!document.querySelector('#main .flash')), 'item 2: ' + name + ': a click on an item goes to its row (it flashes)'); }
    await p.screenshot({ path: out + '/s352-checks-' + page.replace(':', '-') + '.png', fullPage: false });
  }

  /* ---- items 3, 4, 5 on the screen ---- */
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(250);
  const pid = await p.evaluate(() => OV.app.state.blocks.policies.items.filter(i => i.policyNo === '700000001')[0].id);
  const sumRow = await p.evaluate(id => { const r = document.querySelector('#main tbody[data-comp="ptot|' + id + '"] tr.tot.ptotal'); const t = document.querySelector('#main tr.tot.grand'); return { ip: r.cells[4].textContent.trim(), tot: t.cells[4].textContent.trim() }; }, pid);          /* Studio 3.10.9: no summary row: the policy card's Policy total row */
  ok(sumRow.ip === 'N/A' && sumRow.tot === 'N/A', 'item 3: the policy\'s Policy total row and the Total covers row say N/A under Income protector (no R0 p.m.): ' + JSON.stringify(sumRow));
  await p.click('#main [data-see="' + pid + '"]'); await p.waitForTimeout(300);
  const ln = await p.evaluate(id => { const t = document.querySelector('#main tbody.plines[data-plines="' + id + '"]'); const rows = [...t.rows].filter(r => r.classList.contains('ln')), wi = [...t.querySelector('tr.phd').cells].findIndex(c => /Waiting period/.test(c.textContent));          /* Studio 3.10.8: a policy's table has the Retrenchment column before Waiting period */
    const d = rows.filter(r => /Death-related/.test(r.cells[0].textContent))[0], h = rows.filter(r => /Household/.test(r.cells[0].textContent))[0];
    const lab = d && d.cells[2].querySelector('small.sm'); return { cell: d ? d.cells[2].textContent.replace(/\s+/g, ' ').trim() : null, lab: lab ? lab.textContent : null, red: lab ? getComputedStyle(lab).color : null, wait: h ? h.cells[wi].textContent.trim() : null, waitInputs: h ? h.cells[wi].querySelectorAll('input,select').length : -1 }; }, pid);
  /* Studio 3.10.15 (item B, Paul's GO 10 Dec 19:11): on a BrightRock POLICY a death-related need the schedule prints as a lump sum only shows its income portion N/A, never the red "needed" (that stays on a quote) */
  ok(ln.lab !== 'Income portion p.m. needed' && /N\/A/.test(ln.cell || ''), 'item 4 (3.10.15 item B): the policy\'s death-related line with a lump sum and no income portion: N/A, no red "needed": ' + JSON.stringify(ln));
  ok(ln.wait === 'N/A' && ln.waitInputs === 0, 'item 5: the household income protector is N/A, so its waiting period is N/A (no box): ' + JSON.stringify(ln));
  await p.screenshot({ path: out + '/s352-policy.png', fullPage: false });

  /* ---- item 6 (and 3, 4, 5 in the Presentation): key points on every page with a BrightRock table ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
  /* Studio 3.10.2 (item 3): All policies holds the summary row; the policy's own lines (with the red "Income portion p.m. needed") are on its sub-tab */
  const pres = await p.evaluate(async () => { const r = document.querySelector('#pSlide table.pols tbody tr'), ip = r ? r.cells[4].textContent.trim() : null;
    OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001')); await new Promise(x => setTimeout(x, 300)); const need = document.querySelector('#pSlide small.need');
    return { ip: ip, need: need ? need.textContent : null, red: need ? getComputedStyle(need).color : null }; });
  ok(pres.ip && /^N\/A/.test(pres.ip) && pres.need === null, 'items 3 and 4 in the Presentation (3.10.15 item B: no red "needed" on a policy): ' + JSON.stringify(pres));
  for (const tab of ['policies', 'needs', 'servicing']) {
    /* Studio 3.10.2 (item 3): on Your risk policy the BrightRock table (and its Key points switch) is on the policy's own sub-tab */
    await p.evaluate(t => t === 'policies' ? OV.present.go(t, undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001')) : OV.present.go(t), tab); await p.waitForTimeout(300);
    if (!(await p.evaluate(() => OV.present.ps.keys))) await p.click('#pres .pswitch:visible');
    const btns = await p.evaluate(() => [...document.querySelectorAll('.pbtn')].filter(b => !b.hidden).map(b => b.getAttribute('data-p')));
    const res = [];
    for (const bt of btns) { await p.click('.pbtn[data-p=' + bt + ']'); await p.waitForTimeout(200); res.push([bt, await p.evaluate(() => ({ open: !document.querySelector('#pPanel').hidden, n: document.querySelectorAll('#pPanel .kcard').length }))]); await p.click('.pbtn[data-p=' + bt + ']'); await p.waitForTimeout(80); }
    const want = res.filter(r => ['life', 'sev', 'lsd', 'ip'].includes(r[0]));
    ok(want.length === 4 && want.every(r => r[1].open && r[1].n > 0), 'item 6: ' + tab + ': Key points on: Life cover, Severe illness, Lump sum disability and Income protector each show their cards: ' + JSON.stringify(res));
    if (tab === 'policies') { await p.click('.pbtn[data-p=sev]'); await p.waitForTimeout(500); await p.screenshot({ path: out + '/s352-keypoints.png', fullPage: false }); await p.click('.pbtn[data-p=sev]'); }
    await p.click('#pres .pswitch:visible'); await p.waitForTimeout(500);
    const off = [];
    for (const bt of btns) { await p.click('.pbtn[data-p=' + bt + ']'); await p.waitForTimeout(150); off.push(await p.evaluate(() => document.querySelectorAll('#pPanel .kcard').length + (document.querySelector('#pPanel').hidden ? 0 : 100))); await p.click('.pbtn[data-p=' + bt + ']'); await p.waitForTimeout(60); }
    ok(off.every(x => x === 0), 'item 6: ' + tab + ': Key points off: no card for any column: ' + JSON.stringify(off));
    await p.click('#pres .pswitch:visible'); await p.waitForTimeout(300);
  }
  await p.evaluate(() => OV.present.close());
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
