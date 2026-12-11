/* Client Overview Studio 3.10.22 (WR Skills Fixes 1, Paul's yes 17:29 / 17:30): on the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every number invented):
   (A) each quote's own line of BrightRock's e-mail in its "Paste BrightRock email" box, (B) the e-mail's premium 2 cents off the quote's: amber in Checks, (C) a real Save click renames the overview to today's date even when the
   client-text drafts take longer than Chrome counts the click, (E) the gap cover card for a client with no gap cover: "You do not have gap cover." and no broker line, on the Presentation (where it sits) and the PDF.
   Fails on 3.10.21. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const MAIL = 'Subject: Fw: L Voss BR Amended Servicing FNA shortfall reduced quotes needed\n\nServicing Shortfall - CP ' + LV.CP.shortfall + ' - Premium R2,900.00pm (HH WOL Value = R4,120.00pm)\nServicing Reduced - CP ' + LV.CP.reduced + ' - Premium R2 100.02pm (HH WOL Value = R3,880.50pm)\n';
const MAIL_NAME = 'Fw L Voss BR Amended Servicing FNA shortfall reduced quotes needed - 04.12.26.msg';
const s0 = LV.build(OVn);
calc.allQuotes(s0).forEach(q => { calc.activeLines(q).filter(l => l.type === 'death')[0].life.monthly = null; });
s0.factFind.facts.other = Object.assign({}, s0.factFind.facts.other || {}, { gap: { value: 'No', provider: '', broker: null }, ma: { value: 'Medical aid', provider: 'Invented Med', broker: null } });
const gap = s0.blocks.other.items.filter(i => i.key === 'gap')[0]; Object.assign(gap, { note: 'From Fact Find: no gap cover.', company: '', product: '', policyNo: '', premium: null });
const med = s0.blocks.other.items.filter(i => i.key === 'medical')[0]; Object.assign(med, { company: 'Invented Med', product: 'Classic Plan', note: '' });
if (docs.brEmailLines && docs.applyBrEmailLines) docs.applyBrEmailLines(s0, docs.brEmailLines(MAIL), MAIL_NAME, { date: '04/12/2026' });
check.settleAll(s0);
const RED = calc.allQuotes(s0).filter(q => q.number === LV.CP.reduced)[0].id;
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
const OLD = 'WR Overview - (Voss, Lena) - updated 10.12.26.json';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    /* the client-text drafts answer only after 1.2 s each (a real Claude call takes that long or longer) */
    const real = window.fetch.bind(window); window.__calls = 0;
    window.fetch = (url, opt) => { if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt); window.__calls++; return new Promise(z => setTimeout(() => z({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{"clientText": "You have cover in place."}' }], usage: {} }) }), 1200)); };
    /* Chrome opens the Save window only within a moment of a real click (the test allows 1 s) */
    window.__clickAt = 0; document.addEventListener('click', () => { window.__clickAt = Date.now(); }, true);
    window.__files = {};
    window.__fh = function (name) {
      const h = { kind: 'file', name, async getFile() { return new File([window.__files[h.name] || ''], h.name, { type: 'application/json' }); }, async createWritable() { let buf = ''; return { async write(x) { buf += typeof x === 'string' ? x : await new Response(x).text(); }, async close() { window.__files[h.name] = buf; } }; },
        async remove() { delete window.__files[h.name]; h.gone = true; }, async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; } };
      if (!(name in window.__files)) window.__files[name] = '';
      return h;
    };
    window.showSaveFilePicker = async o => { if (Date.now() - window.__clickAt > 1000) { const e = new Error('Must be handling a user gesture to show a file picker.'); e.name = 'SecurityError'; throw e; } window.__picked = o.suggestedName; return window.__fh(o.suggestedName); };
  });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400);
    /* (E) the Presentation: the gap cover card */
    const E = await p.evaluate(async () => { OV.present.open(); OV.present.go('other'); await new Promise(z => setTimeout(z, 500));
      const sl = document.querySelector('#pSlide'), cards = [...sl.querySelectorAll('.ocard')], card = n => cards.filter(c => (c.querySelector('.oh b') || {}).textContent === n)[0];
      const g = card('Gap cover'), m = card('Medical aid'), say = g ? g.querySelector('.osay') : null, gr = g ? g.getBoundingClientRect() : null, sr = say ? say.getBoundingClientRect() : null;
      const r = { has: !!g, text: g ? g.innerText : '', broker: g ? g.querySelectorAll('[data-bk], .bkt').length : -1, medBroker: m ? m.querySelectorAll('[data-bk]').length : -1, sayIn: !!(gr && sr && sr.height > 4 && sr.top >= gr.top - 1 && sr.bottom <= gr.bottom + 1 && sr.left >= gr.left - 1 && sr.right <= gr.right + 1) };
      OV.present.close(); return r; });
    ok(E.has && /You do not have gap cover\./.test(E.text), '1. (E) the gap cover card says "You do not have gap cover.": ' + E.text.replace(/\n/g, ' | '));
    ok(E.broker === 0 && !/Broker/.test(E.text), '2. (E) and shows no broker line (it showed only "Broker on record not known")');
    ok(E.sayIn, '3. (E) the sentence sits inside the card, visible (layout, rule 34)');
    ok(E.medBroker === 1, '4. (E) the medical aid card the client has keeps its broker line');
    const pdf = await p.evaluate(() => { const d = OV.app.makePdf(); const n = d.getNumberOfPages(); let t = ''; for (let i = 1; i <= n; i++) { d.setPage(i); } return (d.output() || '').length > 0 ? (window.__pdfText = d.output()) : ''; });
    ok(/You do not have gap cover\./.test(pdf), '5. (E) the PDF says it too (rule 17)');
    /* (A) the Studio: the reduced quote's paste box holds ITS line only */
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(400);
    await p.evaluate(() => { if (OV.app.openAll) OV.app.openAll(); }); await p.waitForTimeout(300);
    const A = await p.evaluate(id => { const t = document.querySelector('[data-bre-text="' + id + '"]'); const f = document.querySelector('[data-bre-from="' + id + '"]'); return { v: t ? t.value : null, from: f ? f.textContent : '' }; }, RED);
    ok(A.v === 'Servicing Reduced - CP ' + LV.CP.reduced + ' - Premium R2 100.02pm (HH WOL Value = R3,880.50pm)', '6. (A) the reduced quote\'s box holds its own line only: ' + A.v);
    ok(/From Fw L Voss BR Amended Servicing FNA shortfall reduced quotes needed - 04\.12\.26\.msg \(04\/12\)/.test(A.from), '7. (A) and says which e-mail it came from: ' + A.from);
    const C = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'email.premium').map(x => x.severity + '|' + x.message));
    ok(C.length === 1 && /^amber\|Premium: the BrightRock e-mail .* gives CP 130000002 a premium of R2,100\.02; the quote shows R2,100\.00 \(a difference of R0\.02\)/.test(C[0] || ''), '8. (B) one amber check naming both premiums: ' + (C[0] || 'none'));
    /* (C) a real Save click: the drafts take 1.2 s per cover, the rename is prepared at the click */
    await p.evaluate(() => { localStorage.setItem('wr-fact-find-settings', JSON.stringify({ apiKey: 'test-key-invented' })); localStorage.removeItem('wr-overview-ai'); });
    await p.evaluate(t => { const h = window.__fh('WR Overview - (Voss, Lena) - updated 10.12.26.json'); window.__old = h; OV.app.openText(t, h.name, h); }, STATE); await p.waitForTimeout(400);
    await p.click('#btnSave');
    let done = false; for (let i = 0; i < 80 && !done; i++) { await p.waitForTimeout(500); done = await p.evaluate(() => window.__calls > 0 && /Saved|saved|NOT written/.test((document.querySelector('#toast') || {}).textContent || '') && !/Drafting/.test((document.querySelector('#toast') || {}).textContent || '')); }
    const R = await p.evaluate(() => ({ files: Object.keys(window.__files), name: OV.app.fileName, picked: window.__picked || '', calls: window.__calls, oldGone: !!window.__old.gone, toast: (document.querySelector('#toast') || {}).textContent || '' }));
    const today = await p.evaluate(() => OV.schema.todayDMY()), want = 'WR Overview - (Voss, Lena) - updated ' + today.slice(0, 6).replace(/\//g, '.') + today.slice(8) + '.json';
    ok(R.calls > 0, '9. (C) the client-text drafts ran first (' + R.calls + ' calls, 1.2 s each)');
    ok(R.name === want && R.files.indexOf(want) >= 0, '10. (C) the overview is saved under today\'s name: ' + R.name + ' | files: ' + R.files.join(', '));
    ok(R.oldGone && R.files.indexOf(OLD) < 0, '11. (C) the old name is gone (one file): ' + R.files.join(', ') + ' | ' + R.toast);
    ok(errs.length === 0, '12. no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'the test ran: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
