'use strict';
/* Client Overview Studio 3.5.1 (Fix Skills chat, 2 December, after Paul tested 3.5 on his real client at 16:14; his additions of 16:15, 16:18, 16:19 and 16:21). On the INVENTED model client Daniel Marsh.
   Every test fails on the released 3.5 (run with OV_APP pointing at a copy of 3.5's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];

/* A BrightRock policy as a schedule reading gave it on the real file: the additional expense line came back as a plain benefit line labelled "Additional expense needs" (no "(dread)"), with R0, N/A and blank cells */
function scanLike(s) {
  const p = policy(s);
  p.lines = p.lines.filter(l => l.type !== 'dread');
  p.lines.push(store.newLine('other', { label: 'Additional expense needs', life: { lump: 0, monthly: null }, sev: { lump: 540000 }, lsd: 'N/A', ip: { monthly: null }, waiting: '' }));
  check.settleAll(s);
  return p;
}

test('fault 1: a BrightRock line labelled "Additional expense needs" (no "(dread)") IS the additional expense need: every cell but severe illness is N/A, whatever the document gave', () => {
  const s = marsh(), p = scanLike(s), T = calc.stdTable(p, s), r = T.rows.filter(x => x.type === 'dread')[0];
  assert.ok(r, 'recognised by its label as the additional expense line');
  assert.ok(r.cells.life.na && r.cells.lsd.na && r.cells.ip.na && r.wait.na, 'life, lump sum disability, income protector and waiting are plain N/A');
  assert.strictEqual(r.cells.sev.lump, 540000, 'only severe illness holds a figure');
  assert.strictEqual(r.need, 'Additional expense needs (dread)', 'the standard words');
  assert.ok(!T.rows.some(x => x.type === 'other' && /additional expense/i.test(x.need)), 'no second, boxed line');
  const other = { insurer: 'Liberty', lines: [store.newLine('other', { label: 'Additional expense needs', life: { lump: 100 } })] };
  assert.strictEqual(calc.stdTable(other, s).rows[0].type, 'other', 'another insurer\'s benefit line is never retyped');
});

test('fault 1b: on the Household line, when Life cover is N/A the Term is N/A too (plain text, no box)', () => {
  const s = marsh(), p = policy(s), h = p.lines.filter(l => l.type === 'household')[0];
  h.life = 'N/A';
  const r = calc.stdTable(p, s).rows.filter(x => x.type === 'household')[0];
  assert.ok(r.termNA && r.term === 'N/A');
  assert.ok(/r\.termNA \? NA_TD/.test(app('js/ov-ui.js')) && /r\.termNA \?/.test(app('js/ov-pdf.js')) && /r\.termNA \?/.test(app('js/ov-present.js')), 'the screen, the PDF and the Presentation draw it plain');
});

test('faults 2 and 3: Total covers under Income protector is the income protector lines added up; a column with no value is N/A, never an empty cell', () => {
  const s = marsh(), p = policy(s), T = calc.stdTable(p, s), ip = calc.totals(p).ip.monthly;
  assert.ok(ip > 0, 'the fixture has income protector lines');
  assert.strictEqual(T.totals[0].ip, ip, 'Total covers carries the income protector total');
  assert.strictEqual(T.totals[0].ip, T.totals[1].ip, 'the same figure as Total income protected');
  p.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip = 'N/A'; });
  const T2 = calc.stdTable(p, s);
  assert.strictEqual(T2.totals[0].ip, 'N/A'); assert.strictEqual(T2.totals[1].ip, 'N/A', 'no income protector lines: N/A in both totals rows');
  assert.ok(/td class="c">' \+ pm\(cv\.ip\)/.test(app('js/ov-ui.js')) && /PM\(cv\.ip\)\]/.test(app('js/ov-pdf.js')) && /td\(PM\(cv\.ip\), '', 'ip'\)/.test(app('js/ov-present.js')), 'the screen, the PDF and the Presentation print it');
});

test('fault 2 on the scanned-schedule-like policy: its totals rows have no empty cell', () => {
  const s = marsh(), p = scanLike(s), T = calc.stdTable(p, s);
  T.totals.forEach(t => ['life', 'sev', 'lsd', 'ip'].forEach(k => assert.ok(t[k] === 'N/A' || calc.isNum(t[k]), t.label + ' ' + k + ' has a value or N/A')));
});

