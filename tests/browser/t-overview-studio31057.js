/* Client Overview Studio 3.10.57 (Paul 17/12 09:54, WR Skills Fixes 1): a policy whose cancellation is REQUESTED, not confirmed, stays: the INVENTED client Lee Sample's four policies (invented numbers and
   figures), the Liberty one in a '(Cancelled)' folder with no confirmation: its Studio card shows the red Cancelling badge, the note and the typed 'Fully cancelled by' date box; the PDF and the Presentation print
   'Cancellation in progress - fully cancelled by 31/12/2026'; the policy is counted; the Presentation's tab and page heading read 'Your Risk policies'. A saved file of 3.10.56 that hid it by the folder name gets it back on Load.
   Fails on 3.10.56 (no note, no box, 'Your risk policy'). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs } = OVn;
const BR = '702233445', OM = '23456789', LIB = '55566677788', DISC = '44455566677', LIB_DIR = 'Lib Life - ' + LIB + ' - (Cancelled)';
const FFJ = {
  app: 'wr-fact-find', schema: '6.7.2',
  f: { fname: { v: 'Lee' }, sname: { v: 'Sample' }, dob: { v: '04/05/1979' }, net: { v: 'R 38 000.00' }, gross: { v: 'R 55 000.00' }, date: { v: '01/12/2026' }, has_risk: { v: 'Yes' } },
  l: { risk: [
    { d: { prov: 'BrightRock', spend: 'R 1 800.00', broker: 'Paul K', notes: 'Policy ' + BR } },
    { d: { prov: 'Old Mutual', spend: 'R 650.00', broker: 'Paul K', notes: 'Greenlight ' + OM } },
    { d: { prov: 'Liberty', spend: 'R 420.00', broker: 'Paul K', notes: 'Lifestyle Protector ' + LIB } },
    { d: { prov: 'Discovery', spend: 'R 310.00', broker: 'Paul K', notes: 'Life Plan ' + DISC } }
  ] }
};
const s0 = store.blank(); s0.header.overviewDate = '01/12/2026'; s0.header.meetingDate = '01/12/2026';
store.fillFromFactFind(s0, JSON.stringify(FFJ), 'Fact Find (Audio to Text) - 01.12.26 - (Lee Sample).json');
const items = s0.blocks.policies.items, by = re => items.filter(i => re.test(i.insurer || ''))[0];
[[/brightrock/i, BR, 1800, 2000000], [/old mutual/i, OM, 650, 900000], [/liberty/i, LIB, 420, 700000]].forEach(([re, no, prem, life]) => {
  docs.applyPolicy(s0, by(re), { insurer: by(re).insurer, product: 'Life cover', policyNo: no, premium: prem, lines: [{ type: 'other', label: 'Life cover', life: { lump: life } }] }, 'Policy Schedule - ' + no + ' - 01.02.24.pdf');
});
const disc = by(/discovery/i); disc.removed = true; disc.folderNotLive = { folder: 'Disc Life - ' + DISC + ' - (Cancelled)', status: 'cancelled', letter: 'Disc Cancellation Confirmation - ' + DISC + ' - 20.11.26.pdf', date: '16/12/2026' };
const lib = by(/liberty/i), J = x => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(x));
const s1 = store.fromJSON(J(s0));
const libA = s1.blocks.policies.items.filter(i => /liberty/i.test(i.insurer || ''))[0];
libA.cancelling = { folder: LIB_DIR, request: '', ends: '', fullBy: '31/12/2026' };
const STATE = J(s1);
/* the same client saved by 3.10.56: the Liberty policy hidden by its folder name alone */
const s2 = store.fromJSON(J(s0)); const lib2 = s2.blocks.policies.items.filter(i => /liberty/i.test(i.insurer || ''))[0];
lib2.removed = true; lib2.folderNotLive = { folder: LIB_DIR, status: 'cancelled', letter: '', date: '16/12/2026' };
const OLD = J(s2);
void lib;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const NOTE = 'Cancellation in progress - fully cancelled by 31/12/2026';
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Sample, Lee) - updated 17.12.26.json'), STATE); await p.waitForTimeout(500);
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll && OV.app.openAll(); }); await p.waitForTimeout(500);
    const S = await p.evaluate(() => ({ badge: [...document.querySelectorAll('#main .badge.cancel')].map(x => x.textContent.trim()), note: [...document.querySelectorAll('#main [data-cancelnote]')].map(x => x.textContent.trim()),
      box: [...document.querySelectorAll('#main input')].filter(x => /cancelling\.fullBy$/.test(x.getAttribute('data-p') || x.name || x.id || '')).map(x => x.value),
      n: OV.calc.policies(OV.app.state).length }));
    ok(S.badge.length === 1 && S.badge[0] === 'Cancelling', '1. the Studio: one red Cancelling badge: ' + JSON.stringify(S.badge));
    ok(S.note.length === 1 && S.note[0] === NOTE, '1. the Studio: the note with Paul\u2019s typed date: ' + JSON.stringify(S.note));
    ok(S.box.length === 1 && S.box[0] === '31/12/2026', '1. the Studio: the Fully cancelled by date box: ' + JSON.stringify(S.box));
    const typed = await p.evaluate(async () => { const w = ms => new Promise(z => setTimeout(z, ms)); const i = [...document.querySelectorAll('#main input')].filter(x => /cancelling\.fullBy$/.test(x.getAttribute('data-p') || ''))[0]; if (!i) return null;
      i.focus(); i.value = '15/01/2027'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); await w(400);
      const lib = OV.app.state.blocks.policies.items.filter(x => /liberty/i.test(x.insurer || ''))[0]; const r = { saved: lib.cancelling.fullBy, text: OV.calc.cancelText(lib), label: i.closest('label') ? i.closest('label').textContent.trim() : '' };
      lib.cancelling.fullBy = '31/12/2026'; return r; });
    ok(typed && typed.saved === '15/01/2027' && /- fully cancelled by 15\/01\/2027$/.test(typed.text) && /^Fully cancelled by/.test(typed.label), '1. typing the Fully cancelled by date changes the note: ' + JSON.stringify(typed));
    const ends = await p.evaluate(async () => {          /* the Load reads the folder's cancellation documents: a PDF with an effective date, a request with only a signing date */
      const J = window.jspdf || {}; const mk = (lines) => { const d = new J.jsPDF(); lines.forEach((l, k) => d.text(l, 10, 20 + 10 * k)); return d.output('blob'); };
      const h = (name, blob) => ({ name, handle: { getFile: async () => new File([blob], name) } });
      const g1 = { name: 'Lib Life - 55566677788 - (Cancelled)', cancelling: { files: [h('Lib cancellation letter - 55566677788.pdf', mk(['Policy 55566677788', 'Signed on 12/11/2026', 'The policy will be cancelled with effect from 28 February 2027.']))] } };
      const g2 = { name: 'OM Greenlight - 23456789 - (Cancelled)', cancelling: { files: [h('OM request to cancel - 23456789.pdf', mk(['I request the cancellation of policy 23456789.', 'Date: 12/11/2026', 'Signature']))] } };
      const log = []; await OV.app.cancelEnds([g1, g2], log); return { a: g1.cancelling.ends, b: g2.cancelling.ends, log: log.length }; });
    ok(ends.a === '28/02/2027' && ends.b === '' && ends.log === 1, '1. on Load: the effective date read from the PDF, never a signing date: ' + JSON.stringify(ends));
    ok(S.n === 3, '1. counted: three policies (the confirmed Discovery one not): ' + S.n);
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(PDF.indexOf(NOTE) >= 0, '1. the PDF prints the note under the policy');
    const P = await p.evaluate(async () => { const w = ms => new Promise(z => setTimeout(z, ms)); OV.present.open(); OV.present.go('policies'); await w(500);
      const tab = [...document.querySelectorAll('.ptab')].filter(x => x.getAttribute('data-tab') === 'policies').map(x => x.textContent.trim())[0] || '';
      const head = (document.querySelector('#pSlide .ptitle') || {}).textContent || '', all = window.__allText('#pSlide');
      const row = [...document.querySelectorAll('#pSlide tr[data-act="pol"]')].filter(x => /Liberty|Lib/.test(x.textContent))[0]; let one = '';
      if (row) { row.click(); await w(400); one = window.__allText('#pSlide'); }
      OV.present.close(); return { tab, head, all, one }; });
    ok(P.tab === 'Your Risk policies' && P.head.trim() === 'Your Risk policies', '2. the Presentation\u2019s tab and page heading: ' + JSON.stringify([P.tab, P.head]));
    ok(P.all.indexOf(NOTE) >= 0, '1. the Presentation: the note on the policy\u2019s row');
    ok(P.one.indexOf(NOTE) >= 0, '1. the Presentation: the note on the policy\u2019s own tab');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Sample, Lee) - updated 16.12.26.json'), OLD); await p.waitForTimeout(500);
    const back = await p.evaluate(() => { const st = OV.app.state, out = OV.docs.cancelBack(st); OV.check.settleAll && OV.check.settleAll(st); return { n: out.length, shown: OV.calc.policies(st).length, chk: OV.check.run(st).problems.filter(x => x.id === 'guard.cancelback').length }; });
    ok(back.n === 1 && back.shown === 3 && back.chk === 1, '1. a 3.10.56 file: the Liberty policy back on Load, counted, one Checks line: ' + JSON.stringify(back));
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
