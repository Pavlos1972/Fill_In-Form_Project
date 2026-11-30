/* Client Overview Studio 2.3 (30 November, the Fix Skills chat's relay of 10:47 for Paul): on a real client "Load from client folder" listed the folders, showed the tick list and then said "Could not open a file: A requested
   file or directory could not be found at the time an operation was processed", and NOTHING was read. The page opened every ticked file in one single step (Promise.all of getFile), so ONE file that raised NotFoundError threw
   the other files away, and the message did not name it. 2.3: every ticked file is opened on its own (a failed one is skipped, named with its folder and a plain reason, and the load goes on); a file that was found but could not
   be opened never makes its block say "none found"; a folder that cannot be read is named and skipped; a connected folder that is gone gets its own reason and the Reconnect button; Save is unchanged.
   Without a screen here: the plain words (failWhy, pathSentence), the folder walks with a folder that throws NotFoundError, the Load-only error list of findClients (and that Save still throws), the merge of the lists, the check
   (emptyNotes, dots) and the wiring. The pick list, the removed file and the Reconnect button are looked at in tests/browser/t-overview-round230.js. Invented names only. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.FF = { util: require('../app/js/util.js') };
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');
const F = require('../app/js/folders.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

/* ---------- a pretend folder tree in which one folder (or file) can be made to fail the way the browser fails ---------- */
function notFound() { const e = new Error('A requested file or directory could not be found at the time an operation was processed.'); e.name = 'NotFoundError'; return e; }
class FileH { constructor(name) { this.kind = 'file'; this.name = name; } async getFile() { if (this.gone) throw notFound(); return { name: this.name, size: 1 }; } }
class Dir {
  constructor(name, parent) { this.kind = 'directory'; this.name = name; this.parent = parent || null; this.kids = new Map(); this.fail = false; }
  async *entries() { if (this.fail) throw notFound(); for (const [n, h] of this.kids) yield [n, h]; }
  add(...names) { let d = this; for (const n of names) d = d.kids.get(n) || (d.kids.set(n, new Dir(n, d)), d.kids.get(n)); return d; }
  file(...n) { n.forEach(x => this.kids.set(x, new FileH(x))); return this; }
}
const client = d => ({ rootKey: 'A', parts: ['Test, Dora'], handle: d });
function tree() {
  const c = new Dir('Test, Dora');
  c.add('3. Quotes').file('BR FNA - 100200301 - R1500.00 - 10.03.26 - (D Test).pdf');
  c.add('6. Policy Schedules').add('2026').file('BR Policy Summary 811234567 - 2026.pdf');
  const br = c.add('BR Personal Covers - 811234567');
  br.add('Policy Schedules', '2026').file('Policy Schedule.pdf');
  br.add('Comparative Quotes', '2026 - Review').file('BR Serv Increase - 100200305 - R1450.00 - 05.01.26 - (D Test).pdf');
  br.add('Counter Offer Letter').file('Test, Dora cover terms (Cover Proposal 100200301 100200302).pdf');
  const rb = c.add('Coronation RA - 458899'); rb.add('2026').file('Statement 31.03.26.pdf');
  return c;
}
const names = list => list.map(x => x.name);

