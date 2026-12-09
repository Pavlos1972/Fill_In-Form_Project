/* Client Overview Studio 3.5.6 (Fix Skills chat, 3 December, Paul's GO 12:36): the additional expense (dread) amount is ALWAYS severe illness, on the real page, the real PDF and the Presentation.
   The INVENTED client Daniel Marsh's BrightRock policy is read as a Cover Summary prints it (three column groups, no severe illness column, the dread amount R412,300 under "That's permanent").
   3.5.5 showed severe illness N/A and added the amount into lump sum disability (R10,512,300); 3.5.6 shows severe illness R412,300 and lump sum disability R10,100,000. Screenshots s356-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const st0 = DM.build(OVn), pol0 = st0.blocks.policies.items[0];
OVn.docs.applyPolicy(st0, pol0, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700000001', doc: '01/05/2023', scheduleDate: '01/05/2026', premium: 4850, aci: 10, lines: [
  { type: 'household', term: '65', lsd: { lump: 9000000, monthly: 38500 }, ip: { monthly: 50000 }, waiting: '3 months', abi: 5 },
  { type: 'debt', debt: 'House - Oakview', bank: 'Nedbank', accelerated: true, term: '230', life: { lump: 1100000, monthly: 11500 }, lsd: { lump: 1100000, monthly: 11500 }, abi: 0 },
  { type: 'death', life: { lump: 3000000, monthly: 38500 }, abi: 3 },
  { type: 'other', label: 'Additional Expense Needs (Dread) (Standalone)', lsd: { lump: 412300 }, abi: 3 }          // the shape that gave the real fault: a benefit line named as the need, its amount under That's permanent
] }, 'BR Personal Covers - 700000001 - Cover Summary - 01.05.26.pdf');
OVn.check.settleAll(st0);
/* item 6: a debt with an Instalment Protector on the servicing change and on the policy (invented R18,400 p.m.), so the small labels Instalment Protector / To be ceded to the bank are drawn in the PDF */
[].concat(...Object.keys(st0.blocks).map(k => st0.blocks[k].quotes || []), st0.blocks.policies.items).forEach(x => (x.lines || []).forEach(l => { if (l.type === 'debt') l.ip = { monthly: 18400 }; }));
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(st0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const RIGHT = /R412,300/, LSD = /R10,100,000/, WRONG = /R10,512,300/;
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const studio = await p.evaluate(() => document.querySelector('#main').innerText);
    ok(RIGHT.test(studio), 'Studio, Personal risk policies: the additional expense amount R412,300 is shown (severe illness)');
    ok(LSD.test(studio) && !WRONG.test(studio), 'Studio: Total covers lump sum disability is R10,100,000, never R10,512,300');
    const dreadRow = await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr')].filter(t => /Additional expense/.test(t.innerText))[0]; return r ? (r.innerText + ' ' + [...r.querySelectorAll('input')].map(i => i.value).join(' ')).replace(/\s+/g, ' ') : ''; });          /* Studio 3.10.9: a policy's figures sit in its card's input boxes (innerText leaves out their values) */
    ok(/R?412,300/.test(dreadRow) && (dreadRow.match(/N\/A/g) || []).length >= 3, 'Studio: the dread row has R412,300 and N/A elsewhere: ' + dreadRow);
    await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr')].filter(t => /Additional expense/.test(t.innerText))[0]; if (r) r.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150);
    await p.screenshot({ path: out + '/s356-studio-policy.png' });

    const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/s356.pdf'; fs.writeFileSync(fp, Buffer.from(bytes));
    const ptxt = cp.execFileSync('pdftotext', [fp, '-']).toString().replace(/\s+/g, ' ');
    ok(RIGHT.test(ptxt) && LSD.test(ptxt) && !WRONG.test(ptxt), 'PDF: severe illness R412,300, lump sum disability R10,100,000 (never R10,512,300)');

    /* item 6 (Paul 12:50): every small label of a PDF table stays inside its own cell (Instalment Protector / To be ceded to the bank spilled LEFT into Lump sum disability) */
    const L = await p.evaluate(() => {
      const Real = window.jspdf.jsPDF, rec = [];
      window.jspdf.jsPDF = function (o) {
        const d = new Real(o), at = d.autoTable.bind(d), tx = d.text.bind(d); let cur = null;
        d.autoTable = function (opts) { const dd = opts.didDrawCell; return at(Object.assign({}, opts, { didDrawCell: function (data) { cur = data.section === 'body' && data.cell && data.cell.raw && data.cell.raw.ov ? { x: data.cell.x, w: data.cell.width } : null; const r = dd ? dd.apply(this, arguments) : undefined; cur = null; return r; } })); };
        d.text = function (t, x, y, opt) { if (cur && typeof t === 'string' && opt && opt.align === 'right') rec.push({ t, left: x - d.getTextWidth(t), right: x, cx: cur.x, cr: cur.x + cur.w }); return tx(t, x, y, opt); };
        return d;
      };
      try { OV.app.makePdf(); } finally { window.jspdf.jsPDF = Real; }
      return rec;
    });
    const out6 = L.filter(r => r.left < r.cx - 0.2 || r.right > r.cr + 0.2);
    ok(L.some(r => /Instalment/.test(r.t)) && L.some(r => /ceded/.test(r.t)), 'PDF: the Instalment Protector labels are drawn (' + L.length + ' labels measured)');
    ok(!out6.length, 'PDF: every small label stays inside its own cell: ' + out6.map(r => r.t + ' (' + r.left.toFixed(1) + ' < ' + r.cx.toFixed(1) + ')').slice(0, 6).join(' | '));
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
    const pres = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(RIGHT.test(pres) && LSD.test(pres) && !WRONG.test(pres), 'Presentation, policies: severe illness R412,300, lump sum disability R10,100,000');
    await p.screenshot({ path: out + '/s356-pres-policies.png' });
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
