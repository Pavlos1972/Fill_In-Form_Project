/* Client Overview Studio 2.4 (30 November, Paul's folder rule relayed by the Fix Skills chat at 14:06, found on a real client the same day, and his answer of 14:50): a policy folder whose status is "(NTU)", "(Not Taken Up)", "(Declined)" or "(Withdrawn)" is NOT live,
   and so are Transferred, Cancelled and Lapsed (the negated-word rule of 1.9 still applies): none of its quotes ever loads (a quote in a dead policy's folder is history), but the folder is still named as a former policy; and a SUB-folder marked with one of the seven words anywhere inside a policy folder is ignored with all its files.
   Without a screen: the name parser, every walk (policyScan, clientDocuments, counterOfferDocuments, viewableFiles, clientSubfolder), read only. Invented client and numbers only: none of the names or numbers below is a real client's. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.FF = { util: require('../app/js/util.js') };
const F = require('../app/js/folders.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

const calls = { write: 0 };
class FileH { constructor(name) { this.kind = 'file'; this.name = name; } async createWritable() { calls.write++; throw new Error('read only'); } }
class Dir {
  constructor(name, parent) { this.kind = 'directory'; this.name = name; this.parent = parent || null; this.kids = new Map(); }
  async *entries() { for (const [n, h] of this.kids) yield [n, h]; }
  add(...names) { let d = this; for (const n of names) d = d.kids.get(n) || (d.kids.set(n, new Dir(n, d)), d.kids.get(n)); return d; }
  file(...n) { n.forEach(x => this.kids.set(x, new FileH(x))); return this; }
  async getDirectoryHandle() { calls.write++; throw new Error('read only'); }
  async getFileHandle() { calls.write++; throw new Error('read only'); }
  async removeEntry() { calls.write++; throw new Error('read only'); }
}
const client = d => ({ rootKey: 'A', parts: ['Test, Dora'], handle: d });
const P = n => F.parsePolicyFolder(n);
const Q = (no, prem, date) => 'BR Quote - ' + no + ' - R' + prem + ' - ' + date + ' - (D Test).pdf';

function tree() {
  const c = new Dir('Test, Dora');
  const live = 'BR Personal Covers - 100200300';
  c.add(live, 'Policy Schedules', '2026').file('Policy Schedule.pdf');
  c.add(live, 'Servicing').file('BR Serv Increase - 200300400 - R1500.00 - 04.01.27 - (D Test).pdf');
  c.add(live, 'Servicing', 'BR Serv - 100200300 (NTU)').file('BR Serv Increase - 200300401 - R900.00 - 05.01.27 - (D Test).pdf');          // Paul's shape: the page does not enter a named sub-folder like this at all (marked or not); Paul, 14:50: leave as is (his naming guide files servicing quotes under Comparative Quotes > yyyy - Review)
  c.add(live, 'Servicing', '2027 Servicing').file('BR Serv Increase - 200300413 - R700.00 - 05.01.27 - (D Test).pdf');
  c.add(live, 'Servicing', '2027 Servicing (NTU)').file('BR Serv Increase - 200300414 - R950.00 - 05.01.27 - (D Test).pdf');
  c.add(live, 'Comparative Quotes', '2027 - Review').file(Q('200300402', '800.00', '06.01.27'));
  c.add(live, 'Comparative Quotes', '2027 - Review (Withdrawn)').file(Q('200300403', '810.00', '06.01.27'));
  c.add(live, 'Comparative Quotes', '2026 - Review (Not Declined)').file(Q('200300407', '820.00', '07.12.26'));
  c.add(live, '2027 - Review').file(Q('200300411', '850.00', '11.01.27'));
  c.add(live, '2027 - Review (Withdrawn)').file(Q('200300412', '860.00', '11.01.27'));
  c.add(live, 'Counter Offer Letter').file('cover terms (Cover Proposal 200300402 200300408).pdf');
  c.add(live, 'Counter Offer Letter (Declined)').file('cover terms (Cover Proposal 200300403 200300409).pdf');
  c.add('BR Personal Covers - R 1875.00 (NTU)', 'Comparative Quotes').file(Q('200300404', '1875.00', '08.01.27'));
  c.add('BR Personal Covers - R 1875.00 (NTU)', 'Counter Offer Letter').file('cover terms (Cover Proposal 200300404 200300410).pdf');
  c.add('BR Personal Covers - 100200308 (Declined)', 'Comparative Quotes').file(Q('200300406', '830.00', '09.01.27'));
  c.add('BR Personal Covers - 100200310 (Lapsed)', 'Comparative Quotes').file(Q('200300420', '700.00', '09.01.27'));
  c.add('BR Personal Covers - 100200311 (Cancelled)', 'Comparative Quotes', '2026 - Review').file(Q('200300421', '710.00', '09.12.26'));
  c.add('BR Personal Covers - 100200312 (Transfered)', 'Comparative Quotes').file(Q('200300422', '720.00', '09.01.27'));
  c.add('BR Personal Covers - 100200313 (Not Transferred)', 'Comparative Quotes').file(Q('200300423', '730.00', '09.01.27'));
  c.add(live, 'Comparative Quotes', '2025 - Review (Cancelled)').file(Q('200300424', '740.00', '09.12.25'));
  c.add('BR Personal Covers - 100200309 (Not Declined)', 'Comparative Quotes').file(Q('200300405', '840.00', '10.01.27'));
  return c;
}
const flat = fs => fs.map(f => f.rel.concat([f.name]).join('/')).sort();

test('the status words: (NTU), (Not Taken Up), (Declined) and (Withdrawn) are not live, with or without brackets; the negated word is not the status; the product keeps its own words', () => {
  [['NTU', 'ntu'], ['Not Taken Up', 'ntu'], ['not taken up', 'ntu'], ['Declined', 'declined'], ['Withdrawn', 'withdrawn']].forEach(([w, st]) => {
    ['BR Personal Covers - 100200300 - (' + w + ')', 'BR Personal Covers - 100200300 (' + w + ')', 'BR Personal Covers - 100200300 - ' + w].forEach(n => { const p = P(n); assert.strictEqual(p.status, st, n); assert.strictEqual(p.product, 'Personal Covers', n + ': the status word is not part of the product'); assert.ok(p.policy, n); });
  });
  assert.strictEqual(P('BR Personal Covers - R 1875.00 (NTU)').status, 'ntu'); assert.strictEqual(P('BR Personal Covers - R 1875.00 (NTU)').number, '', 'an amount is not a policy number');
  ['Not Declined', 'Not NTU', 'Not Withdrawn', 'Never declined', 'Not Taken Up'.replace(/^/, 'Not ')].forEach(w => { const p = P('BR Personal Covers - 100200300 - (' + w + ')'); assert.strictEqual(p.status, 'live', w); });
  assert.strictEqual(P('BR Personal Covers - 100200300 - (Transferred)').status, 'transferred', 'the older words are as they were'); assert.strictEqual(P('BR Personal Covers - 100200300').status, 'live');
  assert.strictEqual(F.deadMarked('BR Serv - 100200300 (NTU)'), true); ['Lapsed', 'Cancelled', 'Canceled', 'Transferred', 'Transfered'].forEach(w => assert.strictEqual(F.deadMarked('BR Personal Covers - 100200300 (' + w + ')'), true, w)); assert.strictEqual(F.deadMarked('Cancellations'), false, 'a longer word is not the word'); assert.strictEqual(F.deadMarked('BR Personal Covers - 100200300 (Not Transferred)'), false); assert.strictEqual(F.deadMarked('2027 - Review (Withdrawn)'), true); assert.strictEqual(F.deadMarked('Servicing'), false); assert.strictEqual(F.deadMarked('Withdrawals'), false, 'a longer word is not the word'); assert.strictEqual(F.deadMarked('Not Declined'), false);
});

test('policyScan: a policy folder marked NTU, Declined or Withdrawn is named as not live and never looked into; the Servicing sub-folder marked NTU and a review folder marked Withdrawn are ignored with their files; a (Not Declined) folder is live', async () => {
  const c = tree(); calls.write = 0; const scan = await F.policyScan(client(c));
  assert.deepStrictEqual(scan.notLive.map(x => x.name).sort(), ['BR Personal Covers - 100200308 (Declined)', 'BR Personal Covers - 100200310 (Lapsed)', 'BR Personal Covers - 100200312 (Transfered)', 'BR Personal Covers - R 1875.00 (NTU)'], 'every dead policy folder is still named as a former policy');
  /* Studio 3.10.57 (Paul 17/12): a folder whose name only says (Cancelled) is a cancellation IN PROGRESS: a live group marked cancelling, its quotes history (none read) */
  assert.deepStrictEqual(scan.groups.map(g => g.name).sort(), ['BR Personal Covers - 100200300', 'BR Personal Covers - 100200309 (Not Declined)', 'BR Personal Covers - 100200311 (Cancelled)', 'BR Personal Covers - 100200313 (Not Transferred)']);
  const cg = scan.groups.filter(x => x.name === 'BR Personal Covers - 100200311 (Cancelled)')[0]; assert.ok(cg.cancelling, 'marked cancelling'); assert.strictEqual((cg.quotes || []).length, 0, 'its quotes are history');
  const g = scan.groups.filter(x => x.name === 'BR Personal Covers - 100200300')[0], all = g.files.concat(g.quotes || []);
  const names = flat(all).join('|');
  assert.ok(/200300400/.test(names), 'the live Servicing quote is found: ' + names); assert.ok(/200300411/.test(names), 'the live review folder\'s quote is found');
  assert.ok(/200300413/.test(names), 'a Servicing sub-folder the page enters (a year-style name) is read'); assert.ok(!/200300414/.test(names), 'and its twin marked (NTU) is not'); assert.ok(!/200300401/.test(names), 'the quote inside the Servicing sub-folder marked (NTU) is never read'); assert.ok(!/200300412/.test(names), 'nor the one inside the review folder marked (Withdrawn)');
  assert.strictEqual(calls.write, 0, 'read only');
});

