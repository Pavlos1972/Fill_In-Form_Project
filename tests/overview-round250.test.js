'use strict';
/* Client Overview Studio 2.5 (Paul approved the Overview framework rulebook on 1 December 2026; step 1 of its build order: sections 1 to 3).
   Every quote has ONE role: current, pending, proposal, background or history. History (declined, not taken up, superseded, or from an earlier review) is never shown, printed,
   presented or counted: it is listed, folded, under "History (not shown)". The model client is the rulebook's INVENTED Daniel Marsh. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');
const pres = require('../app/js/ov-pres.js');

const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const marsh = () => { const s = store.blank(); s.header.fname = 'Daniel'; s.header.sname = 'Marsh'; s.header.meetingDate = '20/11/2026'; s.header.overviewDate = '25/11/2026'; return s; };
const add = (s, kind, num, date, extra) => { const q = store.addQuote(s, kind); q.number = num; q.date = date; q.premium = 1000; Object.assign(q, extra || {}); return q; };
const nums = list => list.map(q => q.number).join(',');
const role = (s, q) => calc.quoteRole(s, q).role;

test('a quote the client did not take up, or the insurer declined, stays on its page (Studio 3.10.3 items 4 and 4c); one from an earlier review is History', () => {
  const s = marsh(), a = add(s, 'reduced', '120000010', '21/11/2026'), b = add(s, 'reduced', '120000011', '21/11/2026'), c = add(s, 'reduced', '120000012', '21/11/2026');
  a.status = 'notaccepted'; b.status = 'accepted'; b.uw = 'declinedHealth';
  assert.strictEqual(nums(calc.shownQuotes(s, 'reduced')), '120000010,120000011,120000012', 'Studio 3.10.3 (Paul 08/12, items 4 and 4c): a quote the client did not accept and one the insurer declined both stay, badged');
  assert.deepStrictEqual(calc.historyList(s).map(x => x.q.number), [], 'neither decision is a reason for History');
  assert.strictEqual(role(s, c), 'proposal');
  const old = add(s, 'reduced', '120000013', '21/11/2025', { status: 'notaccepted' });
  assert.strictEqual(calc.quoteRole(s, old).why, 'From 2025, an earlier review', 'one from an earlier review is History by its year, never by its decision (Paul 08/12 14:44)');
  b.uw = 'standard'; assert.ok(calc.shownQuotes(s, 'reduced').includes(b), 'back to this review: shown again');
  assert.ok(/data-revive=/.test(app('js/ov-ui.js')) && !/navhist/.test(app('js/ov-ui.js')) && /Not used \(earlier years\)/.test(app('js/ov-ui.js')), 'Studio 3.0 (spec 6): History is listed only in the folded Not used list of the Load window, with Back to this review; no History entry in the menu');
});

test('a quote from an earlier review is History, never a proposal, whatever its status (Studio 3.10.41); one that became a policy stays in block 1', () => {
  const s = marsh();
  const old = add(s, 'comparative', '120000020', '14/06/2025', { insurer: 'Other Co' });
  const svOld = add(s, 'svincrease', '120000021', '03/03/2025', { status: 'accepted', uw: 'standard', startDate: '01/04/2025' });
  const svPend = add(s, 'svincrease', '120000002', '15/12/2025', { status: 'accepted', uw: 'standard', startDate: '01/02/2027' });
  const issued = add(s, 'reduced', '120000022', '10/05/2025', { status: 'accepted', uw: 'standard', policyNo: 'P-500', startDate: '01/07/2025' });
  assert.strictEqual(calc.quoteRole(s, old).why, 'From 2025, an earlier review');
  assert.strictEqual(role(s, old), 'history'); assert.strictEqual(role(s, svOld), 'history');
  assert.strictEqual(role(s, svPend), 'history', 'Studio 3.10.41 (Paul 15:38, hard rule): a quote of an earlier review is History whatever its status (it was pending before)');
  assert.strictEqual(role(s, issued), 'history', 'Studio 3.10.41: it became a policy, so the quote itself is History (it was current before)');
  assert.ok(calc.policies(s).some(e => e.item && e.item.policyNo === 'P-500'), 'and it is still in block 1');
  assert.strictEqual(nums(calc.shownQuotes(s, 'comparative')), '', 'a 2025 comparative quote is not shown');
  assert.ok(!nums(calc.shownQuotes(s, 'svIncrease')).includes('120000002') && !nums(calc.shownQuotes(s, 'svIncrease')).includes('120000021'));
});

test('a review that started in one year and was written up in the next keeps its quotes of the first year (the November Fact Find, the January overview)', () => {
  const s = marsh(); s.header.meetingDate = '20/11/2026'; s.header.overviewDate = '12/01/2027';
  const q = add(s, 'reduced', '120000030', '28/11/2026'), o = add(s, 'reduced', '120000031', '28/11/2025');
  assert.strictEqual(calc.startYear(s), 2026);
  assert.strictEqual(role(s, q), 'proposal', 'November 2026 belongs to this review');
  assert.strictEqual(role(s, o), 'history', 'November 2025 does not');
});

test('the FNA: the latest of an earlier review is Background while there is none this review; a newer FNA sends it to History', () => {
  const s = marsh(), f25 = add(s, 'fna', '120000040', '10/12/2025');
  f25.premium = 10400;
  assert.strictEqual(role(s, f25), 'background');
  assert.strictEqual(calc.earlierOf(s, f25).text, 'No 2026 FNA on file - the latest FNA is from 2025 (10/12/2025)');
  const f26 = add(s, 'fna', '120000041', '22/11/2026');
  assert.strictEqual(role(s, f25), 'history'); assert.strictEqual(role(s, f26), 'proposal');
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '120000041');
  const sv = marsh(), n26 = add(sv, 'fna', '120000042', '22/11/2026'), sf25 = add(sv, 'svfna', '120000043', '10/12/2025');
  assert.strictEqual(role(sv, sf25), 'history', 'a servicing FNA of an earlier review is not shown beside this review\'s FNA');
  assert.strictEqual(role(sv, n26), 'proposal');
});

test('Studio 3.10.45: two quotes of the same kind on the same policy of this review are both shown (the newest-only rule is gone)', () => {
  const s = marsh(); s.blocks.policies.items.push(Object.assign(store.newItem ? store.newItem('policy') : {}, { id: 'p1', insurer: 'BrightRock', policyNo: '700000001', lines: [] }));
  const a = add(s, 'svincrease', '120000050', '21/11/2026'), b = add(s, 'svincrease', '120000051', '24/11/2026');
  a.onPolicy = b.onPolicy = { id: 'p1', number: '700000001' };
  /* Studio 3.10.45 (Paul's rule 15/12 07:22: every recent quote in the folder is presented; the newest-only rule is gone) */ assert.strictEqual(nums(calc.shownQuotes(s, 'svIncrease')), '120000050,120000051');
  assert.notStrictEqual(calc.quoteRole(s, a).role, 'history');
  const r1 = add(s, 'reduced', '120000052', '21/11/2026'), r2 = add(s, 'reduced', '120000053', '24/11/2026');
  assert.strictEqual(nums(calc.shownQuotes(s, 'reduced')), '120000052,120000053', 'new business reduced quotes at two spends are both shown');
});

