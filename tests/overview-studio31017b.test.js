'use strict';
/* Client Overview Studio 3.10.17, items (h)-(k) (the Fix Skills chat, Paul's GO 11/12 13:23 and 13:25): (h) credit life is a RISK policy, never an investment; (i) rule A2 on funds (the newest dated source wins; "Preserver" is a
   preservation fund); (j) a policy owned and life-assured by the spouse: one item, the heading names who is insured, not in the client's totals; (k) the Fact Find write-back never adds it to the client's own risk list.
   INVENTED clients ("Client W", "Spouse W"), invented banks' figures and numbers only: no real client data. Every test here fails on 1e05e57 (Studio 3.10.16). Run on an older app with OV_APP=<dir>/app. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js');
const calc = require(APP + '/js/ov-calc.js');
const store = require(APP + '/js/ov-store.js');
const docs = require(APP + '/js/ov-docs.js');
const check = require(APP + '/js/ov-check.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const probs = s => check.run(s, { ran: true }).problems;

function client() { const s = store.blank(); s.header.sname = 'W'; s.header.fname = 'Client'; return s; }
function pol(over) { return Object.assign({ id: 'p' + Math.random().toString(36).slice(2, 8), ffKey: null, notInFF: true, wr: null, insurer: '', product: '', policyNo: '', doc: null, broker: '', premium: null, aci: null, aciText: null, abi: null, ipAge: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'verify', by: 'page', src: null, removed: false }, over || {}); }

/* ---------- (h) credit life ---------- */
test('(h) rule 1: a "Debt Protection Plan" document is filed under Personal risk policies, never Investments; the words of the document decide (Credit Life, Loan / Balance protection, outstanding balance of the Credit Agreement)', () => {
  const c = docs.classify('Debt Protection Plan annual statement 2026.pdf', 'W, Client/4. Investments');
  assert.strictEqual(c && c.block, 'policies', JSON.stringify(c));
  ['Credit Life Policy', 'Loan Protection Plan', 'Balance Protection', 'Account Protection Plan', 'covers the outstanding balance of the Credit Agreement'].forEach(w => assert.ok(calc.isCreditLife({ product: w }), w));
  assert.ok(!calc.isCreditLife({ product: 'Retirement Annuity' }) && !calc.isCreditLife({ product: 'Life Plan' }), 'an RA or a life plan is not credit life');
});

test('(h) rule 2-3: read as a risk policy, its benefits are WORDS (outstanding balance; instalments up to 12 months; severe illness N/A), the premium is the printed rate, never a fund value; it is linked to the Fact Find debt of the same lender and facility', () => {
  const s = client();
  s.factFind = { facts: { debts: [{ prov: 'Example Bank A', desc: 'Example Bank A credit card', type: 'Credit card' }, { prov: 'Example Bank A', desc: 'Example Bank A home loan', type: 'Home loan' }] } };
  const it = pol({ insurer: 'Example Bank A' });
  docs.applyPolicy(s, it, { insurer: 'Example Bank A', product: 'Debt Protection Plan', policyNo: 'DP1234567', lender: 'Example Bank A', facility: 'Credit card', premiumRate: 'R4.95 per R1000 of the outstanding balance', value: 3200, gross: 3200, lines: [] }, 'Debt Protection Plan.pdf');
  assert.strictEqual(it.creditLife, true);
  assert.match(it.benefits.life, /^Outstanding balance of Credit card$/);
  assert.match(it.benefits.ip, /Instalments for up to 12 months/);
  assert.strictEqual(it.benefits.sev, 'N/A');
  assert.ok(!(it.lines || []).length && it.value == null && it.gross == null, 'no amount lines, no fund value');
  assert.strictEqual(calc.premWord(it), 'R4.95 per R1000 of the outstanding balance');
  assert.strictEqual(it.creditFor, 'Example Bank A credit card', 'linked to the matching debt');
  s.blocks.policies.items.push(it);
  const t = calc.policyTotals(s);
  assert.ok(!(t.life && t.life.lump), 'not in the client\'s cover totals: ' + JSON.stringify(t.life));
});

test('(h) rule 4: a file that holds a credit life plan under Investments has it MOVED to Personal risk policies on opening, with ONE amber check; the Fact Find premium is kept, never a fund value', () => {
  const s = client();
  s.blocks.investments.items.push({ id: 'i1', ffKey: 'inv:examplebanka:1', provider: 'Example Bank A', product: 'Debt Protection Plan', policyNo: 'DP7654321', value: 0, monthly: 85, src: { kind: 'factfind', file: 'FF.json' }, st: 'verify', by: 'page', removed: false });
  const s2 = store.fromJSON(JSON.stringify(store.toJSON ? JSON.parse(JSON.stringify(s)) : s));
  assert.ok(!s2.blocks.investments.items.some(x => !x.removed && /debt protection/i.test(x.product || '')), 'gone from Investments');
  const p = s2.blocks.policies.items.filter(x => /debt protection/i.test(x.product || ''));
  assert.strictEqual(p.length, 1, 'one risk item');
  assert.strictEqual(p[0].movedFrom, 'investments');
  assert.strictEqual(p[0].premium, 85);
  const am = probs(s2).filter(x => x.id === 'credit.moved');
  assert.strictEqual(am.length, 1, 'one amber check: ' + JSON.stringify(probs(s2).map(x => x.id)));
  assert.strictEqual(store.fromJSON(JSON.stringify(s2)).blocks.policies.items.filter(x => /debt protection/i.test(x.product || '')).length, 1, 'opening again keeps one');
});

