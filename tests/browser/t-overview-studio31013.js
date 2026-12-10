/* Client Overview Studio 3.10.13 (Paul's GO 10/12) on the real page. INVENTED only: the fixture client Lena Voss, "Insurer X", policy numbers 9000000xx, invented file names and figures.
   A. A real Load (the reading stood in for, as the other scripts do) of a Fact Find with FIVE numberless, premiumless Insurer X rows and four Insurer X schedules:
      (0) every schedule is added by its own number, never "more than one item could be this one ... Use the Upload button"; the business schedule is keyman;
      (3) ONE Personal or business question, for the leftover row only: it names the row's product (its Fact Find notes) and has a Cancel button that closes it and changes nothing;
      (1) the schedule's Premium structure "AGE / LIFE COVER RATED, Cover Increase 5 %": ACI "Age rated" and ABI 5% on the Studio (closed and open), in the PDF and in the Presentation;
      (2) the table is mixed (BrightRock and Insurer X): the Retrenchment protector column stays, N/A on the BrightRock rows.
   B. (2) Lena's own all-BrightRock overview: no Retrenchment protector heading or cell on the Studio (closed and open), in the Presentation or in the PDF.
   C. (4) Paul 10/12 15:27 (GO 10/12): a comments box under every section: the invented "Test comment for section X" shows under its section on the Studio, in the PDF and in the Presentation;
      it survives Save and Open; emptied, it shows nothing anywhere and is not saved.
   D. (the Fix Skills chat's retest of 8287caf) a policy whose schedule was read before 3.10.13 (snapshot: the cover increase as the ACI) and a newer Astute report "AGE RATED": after Open and the Load,
      ACI Age rated and ABI 5% on the Studio (closed and open), the edit box, the PDF and the Presentation. Fails on 8287caf.
   Fails on 5c3e9f1 (3.10.12). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const clone = x => JSON.parse(JSON.stringify(x));
const X = 'Insurer X';
const FFJ = clone(LV.FF);
FFJ.l.risk = FFJ.l.risk.concat(['Keyman Cover', 'Life Plan Alpha', 'Life Plan Beta', 'Life Plan Gamma', 'Income Cover Delta 15000 pm'].map(n => ({ d: { prov: X, spend: '', broker: 'Other broker', notes: n } })));
const SCHED = [
  ['900000001', 'X Business Keyman Life PS - 900000001 - 02.03.26.pdf', 'Keyman Cover'],
  ['900000002', 'X Personal Life PS - 900000002 - 02.03.26.pdf', 'Life Plan Alpha'],
  ['900000003', 'X Personal Life PS - 900000003 - 02.03.26.pdf', 'Life Plan Beta'],
  ['900000004', 'X Personal Life PS - 900000004 - 02.03.26.pdf', 'Life Plan Gamma']
];
const READ = {};
SCHED.forEach(([no, , product]) => { READ['SCHED-' + no] = { insurer: X, product: product, policyNo: no, doc: '01/03/2020', premium: 400 + Number(no.slice(-1)), lines: [{ type: 'other', label: product, life: { lump: 1000000 + Number(no.slice(-1)) } }] }; });
READ['SCHED-900000002'].premiumStructure = 'AGE\nLIFE COVER RATED\nCover Increase 5 %';          // Paul's case: "AGE" over "LIFE COVER RATED" on two lines, the cover increase beside it
/* B: Lena's own overview (one BrightRock policy) */
const sB = LV.build(OVn, clone(LV.FF)); OVn.check.settleAll(sB);
const STATE_B = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(sB));
/* D (the retest of 8287caf): a policy whose schedule was read BEFORE 3.10.13: the cover increase was taken as the ACI, on the policy and in the schedule's snapshot */
const sD = LV.build(OVn, clone(LV.FF)); OVn.check.settleAll(sD);
const FD = 'X Personal Life PS - 900000021 - 19.03.26.pdf', itD = OVn.store.addItem(sD, 'policies', { id: 'p21', ffKey: null, notInFF: true, lines: [] });
OVn.docs.applyPolicy(sD, itD, { insurer: X, product: 'Life Plan', policyNo: '900000021', doc: '01/03/2020', premium: 401, date: '19/03/2026', lines: [{ type: 'other', label: 'Life Plan', life: { lump: 1000001 } }] }, FD);
itD.aci = 5; itD.aciText = 'Cover Increase 5 %'; itD.abi = 5; (itD.figSrc || []).forEach(x => { if (x.kind === 'schedule') Object.assign(x.v, { aci: 5, aciText: 'Cover Increase 5 %', abi: 5 }); });
sD.documents = [{ id: 'd21', file: FD, block: 'policies', how: 'read', at: '2026-12-09T09:00:00.000Z', reader: '3.10.11' }];
const STATE_D = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(sD));
READ['ASTUTE-21'] = { reportDate: '26/11/2026', policies: [{ insurer: X, policyNo: '900000021', premiumStructure: 'AGE RATED', abi: 5, life: 1000001, premium: 401, page: 3 }] };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, dd) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(dd); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const init = R => {
  window.__read = R; window.__dlgs = [];
  const real = window.fetch.bind(window);
  window.fetch = (url, opt) => {
    if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
    const body = JSON.parse(opt.body), txt = atob(body.messages[0].content[0].source.data);
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(window.__read[txt] || {}) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
  };
  /* every Personal or business question is recorded (its text and buttons) and answered with Cancel */
  new MutationObserver(() => { const d = document.querySelector('dialog.ptypedlg[open]'); if (d && !d.dataset.seen) { d.dataset.seen = '1'; window.__dlgs.push({ text: d.innerText, btns: [...d.querySelectorAll('[data-pt]')].map(b => b.getAttribute('data-pt') + ':' + b.innerText.trim()) });
    setTimeout(() => { const c = d.querySelector('[data-pt="cancel"]'); if (c) c.click(); else d.dispatchEvent(new Event('cancel')), d.close(); }, 30); } }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
};
/* the policies tables on the Studio: headings and Retrenchment cells */
const studioRetr = () => ({ heads: [...document.querySelectorAll('#main th')].filter(h => /Retrenchment/i.test(h.innerText)).length, cells: [...document.querySelectorAll('#main td.retr')].map(c => c.innerText.trim()) });
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  try {
    /* ---------- A ---------- */
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, READ);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', x => x.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => FF.lookup.saveSettings(Object.assign({}, FF.lookup.getSettings(), { apiKey: 'sk-test-key' })));
    await p.evaluate(t => OV.app.fillFactFindText(t, 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json'), JSON.stringify(FFJ)); await p.waitForTimeout(300);
    const before = await p.evaluate(() => OV.app.state.blocks.policies.items.filter(i => !i.removed && /insurer x/i.test(i.insurer || '')).length);
    ok(before === 5, 'A. the set-up: five numberless Insurer X rows from the Fact Find: ' + before);
    await p.evaluate(S => OV.app.ingest(S.map(([no, name]) => new File(['SCHED-' + no], name, { type: 'application/pdf' })), { block: 'policies' }), SCHED);
    await p.waitForTimeout(1500);
    const L = await p.evaluate(() => {
      const st = OV.app.state, X = st.blocks.policies.items.filter(i => !i.removed && /insurer x/i.test(i.insurer || ''));
      return { toast: (document.querySelector('#toast') || {}).textContent || '', log: document.body.innerText.match(/more than one item could be this one[^\n]*/g) || [],
        pols: X.filter(i => i.policyNo).map(i => ({ no: i.policyNo, ff: !!i.ffKey, notInFF: !!i.notInFF, type: OV.calc.policyTypeOf(st, i) })), left: X.filter(i => !i.policyNo).map(i => ({ type: i.policyType || null })) };
    });
    ok(!L.log.length && !/Upload button/.test(L.toast), '(0) no schedule is refused as "more than one item could be this one ... Use the Upload button": ' + JSON.stringify(L.log.concat(/Upload button/.test(L.toast) ? [L.toast] : [])));
    ok(L.pols.map(x => x.no).sort().join(',') === '900000001,900000002,900000003,900000004', '(0) four policies, each under its own number: ' + JSON.stringify(L.pols));
    ok(L.pols.every(x => x.ff && !x.notInFF), '(0) each schedule joined a Fact Find row (none is "Not in the Fact Find")');
    ok((L.pols.filter(x => x.no === '900000001')[0] || {}).type === 'keyman', '(0) the Business Keyman schedule is a keyman policy');
    const D = (await p.evaluate(() => window.__dlgs)).filter(d => /Insurer X/.test(d.text));          // Lena's own BrightRock row has no schedule here: it is asked about as before
    ok(D.length === 1, '(3) ONE Insurer X Personal or business question (the leftover row only; the four schedules settle themselves by their labels): ' + D.length + ' ' + JSON.stringify(D.map(d => d.text.slice(0, 120))));
    ok(D.length >= 1 && /Income Cover Delta/.test(D[0].text) && /no policy number/.test(D[0].text), '(3) the question names the row by its Fact Find product and cover: ' + JSON.stringify(D[0] && D[0].text.slice(0, 200)));
    ok(D.length >= 1 && D[0].btns.some(x => /^cancel:Cancel$/.test(x)), '(3) the question has a Cancel button: ' + JSON.stringify(D[0] && D[0].btns));
    ok(L.left.length === 1 && L.left[0].type === null, '(3) Cancel changed nothing: the leftover row has no type chosen: ' + JSON.stringify(L.left));
    ok(!(await p.$('dialog.ptypedlg[open]')), '(3) Cancel closed the question');
    /* (1) and the mixed table (2) on the Studio */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400);
    const cardOf = () => { const t = [...document.querySelectorAll('#main tbody')].filter(x => /900000002/.test(x.innerText))[0]; let txt = ''; for (let e = t; e && !(e !== t && /900000003|900000001|900000004|700700001/.test(e.innerText)); e = e.nextElementSibling) txt += ' ' + e.innerText; return txt.replace(/\s+/g, ' '); };
    for (const open of [false, true]) {
      await p.evaluate(o => OV.app.openAll(o), open); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400);
      const c = await p.evaluate(cardOf), R = await p.evaluate(studioRetr);
      ok(/Age rated/i.test(c) && /\b5\s?%/.test(c), '(1) Studio ' + (open ? 'open' : 'closed') + ': ACI "Age rated" and ABI 5% on the policy: ' + c.slice(0, 260));
      ok(R.heads >= 1 && R.cells.length >= 1, '(2) Studio ' + (open ? 'open' : 'closed') + ': the mixed table keeps the Retrenchment protector column: ' + JSON.stringify(R));
    }
    /* the edit boxes: the ACI and ABI the policy holds */
    const E = await p.evaluate(() => { const it = OV.app.state.blocks.policies.items.filter(i => i.policyNo === '900000002')[0]; return { aci: it.aciText || '', abi: it.abi }; });
    ok(/age rated/i.test(E.aci) && Number(E.abi) === 5, '(1) the policy holds ACI "Age rated" and ABI 5 (what the edit boxes show): ' + JSON.stringify(E));
    const pdf = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Age rated/i.test(pdf), '(1) the PDF prints "Age rated"');
    ok(/Retrenchment protector/.test(pdf), '(2) the PDF of a mixed overview keeps the Retrenchment protector heading');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 500)); });
    const P1 = await p.evaluate(async () => { const t = [...document.querySelectorAll('[data-act="poltab"]')].filter(x => /900000002/.test(x.innerText))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 400)); return document.querySelector('#pres').innerText.replace(/\s+/g, ' '); });
    ok(/Age rated/i.test(P1) && /\b5\s?%/.test(P1), '(1) the Presentation: ACI "Age rated" and ABI 5%');
    await p.evaluate(() => OV.present.close());
    await p.screenshot({ path: out + '/s31013-mixed.png', fullPage: true });
    await ctx.close();
    /* ---------- B ---------- */
    const c2 = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./answer-type.js')(c2);
    const q = await c2.newPage(); q.on('pageerror', e => errs.push(String(e))); q.on('dialog', x => x.accept());
    await q.goto(addr + 'overview.html'); await q.waitForTimeout(900); if (await q.$('#restoreDraft')) await q.click('#restoreNew');
    await q.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 10.12.26.json'), STATE_B); await q.waitForTimeout(400);
    for (const open of [false, true]) {
      await q.evaluate(o => OV.app.openAll(o), open); await q.evaluate(() => OV.app.go('policies')); await q.waitForTimeout(400);
      const R = await q.evaluate(studioRetr), cols = await q.evaluate(() => [...document.querySelectorAll('#main table.pcards')].map(t => t.querySelectorAll('colgroup col').length));
      ok(R.heads === 0 && R.cells.length === 0, '(2) Studio ' + (open ? 'open' : 'closed') + ', all BrightRock: no Retrenchment protector heading or cell: ' + JSON.stringify(R));
      ok(cols.length && cols.every(n => n === 10), '(2) Studio ' + (open ? 'open' : 'closed') + ': the card grid has ten columns: ' + JSON.stringify(cols));
    }
    const dot = await q.evaluate(() => [...document.querySelectorAll('#main tr.totnote')].map(r => r.innerText.trim()));
    ok(dot.every(t => t && t !== '.'), '(2) the Total covers note is not left as a lone "." when it has nothing to say: ' + JSON.stringify(dot));
    await q.screenshot({ path: out + '/s31013-brightrock.png', fullPage: true });
    const pdfB = (await q.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(!/Retrenchment protector/.test(pdfB), '(2) the PDF, all BrightRock: no Retrenchment protector');
    await q.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 500)); });
    const PB = await q.evaluate(async () => { const out = []; const tabs = [...document.querySelectorAll('[data-act="poltab"]')]; out.push(document.querySelector('#pres').innerText); for (const t of tabs) { t.click(); await new Promise(r => setTimeout(r, 300)); out.push(document.querySelector('#pres').innerText); } return out.join(' '); });
    ok(!/Retrenchment/i.test(PB), '(2) the Presentation, all BrightRock: no Retrenchment protector');
    await q.evaluate(() => OV.present.close());
    await c2.close();
    /* ---------- C: (4) a comments box under every section ---------- */
    const c3 = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./answer-type.js')(c3);
    const r = await c3.newPage(); r.on('pageerror', e => errs.push(String(e))); r.on('dialog', x => x.accept());
    await r.goto(addr + 'overview.html'); await r.waitForTimeout(900); if (await r.$('#restoreDraft')) await r.click('#restoreNew');
    await r.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 10.12.26.json'), STATE_B); await r.waitForTimeout(400);
    const SECS = await r.evaluate(() => (OV.schema.SECTIONS || []).map(x => ({ key: x.key, page: x.page, tab: x.tab })));
    ok(SECS.length === 10, '(4) ten sections have a comments box: ' + SECS.map(x => x.key).join(', '));
    const TXT = k => 'Test comment for section ' + k;
    for (const x of SECS) {
      await r.evaluate(pg => OV.app.go(pg), x.page); await r.waitForTimeout(150);
      const box = await r.$('#main textarea[data-cmt="' + x.key + '"]');
      ok(!!box, '(4) Studio ' + x.page + ': a comments box at the bottom of the section');
      if (box) await box.fill(TXT(x.key) + '\nsecond line');
    }
    const PDF = (await r.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    const at = SECS.map(x => PDF.indexOf(TXT(x.key)));
    ok(at.every(i => i >= 0), '(4) the PDF prints every comment: ' + JSON.stringify(SECS.map((x, i) => [x.key, at[i] >= 0])));
    ok(at.every((v, i) => !i || v > at[i - 1]), '(4) the PDF: each comment under its own section, in the menu order');
    await r.evaluate(async () => { OV.present.open(); await new Promise(z => setTimeout(z, 400)); });
    for (const x of SECS) {
      const got = await r.evaluate(async t => { const btn = document.querySelector('[data-act="tab"][data-tab="' + t + '"]'); if (!btn) return { btn: false }; btn.click(); await new Promise(z => setTimeout(z, 300)); const c = document.querySelector('#pres .pcmt'); return { btn: true, key: c && c.getAttribute('data-pcmt'), text: c ? c.innerText : '' }; }, x.tab);
      ok(got.btn && got.key === x.key && got.text.includes(TXT(x.key)) && /second line/.test(got.text), '(4) Presentation ' + x.tab + ': the comment at the bottom of its tab: ' + JSON.stringify(got));
    }
    await r.evaluate(() => OV.present.close());
    await r.evaluate(() => OV.app.go('policies')); await r.waitForTimeout(200);
    await r.screenshot({ path: out + '/s31013-comment.png', fullPage: true });
    /* Save and Open */
    const SAVED = await r.evaluate(() => OV.store.toJSON(OV.app.state));
    ok(JSON.parse(SAVED).sectionComments && JSON.parse(SAVED).sectionComments.policies === TXT('policies') + '\nsecond line', '(4) saved in the Overview file');
    await r.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 10.12.26.json'), SAVED); await r.waitForTimeout(400);
    await r.evaluate(() => OV.app.go('group')); await r.waitForTimeout(150);
    ok((await r.$eval('#main textarea[data-cmt="group"]', e => e.value)) === TXT('group') + '\nsecond line', '(4) read back on Open');
    /* empty: nothing anywhere */
    await r.fill('#main textarea[data-cmt="group"]', '');
    const PDF2 = (await r.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(!PDF2.includes(TXT('group')) && (PDF2.match(/\(Comments\)|Comments/g) || []).length === (PDF.match(/\(Comments\)|Comments/g) || []).length - 1, '(4) emptied: the PDF prints neither the comment nor its heading');
    await r.evaluate(async () => { OV.present.open(); await new Promise(z => setTimeout(z, 300)); const b = document.querySelector('[data-act="tab"][data-tab="group"]'); if (b) b.click(); await new Promise(z => setTimeout(z, 300)); });
    ok(!(await r.$('#pres .pcmt[data-pcmt="group"]')), '(4) emptied: the Presentation shows nothing for it');
    await r.evaluate(() => OV.present.close());
    ok(!('group' in (JSON.parse(await r.evaluate(() => OV.store.toJSON(OV.app.state))).sectionComments || {})), '(4) emptied: not saved');
    await c3.close();
    /* ---------- D: the retest of 8287caf (item 1): Open, then a Load of the newer Astute report ---------- */
    const c4 = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await c4.addInitScript(init, READ); await require('./answer-type.js')(c4);
    const d = await c4.newPage(); d.on('pageerror', e => errs.push(String(e))); d.on('dialog', x => x.accept());
    await d.goto(addr + 'overview.html'); await d.waitForTimeout(900); if (await d.$('#restoreDraft')) await d.click('#restoreNew');
    await d.evaluate(() => FF.lookup.saveSettings(Object.assign({}, FF.lookup.getSettings(), { apiKey: 'sk-test-key' })));
    await d.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 10.12.26.json'), STATE_D); await d.waitForTimeout(400);
    await d.evaluate(() => OV.app.ingest([new File(['ASTUTE-21'], 'Astute CCP Report - 26.11.26 - (L Voss).pdf', { type: 'application/pdf' })], { block: 'astute' })); await d.waitForTimeout(1200);
    const DI = await d.evaluate(() => { const it = OV.app.state.blocks.policies.items.filter(i => i.policyNo === '900000021')[0]; return { aci: it.aciText, aciN: it.aci, abi: it.abi, fs: (it.figSrc || []).map(x => [x.kind, x.date, x.v && x.v.aciText, x.v && x.v.aci, x.v && x.v.abi]), msg: (document.querySelector('#toast') || {}).textContent }; });
    ok(DI.aci === 'Age rated' && DI.abi === 5, 'D. after Open and the Load: ACI Age rated, ABI 5 (never Not on document): ' + JSON.stringify(DI));
    const cardD = () => { const t = [...document.querySelectorAll('#main tbody')].filter(x => /900000021/.test(x.innerText))[0]; let txt = ''; for (let e = t; e && !(e !== t && /700700001/.test(e.innerText)); e = e.nextElementSibling) txt += ' ' + e.innerText; return txt.replace(/\s+/g, ' '); };
    for (const open of [false, true]) {
      await d.evaluate(o => OV.app.openAll(o), open); await d.evaluate(() => OV.app.go('policies')); await d.waitForTimeout(400);
      const c = await d.evaluate(cardD);
      ok(/Age rated/i.test(c) && /\b5\s?%/.test(c) && !/Not on document/i.test(c.split('900000021')[1] || ''), 'D. Studio ' + (open ? 'open' : 'closed') + ': ACI Age rated, ABI 5%: ' + c.slice(0, 200));
    }
    await d.evaluate(() => { const b = [...document.querySelectorAll('#main button.see')].filter(x => /900000021/.test((x.closest('tbody') || document.body).innerText))[0]; if (b && !b.classList.contains('open')) b.click(); }); await d.waitForTimeout(300);
    const box = await d.evaluate(() => { const i = OV.app.state.blocks.policies.items.findIndex(x => x.policyNo === '900000021'); const e = document.querySelector('#main input[data-p="blocks.policies.items.' + i + '.aciText"]'); return e ? e.value : null; });
    ok(/age rated/i.test(box || ''), 'D. the ACI edit box: ' + JSON.stringify(box));
    const pdfD = (await d.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Age rated/i.test(pdfD), 'D. the PDF prints Age rated');
    await d.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(z => setTimeout(z, 400)); const t = [...document.querySelectorAll('[data-act="poltab"]')].filter(x => /900000021/.test(x.innerText))[0]; if (t) t.click(); await new Promise(z => setTimeout(z, 400)); });
    const PD = await d.evaluate(() => document.querySelector('#pres').innerText.replace(/\s+/g, ' '));
    ok(/Age rated/i.test(PD) && /\b5\s?%/.test(PD), 'D. the Presentation: ACI Age rated, ABI 5%');
    await d.evaluate(() => OV.present.close()); await c4.close();
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
