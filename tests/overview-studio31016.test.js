'use strict';
/* Client Overview Studio 3.10.16 (Paul's GO 11/12 11:01, the brief of WR Skills Fixes 1, built against Paul's Rules Register): items 1 (A9), 2 (B4), 3 (A10), 5 (flaw 2), 6 (flaw 4), 7 (flaw 10 / A3) and the R20 wording rule
   (C1). Item 4 (the Presentation headings) is proved on the real page by tests/browser/t-overview-studio31016.js. INVENTED client ("Client V"), invented numbers, banks, towns, children and figures only: no real client data.
   Every test here except the R20 guard fails on 920253a (Studio 3.10.15). Run on an older app with OV_APP=<dir>/app. */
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
const clone = o => JSON.parse(JSON.stringify(o));
const probs = (s, id) => check.run(s, { ran: true }).problems.filter(x => x.id === id);

const FFJ = () => ({ app: 'wr-fact-find', schema: '6.6', f: { fname: { v: 'Client' }, sname: { v: 'V' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 2 100.00', broker: 'Paul K', pno: '700000002' } }],
    kids: [{ d: { name: 'Ann', sname: 'V', dob: '15/03/2017', cost: 'R 4 000.00' } }, { d: { name: 'Ben', sname: 'V', dob: '20/08/2020', cost: 'R 3 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Bank N', desc: 'House - New Town (Primary)', bal: 'R 1 200 000.00', inst: 'R 11 000.00', term: '240' } }] } });
const FILE = 'BrightRock PS - 700000002.pdf';
const READ = o => Object.assign({ insurer: 'BrightRock', product: 'Life Plan', policyNo: '700000002', premium: 2100, premIncl: 2100, premExcl: 2080, policyFee: 20, aci: 10, abi: 3,
  lines: [{ type: 'child', name: 'Ann', sname: 'V', age: 9, life: { lump: 500000, monthly: 4000 }, lsd: { lump: 450000, monthly: 4000 } }, { type: 'child', name: 'Ben', sname: 'V', age: 6, life: { lump: 400000, monthly: 3000 }, lsd: { lump: 350000, monthly: 3000 } },
    { type: 'debt', debt: 'House - Old Town', bank: '', term: '240 months', life: { lump: 1200000 } }, { type: 'death', life: { lump: 600000 } }] }, o || {});
const build = () => {
  const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json');
  const it = calc.active(s.blocks.policies.items).filter(x => /bright/i.test(x.insurer))[0];
  docs.applyPolicy(s, it, READ(), FILE); check.settleAll(s); return { s, it };
};
const pol = s => calc.active(s.blocks.policies.items).filter(x => x.policyNo === '700000002')[0];
const kid = (x, nm) => calc.activeLines(x).filter(l => l.type === 'child' && l.name === nm)[0];

/* ---------- item 1: rule A9, the newest classic overview ---------- */
const FNA = { insurer: 'BrightRock', number: '100000081', date: '01/12/2026', premium: 1500, lines: [{ type: 'death', life: { lump: 600000, monthly: null } }] };
const OV23 = { date: '01/06/2023', blocks: [{ kind: 'fna', number: '100000081', deathIncomePortion: 5000 }] };
const OV25 = { date: '01/06/2025', blocks: [{ kind: 'fna', number: '100000081', deathIncomePortion: 0 }] };
test('1 (A9): several classic overviews give the same item a figure: the LATEST overview\'s is used (its R0 too), in either order, and an amber note names the older one with both figures and both dates', () => {
  for (const order of [[OV23, OV25], [OV25, OV23]]) {
    const { s } = build(), q = docs.applyQuote(s, 'fna', clone(FNA), 'BR FNA - 100000081.pdf').quote;
    order.forEach(o => { docs.applyOldFigures(s, clone(o), 'WR Overview - ' + o.date.replace(/\//g, '.') + ' - (V, Client).xlsx', o.date); check.settleAll(s); });
    const de = calc.activeLines(q).filter(l => l.type === 'death')[0];
    assert.strictEqual(de.life.monthly, 0, 'the 2025 overview\'s R0 (order ' + order.map(o => o.date).join(' then ') + ')');
    const ms = probs(s, 'old.ovdiff').map(x => x.message);
    assert.strictEqual(ms.length, 1, ms.join(' | '));
    assert.match(ms[0], /newest classic overview \(01\/06\/2025\) prints R0\.00; an older one \(01\/06\/2023\) printed R5,000\.00 - the newest is used/);
  }
  /* the same figure in both: no note */
  const { s } = build(); docs.applyQuote(s, 'fna', clone(FNA), 'BR FNA - 100000081.pdf');
  docs.applyOldFigures(s, clone(OV23), 'WR Overview - 01.06.23 - (V, Client).xlsx', '01/06/2023'); docs.applyOldFigures(s, Object.assign(clone(OV25), { blocks: [{ kind: 'fna', number: '100000081', deathIncomePortion: 5000 }] }), 'WR Overview - 01.06.25 - (V, Client).xlsx', '01/06/2025'); check.settleAll(s);
  assert.strictEqual(probs(s, 'old.ovdiff').length, 0);
});

/* ---------- item 2: rule B4, a debt line's name from the Fact Find ---------- */
/* Studio 3.10.24 (item 1, Paul 12/12 14:53): REVERSED for schedules: a current policy schedule keeps the debt name it prints and takes no bank from the current Fact Find; the Fact Find's name is one small amber note
   (3.10.15 E). B4 stays for QUOTES, matched by amount and term (tests/overview-studio31024.test.js). */
test('2 (B4, as reversed for schedules by Studio 3.10.24 item 1): a schedule\'s debt line keeps its printed name; the Fact Find\'s name of the matched debt is one amber note in Checks; no bank from the current Fact Find; a name Paul typed is never replaced', () => {
  const { s } = build(), p = pol(s), d = calc.activeLines(p).filter(l => l.type === 'debt')[0];
  assert.strictEqual(d.debt, 'House - Old Town', 'the schedule\'s own name');
  assert.ok(!d.docDebt);
  assert.strictEqual(d.bank || '', '', 'no bank from the current Fact Find');
  assert.ok(probs(s, 'debt.ffname').some(x => /^House - Old Town: Fact Find: House - New Town \(Primary\) \(Bank N\)\.$/.test(x.message)));
  assert.strictEqual(check.settleAll(s), 0, 'settled once, nothing changes the second time');
  /* another balance: the printed cover and the printed name stay */
  { const s2 = store.blank(); store.fillFromFactFind(s2, JSON.stringify(FFJ()), 'ff.json'); const it2 = calc.active(s2.blocks.policies.items)[0]; const R = READ(); R.lines[2].life.lump = 900000; docs.applyPolicy(s2, it2, R, FILE); check.settleAll(s2);
    const d2 = calc.activeLines(pol(s2)).filter(l => l.type === 'debt')[0];
    assert.strictEqual(d2.debt, 'House - Old Town'); assert.ok(!d2.docDebt); assert.strictEqual(d2.life.lump, 900000, 'the printed cover stays'); }
  /* typed */
  const ix = s.blocks.policies.items.indexOf(p), li = p.lines.indexOf(d);
  store.setPath(s, 'blocks.policies.items.' + ix + '.lines.' + li + '.debt', 'House - Typed'); check.settleAll(s);
  assert.strictEqual(d.debt, 'House - Typed');
});

/* ---------- item 3: rule A10, a member's statement beats a booklet ---------- */
const BOOK = { provider: 'Test Provident Fund', fundName: 'Test Provident Fund', statementDate: '30/09/2026', broker: 'Consultant Q', contribWords: 'EE 7% ER 7%', value: null, policyNo: null, docType: 'booklet' };
const MEMB = { provider: 'Test Provident Fund', fundName: 'Test Provident Fund', statementDate: '30/09/2026', value: 250000, policyNo: 'M0001', memberName: 'Client V', contribWords: 'EE 5.00% ER 5.00%', docType: 'member' };
test('3 (A10): a member\'s own statement beats a fund booklet of the SAME date for the value, the source and the View statement order; the booklet is never a figure, a broker on record or a contribution; told apart by content, the file name a hint', () => {
  for (const first of ['book', 'memb']) {
    const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json');
    const BF = 'Test Provident Fund Member Booklet 2026.pdf', MF = 'Member Fund Credit Estimate 30.09.26.pdf';
    const go = w => docs.placeGroupDoc(s, clone(w === 'book' ? BOOK : MEMB), w === 'book' ? BF : MF, { employer: '' });
    (first === 'book' ? ['book', 'memb'] : ['memb', 'book']).forEach(go);
    const f = calc.groupItems(s).filter(g => g.kind !== 'risk')[0];
    assert.strictEqual(f.value, 250000, 'the member\'s fund credit (' + first + ' first)');
    assert.strictEqual(f.src && f.src.file, MF, 'the source is the member statement');
    assert.notStrictEqual(f.docBroker, 'Consultant Q', 'the booklet\'s fund consultant is never the broker on record');
    assert.ok(!/7%/.test(f.contribWords || ''), 'never the booklet\'s contribution: ' + f.contribWords);
    assert.strictEqual(f.statements[0].file, MF, 'the member statement\'s View statement comes first');
    assert.ok(f.statements.some(x => x.file === BF && x.booklet === true), 'the booklet is attached, marked as one');
  }
  /* no docType (an older reading): the content decides, the file name second */
  assert.strictEqual(docs.isBooklet(Object.assign(clone(BOOK), { docType: null }), 'Fund Benefit Fact Sheet.pdf'), true);
  assert.strictEqual(docs.isBooklet(Object.assign(clone(MEMB), { docType: null }), 'Fund booklet copy.pdf'), false, 'a fund credit amount is a member statement whatever the file is called');
});

/* ---------- item 5: flaw 2, never by position ---------- */
test('5 (flaw 2): a figure from an older reading lands only on the SAME need line (type + child / debt name), never by its place: two ticked children read again in the other order keep their own figures', () => {
  const { s, it } = build(), p = pol(s);
  calc.activeLines(p).forEach(l => { l.st = 'confirmed'; l.by = 'person'; });
  const R = READ(); R.lines = [R.lines[1], R.lines[0], R.lines[2], R.lines[3]];          // the schedule lists Ben before Ann this time
  docs.applyPolicy(s, it, R, FILE); check.settleAll(s);
  assert.strictEqual(kid(pol(s), 'Ann').life.monthly, 4000); assert.strictEqual(kid(pol(s), 'Ben').life.monthly, 3000);
  assert.strictEqual(kid(pol(s), 'Ann').life.lump, 500000); assert.strictEqual(kid(pol(s), 'Ben').life.lump, 400000);
  assert.deepStrictEqual(check.run(s, { ran: true }).problems.filter(x => /^reread/.test(x.id)).map(x => x.message), [], 'nothing differs, so nothing is named');
});

/* ---------- item 6: flaw 4, two children with one name ---------- */
test('6 (flaw 4): two child lines read with the SAME first name take their names from the Fact Find children, by the age the document prints or by its own figures per child; never one child\'s name on the other; unproved: a note', () => {
  const dup = () => { const R = READ(); R.lines[1].name = 'Ann'; return R; };
  { const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json'); const it = calc.active(s.blocks.policies.items)[0]; docs.applyPolicy(s, it, dup(), FILE); check.settleAll(s);
    const p = pol(s); assert.ok(kid(p, 'Ann') && kid(p, 'Ben'), 'by age: ' + calc.activeLines(p).filter(l => l.type === 'child').map(l => l.name).join(', '));
    assert.strictEqual(kid(p, 'Ben').life.lump, 400000, 'the 6-year-old\'s line is Ben\'s'); assert.strictEqual(kid(p, 'Ben').docName, 'Ann', 'the name as read is kept');
    assert.strictEqual(probs(s, 'child.samename').length, 0); }
  /* no ages: the quote's own text per child decides */
  { const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(FFJ()), 'ff.json');
    const R = dup(); R.lines.forEach(l => { delete l.age; }); const q = docs.applyQuote(s, 'shortfallQuote', { insurer: 'BrightRock', number: '100000082', date: '01/12/2026', premium: 900, lines: R.lines }, 'BR Shortfall Quote - 100000082.pdf').quote;
    assert.strictEqual(calc.activeLines(q).filter(l => l.type === 'child' && l.name === 'Ann').length, 2, 'nothing proves it yet');
    check.settleAll(s); assert.strictEqual(probs(s, 'child.samename').length, 1, 'so the Checks panel names both lines');
    docs.fixChildren(q, 'Child Ann V R450 000.00 or R500 000.00 / R4 000.00 monthly\nChild Ben V R350 000.00 or R400 000.00 / R3 000.00 monthly', s); check.settleAll(s);
    assert.ok(kid(q, 'Ben') && kid(q, 'Ben').life.lump === 400000 && kid(q, 'Ann').life.lump === 500000, 'by the quote\'s own figures per child');
    assert.strictEqual(probs(s, 'child.samename').length, 0); }
  assert.ok(/"age": n \(the child\\'s age as printed for THIS child/.test(src('js/ov-docs.js')), 'the reading asks for each child\'s age');
});

/* ---------- item 7: flaw 10 / rule A3, ticked against typed ---------- */
test('7 (flaw 10, A3): the newest document\'s figure replaces one Paul only TICKED (named in Checks, the line to tick again); one he TYPED is never replaced (named, his kept); the same for the premium', () => {
  { const { s, it } = build(), p = pol(s); calc.activeLines(p).forEach(l => { l.st = 'confirmed'; l.by = 'person'; }); p.st = 'confirmed'; p.by = 'person';
    const R = READ({ premium: 2150, premIncl: 2150, premExcl: 2130 }); R.lines[0].life.monthly = 4500; docs.applyPolicy(s, it, R, FILE); check.settleAll(s);
    const a = kid(pol(s), 'Ann'); assert.strictEqual(a.life.monthly, 4500, 'the newest document\'s figure'); assert.notStrictEqual(a.st === 'confirmed' && a.by === 'person', true, 'to tick again');
    assert.ok(probs(s, 'reread.newer').some(x => /Ann/.test(x.message) && /gives R4,500\.00; you had ticked R4,000\.00 \(not typed\)/.test(x.message)));
    assert.strictEqual(pol(s).premium, 2150, 'a ticked premium too'); assert.ok(probs(s, 'reread.newer').some(x => /premium: the newest document gives R2,150\.00/.test(x.message))); }
  { const { s, it } = build(), p = pol(s), ix = s.blocks.policies.items.indexOf(p), li = p.lines.indexOf(kid(p, 'Ann'));
    store.setPath(s, 'blocks.policies.items.' + ix + '.lines.' + li + '.life.monthly', '4100', 'money'); store.setPath(s, 'blocks.policies.items.' + ix + '.premium', '2120', 'money'); check.settleAll(s);
    const R = READ({ premium: 2150, premIncl: 2150, premExcl: 2130 }); R.lines[0].life.monthly = 4500; docs.applyPolicy(s, it, R, FILE); check.settleAll(s);
    assert.strictEqual(kid(pol(s), 'Ann').life.monthly, 4100, 'typed: kept'); assert.strictEqual(pol(s).premium, 2120, 'a typed premium is kept');
    assert.ok(probs(s, 'reread.diff').some(x => /4,500/.test(x.message)) && !probs(s, 'reread.newer').some(x => /Ann/.test(x.message)));
    /* and it stays typed on the next reading */
    docs.applyPolicy(s, it, R, FILE); check.settleAll(s); assert.strictEqual(kid(pol(s), 'Ann').life.monthly, 4100); }
});

/* ---------- item 8: the R20 follows the document's own wording (rule C1); no code change: a guard ---------- */
test('8 (C1, guard): "including the policy fee" is used as printed, never + R20; "excluding policy fee of R20.00" (older documents) is printed + R20; neither wording is assumed for another document', () => {
  const x1 = { insurer: 'BrightRock' }; calc.readFee(x1, { premIncl: 1234.41, premExcl: null, policyFee: null, premium: 1234.41 }); assert.strictEqual(x1.premium, 1234.41);
  const x2 = { insurer: 'BrightRock' }; calc.readFee(x2, { premIncl: null, premExcl: 1214.40, policyFee: 20, premium: 1214.40 }); assert.strictEqual(x2.premium, 1234.40, 'printed + the R20 it names');
  const x3 = { insurer: 'BrightRock' }; calc.readFee(x3, { premIncl: 1234.41, premExcl: 1214.41, policyFee: 20, premium: 1234.41 }); assert.strictEqual(x3.premium, 1234.41, 'both printed: the including total, once');
  const x4 = { insurer: 'BrightRock' }; calc.readFee(x4, { premIncl: null, premExcl: 1214.40, policyFee: null, premium: 1214.40 }); assert.strictEqual(x4.premium, 1214.40, 'no fee printed: nothing assumed');
});

test('3.10.16: the version, the reader (a child\'s age, a group document\'s kind), the contract revision aaa and the cache tags', () => {
  assert.ok(['3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.strictEqual(schema.version, '0.1');
  assert.ok(['3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER); assert.strictEqual(docs.READS.childAge, '3.10.16');
  const c = src('../docs/OVERVIEW-DATA-CONTRACT.md'); assert.ok(/Revision aaa/.test(c) && ['docDebt', 'docWins', 'ovFigs', 'docName', '`age`', 'booklet', 'docType'].every(k => c.indexOf(k) >= 0), 'the contract names revision aaa and its keys');
  const h = src('overview.html'); ['css/overview.css', 'js/ov-schema.js', 'js/ov-calc.js', 'js/ov-check.js', 'js/ov-docs.js', 'js/ov-ui.js', 'js/ov-present.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0)))))))))), f));
});
