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
  assert.ok(['3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  const html = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-ui', 'ov-docs', 'folders'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261214h') >= 0 || html.indexOf('js/' + f + '.js?v=20261215a') >= 0 || html.indexOf('js/' + f + '.js?v=20261215b') >= 0 || html.indexOf('js/' + f + '.js?v=20261215c') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0))))))))) || (html.indexOf('js/' + f + '.js?v=20261215e') >= 0 || html.indexOf('js/' + f + '.js?v=20261215f') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)))))))))) || html.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
  ['index.html', 'capture-sheet.html', 'short-risk.html'].forEach(p => assert.ok((src(p).indexOf('js/folders.js?v=20261214h') >= 0 || src(p).indexOf('js/folders.js?v=20261216c') >= 0 || (src(p).indexOf('js/folders.js?v=20261217a') >= 0 || src(p).indexOf('js/folders.js?v=20261219a') >= 0)), p));
  assert.ok('folderNums' in store.blank().header);
});

/* ---------- ADDED (Paul's rule 15/12 07:22, relayed by the Fix Skills chat): every quote of this review in the folder is shown; one no longer in the folder is removed on Load ---------- */
function twoOnPolicy(kind, block) {
  const s = LV.build(OV), pol = s.blocks.policies.items[0];
  const mk = (no, date, prem, d2) => { const q = store.addQuote(s, kind); Object.assign(q, { insurer: 'BrightRock', number: no, premium: prem, date, onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo }, src: { kind: 'quote', file: 'BR Serv Quote - ' + no + ' - ' + d2 + ' - (L Voss).pdf' }, lines: clone(LV.quoteLines()).map(l => store.newLine(l.type, l)) }); return q; };
  return { s, a: mk('130000771', '17/11/2026', 2000, '17.11.26'), b: mk('130000772', '18/11/2026', 2500, '18.11.26'), block };
}
test('3.10.45 (Paul 15/12): two straight increase quotes on one policy of this review (17/11 R2,000.00 and 18/11 R2,500.00) are both shown; also two servicing reduced quotes; an earlier review\'s quote stays out', () => {
  const t = twoOnPolicy('svincrease', 'svIncrease');
  const nums = calc.shownQuotes(t.s, 'svIncrease').map(q => q.number);
  assert.ok(nums.indexOf('130000771') >= 0 && nums.indexOf('130000772') >= 0, nums.join(','));
  assert.notStrictEqual(calc.quoteRole(t.s, t.a).role, 'history');
  const r = twoOnPolicy('svreduced', 'svReduced'), rn = calc.shownQuotes(r.s, 'svReduced').map(q => q.number);
  assert.ok(rn.indexOf('130000771') >= 0 && rn.indexOf('130000772') >= 0);
  const old = store.addQuote(t.s, 'svincrease'); Object.assign(old, { insurer: 'BrightRock', number: '120000779', premium: 1900, date: '15/11/2024', onPolicy: clone(t.a.onPolicy) });
  assert.ok(calc.shownQuotes(t.s, 'svIncrease').indexOf(old) < 0, 'an earlier review\'s quote is History');
});
test('3.10.45 (Paul 15/12): on Load every quote of the newest year is ticked, not only the newest date (servicing and new business); an FNA and a goal report keep the newest', () => {
  const folder = 'br personal covers - 700700001';
  const a = { id: 'a', kind: 'svIncrease', sub: folder, y: 2026, fy: 2026, ex: 20261117, no: '130000771' }, b = { id: 'b', kind: 'svIncrease', sub: folder, y: 2026, fy: 2026, ex: 20261118, no: '130000772' };
  assert.strictEqual(folders.ageQuotes([a, b]).size, 0);
  const f1 = { id: 'f1', kind: 'fna', sub: '', y: 0, fy: 0, ex: 20261117, no: '130000773' }, f2 = { id: 'f2', kind: 'fna', sub: '', y: 0, fy: 0, ex: 20261118, no: '130000774' };
  assert.ok(folders.ageQuotes([f1, f2]).has('f1'), 'the FNA keeps the newest (Needs & shortfall is worked from one FNA)');
  const o = { id: 'o', kind: 'svIncrease', sub: folder, y: 2025, fy: 2025, ex: 20251118, no: '130000775' };
  assert.ok(folders.ageQuotes([a, b, o]).has('o'), 'an older year is still not ticked');
  const g1 = { id: 'g1', kind: 'goals', sub: 'rgar', y: 0, fy: 0, ex: 20261117, no: '' }, g2 = { id: 'g2', kind: 'goals', sub: 'rgar', y: 0, fy: 0, ex: 20261118, no: '' };
  assert.ok(folders.ageQuotes([g1, g2]).has('g1'), 'a goal report keeps the newest');
});
test('3.10.45 (Paul 15/12): a quote saved earlier whose file is no longer in the client\'s folder is removed on Load (kept in the file), with a Checks line; not on a search that did not finish', () => {
  const t = twoOnPolicy('svincrease', 'svIncrease'), here = { [t.a.src.file]: true };
  docs.goneQuotes(t.s, here, { full: false });
  assert.strictEqual(t.b.removed, false, 'a search that did not finish removes nothing');
  const out = docs.goneQuotes(t.s, here, { full: true });
  assert.strictEqual(t.b.removed, true, 'the 18/11 quote whose file is gone (no newer quote replaces it)'); assert.strictEqual(t.a.removed, false);
  assert.ok(t.s.blocks.svIncrease.quotes.indexOf(t.b) >= 0, 'kept in the file');
  assert.ok(out.some(x => x.msg.indexOf(t.b.src.file) >= 0));
  assert.ok(check.run(t.s).problems.some(p => p.id === 'guard.gonequote' && p.message.indexOf(t.b.src.file) >= 0), 'the Checks line');
  assert.ok(/D\.goneQuotes\(state, here, \{ full: /.test(src('js/ov-ui.js')));
});