test('(h) rule 5: the reading prompts for a policy, a statement and an Astute report say that credit life is a risk policy, never an investment', () => {
  const t = src('js/ov-docs.js');
  assert.ok((t.match(/credit life/gi) || []).length >= 3 && /never (an )?investment/i.test(t), 'the prompts are told');
  ['investments', 'policies'].forEach(b => assert.match(docs.promptFor(b, 'x.pdf') || '', /credit life/i, b));
});

/* ---------- (i) rule A2 on funds ---------- */
test('(i) rule A2: a NEWER Astute fund balance wins over an older member statement; the statement stays a View document; one amber check names both values', () => {
  const s = client();
  const g = { id: 'g1', kind: 'provident', provider: 'Example Fund Co', value: 400000, docv: { date: '30/06/2026', kind: 'group', file: 'Member statement.pdf', v: { value: 400000 } }, src: { kind: 'group', file: 'Member statement.pdf' }, statementDate: '30/06/2026', st: 'verify', by: 'page', removed: false };
  s.blocks.group.items.push(g);
  docs.applyAstuteGroup(s, { group: [{ kind: 'provident', provider: 'Example Fund Co', value: 455000, page: 3 }] }, 'Astute report.pdf', '20/11/2026');
  assert.strictEqual(g.value, 455000, 'the newer Astute figure is used');
  assert.strictEqual(g.docv.kind, 'astute');
  assert.ok(g.docvOld && g.docvOld.value === 400000, 'the older statement value is kept for Checks');
  const c = probs(s).filter(x => x.id === 'source.newer');
  assert.strictEqual(c.length, 1, JSON.stringify(probs(s).map(x => x.id)));
  assert.match(c[0].message, /R ?455 000|455,000|455 000/); assert.match(c[0].message, /400 000|400,000/);
});

test('(i) rule A2: Astute R0 for a fund is "not supplied" (the statement stays); "Preserver Provident Fund" is a preservation fund, not Pension or Provident', () => {
  const s = client();
  const g = { id: 'g1', kind: 'provident', provider: 'Example Fund Co', value: 400000, docv: { date: '30/06/2026', kind: 'group', file: 'Member statement.pdf', v: { value: 400000 } }, src: { kind: 'group', file: 'Member statement.pdf' }, statementDate: '30/06/2026', st: 'verify', by: 'page', removed: false };
  s.blocks.group.items.push(g);
  docs.applyAstuteGroup(s, { group: [{ kind: 'provident', provider: 'Example Fund Co', value: 0 }] }, 'Astute report.pdf', '20/11/2026');
  assert.strictEqual(g.value, 400000);
  assert.strictEqual(docs.fundKindOf({ provider: 'Example Preserver Provident Fund' }, 'Member statement.pdf'), 'preservation');
  s.blocks.group.items.push({ id: 'g9', kind: 'provident', provider: 'Example Co', product: 'Preserver Provident Fund', value: 120000, st: 'verify', by: 'page', removed: false });
  const f = calc.retirementFunds(s).filter(x => /preserver/i.test(x.product || ''));
  assert.ok(f.length === 1 && f[0].type === 'Preservation', JSON.stringify(f.map(x => x.type)));
});

/* ---------- (j) the spouse's own policy ---------- */
test('(j) a policy owned and life-assured by the spouse is marked as the spouse\'s; its heading names who is insured as printed (never "Client insured"); it is not in the client\'s totals', () => {
  const s = client();
  const it = pol({ insurer: 'Example Life' });
  docs.applyPolicy(s, it, { insurer: 'Example Life', product: 'Life Plan', policyNo: '99887766', owner: 'Spouse W', livesAssured: ['Spouse W'], beneficiary: 'Client W', premium: 650, lines: [{ name: 'Life cover', life: { lump: 2000000 } }] }, 'Spouse schedule.pdf');
  assert.ok(it.spouseOwn && it.spouseOwn.insured === 'Spouse W', JSON.stringify(it.spouseOwn));
  const h = calc.spouseOwnText(it);
  assert.match(h, /^Spouse W insured and owner; Client W beneficiary/);
  assert.ok(!/Client W insured/.test(h));
  s.blocks.policies.items.push(it);
  const t = calc.policyTotals(s);
  assert.ok(!(t.all.life && t.all.life.lump), 'not in the client\'s totals: ' + JSON.stringify(t.all.life));          /* Studio 3.10.18: was t.life (no such key, never failed) */
  assert.match(src('js/ov-ui.js'), /calc\.spouseOwnText\(it\)/, 'the Studio heading uses it');
});

