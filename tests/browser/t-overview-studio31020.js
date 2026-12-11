/* Client Overview Studio 3.10.20 (WR Skills Fixes 1): internal check text never reaches the Presentation, on the real page. Every Presentation page, every sub-tab and every chip is opened (two clicks deep) for four
   INVENTED clients (tests/fixtures), one of them with all five internal checks raised (no Capital Legacy schedule, a quote without its pay-out guide, an endowment among the risk policies, an FNA that does not balance,
   a passed PayBack date); no check message, nor any long part of one, is on any view; no amber or red check element is drawn (rule 34: what is on screen is read, and where the Medical aid page ends is measured).
   The Studio still shows them (Checks panel; the Capital Legacy line under the Will). Fails on 71f08ce (3.10.19). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], path = require('path');
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const T = path.join(__dirname, '..');
global.FF = { util: require(dir + '/js/util.js') };
const OV = { schema: require(dir + '/js/ov-schema.js'), calc: require(dir + '/js/ov-calc.js'), store: require(dir + '/js/ov-store.js'), docs: require(dir + '/js/ov-docs.js'), check: require(dir + '/js/ov-check.js') };
const DM = require(T + '/fixtures/daniel-marsh.js'), LV = require(T + '/fixtures/lena-voss.js'), LVB = require(T + '/fixtures/lena-voss-biz.js');
const all = () => {
  const s = DM.build(OV);
  s.blocks.policies.items.push({ id: 'e20', ffKey: null, notInFF: true, wr: null, insurer: 'Example Life', product: 'Example Endowment', policyNo: '7000000020', doc: '01/03/2015', broker: '', premium: 500, aci: null, abi: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL - 7000000020.pdf' }, removed: false });
  const pol = OV.calc.riskItems(s).filter(p => p.id !== 'e20')[0]; pol.payback = { paid: 1000, nextDue: '01/06/2020', nextAmount: 2500 };
  const hh = s.blocks.fna.quotes[0].lines.filter(l => l.type === 'household')[0]; hh.life.monthly = (hh.life.monthly || 0) + 1000;
  return s;
};
const STATES = { 'all five': all(), Daniel: DM.build(OV), Lena: LV.build(OV), 'Lena (business)': LVB.build(OV) };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); await require('./answer-type.js')(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  for (const name of Object.keys(STATES)) {
    const r = await p.evaluate(async (s) => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      if (OV.present.isOpen) OV.present.close();
      OV.app.setState(s); OV.check.settleAll && OV.check.settleAll(OV.app.state); OV.app.redraw(); OV.app.go('other'); await wait(150);
      const msgs = OV.check.run(OV.app.state, { ran: true }).problems, studioLeg = !!document.querySelector('#main .legmiss');
      document.querySelector('#btnPresent').click(); await wait(250);
      const views = [], els = [], ACTS = ['sub', 'nsub', 'q', 'pcmp', 'pol', 'polall', 'poltab', 'psub', 'svgo', 'tview', 'pil'], BAD = '.amberline, .legmiss, .invrisk, .ownchip.amb';
      const btns = () => [...document.querySelectorAll('#pres [data-act]')].filter(x => ACTS.includes(x.dataset.act));
      const snap = w => { const el = document.querySelector('#pSlide'); views.push([w, el ? el.innerText : '']); if (el) [...el.querySelectorAll(BAD)].filter(x => x.getClientRects().length).forEach(x => els.push(w + ': ' + x.className + ' ' + x.innerText.slice(0, 60))); };
      let otherEnd = null;
      for (const tab of OV.pres.ORDER) {
        OV.present.go('map'); OV.present.go(tab); await wait(30); snap(tab);
        if (tab === 'other' && OV.present.ps.tab === 'other') { const sl = document.querySelector('#pSlide'), oc = sl.querySelector('.ocards'), below = oc ? [...sl.querySelectorAll('p')].filter(x => x.getClientRects().length && x.getBoundingClientRect().top >= oc.getBoundingClientRect().bottom - 1 && !x.closest('.ocards') && !x.closest('.legv, .legacy, .plegacy')) : []; otherEnd = { cards: !!oc, below: below.map(x => x.className + ': ' + x.innerText.slice(0, 80)) }; }
        const n = btns().length;
        for (let i = 0; i < n; i++) {
          OV.present.go('map'); OV.present.go(tab); await wait(15); const x = btns()[i]; if (!x) continue; x.click(); await wait(25); snap(tab + '>' + i);
          const m = Math.min(btns().length, 14); for (let j = 0; j < m; j++) { const y = btns()[j]; if (!y) continue; y.click(); await wait(15); snap(tab + '>' + i + '>' + j); }
        }
      }
      const parts = m => { m = String(m).replace(/\.$/, ''); const o = [m]; m.split(/: |; | - |\. /).forEach(f => { f = f.trim().replace(/\.$/, ''); if (f.length >= 28) o.push(f); }); return o; };
      const leaks = []; msgs.filter(pr => pr.id !== 'balance').forEach(pr => {          /* the FNA balance sentence is KEPT: the content standard lists it (Paul to say) */ const v = views.filter(([, t]) => parts(pr.message).some(f => t.indexOf(f) >= 0)); if (v.length) leaks.push(pr.id + ' @ ' + v.slice(0, 3).map(x => x[0]).join(',')); });
      const subs = (OV.present.go('map'), OV.present.go('svChange'), [...document.querySelectorAll('#pres .psub')].map(x => x.textContent));
      OV.present.close();
      return { ids: msgs.map(x => x.id), views: views.length, leaks, els: [...new Set(els)].slice(0, 6), studioLeg, otherEnd, subs };
    }, STATES[name]);
    ok(r.views > 100 && r.leaks.length === 0, name + ': no check message on any of ' + r.views + ' Presentation views (' + r.ids.length + ' checks): ' + r.leaks.join(' | '));
    ok(r.els.length === 0, name + ': no amber or red check element drawn on the Presentation: ' + r.els.join(' | '));
    if (name === 'all five') {
      ok(['legacy.missing', 'gaps', 'risk.invest', 'balance', 'payback.due'].every(id => r.ids.includes(id)), name + ': the Studio keeps all five in Checks: ' + r.ids.join(', '));
      ok(r.studioLeg, name + ': the Studio still shows the Capital Legacy line under the Will');
      ok(r.otherEnd && r.otherEnd.cards && r.otherEnd.below.length === 0, name + ': the Medical aid, will & short-term page ends with its cards: no line under them (measured): ' + JSON.stringify(r.otherEnd));
    }
    if (name === 'Daniel') ok(!r.subs.some(x => /change moment pay-out/.test(x)), name + ': a quote without its pay-out guide has no pay-out sub-tab (it only said "not on file"): ' + r.subs.join(' | '));
  }
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
