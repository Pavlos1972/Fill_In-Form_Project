'use strict';
/* Client Overview Studio 3.10.22 (WR Skills Fixes 1, Paul's yes 17:29 and 17:30; Chat 7's explain-back table approved), from a real client audit on 3.10.20 (structure only):
   (A) BrightRock's e-mail lines '<kind> - CP <n> - Premium R<x>pm (HH WOL Value = R<y>pm)' read on Load, on this computer, each into ITS quote only; (B) the e-mail's premium = the quote's premium to the cent, else amber;
   (C) Save renames to today's date again (the click's work done at the click); (D) client text: one short sentence, no figures; (E) a cover the client does not have says so, no broker line;
   (F) a policy schedule's old debt follows the latest Fact Find by kind (exactly one of that kind).
   On the INVENTED client Lena Voss (tests/fixtures/lena-voss.js) and invented figures only. Every test fails on 3.10.21 (run with OV_APP pointing at a copy of 3.10.21's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const P = require(APP + '/js/ov-pres.js');
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const quoteOf = (s, cp) => calc.allQuotes(s).filter(q => q.number === cp)[0];
const deathOf = q => calc.activeLines(q).filter(l => l.type === 'death')[0];

/* the e-mail as the office saves it (forwarded), three lines; CP 130000777 is no quote of this client's */
const MAIL = 'Subject: Fw: L Voss BR Amended Servicing FNA shortfall reduced quotes needed\nFrom: Consultant\nDate: Fri, 4 Dec 2026 10:12:00 +0200\n\nHi Paul\n\n' +
  'Servicing Shortfall - CP ' + LV.CP.shortfall + ' - Premium R2,900.00pm (HH WOL Value = R4,120.00pm)\n' +
  'Servicing Reduced - CP ' + LV.CP.reduced + ' - Premium R2 100.02pm (HH WOL Value = R3,880.50pm)\n' +
  'Servicing Increase - CP ' + LV.CP.other + ' - Premium R2,600.00pm (HH WOL Value = R9,999.00pm)\n\nRegards';
const MAIL_NAME = 'Fw L Voss BR Amended Servicing FNA shortfall reduced quotes needed - 04.12.26.msg';
function lena() { const s = LV.build(OV); calc.allQuotes(s).forEach(q => { deathOf(q).life.monthly = null; }); return s; }

