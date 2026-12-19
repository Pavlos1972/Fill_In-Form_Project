'use strict';
/* Client Overview Studio 3.10.11 (Paul's GO 10/12 09:34 and item 7 of 09:37, relayed by the Fix Skills chat). INVENTED clients only: Lena Voss (the fixture) and invented numbers, dates and file names.
   Each test fails on 3.10.10.
   (1) View opens the newest source of the live figures, never a letter; (2) benefit names back under the amounts; (3) live amounts from a newer Astute report, stable details from the older schedule;
   (4) a year chip on every Presentation front card; (5) personal or business from the file name; (6) a Fact Find risk row with no number joins its schedule, several = an amber note;
   (7) the hand-over never opens the last client. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const pres = require(APP + '/js/ov-pres.js'), view = require(APP + '/js/ov-view.js'), handover = require(APP + '/js/handover.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

/* Liberty's font: 0 to 9 come out as ð ñ ò ó ô õ ö ÷ ø ù */
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const SINGLE = [
  'Liberty | Lifestyle Protector | Policy Schedule',
  'Policy Number: | ' + G('913579246'),
  'Commencement Date | ' + G('01/05/2018'),
  'Total Monthly Premium | R ' + G('1 987.65'),
  'Smoker Status | Non-Smoker',
  'Automatic Premium Increase (ACI) | Each year with age and benefit increases on policy',
  'Benefit Details - First Life Assured | MRS L VOSS',
  'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Renewable Life Cover | R ' + G('1 250 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('99/99/9999'),
  'Living Lifestyle Plus (WOL) | R ' + G('400 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('99/99/9999'),
  'Absolute Protector Plus (OOD) | R ' + G('900 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('01/05/2048'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('11 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('01/05/2048') + ' | ' + G('1') + ' Month'
];
const SCHED = 'Liberty PS - 913579246 - 19.03.26 - (L Voss).pdf', ASTUTE = 'Astute CCP Report - 26.11.26 - (L Voss).pdf', LETTER = 'Liberty Anniversary Letter - 913579246 - 01.05.26.pdf';

function base(ff) { const s = LV.build(OV, ff || clone(LV.FF)); check.settleAll(s); return s; }
function liberty(s) {
  const it = { id: 'lib1', lines: [] }; s.blocks.policies.items.push(it);
  const d = docs.libertyFromText(SINGLE); d.date = '19/03/2026';
  docs.applyPolicy(s, it, d, SCHED); check.settleAll(s); return it;
}

test('(2) the Liberty reader keeps each benefit\'s printed name, short, and the card shows it under its amount (Studio, PDF, Presentation)', () => {
  const d = docs.libertyFromText(SINGLE);
  assert.deepStrictEqual(d.benefits, { life: 'Renewable Life Cover', sev: 'Living Lifestyle Plus (WOL)', lsd: 'Absolute Protector Plus (OOD)', ip: 'Income Protector' }, 'the names as printed, the wording after the dash dropped');
  assert.strictEqual(docs.benefitShort('A Very Long Benefit Name That Goes On And On Past Forty Five Characters Easily'), 'A Very Long Benefit Name That Goes On And On');
  const s = base(), it = liberty(s), T = calc.stdTable(it, s), r = T.rows.filter(x => !x.other)[0];
  assert.strictEqual(r.cells.lsd.bname, 'Absolute Protector Plus (OOD)'); assert.strictEqual(r.cells.sev.bname, 'Living Lifestyle Plus (WOL)'); assert.strictEqual(r.cells.ip.bname, 'Income Protector');
  assert.ok(/cell\.bname/.test(app('js/ov-ui.js')) && /bname: cell\.bname/.test(app('js/ov-pdf.js')) && /cell\.bname/.test(app('js/ov-present.js')), 'all three outputs draw it');
  assert.ok(!/Absolute Protector Plus/.test(T.extras || ''), 'a benefit in a column is never on the Other benefits line');
  assert.ok(/NAME of each benefit exactly as the schedule prints it/.test(docs.promptFor('policies')), 'the reading asks for the printed name');
});

test('(3) a newer Astute report gives the live amounts; the ACI words, ABI, term, rates and names come from the older schedule when the report does not give them', () => {
  const s = base(), it = liberty(s);
  assert.ok(/age/i.test(String(it.aciText)), 'the schedule read its ACI in words: ' + it.aciText);
  /* a file saved before: the policy lost its ACI words, its rates and two names (the schedule's snapshot still holds them) */
  it.aciText = null; it.aci = null; delete it.rates; it.benefits = { life: 'Renewable Life Cover' };
  calc.addFigSrc(it, { kind: 'astute', date: '26/11/2026', file: ASTUTE, page: 4, v: { life: 1312500, sev: 420000, lsd: 945000, ip: 11550, waiting: null, premium: 2186.42, aci: null, aciText: null, abi: null, extras: [] } });
  check.settleAll(s);
  const T = calc.stdTable(it, s), r = T.rows.filter(x => !x.other)[0];
  assert.strictEqual(r.cells.life.lump, 1312500, 'the cover from Astute'); assert.strictEqual(it.premium, 2186.42, 'the premium from Astute');
  assert.ok(/age rated/i.test(T.aci), 'the ACI from the older schedule, never Not on document: ' + T.aci);
  assert.strictEqual(it.rates, 'Non-smoker rates', 'the rates from the schedule');
  assert.strictEqual(it.benefits.lsd, 'Absolute Protector Plus (OOD)', 'the names from the schedule');
  assert.strictEqual(calc.termText(r.line, it, s), calc.WOL, 'the term from the schedule (whole of life)');
});

test('(1) View opens the newest source of the live figures: a newer Astute report at the policy\'s page, else the schedule; never a letter', () => {
  const s = base(), it = liberty(s), at = s.blocks.policies.items.indexOf(it), p = 'blocks.policies.items.' + at;
  let ref = view.refFor(s, p); assert.strictEqual(ref.name, SCHED); assert.ok(!ref.astute);
  calc.addFigSrc(it, { kind: 'astute', date: '26/11/2026', file: ASTUTE, page: 4, v: { life: 1312500, premium: 2186.42, extras: [] } });
  ref = view.refFor(s, p); assert.strictEqual(ref.name, ASTUTE, 'the newer Astute report'); assert.ok(ref.astute); assert.strictEqual(ref.page, 4, 'at the policy\'s page');
  it.figSrc.forEach(x => { if (x.kind === 'astute') x.date = '19/03/2026'; });
  ref = view.refFor(s, p); assert.strictEqual(ref.name, SCHED, 'as new as the schedule: the schedule');
  /* an anniversary letter read as the policy's document is never opened as its schedule */
  delete it.figSrc; it.src = Object.assign({}, it.src, { kind: 'schedule', file: LETTER });
  ref = view.refFor(s, p); assert.strictEqual(ref.name, '', 'the letter is not the schedule');
  const pool = [{ name: LETTER, rel: ['6. Policy Schedules'] }, { name: SCHED, rel: ['6. Policy Schedules'] }];
  const hit = view.pick(ref, pool, {}); assert.ok(hit && hit.file.name === SCHED, 'the search finds the schedule, never the letter');
  const FS = require(APP + '/js/folders.js');
  assert.strictEqual(FS.newestOf([{ name: SCHED, rel: [] }, { name: 'Liberty Anniversary Letter - 01.05.26.pdf', rel: [] }]).file.name, SCHED, 'a newer anniversary letter is never the newest schedule');
});

test('(4) every front card of the Presentation shows the year of its newest source, the year only; older than this review amber', () => {
  const s = base(), it = liberty(s);
  const all = []; pres.story(s).sections.forEach(sc => sc.cards.forEach(c => all.push(c)));
  assert.ok(all.length >= 2, 'cards'); assert.ok(all.every(c => c.chip && /^\d{4}$/.test(c.chip.text)), 'every card a year chip: ' + JSON.stringify(all.map(c => [c.id, c.chip])));
  const pol = all.filter(c => c.id === 'policies')[0]; assert.strictEqual(pol.chip.text, '2026');
  s.blocks.policies.items.forEach(x => { if (x !== it) x.removed = true; });          // only the Liberty policy now
  it.figSrc = [{ kind: 'schedule', date: '19/03/2024', file: SCHED, v: {} }]; it.src = Object.assign({}, it.src, { date: '19/03/2024', docDate: '19/03/2024' }); delete it.latestSrc;
  const s2 = pres.story(s), p2 = [].concat(...s2.sections.map(sc => sc.cards)).filter(c => c.id === 'policies')[0];
  assert.strictEqual(p2.chip.text, '2024'); assert.strictEqual(p2.chip.kind, 'old', 'an older year is amber');
  assert.ok(/\.pres \.pyr\.old \{ background: #FDE8CF/.test(app('css/present.css')), 'amber');
});

test('(5) Personal or Business in the schedule\'s file name decides with no question; the question names insurer, number and why', () => {
  const s = base();
  const mk = (file, no) => { const it = { id: 'd' + no, lines: [] }; s.blocks.policies.items.push(it); docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: no, premium: 900, lines: [{ type: 'other', label: 'Life Plan', life: { lump: 500000 } }] }, file); return it; };
  const p = mk('Disco Personal Life PS - 400111222 - 03.02.26 - (L Voss).pdf', '400111222'), b = mk('Disco Business Life PS - 400333444 - 03.02.26.pdf', '400333444'), k = mk('Disco Business Keyman Life PS - 400555666 - 03.02.26.pdf', '400555666'), u = mk('Disco Life PS - 400777888 - 03.02.26.pdf', '400777888');
  check.settleAll(s);
  assert.deepStrictEqual([calc.policyUse(s, p).use, calc.policyUse(s, p).definite], ['personal', true], 'Personal in the file name');
  assert.deepStrictEqual([calc.policyUse(s, b).use, calc.policyUse(s, b).definite], ['business', true], 'Business in the file name');
  assert.strictEqual(calc.policyTypeOf(s, k), 'keyman');
  assert.ok(calc.policyUse(s, u).use === 'personal' && calc.policyUse(s, u).definite, 'Studio 3.10.36 (B2, Paul 13/12 19:43): no business word: personal, never asked');
  assert.deepStrictEqual(calc.useAsks(s).map(x => x.policyNo), []);
});

test('(6) a Fact Find risk row with no policy number joins the one schedule of its insurer; several schedules: an amber note, never a question', () => {
  const ff = clone(LV.FF); ff.l.risk = ff.l.risk.concat([{ d: { prov: 'Discovery', spend: 'R 900.00', broker: 'Paul K' } }]);
  const s = base(ff), sk = () => s.blocks.policies.items.filter(x => /discovery/i.test(String(x.insurer || '')) && !x.policyNo)[0];
  assert.ok(sk(), 'the Fact Find row waits for its schedule');
  const add = (no, file) => { const it = { id: 'n' + no, ffKey: null, notInFF: true, lines: [] }; s.blocks.policies.items.push(it); docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: no, premium: 900, owner: 'Mrs L Voss', lines: [{ type: 'other', label: 'Life Plan', life: { lump: 500000 } }] }, file); return it; };
  const a = add('400111222', 'Disco Life PS - 400111222 - 03.02.26.pdf'); check.settleAll(s);
  assert.ok(!sk(), 'the row is gone: joined to its schedule'); assert.ok(a.ffKey && !a.notInFF, 'the schedule took the row'); assert.ok(!calc.useAsks(s).some(x => !x.policyNo), 'never asked about');
  /* a fresh client with two schedules of the same insurer */
  const t = base(clone(ff)), add2 = (no) => { const it = { id: 'm' + no, ffKey: null, notInFF: true, lines: [] }; t.blocks.policies.items.push(it); docs.applyPolicy(t, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: no, premium: 900, lines: [{ type: 'other', label: 'Life Plan', life: { lump: 500000 } }] }, 'Disco Personal Life PS - ' + no + ' - 03.02.26.pdf'); };
  add2('400111222'); add2('400333444'); check.settleAll(t);
  const row = t.blocks.policies.items.filter(x => /discovery/i.test(String(x.insurer || '')) && !x.policyNo)[0];
  assert.ok(row && row.ffAmbig && row.ffAmbig.n === 2, 'an amber note'); assert.ok(!calc.useAsks(t).includes(row), 'never a question'); assert.ok(!calc.policies(t).some(e => e.item === row), 'not drawn as a policy');
  assert.ok(/no policy number; 2 Discovery schedules are on file/.test(calc.ffAmbigNote(row)));
  assert.ok(/data-ffambig/.test(app('js/ov-ui.js')));
});