/* ---------- 1. what a failed step means, in plain words ---------- */
test('a failed step is told in plain words with a code the page can test; NotFoundError never blames OneDrive', () => {
  const w = F.failWhy(notFound());
  assert.strictEqual(w.code, 'missing'); assert.strictEqual(w.name, 'NotFoundError');
  assert.ok(/can no longer find it/.test(w.text) && /renamed, moved or replaced/.test(w.text) && /too long for Windows/.test(w.text), w.text);
  assert.ok(!/onedrive/i.test(w.text), 'the 5.0 rule: NotFoundError never blames OneDrive');
  assert.strictEqual(F.failWhy({ name: 'NotAllowedError', message: 'x' }).code, 'denied');
  assert.strictEqual(F.failWhy({ name: 'NotReadableError', message: 'x' }).code, 'locked');
  assert.strictEqual(F.failWhy({ name: 'TimeoutError', slow: true, message: 'x' }).code, 'slow');
  const o = F.failWhy(new TypeError('Boom')); assert.strictEqual(o.code, 'other'); assert.ok(/TypeError: Boom/.test(o.text));
  assert.strictEqual(F.failWhy(null).code, 'other', 'nothing at all');
});
test('a long full path is said, only when the connected folder\'s Windows path was typed; a short or unknown one says nothing', () => {
  const f = { rootKey: 'A', base: ['1. ON HOLD', 'Test, Dora'], rel: ['BR Personal Covers - 811234567', 'Comparative Quotes', '2026 - Review'], name: 'BR Serv Increase - 100200305 - R1450.00 - 05.01.26 - (D Test).pdf' };
  assert.strictEqual(F.pathSentence(f, {}), '', 'no path typed: nothing is guessed');
  assert.strictEqual(F.pathSentence(f, { A: 'C:\\x' }), '', 'a short path says nothing');
  const long = 'C:\\Users\\someone\\OneDrive - A Very Long Company Name Limited\\Wealth Revolution Documents and Client Files\\Current Clients and Prospects\\New Business';
  const over = F.pathSentence(f, { A: long });
  assert.ok(/full path is about \d+ characters, over the 259 Windows allows/.test(over) && /may well be why/.test(over), over);
  const mid = 'C:\\Users\\someone\\OneDrive - A Long Company Name Limited\\Wealth Revolution\\Clients';
  const near = F.pathSentence(f, { A: mid + 'x'.repeat(Math.max(0, 235 - (mid + '\\1. ON HOLD\\Test, Dora\\' + f.rel.join('\\') + '\\' + f.name).length)) });
  assert.ok(near === '' || /Windows allows 259/.test(near), 'near the limit it says the number, not a cause: ' + near);
  assert.strictEqual(F.pathSentence({ name: 'a.pdf' }, { A: long }), '', 'a file that does not know where it was found says nothing');
});

/* ---------- 2. the folder walks go on past a folder that cannot be read ---------- */
test('clientDocuments: a folder that throws NotFoundError is named and skipped, every other folder is still listed', async () => {
  const c = tree(); c.kids.get('6. Policy Schedules').kids.get('2026').fail = true;
  const out = await F.clientDocuments(client(c), {});
  assert.ok(names(out).some(n => /BR FNA/.test(n)), 'the quotes folder is still listed');
  assert.ok(!names(out).some(n => /Policy Summary/.test(n)), 'the failed folder gave nothing');
  assert.strictEqual(out.unreadable.length, 1); assert.strictEqual(out.unreadable[0].path, '6. Policy Schedules \\ 2026', 'the folder is named with the folder above it'); assert.strictEqual(out.unreadable[0].why.code, 'missing');
});
test('clientDocuments: the client\'s own folder cannot be read at all: said, not thrown', async () => {
  const c = tree(); c.fail = true;
  const out = await F.clientDocuments(client(c), {});
  assert.strictEqual(out.length, 0); assert.ok(out.unreadable.length >= 1 && out.unreadable[0].why.code === 'missing');
});
test('policyScan: one subfolder that cannot be read costs only itself; the other policy folders are read and finished', async () => {
  const c = tree(); c.kids.get('BR Personal Covers - 811234567').kids.get('Policy Schedules').fail = true;
  const out = await F.policyScan(client(c), {});
  const br = out.groups.find(g => /BR Personal/.test(g.name)), rb = out.groups.find(g => /Coronation/.test(g.name));
  assert.strictEqual(br.done, false, 'a policy folder with a part that could not be read is not "fully read"'); assert.strictEqual(br.unreadable.length, 1);
  assert.ok(/BR Personal Covers - 811234567 \\ Policy Schedules/.test(br.unreadable[0].path), br.unreadable[0].path);
  assert.strictEqual(rb.done, true); assert.deepStrictEqual(names(rb.files), ['Statement 31.03.26.pdf']);
  assert.ok(out.unfinished.indexOf(br.name) >= 0 && out.partial === true);
  assert.ok(out.unreadable.some(x => /Policy Schedules/.test(x.path)), 'the scan lists what it could not read');
});
test('policyScan: a Review folder inside a policy folder that fails leaves the schedule of the same policy folder read', async () => {
  const c = tree(); c.kids.get('BR Personal Covers - 811234567').add('2026 - Review').fail = true;
  const out = await F.policyScan(client(c), {});
  const br = out.groups.find(g => /BR Personal/.test(g.name));
  assert.ok(br.files.some(f => /Policy Schedule/.test(f.name)), 'the schedule is still found');
  assert.ok(br.unreadable.some(x => /2026 - Review/.test(x.path)), 'and the folder that failed is named');
});
test('clientDocuments: a Comparative Quotes review folder that fails is named, and the other quotes of the client are still listed', async () => {
  const c = tree(); c.kids.get('BR Personal Covers - 811234567').kids.get('Comparative Quotes').kids.get('2026 - Review').fail = true;
  const out = await F.clientDocuments(client(c), {});
  assert.ok(names(out).some(n => /BR FNA/.test(n)), 'the numbered quotes folder is still listed');
  assert.ok(out.unreadable.some(x => /Comparative Quotes \\ 2026 - Review/.test(x.path) && x.why.code === 'missing'), JSON.stringify(out.unreadable));
});
test('policyScan: the client\'s own folder cannot be listed: the result says so (error) and does not throw', async () => {
  const c = tree(); c.fail = true;
  const out = await F.policyScan(client(c), {});
  assert.strictEqual(out.error.code, 'missing'); assert.deepStrictEqual(out.groups, []); assert.strictEqual(out.partial, true);
});
test('counterOfferDocuments: a policy folder that cannot be listed is named and the others still give their files', async () => {
  const c = tree(); c.kids.get('Coronation RA - 458899').fail = true;
  const out = await F.counterOfferDocuments(client(c));
  assert.strictEqual(out.length, 1); assert.ok(/cover terms/.test(out[0].name));
  assert.ok(out.unreadable.length === 1 && out.unreadable[0].path === 'Coronation RA - 458899', JSON.stringify(out.unreadable));
});