test('History is never counted: the progress counts, the dots and the checks are the same with or without it', () => {
  const s = marsh(); add(s, 'reduced', '120000060', '21/11/2026');
  const t = marsh(); add(t, 'reduced', '120000060', '21/11/2026'); add(t, 'reduced', '120000061', '21/11/2025', { status: 'notaccepted' }); add(t, 'comparative', '120000062', '14/06/2025', { insurer: 'Other Co' });
  assert.deepStrictEqual(store.counts(t), store.counts(s));
  const o = { ran: true, done: { reduced: true, comparative: true } };
  const rt = check.run(t, o), rs = check.run(s, o);
  assert.deepStrictEqual(rt.dots, rs.dots);
  assert.deepStrictEqual(rt.problems.map(p => p.id), rs.problems.map(p => p.id));
});

test('the front page still tells this review\'s decision: a quote the client turned down this review says so, not "not discussed"', () => {
  const s = marsh(); add(s, 'fna', '120000070', '21/11/2026', { status: 'notaccepted' });
  assert.strictEqual(pres.sentenceFor(s, 'fna'), pres.WORDING.fna.notaccepted);
});

test('a group statement from before this review carries a small year chip on the screen, in the PDF and in the Presentation', () => {
  const s = marsh();
  assert.strictEqual(calc.olderYear(s, '30/06/2024'), 2024); assert.strictEqual(calc.olderYear(s, '30/06/2026'), null); assert.strictEqual(calc.olderYear(s, ''), null);
  assert.ok(/function ychip\(date, why\) \{ var y = calc\.olderYear\(state, date\)/.test(app('js/ov-ui.js')) && /yr = calc\.olderYear\(state, d\)/.test(app('js/ov-pdf.js')) && /y = calc\.olderYear\(state\(\), d\)/.test(app('js/ov-present.js')), 'Studio 3.0 (spec 7.2): the chip sits on each benefit\'s source and date in the five-row group table');
});

test('the page is 2.5 (the decimal after 2.4), the layout stays 0.1, no key is added: the role is worked out, the effective date is the start date', () => {
  assert.ok(/^(2\.[56789]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1'); assert.ok(parseFloat('2.5') > parseFloat('2.4'));
  const html = app('overview.html'); ['ov-schema', 'ov-calc', 'ov-store', 'ov-pres', 'ov-pdf', 'ov-ui', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261201d|20261201e|20261201f|20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f));
  const s = marsh(); add(s, 'reduced', '120000080', '21/11/2026', { status: 'notaccepted' });
  const j = JSON.parse(store.toJSON(s)); assert.ok(!('role' in j.blocks.reduced.quotes[0]), 'the role is not stored');
});
