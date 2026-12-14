'use strict';
/* Client Overview Studio 3.10.38 (Paul's word 14/12 08:41, relayed by the Fix Skills chat; an URGENT WRONG-data fix): the newest Astute report listed two old risk policies whose status said "Lapsed" and "Cancelled - Customer
   Cancelled new business ap" (its benefit line "CANCELED"); the Studio added both as current personal risk policies and Save wrote both into the Fact Find. Now: (1) a status saying Lapsed, Cancelled / Canceled, Not taken up,
   Surrendered, Matured, Claimed, Transferred out, Declined or Withdrawn is NOT LIVE: never added, listed as "Not used" with the reason; (2) Paid-up is live with no premium, a blank status is live; (3) an item already saved that
   the newest Astute shows as not live is removed on Load with a Checks line naming the Astute date and status; (4) the Fact Find write-back never adds a row for it; (5) a document of its own dated after the Astute wins.
   INVENTED clients, insurers, numbers and figures only. Every test fails on the released 3.10.37 (OV_APP=<dir>/app), except the one marked guard. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const lena = () => LV.build(OV, JSON.parse(JSON.stringify(LV.FF)));
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);
const pols = (s, ins) => calc.active(s.blocks.policies.items).filter(i => i.insurer === ins);

const AST = () => ({ reportDate: '01/12/2026', investments: [], group: [], policies: [
  { insurer: 'Harrowgate Life', product: 'Harrowgate Life Plan', policyNo: '40112233', status: 'Lapsed', premium: 380, life: 600000, page: 2 },
  { insurer: 'Penmore Life', product: 'Penmore Cover', policyNo: '55001122', status: 'Cancelled - Customer Cancelled new business ap | CANCELED', premium: 290, life: 450000, page: 3 },
  { insurer: 'Quillon Assurance', product: 'Quillon Endowment Cover', policyNo: '66001133', status: 'Paid-up', premium: 0, life: 120000, page: 4 },
  { insurer: 'Ravensby Life', product: 'Ravensby Term', policyNo: '77001144', status: null, premium: 510, life: 900000, page: 5 }
] });

test('(1) a Lapsed and a Cancelled ("Cancelled - Customer Cancelled new business ap", benefit line CANCELED) Astute policy are never added; the Load says "Not used" with the Astute date and status', () => {
  const s = lena(), a = docs.applyAstute(s, AST(), 'Astute report - 01.12.26.pdf');
  assert.strictEqual(pols(s, 'Harrowgate Life').length, 0, 'Lapsed: not added');
  assert.strictEqual(pols(s, 'Penmore Life').length, 0, 'Cancelled: not added');
  const nl = a.policies.notLive.join(' | ');
  assert.match(nl, /Harrowgate Life 40112233 \(Astute 01\/12\/2026: Lapsed\)/);
  assert.match(nl, /Penmore Life 55001122 \(Astute 01\/12\/2026: Cancelled - Customer Cancelled new business ap\)/);
  assert.match(app('js/ov-ui.js'), /Not used \(not live on this report\): /);
  for (const st of ['Not taken up', 'NTU', 'Surrendered', 'Matured', 'Claimed', 'Paid out', 'Transferred out', 'Declined', 'Withdrawn', 'Canceled', ' | CANCELED']) assert.ok(calc.notLive(st), st);
});

test('(2) Paid-up is live (added, no premium, one Checks line); a blank status is live as before', () => {
  const s = lena(); docs.applyAstute(s, AST(), 'Astute report - 01.12.26.pdf');
  const q = pols(s, 'Quillon Assurance')[0], r = pols(s, 'Ravensby Life')[0];
  assert.ok(q, 'Paid-up: added'); assert.ok(!calc.isNum(q.premium) || q.premium === 0, 'no premium');
  assert.ok(r && r.premium === 510, 'blank status: live');
  assert.ok(ids(s, 'guard.paidup').some(p => /Paid-up \(Astute 01\/12\/2026\) - no premium/.test(p.message)));
  assert.strictEqual(calc.notLive('Active | CANCELED'), null, 'one cancelled benefit of an Active policy leaves it live');
});

test('(3) a policy already in a saved overview that the newest Astute shows as Lapsed is removed on Load, with a Checks line naming the date and status; it stays removed when the file is opened again', () => {
  const s = lena();
  store.addItem(s, 'policies', { id: 'p-old', insurer: 'Harrowgate Life', product: 'Harrowgate Life Plan', policyNo: '40112233', premium: 380, removed: false, st: 'verify', by: 'page', src: { kind: 'astute', date: '01/06/2026', file: 'Astute report - 01.06.26.pdf' }, lines: [] });
  docs.applyAstute(s, AST(), 'Astute report - 01.12.26.pdf');
  assert.strictEqual(pols(s, 'Harrowgate Life').length, 0, 'not shown');
  const it = s.blocks.policies.items.filter(i => i.id === 'p-old')[0]; assert.ok(it && it.removed, 'kept in the file, marked removed');
  assert.ok(ids(s, 'guard.notlive').some(p => /Astute 01\/12\/2026: Lapsed - not a current policy/.test(p.message)));
  const back = store.fromJSON(store.toJSON(s)); assert.strictEqual(pols(back, 'Harrowgate Life').length, 0);
});

test('(4) the Fact Find write-back adds no row for a not-live policy; a row it already has is not deleted but gets ONE "Not live per Astute" line', () => {
  const s = lena(); docs.applyAstute(s, AST(), 'Astute report - 01.12.26.pdf');
  const wb = store.ffWriteBack(s, JSON.stringify(LV.FF), '14/12/2026'), j = JSON.parse(wb.text || JSON.stringify(LV.FF));
  const provs = (j.l.risk || []).map(r => r.d && r.d.prov);
  assert.ok(!provs.includes('Harrowgate Life') && !provs.includes('Penmore Life'), JSON.stringify(provs));
  assert.ok(provs.includes('Ravensby Life'), 'a live one is still written');
  const s2 = lena(), ff = JSON.parse(JSON.stringify(LV.FF)); ff.l.risk = (ff.l.risk || []).concat([{ d: { prov: 'Harrowgate Life', spend: '380', broker: '', notes: 'policy number 40112233' }, st: 'verify' }]);
  const s3 = LV.build(OV, ff), h = pols(s3, 'Harrowgate Life')[0]; assert.ok(h && h.ffKey, 'the Fact Find row made an item'); h.policyNo = '40112233';
  docs.applyAstute(s3, AST(), 'Astute report - 01.12.26.pdf');
  const j3 = JSON.parse(store.ffWriteBack(s3, JSON.stringify(ff), '14/12/2026').text || JSON.stringify(ff)), row = (j3.l.risk || []).filter(r => r.d && r.d.prov === 'Harrowgate Life');
  assert.strictEqual(row.length, 1, 'never deleted'); assert.match(String(row[0].d.notes), /Not live per Astute 01\/12\/2026: Lapsed - remove this row/);
  void s2;
});

test('(5, guard) a schedule of its own dated AFTER the Astute that shows the policy wins: it stays', () => {
  const s = lena();
  store.addItem(s, 'policies', { id: 'p-sch', insurer: 'Harrowgate Life', product: 'Harrowgate Life Plan', policyNo: '40112233', premium: 380, removed: false, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'Harrowgate PS - 40112233 - 05.12.26.pdf', docDate: '05/12/2026' }, lines: [] });
  docs.applyAstute(s, AST(), 'Astute report - 01.12.26.pdf');
  assert.strictEqual(pols(s, 'Harrowgate Life').length, 1);
});

test('(1) a Lapsed investment or fund on the Astute is not shown, and gives no new Fact Find row; the reader asks for each policy’s and benefit’s printed status', () => {
  const s = lena(); s.blocks.investments.items = [];
  const a = docs.applyAstute(s, { reportDate: '01/12/2026', investments: [{ provider: 'Tollan Invest', product: 'Tollan Unit Trust', policyNo: 'TI-5500', status: 'Surrendered', gross: 12000, page: 6 }], policies: [], group: [] }, 'Astute report - 01.12.26.pdf');
  assert.strictEqual(calc.shownInvestments(s).length, 0); assert.match(a.notLive.join(' '), /Tollan Invest TI-5500 \(Astute 01\/12\/2026: Surrendered\)/);
  const src = app('js/ov-docs.js'); assert.match(src, /astuteLive: '3\.10\.38'/); assert.match(src, /"status": "Studio 3\.10\.38: the status of THIS policy exactly as printed/);
});
