'use strict';
/* Fact Find 6.7 (Paul 14/12, F1-F16 and the voice-log faults): each test fails on 6.6. Invented clients only. */
const test = require('node:test'), assert = require('node:assert');
const base = process.env.FF_APP || require('path').join(__dirname, '..', 'app');
global.window = global.window || {};
const schema = require(base + '/js/schema.js'), calc = require(base + '/js/calc.js'), store = require(base + '/js/store.js');
const fresh = () => store.blank();
const set = (s, id, v, st) => store.setField(s, id, v, st || 'typed');
const v = (s, id) => s.f[id] && s.f[id].v;

test('F15: the policy ACI fills EMPTY ACI value boxes whatever their status, and the Dread cover follows', () => {
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  ['lc_f_aciv', 'pd_f_aciv', 'ip_aciv', 'dd_aciv'].forEach(id => { s.f[id] = { v: '', st: 'empty' }; });
  s.f.dd_cover = { v: '', st: 'empty' };
  set(s, 'br_aci', '10%', 'confirmed'); set(s, 'br_dd_cover', 'R 640 250.00', 'confirmed');
  ['lc_f_aciv', 'pd_f_aciv', 'ip_aciv', 'dd_aciv'].forEach(id => assert.strictEqual(v(s, id), '10%', id));
  assert.strictEqual(v(s, 'dd_cover'), 'R 640 250.00');
  const t = fresh(); store.addRow(t, 'risk', { prov: 'BrightRock' }); t.f.br_aci = { v: '10%', st: 'confirmed' }; t.f.lc_f_aciv = { v: '7%', st: 'typed' }; store.brFollow(t);
  assert.strictEqual(v(t, 'lc_f_aciv'), '7%', 'a typed figure is never written over by the follow');
});
test('F15: a saved file with empty ACI boxes is filled when it is opened', () => {
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  const j = JSON.parse(store.toJSON(s)); j.f.br_aci = { v: '9%', st: 'confirmed' }; j.f.lc_f_aciv = { v: '', st: 'empty' }; j.f.ip_aciv = { v: '', st: 'empty' };
  const o = store.fromJSON(JSON.stringify(j)); assert.strictEqual(v(o, 'lc_f_aciv'), '9%'); assert.strictEqual(v(o, 'ip_aciv'), '9%');
});
test('F16: the Current BrightRock policy block is never shown, its ids are kept', () => {
  const b = schema.sections.find(x => x.id === 'calc').blocks.find(x => /Current BrightRock policy/.test(x.title || ''));
  const s = fresh(); store.addRow(s, 'risk', { prov: 'BrightRock' });
  assert.strictEqual(calc.showIf(b.cond, store.ctxFor(s)), false);
  assert.ok(schema.fieldsById.br_aci && schema.fieldsById.br_dd_cover);
});
test('F14: Short-term (Cameron) has the broker-on-record choice, set by itself when Cameron is the broker, and no referral is made', () => {
  assert.ok(schema.fieldsById.ref_sti.o.includes('Already with Cameron (broker on record)'));
  const s = fresh(); set(s, 'sti', 'Yes'); set(s, 'sti_broker', 'Cameron Maritz');
  assert.strictEqual(v(s, 'ref_sti'), 'Already with Cameron (broker on record)');
  const actions = require(base + '/js/actions.js'); const f = actions.facts ? actions.facts(s) : null;
  if (f && f.referrals) assert.ok(!f.referrals.some(r => r.who === 'Cameron'), 'no Cameron referral');
  set(s, 'sti_broker', 'Other broker'); assert.notStrictEqual(v(s, 'ref_sti'), 'Already with Cameron (broker on record)', 'another broker: the default goes');
  const t = fresh(); set(t, 'ref_sti', 'Not required'); set(t, 'sti', 'Yes'); set(t, 'sti_broker', 'Cameron Maritz'); assert.strictEqual(v(t, 'ref_sti'), 'Not required', 'a typed answer stays');
});

/* ---- F11 (Paul 14/12 11:10): the benefit-led Benefit change quote, in both lanes ---- */
const A = require(base + '/js/actions.js'), SUM = require(base + '/js/summary.js'), VAL = require(base + '/js/validate.js');
const REQ = 'Request a quote';
const chgClient = () => { const s = fresh(); set(s, 'fname', 'Nomsa'); set(s, 'pr_life', schema.PRIORITY); store.addRow(s, 'risk', { prov: 'BrightRock' }); return s; };

test('F11: a Benefit change quote in both lanes: request, type, policy number (insurer on the standard side), and a What to change list', () => {
  const life = schema.sections.find(x => x.id === 'prio').blocks.filter(b => b.pri === 'life' && b.row === 'chg');
  assert.deepStrictEqual(life.map(b => b.lane), ['br', 'std']);
  assert.deepStrictEqual(life.map(b => b.fields.map(f => f.id).join() + '|' + b.list), ['bf_chg_req,bf_chg_type,bf_chg_pol|bfchg', 'chg_req,chg_type,chg_ins,chg_pol|chgq']);
  ['bfchg', 'chgq'].forEach(k => {
    assert.deepStrictEqual(schema.lists[k].cols.map(c => c.k), ['ben', 'chg', 'amt', 'note']);
    assert.deepStrictEqual(schema.lists[k].cols[1].o, ['Add', 'Increase to', 'Increase by', 'Remove', 'Keep as is']);
    assert.ok(schema.lists[k].cols[0].o.includes('Severe illness') && schema.lists[k].cols[0].o.includes('Income protector'));
  });
  assert.ok(!life.some(b => b.fields.some(f => /monthly|amount/i.test(f.l))), 'no monthly amount is asked');
});

