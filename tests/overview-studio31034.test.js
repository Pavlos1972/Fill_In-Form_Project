'use strict';
/* Client Overview Studio 3.10.34 (the Fix Skills chat 13/12, Paul's 15:22 100% rule; WRONG data from real-client runs on 3.10.33), invented data only:
   (1) the client's OWN policy whose owner is written as initials + surname ("LM VOSS") is never the spouse's own (no joint wording, counted, no spouse.ffrow);
   (2) an EMPTY block-11 item gets no client text; (3) an item that is not shown (Astute: no active policy) gets no client text;
   (4) a business policy's client text says it is business cover of its kind, never personal cover. Fails on 3.10.33 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const clone = x => JSON.parse(JSON.stringify(x));
const reopen = s => store.fromJSON(store.toJSON(s));
const other = (s, k) => s.blocks.other.items.filter(x => x.key === k)[0];
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);
const covered = s => calc.clientCovers(s).map(c => c.item);

function keyman(s, owner) {
  const it = { id: 'km1', insurer: 'Example Life', st: 'verify', by: 'page', removed: false, lines: [], ffKey: 'risk:examplelife:1' };
  s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Example Life', product: 'Business Keyman Life Plan', policyNo: '55 443 322', owner: owner, livesAssured: [owner], premium: 900, lines: [{ name: 'Life cover', life: { lump: 3000000 } }] }, 'Example Keyman Policy Schedule - 55443322.pdf');
  return it;
}

/* ---------- (1) ---------- */
test('(1) the client\'s own keyman policy, owner and life written as initials + surname in capitals ("LM VOSS"), is the client\'s own: no spouseOwn, counted, no spouse.ffrow', () => {
  const s = LV.build(OV, clone(LV.FF)), it = keyman(s, 'LM VOSS');
  assert.ok(!it.spouseOwn, JSON.stringify(it.spouseOwn));
  assert.ok(calc.ownLines(it).length >= 1, 'its lines are the client\'s');
  assert.strictEqual(calc.spouseOwnText(it), '');
  assert.strictEqual(ids(s, 'spouse.ffrow').length, 0);
  assert.strictEqual(calc.policyUse(s, it).use, 'business');
});
test('(1) a policy owned and life-assured by the spouse (another first initial) is still the spouse\'s own', () => {
  const s = LV.build(OV, clone(LV.FF)), it = keyman(s, 'KJ VOSS');
  assert.ok(it.spouseOwn && it.spouseOwn.owner === 'KJ VOSS', JSON.stringify(it.spouseOwn));
});
test('(1) a file saved before 3.10.34 with the client\'s own policy marked spouseOwn is repaired on opening (one amber check); the spouse\'s own stays', () => {
  const s = LV.build(OV, clone(LV.FF)), it = keyman(s, 'Lena Voss');
  it.spouseOwn = { owner: 'LM VOSS', insured: 'LM VOSS', beneficiary: '' }; it.lines.forEach(l => { l.assured = 'other'; });
  const o = reopen(s), b = o.blocks.policies.items.filter(x => x.id === 'km1')[0];
  assert.ok(!b.spouseOwn); assert.ok(b.lines.every(l => l.assured !== 'other'));
  assert.strictEqual(ids(o, 'guard.spouseown').length, 1); assert.strictEqual(ids(o, 'spouse.ffrow').length, 0);
  const t = LV.build(OV, clone(LV.FF)), k = keyman(t, 'KJ VOSS'), o2 = reopen(t);
  assert.ok(o2.blocks.policies.items.filter(x => x.id === k.id)[0].spouseOwn, 'the spouse\'s own policy keeps its mark');
  assert.strictEqual(store.ownerIsClient(t, 'L VOSS'), true); assert.strictEqual(store.ownerIsClient(t, 'Lena Voss'), true);
  assert.strictEqual(store.ownerIsClient(t, 'KJ VOSS'), false); assert.strictEqual(store.ownerIsClient(t, 'LM Example (Pty) Ltd'), false);
});