test('clientDocuments: the Comparative Quotes of an NTU or Declined policy folder never load, nor those of a sub-folder marked Withdrawn; the live ones and the (Not Declined) and (Not Transferred) ones do; every dead folder is one of the seven words', async () => {
  const c = tree(); const d = flat(await F.clientDocuments(client(c))).join('|');
  assert.ok(/200300402/.test(d) && /200300407/.test(d) && /200300405/.test(d), 'the live quotes: ' + d);
  assert.ok(!/200300403/.test(d), 'a review folder marked (Withdrawn)'); assert.ok(!/200300404/.test(d), 'the policy folder marked (NTU)'); assert.ok(!/200300406/.test(d), 'the policy folder marked (Declined)');
  assert.ok(!/200300420|200300421|200300422/.test(d), 'the policy folders marked (Lapsed), (Cancelled) and (Transfered): a quote in a dead policy\'s folder is history (Paul, 14:50)'); assert.ok(/200300423/.test(d), 'a folder marked (Not Transferred) is live'); assert.ok(!/200300424/.test(d), 'a review folder marked (Cancelled)');
});

test('counterOfferDocuments: a Counter Offer Letter folder of an NTU policy folder, or itself marked, is not read', async () => {
  const c = tree(); const d = flat(await F.counterOfferDocuments(client(c))).join('|');
  assert.ok(/200300408/.test(d), 'the live one: ' + d); assert.ok(!/200300409/.test(d), 'a Counter Offer Letter folder marked (Declined)'); assert.ok(!/200300410/.test(d), 'the NTU policy folder');
});