test('F11: the action point names the policy and each change; no "monthly amount is missing"; never a reduced quote', () => {
  const s = chgClient();
  set(s, 'bf_chg_req', REQ); set(s, 'bf_chg_type', 'Servicing'); set(s, 'bf_chg_pol', '40012345');
  store.addRow(s, 'bfchg', { ben: 'Severe illness', chg: 'Add', amt: 'R 500 000.00' });
  store.addRow(s, 'bfchg', { ben: 'Life cover', chg: 'Increase to', amt: 'R 2 000 000.00' });
  store.addRow(s, 'bfchg', { ben: 'Income protector', chg: 'Keep as is' });
  const pts = A.local(s).join('\n');
  assert.match(pts, /Request a BrightRock servicing benefit change quote on policy 40012345: add severe illness of R ?500 000(?:\.00)?, increase life cover to R ?2 000 000(?:\.00)?, keep income protector as is\./);
  assert.ok(!/reduced quote/i.test(pts));
  const q = A.facts(s).quotes.find(x => x.quote === 'Benefit change quote');
  assert.ok(q && !q.monthly_amount && q.changes.length === 3);
  const w = JSON.stringify(VAL.check(store.ctxFor(s)));
  assert.ok(!/monthly amount is missing/.test(w));
  set(s, 'chg_req', REQ); set(s, 'chg_type', 'New Business'); set(s, 'chg_ins', 'Old Mutual');
  store.addRow(s, 'chgq', { ben: 'Lump sum disability', chg: 'Remove' });
  assert.match(A.local(s).join('\n'), /Request a standard new business benefit change quote from Old Mutual: remove lump sum disability\./);
});

test('F11: the PDF prints the request and What to change; the area summary names the changes', () => {
  const s = chgClient(); set(s, 'bf_chg_req', REQ); set(s, 'bf_chg_type', 'Servicing'); store.addRow(s, 'bfchg', { ben: 'Household protector', chg: 'Increase by', amt: 'R 1 000.00' });
  const pdfSrc = require('fs').readFileSync(base + '/js/pdf.js', 'utf8');
  assert.match(pdfSrc, /chg: 'Benefit change quote'/); assert.match(pdfSrc, /What to change:/);
  const lines = SUM.local ? SUM.local(s, 'life') : null;
  const txt = JSON.stringify(lines || SUM.areaData(s, 'life'));
  assert.match(txt, /benefit change quote|bfchg/i);
});

/* ---- F13 (Paul 14/12): the spouse is also a client: her or his own Fact Find pre-fills the spouse's details ---- */
const spouseFile = o => JSON.stringify({ app: 'wr-fact-find', schema: '6.7', f: Object.fromEntries(Object.entries(Object.assign({ fname: 'Lerato', sname: 'Mokoena', cell: '082 555 0199', occ: 'Teacher', marr_date: '14/03/2010' }, o || {})).map(([k, v]) => [k, { v: v, st: 'confirmed' }])), l: {} });
test('F13: the spouse\'s telephone, occupation and date of marriage come from the spouse\'s own Fact Find, amber, empty boxes only', () => {
  const s = fresh(); set(s, 'fname', 'Sipho'); set(s, 'sname', 'Mokoena'); set(s, 'marital', 'Married in community of property'); set(s, 'sp_name', 'Lerato');
  assert.deepStrictEqual(store.spouseWho(s), { fname: 'Lerato', sname: 'Mokoena' });
  set(s, 'sp_occ', 'Nurse', 'confirmed');
  const got = store.spouseFill(s, spouseFile());
  assert.deepStrictEqual(got.sort(), ['marr_date', 'sp_tel']);
  assert.deepStrictEqual([v(s, 'sp_tel'), s.f.sp_tel.st, v(s, 'marr_date'), s.f.marr_date.st], ['082 555 0199', 'verify', '14/03/2010', 'verify']);
  assert.strictEqual(v(s, 'sp_occ'), 'Nurse', 'a confirmed answer is never written over');
  const t = fresh(); set(t, 'fname', 'Sipho'); set(t, 'sname', 'Mokoena'); set(t, 'marital', 'Married in community of property'); set(t, 'sp_name', 'Lerato');
  assert.deepStrictEqual(store.spouseFill(t, spouseFile({ fname: 'Thabo' })), [], 'another person\'s file fills nothing');
  assert.deepStrictEqual(store.spouseFill(t, spouseFile({ fname: 'Sipho' })), [], 'the client\'s own file is never the spouse\'s');
  const ui = require('fs').readFileSync(base + '/js/ui.js', 'utf8');
  assert.match(ui, /function spouseSoon\(\)/); assert.match(ui, /FU\.factFindFile\(\{ sname: who\.sname, fname: who\.fname \}, false\)/);
});
