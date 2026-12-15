'use strict';
/* Client Overview Studio 3.10.45 (the Fix Skills chat, Paul's yes 15/12, after its real-folder retest of 3.10.44): (1) a Fact Find personal risk row that is a claim payment (e.g. Liberty 'Income Disability Payment', no number) is
   never drawn as a policy waiting for its schedule: one Checks line instead; the claim payment file is never ticked on Load and is labelled 'claim payment, not a policy'; (2) a policy number read with a digit dropped takes the number
   its own file name and its policy folder's name agree on, also when a saved file opens, with one Checks line naming both. Every client, number and amount is INVENTED (Lena Voss of tests/fixtures/lena-voss.js). Each test fails on 3.10.44. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {} };
global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js')), check = require(path.join(APP, 'js/ov-check.js'));
const folders = require(path.join(APP, 'js/folders.js'));
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs };
const clone = o => JSON.parse(JSON.stringify(o));
const ffWith = edit => { const f = clone(LV.FF); edit(f); return f; };
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const CLAIM = 'Lib Income Disability Payment - 55500011 - 01.11.26 - (L Voss).pdf';
const liberty = s => s.blocks.policies.items.filter(i => /liberty/i.test(i.insurer || ''));
const reopen = s => store.fromJSON(store.toJSON ? store.toJSON(s) : JSON.stringify(s));

test('3.10.45 (1): a Fact Find row Liberty "Income Disability Payment" (no number) is not drawn as a policy waiting for its schedule; one Checks line; the same after Save and open', () => {
  const s = LV.build(OV, ffWith(f => { f.l.risk.push({ d: { prov: 'Liberty', spend: 'R 0.00', broker: 'Another broker', notes: 'Income Disability Payment' } }); }));
  store.dedupeQuotes(s);
  assert.equal(calc.active(s.blocks.policies.items).filter(i => /liberty/i.test(i.insurer || '')).length, 0, 'not a current policy');
  const it = liberty(s)[0]; assert.ok(it && it.removed === true && it.claimRow === '', 'kept in the file, removed');
  const line = (s.guardFix || []).filter(x => x.kind === 'claimrow');
  assert.equal(line.length, 1); assert.ok(/listed in the Fact Find as a policy; it is a claim payment, not a policy/.test(line[0].text), line[0].text);
  assert.ok(check.run(s).problems.some(p => p.id === 'guard.claimrow'), 'in Checks');
  const o = reopen(s);
  assert.equal(calc.active(o.blocks.policies.items).filter(i => /liberty/i.test(i.insurer || '')).length, 0);
  assert.equal((o.guardFix || []).filter(x => x.kind === 'claimrow').length, 1, 'said again when the file opens');
});

test('3.10.45 (1): a Liberty row with no words is the claim payment once the Load lists a Liberty claim payment file; a BrightRock row and a "no claims" Liberty row elsewhere stay', () => {
  const s = LV.build(OV, ffWith(f => { f.l.risk.push({ d: { prov: 'Liberty', spend: 'R 0.00', broker: 'Another broker' } }); }));
  store.dedupeQuotes(s);
  assert.equal(calc.active(liberty(s)).length, 1, 'before the Load listed the file: still waiting');
  store.noteClaimFiles(s, [{ file: CLAIM, ins: 'Liberty' }]);
  store.dedupeQuotes(s);
  assert.equal(calc.active(liberty(s)).length, 0);
  assert.equal(liberty(s)[0].claimRow, CLAIM);
  assert.ok((s.guardFix || []).some(x => x.kind === 'claimrow' && x.text.indexOf(CLAIM) >= 0), 'the file is named');
  assert.ok(calc.active(s.blocks.policies.items).some(i => /brightrock/i.test(i.insurer)), 'the BrightRock policy stays');
  const g = LV.build(OV, ffWith(f => { f.l.risk.push({ d: { prov: 'Liberty', spend: 'R 610.00', broker: 'Another broker', notes: 'Lifestyle Protector, no claims' } }); f.l.risk.push({ d: { prov: 'Liberty', spend: 'R 0.00', broker: 'Another broker', notes: 'ICB payment' } }); }));
  store.noteClaimFiles(g, [{ file: CLAIM, ins: 'Liberty' }]);
  store.dedupeQuotes(g);
  const live = calc.active(liberty(g));
  assert.equal(live.length, 1, 'only the claim row goes'); assert.ok(!live[0].claimRow);
});

test('3.10.45 (1): the claim payment file is never the policy folder’s newest schedule, never ticked, labelled "claim payment, not a policy"', () => {
  assert.equal(calc.claimPaper(CLAIM.replace(/\.pdf$/, '')), true);
  assert.equal(calc.claimPaper('BR CMPO - 700100200'), false, 'a pay-out guide is not one');
  assert.equal(folders.payPaper(CLAIM), true);
  const ps = { name: 'Lib PS - 55500011 - 01.03.25 - (L Voss).pdf', rel: [], role: 'schedule' }, cl = { name: CLAIM, rel: [], role: 'schedule' };
  assert.equal(folders.newestOf([cl, ps]).file, ps, 'the schedule, not the newer claim payment');
  assert.equal(folders.insurerOf('Lib ICB Payments - 1'), 'liberty');
  const ui = src('js/ov-ui.js');
  assert.ok(/if \(payFile\(f\.name\)\) return false;/.test(ui), 'never ticked');
  assert.ok(/PAY_LABEL = 'claim payment, not a policy'/.test(ui), 'the label');
  assert.ok(/!o\.block && payFile\(file\.name\)/.test(ui), 'never asked "What are these documents?"');
  assert.ok(/store\.noteClaimFiles\(state, res\.files/.test(ui), 'the Load tells the rows');
});

function digitDropped() {
  const s = LV.build(OV);
  const pol = s.blocks.policies.items[0], full = pol.policyNo;
  pol.policyNo = full.slice(0, -1); pol.src = Object.assign({}, pol.src, { kind: 'schedule', file: 'BR Cover Summary - ' + full + ' - 01.11.26 - (L Voss).pdf' });
  s.header.folderNums = { date: '01/12/2026', file: 'policy folder names', list: [{ who: 'BrightRock', product: 'Personal Covers', no: full }] };
  return { s, full, short: pol.policyNo };
}
test('3.10.45 (2): a saved policy number with a digit dropped takes the number its file name and its policy folder agree on when the file opens; one Checks line names both', () => {
  const { s, full, short } = digitDropped();
  const o = reopen(s), pol = o.blocks.policies.items[0];
  assert.equal(pol.policyNo, full);
  const p = check.run(o).problems.filter(x => x.id === 'number.fixed');
  assert.equal(p.length, 1); assert.ok(p[0].message.indexOf(short) >= 0 && p[0].message.indexOf(full) >= 0 && /file name/.test(p[0].message) && /policy folder/.test(p[0].message), p[0].message);
});
test('3.10.45 (2): guards: a typed number stays; a file name the folder does not agree with changes nothing', () => {
  const a = digitDropped(); a.s.blocks.policies.items[0].typed = { policyNo: true };
  assert.equal(reopen(a.s).blocks.policies.items[0].policyNo, a.short);
  const b = digitDropped(); b.s.header.folderNums.list[0].no = '700999999';
  assert.equal(reopen(b.s).blocks.policies.items[0].policyNo, b.short);
});

test('3.10.45: the version and the tags (folders.js on every page that loads it); header.folderNums is kept when a file opens', () => {
  assert.equal(schema.PAGE_VERSION || schema.pageVersion, '3.10.45');
  const html = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-ui', 'folders'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261214h') >= 0, f));
  ['index.html', 'capture-sheet.html', 'short-risk.html'].forEach(p => assert.ok(src(p).indexOf('js/folders.js?v=20261214h') >= 0, p));
  assert.ok('folderNums' in store.blank().header);
});