/* (16:19) the real guide's layout from pdftotext -layout, the letters "ti" dropped, the activation label over two lines, a colon after each label (an invented client of the same shape) */
const LAYOUT = ['BrightRock - Tom\'s change moment pay-out guide (proposal) - Cover Proposal number 990000124', '',
  '   Date this document was generated:                       05/11/2026', '   Pay-out values and projecons as at:                     01/12/2026',
  '   Date your change moment pay-out will be                 01/12/2026', '   acvated:', '   Rerement age:                                            65', '',
  '   Your change moment pay-out value', '                                 Today        Projected value at your change moment date     Pay-out date',
  '   Total for all your needs      R77,992      R170,246', '   Your rerement needs           R77,992      R170,246                                       30 April 2043', '',
  '   Your current pay-out amount will grow by 5.0% at each policy anniversary', '', '   Growth projecons',
  '   Yearly pay-out increase:                                 5.0%', '   Date your regular monthly pay-outs will begin:           31 May 2043', '   Date monthly payments will end:                          30 April 2053 (10 years)', '',
  '   Growth before the pay-out date', '   Date            Age next    Rerement change moment pay-out amount', '   1 May 2027      50          R81,891', '   1 May 2029      52          R90,285', '',
  '   Monthly pay-outs after the pay-out date', '   Date            Age next    Monthly rerement change moment pay-out', '   31 May 2043     66          R1,128', '   31 May 2044     67          R1,184'].join('\n');

test('(B, Paul 16:19) the guide is read on its real text layout: labels with a colon, the activation label over two lines; every figure of the block is filled', () => {
  const g = docs.cmpFromText(LAYOUT);
  assert.strictEqual(g.number, '990000124');
  assert.strictEqual(g.generated, '05/11/2026'); assert.strictEqual(g.asAt, '01/12/2026'); assert.strictEqual(g.activationText, '01/12/2026');
  assert.strictEqual(g.retirementAge, '65'); assert.strictEqual(g.monthlyBegin, '31 May 2043'); assert.strictEqual(g.monthlyEnd, '30 April 2053');
  assert.strictEqual(g.monthlyIncrease, '5.0%'); assert.strictEqual(g.firstMonthly, 1128);
  assert.deepStrictEqual(g.projGrowth.map(r => r.amount), [81891, 90285]); assert.deepStrictEqual(g.projMonthly.map(r => r.amount), [1128, 1184]);
  const side = docs.cmpFromText(LAYOUT.replace('   1 May 2027      50          R81,891', '   1 May 2027      50          R81,891      31 May 2043     66          R1,128').replace('   31 May 2043     66          R1,128\n', ''));
  assert.deepStrictEqual(side.projMonthly.map(r => r.amount), [1128, 1184], 'two tables printed side by side are told apart by the pay-out date');
});

test('(B) a pay-out block saved by an older version, without the guide\'s other figures, is read again from its guide on Load', () => {
  assert.ok(calc.cmpStale({ number: '1', rows: [{ key: 'total', today: 1, projected: 2 }], growth: '5.0%', retirementAge: '65' }), 'only the CP, growth and retirement age: read again');
  const g = docs.cmpFromText(LAYOUT); assert.ok(!calc.cmpStale(g), 'a block read in full is not read again');
  const ui = app('js/ov-ui.js');
  assert.ok(/q\.cmp && !calc\.cmpStale\(q\.cmp\)/.test(ui) && /calc\.cmpStale\(x\.cmp\)\) \|\| \(!x\.cmp && x\.cmpFile\)\) && \(calc\.cmpApplies\(x\)/.test(ui), 'Load looks for the guide of a stale block by itself');
});

