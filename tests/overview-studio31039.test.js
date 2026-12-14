'use strict';
/* Client Overview Studio 3.10.39 (with Fact Find 6.7; Paul 14/12): F12, the current BrightRock policy's severe illness ("cover that you can recover from") and its ACI reach the Fact Find on Save, so the dread disease quote
   is no longer the R 500 000.00 default; F11, a Benefit change quote asked for in the Fact Find counts as asked (Straight increase / Servicing change). INVENTED clients and figures only. Each test fails on 3.10.38. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store } = OV;
const LV = require('./fixtures/lena-voss.js');
const lena = () => LV.build(OV, JSON.parse(JSON.stringify(LV.FF)));
/* the fixture's own BrightRock policy, its severe illness set to an invented R 640 250.00 and its ACI to 10% */
const withBR = s => { const p = calc.active(s.blocks.policies.items).find(x => calc.isBR(x)); p.aci = 10; let done = false; (p.lines || []).forEach(l => { if (!done && l.sev && typeof l.sev === 'object' && calc.isNum(l.sev.lump) && l.sev.lump > 0) { l.sev.lump = 640250; done = true; } else if (l.sev && typeof l.sev === 'object' && calc.isNum(l.sev.lump)) l.sev.lump = 0; }); assert.ok(done); return s; };

test('F12: Save writes the BrightRock policy\'s severe illness and ACI into the Fact Find\'s empty policy boxes, and the dread cover quoted follows', () => {
  const s = withBR(lena());
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f = ff.f || {}; ff.f.dd_cover = { v: 'R 500 000.00', st: 'preset' }; delete ff.f.br_dd_cover; delete ff.f.br_aci;
  const wb = store.ffWriteBack(s, JSON.stringify(ff), '14/12/2026'), j = JSON.parse(wb.text);
  assert.strictEqual(j.f.br_dd_cover.v, 'R 640 250.00'); assert.strictEqual(j.f.br_dd_cover.st, 'verify');
  assert.strictEqual(j.f.br_aci.v, '10%');
  assert.strictEqual(j.f.dd_cover.v, 'R 640 250.00');
});
test('F12: a different figure already in the Fact Find is a clash, never written over', () => {
  const s = withBR(lena());
  const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f = ff.f || {}; ff.f.br_dd_cover = { v: 'R 600 000.00', st: 'confirmed' };
  const wb = store.ffWriteBack(s, JSON.stringify(ff), '14/12/2026'), j = JSON.parse(wb.text || JSON.stringify(ff));
  assert.strictEqual(j.f.br_dd_cover.v, 'R 600 000.00');
  assert.ok((wb.clashes || []).some(c => c.key === 'f:br_dd_cover'));
});

test('F11: a Fact Find Benefit change quote counts as asked: Servicing = straight increase, or a change when anything is removed; New Business = FNA (BrightRock) or comparative (standard)', () => {
  const ff = (f, l) => ({ app: 'wr-fact-find', schema: '6.7', f: Object.fromEntries(Object.entries(Object.assign({ fname: 'Nomsa', sname: 'Tau' }, f)).map(([k, v]) => [k, { v: v, st: 'confirmed' }])), l: l || {} });
  const blocks = j => store.factsFrom(j).asked.blocks;
  const up = blocks(ff({ bf_chg_req: 'Request a quote', bf_chg_type: 'Servicing' }, { bfchg: [{ d: { ben: 'Life cover', chg: 'Increase to', amt: 'R 2 000 000.00' } }] }));
  assert.ok(up.svIncrease && !up.svChange && !up.reduced && !up.svReduced);
  const rm = blocks(ff({ bf_chg_req: 'Request a quote', bf_chg_type: 'Servicing' }, { bfchg: [{ d: { ben: 'Lump sum disability', chg: 'Remove' } }] }));
  assert.ok(rm.svChange && !rm.svIncrease);
  assert.ok(blocks(ff({ bf_chg_req: 'Request a quote', bf_chg_type: 'New Business' })).fna);
  assert.ok(blocks(ff({ chg_req: 'Request a quote', chg_type: 'New Business', chg_ins: 'Old Mutual' })).comparative);
  assert.ok(blocks(ff({ chg_req: 'Request a quote', chg_type: 'Servicing' }, { chgq: [{ d: { ben: 'Severe illness', chg: 'Add' } }] })).svIncrease);
});
