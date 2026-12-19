'use strict';
/* Client Overview Studio 3.10.9 (the Fix Skills chat, Paul's GO 09/12 16:26, his approved mock-up: layout only). INVENTED clients only: Lena Voss, her invented spouse Piet Voss and an
   invented ex-husband Tom Kruger; every number and figure is invented.
   (1, 3, 4) one card per policy in ONE column grid; a joint policy is one card, the other life greyed "not counted in <client>'s totals", the premium once.
   (2) a classic overview's rows are matched to each life by name, never by position (the spouse listed first).
   (5) each life's name written one way; a policy's ACI cell short, as printed.
   (6) another insurer's policy: Standard rates / Loadings and/or exclusions, a box of the terms with its source; a choice the document disagrees with is an amber check; a Re-read keeps them.
   (7) an Astute block fills only the policy with the same number.
   (8) a policy the client is insured on but does not own: her life counted, the owner's not, the premium paid by the owner and not in her total.
   (9) only a figure Paul TYPED beats a newer document (a tick, or a figure saved by an older Studio, does not).
   (10) a woman with a blank marital status is Ms (Risk Application 2.2 / Investment Application 2.0).
   Every test fails on 3.10.8. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

function base() {
  const ff = clone(LV.FF); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_name = { v: 'Piet Voss', st: 'confirmed' };
  const s = LV.build(OV, ff); check.settleAll(s); return s;
}
function joint(s) {
  const it = { id: 'pj', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912345678', premium: 2345.67, joint: { lives: ['MRS L VOSS', 'MR P VOSS'] }, lines: [
    { type: 'other', label: 'Cover', lifeAssured: 'MRS L VOSS', life: { lump: 1500000 }, ip: { monthly: 12000 } },
    { type: 'other', label: 'Cover', lifeAssured: 'MR P VOSS', life: { lump: 2000000 }, ip: { monthly: 20000 } }] }, 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf');
  check.settleAll(s); return it;
}

test('(2) a classic overview that lists the spouse first: the client\'s income protector comes from HER row (by name), never from the first row', () => {
  const s = base(), it = joint(s);
  const b = { kind: 'policy', insurer: 'Liberty', number: '912345678', date: '05/12/2026', ip: null, ipFirst: 20005,
    rows: [{ life: 'Mr P Voss', figures: [2000000, 20005], ip: 20005, extras: [{ name: 'Retrenchment Protector', monthly: 9000, life: 'Mr P Voss' }] },
           { life: 'Mrs L Voss', figures: [1500000, 12000], ip: 12000, extras: [{ name: 'Retrenchment Protector', monthly: 6000, life: 'Mrs L Voss' }] }],
    extras: [{ name: 'Retrenchment Protector', monthly: 9000, life: 'Mr P Voss' }, { name: 'Retrenchment Protector', monthly: 6000, life: 'Mrs L Voss' }] };
  docs.applyOldFigures(s, { blocks: [b] }, 'WR Overview - 05.12.26 - (Voss, Lena).pdf', '05/12/2026'); check.settleAll(s);
  const mine = calc.ownLines(it).filter(l => l.ip && calc.isNum(l.ip.monthly)).map(l => l.ip.monthly);
  assert.deepStrictEqual(mine, [12000], 'her own income protector stays R12,000: ' + JSON.stringify(mine));
  const own = (it.extras || []).filter(x => x.assured !== 'other' && /retrench/i.test(x.name)).map(x => x.monthly);
  assert.deepStrictEqual(own, [6000], 'her own Retrenchment Protector from her row: ' + JSON.stringify(it.extras));
  const msg = JSON.stringify(check.run(s).problems);
  assert.ok(!/20,005/.test(msg), 'no false amber check from Piet\'s row: ' + msg.slice(0, 300));
});

test('(7) an Astute report with two policies of one insurer: each block fills ONLY the policy with its number; the insured-spouse policy is added as its own block, never into her policy', () => {
  const s = base(), it = { id: 'pl', insurer: 'Liberty', policyNo: '700100200', lines: [], st: 'ff', src: { kind: 'factfind' } }; s.blocks.policies.items.push(it);
  docs.applyAstutePolicies(s, { policies: [
    { insurer: 'Liberty', policyNo: '700100200', product: 'Lifestyle', life: 900000, premium: 800, clientRole: 'owner' },
    { insurer: 'Liberty', policyNo: '700999888', product: 'Whole Life', life: 3000000, premium: 4100, owner: 'Mr T Kruger', livesAssured: ['Mr T Kruger', 'Mrs L Voss'], clientRole: 'insured' }] }, 'Astute - 26.11.26.pdf', '26/11/2026');
  const lines = calc.activeLines(it).map(l => l.life && l.life.lump);
  assert.ok(!lines.includes(3000000) && it.premium !== 4100, 'her own policy never takes the other policy\'s figures: ' + JSON.stringify([lines, it.premium]));
  const ins = s.blocks.policies.items.filter(x => x.policyNo === '700999888')[0];
  assert.ok(ins && ins.insuredOnly && /Kruger/.test(ins.insuredOnly.owner), '(8) the policy where she is only an insured life is added with its owner: ' + JSON.stringify(ins && ins.insuredOnly));
});

test('(8) insured, not the owner: her life counts in Total covers, the owner\'s premium never in her total; the owner row is greyed "not counted"', () => {
  const s = base(), before = calc.policyTotals(s).premium.all, beforeLife = calc.policySummaryTotals(s).life;
  docs.applyAstutePolicies(s, { policies: [{ insurer: 'Liberty', policyNo: '700999888', life: 3000000, premium: 4100, owner: 'Mr T Kruger', livesAssured: ['Mr T Kruger', 'Mrs L Voss'], clientRole: 'insured' }] }, 'Astute - 26.11.26.pdf', '26/11/2026');
  const ins = s.blocks.policies.items.filter(x => x.policyNo === '700999888')[0];
  assert.strictEqual(calc.policyTotals(s).premium.all, before, 'the premium is paid by the owner, not counted');
  assert.strictEqual(calc.policySummaryTotals(s).life, calc.r2((calc.isNum(beforeLife) ? beforeLife : 0) + 3000000), 'her life cover counted');
  const T = calc.stdTable(ins, s);
  assert.ok(T.ownerRow && /Kruger/.test(T.ownerRow.name) && /not counted/.test(T.ownerRow.note), JSON.stringify(T.ownerRow));
  assert.match(T.premiumLabel, /^paid by the owner, Mr T Kruger$/);
  assert.match(app('js/ov-ui.js'), /T\.ownerRow/); assert.match(app('js/ov-pdf.js'), /T0\.ownerRow/); assert.match(app('js/ov-present.js'), /T\.ownerRow/);
});

test('(9) only a figure Paul TYPED beats a newer document; a ticked figure (or one an older Studio saved as confirmed) loses to the latest-dated source', () => {
  const mk = () => { const s = base(), it = { id: 'po', insurer: 'Example Life', policyNo: '987650001', doc: '01/11/2019', lines: [{ id: 'l1', type: 'other', label: 'Cover', life: { lump: 1000000 }, st: 'confirmed', by: 'person' }], premium: 500, st: 'confirmed', by: 'person' };
    s.blocks.policies.items.push(it);
    calc.addFigSrc(it, { kind: 'schedule', date: '19/03/2026', v: { life: 1000000, premium: 500 } }); calc.addFigSrc(it, { kind: 'astute', date: '26/11/2026', v: { life: 1050000, premium: 525 } }); return { s, it }; };
  const a = mk(); calc.settleLatest(a.s, a.it);
  assert.strictEqual(a.it.lines[0].life.lump, 1050000, 'a ticked (not typed) figure loses to the newer Astute figure');
  assert.strictEqual(a.it.premium, 525, 'the premium too');
  const b = mk(); store.setPath(b.s, 'blocks.policies.items.' + b.s.blocks.policies.items.indexOf(b.it) + '.lines.0.life.lump', '1000000', 'money'); store.setPath(b.s, 'blocks.policies.items.' + b.s.blocks.policies.items.indexOf(b.it) + '.premium', '500', 'money');
  calc.settleLatest(b.s, b.it);
  assert.strictEqual(b.it.lines[0].life.lump, 1000000, 'a typed figure stays'); assert.strictEqual(b.it.premium, 500, 'a typed premium stays');
  assert.ok(b.it.lines[0].typed && b.it.lines[0].typed['life.lump'] && b.it.typed && b.it.typed.premium, 'typing is recorded on the row (typed)');
});

test('(1, 5) a joint policy: one table, each life named one way ("Mrs L Voss" first, "Mr P Voss" greyed and not counted), the premium once with "Joint premium, covers both lives (no split on the schedule)"; the card is "Policy total (Lena)"', () => {
  const s = base(), it = joint(s), T = calc.stdTable(it, s);
  assert.deepStrictEqual(T.rows.map(r => [r.need, r.other]), [['Mrs L Voss', false], ['Mr P Voss', true]]);
  assert.strictEqual(T.premiumLabel, 'Joint premium, covers both lives (no split on the schedule)');
  assert.strictEqual(T.totals[0].label, 'Policy total (Lena)');
  assert.strictEqual(calc.lifeName('MR R JANSEN VAN VUUREN', 'Jansen van Vuuren'), 'Mr R Jansen van Vuuren');
  assert.strictEqual(calc.lifeName('MRS L VAN DER MERWE'), 'Mrs L van der Merwe');
  assert.match(app('js/ov-ui.js'), /not counted in ' \+ esc\(T\.client/);
});

test('(5) a current policy\'s ACI cell is short as printed ("Age rated"), the full words in the details; a quote is unchanged', () => {
  const s = base(), it = joint(s); it.aciText = 'Premiums increase each year according to the age rated pattern on policy anniversary';
  assert.strictEqual(calc.stdTable(it, s).aci, 'Age rated');
  assert.strictEqual(calc.aciShort('Premium and cover increase by 10% fixed each year on the policy anniversary'), '10% fixed');
  assert.strictEqual(calc.stdTable(it, s).aciFull, it.aciText);
});

test('(3, 4) the Studio draws one card per policy in ONE grid: heading, figures, Policy total, Loadings and exclusions, the details BELOW (See more); no summary rows; TOTAL COVERS on the same eleven columns', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /function polHeadHTML\(e\)/); assert.match(ui, /function polBodyHTML\(e\)/);
  assert.ok((ui.includes("hd + body + gone + '</tbody>' + tot + '<tbody class=\"pafter\"><tr class=\"pterms\"><td colspan=\"11\">' + termsBlockHTML(it) + '</td></tr>' + more") || ui.includes("hd + body + gone + '</tbody>' + tot + '<tbody class=\"pafter\"><tr class=\"pterms\"><td colspan=\"' + NC + '\">' + termsBlockHTML(it) + '</td></tr>' + more")), 'figures, Policy total, then the terms, then the details');
  assert.ok(!/policyRow\(e, i\) \+ '<\/tbody>' \+ pendNote/.test(ui), 'no one-line summary row per policy');
  assert.match(app('js/ov-present.js'), /tbl\((?:POL_W|PW), th\(calc\.totalCoversHeading/, 'the Presentation\'s TOTAL COVERS on the policy grid');
  assert.match(app('js/ov-pdf.js'), /ONE CARD PER POLICY, no summary table/);
});

test('(6) another insurer: the terms choice (Not read yet / Standard rates / Loadings and/or exclusions), the typed terms with their source, an amber check when the document disagrees, kept by a Re-read; BrightRock unchanged', () => {
  const s = base(), it = joint(s), p = 'blocks.policies.items.' + s.blocks.policies.items.indexOf(it);
  let O = calc.otherTerms(it); assert.strictEqual(O.applies, true); assert.strictEqual(O.eff, '', 'Not read yet');
  store.setTermsChoice(s, p, 'terms'); store.setTermsText(s, p, 'Exclusion 3 - Severe illness - any condition of the spine\n25% loading - Life cover - medical', { kind: 'typed', date: '09/12/2026' });
  O = calc.otherTerms(it); assert.strictEqual(O.lines.length, 2); assert.strictEqual(O.src, 'Typed by Paul on 09/12/2026');
  const sh = calc.policyTermsShown(it); assert.ok(sh.has && sh.typed && sh.exclusions[0].label === 'Exclusion 3', JSON.stringify(sh));
  it.termsCheck = { status: 'none', file: 'Liberty PS.pdf' };
  assert.ok(check.run(s).problems.some(x => x.id === 'terms.choice'), 'the schedule reads none: amber');
  docs.applyPolicy(s, it, { insurer: 'Liberty', policyNo: '912345678', premium: 2345.67, lines: [{ type: 'other', label: 'Cover', life: { lump: 1500000 } }] }, 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf');
  assert.strictEqual(it.termsChoice, 'terms', 'a Re-read keeps the choice'); assert.match(it.termsText.text, /Exclusion 3/, 'and the typed terms');
  assert.strictEqual(calc.otherTerms({ insurer: 'BrightRock', lines: [] }).applies, false, 'BrightRock keeps its own rules');
  assert.match(app('js/ov-ui.js'), /data-tchoice/); assert.match(app('js/ov-ui.js'), /Read from the schedule/); assert.match(app('js/ov-ui.js'), /'Minimise' : 'Expand'/);
});

test('(10) a woman with a blank marital status is Ms; versions 3.10.9, Risk Application 2.2, Investment Application 2.0', () => {
  assert.deepStrictEqual(util.titleFor('Female', '', ''), { title: 'Ms', note: '' });
  assert.ok(['2.2', '2.3'].includes(require(APP + '/js/sr-schema.js').version));
  assert.ok(['2.0', '2.1'].includes(require(APP + '/js/cs-schema.js').version));
  assert.ok(['3.10.9', '3.10.10', '3.10.11', '3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
});
