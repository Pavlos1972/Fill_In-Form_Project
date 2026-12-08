'use strict';
/* Client Overview Studio 3.10.4 / Risk Application 1.9 / Investment Application 1.7 (Paul 08/12 17:18, relayed by the Fix Skills chat, on 3.10.3 with a real joint client). INVENTED client Lena Voss and invented figures only.
   Every test fails on 1e7a4f1 (3.10.3). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check } = OV;
const HF = require(APP + '/js/handover.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const sv = s => calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0];

function debtClient(payer, inst, sinst, tweak) {
  const s = LV.build(OV), d = s.factFind.facts.debts[0];
  d.payer = payer; d.inst = inst; d.sinst = sinst;
  const q = sv(s), l = q.lines.filter(x => x.type === 'debt' && !x.removed)[0];
  if (tweak) tweak(l);
  check.settleAll(s);
  return { s, q, l, d, row: calc.stdTable(q, s).rows.filter(r => r.line === l)[0], probs: check.run(s).problems.filter(p => p.line === l.id) };
}

test('fault 1: every payer shape: Client = no note, Spouse = "Monthly instalment paid by spouse", Joint equal = "50% of instalment paid by spouse", Joint unequal = "<first name> pays R a, spouse pays R b of the instalment"', () => {
  let r = debtClient('', 6200, null); assert.strictEqual(r.row.payNote, '', 'the client pays: no note');
  r = debtClient('Spouse', null, 6200); assert.strictEqual(r.row.payNote, 'Monthly instalment paid by spouse');
  r = debtClient('Joint', 6200, 6200); assert.strictEqual(r.row.payNote, '50% of instalment paid by spouse', 'equal halves: Paul\'s own words');
  r = debtClient('Joint', 6200, 4100);
  const fn = String(r.s.header.fname || '').trim().split(/\s+/)[0];
  assert.ok(fn, 'the fixture has a first name');
  assert.strictEqual(r.row.payNote, fn + ' pays R6,200.00, spouse pays R4,100.00 of the instalment', 'unequal halves name who pays what');
  assert.ok(!/^Spouse pays/.test(r.row.payNote), 'never the 3.9 wording');
});
test('fault 1: the client\'s own half comes from the Fact Find, also when the quote prints another figure (even R0)', () => {
  const r = debtClient('Joint', 6200, 4100, l => { l.life.monthly = 0; });
  assert.match(r.row.payNote, / pays R6,200\.00, spouse pays R4,100\.00 of the instalment$/);
});
test('fault 2: a quote\'s R0 instalment on a debt is NO instalment cover in this quote: shown as printed, an amber line note, never "correct the Fact Find"', () => {
  const r = debtClient('', 6200, null, l => { l.life.monthly = 0; if (l.lsd && typeof l.lsd === 'object') l.lsd.monthly = 0; });
  assert.strictEqual(calc.lineVal(r.l, 'life', 'monthly'), 0, 'the quote\'s R0 stays as it prints (the Fact Find never fills it)');
  const msg = r.probs.map(p => p.message + ' | ' + p.short).join(' ');
  assert.match(msg, /No instalment cover on this debt in this quote \(the Fact Find instalment is R6,200\.00\)/i);
  assert.ok(!/correct the Fact Find|the quote wins/i.test(msg), 'never tells Paul to correct the Fact Find from a quote: ' + msg);
});
test('fault 2: a different instalment is the quote\'s cover, never a fault of the Fact Find', () => {
  const r = debtClient('', 6200, null, l => { l.life.monthly = 3000; });
  const msg = r.probs.map(p => p.message).join(' ');
  assert.match(msg, /the quote covers an instalment of R3,000\.00 on this debt \(the Fact Find instalment is R6,200\.00\)/);
  assert.ok(!/correct the Fact Find|the quote wins/i.test(msg), msg);
});
test('fault 2: a different lump on a debt is the quote\'s cover: no "correct the Fact Find" anywhere in the checks', () => {
  const r = debtClient('', 6200, null, l => { l.life.lump = (l.life.lump || 100000) + 250000; });
  assert.ok(!check.run(r.s).problems.some(p => p.id === 'quote.debts' && /correct the Fact Find|the quote wins/i.test(p.message)));
});
test('fault 2: the same, every payer shape: no debt check ever says "correct the Fact Find"', () => {
  [['', 6200, null], ['Spouse', null, 6200], ['Joint', 6200, 6200], ['Joint', 6200, 4100]].forEach(([p, i, si]) => [0, 3000].forEach(m => {
    const r = debtClient(p, i, si, l => { if (l.life && typeof l.life === 'object') l.life.monthly = m; });
    assert.ok(!check.run(r.s).problems.some(x => x.id === 'quote.debts' && /correct the Fact Find|the quote wins/i.test(x.message)), p + ' ' + m);
  }));
});
test('fault 3: another client\'s unsaved draft is parked under that client, offered only for that client, never thrown away', () => {
  const mem = {}; const win = { localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } } };
  assert.ok(HF.park('wr-short-risk-draft', '{"x":1}', 'file A', { fname: 'Otto', sname: 'Brink' }, win));
  assert.strictEqual(HF.unpark('wr-short-risk-draft', { fname: 'Lena', sname: 'Voss' }, win), null, 'not offered for another client');
  const back = HF.unpark('wr-short-risk-draft', { fname: 'Otto', sname: 'Brink' }, win);
  assert.ok(back && back.text === '{"x":1}' && back.file === 'file A', 'offered for its own client');
  assert.strictEqual(HF.unpark('wr-short-risk-draft', { fname: 'Otto', sname: 'Brink' }, win), null, 'once');
});
test('fault 3: both applications park the draft when opened from a quote, with no question', () => {
  ['sr-ui.js', 'cs-ui.js'].forEach(f => {
    const t = app('js/' + f);
    assert.ok(/HF\.park && HQ && restored/.test(t), f + ': opened from a quote, a draft is parked and the dialog never shows');
    assert.ok(/HF\.unpark\(DRAFT_KEY, HO\.who\)/.test(t), f + ': offered again when that client\'s application opens');
  });
});
test('versions: Studio 3.10.4, Risk Application 1.9, Investment Application 1.7', () => {
  assert.ok(/^3\.10\.[4-9]$/.test(OV.schema.pageVersion));
  assert.strictEqual(require(APP + '/js/sr-schema.js').version, '1.9');
  assert.strictEqual(require(APP + '/js/cs-schema.js').version, '1.7');
});

/* ---------- the Fix Skills chat's test of 95ddf8d: one client's overview in ANOTHER client's folder (invented names) ---------- */
const F = require(APP + '/js/folders.js');
test('own folder: the folders on a file\'s path say whose it is; another client\'s folder is "no", no client folder on the path is "unknown"', () => {
  assert.strictEqual(F.pathClient(['Brink, Otto', '1. Overview', '2026'], 'Voss', 'Lena'), false);
  assert.strictEqual(F.pathClient(['1. ON HOLD', 'Voss, Lena Maria', '1. Overview', '2026'], 'Voss', 'Lena'), true);
  assert.strictEqual(F.pathClient(['Somewhere', 'Else'], 'Voss', 'Lena'), null);
});
test('own folder: the client in round brackets at the end of a file\'s name (overview, Fact Find, application shapes)', () => {
  assert.strictEqual(F.nameClient('WR Overview - (Brink, Otto) - updated 07.12.26.json', 'Voss', 'Lena'), false);
  assert.strictEqual(F.nameClient('WR Overview - (Voss, Lena) - updated 07.12.26.json', 'Voss', 'Lena'), true);
  assert.strictEqual(F.nameClient('Fact Find (Audio to Text) - 01.12.26 - (Otto Brink).json', 'Voss', 'Lena'), false);
  assert.strictEqual(F.nameClient('Fact Find (Audio to Text) - 01.12.26 - (Lena Voss) - updated 08.12.26.json', 'Voss', 'Lena'), true);
  assert.strictEqual(F.nameClient('BR - Personal Application - 08.12.26 - R 2,000.00 p.m. - (L Voss).json', 'Voss', 'Lena'), true);
  assert.strictEqual(F.nameClient('notes.json', 'Voss', 'Lena'), null);
});
test('own folder: all four pages check a remembered file before Save and Save PDF write to it', () => {
  ['ov-ui.js', 'ui.js', 'sr-ui.js', 'cs-ui.js'].forEach(f => {
    const t = app('js/' + f);
    assert.ok(/function saveJson\(forceAs\) \{ return ownGuard\(\)/.test(t) && /function savePdf\(\) \{ return ownGuard\(\)/.test(t) && /FU\.ownedBy\(fileHandle, folderInfo\(\)\)/.test(t), f);
  });
  assert.ok(/FU\.ownedBy\(ffHandle, folderInfo\(\)\)/.test(app('js/ov-ui.js')), 'the overview never writes back into another client\'s Fact Find');
});