/* ---------- (2) and (3) ---------- */
test('(2) an EMPTY legacy row (no company, product or number; a note "No legacy plan" only) gets no client text; a stale draft on it is let go on opening', () => {
  const s = LV.build(OV, clone(LV.FF)), lg = other(s, 'legacy');
  Object.assign(lg, { company: '', product: '', policyNo: '', premium: null, note: 'No legacy protection plan', clientText: 'You have legacy cover in place.', clientTextApproved: false });
  assert.ok(!covered(s).includes(lg), 'no draft for an empty item');
  assert.ok(!other(reopen(s), 'legacy').clientText, 'the stale draft is let go');
  lg.company = 'Capital Legacy'; lg.policyNo = 'CL7712345';
  assert.ok(covered(s).includes(lg), 'a real plan still gets one');
});
test('(3) an RA that is not shown (newest Astute: no active policy at that provider) gets no client text; a stale draft is let go; shown again, it gets one', () => {
  const s = LV.build(OV, clone(LV.FF));
  const ra = { id: 'ra9', kind: 'ra', provider: 'Halvorsen Life', product: 'Retirement Annuity', policyNo: 'RA90001', st: 'ff', by: 'page', removed: false, src: { kind: 'factfind', file: LV.FILE }, clientText: 'You have a retirement annuity with Halvorsen Life.', clientTextApproved: false };
  s.blocks.investments.items.push(ra);
  s.header.astuteNone = { date: '01/11/2026', file: 'Astute report - 01.11.26.pdf', providers: ['Halvorsen Life'] };
  assert.ok(calc.notActive(s, ra), 'not shown');
  assert.ok(!covered(s).includes(ra));
  assert.ok(!reopen(s).blocks.investments.items.filter(x => x.id === 'ra9')[0].clientText, 'the stale draft is let go');
  s.header.astuteNone = null; assert.ok(covered(s).includes(ra));
});

/* ---------- (4) ---------- */
test('(4) a keyman policy\'s client text must say keyman cover for the business: a personal-sounding draft is drafted again; the facts sent say business', async () => {
  const s = LV.build(OV, clone(LV.FF)), it = keyman(s, 'LM VOSS');
  it.clientText = 'You have life cover with Example Life.'; it.clientTextApproved = false;
  assert.strictEqual(docs.needsClientDraft(it, s, 'policies'), true, 'redrafted');
  it.clientText = 'Your business has keyman cover with Example Life.';
  assert.strictEqual(docs.needsClientDraft(it, s, 'policies'), false);
  it.clientText = 'You have life cover with Example Life.'; it.clientTextApproved = true;
  assert.strictEqual(docs.needsClientDraft(it, s, 'policies'), false, 'Paul\'s approved text is never touched');
  const pers = s.blocks.policies.items[0]; pers.clientText = 'You have life cover with BrightRock.'; pers.clientTextApproved = false;
  assert.strictEqual(docs.needsClientDraft(pers, s, 'policies'), false, 'a personal policy is unchanged');
  const sent = [];
  const reply = t => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ clientText: t }) }], usage: {} }) });
  const answers = ['You have life cover with Example Life.', 'Your business has keyman cover with Example Life.'];
  const fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return reply(answers.shift()); };
  const r = await docs.draftClientText({ apiKey: 'k', model: 'm', fetch, state: s, item: it, block: 'policies' });
  assert.strictEqual(r.text, 'Your business has keyman cover with Example Life.');
  assert.strictEqual(sent.length, 2, 'asked again once');
  assert.match(JSON.stringify(sent[0]), /BUSINESS risk policy: keyman cover/);
  assert.match(app('js/ov-ui.js'), /D\.needsClientDraft\(c\.item, state, c\.block\)/);
});

