/* Client Overview Studio 3.9.4 (Paul's GO 05/12 11:58, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss.
   (1a) a quote's status badge in the Presentation opens the Studio's own statuses; a choice redraws every slide and the Studio at once and saves the overview ONCE into the same file, renamed in place "- updated dd.mm.yy"
   (a real file in the browser's private file system), Undo puts it back; (1b) no "Disability to age" on any Presentation heading card; (2) "Broker on record: Paul Kafentzis" on the Studio, the PDF and the Presentation,
   another broker as printed; (3) an older quote: the policy's own CP decides (another CP: Not accepted on all three outputs); nothing proves it: an amber check on the Studio only. Fails on 3.9.3. Screenshots s394-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), pol0 = s0.blocks.policies.items[0];
pol0.quoteNo = '130000999'; pol0.src = Object.assign({}, pol0.src, { docDate: '15/03/2026' }); pol0.docBroker = 'Wealth Revolution'; pol0.ffBroker = 'Paul K';
const old = OVn.store.addQuote(s0, 'svfna', { insurer: 'BrightRock', number: '130000555', date: '12/12/2025', status: 'pending', onPolicy: { id: pol0.id, insurer: 'BrightRock', number: pol0.policyNo }, premium: 1800, lines: [OVn.store.newLine('household', { life: { lump: 1000000, monthly: 20000 } })] });
const sq = OVn.calc.allQuotes(s0).filter(x => x.number === LV.CP.shortfall)[0]; sq.startDate = '01/02/2027';
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const NAME0 = 'WR Overview - (Voss, Lena) - updated 01.12.26.json';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const txt = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
  const files = () => p.evaluate(async () => { const root = await navigator.storage.getDirectory(); const d = await (await (await root.getDirectoryHandle('Voss, Lena')).getDirectoryHandle('1. Overview')).getDirectoryHandle('2026'); const o = []; for await (const [n, h] of d.entries()) o.push({ n, t: h.kind === 'file' ? await (await h.getFile()).text() : '' }); return o; });
  const pdfText = async (name) => { const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }); fs.writeFileSync(out + '/' + name, Buffer.from(b64, 'base64')); return cp.execFileSync('pdftotext', ['-layout', out + '/' + name, '-']).toString(); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    /* the overview opened from a REAL file in the client's folder (the browser's private file system) */
    await p.evaluate(async (a) => { const root = await navigator.storage.getDirectory(); for await (const k of root.keys()) await root.removeEntry(k, { recursive: true });
      const d = await (await (await root.getDirectoryHandle('Voss, Lena', { create: true })).getDirectoryHandle('1. Overview', { create: true })).getDirectoryHandle('2026', { create: true });
      const h = await d.getFileHandle(a.name, { create: true }), w = await h.createWritable(); await w.write(a.text); await w.close(); OV.app.openText(a.text, a.name, h); }, { name: NAME0, text: STATE });
    await p.waitForTimeout(400);
    ok(await p.evaluate(n => OV.app.fileName === n, NAME0), 'the overview is open from its file');
    /* (3) the older quote: the policy was issued from ANOTHER CP: Not accepted, on the Studio */
    await p.evaluate(() => { OV.app.go('now:needs'); OV.app.openAll(); }); await p.waitForTimeout(300);
    const needs = await p.evaluate(() => document.body.innerText);
    ok(/not accepted/i.test(needs), 'Studio, Needs & shortfall: the 2025 servicing FNA says "Not accepted" (the policy was issued from CP 130000999)');
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(300);
    ok(/Broker on record: Paul Kafentzis/.test(await p.evaluate(() => document.body.innerText)), 'Studio: "Broker on record: Paul Kafentzis"');
    const pdf1 = await pdfText('s394-a.pdf');
    ok(/Broker on record: Paul Kafentzis/.test(pdf1), 'PDF: "Broker on record: Paul Kafentzis"');
    ok(/not accepted/i.test(pdf1), 'PDF: the older servicing FNA says "Not accepted"');
    /* the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    const tabs = ['policies', 'needs', 'svShortfall', 'svReduced', 'svIncrease', 'group', 'investments', 'retire', 'other'];
    let ages = [];
    for (const t of tabs) {
      const okT = await p.evaluate(t => { try { OV.present.go(t); } catch (e) { return false; } return OV.present.ps.tab === t; }, t); if (!okT) continue;
      await p.waitForTimeout(200);
      const m = await p.evaluate(() => [...document.querySelectorAll('#pSlide .hmeta, #pSlide .qdet')].map(e => e.innerText).join(' | '));
      if (/Disability to age/.test(m)) ages.push(t + ': ' + m);
    }
    ok(!ages.length, '(1b) no "Disability to age" on any Presentation heading card' + (ages.length ? ' (' + ages.join('; ') + ')' : ''));
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
    const polTxt = await txt('#pSlide');
    ok(/Broker on record: Paul Kafentzis/.test(polTxt), 'Presentation: "Broker on record: Paul Kafentzis" on the policy');
    ok(polTxt.indexOf('Servicing quote · CP 130000001') < 0, 'before: the shortfall quote is pending, so the policy has no pending change line');
    await p.evaluate(() => OV.present.go('needs')); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#pSlide button.stbtn')].some(b => /not accepted/i.test(b.innerText))), 'Presentation: the older servicing FNA says "Not accepted"');
    ok(!/Acceptance not confirmed/.test(await txt('#pres')), 'no acceptance check in the Presentation');
    /* (1a) the status badge of the servicing shortfall quote */
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(300);
    const badge = '#pSlide .hcard button.stbtn';
    ok(!!(await p.$(badge)), 'the status badge is a button');
    await p.click(badge); await p.waitForTimeout(200);
    const opts = await p.evaluate(() => [...document.querySelectorAll('#pStMenu:not([hidden]) .stopt')].map(b => b.innerText.trim()));
    ok(JSON.stringify(opts) === JSON.stringify(['Pending client decision', 'Accepted · Pending underwriting', 'Accepted · Reduction in progress', 'Accepted at standard rates', 'Accepted with loadings', 'Accepted with exclusions', 'Accepted with loadings and exclusions', 'Declined (health)', 'Declined (other)', 'Not accepted']), 'the list is the Studio\'s statuses plus Not accepted: ' + opts.join(' / '));
    await p.screenshot({ path: out + '/s394-menu.png' });
    await p.evaluate(() => [...document.querySelectorAll('#pStMenu .stopt')].filter(b => b.innerText.trim() === 'Accepted at standard rates')[0].click());
    await p.waitForTimeout(900);
    ok(/accepted at standard rates/i.test(await p.evaluate(s => document.querySelector(s).innerText, badge)), 'the badge says "Accepted at standard rates" at once');
    ok(await p.evaluate(cpn => { const q = OV.calc.allQuotes(OV.app.state).filter(x => x.number === cpn)[0]; return q.status === 'accepted' && q.uw === 'standard' && q.statusBy === 'person'; }, LV.CP.shortfall), 'the Studio\'s state holds it (accepted, standard rates, set by Paul)');
    let f1 = await files();
    ok(f1.length === 1 && /^WR Overview - \(Voss, Lena\) - updated \d\d\.\d\d\.\d\d\.json$/.test(f1[0].n) && f1[0].n !== NAME0, 'saved ONCE into the same file, renamed in place: ' + f1.map(x => x.n).join(', '));
    ok(f1.length === 1 && (() => { const j = JSON.parse(f1[0].t); const q = []; Object.keys(j.blocks).forEach(k => (j.blocks[k].quotes || []).forEach(x => q.push(x))); const x = q.filter(y => y.number === LV.CP.shortfall)[0]; return x && x.status === 'accepted' && x.uw === 'standard'; })(), 'the file on disk holds the new status');
    ok(/Saved to WR Overview/.test(await txt('#pStMsg')), 'a line says where it was saved, with Undo: ' + await txt('#pStMsg'));
    await p.screenshot({ path: out + '/s394-saved.png' });
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
    ok((await txt('#pSlide')).indexOf('Servicing quote · CP 130000001') >= 0, 'every slide redraws: the policy now shows the pending change "Servicing quote · CP 130000001"');
    await p.evaluate(() => OV.present.go('map')).catch(() => {}); await p.waitForTimeout(200);
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(300);
    await p.click('#pStMsg button[data-act="stundo"]'); await p.waitForTimeout(900);
    ok(/pending client decision/i.test(await p.evaluate(s => document.querySelector(s).innerText, badge)), 'Undo puts the status back');
    f1 = await files();
    ok(f1.length === 1 && (() => { const j = JSON.parse(f1[0].t); let st = ''; Object.keys(j.blocks).forEach(k => (j.blocks[k].quotes || []).forEach(x => { if (x.number === LV.CP.shortfall) st = x.status; })); return st === 'pending'; })(), 'the undo is saved in the same one file');
    /* Not accepted: the quote moves to History, and the line says so */
    await p.click(badge); await p.waitForTimeout(200);
    await p.evaluate(() => [...document.querySelectorAll('#pStMenu .stopt')].filter(b => b.innerText.trim() === 'Not accepted')[0].click()); await p.waitForTimeout(900);
    ok(!/moves to History/.test(await txt('#pStMsg')) && !!(await p.$('#pStMsg button[data-act="stundo"]')), 'Not accepted: Studio 3.10.3 (Paul 08/12, item 4): the quote stays (nothing moves to History), with Undo');
    await p.click('#pStMsg button[data-act="stundo"]'); await p.waitForTimeout(900);
    /* (3) nothing proves it: an amber check on the Studio only */
    await p.click('#pBtnClose'); await p.waitForTimeout(300);
    await p.evaluate(() => { const st = OV.app.state; st.blocks.policies.items[0].quoteNo = ''; st.blocks.policies.items[0].src.docDate = '01/06/2025'; OV.calc.allQuotes(st).forEach(x => { if (x.number !== '130000555' && x.status === 'accepted') { x.status = 'pending'; x.uw = null; } }); OV.app.setState(st);          /* nothing decides: no CP, the schedule dated before the quote, no later accepted quote (the 3.9.4 fix rules (a) and (b) stay silent) */ OV.app.go('now:needs'); }); await p.waitForTimeout(400);
    ok(/Acceptance not confirmed: BR Personal Covers - 700700001 - Policy Schedule\.pdf/.test(await p.evaluate(() => document.querySelector('body').textContent)), 'Studio: the amber "Acceptance not confirmed" check, with what was looked at');
    ok(!/Acceptance not confirmed/.test(await pdfText('s394-b.pdf')), 'the PDF never prints the check');
    await p.screenshot({ path: out + '/s394-check.png' });
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'stopped: ' + e.message); }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