/* ---------- 3. a connected folder that is gone: Load names it and goes on; Save is exactly as before ---------- */
test('findClients with a bad list: a connected folder that cannot be listed is recorded and the other one is still searched', async () => {
  const a = new Dir('New Business'); a.fail = true;
  const b = new Dir('Client Files'); b.add('T - Files', 'Test, Dora');
  const bad = [];
  const found = await F.findClients({ A: { handle: a }, B: { handle: b } }, 'Test', 'Dora', bad);
  assert.strictEqual(found.length, 1); assert.strictEqual(found[0].rootKey, 'B');
  assert.strictEqual(bad.length, 1); assert.strictEqual(bad[0].rootKey, 'A'); assert.strictEqual(bad[0].top, true); assert.strictEqual(bad[0].why.code, 'missing');
});
test('findClients without a bad list throws as before, so Save behaves exactly as it did', async () => {
  const a = new Dir('New Business'); a.fail = true;
  await assert.rejects(() => F.findClients({ A: { handle: a } }, 'Test', 'Dora'), e => e.name === 'NotFoundError');
});
test('a hold folder or letter folder that cannot be listed is recorded as not the top, and what was found stays found', async () => {
  const a = new Dir('New Business'); a.add('Test, Dora'); a.add('1. ON HOLD').fail = true;
  const bad = [];
  const found = await F.findClients({ A: { handle: a } }, 'Test', 'Dora', bad);
  assert.strictEqual(found.length, 1); assert.strictEqual(bad.length, 1); assert.strictEqual(bad[0].top, false); assert.strictEqual(bad[0].path, '1. ON HOLD');
});
test('mergeClientLists carries the folders that could not be read, each once', () => {
  const x = { path: '2026', why: { code: 'missing', text: 'a' } };
  const out = F.mergeClientLists([{ unreadable: [x] }, { unreadable: [x, { path: 'Other', why: { code: 'denied', text: 'b' } }] }]);
  assert.deepStrictEqual(out.unreadable.map(u => u.path), ['2026', 'Other']);
});