test('viewableFiles and clientSubfolder: a folder marked NTU is ignored with all its files, and is never the Comparative Quotes folder the file window opens in', async () => {
  const c = tree(); const v = flat(await F.viewableFiles(client(c))).join('|');
  assert.ok(/200300402/.test(v) && /200300400/.test(v), 'the live files can be opened'); assert.ok(!/200300401|200300403|200300404|200300406|200300412|200300414|200300420|200300421|200300422|200300424/.test(v), 'no marked folder is walked: ' + v); assert.ok(/200300413/.test(v), 'the unmarked twin is');
  const only = new Dir('Test, Dora'); only.add('BR Personal Covers - R 1875.00 (NTU)', 'Comparative Quotes').file(Q('200300404', '1875.00', '08.01.27')); only.add('BR Personal Covers - 100200300', 'Comparative Quotes');
  const sub = await F.clientSubfolder(client(only), 'comparative'); assert.deepStrictEqual(sub.parts.slice(-2), ['BR Personal Covers - 100200300', 'Comparative Quotes'], 'the file window opens in the live policy folder, not the NTU one');
});

test('the rule is written in the code once, with the seven words, and every walk asks it', () => {
  const fo = app('js/folders.js');
  assert.ok(/DEAD_WORDS = \['transfer\+ed', 'cancel\+ed', 'lapsed', 'ntu', 'not\[\\\\s-\]\+taken\[\\\\s-\]\+up', 'declined', 'withdrawn'\]/.test(fo) && /function deadMarked\(name\)/.test(fo) && /deadMarked: deadMarked/.test(fo));
  assert.ok((fo.match(/deadMarked\(/g) || []).length >= 9, 'every walk asks it');
});
