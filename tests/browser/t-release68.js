/* Fact Find 6.8 (the Fact Find life cycle; WR Skills Fixes 1's brief, Paul's approval 19/12): on the real page, the layout of the new pages is measured, not only the values (rule 34).
   Meeting info first with its three lines; Client priorities: the strip, the decision buttons (five or three), the Reason with Not a priority, the quote cards in order with their Policy or CP number;
   Client history notes holds one box; Meeting notes last with its action points heading. Invented values only. Every check fails on 6.7.2 (the pages and the classes are new). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.waitForTimeout(300);
  const goto = async sec => { await p.click('.nav button[data-sec="' + sec + '"]'); await p.waitForTimeout(150); };
  const navs = await p.evaluate(() => [].map.call(document.querySelectorAll('.nav button[data-sec]'), b => b.dataset.sec));
  ok(navs[0] === 'mtginfo' && navs[navs.length - 1] === 'mtgnotes' && navs.indexOf('admin') === navs.length - 2, 'the left index: Meeting info first, Client history notes, Meeting notes last: ' + navs.join(','));
  ok(await p.evaluate(() => /Client history notes/.test(document.querySelector('.nav button[data-sec="admin"]').textContent)), 'Admin reads Client history notes');

  await goto('mtginfo');
  const mi = await p.evaluate(() => {
    const box = id => { const e = document.querySelector('[data-field="' + id + '"]') || document.querySelector('[data-f="' + id + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    return { consent: box('consent'), date: box('date'), meet: box('meet'), fu: box('next_appt'), fum: box('fu_meet'), stamps: !!document.querySelector('.stamps'), loaShown: !!document.querySelector('[data-f="loa"]') && document.querySelector('[data-f="loa"]').offsetParent !== null };
  });
  ok(mi.consent && mi.date && mi.meet && Math.abs(mi.consent.y - mi.date.y) < 6 && Math.abs(mi.date.y - mi.meet.y) < 6, 'B1: consent, First meeting completed and the kind of meeting on one line: ' + JSON.stringify([mi.consent, mi.date, mi.meet].map(x => x && Math.round(x.y))));
  ok(mi.fu && mi.fum && Math.abs(mi.fu.y - mi.fum.y) < 6 && mi.fu.y > mi.date.y + 20, 'B3: the follow-up date and its type on one line, below the Meeting line');
  ok(mi.stamps, 'B2: the stamps of the meetings held');
  ok(!mi.loaShown, 'B4: the LOA box is off screen');

  await goto('prio');
  const strip = await p.evaluate(() => { const s = document.querySelector('.pstrip'); return s ? s.querySelectorAll('button, a, .chip, [data-chip]').length : 0; });
  ok(strip >= 9, 'D1: the colour strip, a chip per area: ' + strip);
  const btns = await p.evaluate(() => [].map.call(document.querySelectorAll('.decbtns'), g => [g.querySelector('.decbtn').dataset.dec.split('|')[0], g.querySelectorAll('.decbtn').length]));
  const THINK = { life: 1, biz: 1, ra: 1, inv: 1 };
  ok(btns.length >= 8 && btns.every(([a, n]) => n === (THINK[a] ? 5 : 3)), 'D2: five buttons for life, business, RA, investments, three for the others: ' + btns.map(x => x.join(':')).join(','));
  const decOne = await p.evaluate(() => { const g = document.querySelector('.decbtns'); const bs = [].map.call(g.querySelectorAll('.decbtn'), b => b.getBoundingClientRect()); return bs.every(r => Math.abs(r.top - bs[0].top) < 4); });
  ok(decOne, 'D2: the buttons sit on one row');
  /* Not a priority on Investments shows the Reason */
  await p.click('.decbtn[data-dec^="inv|"]:nth-child(4)'); await p.waitForTimeout(150);
  const why = await p.evaluate(() => { const e = document.querySelector('[data-f="pr_inv_why"]'); return !!e && e.offsetParent !== null; });
  ok(why, 'D3: Not a priority asks the Reason');
  /* Priority on Personal risk, two FNA cards and a reduced card */
  await p.click('.decbtn[data-dec^="life|"]:nth-child(1)'); await p.waitForTimeout(150);
  await p.click('[data-rqadd="red"]'); await p.waitForTimeout(100);
  await p.click('[data-rqadd="fna"]'); await p.waitForTimeout(100);
  const cards = await p.evaluate(() => [].map.call(document.querySelectorAll('.qcards .qcard'), c => ({ t: (c.querySelector('b,h4,.qh') || c).textContent.trim().slice(0, 40), y: c.getBoundingClientRect().top, pol: !!c.querySelector('[data-rqk="pol"], input[placeholder*="CP"], [data-k="pol"]') || /Policy or CP number/.test(c.textContent) })));
  ok(cards.length === 2 && cards[0].y < cards[1].y && /FNA/.test(cards[0].t) && /Reduced/.test(cards[1].t), 'D4: the cards always in the order FNA, Shortfall, Like-for-like, Reduced, Benefit change: ' + JSON.stringify(cards.map(c => c.t)));
  ok(cards.every(c => c.pol), 'D5: every card has its Policy or CP number');
  ok(await p.evaluate(() => /Now in place/.test(document.body.textContent)), 'D4: the Now in place line');

  await goto('admin');
  const adm = await p.evaluate(() => { const q = id => document.querySelector('[data-f="' + id + '"]'); return { cc: !!q('cc_notes'), pa: !!q('pa_actions') && q('pa_actions').offsetParent !== null }; });
  ok(adm.cc && !adm.pa, 'E: Client history notes holds the Current Client box; the action points are not here');

  await goto('mtgnotes');
  const mn = await p.evaluate(() => ({ ys: !!document.querySelector('[data-f="year_short"]'), head: /Action points for Sitamah/.test(document.body.textContent), list: !!document.querySelector('.mtgwrap, .mtglist') }));
  ok(mn.ys && mn.head && mn.list, 'F: Meeting notes: the year in short, the action points heading and the meetings of the year: ' + JSON.stringify(mn));

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