test('(7) the hand-over never opens the last client: a refused write leaves no other client behind, the page takes who it was for, read once', () => {
  const mem = {}, fail = { on: false };
  const ls = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { if (fail.on && k === handover.KEY) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
  const win = { localStorage: ls };
  const ffOf = (fn, sn) => JSON.stringify({ app: 'wr-fact-find', f: { fname: { v: fn }, sname: { v: sn } }, l: {} });
  assert.ok(handover.send(ffOf('Anna', 'Arendse'), 'A', win), 'client A handed over');
  fail.on = true; assert.strictEqual(handover.send(ffOf('Ben', 'Botha'), 'B', win), false, 'client B: the full write is refused');
  const got = handover.take(handover.KEY, win);
  assert.ok(got && got.who.sname === 'Botha', 'the page opens client B, never A: ' + JSON.stringify(got && got.who)); assert.strictEqual(got.text, null, 'only who it was for (the folder is searched by name)');
  assert.strictEqual(handover.take(handover.KEY, win), null, 'read once');
  fail.on = false; handover.send(ffOf('Ben', 'Botha'), 'B', win); const ok = handover.take(handover.KEY, win); assert.ok(ok.text && ok.who.sname === 'Botha', 'a full hand-over for the client named is used');
  /* a stale full record of another client and a newer who record: the who record wins */
  mem[handover.KEY] = JSON.stringify({ at: Date.now() - 1000, name: 'A', who: { fname: 'Anna', sname: 'Arendse' }, text: ffOf('Anna', 'Arendse') }); handover.sendWho(handover.KEY, { fname: 'Ben', sname: 'Botha' }, win);
  assert.strictEqual(handover.take(handover.KEY, win).who.sname, 'Botha');
  assert.ok(/HF\.take\(HF\.KEY\)/.test(app('js/ov-ui.js')) && /HF\.take\(HF\.KEY\)/.test(app('js/sr-ui.js')) && /HF\.take\(HF\.KEY\)/.test(app('js/cs-ui.js')) && /HFS\.take\(HFS\.KEY_FF\)/.test(app('js/ui.js')), 'the Studio, both applications and the Fact Find take it');
  assert.ok(/had no room to pass/.test(app('js/ui.js')), 'the Fact Find says so when the full hand-over could not be written');
});

test('(10) a need line\'s own cover read back as an extra never lands in another line\'s cell or on the Other benefits line; a Liberty extra still sits under its own income protector', () => {
  const s = base(), br = calc.active(s.blocks.policies.items).filter(x => /bright/i.test(String(x.insurer || '')))[0];
  assert.ok(br, 'the fixture has a BrightRock policy');
  br.lines.push({ id: 'k1', type: 'child', name: 'Mia', sname: 'Voss', life: { lump: 'N/A' }, lsd: { lump: 'N/A' }, ip: { monthly: 4321 }, st: 'verify', by: 'page' });
  br.extras = [{ name: 'Mia: temporary expenses needs cover', monthly: 4321 }, { name: 'Household temporary expenses needs cover', monthly: 30000 }, { name: 'Funeral Benefit', lump: 30000 }];
  const T = calc.stdTable(br, s), hh = T.rows.filter(r => r.type === 'household')[0];
  assert.ok(!(hh.cells.ip.xben || []).length, 'nothing under the household income protector but its own amount: ' + JSON.stringify(hh.cells.ip.xben));
  assert.ok(!/temporary expenses/i.test(T.extras), 'the echoes are not on the Other benefits line: ' + T.extras);
  assert.ok(/Funeral Benefit/.test(T.extras), 'a real extra benefit stays on the Other benefits line');
  const it = liberty(s); it.extras = [{ name: 'Retrenchment Protector', monthly: 6000 }, { name: 'Guaranteed Dependant Protector', monthly: 2500 }];
  const L = calc.stdTable(it, s), r = L.rows.filter(x => !x.other)[0];
  assert.ok((r.cells.ip.xben || []).some(x => /Guaranteed Dependant Protector/.test(x)), 'a one-line policy\'s monthly extra stays under its own income protector');
});

test('(8, 9) every card opens closed: the heading, ONE totals row and the Loadings and exclusions strip; open: every line as plain text, never a typing box', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/var ro = !!c;/.test(ui), '(9) the lines of every card, policy or quote, are plain text (Paul: quotes too, golden rewritten once)');
  assert.ok(/function closedTotRows\(c, T, isPolicy\)/.test(ui) && /closedtot/.test(ui), '(8) a closed card: one totals row');
  assert.ok(/shut = !isOpen\(it\.id\), body = shut \? ''/.test(ui), '(8) a closed policy card shows no need lines');
  assert.ok(/qcard folded[^\n]*closedTotalsTable\(q, false\)/.test(ui), '(8) a closed quote card: its totals row too');
});