test('(A, 16:19 and 16:21) nothing in the pay-out is typed: no Correct by hand fold, no Type it in by hand; View guide, Remove guide, and Add guide on a missing one', () => {
  const ui = app('js/ov-ui.js'), blk = ui.slice(ui.indexOf('function payoutBlock'), ui.indexOf('var cmpHTML = payoutBlock')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/Correct by hand/.test(blk) && !/Type it in by hand/.test(blk) && !/inp\(/.test(blk), 'no typing fields anywhere in the block');
  assert.ok(/data-delguide=/.test(blk) && /data-addguide=/.test(blk) && /vb\(p \+ '\.cmp'\)/.test(blk));
  assert.ok(!/data-addcmp/.test(ui), 'the old Type it in by hand action is gone');
});

test('(16:21) one guide per quote or policy; its CP number must match; an unreadable number is refused: the messages are in the page', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/already has its change moment pay-out guide \(CP ' \+/.test(ui) && /Remove it first\./.test(ui), 'a second guide is refused');
  assert.ok(/'This guide is for CP ' \+ gno \+ ', not ' \+ word \+ ' \(CP '/.test(ui) && /Not added\./.test(ui), 'a guide of another CP is refused, naming both numbers');
  assert.ok(/the Cover Proposal number of this guide cannot be read/.test(ui), 'an unreadable number is refused');
  assert.ok(/function toastBad/.test(ui) && /#toast\.bad/.test(app('css/overview.css')), 'in red');
});

test('(16:15) the pay-out tables look like the guide: light grey column headings, figures centred; no "Read from" line', () => {
  const css = app('css/overview.css'), pcss = app('css/present.css'), ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js');
  assert.ok(/\.ovt\.cmp\.guide thead tr:not\(\.band\) th, \.ovt\.cmp\.proj thead th \{ background: #F1F2F4/.test(css) && /\.ovt\.cmp\.guide td\.c, \.ovt\.cmp\.monthly td\.c, \.ovt\.cmp\.proj td/.test(css));
  assert.ok(/\.pres \.ptbl\.payout\.guide thead tr:not\(\.band\) th/.test(pcss) && /\.pres \.ptbl\.payout\.guide td:not\(\.l\)/.test(pcss));
  assert.ok(/LGREY = \[241, 242, 244\]/.test(pdf) && /align: \['left', 'center', 'center', 'center'\]/.test(pdf), 'the PDF too');
  assert.ok(!/check the figures against the guide/.test(ui));
});

test('(16:18) an opened policy\'s detail opens below the Total row (policies, investments, retirement funds)', () => {
  const ui = app('js/ov-ui.js');
  /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): REPLACES 16:18 for the policies: the ONE Total covers row is at the bottom, below the last policy card */
  /* Studio 3.10.9 (Paul's GO 09/12 16:26): every policy is a card in ONE table; each card's details open below its own figures, Policy total and terms (polBodyHTML), and the TOTAL COVERS row stays the last tbody */
  assert.ok(/(?:POL_COLGROUP|\(NCOL\(biz\) === 11 \? POL_COLGROUP : POLNR_COLGROUP\)) \+ cards \+\s*'<tbody class="totbottom" data-comp="' \+ \(biz \? 'biztot' : 'poltot'\) \+ '\|">' \+ policyTots\(biz\) \+ '<\/tbody><\/table><\/div>'/.test(ui));
  assert.ok(/polHeadHTML\(e\) \+ '<\/tbody>' \+ pendNote\(e\) \+ (?:cancelNote\(e\) \+ )?polNote\(e, ri\) \+ polBodyHTML\(e\)/.test(ui), 'each card: its heading, then its body');
  assert.ok(/'<\/tbody>' \+ tot \+ '<tbody class="pafter"><tr class="pterms"><td colspan="(?:11|' \+ NC \+ ')">' \+ termsBlockHTML\(it\) \+ '<\/td><\/tr>' \+ more \+/.test(ui), 'an opened policy\'s details open below its figures, its Policy total and its terms');
  assert.ok(/'<tbody data-comp="invtot\|">' \+ invTots\(\) \+ '<\/tbody>' \+ dtl \+ '<\/table>/.test(ui));
  assert.ok(/<\/td><td><\/td><\/tr><\/tbody>' \+ dtl \+ '<\/table>/.test(ui), 'retirement funds');
});

test('the page is 3.5.1 or later, the layout stays 0.1, no key is added; the changed files carry new tags', () => {
  assert.ok(/^3\.(5\.[123456]|6(?:\.[12])?|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(OV.schema.pageVersion)); assert.strictEqual(OV.schema.version, '0.1');
  const html = app('overview.html');
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261202[efgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])))').test(html), f));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:20261202[efgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])))').test(html), f + '.css'));
});

test('(16:23) does it have a change moment pay-out: the document\'s own statement (has / none / not stated) is read and decides the one line; a missing guide never says "does not have"', () => {
  const s = marsh(), p = policy(s);
  assert.ok(/cmpStatus/.test(app('js/ov-docs.js')) && /glossary or a definition of what a change moment pay-out is, is NOT a statement/.test(app('js/ov-docs.js')), 'the schedule and quote readings ask for it, never from the glossary');
  const it = { insurer: 'BrightRock', lines: [] }; docs.applyPolicy(s, it, { insurer: 'BrightRock', policyNo: '700000009', cmpStatus: 'none', cmpReason: 'The cover does not qualify for a change moment pay-out.', lines: [] }, 'x.pdf');
  assert.strictEqual(it.cmpStatus, 'none'); assert.ok(calc.cmpNone(it)); assert.strictEqual(calc.cmpNoneLine(it), 'This policy does not have a change moment pay-out: The cover does not qualify for a change moment pay-out.');
  p.cmp = null; p.cmpStatus = undefined;
  assert.ok(!calc.cmpNone(p), 'no guide and nothing stated is NOT "does not have"');
  assert.ok(/^No change moment pay-out guide on file, and the schedule does not say whether this policy has one \(/.test(calc.cmpMissing(p)), calc.cmpMissing(p));
  p.cmpStatus = 'has'; assert.ok(/says this policy has a change moment pay-out, but its guide is not on file/.test(calc.cmpMissing(p)));
  p.cmpStatus = undefined; p.cmp = { number: '1', rows: [], reason: 'No retirement need was selected.' };
  assert.ok(calc.cmpNone(p) && /does not have a change moment pay-out: No retirement need was selected\./.test(calc.cmpNoneLine(p)), 'the guide\'s own reason');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.cmpNone\((o|q)\) && !\(m && m\.rows && m\.rows\.length\)/.test(app(f)), f + ' draws the one line'));
});

