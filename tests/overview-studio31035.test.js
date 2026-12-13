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
  assert.strictEqual(docs.READS.proposalKind, '3.10.35'); assert.strictEqual(docs.READER, '3.10.35');
  assert.strictEqual(schema.pageVersion, '3.10.35');
  const html = app('overview.html');
  for (const f of ['ov-schema', 'ov-docs', 'ov-ui']) assert.match(html, new RegExp('js/' + f + '\\.js\\?v=20261213f'));
});
