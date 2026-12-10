/* Client Overview Studio 3.5.1 (Fix Skills chat, 2 December, after Paul tested 3.5 on his real client at 16:14; his additions of 16:15, 16:18, 16:19, 16:21 and 16:23). On the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js),
   with his BrightRock policy made like the real one: the additional expense line read as a plain benefit line labelled "Additional expense needs" (no "(dread)") with R0, N/A and blank cells, a household line with no life cover.
   Checked on the real page: (1) that line draws N/A with no box in every cell but severe illness; (1b) the household term N/A; (2, 3) the totals rows have no empty cell and Total covers carries the income protector;
   (16:18) with a policy open the summary Total row sits directly under the policy rows and the detail opens below it; (16:15) the pay-out tables in the guide's grey, centred, no "Read from" line; (16:19, 16:21) no typing in the
   pay-out, Add guide refuses a second guide, a guide of another CP and a guide whose CP cannot be read, Remove guide then Add guide works, and the guide is read on its real layout (two-line "acvated:"); a block saved by an older
   version is read again from its guide on Load; (16:23) a policy whose schedule says it has no change moment pay-out says so in one line. Screenshots s351-*. */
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
/* the real guide's layout (pdftotext -layout of a real guide, as the Fix Skills chat relayed it): colons after the labels, the activation label over two lines, the letters "ti" dropped; invented figures of the same shape */
const guideLines = cp => [(cp ? 'Cover Proposal number ' + cp : 'Change moment pay-out guide (proposal)'), 'Date this document was generated:        05/11/2026', 'Pay-out values and projecons as at:      01/12/2026',
  'Date your change moment pay-out will be  01/12/2026', 'acvated:', 'Rerement age:                            65', 'Your change moment pay-out value', 'Today    Projected value at your change moment date    Pay-out date',
  'Total for all your needs    R77,992    R170,246', 'Your rerement needs    R77,992    R170,246    30 April 2043', 'Your current pay-out amount will grow by 5.0% at each policy anniversary',
  'Growth projecons', 'Yearly pay-out increase:     5.0%', 'Date your regular monthly pay-outs will begin:    31 May 2043', 'Date monthly payments will end:    30 April 2053 (10 years)',
  'Growth before the pay-out date', 'Date    Age next    Rerement change moment pay-out amount', '1 May 2027    50    R81,891', '1 May 2029    52    R90,285',
  'Monthly pay-outs after the pay-out date', 'Date    Age next    Monthly rerement change moment pay-out', '31 May 2043    66    R1,128', '31 May 2044    67    R1,184'];

