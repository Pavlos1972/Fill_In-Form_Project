'use strict';
/* Client Overview Studio 3.10.35 (the Fix Skills chat 13/12, real test of 3.10.34: item 5 did not work; WRONG data), invented data only:
   a policy folder "BR Personal Covers - <n>\Servicing\<Surname>, <Name> - (Review '25)\Comparative Quotes" holds BrightRock's review proposals named
   "BrightRock - <Name> <Surname>'s Cover Proposal - reference <CP>" (en dashes, curly or straight apostrophe, no FNA word, no date) and their change moment pay-out guides;
   "Quotes (Accepted)" holds the accepted one with underscores. They were "comparative quotes" of an earlier review (never ticked) and the 2024 Inception FNA became the Servicing FNA.
   Now: each proposal is a servicing FNA by its name (its own pages may make it reduced or shortfall), listed and ticked with its guide; the Accepted copy marks THAT quote accepted;
   the Inception FNA is History. Fails on 3.10.34 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const FO = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const clone = x => JSON.parse(JSON.stringify(x));

const EN = '–', CURLY = '’';
const POL = 'BR Personal Covers - 700800001';
const REV = POL + " \\ Servicing \\ Voss, Lena - (Review '25)";
const prop = (cp, ap, dash) => 'BrightRock ' + dash + ' Lena Voss' + ap + 's Cover Proposal ' + dash + ' reference ' + cp + '.pdf';
const guide = (cp, ap, dash) => 'BrightRock ' + dash + ' Lena Voss' + ap + 's change moment pay-out guide (proposal) ' + dash + ' Cover Proposal number ' + cp + '.pdf';
const ACC = "BrightRock_-_Lena_Voss's_Cover_Proposal_-_reference_130000502.pdf";
const INC = 'BrightRock - reference 130000100 FNA - R 1 234.00 p.m..pdf';

class Fh { constructor(n) { this.kind = 'file'; this.name = n; } }
class Dh { constructor(n) { this.kind = 'directory'; this.name = n; this.kids = new Map(); }
  async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
  add(n) { this.kids.set(n, new Fh(n)); }
  async *entries() { for (const [n, k] of this.kids) yield [n, k]; } async *values() { for (const k of this.kids.values()) yield k; } }
async function client() {
  const c = new Dh('Voss, Lena'), pol = await c.getDirectoryHandle(POL, { create: true });
  (await (await pol.getDirectoryHandle('Comparative Quotes', { create: true })).getDirectoryHandle('2024 - Inception', { create: true })).add(INC);
  const rv = await (await pol.getDirectoryHandle('Servicing', { create: true })).getDirectoryHandle("Voss, Lena - (Review '25)", { create: true });
  const cq = await rv.getDirectoryHandle('Comparative Quotes', { create: true });
  cq.add(prop('130000501', CURLY, EN)); cq.add(guide('130000501', CURLY, EN));
  cq.add(prop('130000502', "'", EN)); cq.add(guide('130000502', "'", EN));
  cq.add(prop('130000503', CURLY, '-')); cq.add(guide('130000503', CURLY, '-'));
  cq.add('OM Strategy Summary.pdf');
  (await rv.getDirectoryHandle('Quotes (Accepted)', { create: true })).add(ACC);
  for (const d of ['Acceptance Letter & Policy Schedules', 'Medical Reports', 'ROA & Bus ROA']) await rv.getDirectoryHandle(d, { create: true });
  return { handle: c, parts: ['Voss, Lena'] };
}
/* the Load list's year rule (ov-ui.js earlierReview / earlierReviewMap), run as written, review year 2026 */
function pastOf(files) {
  const ui = app('js/ov-ui.js'), src = ui.slice(ui.indexOf('var PAST_KIND'), ui.indexOf('function blockOfListed'));
  const ctx = { window: { FF: { folders: FO } }, FF: { folders: FO }, D: docs, calc: { startYear: () => 2026 }, state: {} };
  vm.runInNewContext(src + '\nthis.out = earlierReviewMap(files);', Object.assign(ctx, { files }));
  return ctx.out;
}

test('every name shape (en dash or hyphen, curly or straight apostrophe, underscores) of a review Cover Proposal in a policy folder is a SERVICING FNA quote by its name, its kind confirmed by its pages; its guide follows it; the Quotes (Accepted) copy is the signed copy', () => {
  for (const [cp, ap, dash] of [['130000501', CURLY, EN], ['130000502', "'", EN], ['130000503', CURLY, '-']]) {
    const c = docs.classify(prop(cp, ap, dash), REV + ' \\ Comparative Quotes');
    assert.ok(c && c.block === 'svFna' && c.byPages === true && c.number === cp, prop(cp, ap, dash) + ': ' + JSON.stringify(c));
    const g = docs.classify(guide(cp, ap, dash), REV + ' \\ Comparative Quotes');
    assert.ok(g && g.block === 'cmp' && g.number === cp, JSON.stringify(g));
  }
  const a = docs.classify(ACC, REV + ' \\ Quotes (Accepted)');
  assert.ok(a && a.block === 'svFna' && a.number === '130000502' && a.signed === true, JSON.stringify(a));
  assert.strictEqual(docs.classify(INC, POL + ' \\ Comparative Quotes \\ 2024 - Inception').block, 'svFna');
  assert.strictEqual(docs.classify("BrightRock - Lena Voss's Reduced Cover Proposal - reference 130000509.pdf", REV + ' \\ Comparative Quotes').block, 'svReduced', 'a name that says reduced keeps its own kind');
});

