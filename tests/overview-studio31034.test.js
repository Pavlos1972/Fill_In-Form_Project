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

/* ---------- (8) the policy folder's number wins ---------- */
test('(8) an investment holding its policy folder\'s number keeps it when the Astute and the classic overview agree on another number one digit away; Astute\'s account number stays apart', () => {
  const F = require(APP + '/js/folders.js'), s = LV.build(OV, clone(LV.FF));
  const it = store.addItem(s, 'investments', { id: 'ki1', provider: 'Kestrel Invest', product: 'Endowment', policyNo: '7712345', st: 'verify', by: 'page' });
  docs.recordFolderNums(s, [F.parsePolicyFolder('Kestrel Invest - 7712345 - (Linked to PK)')]);
  docs.recordNums(s, 'astute', { investments: [{ provider: 'Kestrel Invest', product: 'Endowment', policyNo: '7712354' }] }, 'Astute report - 01.12.26.pdf', '01/12/2026');
  docs.recordNums(s, 'classic', { investments: [{ provider: 'Kestrel Invest', product: 'Endowment', policyNo: '7712354' }] }, 'Overview - 20.11.25.xlsx', '20/11/2025');
  assert.deepStrictEqual(docs.numberFix(s), []); assert.strictEqual(it.policyNo, '7712345');
});

/* ---------- (9) one item per number ---------- */
test('(9) the same RA from its schedule ("01 4780508") and from the Astute ("01004780508") is ONE item with the folder\'s number; an Astute reading never adds the copy', () => {
  const F = require(APP + '/js/folders.js'), s = LV.build(OV, clone(LV.FF));
  const a = store.addItem(s, 'investments', { id: 'm1', kind: 'ra', provider: 'Momentum', product: 'Retirement Annuity', policyNo: '01 4780508', gross: 250000, valueSource: { kind: 'schedule', date: '30/11/2026', file: 'Momentum RA statement.pdf' }, src: { kind: 'schedule', file: 'Momentum RA statement.pdf' }, st: 'verify', by: 'page', removed: false });
  const b = store.addItem(s, 'investments', { id: 'm2', provider: 'Momentum', product: 'Retirement Annuity', policyNo: '01004780508', gross: 250000, fromAstute: { date: '01/12/2026', file: 'Astute report - 01.12.26.pdf' }, st: 'verify', by: 'page', removed: false });
  docs.recordFolderNums(s, [F.parsePolicyFolder('Momentum RA - 01004780508 - (Linked to PK)')]);
  assert.strictEqual(calc.oneInvestPerNumber(s), 1);
  assert.ok(b.removed && !a.removed); assert.strictEqual(a.policyNo, '01004780508');
  assert.strictEqual(calc.investments(s).filter(i => /momentum/i.test(i.provider)).length, 1);
  assert.ok(calc.sameNo('01 4780508', '01004780508') && !calc.sameNo('01 4780508', '01 4780509'));
  const t = LV.build(OV, clone(LV.FF));
  store.addItem(t, 'investments', { id: 'm1', kind: 'ra', provider: 'Momentum', product: 'Retirement Annuity', policyNo: '01 4780508', st: 'verify', by: 'page', removed: false, src: { kind: 'schedule', file: 'x.pdf' } });
  docs.applyAstute(t, { reportDate: '01/12/2026', investments: [{ provider: 'Momentum', product: 'Retirement Annuity', policyNo: '01004780508', gross: 250000 }] }, 'Astute report - 01.12.26.pdf');
  assert.strictEqual(t.blocks.investments.items.filter(i => !i.removed && /momentum/i.test(i.provider)).length, 1, 'no copy added');
});