/* the state, built in Node from the invented fixture, then given to the page */
const s = DM.build(OVn); OVn.check.settleAll(s);
const P = s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
P.lines = P.lines.filter(l => l.type !== 'dread');
P.lines.push(OVn.store.newLine('other', { label: 'Additional expense needs', life: { lump: 0, monthly: null }, sev: { lump: 540000 }, lsd: 'N/A', ip: { monthly: null }, waiting: '' }));
P.cmp = null; delete P.cmpFile; P.quoteNo = '990000700';
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s));

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 }); await require('./answer-type.js')(ctxA); const p = await ctxA.newPage();          // Studio 3.10: the personal-or-business question answered Personal
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(800); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
  const pidx = await p.evaluate(() => OV.app.state.blocks.policies.items.findIndex(i => i.policyNo === '700000001'));
  const pid = await p.evaluate(i => OV.app.state.blocks.policies.items[i].id, pidx);
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(200);
  await p.click('#main [data-see="' + pid + '"]'); await p.waitForTimeout(300);

  /* ---- fault 1, 1b: the additional expense line and the household term ---- */
  const L = await p.evaluate(() => {
    const t = document.querySelector('#main tbody.plines[data-plines="' + document.querySelector('#main tr.pmore').dataset.dtl + '"]'); if (!t) return null;          /* Studio 3.10.9: the opened policy's lines are its card's tbody.plines */
    const rows = [...t.rows].filter(r => r.classList.contains('ln')), ri = [...t.querySelector('tr.phd').cells].findIndex(c => /Retrenchment/.test(c.textContent));
    const dread = rows.filter(r => /Additional expense needs/.test(r.cells[0].textContent))[0], hh = rows.filter(r => /Household needs/.test(r.cells[0].textContent))[0];
    const cellInfo = td => ({ inputs: td.querySelectorAll('input,select').length, text: td.textContent.trim() });
    return { n: rows.filter(r => /Additional expense/.test(r.cells[0].textContent)).length, dread: dread ? [...dread.cells].filter((c, k) => k !== ri).slice(1, 7).map(cellInfo) : null,          /* Studio 3.10.8: a policy's Retrenchment column left out, so the cells are Term, Life cover, Severe illness, Lump sum disability, Income protector, Waiting period */ hhTerm: hh ? cellInfo(hh.cells[1]) : null };
  });
  ok(L && L.n === 1, 'fault 1: one additional expense line (recognised by its label): ' + (L && L.n));
  ok(L && L.dread && L.dread[1].inputs === 0 && L.dread[1].text === 'N/A' && L.dread[3].inputs === 0 && L.dread[3].text === 'N/A' && L.dread[4].inputs === 0 && L.dread[4].text === 'N/A' && L.dread[5].inputs === 0 && L.dread[5].text === 'N/A',
    'fault 1: life cover, lump sum disability, income protector and waiting are plain N/A with no box: ' + JSON.stringify(L && L.dread));
  ok(L && L.dread && (L.dread[2].inputs > 0 || /R ?\d/.test(L.dread[2].text)), 'fault 1: only severe illness holds its figure (Studio 3.10.11 item 9: as plain text)');
  await p.evaluate(i => { const h = OV.app.state.blocks.policies.items[i].lines.filter(l => l.type === 'household')[0]; h.life = 'N/A'; OV.app.redraw(); }, pidx); await p.waitForTimeout(200);
  const hh = await p.evaluate(() => { const t = document.querySelector('#main tbody.plines[data-plines="' + document.querySelector('#main tr.pmore').dataset.dtl + '"]'), r = [...t.rows].filter(r => /Household needs/.test(r.cells[0].textContent))[0]; return { inputs: r.cells[1].querySelectorAll('input').length, text: r.cells[1].textContent.trim() }; });
  ok(hh.inputs === 0 && hh.text === 'N/A', 'fault 1b: the household line with no life cover has its term N/A, no box: ' + JSON.stringify(hh));

  /* ---- faults 2, 3: the totals rows of the policy ---- */
  const T = await p.evaluate(() => { const t = document.querySelector('#main tbody[data-comp="ptot|' + document.querySelector('#main tr.pmore').dataset.dtl + '"]'); return [...t.querySelectorAll('tr.tot.covers, tr.tot.inc')].map(r => [...r.cells].slice(1, 5).map(c => c.textContent.trim())); });
  ok(T.length === 2 && T.every(r => r.every(x => x !== '')), 'fault 2: no empty cell in the totals rows: ' + JSON.stringify(T));
  ok(T[0] && /R[\d,]+(?:\.\d\d)?\s*p\.m\./.test(T[0][3]) && T[0][3] === T[1][3], 'fault 3: Total covers under Income protector = the income protector lines added up (' + (T[0] && T[0][3]) + ')');

  /* ---- 16:18: the Total row directly under the policy rows, the detail below it ---- */
  const ord = await p.evaluate(() => { const tb = [...document.querySelectorAll('#main table.ovt.pols > tbody')]; const tot = tb.findIndex(x => x.getAttribute('data-comp') === 'poltot|'), firstDtl = tb.findIndex(x => !!x.querySelector('tr.pmore')),          /* Studio 3.10.9: the details open in the card's tbody.pafter (tr.pmore) */ lastRow = tb.map(x => x.getAttribute('data-comp') || '').lastIndexOf(tb.map(x => x.getAttribute('data-comp') || '').filter(c => /^polrow/.test(c)).pop());
    const between = tb.slice(lastRow + 1, tot).filter(x => !!x.querySelector('tr.pmore')).length; return { tot, firstDtl, lastRow, between }; });
  ok(ord.firstDtl > ord.lastRow && ord.tot > ord.firstDtl,          /* Studio 3.10.9: the opened details come after that policy's heading (its card), and the ONE Total covers row is the last, below them */ 'Studio 3.10.8 (Paul\'s mock-up, replaces 16:18): with a policy open, the detail opens under the policy rows and the ONE Total covers row is at the bottom below it: ' + JSON.stringify(ord));
  await p.evaluate(() => { const t = document.querySelector('#main table.ovt.pols'); t.scrollIntoView(); }); await p.waitForTimeout(150);
  await p.screenshot({ path: out + '/s351-policy-open.png', fullPage: true });

  /* ---- 16:23: no guide and the schedule says nothing: the amber line with Add guide; never "does not have" ---- */
  let tx = await p.evaluate(() => document.querySelector('#main tr.pmore .under:not(.terms)').textContent);
  ok(/No change moment pay-out guide on file, and the schedule does not say whether this policy has one \(CP 990000700\)/.test(tx) && !/does not have/.test(tx), '16:23: not stated and no guide: the amber line, never "does not have"');
  ok(await p.evaluate(() => !!document.querySelector('#main tr.pmore .under:not(.terms) [data-addguide]') && !document.querySelector('#main tr.pmore .under:not(.terms) input')), '16:19: an Add guide button, and no typing field');

  /* ---- 16:21: Add guide refuses another CP, an unreadable CP; takes the right one; refuses a second ---- */
  const upload = async (name, lines) => {
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#main tr.pmore .under:not(.terms) [data-addguide]')]);
    await fc.setFiles({ name, mimeType: 'application/pdf', buffer: Buffer.from(pdf(lines), 'latin1') }); await p.waitForTimeout(1500);
    return p.evaluate(() => ({ toast: document.querySelector('#toast').textContent, bad: document.querySelector('#toast').classList.contains('bad') }));
  };
  let r = await upload('BR CMPO - 990000611 - (D Marsh).pdf', guideLines('990000611'));
  ok(r.bad && /This guide is for CP 990000611, not this policy \(CP 990000700\)\. Not added\./.test(r.toast) && await p.evaluate(i => !OV.app.state.blocks.policies.items[i].cmp, pidx), '16:21: a guide of another CP is refused in red, naming both numbers: ' + r.toast);
  r = await upload('Change moment pay-out guide.pdf', guideLines(''));
  ok(r.bad && /Cover Proposal number of this guide cannot be read/.test(r.toast) && await p.evaluate(i => !OV.app.state.blocks.policies.items[i].cmp, pidx), '16:21: a guide whose CP cannot be read is refused: ' + r.toast);
  r = await upload('BR CMPO - 990000700 - (D Marsh).pdf', guideLines('990000700'));
  const G = await p.evaluate(i => { const c = OV.app.state.blocks.policies.items[i].cmp; return c ? { rows: c.rows.length, gen: c.generated, asAt: c.asAt, act: c.activationText, begin: c.monthlyBegin, end: c.monthlyEnd, first: c.firstMonthly, inc: c.monthlyIncrease, pg: (c.projGrowth || []).length, pm: (c.projMonthly || []).length } : null; }, pidx);
  ok(!r.bad && G && G.rows === 2 && G.gen === '05/11/2026' && G.asAt === '01/12/2026' && G.act === '01/12/2026' && G.begin === '31 May 2043' && G.end === '30 April 2053' && G.first === 1128 && G.inc === '5.0%' && G.pg === 2 && G.pm === 2,
    '16:19 (B): the right guide is added and read in full on its real layout (two-line "acvated:"): ' + JSON.stringify(G));
  const blk = await p.evaluate(() => { const u = document.querySelector('#main tr.pmore .under:not(.terms)'); return { inputs: u.querySelectorAll('input,select,textarea').length, fix: /Correct by hand|Type it in by hand/.test(u.textContent), read: /Read from|check the figures against the guide/.test(u.textContent), view: !!u.querySelector('[data-view]') || /View guide/.test(u.textContent), del: !!u.querySelector('[data-delguide]') }; });
  ok(blk.inputs === 0 && !blk.fix, '16:19: no typing fields anywhere in the block, no Correct by hand: ' + JSON.stringify(blk));
  ok(!blk.read, '16:15: no "Read from ... check the figures against the guide" line');
  ok(blk.del, '16:21: Remove guide');
  const css = await p.evaluate(() => { const u = document.querySelector('#main tr.pmore .under:not(.terms)'), th = u.querySelector('table.guide thead tr:not(.band) th'), band = u.querySelector('table.guide thead tr.band th'), td = u.querySelector('table.guide tbody td.c'), mt = u.querySelector('table.monthly tbody td.c');
    return { th: getComputedStyle(th).backgroundColor, band: getComputedStyle(band).backgroundColor, td: getComputedStyle(td).textAlign, mt: mt ? getComputedStyle(mt).textAlign : '' }; });
  ok(css.th === 'rgb(241, 242, 244)' && css.band === 'rgb(228, 231, 235)' && css.td === 'center' && css.mt === 'center', '16:15: the column headings light grey, the band grey, the figures centred: ' + JSON.stringify(css));
  await p.evaluate(() => { document.querySelectorAll('#main tr.pmore .under:not(.terms) details.projf').forEach(d => d.open = true); document.querySelector('#main tr.pmore .under:not(.terms)').scrollIntoView(); }); await p.waitForTimeout(150);
  await (await p.$('#main tr.pmore .under:not(.terms)')).screenshot({ path: out + '/s351-payout-block.png' });
  const second = await p.evaluate(path => { const bt = document.createElement('button'); bt.setAttribute('data-addguide', path); document.querySelector('#main').appendChild(bt); bt.click(); bt.remove(); const t = document.querySelector('#toast'); return { text: t.textContent, bad: t.classList.contains('bad') }; }, 'blocks.policies.items.' + pidx);
  ok(second.bad && /This policy already has its change moment pay-out guide \(CP 990000700\)\. Remove it first\./.test(second.text), '16:21: a second guide is refused in red: ' + second.text);
  await p.click('#main tr.pmore .under:not(.terms) [data-delguide]'); await p.waitForTimeout(200);
  ok(await p.evaluate(i => !OV.app.state.blocks.policies.items[i].cmp && !!document.querySelector('#main tr.pmore .under:not(.terms) [data-addguide]'), pidx), '16:21: Remove guide removes the guide and its block; Add guide comes back');
  r = await upload('BR CMPO - 990000700 - (D Marsh).pdf', guideLines('990000700'));
  ok(!r.bad && await p.evaluate(i => !!OV.app.state.blocks.policies.items[i].cmp, pidx), '16:21: remove, then add, works');

  /* ---- 16:19 (B): a block saved by an older version is read again from its guide on Load ---- */
  const stale = await p.evaluate(async (args) => {
    const [i, txt] = args, it = OV.app.state.blocks.policies.items[i];
    it.cmp = { number: '990000700', growth: '5.0%', retirementAge: '65', rows: [{ key: 'total', today: 77992, projected: 170246, payoutDate: null }], st: 'verify', by: 'page' };
    const f = new File([txt], 'BR CMPO - 990000700 - (D Marsh).pdf', { type: 'application/pdf' });
    await OV.app.ingest([], { pool: [{ name: f.name, handle: { getFile: async () => f } }] });
    await new Promise(r => setTimeout(r, 1500));
    const c = it.cmp; return c ? { gen: c.generated, begin: c.monthlyBegin, pg: (c.projGrowth || []).length, rows: c.rows.length } : null;
  }, [pidx, pdf(guideLines('990000700'))]);
  ok(stale && stale.gen === '05/11/2026' && stale.begin === '31 May 2043' && stale.pg === 2 && stale.rows === 2, '16:19 (B): a block saved by an older version, lacking the new figures, is read again from its guide on Load: ' + JSON.stringify(stale));

  /* ---- 16:23: the schedule says there is NO change moment pay-out: one plain line, on the screen, in the Presentation and in the PDF ---- */
  await p.evaluate(i => { const it = OV.app.state.blocks.policies.items[i]; it.cmp = null; it.cmpStatus = 'none'; it.cmpReason = 'No retirement need was selected on this cover.'; OV.app.redraw(); }, pidx); await p.waitForTimeout(200);
  tx = await p.evaluate(() => document.querySelector('#main tr.pmore .under:not(.terms)').textContent);
  ok(/This policy does not have a change moment pay-out: No retirement need was selected on this cover\./.test(tx) && !/guide on file/.test(tx), '16:23: the schedule says none: one plain line with BrightRock\'s reason');
  await (await p.$('#main tr.pmore .under:not(.terms)')).screenshot({ path: out + '/s351-no-payout.png' });

  /* ---- the servicing quote's table, as on the real file (screenshot) ---- */
  const pages = await p.evaluate(() => [...document.querySelectorAll('#nav [data-block]')].map(e => e.getAttribute('data-block')));
  let svPage = null; for (const pg of pages) { await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(120); if (await p.evaluate(() => /120000002/.test(document.querySelector('#main').textContent) && !!document.querySelector('#main [data-see]'))) { svPage = pg; break; } }
  if (svPage) {
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(250);
    const qt = await p.evaluate(() => { const t = [...document.querySelectorAll('#main table.ovt.lines.qlines')].filter(x => /Total covers/.test(x.textContent))[0]; if (!t) return null; t.scrollIntoView(); return [...t.querySelectorAll('tr.tot.covers, tr.tot.inc')].map(r => [...r.cells].slice(1, 5).map(c => c.textContent.trim())); });
    ok(qt && qt[0][3] !== '' && qt.every(r => r.every(x => x !== '')), 'fault 3 on the servicing quote: Total covers under Income protector is filled; no empty totals cell: ' + JSON.stringify(qt));
    await p.screenshot({ path: out + '/s351-servicing-quote.png', fullPage: false });
  } else ok(false, 'the servicing quote page was found');

  /* ---- the Presentation and the PDF draw the same ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  /* Studio 3.10.2 (item 3): the policy's own table (with Total covers) is on its sub-tab of Your risk policy */
  await p.evaluate(() => OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001'))); await p.waitForTimeout(250);
  const pr = await p.evaluate(() => { const t = [...document.querySelectorAll('#pSlide .ptbl')].filter(x => /Total covers|Policy total/.test(x.textContent)); return t.map(x => [...x.querySelectorAll('tr[data-keys="total-lump"] td')].slice(1, 5).map(c => c.textContent.trim())); });
  ok(pr.length && pr.every(r => r[3] !== ''), 'fault 3 in the Presentation: Total covers under Income protector filled: ' + JSON.stringify(pr));
  await p.evaluate(() => OV.present.close());
  const pdfText = await p.evaluate(() => { const d = OV.app.makePdf(); return d.output('datauristring').length; });
  ok(pdfText > 1000, 'the PDF is made');
  /* ---- 16:32: Rotate left / right in the document window (the Presentation's window too), remembered per document for the visit ---- */
  const rot = await p.evaluate(async bytes => {
    const lib = await OV.view.loadPdfJs(), data = new Uint8Array(bytes), size = () => { const d = document.querySelector('.dvo .dvpage'); return d ? [d.offsetWidth, d.offsetHeight] : null; };
    let ctl = OV.view.show({ title: 'Cover Summary (sideways)', mode: 'pres' }); await ctl.showPdf(await lib.getDocument({ data: data.slice() }).promise); await new Promise(r => setTimeout(r, 300));
    const before = size(), btns = !!document.querySelector('.dvo [data-z="rotl"]') && !!document.querySelector('.dvo [data-z="rotr"]');
    document.querySelector('.dvo [data-z="rotr"]').click(); await new Promise(r => setTimeout(r, 300)); const after = size(), r1 = ctl.rot;
    document.querySelector('.dvo [data-z="rotl"]').click(); document.querySelector('.dvo [data-z="rotl"]').click(); const r2 = ctl.rot;
    document.querySelector('.dvo [data-z="rotr"]').click(); document.querySelector('.dvo [data-z="rotr"]').click(); ctl.close();          // 270 + 90 + 90 = 90
    ctl = OV.view.show({ title: 'Cover Summary (sideways)', mode: 'pres' }); const kept = ctl.rot; ctl.close();
    ctl = OV.view.show({ title: 'Another document', mode: 'pres' }); const other = ctl.rot; ctl.close();
    return { btns, before, after, r1, r2, kept, other };
  }, [...Buffer.from(pdf(['A sideways page']), 'latin1')]);
  ok(rot.btns && rot.r1 === 90 && rot.r2 === 270 && rot.before && rot.after && rot.before[1] > rot.before[0] && rot.after[0] > rot.after[1], '16:32: Rotate right turns the page 90 degrees (portrait becomes landscape), Rotate left back: ' + JSON.stringify(rot));
  ok(rot.kept === 90 && rot.other === 0, '16:32: the turn is remembered for that document for the visit, not for another');
  /* ---- item 15 (Paul 16:43): in the Presentation a named source document opens with one click: the group statement's date is a link, a View statement button per provider; not on file: plain text ---- */
  const it15 = await p.evaluate(async bytes => {
    const mk = n => ({ name: n, rel: ['Marsh, Daniel', '6. Policy Schedules'], handle: { kind: 'file', name: n, getFile: async () => new File([new Uint8Array(bytes)], n, { type: 'application/pdf' }) } });
    const files = [mk('Northwind Ltd - Benefit Statement - 15.12.25.pdf')];
    FF.foldersUI.connected = () => ['NB']; FF.foldersUI.clientIndex = async () => ({ label: 'NB', files });          // a stand-in for the connected folders: the statement is on file
    OV.view.seed('NB', files);
    OV.present.open ? OV.present.open() : document.querySelector('#btnPresent').click(); await new Promise(r => setTimeout(r, 400));
    OV.present.go('group'); await new Promise(r => setTimeout(r, 400)); OV.view.paintNow();
    const links = [...document.querySelectorAll('#pSlide .dvlink')], views = [...document.querySelectorAll('#pSlide .grpviews .dvbtn:not(.dvlink)')];
    const live = links.filter(l => !l.disabled && !l.hidden && !l.classList.contains('nolink'));
    const out = { links: links.length, live: live.length, text: live[0] ? live[0].textContent.trim() : '', views: views.filter(v => !v.hidden).length };
    if (live[0]) { live[0].click(); await new Promise(r => setTimeout(r, 1500)); out.opened = !!document.querySelector('.dvo'); out.rotate = !!document.querySelector('.dvo [data-z="rotr"]'); out.title = (document.querySelector('.dvo .dvt') || {}).textContent; const c = OV.view.current(); if (c) c.close(); }
    OV.present.go('investments'); await new Promise(r => setTimeout(r, 300)); OV.view.paintNow();
    out.invPlain = [...document.querySelectorAll('#pSlide .dvlink')].every(l => l.disabled || l.classList.contains('nolink'));          // the investments' statements are not on file here: plain text, no link
    OV.present.close(); return out;
  }, [...Buffer.from(pdf(['Northwind Ltd group benefit statement']), 'latin1')]);
  ok(it15.live >= 1 && /^Statement 15\/12\/2025/.test(it15.text) && it15.views >= 1, 'item 15: in the Presentation, Group benefits: "Statement 15/12/2025" is a link and a View statement button shows for the provider whose statement is on file: ' + JSON.stringify(it15));
  ok(it15.opened && it15.rotate, 'item 15: one click opens the statement in the document window, with the rotate buttons: ' + JSON.stringify({ opened: it15.opened, rotate: it15.rotate, title: it15.title }));
  await p.click('#btnPresent'); await p.waitForTimeout(400); await p.evaluate(() => { OV.present.go('group'); }); await p.waitForTimeout(400); await p.evaluate(() => OV.view.paintNow()); await p.waitForTimeout(200); await p.screenshot({ path: out + '/s351-present-group.png' }); await p.evaluate(() => OV.present.close());
  ok(it15.invPlain, 'item 15: a statement that is not on file stays plain text (no link)');
  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