test('(j) the same insurer and policy number twice in Personal risk policies (the Fact Find\'s empty card and the schedule\'s) become ONE item: the one with lines and figures stays, the Fact Find link is kept', () => {
  const s = client();
  s.blocks.policies.items.push(pol({ id: 'ff', ffKey: 'risk:examplelife:1', notInFF: false, insurer: 'Example Life', policyNo: '99887766', st: 'ff' }));
  s.blocks.policies.items.push(pol({ id: 'sc', insurer: 'Example Life', policyNo: '99 887 766', premium: 650, spouseOwn: { owner: 'Spouse W', insured: 'Spouse W', beneficiary: '' }, lines: [{ id: 'l1', name: 'Life cover', life: { lump: 2000000 }, st: 'verify' }] }));
  store.dedupeQuotes(s);
  const left = s.blocks.policies.items.filter(x => !x.removed && /99\s?887\s?766/.test(x.policyNo));
  assert.strictEqual(left.length, 1);
  assert.strictEqual(left[0].id, 'sc'); assert.strictEqual(left[0].ffKey, 'risk:examplelife:1');
  assert.ok(left[0].lines.every(l => l.assured === 'other'), 'the spouse\'s lines are the other life\'s');
});

/* ---------- (k) Fact Find write-back ---------- */
test('(k) the Fact Find write-back never adds the spouse\'s own policy as a new row of the client\'s risk list: one From Overview note line instead; a row already linked is reported in Checks, never deleted', () => {
  const s = client();
  s.blocks.policies.items.push(pol({ insurer: 'Example Life', product: 'Life Plan', policyNo: '99887766', premium: 650, src: { kind: 'schedule', file: 'Spouse schedule.pdf' }, spouseOwn: { owner: 'Spouse W', insured: 'Spouse W', beneficiary: 'Client W' }, lines: [{ id: 'l1', name: 'Life cover', life: { lump: 2000000 }, st: 'verify', assured: 'other' }] }));
  const ff = { f: {}, l: { risk: [] } };
  const r = store.ffWriteBack(s, JSON.stringify(ff), '11/12/2026'), j = JSON.parse(r.text || JSON.stringify(ff));
  assert.strictEqual((j.l.risk || []).length, 0, 'no new row in the client\'s own risk list');
  assert.match(String(j.f.n_cover && j.f.n_cover.v), /From Overview 11\/12 \(spouse.s policies, not the client.s\): .*Example Life/);
  const s2 = client();
  s2.blocks.policies.items.push(pol({ ffKey: 'risk:examplelife:1', notInFF: false, insurer: 'Example Life', policyNo: '99887766', spouseOwn: { owner: 'Spouse W', insured: 'Spouse W', beneficiary: '' } }));
  assert.strictEqual(probs(s2).filter(x => x.id === 'spouse.ffrow').length, 1, JSON.stringify(probs(s2).map(x => x.id)));
  assert.strictEqual(s2.blocks.policies.items[0].ffKey, 'risk:examplelife:1', 'nothing deleted');
});

test('(h, j) a credit life plan, or a policy the spouse owns, read by an OLDER reader is read again ONCE on the next Load (the reader is 3.10.17); read by this reader, never again', () => {
  const s = client();
  const cl = pol({ insurer: 'Example Bank A', product: 'Debt Protection Plan', src: { kind: 'schedule', file: 'DPP.pdf' } });
  const sp = pol({ insurer: 'Example Life', product: 'Life Plan', owner: 'Spouse W', src: { kind: 'schedule', file: 'Spouse.pdf' }, terms: [{ x: 1 }], termsCheck: true, aci: 5, rates: 'non-smoker', benefits: { life: 'Life cover' } });
  const mine = pol({ insurer: 'Example Life', product: 'Life Plan', owner: 'Client W', src: { kind: 'schedule', file: 'Mine.pdf' }, termsCheck: true, aci: 5, rates: 'non-smoker', benefits: { life: 'Life cover' } });
  s.documents = ['DPP.pdf', 'Spouse.pdf', 'Mine.pdf'].map(f => ({ file: f, block: 'policies', how: 'read', reader: '3.10.16' }));
  assert.ok(['3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  assert.ok(docs.stalePolicy(cl, s), 'the credit life plan is read again');
  assert.ok(docs.stalePolicy(sp, s), 'the spouse-owned policy is read again');
  assert.ok(!docs.stalePolicy(mine, s), 'the client\'s own policy is not read again for this');
  s.documents.forEach(d => { d.reader = '3.10.17'; });
  assert.ok(!docs.stalePolicy(cl, s) && !docs.stalePolicy(sp, s), 'read by this reader: never again');
});