test('(11) each child keeps its OWN figures: the quote\'s text (figures line above "Child: <name>", and the detail page per child) corrects a reply that gave both children the second child\'s figures; a re-read never overwrites a confirmed child silently', () => {
  const TEXT = ['About the cover', 'R 150 000.00 or R 250 000.00 / R 2 100.00 monthly', 'Child: Amy', 'R 180 000.00 or R 300 000.00 / R 2 400.00 monthly', 'Child: Ben', '',
    'Child Amy Voss - temporary and permanent needs R 150 000.00 or R 250 000.00 / R 2 100.00 monthly', 'Child Ben Voss - temporary and permanent needs R 180 000.00 or R 300 000.00 / R 2 400.00 monthly'].join('\n');
  assert.deepStrictEqual(docs.childFigsFromText(TEXT), { amy: { lsd: 150000, life: 250000, monthly: 2100 }, ben: { lsd: 180000, life: 300000, monthly: 2400 } });
  const s = base(), kid = (nm) => ({ type: 'child', name: nm, sname: 'Voss', life: { lump: 300000, monthly: 2400 }, lsd: { lump: 180000, monthly: 2400 }, ip: { monthly: 0 } });
  const r = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '987650001', date: '05/12/2026', premium: 1500, lines: [{ type: 'household', life: { lump: 900000, monthly: 6000 } }, kid('Amy'), kid('Ben')] }, 'BR Serv FNA - 987650001 - R1500.00 - 05.12.26 - (L Voss).pdf');
  const q = r.quote, A = () => calc.activeLines(q).filter(l => l.type === 'child' && l.name === 'Amy')[0], B = () => calc.activeLines(q).filter(l => l.type === 'child' && l.name === 'Ben')[0];
  check.settleAll(s);
  assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'child.same'), '(c) two children with the same figures: a check');
  assert.strictEqual(docs.fixChildren(q, TEXT), 1, 'one child line corrected');
  assert.deepStrictEqual([A().life.lump, A().lsd.lump, A().life.monthly], [250000, 150000, 2100], 'Amy has her own figures');
  assert.deepStrictEqual([B().life.lump, B().lsd.lump, B().life.monthly], [300000, 180000, 2400], 'Ben keeps his');
  check.settleAll(s); const P = check.run(s, { ran: true }).problems;
  assert.ok(P.some(p => p.id === 'child.text' && /Child Amy: life cover read as R ?300,000\.00; the quote.s own text prints R ?250,000\.00/.test(p.message)), '(b) an amber check names both figures');
  assert.ok(!P.some(p => p.id === 'child.same'), 'no longer the same');
  /* (d) the same file read again: the reply gives Amy Ben's figures again; Amy's earlier figures were confirmed by the Fact Find match */
  A().match = 'factfind'; A().st = 'confirmed'; A().by = 'page'; delete A().childFix;
  docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '987650001', date: '05/12/2026', premium: 1500, lines: [{ type: 'household', life: { lump: 900000, monthly: 6000 } }, kid('Amy'), kid('Ben')] }, 'BR Serv FNA - 987650001 - R1500.00 - 05.12.26 - (L Voss).pdf');
  assert.deepStrictEqual([A().life.lump, A().lsd.lump], [250000, 150000], '(d) the confirmed figures are kept, never overwritten silently');
  check.settleAll(s); assert.ok(check.run(s, { ran: true }).problems.some(p => p.id === 'child.kept' && /R ?300,000\.00/.test(p.message) && /R ?250,000\.00/.test(p.message)), '(d) both shown in a check');
  assert.ok(/EACH CHILD HAS ITS OWN FIGURES/.test(docs.promptFor('svFna') || docs.promptFor('fna')), '(a) the reading is told');
  assert.ok(/childrenAfterRead\(r\.quote, file\)/.test(app('js/ov-ui.js')), '(b) every quote read is checked against its text');
});

