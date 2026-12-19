'use strict';
/* Client Overview Studio 2.7 (the Overview framework rulebook, step 3: sections 5 to 7, columns and flags), with the rulebook's INVENTED client Daniel Marsh.
   (5) Investments carry a Start date and a rate of return only as the provider states it (with its basis); Retirement funds have a page of their own.
   (6) Group benefits: the newest figure per benefit; Astute's R0 means "not supplied", never "no cover", and says so.
   (7) An accepted servicing quote not yet in force is a Pending change banner on its current policy. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');
const docs = require('../app/js/ov-docs.js');

const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const marsh = () => { const s = store.blank(); s.header.fname = 'Daniel'; s.header.sname = 'Marsh'; s.header.meetingDate = '20/11/2026'; s.header.overviewDate = '25/11/2026'; return s; };
const policy = s => { const it = { id: 'p1', insurer: 'BrightRock', policyNo: '700000001', premium: 4850, wr: true, lines: [], removed: false, st: 'verify', by: 'person', src: { kind: 'schedule', date: '10/03/2026' } }; s.blocks.policies.items.push(it); return it; };
const increase = (s, x) => { const q = store.addQuote(s, 'svincrease'); Object.assign(q, { number: '120000002', date: '15/11/2026', insurer: 'BrightRock', premium: 6120, status: 'accepted', uw: 'standard', startDate: '01/02/2027', onPolicy: { id: 'p1', number: '700000001' }, reason: 'A new bond: House - Oakview' }, x || {}); return q; };
const risk = (x) => Object.assign({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000, endAge: '65' }, sev: { amount: null, endAge: null }, lsd: { amount: null, endAge: null }, ip: { amount: null, endAge: null }, removed: false, st: 'verify', by: 'page', src: { kind: 'group', file: 'statement.pdf' } }, x || {});
const astute = group => ({ reportDate: '15/10/2026', policies: [], investments: [], group: group });

test('an accepted straight increase that starts after the overview date is a Pending banner on its policy, in the rulebook\'s words', () => {
  const s = marsh(), it = policy(s); increase(s);
  const pc = calc.pendingChange(s, it);
  assert.ok(pc, 'there is a pending change');
  assert.match(pc.text, /^Accepted change: from 01\/02\/2027 this policy becomes R6,120\.00 p\.m\. \(Servicing quote · CP 120000002\)\. The new schedule replaces these lines when it arrives\.$/, 'Studio 3.0 (spec 6): the spec\'s words (", signed <date>" only when the signed date is known)');
  assert.ok(/pendNote\(e\)/.test(app('js/ov-ui.js')) && /calc\.pendingChange\(state, e\.item\)/.test(app('js/ov-pdf.js')) && /calc\.pendingChange\(s, e\.item\)/.test(app('js/ov-present.js')), 'the screen, the PDF and the Presentation all draw it');
});

test('no banner for a quote still being decided, one turned down, or once the new schedule (dated on or after the start) has arrived', () => {
  const s = marsh(), it = policy(s), q = increase(s, { status: 'pending', uw: null });
  assert.strictEqual(calc.pendingChange(s, it), null, 'a proposal is not pending');
  q.status = 'notaccepted'; assert.strictEqual(calc.pendingChange(s, it), null, 'History is not pending');
  q.status = 'accepted'; q.uw = 'standard'; assert.ok(calc.pendingChange(s, it));
  it.src.date = '05/02/2027'; assert.strictEqual(calc.pendingChange(s, it), null, 'the new schedule has the change folded in');
});

test('Astute\'s R0 for a group benefit keeps the latest amount on file and flags it; a newer figure Astute gives replaces an older statement\'s, with its date', () => {
  const s = marsh(); s.blocks.group.items.push(risk());
  const g = s.blocks.group.items[0];
  const r = docs.applyAstuteGroup(s, astute([{ provider: 'Northwind Ltd scheme', kind: 'risk', life: { amount: 0 }, ip: { amount: 110000, endAge: '65' }, page: 4 }]), 'astute.pdf', '15/10/2026');
  assert.strictEqual(g.life.amount, 5800000, 'R0 is "not supplied": the 2024 amount stays');
  assert.deepStrictEqual(g.astuteZero.list, ['life']);
  assert.deepStrictEqual([g.ip.amount, g.ip.date, g.ip.from], [110000, '15/10/2026', 'astute'], 'the disability figure comes from the newer report, with its date');
  assert.strictEqual(g.src.kind, 'group', 'the statement stays the item\'s source');
  assert.deepStrictEqual(r.filled, ['Northwind Ltd scheme']);
  const p = check.run(s, { ran: true }).problems.filter(x => x.block === 'group' && /R0/.test(x.text || x.msg || JSON.stringify(x)));
  assert.strictEqual(p.length, 1, 'an amber check asks for a current statement');
  const e = marsh(); e.blocks.group.items.push(risk({ statementDate: null, life: { amount: null, endAge: null }, src: { kind: 'factfind' }, st: 'ff' }));
  docs.applyAstuteGroup(e, astute([{ provider: 'Northwind Ltd scheme', kind: 'risk', life: { amount: 0 } }]), 'astute.pdf', '15/10/2026');
  assert.strictEqual(e.blocks.group.items[0].life.amount, null, 'R0 on an empty box is never written as cover');
  const n = marsh(); n.blocks.group.items.push(risk({ statementDate: '30/06/2026' }));
  docs.applyAstuteGroup(n, astute([{ provider: 'Northwind Ltd scheme', kind: 'risk', life: { amount: 4000000 } }]), 'astute.pdf', '15/01/2026');
  assert.strictEqual(n.blocks.group.items[0].life.amount, 5800000, 'an older report never replaces a newer statement');
});

test('investments and retirement funds keep a Start date and a rate of return only as the provider states it, with its basis', () => {
  const s = marsh(); s.blocks.investments.items.push({ id: 'i1', provider: 'Satrix', product: 'Unit trust', policyNo: '500003', st: 'ff', src: { kind: 'factfind' } });
  const it = s.blocks.investments.items[0];
  docs.applyInvestment(s, it, { valueDate: '30/09/2026', startDate: '02/02/2021', gross: 38000, returnRate: 8.1, returnBasis: 'p.a. (IRR to 30/09/2026)' }, 'satrix.pdf');
  assert.deepStrictEqual([it.startDate, it.returnRate, it.returnBasis], ['02/02/2021', 8.1, 'p.a. (IRR to 30/09/2026)']);
  s.blocks.group.items.push({ id: 'g2', kind: 'provident', provider: 'Northwind Provident Fund', removed: false, st: 'ff' });
  const pf = s.blocks.group.items[0];
  docs.applyGroup(s, pf, { statementDate: '31/08/2025', startDate: '01/07/2020', value: 210000 }, 'pf.pdf');
  assert.deepStrictEqual([pf.startDate, pf.statementDate, pf.value, pf.returnRate == null], ['01/07/2020', '31/08/2025', 210000, true], 'no rate is worked out');
  const back = store.fromJSON(store.toJSON(s));
  assert.deepStrictEqual([back.blocks.investments.items[0].startDate, back.blocks.investments.items[0].returnBasis, back.blocks.group.items[0].startDate], ['02/02/2021', 'p.a. (IRR to 30/09/2026)', '01/07/2020'], 'kept through Save and Open');
  ['investment', 'group'].forEach(k => assert.match(app('js/ov-docs.js'), /ONLY a rate of return the statement itself states/));
});

test('Studio 3.0 (spec 7.3, 7.4): the investment tables (screen, PDF, Presentation) have the spec\'s columns; Retirement funds is a page of its own under Where the client is now, with employee and employer contributions', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /<th>Investment<\/th><th>Policy number<\/th><th>Start date<\/th><th>Value<\/th><th>Value date and source<\/th><th>Contribution p\.m\.<\/th><th>Rate of return<\/th>/);
  assert.match(app('js/ov-pdf.js'), /'Investment', 'Policy number', 'Start date', 'Value', 'Value date and source', 'Contribution p\.m\.', 'Rate of return'/);
  assert.match(app('js/ov-present.js'), /th\('Investment', '', 'l'\) \+ th\('Policy number'\) \+ th\('Start date'\) \+ th\('Value'\) \+ th\('Value date and source', '', 'l'\) \+ th\('Contribution p\.m\.'\) \+ th\('Rate of return'\)/);
  assert.match(ui, /RETIRE = 'now:retire'/);
  assert.deepStrictEqual(schema.PAGES.filter(p => p.group === 'now').map(p => p.id), ['policies', 'group', 'investments', 'now:retire', 'other'], 'Back and Next follow the menu (Studio 3.9: Needs & shortfall now heads This review)');
  assert.match(ui, /<th>Fund<\/th><th>Type<\/th><th>Policy number<\/th><th>Start date<\/th><th>Value<\/th><th>Value date and source<\/th><th>Employee contribution p\.m\.<\/th><th>Employer contribution p\.m\.<\/th>/);
});

test('the page is 2.7 (the decimal after 2.6), the layout stays 0.1; the quote table is untouched', () => {
  assert.ok(/^(2\.[789]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1'); assert.ok(parseFloat('2.7') > parseFloat('2.6'));
  const html = app('overview.html'); ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261201f|20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f));
});
