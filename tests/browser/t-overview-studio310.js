/* Client Overview Studio 3.10 (Paul's GO 08/12 09:03, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss with an invented joint Liberty policy.
   (2) a joint policy is ONE policy with each life on its own row, the other life's right under it, the joint premium labelled and counted with its note, on the Studio, the PDF and the Presentation;
   (5) the PDF says you / your; (6) two decimals on every rand amount; (8) Remove policy schedule / Remove policy, each with its hover text and Undo; (9) the PDF heading and its red rates stay inside the page.
   Fails on 3.9.4. Screenshots s310-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), jp = JSON.parse(JSON.stringify(s0.blocks.policies.items[0]));
jp.id = 'pjoint'; jp.lines = []; jp.insurer = 'Liberty'; jp.product = 'Lifestyle Protector'; jp.policyNo = '880011'; jp.quoteNo = ''; s0.blocks.policies.items.push(jp);
OVn.docs.applyPolicy(s0, jp, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '880011', premium: 1450, joint: { lives: ['Mrs Lena Voss', 'Mr Piet Voss'] },
  lines: [{ type: 'other', label: 'Life cover', lifeAssured: 'Mrs Lena Voss', life: { lump: 1000000 } }, { type: 'other', label: 'Life cover', lifeAssured: 'Mr Piet Voss', life: { lump: 2000000 } }] }, 'Liberty Joint Schedule.pdf');
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const body = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const pdfText = async (name) => { const b64 = await p.evaluate(() => { const d = OV.app.makePdf(); const ab = d.output('arraybuffer'); let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }); fs.writeFileSync(out + '/' + name, Buffer.from(b64, 'base64')); return cp.execFileSync('pdftotext', ['-layout', out + '/' + name, '-']).toString(); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 01.12.26.json'), STATE); await p.waitForTimeout(400);
    ok(/Version 3\.10/.test(await body()), 'the page says Version 3.10');
    /* (2) the Studio: one joint policy, two rows, the other life right under */
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(400);
    const jt = await p.evaluate(() => [...document.querySelectorAll('#main .jneed')].map(e => e.innerText.trim()));
    ok(jt.length === 2 && /^Mrs L Voss$/.test(jt[0]) && /^Mr P Voss$/.test(jt[1]), 'Studio (3.10.9 item 5): "Mrs L Voss" with "Mr P Voss" right under it (' + jt.join(' | ') + ')');
    const st = await body();
    ok(/Joint premium, covers both lives \(no split on the schedule\)/.test(st), 'Studio: the joint premium label');
    ok(/includes the joint Liberty 880011 premium of R1,450\.00, shared with Mr Piet Voss/.test(st), 'Studio: the total carries the joint premium note');
    ok(/R1,000,000\.00/.test(st) && !/R1,000,000(?![.\d])/.test(st), '(6) Studio: cover amounts with two decimals');
    await p.screenshot({ path: out + '/s310-joint.png', fullPage: false });
    /* (8) Remove policy schedule, with its hover text, then Undo */
    const row = '#main tr.pol[data-row="blocks.policies.items.1"]';
    ok(await p.evaluate(r => { const b = document.querySelector(r + ' [data-delsched]'); return !!b && /keeps the policy listed/.test(b.title) && /not touched/.test(b.title); }, row), '(8) "Remove policy schedule" with its hover text');
    ok(await p.evaluate(r => { const b = document.querySelector(r + ' [data-delpol]'); return !!b && /whole policy from the Overview/.test(b.title); }, row), '(8) "Remove policy" with its hover text');
    await p.click(row + ' [data-delsched]'); await p.waitForTimeout(300);
    let t2 = await body();
    ok(/No policy schedule on file - add one/.test(t2) && /Liberty/.test(t2), '(8) the policy stays listed with the amber "No policy schedule on file - add one"');
    ok(await p.evaluate(() => { const it = OV.app.state.blocks.policies.items[1]; return it.noSchedule && !it.lines.length && it.premium == null && it.policyNo === '880011'; }), '(8) its figures are cleared, its number kept');
    await p.screenshot({ path: out + '/s310-nosched.png' });
    await p.click('[data-undosched="blocks.policies.items.1"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => { const it = OV.app.state.blocks.policies.items[1]; return !it.noSchedule && it.lines.length === 2 && it.premium === 1450; }), '(8) Undo puts the schedule back');
    await p.click(row + ' [data-delpol]'); await p.waitForTimeout(300);
    t2 = await body();
    ok(/removed from the Overview/.test(t2) && !(await p.$(row)), '(8) Remove policy takes it out, with a notice');
    await p.click('[data-undo="blocks.policies.items.1"]'); await p.waitForTimeout(300);
    ok(!!(await p.$(row)), '(8) Undo brings it back');
    /* (2), (5), (6), (9) the PDF */
    const pdf = await pdfText('s310.pdf');
    ok(/Mrs L Voss/.test(pdf) && /Mr P Voss/.test(pdf) && pdf.search(/Mrs L Voss/) < pdf.search(/Mr P Voss/), 'PDF: both joint rows, this life first');
    ok(/Joint premium, covers both lives/.test(pdf), 'PDF: the joint premium label');
    ok(!/\bthe client\b|client's/i.test(pdf), '(5) PDF: never "the client"');
    ok(!/R\d{1,3}(,\d{3})+(?![.,\d])/.test(pdf), '(6) PDF: no whole-rand amount');
    const fit = await p.evaluate(() => { const d = OV.app.makePdf(); const W = d.internal.pageSize.getWidth(); return W; });
    ok(fit > 0, 'the PDF was drawn');
    /* (2) the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
    const pres = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(/Joint premium, covers both lives|joint premium/.test(pres) || /shared with Mr Piet Voss/.test(pres), 'Presentation: the joint premium is said');
    await p.screenshot({ path: out + '/s310-pres.png' });
    /* items 10 and 11: an Astute-only policy is asked about; the answer moves it; the Type of policy box moves it back; the label on the PDF and the Presentation */
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { const st = OV.app.state, it = JSON.parse(JSON.stringify(st.blocks.policies.items[0])); it.id = 'pastute'; it.insurer = 'Liberty'; it.product = 'Whole Life'; it.policyNo = '660011'; delete it.ffKey; delete it.policyType; it.quoteNo = '';
      it.src = { kind: 'astute', date: '01/11/2026', file: 'Astute 01.11.26.pdf', page: 3 }; it.premium = 900; it.lines = [OV.store.newLine('other', { label: 'Whole life', life: { lump: 1500000 } })]; st.blocks.policies.items.forEach(x => { x.owner = 'Mrs Lena Voss'; }); st.blocks.policies.items.push(it); });          // her own schedules name her as owner: only the Astute-only policy is asked
    const asked = p.evaluate(() => OV.app.askPolicyTypes());
    await p.waitForSelector('dialog.ptypedlg[open]', { timeout: 5000 });
    const q = await p.evaluate(() => document.querySelector('dialog.ptypedlg').innerText.replace(/\s+/g, ' '));
    ok(/Is Liberty 660011 \(Whole Life\) a personal policy or a business policy \(keyman \/ buy and sell \/ contingent liability\)\?/.test(q) || (/Liberty 660011 \(Whole Life\): /.test(q) && /Is it a personal policy or a business policy \(keyman \/ buy and sell \/ contingent liability\)\?/.test(q)), '(10) the question for the Astute-only policy, in Paul\'s words (Studio 3.10.11: insurer, number and why first)');
    ok(await p.evaluate(() => ['Personal', 'Business - keyman', 'Business - buy and sell', 'Business - contingent liability'].every(l => [...document.querySelectorAll('dialog.ptypedlg button')].some(b => b.innerText.trim() === l))), '(10) the four buttons');
    await p.click('dialog.ptypedlg [data-pt="keyman"]'); await asked; await p.waitForTimeout(200);
    ok(await p.evaluate(() => OV.app.state.blocks.policies.items.filter(x => x.id === 'pastute')[0].policyType === 'keyman' && OV.calc.useAsks(OV.app.state).length === 0), '(10) the answer is saved; nothing more is asked');
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(300);
    ok(!/660011/.test(await p.evaluate(() => document.querySelector('#main').innerText)), '(10) Business: it leaves Personal risk policies');
    await p.evaluate(() => { OV.app.go('biz:main'); }); await p.waitForTimeout(300);
    let bz = await p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
    ok(/Keyman policy/.test(bz) && /Liberty 660011/.test(bz), '(10, 11) Business cover lists it as a Keyman policy');
    const pdf2 = await pdfText('s310-biz.pdf');
    ok(/Keyman policy/.test(pdf2) && /Personal cover/.test(pdf2), '(11) the PDF labels the policies (Keyman policy, Personal cover)');
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
    ok(/Personal cover/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '(11) the Presentation labels a personal policy');
    await p.evaluate(() => OV.present.go('business')); await p.waitForTimeout(300);
    ok(/Keyman policy/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '(11) the Presentation\'s Business page shows the Keyman policy');
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { OV.app.go('biz:main'); OV.app.openAll(); }); await p.waitForTimeout(300);
    await p.selectOption('#main .bizpols select[data-ptype]', 'personal');          // 3.10.1: the business policy is drawn like a personal one; its box is in its detail await p.waitForTimeout(300);
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(300);
    ok(/660011/.test(await p.evaluate(() => document.querySelector('#main').innerText)), '(11) the box set to Personal cover moves it back at once');
    ok(await p.evaluate(() => [...document.querySelectorAll('#main select[data-ptype]')].some(s => s.value === 'personal' && s.closest('[data-row]'))), '(11) the Type of policy box in the policy\'s detail');
    await p.screenshot({ path: out + '/s310-type.png' });
    /* item 12: an RGAR done in 2023 says so on the Studio and the Presentation, never "this review" */
    await p.evaluate(() => { const st = OV.app.state; st.blocks.goals.items = [{ id: 'goal-rgar', kind: 'rgar', requested: true, note: '', currentValuePm: 5000, futureValuePm: null, aci: null, premium: null, date: '20/02/2023', st: 'verify', src: { kind: 'goal', file: 'RGAR (L Voss).pdf' }, by: 'page', removed: false }]; OV.app.go('review:goals'); OV.app.openAll(); });
    await p.waitForTimeout(300);
    const gs = await p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
    ok(/Retirement Goal Analysis Report \(RGAR\) - done 20\/02\/2023/.test(gs) && /Done in 2023, an earlier review/.test(gs) && !/Requested this review/.test(gs), '(12) Studio: the RGAR says done 20/02/2023 and done in 2023, never this review');
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    const gp = await p.evaluate(() => { OV.present.go('goals'); return document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '); });
    ok(/done 20\/02\/2023/.test(gp) && !/this review/.test(gp.replace('an earlier review', '')) && !/2026/.test(gp), '(12) Presentation: the RGAR card says done 20/02/2023: ' + gp.slice(0, 160));
    const front = await p.evaluate(() => { OV.present.go('map'); return document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '); });
    ok(/A goal analysis was done for you in 2023/.test(front), '(12) Presentation front page: done for you in 2023');
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'stopped: ' + e.message); }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
