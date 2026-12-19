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
    ok(await p.evaluate(() => /^3\.10\.(?:[3-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/.test(OV.schema.pageVersion)), 'page 3.10.3 or later');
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

    /* item 4c (Paul 08/12 15:22): a quote the insurer DECLINED stays on its page, badged, with the Reason for the decline; the reason prints only once checked */
    const cp = require('child_process');
    const pdfText = async (name) => { const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }); fs.writeFileSync(path.join(out, name), Buffer.from(b64, 'base64')); return cp.execFileSync('pdftotext', ['-layout', path.join(out, name), '-']).toString(); };
    await p.evaluate(() => { const q = OV.app.state.blocks.reduced.quotes[0]; q.status = 'accepted'; q.statusBy = 'person'; q.uw = 'declinedHealth'; OV.app.redraw ? OV.app.redraw() : null; });
    await p.click('[data-block="review:new"]').catch(() => {}); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const dc = await p.evaluate(() => { const b = document.querySelector('#main [data-uwdeclined]'); const card = b && b.closest('.qcard, .card, [data-statusfor]'); return { box: !!b, text: b ? b.innerText : '', none: !!document.querySelector('#main .nodeclinereason'), main: document.querySelector('#main').innerText }; });
    ok(dc.box && /Declined by BrightRock · Medical/.test(dc.text) && dc.none && /130000902/.test(dc.main), 'item 4c: the declined quote stays on the screen with its badge and the amber "Reason for the decline not on file" (' + dc.text.slice(0, 120) + ')');
    await p.screenshot({ path: path.join(out, 's3103-declined.png') });
    let pdf = await pdfText('s3103-declined-a.pdf');
    ok(/130000902/.test(pdf) && /Declined by BrightRock · Medical/.test(pdf) && !/Reason for the decline:/.test(pdf), 'item 4c: the PDF prints the declined quote with its badge, no reason yet');
    await p.evaluate(() => { const q = OV.app.state.blocks.reduced.quotes[0]; OV.docs.applyUwEmail(OV.app.state, { reason: 'Raised blood pressure readings.', numbers: ['130000902'] }, 'decline.eml', { quote: q }); });
    pdf = await pdfText('s3103-declined-b.pdf');
    ok(!/Raised blood pressure/.test(pdf), 'item 4c: a reason read amber is not printed until checked');
    await p.evaluate(() => { OV.store.confirmDecline(OV.app.state, 'blocks.reduced.quotes.0'); });
    pdf = await pdfText('s3103-declined-c.pdf');
    ok(/Reason for the decline: Raised blood pressure readings\./.test(pdf), 'item 4c: once checked the PDF prints the reason');
    await p.evaluate(() => { OV.present.open(); OV.present.go('map'); OV.present.go('reduced'); }); await p.waitForTimeout(400);
    const pvAll = await p.evaluate(() => (document.querySelector('#pres') || document.body).innerText);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#pres button')).find(x => /Underwriting and replacements/.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(400);
    const pvUw = await p.evaluate(() => (document.querySelector('#pres') || document.body).innerText);
    ok(/Declined by BrightRock · Medical/i.test(pvAll) && /Declined by BrightRock · Medical/.test(pvUw) && /Reason for the decline\s*Raised blood pressure/.test(pvUw), 'item 4c: the Presentation shows the declined quote with its badge and the checked reason');
    await p.screenshot({ path: path.join(out, 's3103-declined-pres.png') });
    await p.evaluate(() => OV.present.close());
    /* items 6 and 7: a joint Liberty policy with a Retrenchment Protector: no totals rows on its table, the Other benefits line, on the screen, the PDF and the Presentation */
    await p.evaluate(() => {
      const st = OV.app.state, it = { id: 'pj1', lines: [] }; st.blocks.policies.items.push(it);
      OV.docs.applyPolicy(st, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '660000404', premium: 2400, joint: { lives: ['MR T VOSS', 'MRS L VOSS'] }, lines: [
        { type: 'other', label: 'Life cover', lifeAssured: 'MR T VOSS', life: { lump: 2000000 } }, { type: 'other', label: 'Life cover', lifeAssured: 'MRS L VOSS', life: { lump: 1500000 } },
        { type: 'other', label: 'Income protector', lifeAssured: 'MRS L VOSS', ip: { monthly: 20000 } }], extras: [{ name: 'Retrenchment Protector', monthly: 3500, period: '6 months', lifeAssured: 'MRS L VOSS' }] }, 'Liberty joint.pdf');
      OV.app.redraw();
    });
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const scr = await p.evaluate(() => { const card = document.querySelector('#main [data-row^="blocks.policies.items."] .xben') ; const tbl = Array.from(document.querySelectorAll('#main tbody.plines')).map(t => { const n = t.nextElementSibling; return { innerText: t.innerText + '\n' + (n ? n.innerText : '') }; }).find(t => /Retrenchment protector/.test(t.innerText) && /R3,500\.00/.test(t.innerText));          /* Studio 3.10.9: a card's figures and its Policy total */ return { found: !!tbl, text: tbl ? tbl.innerText : '', guide: (document.querySelector('#main [data-pguide="pj1"]') || {}).textContent || '' }; });
    ok(scr.found && /Policy total \(/.test(scr.text) && !/Total covers|Total income protected/.test(scr.text), 'items 6/7 (Studio 3.10.8, Paul\'s mock-up): the joint policy\'s card has the Retrenchment protector column with her R3,500.00 and ends in Policy total (<client>); no Total covers or Total income protected');
    ok(/Product guide not checked/.test(scr.guide), 'item 6: the grey "Product guide not checked" when the skill has not looked it up');
    const pdf2 = await pdfText('s3103-joint.pdf');
    ok(/Retrenchment protector/.test(pdf2) && /R3,500\.00/.test(pdf2), 'item 6 (Studio 3.10.8): the PDF prints it in the Retrenchment column');
    await p.evaluate(() => { OV.present.open(); OV.present.go('map'); OV.present.go('policies'); }); await p.waitForTimeout(400);
    const pres2 = await p.evaluate(() => { const r = document.querySelector('#pres'); const subs = Array.from(r.querySelectorAll('button')).filter(b => /660000404/.test(b.textContent)); if (subs[0]) subs[0].click(); return true; }); await p.waitForTimeout(400);
    const presT = await p.evaluate(() => document.querySelector('#pres').innerText);
    ok(/Retrenchment protector/.test(presT) && /R3,500\.00/.test(presT), 'item 6 (Studio 3.10.8): the Presentation shows it in the Retrenchment column');
    await p.evaluate(() => OV.present.close());
    /* item 2: the Risk Application */
    await p.goto(addr + 'short-risk.html'); await p.waitForTimeout(700); if (await p.$('#restoreDraft')) await p.click('#restoreNew').catch(() => {});
    await p.evaluate(t => SR.app.loadFactFindText(t, 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json'), factFindText()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => ['1.8', '1.9', '2.0', '2.1', '2.2', '2.3'].includes(SR.schema.version)), 'Risk Application 1.8 or later');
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
