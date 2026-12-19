'use strict';
/* Fact Find 6.7.2 (Paul 16/12, the voice log of a real review meeting; invented clients and figures only). Each test fails on 6.7.1.
   (1) the adviser opens a topic by naming its page first, like a heading: the screen moves there (8 of 10 page changes in the meeting were clicks); the balance stays (the client, a page named mid-sentence,
       a question about one box and the Client priorities page never move it); (2) more ways to say "next section"; (A) What to change has Decrease to / Decrease by, and a decrease is never written as an increase;
   (B) a product the client is cancelling is Not a priority, with the reason in its comments; (C) a health condition is Yes from the adviser's words only when they say the client has it;
   (D) "this one has to be removed" on the Debts page asks to remove the open (or only) debt. */
const test = require('node:test'), assert = require('node:assert');
const base = process.env.FF_APP || require('path').join(__dirname, '..', 'app');
global.window = global.window || {};
const schema = require(base + '/js/schema.js'), store = require(base + '/js/store.js'), A = require(base + '/js/actions.js');
const V = require(base + '/js/voice.js'), AI = require(base + '/js/voice-ai.js');
const idx = V.buildIndex(schema);
const head = t => (typeof V.headingSection === 'function' ? V.headingSection(t, idx) : 'missing');
const gotoOf = (t, cur) => (V.plan(t, idx, { cur }).actions.filter(a => a.do === 'cmd' && a.cmd && a.cmd.type === 'goto')[0] || { cmd: {} }).cmd.sec || null;
const guard = (acts, text, who, extra) => V.guardLine(acts, Object.assign({ text, who: who || 'adviser', prev: [], value: () => '' }, extra || {}));

test('(1) a page named first, like a heading, is a move: the meeting\'s own wording', () => {
  [['Occupation, I\'m going to leave you down with the same', 'occ'], ['Debt needs, now this one has to be removed, so that goes.', 'debts'], ['And your medical aid?', 'other'],
   ['So right now our priorities, what we\'re going to do is', 'prio'], ['Okay, now your debts', 'debts'], ['Right, debts next', 'debts'], ['Fantastic. Children, the eldest is in high school.', 'kids'],
   ['And retirement funds. You have an annuity, is that right?', 'retire'], ['Health?', 'health'], ['Okay, so medical aid, do you still have it?', 'other']]
    .forEach(([t, sec]) => assert.strictEqual(head(t), sec, t));
});

test('(1) the balance stays: a box, a page named later, a statement about a debt and the priority talk are not headings', () => {
  ['Work cell number?', 'Your income tax number?', 'Your kids are at school?', 'The debt is paid off.', 'Medical aid is going to be cancelled.', 'Retirement planning, that\'s not a priority.',
   'And the balance?', 'Perfect. Medical aid with the same provider.', 'I want to keep my will as it is.']
    .forEach(t => assert.strictEqual(head(t), null, t));
});

test('(1) the page\'s own reading moves first and still reads the rest of the line; not on the page already open', () => {
  assert.strictEqual(gotoOf('And your medical aid?', 'retire'), 'other');
  assert.ok(V.plan('And your medical aid?', idx, { cur: 'retire' }).actions.some(a => a.do === 'ask' && a.field === 'ma'), 'the box is still pointed at');
  assert.strictEqual(gotoOf('Occupation, I\'m going to leave you down with the same', 'info'), 'occ');
  assert.strictEqual(gotoOf('Okay, now your debts', 'debts'), null, 'already there');
});

test('(1) the question rule lets a heading move through, never the client\'s words, and a plain question still does not move', () => {
  const mv = [{ do: 'section', section: 'other' }, { do: 'ask', field: 'ma' }];
  assert.ok(guard(mv, 'And your medical aid?', 'adviser', { heading: 'other' }).some(a => a.do === 'section'), 'a heading question moves');
  assert.ok(!guard(mv, 'And your medical aid?', 'client', { heading: 'other' }).some(a => a.do === 'section'), 'the client never moves the screen');
  assert.ok(!guard(mv, 'Do you still have Discovery?', 'adviser', { heading: null }).some(a => a.do === 'section'), 'a question about a box does not move');
  assert.ok(guard([{ do: 'cmd', cmd: { type: 'goto', sec: 'debts' } }], 'Debts?', 'adviser', { heading: 'debts' }).some(a => a.do === 'cmd'));
});