/* ---------- (10) an inactive Astute product ---------- */
test('(10) a unit trust the Astute lists as Inactive (R0.00) is not shown as a current investment (one amber check), never added; listed Active again, it shows; the reading asks for the status', () => {
  const s = LV.build(OV, clone(LV.FF));
  const ut = store.addItem(s, 'investments', { id: 'u1', provider: 'Halvorsen Unit Trusts', product: 'Unit Trust', policyNo: 'UT550012', st: 'ff', by: 'page', removed: false, src: { kind: 'factfind', file: LV.FILE } });
  docs.applyAstute(s, { reportDate: '01/12/2026', investments: [{ provider: 'Halvorsen Unit Trusts', product: 'Unit Trust', policyNo: 'UT550012', gross: 0, status: 'Inactive' }, { provider: 'Brannock Funds', product: 'Unit Trust', policyNo: 'BF100200', gross: 0, status: 'Inactive' }] }, 'Astute report - 01.12.26.pdf');
  assert.deepStrictEqual(ut.astuteInactive, { date: '01/12/2026', file: 'Astute report - 01.12.26.pdf' });
  assert.ok(calc.notActive(s, ut)); assert.ok(!calc.shownInvestments(s).includes(ut));
  assert.ok(!s.blocks.investments.items.some(i => /brannock/i.test(i.provider || '')), 'an inactive product is never added');
  const c = check.run(s).problems.filter(p => p.id === 'astute.none'); assert.strictEqual(c.length, 1); assert.match(c[0].message, /Inactive/);
  docs.applyAstute(s, { reportDate: '05/12/2026', investments: [{ provider: 'Halvorsen Unit Trusts', product: 'Unit Trust', policyNo: 'UT550012', gross: 1000, status: 'Active' }] }, 'Astute report - 05.12.26.pdf');
  assert.ok(!ut.astuteInactive && calc.shownInvestments(s).includes(ut));
  assert.match(docs.promptFor('astute'), /"status": "Active" or "Inactive"/);
  assert.strictEqual(docs.READS.astuteStatus, '3.10.34');
});

/* ---------- (11) Capital Legacy: one row ---------- */
test('(11) a Will with the Capital Legacy plan\'s number and premium and an empty "Capital Legacy plan" legacy item: ONE row "Will & legacy protection plan"; no client text for the empty copy', () => {
  const s = LV.build(OV, clone(LV.FF)), w = other(s, 'will'), lg = other(s, 'legacy');
  Object.assign(w, { company: 'Capital Legacy', policyNo: 'PN1234567', premium: 350, st: 'verify', by: 'page' });
  Object.assign(lg, { company: '', product: 'Capital Legacy plan', policyNo: '', premium: null, plan: null, startDate: null, clientText: 'You have a legacy plan with Capital Legacy.', clientTextApproved: false, st: 'verify', by: 'page' });
  const o = reopen(s), lo = other(o, 'legacy');
  assert.strictEqual(lo.company, 'Capital Legacy', 'joins the Will row (same provider)'); assert.ok(!lo.clientText, 'its draft let go');
  assert.ok(calc.legacyInWill(o)); assert.ok(!calc.clientCovers(o).some(c => c.item === lo)); assert.ok(calc.clientCovers(o).some(c => c.item === other(o, 'will')));
  lg.policyNo = 'PN7654321'; lg.premium = 120; assert.strictEqual(calc.legacyInWill(s), null, 'a legacy plan with its own number is its own');
});

/* ---------- (12) the newest schedule by date ---------- */
test('(12) in a policy folder\'s Policy Schedules the NEWEST by date wins ("2026\\OM RA - <n> - 19.11.26" over "2024\\OM RA PS - <n> - 25.10.24"); a name word only breaks a tie on one date; a return report is never the statement', () => {
  const F = require(APP + '/js/folders.js'), P = 'OM RA - 7012345 - (Linked to PK)';
  const f26 = { name: 'OM RA - 7012345 - 19.11.26 - (A Brook).pdf', rel: [P, 'Policy Schedules', '2026'] }, f24 = { name: 'OM RA PS - 7012345 - 25.10.24 - (A Brook).pdf', rel: [P, 'Policy Schedules', '2024'] };
  const ror = { name: 'OM RA ROR - 7012345 - 01.12.26 - (A Brook).pdf', rel: [P, 'Policy Schedules', '2026'] };
  assert.strictEqual(F.newestOf([f24, f26]).file, f26);
  assert.strictEqual(F.newestOf([f24, f26, ror]).file, f26, 'the return report is not the statement');
  const tieA = { name: 'OM RA - 7012345 - 19.11.26 - (A Brook).pdf', rel: [P, 'Policy Schedules', '2026'] }, tieB = { name: 'OM RA PS - 7012345 - 19.11.26 - (A Brook).pdf', rel: [P, 'Policy Schedules', '2026'] };
  assert.strictEqual(F.newestOf([tieA, tieB]).file, tieB, 'on one date the PS name breaks the tie');
  const k = F.keyedNewest([f24, f26], () => 'x'); assert.strictEqual(k.tick.get(f26), true); assert.strictEqual(k.tick.get(f24), false);
});

test('3.10.34: the page version, the reader (an Astute product\'s status) and the tags', () => {
  assert.ok(['3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.ok(['3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER));
  ['ov-schema', 'ov-ui', 'ov-docs', 'ov-store', 'ov-calc', 'ov-check', 'folders'].forEach(f => assert.match(app('overview.html'), new RegExp('/' + f + '\\.js\\?v=(?:20261213[efghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f));
});
