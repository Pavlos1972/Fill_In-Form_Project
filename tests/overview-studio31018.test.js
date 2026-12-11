'use strict';
/* Client Overview Studio 3.10.18 (the Fix Skills chat, Paul's GO 11/12 13:43 and 13:52; not mixed into 3.10.17): (l) a welcome letter always registers an item; (m) Fact Find rows with only the insurer merge with that
   insurer's schedules; (n) extra benefits with a R0.00 premium are kept as their own lines; (o) a strategy summary is not a quote, and the same file is never loaded twice; (p) the "Updated by the Overview" bar only for a real
   save in another tab after this page opened the client, with the date and the file name; (q) a benefit increase printed as words (abiText); (r) Afrikaans documents shown in English; (s) an Astute report read before 3.10.17 is
   read again once for rule A2.
   INVENTED clients, insurers ("Example Life", "Insurer X"), numbers and figures only: no real client data. Every test here fails on 3a77cf7 (Studio 3.10.17). Run on an older app with OV_APP=<dir>/app. */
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
const filesync = require(APP + '/js/filesync.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const probs = s => check.run(s, { ran: true }).problems;

function client() { const s = store.blank(); s.header.sname = 'Example'; s.header.fname = 'Client'; s.header.overviewDate = '11/12/2026'; return s; }
function pol(over) { return Object.assign({ id: 'p' + Math.random().toString(36).slice(2, 8), ffKey: null, notInFF: true, wr: null, insurer: '', product: '', policyNo: '', doc: null, broker: '', premium: null, aci: null, aciText: null, abi: null, ipAge: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'empty', src: null, by: 'page', removed: false }, over || {}); }

/* ---------- (l) a welcome letter always registers ---------- */
test('(l) a welcome / acceptance letter is a document that registers an item, wherever it sits (never a quote because it is in a Comparative Quotes folder)', () => {
  ['Welcome Letter - Example Life - 81234567.pdf', 'Example Life acceptance letter 81234567.pdf'].forEach(n => {
    const c = docs.classify(n, 'Example, Client \\ 6. Policy Schedules \\ Comparative Quotes');
    assert.ok(c && c.block === 'policies' && c.letter === true, n + ': ' + JSON.stringify(c));
  });
});

test('(l) an investment plan letter with no fund value goes to Investments: insurer, product, number, premium p.m., start, premium term, escalation; the value "Not on file"; an older letter gets ONE amber check', () => {
  const s = client();
  const data = { letter: true, letterDate: '15/03/2019', docKind: 'investment plan', insurer: 'Example Life', product: 'Focus Endowment Plan', policyNo: '81234567', premium: 1500, doc: '01/04/2019', premiumTerm: 'to 01/04/2034', escalation: '10% p.a.' };
  assert.ok(docs.isInvestLetter(data, { letter: true }), 'an investment plan letter');
  const r = docs.applyLetter(s, data, 'Welcome Letter - Example Life - 81234567.pdf');
  const it = r.item;
  assert.ok(r.added && s.blocks.investments.items.indexOf(it) >= 0, 'added to Investments');
  assert.deepStrictEqual([it.provider, it.product, it.policyNo, it.monthly, it.startDate, it.premiumTerm, it.escalation], ['Example Life', 'Focus Endowment Plan', '81234567', 1500, '01/04/2019', 'to 01/04/2034', '10% p.a.']);
  assert.strictEqual(it.gross, null, 'no fund value is made up');
  assert.strictEqual(calc.invShow(calc.personalInvestments(s)).gross, calc.NOT_ON_FILE, 'the value reads Not on file');
  assert.match(calc.letterText(it), /^Welcome letter 15\/03\/2019 · premium term to 01\/04\/2034 · escalation 10% p\.a\.$/);
  const old = probs(s).filter(p => p.id === 'letter.old');
  assert.strictEqual(old.length, 1, JSON.stringify(old));
  assert.strictEqual(old[0].message, 'Figures from the 2019 welcome letter - request a current schedule.');
  assert.strictEqual(old[0].severity, 'amber');
  it.letter.date = '01/02/2026'; assert.ok(!probs(s).some(p => p.id === 'letter.old'), 'a letter of this review year: no check');
  const again = docs.applyLetter(s, data, 'Welcome Letter - Example Life - 81234567.pdf');
  assert.strictEqual(again.item, it, 'read again: the same item, never a second one');
});

test('(l) a letter from which no item can be made is never dropped silently: an amber check names the file; a later reading that makes the item ends it', () => {
  const s = client(), F = 'Welcome pack - Example Life.pdf';
  const r = docs.applyLetter(s, { letter: true, docKind: 'investment plan', insurer: 'Example Life', product: 'Savings Plan', premium: 800 }, F);
  assert.ok(r.none, 'no contract number: no item');
  const u = probs(s).filter(p => p.id === 'doc.unplaced');
  assert.strictEqual(u.length, 1); assert.ok(u[0].message.indexOf(F) === 0 && /no contract number/.test(u[0].message), u[0].message);
  docs.applyLetter(s, { letter: true, docKind: 'investment plan', insurer: 'Example Life', product: 'Savings Plan', policyNo: '81230000', premium: 800 }, F);
  assert.ok(!probs(s).some(p => p.id === 'doc.unplaced'), 'the item is made: the check ends');
  assert.ok(/D\.isInvestLetter\(data, cls\)/.test(src('js/ov-ui.js')) && /D\.applyLetter\(state, data, name\)/.test(src('js/ov-ui.js')), 'the Load sends an investment letter to it');
});

/* ---------- (m) Fact Find rows with only the insurer ---------- */
test('(m) two Fact Find rows with only the insurer and two schedules of that insurer: each row is taken by one schedule; no blank duplicate is left and nothing is "ambiguous"', () => {
  const ff = clone(LV.FF); ff.l.risk = ff.l.risk.concat([{ d: { prov: 'Insurer X', spend: '', broker: 'Other broker', notes: '' } }, { d: { prov: 'Insurer X', spend: '', broker: 'Other broker', notes: '' } }]);
  const s = LV.build(OV, ff); check.settleAll(s);
  const X = () => calc.active(s.blocks.policies.items).filter(i => /insurer x/i.test(String(i.insurer || '')));
  assert.strictEqual(X().length, 2, 'two empty rows to start');
  ['900000081', '900000082'].forEach(no => {
    const data = { insurer: 'Insurer X', product: 'Life Plan', policyNo: no, doc: '01/03/2020', premium: 500, lines: [{ type: 'other', label: 'Life Plan', life: { lump: 1000000 } }] };
    const hit = docs.matchItem(s.blocks.policies.items, data, x => x.insurer, 'policies');
    assert.ok(!(hit && hit.ambiguous), 'never ambiguous');
    const it = hit || store.addItem(s, 'policies', pol({ id: 'sch-' + no }));
    docs.applyPolicy(s, it, data, 'X PS - ' + no + '.pdf');
  });
  check.settleAll(s);
  assert.strictEqual(X().length, 2, 'two items, not four: ' + JSON.stringify(X().map(i => [i.policyNo, i.ffKey])));
  assert.ok(X().every(i => i.policyNo && i.ffKey && !i.ffAmbig && !calc.notInFF(s, i)), 'each schedule carries a Fact Find row');
  assert.strictEqual(calc.ffAmbigNotes(s).length, 0);
});

/* ---------- (n) extra benefits with a R0.00 premium ---------- */
test('(n) a benefit printed with a cover amount and a R0.00 premium, and one with a premium and no cover, are their own lines as printed: never dropped, never added into the life cover', () => {
  const s = client(), it = pol({ insurer: 'Example Life' }); s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000001', premium: 900, lines: [{ type: 'other', label: 'Life Cover', life: { lump: 1000000 } }, { type: 'other', label: 'Vitality Fund', life: { lump: 50000 } }], extras: [{ name: 'Cash Conversion Benefit', lump: 20000, premium: 0 }, { name: 'Premium Waiver Benefit', premium: 45 }] }, 'EL PS - 4000000001.pdf');
  const T = calc.stdTable(it, s);
  assert.strictEqual(T.rows.length, 1, 'one benefit row: the extras are not rows of the table'); assert.strictEqual(T.rows[0].cells.life.lump, 1000000, 'the life cover is the life cover alone'); assert.strictEqual(calc.shownTotals(it).life.lump, 1000000, 'and so is the total');
  const ex = calc.extrasOf(it).map(calc.extraText);
  assert.deepStrictEqual(ex.sort(), ['Cash Conversion Benefit R20,000.00 (premium R0.00)', 'Premium Waiver Benefit (premium R45.00)', 'Vitality Fund R50,000.00'].sort());
  /* the schedule's own printed life total includes it: the lines stay, the schedule's total shows */
  const t = pol({ insurer: 'Example Life' }); s.blocks.policies.items.push(t);
  docs.applyPolicy(s, t, { insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000002', premium: 900, printedTotals: { life: { lump: 1050000 } }, lines: [{ type: 'other', label: 'Life Cover', life: { lump: 1000000 } }, { type: 'other', label: 'Vitality Fund', life: { lump: 50000 } }] }, 'EL PS - 4000000002.pdf');
  assert.strictEqual(calc.stdTable(t, s).rows.length, 2, 'the lines stay as printed'); assert.strictEqual(calc.shownTotals(t).life.lump, 1050000, 'the schedule’s own total');
  assert.ok(/EXTRA BENEFITS WITH A R0\.00 PREMIUM/.test(docs.promptFor('policies')), 'the reading is told');
});

/* ---------- (o) a strategy summary is not a quote; the same file never twice ---------- */
test('(o) an investment strategy / portfolio summary is listed but never ticked and never a quote card, also in a Comparative Quotes or Review folder', () => {
  ['Investment Strategy Summary - Example Client.pdf', 'Portfolio Summary 2026.pdf'].forEach(n => {
    const c = docs.classify(n, 'Example, Client \\ Comparative Quotes \\ 2026 - Review');
    assert.ok(c && c.listOnly === true && !docs.QUOTE_OF[c.block], n + ': ' + JSON.stringify(c));
  });
  const ui = src('js/ov-ui.js');
  assert.ok(/!c\.viaReview && !c\.listOnly/.test(ui), 'never ticked');
  assert.ok(/listed only, not read/.test(ui), 'the list says why');
});

test('(o) the same file read again as a quote with no number merges into its own card: never a second card', () => {
  const s = client(), F = 'Example Life illustration.pdf', d = { insurer: 'Example Life', premium: 700, lines: [{ type: 'other', label: 'Life cover', life: { lump: 500000 } }] };
  docs.applyQuote(s, 'comparative', clone(d), F); docs.applyQuote(s, 'comparative', clone(d), F);
  assert.strictEqual(calc.rawQuotes(s, 'comparative').length, 1, 'one card');
});

/* ---------- (p) the "Updated by the Overview" bar ---------- */
test('(p) the bar only answers a real save made in another tab AFTER this page opened the client; never during a Load, never an older record, never the page’s own save', () => {
  const t0 = Date.UTC(2026, 11, 11, 9, 0), rec = (at, tab) => ({ id: 'r' + at, tab: tab || 'other-tab', at: at, by: 'overview', kind: 'overview', name: 'Example, Client - Overview - 11.12.26.json' });
  assert.strictEqual(filesync.wants(rec(t0 + 1000), { openedAt: 0 }), false, 'this page never opened the client');
  assert.strictEqual(filesync.wants(rec(t0 - 1000), { openedAt: t0 }), false, 'saved before this page opened the client (an earlier session)');
  assert.strictEqual(filesync.wants(rec(t0 + 1000), { openedAt: t0, loading: true }), false, 'never while a Load reads');
  assert.strictEqual(filesync.wants(rec(t0 + 1000, filesync.TAB), { openedAt: t0 }), false, 'never its own save');
  assert.strictEqual(filesync.wants(rec(t0 + 1000), { openedAt: t0, seen: t0 + 1000 }), false, 'never the same save twice');
  assert.strictEqual(filesync.wants(rec(t0 + 1000), { openedAt: t0 }), true, 'a real save after opening');
  const txt = filesync.barText(rec(new Date(2026, 11, 11, 15, 40).getTime()), 'This client’s overview');
  assert.match(txt, /^Updated by the Overview - reload\. This client’s overview was saved there on 11\/12\/2026 at 15:40 \(Example, Client - Overview - 11\.12\.26\.json\)\./);
  const fsx = src('js/filesync.js'), ui = src('js/ov-ui.js');
  assert.ok(/was saved there on ' \+ esc\(whenText\(rec\.at\)\)/.test(fsx) && /esc\(rec\.name\)/.test(fsx), 'the bar shows the date and the file name');
  assert.ok(/FS\.wants\(rec, \{ openedAt: loadedAt, seen: syncSeen, loading: loading > 0 \}\)/.test(ui), 'the Studio asks filesync.wants');
  assert.ok(/function loadFromClientFolder\(\) \{[\s\S]{0,300}loadedAt = Math\.max\(loadedAt, Date\.now\(\)\)/.test(ui), 'a Load sets the opened time');
});

/* ---------- (q) a benefit increase printed as words ---------- */
test('(q) "Annual benefit increase: CPI per annum": abi stays null, abiText "CPI p.a." shows in the ABI cell (Studio, PDF, Presentation), never blank or Not on document; a number stays a number', () => {
  const s = client(), it = pol({ insurer: 'Example Life' }); s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000003', premium: 900, abi: null, abiText: 'CPI per annum', lines: [{ type: 'other', label: 'Life Cover', life: { lump: 1000000 } }] }, 'EL PS - 4000000003.pdf');
  assert.strictEqual(it.abi, null); assert.strictEqual(it.abiText, 'CPI p.a.');
  assert.deepStrictEqual(calc.stdTable(it, s).rows[0].abi, { v: 'CPI p.a.' });
  assert.strictEqual(calc.abiList(it), 'CPI p.a.');
  const n = pol({ insurer: 'Example Life' }); s.blocks.policies.items.push(n);
  docs.applyPolicy(s, n, { insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000004', premium: 900, abi: 0, abiText: '0% p.a.', lines: [{ type: 'other', label: 'Life Cover', life: { lump: 1000000 } }] }, 'EL PS - 4000000004.pdf');
  assert.strictEqual(n.abi, 0, 'a number stays a number'); assert.strictEqual(calc.stdTable(n, s).rows[0].abi.v, 0);
  const a = pol({ insurer: 'Example Life' }); docs.applyPolicy(s, a, { insurer: 'Example Life', policyNo: '4000000005', abi: 'CPI', lines: [] }, 'x.pdf');
  assert.strictEqual(a.abiText, 'CPI', 'a word in abi itself is moved to abiText'); assert.strictEqual(a.abi, null);
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.isAbiWord\(r\.abi\.v\)/.test(src(f)), f + ': the word is drawn in the ABI cell'));
  assert.ok(/BENEFIT INCREASE IN WORDS/.test(docs.promptFor('policies')) && /BENEFIT INCREASE IN WORDS/.test(docs.promptFor('astute')), 'the policy and Astute readings are told');
});

/* ---------- (r) Afrikaans documents in English ---------- */
test('(r) an invented Afrikaans Greenlight-style letter: every shown word in English (the insurer’s own names), the figures exactly as printed; ONE table in the code', () => {
  const read = { insurer: 'Example Mutual', product: 'Greenlight', policyNo: '5000000001', premium: 1234.56, aciText: 'Level (Gelykblywend)', abi: null, abiText: 'Inflasie-gekoppel',
    lines: [{ type: 'other', label: 'Doodsvoordeel (Lewenslank)', term: 'LEWENSLANK', life: { lump: 1500000 } }, { type: 'other', label: 'Uitgebreide Ongeskiktheidsvoordeel (Eie)', lsd: { lump: 750000 } }],
    extras: [{ name: 'Laaste Uitgawes-voordeel', lump: 30000, premium: 0 }, { name: 'Premiebeskermervoordeel (Ongeskiktheid)', premium: 25.5 }], benefits: { life: 'Doodsvoordeel', lsd: 'Ongeskiktheid' } };
  const data = calc.englishData(clone(read));
  const s = client(), it = pol({ insurer: 'Example Mutual' }); s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, data, 'EM Greenlight brief - 5000000001.pdf');
  const shown = JSON.stringify([calc.stdTable(it, s).rows.map(r => [r.need, r.sub, r.term, r.abi]), calc.extrasOf(it).map(calc.extraText), it.aciText, it.abiText, it.benefits, it.product]);
  calc.AF_EN.forEach(p => assert.ok(shown.toLowerCase().indexOf(p[0].toLowerCase()) < 0, 'no Afrikaans word left: ' + p[0] + ' in ' + shown));
  assert.ok(/Life Cover \(Death Benefit\)/.test(shown) && /Comprehensive Disability Benefit \(Own occupation\)/.test(shown) && /Funeral \(Last Expenses\) Benefit/.test(shown) && /Premium Protector Benefit \(Disability\)/.test(shown), shown);
  assert.strictEqual(it.aciText, 'Level'); assert.strictEqual(it.abiText, 'Inflation-linked (CPI)', 'Inflasie-gekoppel feeds (q)');
  assert.strictEqual(it.premium, 1234.56); assert.strictEqual(calc.stdTable(it, s).rows[0].cells.life.lump, 1500000, 'figures exactly as printed');
  assert.ok(/LANGUAGE \(Studio 3\.10\.18/.test(docs.promptFor('policies')) && /Doodsvoordeel = Life Cover \(Death Benefit\)/.test(docs.promptFor('policies')), 'the readings are told, from the one table');
  assert.ok(/calc\.englishData\(parseReply\(text\)\)/.test(src('js/ov-docs.js')), 'every reading is translated as it arrives');
  /* a saved file is never translated on opening: only when its document is read again */
  const saved = client(); saved.blocks.policies.items.push(pol({ insurer: 'Example Mutual', policyNo: '5000000002', product: 'Doodsvoordeel', lines: [] }));
  assert.strictEqual(store.fromJSON(store.toJSON(saved)).blocks.policies.items[0].product, 'Doodsvoordeel');
});

/* ---------- (s) the READS entry for rule A2 ---------- */
test('(s) an Astute report read before 3.10.17 is read again ONCE on the next Load (rule A2: the newest dated fund value wins); read by 3.10.17 or later, never again', () => {
  const s = client(), F = 'Astute report - 01.11.26.pdf';
  s.documents = [{ id: 'd1', file: F, block: 'astute', how: 'read', at: '2026-12-11T08:00:00.000Z', reader: '3.10.16' }];
  assert.strictEqual(docs.READS.fundNewest, '3.10.17');
  assert.strictEqual(docs.staleFiles(s)[F], 'astute', 'read again once');
  s.documents.push({ id: 'd2', file: F, block: 'astute', how: 'read', at: '2026-12-11T09:00:00.000Z', reader: '3.10.17' });
  assert.ok(!docs.staleFiles(s)[F], 'then never again');
});

test('3.10.18: the page, the reader, the contract revision ccc and the tags', () => {
  assert.strictEqual(schema.pageVersion, '3.10.18'); assert.strictEqual(docs.READER, '3.10.18');
  const h = src('overview.html');
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-present', 'ov-pdf', 'filesync'].forEach(f => assert.match(h, new RegExp('js/' + f + '\\.js\\?v=20261211c'), f));
  assert.match(src('index.html'), /js\/filesync\.js\?v=20261211c/);
  assert.ok(/Revision ccc/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8')), 'the contract names revision ccc');
});
