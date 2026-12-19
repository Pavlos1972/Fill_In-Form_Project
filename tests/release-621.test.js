/* Fact Find 6.2.1 and Client Overview Studio 3.6.1 (Paul, 03/12/2026 15:36): two tabs of one client never show different facts. js/filesync.js on a pretend browser storage and channel; the pages' wiring by its source.
   All of these fail on 6.2 / 3.6 (there is no js/filesync.js there). The pages themselves: tests/browser/t-studio361.js. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const FS = require('../app/js/filesync.js'), HF = require('../app/js/handover.js');
function fakeWin() {
  const m = {}, ev = {};
  return { m, localStorage: { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } },
    addEventListener: (t, f) => { (ev[t] = ev[t] || []).push(f); }, removeEventListener: (t, f) => { ev[t] = (ev[t] || []).filter(x => x !== f); }, fire: (t, e) => (ev[t] || []).forEach(f => f(e)) };
}
const DM = { fname: 'Daniel', sname: 'Marsh' };

test('a save is recorded per kind and client: the file name, who saved and the time, and no answers', () => {
  const w = fakeWin(), rec = FS.record('factfind', DM, 'Fact Find (Audio to Text) - 15.09.26 - (Daniel Marsh) - updated 03.12.26.json', 'overview', null, 1000, w);
  assert.strictEqual(rec.kind, 'factfind'); assert.strictEqual(rec.by, 'overview');
  const got = FS.savedAt('factfind', { fname: 'daniel james', sname: ' MARSH ' }, w);
  assert.ok(got && got.at === 1000 && /updated 03\.12\.26/.test(got.name), 'the same client typed another way finds it');
  assert.strictEqual(FS.savedAt('overview', DM, w), null, 'the overview is a kind of its own');
  assert.strictEqual(FS.savedAt('factfind', { fname: 'Daniel', sname: 'Marshall' }, w), null, 'another client finds nothing');
  assert.ok(!/R 38 000|n_info/.test(w.m[FS.KEY]), 'no answer of the file is kept in the record');
  assert.strictEqual(FS.record('factfind', { fname: 'Daniel', sname: '' }, 'x.json', 'factfind', null, 1, w), null, 'no surname: nothing to record');
});

test('the newer of the file and the draft wins: a draft older than the save (or with no time) is not offered', () => {
  assert.strictEqual(FS.decide(900, { at: 1000 }), 'file', 'the draft changed before the save');
  assert.strictEqual(FS.decide(1100, { at: 1000 }), 'draft', 'the draft changed after the save: offered');
  assert.strictEqual(FS.decide(0, { at: 1000 }), 'file', 'a draft with no time (kept by 6.2) is older than a recorded save');
  assert.strictEqual(FS.decide(900, null), 'draft', 'no save recorded: the draft is offered as before');
  assert.strictEqual(FS.decide(1100, { at: 1000 }, 1200), 'file', 'the file on disk changed later still');
  assert.ok(FS.draftStale(900, { at: 1000 }) && !FS.draftStale(1100, { at: 1000 }) && !FS.draftStale(900, null));
});

test('the other tabs hear a save once, never their own, through the storage event too', () => {
  const w = fakeWin(), heard = [];
  const stop = FS.listen(r => heard.push(r), w);
  const other = { kind: 'factfind', who: DM, name: 'a.json', by: 'overview', tab: 'another-tab', at: 2000, id: 'another-tab-1' };
  w.fire('storage', { key: FS.LAST, newValue: JSON.stringify(other) });
  w.fire('storage', { key: FS.LAST, newValue: JSON.stringify(other) });
  w.fire('storage', { key: FS.LAST, newValue: JSON.stringify(Object.assign({}, other, { tab: FS.TAB, id: FS.TAB + '-x' })) });
  w.fire('storage', { key: 'something-else', newValue: '{}' });
  assert.strictEqual(heard.length, 1, 'heard once; this page\'s own save and other keys are ignored'); assert.strictEqual(heard[0].by, 'overview');
  stop(); w.fire('storage', { key: FS.LAST, newValue: JSON.stringify(Object.assign({}, other, { id: 'another-tab-2' })) });
  assert.strictEqual(heard.length, 1, 'stopped');
  assert.ok(FS.sameWho({ fname: 'Daniel James', sname: 'Marsh' }, DM) && !FS.sameWho({ fname: 'Dan', sname: 'Marsh' }, DM) && !FS.sameWho({ fname: '', sname: '' }, { fname: '', sname: '' }));
  assert.strictEqual(FS.byText('overview'), 'the Overview'); assert.strictEqual(FS.byText('factfind'), 'the Fact Find');
});

test('the hand-over leaves who it is for in a few bytes, even when the browser refuses the whole Fact Find', () => {
  const w = fakeWin(), set = w.localStorage.setItem;
  w.localStorage.setItem = (k, v) => { if (k === HF.KEY) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } set(k, v); };
  const ff = JSON.stringify({ app: 'wr-fact-find', f: { fname: { v: 'Daniel' }, sname: { v: 'Marsh' } }, l: {} });
  assert.strictEqual(HF.send(ff, 'x', w), false, 'the full hand-over did not fit');
  assert.strictEqual(HF.peek(w), null);
  const r = HF.peekWho(HF.KEY, w); assert.ok(r && r.who.sname === 'Marsh' && r.who.fname === 'Daniel', 'but who it is for came through');
  HF.sendFull(ff, 'x', w); assert.strictEqual(HF.peekWho(HF.KEY_FF, w).who.sname, 'Marsh', 'the Studio\'s hand-over to the Fact Find too');
  assert.strictEqual(HF.peekWho(HF.KEY, w, Date.now() + HF.MAX + 1), null, 'an hour later it is gone');
});

test('the pages: both load filesync.js, keep the draft\'s time, record every save, follow the other tabs and never offer the same client\'s draft from the Fact Find', () => {
  ['index.html', 'overview.html'].forEach(f => { assert.ok(/js\/filesync\.js\?v=(?:20261203e|20261211c|20261214b|20261215c|20261216a|20261219b|20261219c)/.test(app(f)), f); assert.ok(app(f).indexOf('filesync.js') < app(f).indexOf(f === 'index.html' ? 'js/ui.js' : 'js/ov-ui.js'), f + ': before the page script'); });
  const ui = app('js/ui.js'), ov = app('js/ov-ui.js');
  [ui, ov].forEach((s, i) => {
    const n = i ? 'Studio' : 'Fact Find';
    assert.ok(/DRAFT_KEY \+ '-at'/.test(s), n + ': the draft keeps the time of its last change');
    assert.ok(/FS\.decide\(draftAt\(\)/.test(s), n + ': on opening, the newer of the file and the draft wins');
    assert.ok(/FS\.listen\(syncFrom\)/.test(s) && /visibilitychange/.test(s) && /addEventListener\('focus', syncCheck\)/.test(s), n + ': follows the other tabs, and catches up when shown again');
    assert.ok(/FS\.bar\(document, rec/.test(s), n + ': a tab with unsaved changes gets the bar');
  });
  assert.ok(/FS\.record\('factfind', ffWho\(\), h\.name, 'factfind', h\)/.test(ui), 'the Fact Find records its save');
  assert.ok(/FS\.record\('overview', ovWho\(\)/.test(ov) && /FS\.record\('factfind', ovWho\(\), ffRes\.r\.handle\.name, 'overview'/.test(ov), 'the Studio records its save and the Fact Find it wrote');
  assert.ok(/sameAsHO\(restored\)\) \{ restored = null/.test(ov) && /peekWho\(HF\.KEY\)/.test(ov), 'the Studio from the Fact Find never offers the same client\'s draft, also when only who it was for came through');
  assert.ok(/Updated by ' \+ esc\(byText\(rec\.by\)\) \+ ' - reload/.test(app('js/filesync.js')), 'the bar says "Updated by the Overview - reload"');
});

test('versions: Fact Find 6.2.1 (build 6.2.1 on all four pages), Studio page 3.6.1; no id or saved-file key changed', () => {
  const v = require('../app/js/schema.js').version; assert.ok(/^6\.(2\.1|3|4|5|6|7|7\.[12]|8(?:\.1)?)$/.test(v)); assert.strictEqual(require('../app/js/build.js').BUILD, v);          // Fact Find 6.3 (Studio 3.9) followed
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.ok(app(f).includes('<meta name="wr-build" content="' + v + '">'), f));
  assert.match(app('js/ov-schema.js'), /PAGE_VERSION = '3\.(6\.1|7|8(?:\.[12])?|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)'/);
});