/* ---------- 4. a file that was found but not opened never makes its block say "none found" ---------- */
test('a block whose only file could not be opened says "found, could not be opened" in amber, never red "none found"', () => {
  const s = store.blank(); s.factFind = { facts: { asked: { blocks: { svIncrease: true } } } };           // round 2.4: asked for (a Fact Find that asks for this line), nothing loaded
  const base = check.emptyNotes(s, { ran: true, done: { svIncrease: true } });
  assert.strictEqual(base.svIncrease.all, true, 'without the unopened list it is red, as before');
  const n = check.emptyNotes(s, { ran: true, done: { svIncrease: true }, unopened: { svIncrease: ['BR Serv Increase - 100200305.pdf'] } });
  assert.strictEqual(n.svIncrease.all, false); assert.strictEqual(n.svIncrease.kind, 'part'); assert.strictEqual(n.svIncrease.unopened, true);
  assert.ok(/Found, but could not be opened: BR Serv Increase - 100200305\.pdf/.test(n.svIncrease.text), n.svIncrease.text);
  assert.strictEqual(check.dots(s, [], n).svIncrease, 'amber', 'the dot is amber (to look at), not red');
  assert.ok(/To check: Found, but could not be opened/.test(check.dotText(s, 'svIncrease', 'amber', [], n.svIncrease)));
});
test('a quote the adviser ADDED (a block nobody asked for) that could not be opened still says so; a block that holds something or whose search has not finished is left alone', () => {
  const s = store.blank(); s.factFind = { facts: { asked: { blocks: { fna: true } } } };                  // the Fact Find asks for the FNA only
  assert.strictEqual(check.emptyNotes(s, { ran: true, done: { svIncrease: true } }).svIncrease.kind, 'na', 'a straight increase nobody asked for stays dashed');
  const n = check.emptyNotes(s, { ran: true, done: { svIncrease: true }, unopened: { svIncrease: ['x.pdf'] } });
  assert.strictEqual(n.svIncrease.kind, 'part'); assert.strictEqual(n.svIncrease.unopened, true); assert.ok(/Found, but could not be opened: x\.pdf/.test(n.svIncrease.text), 'it was ticked with Add it: the file is named, the block is not "not asked for"');
  assert.strictEqual(check.dots(s, [], n).svIncrease, 'amber');
  const t = store.blank(); t.factFind = { facts: { asked: { blocks: { fna: true } } } };
  assert.ok(!check.emptyNotes(t, { done: {}, unopened: { fna: ['y.pdf'] } }).fna, 'a block whose search has not finished says nothing yet');
  const q = store.addQuote(t, 'fna'); q.number = '100880099'; assert.ok(!check.emptyNotes(t, { ran: true, done: { fna: true }, unopened: { fna: ['y.pdf'] } }).fna, 'a block that holds a quote is left alone');
});

/* ---------- 5. the wiring: no single step opens every file at once any more ---------- */
test('showList and Add counter offer open each file on its own; Save still uses the old findClients call', () => {
  const ui = app('js/ov-ui.js'), fu = app('js/folders-ui.js'), fo = app('js/folders.js');
  assert.ok(!/Promise\.all\(picked\.map\(function \(f\) \{\s*return f\.handle\.getFile\(\)/.test(ui) && !/Promise\.all\(picked\.map\(function \(f\) \{ return f\.handle\.getFile\(\); \}\)\)/.test(ui), 'no step opens every ticked file at once');
  assert.ok(/function openPicked\(picked, decorate\)/.test(ui) && (ui.match(/openPicked\(picked/g) || []).length >= 2, 'Load and the counter offer both use it');
  assert.ok(/Could not open ' \+ f\.name \+ where/.test(ui) && /It was skipped\./.test(ui), 'the sentence names the file and its folder');
  assert.ok(/function openFile\(handle\)/.test(fu) && /openFile: 20000/.test(fu), 'a limit for one file');
  assert.ok(/async function findClients\(roots, sname, fname, bad\)/.test(fo) && /if \(!bad\) throw e;/.test(fo), 'only the Load path swallows an error');
  assert.ok(!/findClients\([^)]*,\s*\w*bad\w*/.test(app('js/folders-ui.js').split('async function open(')[0] || ''), 'the Save path (resolveTarget and the like) does not pass a bad list');
  assert.ok(/res\.reason === 'stale'/.test(ui) && /Reconnect my folders/.test(ui), 'a connected folder that is gone gets the Reconnect button');
  assert.ok(/unopened: unopened/.test(ui), 'the check hears which files were found but not opened');
});