test('(16:32, corrected 16:35) a current BrightRock policy\'s guide is the one of the accepted quote the policy SHOWS: a signed servicing change counts only once a newer schedule is on file; the guide\'s dates decide nothing', () => {
  const files = [{ name: 'BR Accepted - Cover Proposal - reference 990000700 - SIGNED.pdf', rel: ['BR Personal Covers - 700000001', 'Servicing', '2025', 'Quotes (Accepted)'] },
    { name: 'BR Serv Increase - 990000800 - R6,120.00 - 05.11.26 - (D Marsh) - SIGNED.pdf', rel: ['BR Personal Covers - 700000001', 'Servicing', '2026', 'Quotes (Accepted)'] },
    { name: 'BR Accepted - 990000999 - SIGNED.pdf', rel: ['BR Personal Covers - 700000002', 'Quotes (Accepted)', '2026'] },
    { name: 'BrightRock - change moment pay-out guide (proposal) - Cover Proposal number 990000800.pdf', rel: ['BR Personal Covers - 700000001', 'Comparative Quotes', '2026 - Review'] }];
  const it = { insurer: 'BrightRock', policyNo: '700000001', src: { docDate: '21/10/2026' } };
  assert.deepStrictEqual(docs.issuedFrom(it, files), { number: '990000700', file: files[0].name }, 'the schedule of 21/10/2026 does not show the servicing change of 05/11/2026: the policy keeps the quote it was issued from');
  it.src.docDate = '10/02/2027';
  assert.strictEqual(docs.issuedFrom(it, files).number, '990000800', 'a newer schedule (on or after the servicing change) shows it: its CP is now the policy\'s');
  assert.strictEqual(docs.issuedFrom({ insurer: 'Liberty', policyNo: '700000001' }, files), null, 'BrightRock only');
  assert.strictEqual(docs.issuedFrom({ insurer: 'BrightRock', policyNo: '700000003', src: { docDate: '01/01/2027' } }, files), null, 'only the folder of THIS policy');
  const fsrc = app('js/folders.js');
  assert.ok(/g\.accepted\.push\(\{ name: e\[0\], rel: rel(, handle: e\[1\])? \}\)/.test(fsrc) && /accepted: accepted/.test(app('js/folders-ui.js')), 'the folder walk notes the accepted quotes (Studio 3.10.52 fault 4: with the handle, so a signed quote with no unsigned copy is listed and read)');
  assert.ok(!/is it now on the policy/.test(app('js/ov-ui.js')), 'no question from dates (16:35)');
});

test('(16:32) Rotate left / Rotate right in the document window, remembered per document for the visit; the file is never changed', () => {
  const v = app('js/ov-view.js');
  assert.ok(/data-z="rotl"/.test(v) && /data-z="rotr"/.test(v) && /ctl\.rotate = function \(d(, abs)?\)/.test(v) && /ROT\[rkey\] = ctl\.rot/.test(v) && /rotation: (\(p\.pdfPage\.rotate \+ ctl\.rot\) % 360|rotOf\(p\))/.test(v) && /\(p\.pdfPage\.rotate \|\| 0\) \+ ctl\.rot/.test(v));
});

test('item 15 (Paul 16:43): in the Presentation a named source document opens with one click (group statements, investments, retirement funds); a View statement button per group provider; plain text when not on file', () => {
  const v = app('js/ov-view.js'), pr = app('js/ov-present.js');
  assert.ok(/function link\(state, path, html, mode\)/.test(v) && /classList\.contains\('dvlink'\)/.test(v) && /classList\.toggle\('nolink', !st\.ok\)/.test(v));
  assert.ok(/vl\(idxOf\('group', 'items', g\), srcTxt\(\{ kind: 'group'/.test(pr) && /vl\(idxOf\('investments', 'items', i\)/.test(pr) && /vl\(idxOf\(f\.block, 'items', f\.item\)/.test(pr) && /class="pnote grpviews"/.test(pr));
});