test('Load: the three review proposals and their guides are listed and NOT History (Paul: the latest FNA set, even of 2025); the 2024 Inception FNA is History; the Accepted copy is a signed twin', async () => {
  const out = await FO.clientDocuments(await client()), names = out.map(x => x.name);
  for (const cp of ['130000501', '130000502', '130000503']) {
    assert.ok(out.some(x => /Cover Proposal/.test(x.name) && x.name.indexOf(cp) >= 0 && !/guide/.test(x.name)), 'listed: ' + cp + ' / ' + names.join(' | '));
    assert.ok(out.some(x => /guide/.test(x.name) && x.name.indexOf(cp) >= 0), 'guide listed: ' + cp);
  }
  const past = pastOf(out), by = re => out.filter(x => re.test(x.name));
  by(/Cover Proposal/).forEach(f => assert.ok(!past.has(f), 'not History: ' + f.name));
  by(/130000100/).forEach(f => assert.ok(past.has(f), 'the Inception FNA is History'));
  const k = FO.dateKey(by(/130000501/)[0].name, by(/130000501/)[0].rel); assert.strictEqual(k.year, 2025, 'labelled with its year (2025)');
});

test('with no review FNA in the list the Inception FNA is still the latest FNA (never History by itself)', () => {
  const f = { name: INC, rel: [POL, 'Comparative Quotes', '2024 - Inception'] };
  const past = pastOf([f]);
  assert.ok(!past.has(f));
});

test('reading: a Cover Proposal whose own pages say reduced (or shortfall) moves to Servicing reduced (shortfall); one that says FNA stays the servicing FNA; an older Load\'s comparative copy of the same CP moves, one quote', () => {
  const s = LV.build(OV, clone(LV.FF));
  const lines = [{ type: 'household', life: { lump: 2000000, monthly: 10000 } }];
  const r1 = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000501', premium: 900, proposalKind: 'fna', lines }, prop('130000501', CURLY, EN), { byPages: true });
  assert.strictEqual(r1.quote.kind, 'svfna');
  const r2 = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000503', premium: 700, proposalKind: 'reduced', lines }, prop('130000503', CURLY, '-'), { byPages: true });
  assert.strictEqual(r2.quote.kind, 'svreduced'); assert.ok(s.blocks.svReduced.quotes.indexOf(r2.quote) >= 0);
  const old = docs.applyQuote(s, 'comparative', { insurer: 'BrightRock', number: '130000502', premium: 800, lines }, prop('130000502', "'", EN), {});
  assert.strictEqual(old.quote.kind, 'comparative');
  const r3 = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000502', premium: 800, proposalKind: 'fna', lines }, prop('130000502', "'", EN), { byPages: true });
  assert.strictEqual(r3.quote.kind, 'svfna');
  const all = calc.rawAll(s).filter(q => q && !q.removed && q.number === '130000502');
  assert.strictEqual(all.length, 1, 'one quote for CP 130000502: ' + all.map(q => q.kind).join());
  assert.match(app('js/ov-ui.js'), /byPages: !o\.block && !!cls\.byPages/, 'the Load passes it on');
  assert.match(app('js/ov-docs.js'), /"proposalKind": "fna" \| "reduced" \| "shortfall"/, 'the reading asks for it');
});

test('the Quotes (Accepted) copy (underscores) makes THAT proposal accepted', () => {
  const s = LV.build(OV, clone(LV.FF)), lines = [{ type: 'household', life: { lump: 2000000, monthly: 10000 } }];
  const q1 = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000501', premium: 900, proposalKind: 'fna', lines }, prop('130000501', CURLY, EN), { byPages: true }).quote;
  const q2 = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000502', premium: 800, proposalKind: 'fna', lines }, prop('130000502', "'", EN), { byPages: true }).quote;
  docs.signedCopies(s, [{ name: ACC, rel: [POL, 'Servicing', "Voss, Lena - (Review '25)", 'Quotes (Accepted)'] }]);
  assert.strictEqual(q2.status, 'accepted'); assert.strictEqual(q2.statusBy, 'signed');
  assert.notStrictEqual(q1.status, 'accepted');
});