test('(2) more ways to ask for the next or the previous section, and "let\'s chat about"', () => {
  ['Let\'s move on to the next section', 'Let\'s go to the next section', 'Next section please', 'On to the next page'].forEach(t => assert.strictEqual((V.parseCommand(t, idx) || {}).type, 'nextSection', t));
  assert.strictEqual((V.parseCommand('Okay, let\'s go back to the previous section', idx) || {}).type, 'prevSection');
  assert.deepStrictEqual(V.parseCommand('Let\'s chat about your debts', idx), { type: 'goto', sec: 'debts' });
  assert.strictEqual(V.parseCommand('the next section is debts', idx), null, 'a statement is not an order');
});

test('(1)(2) the page code: a heading may move (not on Client priorities), the move is made as it is heard, once, and the log says moved only when it did', () => {
  const ui = require('fs').readFileSync(base + '/js/ui.js', 'utf8');
  assert.match(ui, /if \(cur !== 'prio' && V\.headingSection\(t, vidx\)\) return true;/);
  assert.match(ui, /function vmMoveNow\(entry, pl\)/); assert.match(ui, /if \(pl0 && !quick\) vmMoveNow\(entry, pl0\);/);
  assert.match(ui, /vmCur\.movedTo === secId && cur === secId\) return;/); assert.match(ui, /vmCur\.movedTo && vmCur\.movedTo === cur\) return;/);
  assert.match(ui, /heading: vmCur\.movedTo \|\| \(cur !== 'prio' \? V\.headingSection\(vmCur\.text, vidx\) : null\)/);
  assert.match(ui, /a\.do === 'section' && a\.section === cur/);
  assert.match(AI.SYSTEM || require('fs').readFileSync(base + '/js/voice-ai.js', 'utf8'), /names a page first, like a heading/);
});

test('(A) What to change has Decrease to and Decrease by; the action point says decrease', () => {
  ['bfchg', 'chgq'].forEach(k => assert.deepStrictEqual(schema.lists[k].cols[1].o, ['Add', 'Increase to', 'Increase by', 'Decrease to', 'Decrease by', 'Remove', 'Keep as is'], k));
  const s = store.blank(); store.setField(s, 'fname', 'Thabo', 'typed'); store.setField(s, 'pr_life', schema.PRIORITY, 'typed'); store.addRow(s, 'risk', { prov: 'BrightRock' });
  store.setField(s, 'bf_chg_req', 'Request a quote', 'typed'); store.setField(s, 'bf_chg_type', 'Servicing', 'typed');
  store.addRow(s, 'bfchg', { ben: 'Life cover', chg: 'Decrease to', amt: 'R 1 500 000.00' }); store.addRow(s, 'bfchg', { ben: 'Household protector', chg: 'Decrease by', amt: 'R 2 000.00' });
  const pts = A.local(s).join('\n');
  assert.match(pts, /decrease life cover to R ?1 500 000(?:\.00)?, decrease household protector by R ?2 000(?:\.00)?/);
});

test('(A) a decrease is never written as an increase (the meeting: "decrease the whole of life cover" became Increase by)', () => {
  const r = guard([{ do: 'row', list: 'bfchg', values: { ben: 'Life cover', chg: 'Increase by', note: 'Decrease the whole of life cover' } }, { do: 'cell', list: 'bfchg', row: 2, col: 'chg', value: 'Increase to' }],
    'And we are going to decrease the household needs under disability.');
  assert.strictEqual(r[0].values.chg, 'Decrease by'); assert.strictEqual(r[1].value, 'Decrease to');
  assert.strictEqual(guard([{ do: 'cell', list: 'chgq', row: 1, col: 'chg', value: 'Increase to' }], 'Increase the life cover to two million')[0].value, 'Increase to', 'an increase stays');
});