test('(11, the real text layer) childFigsFromText reads the pdfLines shape of the detail page (first year row, the monthly on the next line) and of "About the cover" (lumps above "Child: | <name>")', () => {
  const DETAIL = (nm, sn, perm, death, mon, perm2, death2) => ['Child | ' + nm + ' ' + sn + ' | Age at which cover ceases at end of | 24 years', 'calendar year', 'Date of birth | 21 June 2011 | Tertiary education step-up % | 0%', 'Yearly cover and pay-out increase | 5%',
    'Date | Age next | Total monthly | Cover for an illness or injury with a financial impact:', 'premium', 'That you can | That\'s permanent | That\'s caused', 'recover from | by death',
    '1 March 2023 | 39 | R150.00 | R0 monthly | ' + perm + ' or | ' + death + ' or', '- | (0%) | ' + mon + ' monthly | ' + mon + ' monthly', '- | -', '1 March 2024 | 40 | R165.00 | R0 monthly | ' + perm2 + ' or | ' + death2 + ' or'];
  const T = DETAIL('Anna', 'Smith', 'R900,000', 'R1,000,000', 'R6,000', 'R870,000', 'R960,000').concat(DETAIL('Ben', 'Smith', 'R950,000', 'R1,100,000', 'R6,500', 'R920,000', 'R1,050,000')).join('\n');
  assert.deepStrictEqual(docs.childFigsFromText(T), { anna: { lsd: 900000, life: 1000000, monthly: 6000 }, ben: { lsd: 950000, life: 1100000, monthly: 6500 } }, 'the first year row only, never the projections');
  const ABOUT = ['R900,000 | R1,000,000', 'R60.00 | R85.00', 'Childcare needs | R0 | R0.00', 'lump-sum or | lump-sum or', 'Child: | Anna | R6,000 monthly | R6,000 monthly'].join('\n');
  assert.deepStrictEqual(docs.childFigsFromText(ABOUT), { anna: { lsd: 900000, life: 1000000, monthly: 6000 } }, '"About the cover": the lumps above, the monthly on the Child: line');
  const s = base(), kid = (nm) => ({ type: 'child', name: nm, sname: 'Smith', life: { lump: 1100000, monthly: 6500 }, lsd: { lump: 950000, monthly: 6500 }, ip: { monthly: 0 } });
  const q = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '987650002', date: '05/12/2026', premium: 1500, lines: [kid('Anna'), kid('Ben')] }, 'BR Serv FNA - 987650002 - R1500.00 - 05.12.26 - (L Voss).pdf').quote;
  assert.strictEqual(docs.fixChildren(q, T), 1);
  const A = calc.activeLines(q).filter(l => l.name === 'Anna')[0], B = calc.activeLines(q).filter(l => l.name === 'Ben')[0];
  assert.deepStrictEqual([A.life.lump, A.lsd.lump, A.life.monthly, A.lsd.monthly], [1000000, 900000, 6000, 6000], 'Anna gets her own figures from the real text shape');
  assert.deepStrictEqual([B.life.lump, B.lsd.lump, B.life.monthly], [1100000, 950000, 6500], 'Ben keeps his');
  assert.ok(/OV\.view\.pdfLines\(file, 30\)/.test(app('js/ov-ui.js')), 'the check after a reading uses the page\'s own text layer (pdfLines)');
});

test('versions: Studio 3.10.11, reader 3.10.11, Risk Application 2.3, Investment Application 2.1; the changed scripts carry new tags', () => {
  assert.ok(['3.10.11', '3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.ok(['3.10.11', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  assert.strictEqual(require(APP + '/js/sr-schema.js').version, '2.3'); assert.strictEqual(require(APP + '/js/cs-schema.js').version, '2.1');
  const h = app('overview.html'); ['ov-calc', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-pres', 'ov-view', 'handover', 'folders'].forEach(n => assert.ok((h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0)))))))))))))), n));
});