test('a saved servicing FNA from a Cover Proposal read before 3.10.35 is read again once (READS.proposalKind); 3.10.35 everywhere', () => {
  assert.strictEqual(docs.READS.proposalKind, '3.10.35'); assert.ok(/^3\.10\.3[568]$/.test(docs.READER));
  assert.ok(['3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const html = app('overview.html');
  for (const f of ['ov-schema', 'ov-docs', 'ov-ui']) assert.match(html, new RegExp('js/' + f + '\\.js\\?v=(?:20261213[fghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'));
});

/* ---------- item 6 again (same real client on 3.10.34): a named debt line with no bank and R0, an OLD classic overview's 0 ---------- */
function debtLine(s, extra) {
  const p = s.blocks.policies.items[0], l = store.newLine('debt', {});
  Object.assign(l, { debt: 'House - Elmwood', bank: '', term: '20 years', life: { lump: 1250000, monthly: null }, lsd: { lump: 1250000, monthly: null }, st: 'verify', by: 'page' }, extra || {});
  p.lines.push(l); return { p, l };
}
const ovData = (p, date, inst) => ({ date, blocks: [{ kind: 'policy', number: p.policyNo, debts: inst === undefined ? [] : [{ name: 'House - Elmwood', bank: '', instalment: inst }] }] });
const OV26 = 'WR Overview - 10.02.26 - (Voss, Lena).xlsx', OV25 = 'WR Overview - 12.02.25 - (Voss, Lena).xlsx', OV24 = 'WR Overview - 24.01.24 - (Voss, Lena).xlsx';

test('(6) a debt line WITH its name, no bank and R0 that an old 2024 overview gave (oldsrc, ovInst 0) takes the CURRENT Fact Find\'s instalment and bank: life and LSD R12,400, Absa, from the Fact Find; the printed name stays', () => {
  const s = LV.build(OV, clone(LV.FF)), { l } = debtLine(s, { life: { lump: 1250000, monthly: 0 }, lsd: { lump: 1250000, monthly: 0 }, oldsrc: { 'life.monthly': { file: OV24, date: '24/01/2024' }, 'lsd.monthly': { file: OV24, date: '24/01/2024' } }, ovInst: { v: 0, file: OV24, date: '24/01/2024' }, ovFigs: { 'life.monthly': [{ v: 0, file: OV24, date: '24/01/2024' }] } });
  assert.strictEqual(docs.policyDebtsFromFF(s), 1);
  assert.strictEqual(l.life.monthly, 12400); assert.strictEqual(l.lsd.monthly, 12400); assert.strictEqual(l.bank, 'Absa');
  assert.strictEqual(l.debt, 'House - Elmwood', 'the printed name stays');
  assert.strictEqual(l.oldsrc['life.monthly'].kind, 'factfind'); assert.strictEqual(l.oldsrc.bank.kind, 'factfind');
  assert.ok(!l.ovInst, 'the old R0 is not kept as the overview\'s instalment');
  check.settleAll(s);
  assert.strictEqual(l.life.monthly, 12400); assert.strictEqual(l.bank, 'Absa', 'kept after settling');
});

test('(6) three classic overviews (2026, 2025, 2024) where only the 2024 one prints the debt, with R0: its R0 beside the lump sum is never an instalment, and the current Fact Find fills the gap after the overviews (R12,400, Absa); a newer overview\'s REAL figure still wins (3.10.24 item 1)', () => {
  const run = (prints) => {
    const s = LV.build(OV, clone(LV.FF)), { p, l } = debtLine(s);
    for (const [f, date] of [[OV26, '10/02/2026'], [OV25, '12/02/2025'], [OV24, '24/01/2024']]) docs.applyOldFigures(s, ovData(p, date, prints[f]), f, date);          // newest first, as the Load reads and walks back
    check.settleAll(s); docs.policyDebtsFromFF(s); check.settleAll(s);
    return l;
  };
  const a = run({ [OV24]: 0 });
  assert.strictEqual(a.life.monthly, 12400, String(a.life.monthly)); assert.strictEqual(a.lsd.monthly, 12400); assert.strictEqual(a.bank, 'Absa');
  assert.ok(!(a.ovInst && a.ovInst.v === 0), 'the old R0 is not kept');
  const b = run({ [OV26]: 13000, [OV24]: 0 });
  assert.strictEqual(b.life.monthly, 13000, 'the newest overview that prints a real instalment keeps it (a document of its time)');
  const ui = app('js/ov-ui.js');
  assert.ok(ui.indexOf('D.policyDebtsFromFF(state)') > ui.indexOf('var back = function (i)'), 'the Fact Find fills after the classic overviews');
});

test('(6) guards: another balance or another name is not that debt; a bank that differs is not that debt', () => {
  const s = LV.build(OV, clone(LV.FF));
  const a = debtLine(s, { debt: 'House - Riverside', life: { lump: 1250000, monthly: 0 } }).l;
  const b = debtLine(s, { bank: 'Other Bank', life: { lump: 1250000, monthly: 0 } }).l;
  const c = debtLine(s, { life: { lump: 900000, monthly: 0 } }).l;
  docs.policyDebtsFromFF(s);
  assert.strictEqual(a.life.monthly, 0); assert.strictEqual(b.life.monthly, 0); assert.strictEqual(c.life.monthly, 0);
});