test('(B) Paul 16/12: a product the client is cancelling is Not a priority, with the reason in its comments', () => {
  const r = guard([{ do: 'fill', field: 'pr_egar', value: 'Not a priority' }, { do: 'fill', field: 'pr_med', value: 'Priority: client agrees' }],
    'Education goal analysis is not a priority. Let\'s get them off. Medical aid is going to be cancelled.', 'adviser', { notPriority: schema.NOT_PRIORITY });
  assert.strictEqual(r.find(a => a.field === 'pr_med').value, 'Not a priority');
  assert.strictEqual(r.find(a => a.field === 'pr_med_cm').value, 'Medical aid is going to be cancelled.');
  assert.ok(!r.some(a => a.field === 'pr_egar_cm'), 'the cancelling sentence is the medical aid\'s, not the education one\'s');
  const t = guard([{ do: 'fill', field: 'pr_st', value: 'Not a priority' }], 'And short-term insurance will be canceled.');
  assert.deepStrictEqual(t.map(a => [a.field, a.value]), [['pr_st', 'Not a priority'], ['pr_st_cm', 'Short-term insurance will be cancelled.'], ['pr_st_why', 'Cancelling the product']]);          // 6.8 (D3): the Reason too
  const kept = V.guardLine([{ do: 'fill', field: 'pr_st', value: 'Not a priority' }], { text: 'Short-term will be cancelled.', who: 'adviser', prev: [], value: id => (id === 'pr_st_cm' ? 'Moving to a new broker.' : '') });
  assert.ok(!kept.some(a => a.field === 'pr_st_cm'), 'a comment already there is kept');
  assert.match(require('fs').readFileSync(base + '/js/voice-ai.js', 'utf8'), /cancelling or stopping[^']*NOT a priority/);
});

test('(C) a health condition is Yes from the adviser only when the words say the client has it', () => {
  const r = guard([{ do: 'fill', field: 'h_bp', value: 'Yes' }, { do: 'fill', field: 'h_chol', value: 'Yes' }], 'And my blood pressure and cholesterol.');
  assert.deepStrictEqual(r.map(a => a.field), []); assert.strictEqual(r.dropped.length, 2);
  assert.strictEqual(guard([{ do: 'fill', field: 'h_bp', value: 'Yes' }], 'You have high blood pressure, on medication.').length, 1);
  assert.strictEqual(guard([{ do: 'fill', field: 'h_bp', value: 'Yes' }], 'Yes', 'client').length, 1, 'the client\'s own yes');
  assert.strictEqual(guard([{ do: 'fill', field: 'h_oth', value: 'No' }], 'No HIV or any other health issues.').length, 1, 'a No is unchanged');
});

test('(D) "this one has to be removed" on the Debts page names the open or the only debt; it is still asked first', () => {
  const one = [{ type: 'Home loan' }], two = [{ type: 'Home loan' }, { type: 'Vehicle finance' }], on = { onDebts: true };
  assert.deepStrictEqual(V.removeDebtRef('Debt needs, now this one has to be removed, so that goes.', one, -1, on), { i: 0, is: [0] });
  assert.deepStrictEqual(V.removeDebtRef('that one goes', two, 1, on), { i: 1, is: [1] });
  assert.ok(V.removeDebtRef('this one has to be removed', two, -1, on).error, 'several debts and none open: the page asks which');
  assert.strictEqual(V.removeDebtRef('this one has to be removed', one, -1, { onDebts: false }), null, 'only on the Debts page');
  assert.strictEqual(V.removeDebtRef('Once it is paid this one has to be removed', one, -1, on), null, 'a plan is not the instruction');
  assert.match(require('fs').readFileSync(base + '/js/ui.js', 'utf8'), /\{ onDebts: cur === 'debts' \}/);
});

test('versions: Fact Find 6.7.2 on all four pages, tags 20261216a', () => {
  assert.ok(['6.7.2', '6.8', '6.8.1'].includes(schema.version)); assert.strictEqual(require(base + '/js/build.js').BUILD, schema.version);          // 6.8 followed
  const h = n => require('fs').readFileSync(base + '/' + n, 'utf8');
  ['index.html', 'overview.html', 'short-risk.html', 'capture-sheet.html'].forEach(n => { assert.ok(h(n).includes('<meta name="wr-build" content="' + schema.version + '">'), n); assert.ok(/js\/build\.js\?v=(?:20261216a|20261219b|20261219c)/.test(h(n)), n); });
  ['schema', 'actions', 'voice', 'voice-ai', 'ui'].forEach(f => assert.ok(new RegExp('js/' + f + '\\.js\\?v=(?:20261216a|20261219b|20261219c)').test(h('index.html')), f));
});
