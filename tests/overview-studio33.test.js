'use strict';
/* Client Overview Studio 3.3: Paul's items found on a real client in 3.2 (relayed by the Fix Skills chat, 2 December 11:06), on the INVENTED model client Daniel Marsh.
   Each test names the item it proves; every one fails on the released 3.2 (run with OV_APP pointing at a copy of 3.2's app folder to see it). */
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
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('item 1: every Total row is the lines of its column added up; a printed total is only the amber check ("the schedule prints X; the lines add up to Y")', () => {
  const s = marsh(), p = policy(s), hh = ofType(p, 'household'), d = ofType(p, 'debt');
  hh.lsd.monthly = 53550; d.life.monthly = null; d.lsd.monthly = null; delete d.oldsrc; s.factFind.facts.debts.forEach(x => { x.inst = null; });          // Studio 3.10.5: the overview fills a debt's instalment only when the Fact Find has none
  p.printedTotals = { lsd: { monthly: 53550 } };
  docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'policy', number: '700000001', debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 15100 }] }] }, 'Client Overview 2025.xlsx', '01/06/2025');
  assert.strictEqual(d.lsd.monthly, 15100, 'the instalment was filled from the newest overview (its policy block)');
  assert.strictEqual(calc.shownTotals(p).lsd.monthly, 68650, 'the total is 53,550 + 15,100, never the printed 53,550');
  const msg = check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id).map(x => x.message);
  /* Studio 3.5.3 (item 2, Paul): R53,550 is the household's OWN monthly figure, not a total the schedule prints: no check. A figure that is a real printed total (it is no line's figure) still is */
  assert.ok(!msg.length, 'the household figure is not a printed total: ' + msg.join(' | '));
  p.printedTotals = { lsd: { monthly: 70000 } };
  const msg2 = check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id).map(x => x.message);
  assert.ok(msg2.some(m => /^The schedule prints R70,000\.00 for lump sum disability \(monthly\); the lines add up to R68,650\.00\.$/.test(m)), msg2.join(' | '));
  const q = calc.allQuotes(s).filter(x => x.kind === 'svchange')[0];
  q.printedTotals.life.lump = 7000000;
  assert.strictEqual(calc.shownTotals(q).life.lump, calc.totals(q).life.lump, 'a quote too');
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'totals.printed' && /^The quote prints R7,000,000/.test(x.message)));
});

test('item 4: the change moment pay-out mirrors the guide: its rows, wording and order, each row\'s pay-out date as printed (none carried), and the guide\'s own lines', () => {
  const s = marsh(), fna = calc.quotes(s, 'fna')[0];
  const q = docs.applyCmp(s, { number: fna.number, activationDate: '01/05/2027', activationText: '1 May 2027', asAt: '10 December 2025', growth: '5%', rows: [
    { key: 'total', label: 'Total for all your needs', today: 1200000, projected: 1900000, payoutDate: null },
    { key: 'retirement', label: 'Your retirement needs', today: 900000, projected: 1500000, payoutDate: 'From 1 June 2041' },
    { key: 'child', label: 'Your childcare needs for Mia', name: 'Mia', sname: 'Marsh', today: 300000, projected: 400000, payoutDate: '30 November 2034' }] }, 'BR CMPO - 110000001.pdf');
  assert.ok(q && q.cmp, 'read into the FNA');
  const b = calc.cmpBlock(q.cmp);
  assert.deepStrictEqual(b.rows.map(r => r.label), ['Total for all your needs', 'Your retirement needs', 'Your childcare needs for Mia']);
  assert.deepStrictEqual(b.rows.map(r => r.payout), ['', 'From 1 June 2041', '30 November 2034'], 'a row the guide gives no date stays empty; the others exactly as printed');
  assert.deepStrictEqual(b.lines, ['Pay-out values and projections as at 10 December 2025', 'Date your change moment pay-out will be activated 1 May 2027', 'Your current pay-out amount will grow by 5% at each policy anniversary'], 'Studio 3.5: the guide\'s own lines');
  assert.ok(/Read the WHOLE guide/.test(app('js/ov-docs.js')), 'the reading reads every page');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.cmpBlock\(/.test(app(f)), f));
});

test('item 6: a Premium button on the Presentation highlights the Premium column and every Monthly premium row', () => {
  const pr = app('js/ov-present.js');
  assert.ok(/\['prem', 'Premium'\]/.test(pr), 'the button');
  assert.ok((pr.match(/'prem'\)/g) || []).length >= 4, 'the policy cells it lights');
  assert.ok(/tr\[data-keys="total-premium"\] td:last-child[\s\S]{0,80}ps\.pil === 'prem'/.test(pr), 'every quote\'s Monthly premium bar too, without changing the quote table\'s markup');
});