/* ---------- (5) the review FNA in Servicing\<Surname, Name> - (Review 'yy)\Comparative Quotes ---------- */
test('(5) a policy folder\'s Servicing\\<Surname, Name> - (Review \'25)\\Comparative Quotes is listed on Load (its year from the folder); the inception FNA keeps its Inception folder (History)', async () => {
  const FO = require(APP + '/js/folders.js');
  class Fh { constructor(n) { this.kind = 'file'; this.name = n; } }
  class Dh { constructor(n) { this.kind = 'directory'; this.name = n; this.kids = new Map(); }
    async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    add(n) { this.kids.set(n, new Fh(n)); }
    async *entries() { for (const [n, k] of this.kids) yield [n, k]; } async *values() { for (const k of this.kids.values()) yield k; } }
  const c = new Dh('Brook, Alan'), pol = await c.getDirectoryHandle('BR Personal Covers - 700800001 - (Linked to PK)', { create: true });
  const inc = await (await pol.getDirectoryHandle('Comparative Quotes', { create: true })).getDirectoryHandle('2024 - Inception', { create: true });
  inc.add('BR FNA - 130000100 - 02.03.24 - (A Brook).pdf');
  const rq = await (await (await pol.getDirectoryHandle('Servicing', { create: true })).getDirectoryHandle('Brook, Alan - (Review \'25)', { create: true })).getDirectoryHandle('Comparative Quotes', { create: true });
  rq.add('BR Serv FNA - 130000501 - 14.10.25 - (A Brook).pdf');
  const out = await FO.clientDocuments({ handle: c, parts: ['Brook, Alan'] }), names = out.map(x => x.name);
  const f = out.filter(x => /130000501/.test(x.name))[0]; assert.ok(f, 'the review FNA is listed: ' + names.join());
  assert.strictEqual(FO.dateKey(f.name, f.rel).year, 2025);
  const g = out.filter(x => /130000100/.test(x.name))[0]; assert.ok(g && g.rel.some(r => /inception/i.test(r)), 'the inception FNA keeps its folder: ' + JSON.stringify(g && g.rel));
});

/* ---------- (6) a debt line with R0 and no name: the Fact Find's debt ---------- */
test('(6) a current BrightRock debt line with its lump sum, R0 monthly, no name and no bank takes name, bank and instalment from the ONE Fact Find debt of that balance and term (life and LSD); a typed one is never changed', () => {
  const s = LV.build(OV, clone(LV.FF)), p = s.blocks.policies.items[0];
  const l = store.newLine('debt', { }); Object.assign(l, { debt: '', bank: '', term: '20 years', life: { lump: 1250000, monthly: 0 }, lsd: { lump: 1250000, monthly: 0 }, st: 'verify', by: 'page' }); p.lines.push(l);
  assert.strictEqual(docs.policyDebtsFromFF(s), 1);
  assert.strictEqual(l.debt, 'House - Elmwood (Primary)'); assert.strictEqual(l.bank, 'Absa');
  assert.strictEqual(l.life.monthly, 12400); assert.strictEqual(l.lsd.monthly, 12400);
  const l2 = store.newLine('debt', {}); Object.assign(l2, { debt: '', bank: '', term: '5 years', life: { lump: 1250000, monthly: 0 }, lsd: { lump: 1250000, monthly: 0 } }); p.lines.push(l2);
  assert.strictEqual(docs.policyDebtsFromFF(s), 0, 'another term: not that debt'); assert.strictEqual(l2.life.monthly, 0);
  assert.match(app('js/ov-ui.js'), /D\.policyDebtsFromFF\(state\)/, 'run on Load');
});

/* ---------- (7) investment numbers from the folder name ---------- */
test('(7) two items of one provider the folder list does not know take the numbers of "<Provider> RA - <n> - (Linked to PK)" and "<Provider> Tax Free - <n>", each by its product', () => {
  const F = require(APP + '/js/folders.js'), s = LV.build(OV, clone(LV.FF));
  const ra = store.addItem(s, 'investments', { id: 'ra1', kind: 'ra', provider: 'Halvorsen Life', product: 'Retirement Annuity', policyNo: '', st: 'verify', by: 'page' });
  const tf = store.addItem(s, 'investments', { id: 'tf1', provider: 'Halvorsen Life', product: 'Tax Free Savings Plan', policyNo: '', st: 'verify', by: 'page' });
  docs.folderNumbers(s, [F.parsePolicyFolder('Halvorsen Tax Free - 7788990'), F.parsePolicyFolder('Halvorsen RA - 4455667 - (Linked to PK)')]);
  assert.strictEqual(ra.policyNo, '4455667'); assert.strictEqual(tf.policyNo, '7788990');
});

test('3.10.34: the page version and the tags; the reader stays 3.10.32', () => {
  assert.strictEqual(schema.pageVersion, '3.10.34'); assert.strictEqual(docs.READER, '3.10.32');
  ['ov-schema', 'ov-ui', 'ov-docs', 'ov-store', 'ov-calc', 'folders'].forEach(f => assert.match(app('overview.html'), new RegExp('/' + f + '\\.js\\?v=20261213e'), f));
});
