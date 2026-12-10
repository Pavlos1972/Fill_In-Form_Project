'use strict';
/* Client Overview Studio 3.4: Paul's rule above all (relayed by the Fix Skills chat, 2 December, after he tested 3.3 on a real client): every policy schedule, FNA, servicing quote and new
   quote uses ONE standard table, and the faults he found. On the INVENTED model client Daniel Marsh. Every test fails on the released 3.3 (run with OV_APP pointing at a copy of 3.3's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const V = require(APP + '/js/ov-view.js');
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('the standard table: ten columns in Paul\'s order, one ACI and one premium for the table, Total covers and Total income protected', () => {
  const s = marsh(), p = policy(s), T = calc.stdTable(p, s);
  assert.deepStrictEqual(T.cols, ['need', 'term', 'life', 'sev', 'lsd', 'ip', 'wait', 'aci', 'abi', 'prem']);
  assert.deepStrictEqual(T.rows.map(r => r.type), ['household', 'debt', 'death', 'dread'], 'household, a line per debt, death-related, additional expense');
  assert.strictEqual(T.aci, calc.fmtAci(p)); assert.ok(!/base/i.test(T.aci || ''), 'never the base increase');
  assert.deepStrictEqual(T.totals.map(t => t.label), ['Policy total', 'Total income protected'], 'Studio 3.10.8 (Paul\'s mock-up): a policy\'s first totals row is Policy total');
  assert.strictEqual(T.pol, true, 'Studio 3.10.8: a policy has the policy layout (a quote does not)'); assert.strictEqual(T.retrCol, calc.sectionRetr(s, false), 'Studio 3.10.13 (item 2): the Retrenchment column only when a policy of the section is not BrightRock');
  assert.strictEqual(T.totals[0].life, calc.shownTotals(p).life.lump);
  for (const f of ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js']) { assert.ok(/calc\.stdTable\(/.test(app(f)), f + ' draws from the one model'); assert.ok(!/Total lump sum/.test(app(f)), f + ' never says Total lump sum'); }
});

test('N/A and no box: the additional expense line has ONE valid cell (severe illness); a debt has no ABI', () => {
  const s = marsh(), T = calc.stdTable(policy(s), s), dr = T.rows.filter(r => r.type === 'dread')[0], db = T.rows.filter(r => r.type === 'debt')[0];
  assert.deepStrictEqual(['life', 'sev', 'lsd', 'ip'].map(k => !!dr.cells[k].na), [true, false, true, true]);
  assert.ok(dr.wait.na, 'no waiting period on the additional expense line');
  assert.strictEqual(db.abi.v, 0, 'Studio 3.7 (item 8): a debt\'s ABI as the policy schedule prints it (0%)');
});

test('ABI per need = the yearly base increase plus that need\'s tracker (3% + 2% = 5%; a tracker of 0% gives 3%)', () => {
  const s = marsh(), p = policy(s); p.baseIncrease = 3;
  ofType(p, 'household').tracker = 2; ofType(p, 'death').tracker = 0; ofType(p, 'dread').tracker = 0;
  const T = calc.stdTable(p, s), abi = T.rows.map(r => r.abi.na ? 'N/A' : r.abi.v);
  assert.deepStrictEqual(abi, [5, 0, 3, 3]);          // Studio 3.7 (item 8): the debt's printed 0%
  assert.ok(/"tracker"/.test(app('js/ov-docs.js')) && /"baseIncrease"/.test(app('js/ov-docs.js')), 'the reading asks for each need\'s tracker and the base increase');
});

test('fault 1: a policy\'s death-related income portion missing on its schedule is filled from an old overview (every owner, not only an FNA)', () => {
  const s = marsh(), p = policy(s), dl = ofType(p, 'death'); dl.life.monthly = null;
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', deathIncomePortion: 38500 }] }, 'Client Overview 2025.xlsx', '01/06/2025');
  assert.strictEqual(dl.life.monthly, 38500);
  assert.strictEqual(dl.oldsrc['life.monthly'].file, 'Client Overview 2025.xlsx', 'Studio 3.5: the source is kept for the Checks panel only');
  assert.strictEqual(dl.st, 'verify', 'amber until Paul ticks it');
});

test('fault 6: View statement never opens the Fact Find\'s JSON: the statement or schedule PDF, or the Astute report at its page, or no button', () => {
  const s = marsh(), ra = s.blocks.investments.items.filter(i => i.provider === 'Allan Gray')[0], ix = s.blocks.investments.items.indexOf(ra);
  ra.valueSource = { kind: 'factfind', file: 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json' }; ra.src = { kind: 'factfind', file: ra.valueSource.file };
  const r = V.refFor(s, 'blocks.investments.items.' + ix);
  assert.ok(!/\.json$/i.test(r.name || ''), 'never a JSON: ' + r.name);
  assert.ok(r.soft, 'looked for by its policy number, no button when nothing is found');
  ra.valueSource = { kind: 'astute', file: 'Astute 20.11.26.pdf', page: 4 };
  const a = V.refFor(s, 'blocks.investments.items.' + ix); assert.deepStrictEqual([a.name, a.astute, a.page], ['Astute 20.11.26.pdf', true, 4]);
});

test('fault 8: a quote of an earlier review (the policy\'s inception year, an older review) is never ticked and never named "Found, but could not be opened"', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/function earlierReview\(f\)/.test(ui) && /calc\.startYear\(state\)/.test(ui));
  assert.ok(/if \(base && past\.has\(f\)\) return false;/.test(ui), 'never ticked');
  assert.ok(/op\.failed\.forEach\(function \(x\) \{ if \(earlierReview\(x\.f\)\) return;/.test(ui), 'never named as could not be opened');
  assert.ok(!/fna: 1/.test(ui.slice(ui.indexOf('var PAST_KIND'), ui.indexOf('function earlierReview'))), 'the latest FNA keeps its own rule');
});

test('fault 9: a current BrightRock policy\'s own pay-out guide is matched by its policy number and shown under its table', () => {
  const s = marsh(), p = policy(s); p.cmp = null;
  const got = docs.applyCmp(s, { number: '999999999', policyNo: '700000001', activationDate: '01/05/2033', rows: [{ key: 'total', today: 100000, projected: 250000, payoutDate: '01/05/2033' }] }, 'BR CMPO - 700000001.pdf');
  assert.strictEqual(got, p); assert.ok(p.cmp && p.cmp.rows.length === 1);
  assert.ok(/"policyNo": "the policy number when the guide prints one/.test(app('js/ov-docs.js')));
  assert.ok(/gridLinesTable\(it, it\.ipAge \|\| age\) \+ (?:termsView\(it\) \+ |termsLeft\(it\) \+ )?(?:\(cmpView\(it\) \? '<p class="pnote"><button type="button" class="psub" data-act="pcmp"|cmpView\(it\))/.test(app('js/ov-present.js')), 'the Presentation shows it with the policy (Studio 3.5: or says it is not on file; 3.9.1, Paul\'s ruling 15:48: behind its sub-tab; 3.9.2: termsLeft after the lines)');
});

test('item 10: when one front-page card shows its year, every card does', () => {
  const P = require(APP + '/js/ov-pres.js'), s = marsh(), st = P.story(s), cards = [].concat(...st.sections.map(x => x.cards));
  assert.ok(cards.some(c => c.chip), 'a card carries a year'); assert.ok(cards.every(c => c.chip), 'so every card does');
});

test('item 12: every retirement fund has its View button; "NinetyOne" and "Ninety One" are one provider; the contribution words wrap', () => {
  assert.ok(/vp\(idxOf\(f\.block, 'items', f\.item\)\)/.test(app('js/ov-present.js')));
  const items = [{ provider: 'Ninety One', policyNo: '' }];
  assert.strictEqual(docs.matchItem(items, { provider: 'NinetyOne' }, x => x.provider), items[0]);
  assert.ok(/small class="wrapw( cwords)?"/.test(app('js/ov-present.js')) && /small\.wrapw \{ white-space: normal/.test(app('css/present.css')));
});