test('item 5: Update Fact Find writes each quote decision beside the quote asked for (Personal Risk Covers comments) and the same facts into the action points for Sitamah; no Fact Find id is added', () => {
  const s = marsh(), fna = calc.quotes(s, 'fna')[0]; fna.status = 'accepted';
  const ff = JSON.parse(JSON.stringify(DM.FF)); ff.f = ff.f || {}; ff.f.pa_actions = { v: '1. Paperwork\n- Send the LOA.\n2. Personal risk\n- Request the BrightRock schedule.\n10. Next meeting\n- Book it.', st: 'confirmed' };
  const ups = store.ffUpdates(s, JSON.stringify(ff)), dec = ups.filter(u => /decisions/.test(u.id));
  assert.strictEqual(dec.length, 2, 'one for the comments box, one for the action points');
  const out = JSON.parse(store.applyFfUpdates(JSON.stringify(ff), ups, dec.map(u => u.id)));
  const cm = out.f.pr_life_cm.v;
  assert.ok(/^Client decisions \(Overview \d\d\/\d\d\/\d{4}\): BrightRock FNA CP 110000001 accepted; BrightRock .*CP 120000002 not taken up\.$/m.test(cm), cm);
  const pa = out.f.pa_actions.v.split('\n');
  const h2 = pa.indexOf('2. Personal risk'), h10 = pa.indexOf('10. Next meeting'), at = pa.findIndex(l => /^- Client decisions \(Overview/.test(l));
  assert.ok(h2 >= 0 && at > h2 && at < h10, 'a point under 2. Personal risk, before the next heading: ' + pa.join(' | '));
  assert.ok(pa.includes('1. Paperwork') && pa.includes('10. Next meeting'), 'the heading words are untouched');
  assert.deepStrictEqual(Object.keys(out.f).filter(k => !(k in ff.f) && !['pr_life_cm'].includes(k)), [], 'no new Fact Find id');
});

/* item 3: a pretend folder tree (read only), as round 1.50's */
class FileH { constructor(name) { this.kind = 'file'; this.name = name; } }
class Dir {
  constructor(name, parent) { this.kind = 'directory'; this.name = name; this.parent = parent || null; this.kids = new Map(); }
  async *entries() { for (const [n, h] of this.kids) yield [n, h]; }
  add(...names) { let d = this; for (const n of names) d = d.kids.get(n) || (d.kids.set(n, new Dir(n, d)), d.kids.get(n)); return d; }
  file(...n) { n.forEach(x => this.kids.set(x, new FileH(x))); return this; }
}
const F = require(APP + '/js/folders.js');

test('item 3 (cause 1): a Momentum group statement filed inside a BrightRock policy folder (Policy Schedules/2024) is listed, not set aside as another insurer\'s file', async () => {
  const c = new Dir('Marsh, Daniel');
  c.add('BR Personal Covers - 700000001', 'Policy Schedules', '2024').file('Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf', 'Policy Schedule.pdf');
  const scan = await F.policyScan({ rootKey: 'A', parts: ['Marsh, Daniel'], handle: c });
  const g = scan.groups.filter(x => /700000001/.test(x.name))[0];
  assert.ok(g, 'the policy folder');
  const all = (g.quotes || []).concat(g.files || []).map(f => f.name);
  assert.ok(all.includes('Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf'), 'listed: ' + all.join(', '));
  assert.ok(!(g.foreign || []).includes('Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf'), 'not set aside');
  assert.strictEqual(docs.classify('Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf', 'BR Personal Covers - 700000001/Policy Schedules/2024').block, 'group', 'read as Group benefits');
});

test('item 3 (cause 2): everything a membership certificate holds is kept and shown (salary, the multiple with its amount and cease age, the funeral of spouse and children, the income benefit\'s initial period)', () => {
  const s = marsh(), g = calc.groupItems(s).filter(x => x.kind === 'risk')[0];
  docs.applyGroup(s, g, { provider: 'Northwind Ltd', statementDate: '06/02/2024', salary: 600000, life: { amount: 2400000, endAge: '65', multiple: 4 }, ip: { amount: 37500, endAge: '65', period: '24 months' }, funeral: { amount: 30000, spouse: 30000, children: 15000, endAge: '65' } }, 'Momentum Group Life Statement - 06.02.24 (Marsh, Daniel).pdf');
  const d = calc.groupDetail(g).map(x => x.text);
  assert.deepStrictEqual(d, ['Annual benefit salary: R600,000.00', 'Death benefit: 4 x salary = R2,400,000.00 to age 65', 'Funeral cover: member R30,000.00, spouse R30,000.00, children R15,000.00 to age 65', 'Income disability: R37,500.00 p.m. initial period 24 months to age 65']);
  assert.ok(calc.groupHasFigures(g));
  assert.ok(/membership certificate/.test(app('js/ov-docs.js')) && /read the page images/.test(app('js/ov-docs.js')), 'a picture-only print is read from its page images');
});

test('item 3: a provident fund statement that states only a multiple (4x GLA with the pensionable salary) shows as a multiple of salary, to check; the rand amount is never worked out', () => {
  const s = marsh(), f = calc.groupItems(s).filter(x => x.kind === 'provident')[0];
  docs.applyGroup(s, f, { provider: 'Northwind Provident Fund', date: '28/02/2026', value: 450000, salary: 480000, life: { multiple: 4 } }, 'Northwind Provident Statement 2026.pdf');
  const d = calc.groupDetail(f);
  assert.ok(d.some(x => x.check && x.text === 'Group life: 4 x pensionable salary (salary R480,000.00)'), JSON.stringify(d));
  const p = check.run(s, { ran: true }).problems.filter(x => x.id === 'group.multiple');
  assert.strictEqual(p.length, 1); assert.ok(!/1,920,000/.test(p[0].message), 'never multiplied out');
});

test('item 3: the Presentation never says the client has group benefits over an empty table: no figures on file says so', () => {
  const s = marsh(); calc.groupItems(s).forEach(g => { ['life', 'sev', 'lsd', 'ip', 'funeral'].forEach(k => { if (g[k]) g[k].amount = null; }); });
  assert.ok(!calc.groupItems(s).some(calc.groupHasFigures));
  const pres = require(APP + '/js/ov-pres.js');
  const txt = JSON.stringify(pres.story ? pres.story(s) : '');
  assert.ok(!/You have group benefits through your employer/.test(txt), 'not the "you have" sentence');
  assert.ok(/No group benefit figures are on file\./.test(app('js/ov-present.js')) && /No group benefit figures are on file\./.test(app('js/ov-pdf.js')));
});