test('the page is 3.10.22 (compared as decimals), the changed scripts carry new tags', () => {
  assert.ok(['3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  ['ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pres', 'ov-present', 'ov-pdf'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261211g|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  assert.ok(/folders\.js\?v=(?:20261211g|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/.test(app('overview.html')) && /folders-ui\.js\?v=(?:20261211g|20261212a|20261212b|20261212c|20261212d|20261212e|20261212e|20261212f|20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)/.test(app('overview.html')));
  assert.ok(['3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), 'the reader stays 3.10.18 until 3.10.24 (the household re-read)');
  const c = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8'); assert.ok(/Revision eee/.test(c) && /`brEmail`/.test(c), 'the contract names revision eee and brEmail');
});

test('(A) the e-mail\'s lines are read on this computer, ONE per CP: its kind, CP, premium and HH WOL Value (the death-related income portion p.m.)', () => {
  const ls = docs.brEmailLines(docs.emailText(MAIL));
  assert.deepStrictEqual(ls.map(e => [e.number, e.premium, e.wol]), [[LV.CP.shortfall, 2900, 4120], [LV.CP.reduced, 2100.02, 3880.5], [LV.CP.other, 2600, 9999]]);
  assert.strictEqual(ls[0].kind, 'Servicing Shortfall');
  assert.strictEqual(ls[1].line, 'Servicing Reduced - CP ' + LV.CP.reduced + ' - Premium R2 100.02pm (HH WOL Value = R3,880.50pm)', 'the quote\'s own line only');
  /* an Outlook .msg keeps the text as UTF-16: the same lines come out of it */
  const body = Buffer.from('\u0000\u0001junk' + MAIL, 'utf16le');
  assert.deepStrictEqual(docs.brEmailLines(docs.msgText(new Uint8Array(body))).map(e => e.number), [LV.CP.shortfall, LV.CP.reduced, LV.CP.other]);
  assert.strictEqual(docs.emailDate(MAIL_NAME, ''), '04/12/2026', 'the date in the file name');
  assert.strictEqual(docs.emailDate('mail.eml', MAIL), '04/12/2026', 'else the e-mail\'s own Date line');
});

test('(A) each line goes into the quote it names ONLY (its own excerpt, its death-related income portion "from the BrightRock email dd/mm"); a CP the e-mail does not name gets nothing; a printed figure is never replaced', () => {
  const s = lena(), ls = docs.brEmailLines(MAIL);
  const r = docs.applyBrEmailLines(s, ls, MAIL_NAME, { date: '04/12/2026' });
  const sh = quoteOf(s, LV.CP.shortfall), rd = quoteOf(s, LV.CP.reduced), inc = quoteOf(s, LV.CP.increase);
  assert.strictEqual(deathOf(sh).life.monthly, 4120); assert.strictEqual(deathOf(sh).via['life.monthly'], 'from the BrightRock email 04/12');
  assert.strictEqual(deathOf(rd).life.monthly, 3880.5);
  assert.strictEqual(deathOf(inc).life.monthly, null, 'the increase quote (CP ' + LV.CP.increase + ') is not named: nothing, never another CP\'s figure');
  assert.strictEqual(sh.brEmail.line, ls[0].line); assert.strictEqual(rd.brEmail.line, ls[1].line); assert.ok(!inc.brEmail, 'two quotes, two excerpts, each in its own box');
  assert.deepStrictEqual(r.unmatched, [LV.CP.other]);
  /* read again after Paul typed a figure: kept */
  { const blk = Object.keys(s.blocks).filter(k => (s.blocks[k].quotes || []).indexOf(sh) >= 0)[0], li = sh.lines.indexOf(deathOf(sh)); store.setPath(s, 'blocks.' + blk + '.quotes.' + s.blocks[blk].quotes.indexOf(sh) + '.lines.' + li + '.life.monthly', '5000', 'money'); }          /* typed as Paul types it (3.10.26: the source mark goes) */
  docs.applyBrEmailLines(s, ls, MAIL_NAME, { date: '04/12/2026' }); assert.strictEqual(deathOf(sh).life.monthly, 5000);
  /* saved and opened: the excerpt stays with its quote */
  const o = store.fromJSON(store.toJSON(s)); assert.strictEqual(quoteOf(o, LV.CP.reduced).brEmail.premium, 2100.02);
});

test('(A) Load: an e-mail is read locally BEFORE any Claude call (no key needed); the paste box takes the quote\'s own line; e-mails come from the NEWEST year folder of Comparative Quotes only', async () => {
  const ui = app('js/ov-ui.js'), fn = ui.slice(ui.indexOf('function intakeEmail('), ui.indexOf('function readPastedEmail('));
  assert.ok(fn.indexOf('D.brEmailLines(t)') > 0 && fn.indexOf('D.brEmailLines(t)') < fn.indexOf('if (!read)'), 'the local reading comes before the key is needed');
  assert.ok(/q\.brEmail && q\.brEmail\.line/.test(ui.slice(ui.indexOf('function breBox('))), 'the box shows the quote\'s own line');
  class FileH { constructor(n) { this.kind = 'file'; this.name = n; } }
  class Dir { constructor(n) { this.kind = 'directory'; this.name = n; this.kids = new Map(); } async *entries() { for (const [n, h] of this.kids) yield [n, h]; } add(...ns) { let d = this; for (const n of ns) d = d.kids.get(n) || (d.kids.set(n, new Dir(n)), d.kids.get(n)); return d; } file(n) { this.kids.set(n, new FileH(n)); return this; } }
  const c = new Dir('Voss, Lena'), cq = c.add('BR Personal Covers - ' + LV.POLICY, 'Comparative Quotes');
  cq.add('2025').file('Fw old BR quotes - 01.12.25.msg').file('BR Serv FNA - 120000001 - R2000.00 - 01.12.25 - (L Voss).pdf');
  cq.add('2026').file(MAIL_NAME).file('BR Serv Shortfall - ' + LV.CP.shortfall + ' - R2900.00 - 20.11.26 - (L Voss).pdf');
  const out = await F.clientDocuments({ rootKey: 'A', parts: ['Voss, Lena'], handle: c });
  const names = out.map(f => f.name);
  assert.ok(names.indexOf(MAIL_NAME) >= 0, 'the 2026 e-mail is listed');
  assert.ok(names.indexOf('Fw old BR quotes - 01.12.25.msg') < 0, 'the 2025 e-mail is not');
  assert.ok(names.some(n => /120000001/.test(n)), 'an older year\'s quotes are still listed as before');
});

test('(B) the e-mail\'s premium must equal the quote\'s premium to the cent: 2 cents apart is amber, naming both figures; equal is quiet; nothing is ever added to a premium', () => {
  const s = lena(); docs.applyBrEmailLines(s, docs.brEmailLines(MAIL), MAIL_NAME, { date: '04/12/2026' });
  const ps = check.run(s, { ran: true }).problems.filter(x => x.id === 'email.premium');
  assert.strictEqual(ps.length, 1, ps.map(x => x.message).join(' | '));
  assert.strictEqual(ps[0].severity, 'amber');
  assert.match(ps[0].message, /CP 130000002 a premium of R2,100\.02; the quote shows R2,100\.00 \(a difference of R0\.02\)/);
  assert.match(ps[0].message, /includes the policy fee: nothing is added/);
  assert.strictEqual(quoteOf(s, LV.CP.reduced).premium, 2100, 'the quote\'s premium is never changed by the e-mail');
  quoteOf(s, LV.CP.reduced).premium = 2100.02; assert.strictEqual(check.run(s, { ran: true }).problems.filter(x => x.id === 'email.premium').length, 0);
});

/* ---------- (C) ---------- */
function fakeFiles() {
  class Fh { constructor(n, p) { this.kind = 'file'; this.name = n; this.parent = p; this.data = 'old'; } async remove() { this.parent.kids.delete(this.name); } }
  class Dh {
    constructor(n) { this.kind = 'directory'; this.name = n; this.kids = new Map(); }
    async getFileHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Fh(n, this); k.data = ''; this.kids.set(n, k); } return k; }
  }
  return { Dh };
}
const OLD = 'WR Overview - (Voss, Lena) - updated 10.12.26.json', NEW = 'WR Overview - (Voss, Lena) - updated 11.12.26.json';
test('(C) Save renames to today\'s date again: the Save window (or the folder\'s permission) is asked AT the click, before the client-text drafts take the click\'s time; the old name is gone (3.10.20 kept it)', async () => {
  const { Dh } = fakeFiles(), loose = new Dh('Somewhere'), h = await loose.getFileHandle(OLD, { create: true });
  const win = { active: true, showSaveFilePicker: async o => { if (!win.active) { const e = new Error('Must be handling a user gesture'); e.name = 'SecurityError'; throw e; } return loose.getFileHandle(o.suggestedName, { create: true }); } };
  const ctx = { FF: { folders: Object.assign({}, F, { loadHandle: async () => null, getPaths: () => ({}) }), util: { writeVerified: async (x, blob) => { x.data = blob.text; return { size: 1 }; } } }, window: win, document: { querySelector: () => null }, setTimeout, clearTimeout, Promise, console };
  vm.createContext(ctx); vm.runInContext(app('js/folders-ui.js'), ctx);
  const FU = ctx.FF.foldersUI;
  const prep = await FU.prepareRename(h, NEW);          // at the click
  win.active = false;                                   // the drafts took the click's time
  const r = await FU.saveRenamed(h, NEW, { text: '{"x":3}' }, { prep });
  assert.ok(r.renamed && r.removed && r.handle.name === NEW, JSON.stringify({ renamed: r.renamed, removed: r.removed, kept: r.kept }));
  assert.ok(loose.kids.has(NEW) && !loose.kids.has(OLD) && loose.kids.size === 1, [...loose.kids.keys()].join(' | '));
  assert.strictEqual(loose.kids.get(NEW).data, '{"x":3}');
  /* the Studio prepares it before anything else */
  const ui = app('js/ov-ui.js'), sj = ui.slice(ui.indexOf('function saveJson(forceAs)'), ui.indexOf('function saveJsonNow('));
  assert.ok(/prepRename\(forceAs\)\.then/.test(sj) && sj.indexOf('prepRename') < sj.indexOf('askWrite'), 'asked at the click, first');
  assert.ok(/FU\.saveRenamed\(fileHandle, name, blob, \{ names: folderInfo\(\), prep: prep \}\)/.test(ui));
});

/* ---------- (D) ---------- */
test('(D) a client text is ONE short sentence (at most 15 words) with no figure; an unapproved draft that breaks it is drafted again, an approved one never; the prompt says so', () => {
  assert.ok(docs.clientTextOk('You have medical aid in place.'));
  assert.ok(!docs.clientTextOk('You have life cover of R1 500 000 with BrightRock.'), 'a figure');
  assert.ok(!docs.clientTextOk('You have life cover with BrightRock. It pays your family if you die.'), 'two sentences');
  assert.ok(!docs.clientTextOk('You have a life cover plan with BrightRock that pays your family a monthly income and a lump sum if you die.'), 'too long');
  assert.ok(docs.needsClientDraft({ clientText: '' }), 'empty: drafted');
  assert.ok(docs.needsClientDraft({ clientText: 'You have life cover of R1 500 000 with BrightRock.', clientTextApproved: false }), 'an unapproved draft with a figure: drafted again');
  assert.ok(!docs.needsClientDraft({ clientText: 'You have life cover of R1 500 000 with BrightRock.', clientTextApproved: true }), 'Paul approved it: never touched');
  assert.ok(!docs.needsClientDraft({ clientText: 'You have medical aid in place.', clientTextApproved: false }), 'a good draft waits for Paul');
  const p = docs.promptFor('clienttext'); assert.match(p, /at most 15 words/); assert.match(p, /NO figures/); assert.match(p, /You have medical aid in place\./);
  assert.ok(/D\.needsClientDraft\(c\.item(?:, state, c\.block)?\)/.test(app('js/ov-ui.js')), 'Save drafts by that rule');
});

/* ---------- (E) ---------- */
test('(E) a cover the client does not have says "You do not have gap cover." and shows NO broker line (it showed only "Broker on record not known"); a cover the Fact Find says the client has keeps its broker', () => {
  const s = lena(), ff = s.factFind.facts; ff.other = ff.other || {}; ff.other.gap = { value: 'No', provider: '', broker: null }; ff.other.ma = { value: 'Medical aid', provider: 'Invented Med', broker: null };
  const gap = s.blocks.other.items.filter(i => i.key === 'gap')[0]; gap.note = 'From Fact Find: no gap cover.'; gap.company = ''; gap.product = ''; gap.policyNo = ''; gap.premium = null; gap.ffBroker = '';
  assert.strictEqual(P.notHeld(s, gap), true);
  assert.strictEqual(P.notHeldSentence(s, 'gap', 'Gap cover'), 'You do not have gap cover.');
  const med = s.blocks.other.items.filter(i => i.key === 'medical')[0]; assert.strictEqual(P.notHeld(s, med), false, 'the Fact Find says medical aid: held');
  ff.other.gap.value = 'Yes'; assert.strictEqual(P.notHeld(s, gap), false, 'the Fact Find says yes: held, even with no details');
  gap.company = ''; ff.other.gap.value = ''; assert.strictEqual(P.notHeld(s, gap), false, 'no Fact Find answer: not known, nothing said'); ff.other.gap.value = 'No'; ff.other.gap.value = ''; gap.company = 'Invented Gap'; assert.strictEqual(P.notHeld(s, gap), false, 'a provider on file: held');
  const pr = app('js/ov-present.js'); assert.ok(/not = P\.notHeld\(state\(\), i\)/.test(pr) && /!not && \(has \|\| i\.ffBroker\)/.test(pr), 'the Presentation: the sentence, and no broker line');
  const pdf = app('js/ov-pdf.js'); assert.ok(/OV\.pres\.notHeld\(state, it\)/.test(pdf) && /broker = !not && \(has \|\| it\.ffBroker\)/.test(pdf), 'the PDF the same (rule 17)');
});

/* ---------- (F) ---------- */
function lenaNewHome(two) {
  const ff = clone(LV.FF);
  ff.l.debts = [{ d: { type: 'Home loan', prov: 'Bank C', desc: 'Home loan - Town C', bal: 'R 1 600 000.00', sinst: 'R 14 000.00', term: '300 months', payer: 'Spouse' } }];
  if (two) ff.l.debts.push({ d: { type: 'Home loan', prov: 'Bank D', desc: 'Flat - Town D', bal: 'R 700 000.00', inst: 'R 6 000.00', term: '240 months', payer: 'Client' } });
  const s = LV.build(OV, ff); check.settleAll(s); return s;
}
/* Studio 3.10.24 (item 1, Paul 12/12 14:53): REVERSED for schedules. A current policy schedule keeps the debt it PRINTS (name, balance, term); its bank and instalment come from the documents of that time, never from the
   current Fact Find. The Fact Find's newer home loan is one small amber note in the Checks panel (as 3.10.15 E); a quote of the same amount and term takes the current Fact Find's debt (tests/overview-studio31024.test.js). */
test('(F, as reversed by Studio 3.10.24 item 1) a policy schedule\'s older home debt keeps the schedule\'s own name, the printed cover and no bank or payer rule from the latest Fact Find; one amber check names the Fact Find\'s home loan', () => {
  const s = lenaNewHome(false), p = s.blocks.policies.items.filter(i => !i.removed)[0], l = calc.activeLines(p).filter(x => x.type === 'debt')[0];
  assert.strictEqual(l.debt, 'House - Ridgeway', 'the schedule\'s own name');
  assert.strictEqual(l.bank || '', '', 'no bank from the current Fact Find');
  assert.notStrictEqual(l.paidBy, 'spouse', 'the current Fact Find\'s payer of ANOTHER balance is not this debt\'s');
  assert.strictEqual(l.life.monthly, 12400, 'the instalment of its own time stays');
  assert.strictEqual(l.life.lump, 1250000, 'the printed cover stays as printed');
  assert.ok(!l.docDebt);
  const ps = check.run(s, { ran: true }).problems;
  const f = ps.filter(x => x.id === 'debt.ffname' && x.line === l.id); assert.strictEqual(f.length, 1); assert.strictEqual(f[0].severity, 'amber'); assert.match(f[0].message, /^House - Ridgeway: Fact Find: Home loan - Town C \(Bank C\)\.$/);
  assert.ok(!ps.some(x => x.id === 'debt.gone'), 'no "no longer lists it" note: it is the same home loan');
  /* a quote of ANOTHER amount and term is not renamed */
  const q = quoteOf(s, LV.CP.shortfall); assert.strictEqual(calc.activeLines(q).filter(x => x.type === 'debt')[0].debt, 'House - Ridgeway');
});
test('(F) two home loans in the Fact Find: never guessed: the schedule\'s name stays and the amber note says the Fact Find no longer lists it', () => {
  const s = lenaNewHome(true), p = s.blocks.policies.items.filter(i => !i.removed)[0], l = calc.activeLines(p).filter(x => x.type === 'debt')[0];
  assert.strictEqual(l.debt, 'House - Ridgeway');
  assert.strictEqual(check.run(s, { ran: true }).problems.filter(x => x.id === 'debt.gone').length, 1);
  assert.strictEqual(calc.debtKind('Vehicle finance'), 'vehicle'); assert.strictEqual(calc.debtKind('House - Elmwood (Primary)'), 'home'); assert.strictEqual(calc.debtKind('Boat - Model X'), '');
});
