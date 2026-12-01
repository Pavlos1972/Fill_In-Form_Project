/* The Client Overview Studio's Presentation, the part that needs no screen: the nine tabs and which page each holds, which pages have something to show, the ONE wording table for the sentences on the Overview page
   (chosen from the Fact Find's answers and the Studio's blocks, never guessed), and the private key-points library (what is loaded, which cards show for what is highlighted, in which sections).
   The screen itself is js/ov-present.js; this file is tested on its own (tests/overview-present.test.js).
   The Presentation has NO voice (Paul, 22 November: too volatile, removed altogether): everything is done by clicking. Rules that are built in here and must not be undone (docs/PROJECT-CLIENT-OVERVIEW.md section 8):
   - the key-points library is private: only a point with an approval (who and when) AND a source (the page of the client's own quote, checked against brightrock.co.za) is ever kept; none of it is in the repository;
   - what a click asks the library for is decided by plain code from a closed list of benefit keys, never by a guess; the ACI card is built from the client's own quote, not from the library;
   - a sentence on the Overview page is only ever one of the sentences in WORDING, chosen by a rule; an area the Fact Find has no answer for says "This was not discussed in our last meeting."
   Loads in the browser (window.OV.pres) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ov-schema.js'), require('./ov-calc.js'));
  else { root.OV = root.OV || {}; root.OV.pres = factory(root.OV.schema, root.OV.calc); }
})(typeof self !== 'undefined' ? self : this, function (schema, calc) {
  /* ---------- the tabs, under the FOUR headings (Paul, 25 November, round 2.0): Where you are now, Servicing your current policies, New business quotes, Investments & goals. A tab can hold several of the Studio's blocks, chosen by a small button on the page.
     A tab with nothing to show is greyed and cannot be clicked; a heading none of whose tabs has anything is not shown. ---------- */
  var TABS = [
    { id: 'map', l: 'Overview', blocks: ['map'] },
    { id: 'policies', l: 'Current personal risk policies', group: 'now', blocks: ['policies'] },
    { opt: true, id: 'lastfna', l: 'Your last needs analysis', group: 'now', blocks: ['lastfna'] },          // round 2.9 (rulebook section 10): the Background FNA sits under Where you are now
    { id: 'group', l: 'Group benefits', group: 'now', blocks: ['group'] },
    { id: 'investments', l: 'Investments', group: 'now', blocks: ['investments'] },
    { opt: true, id: 'retirement', l: 'Retirement funds', group: 'now', blocks: ['retire'] },
    { id: 'shortfall', l: 'Shortfall', group: 'now', blocks: ['shortfall'] },
    { id: 'servicing', l: 'Servicing quotes', group: 'servicing', blocks: ['svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction'] },
    { id: 'fna', l: 'FNA quote', group: 'newbiz', blocks: ['fna', 'shortfallQuote'] },
    { id: 'reduced', l: 'Reduced quotes', group: 'newbiz', blocks: ['reduced', 'comparative'] },
    { id: 'proposed', l: 'Proposed investments', group: 'inv', blocks: ['proposed'] },
    { id: 'goals', l: 'Goal analysis', group: 'inv', blocks: ['goals'] },
    { id: 'instalment', l: 'Instalment Protector', tail: true, blocks: ['instalment'] },
    { opt: true, id: 'business', l: 'Business', after: 'biz', blocks: ['business'] },          // round 2.9: the Business, only for a business owner or business cover
    { id: 'other', l: 'Medical aid, will & short-term', after: 'also', blocks: ['other'] }          // round 2.9: Also in place comes last          // round 2.4 (Paul, 13:20): a slide, not a Studio block: it has a tab only when the overview holds an Instalment Protector
  ];
  var ORDER = ['map', 'policies', 'lastfna', 'group', 'investments', 'retire', 'shortfall'].concat(schema.BLOCKS.filter(function (b) { return b.group !== 'now'; }).map(function (b) { return b.id; })).concat(['instalment', 'business', 'other']);          // round 2.9: the rulebook's order
  var TAB_OF = {}; TABS.forEach(function (t) { t.blocks.forEach(function (b) { TAB_OF[b] = t.id; }); });
  var KP_FILE = 'wr-keypoints.json', KP_MAX = 8, KP_LONG = 200, KP_SOURCE_LONG = 120;

  /* The line keys a row answers to: its type, and for a child or a debt its own name, so one line can be found. The last key is the most specific one. */
  function lineKeys(l) {
    var keys = ['type:' + (l && l.type || 'other')];
    if (l && l.type === 'child' && l.name) keys.push('child:' + calc.norm(l.name));
    if (l && l.type === 'debt' && (l.debt || l.bank)) keys.push('debt:' + calc.norm(l.debt || l.bank));
    return keys;
  }

  /* The debts of the client that carry an Instalment Protector: a debt line of a BrightRock policy or of a BrightRock quote the page shows (one the client has not turned down and the insurer has not declined) whose Instalment Protector is more than nothing; one row for each debt (its name and lender): the client's policy first (a pending quote never replaces what a policy already shows for the same debt), then the quotes; "<debt>, <lender>: R… p.m.". */
  function instalmentLines(state) {
    var by = {}, order = [];
    var add = function (it, from) {
      if (!it || !/bright/i.test(it.insurer || '')) return;
      calc.activeLines(it).forEach(function (l) {
        if (l.type !== 'debt' || !l.ip || typeof l.ip !== 'object' || !calc.isNum(l.ip.monthly) || !(l.ip.monthly > 0)) return;
        var name = [String(l.debt || '').trim(), String(l.bank || '').trim()].filter(Boolean).join(', ') || 'Debt', k = calc.norm(l.debt || '') + '|' + calc.norm(l.bank || '');
        if (by[k]) return; order.push(k); by[k] = { debt: String(l.debt || ''), bank: String(l.bank || ''), amount: l.ip.monthly, text: name + ': ' + calc.fmtR(l.ip.monthly) + ' p.m.', from: from };
      });
    };
    calc.policies(state).forEach(function (e) { add(e.item, 'policy'); });
    calc.allQuotes(state).forEach(function (q) { if (!calc.dead(q)) add(q, 'quote'); });
    return order.map(function (k) { return by[k]; });
  }

  /* ---------- which pages have something to show: a tab with nothing to show is greyed and cannot be clicked ---------- */
  function facts(state) { return (state && state.factFind && state.factFind.facts) || null; }
  function answers(state) { var f = facts(state); return (f && f.answers) || {}; }
  function hasContent(state, id) {
    var B = (state && state.blocks) || {};
    if (id === 'map') return true;
    if (id === 'instalment') return instalmentLines(state).length > 0;
    if (id === 'lastfna') return fnaBackground(state);
    if (id === 'retire') return calc.groupItems(state).some(function (g) { return g.kind === 'pension' || g.kind === 'provident'; });
    if (id === 'business') return !!calc.business(state).shown;
    if (id === 'policies') return calc.policies(state).length > 0;
    if (id === 'fna' || id === 'shortfallQuote' || id === 'reduced' || id === 'comparative') return calc.quotes(state, id).length > 0;
    if (schema.blocksById[id] && schema.blocksById[id].servicing) return calc.quotes(state, id).length > 0;
    if (id === 'group') return calc.groupItems(state).length > 0 || calc.personalInvestments(state).count > 0 || answers(state).hasGroup === 'No';      // "no group benefits" is something to show (three red lines)
    if (id === 'shortfall') return !!calc.shortfall(state).has;
    if (id === 'investments') return calc.investments(state).length > 0;
    if (id === 'proposed') return calc.active(B.proposed && B.proposed.items).length > 0;
    if (id === 'goals') return calc.active(B.goals && B.goals.items).length > 0;
    if (id === 'other') return ((B.other && B.other.items) || []).some(function (i) { return !i.removed && (i.company || i.product || i.note || i.policyNo || calc.isNum(i.premium)); });
    return false;
  }
  /* A block can be opened when the PDF has a page for it (calc.pageShown) and there is something on it. Round 2.1 (Paul, 25 November): the five blocks of Where you are now are ALWAYS open (an empty one says so in one line);
     a quote page opens only when it holds a quote. */
  function fnaBackground(state) { var f = calc.shownQuotes(state, 'fna').filter(function (q) { return !calc.parentOf(state, q); })[0]; return !!f && calc.quoteRole(state, f).role === 'background'; }
  function blockOn(state, id) {
    if (id === 'lastfna' || id === 'retire' || id === 'business') return hasContent(state, id);
    if (id === 'fna' && fnaBackground(state)) return false;          // the Background FNA is shown under Where you are now, not as this review's quote
    var bd = schema.blocksById[id]; return id === 'map' || !!(bd && bd.group === 'now') || (calc.pageShown(state, id) && hasContent(state, id));
  }
  function tabOn(state, tabId) { var t = TABS.filter(function (x) { return x.id === tabId; })[0]; return !!t && t.blocks.some(function (b) { return blockOn(state, b); }); }
  function firstBlock(state, tabId) { var t = TABS.filter(function (x) { return x.id === tabId; })[0]; return t ? (t.blocks.filter(function (b) { return blockOn(state, b); })[0] || null) : null; }
  function tabBlocks(state, blockId) { var t = TABS.filter(function (x) { return x.id === TAB_OF[blockId]; })[0]; return t ? t.blocks.filter(function (b) { return blockOn(state, b); }) : []; }
  /* The blocks that can be reached, in order, for next / back and the arrow keys: the Overview and every block that can be opened. */
  function shownOrder(state) { return ORDER.filter(function (id) { return blockOn(state, id); }); }

  /* ---------- the Overview page: ONE wording table (Paul, 22 November) so he can approve and change the sentences once ---------- */
  var WORDING = {
    /* The Instalment Protector slide (Paul, 30 November 13:20; BrightRock's brief \"Debt instalment protector for individual life\" v1.0, July 2021): a short summary in plain words, shown only when the overview holds a BrightRock policy or quote with an Instalment Protector on a debt line. */
    instalment: {
      title: 'Instalment Protector',
      what: ['Covers your monthly debt instalment if you are retrenched.', 'It is part of BrightRock’s temporary expenses cover.', 'BrightRock pays the instalment straight to your bank or lender.'],
      when: ['The debt need has temporary expenses, permanent expenses and death cover on the same debt.', 'The debt is ceded to the lender that gave you the loan: a pay-out always goes to the lender, never to you.'],
      how: ['It starts after the waiting period chosen on the debt need (at least 1 month).', 'It pays for as long as you are unemployed but actively looking for work.', 'Up to 12 months per retrenchment, and up to 36 payments in total over separate retrenchments.'],
      not: ['You were not employed continuously for 24 months before, or for 12 months with the same employer right before.', 'You are self-employed, a director, a business owner, or a contract, part-time, seasonal or casual worker.', 'You are retired, a home executive, a student or not working.', 'Dismissal, resignation, voluntary retrenchment or an unprotected strike.', 'You knew of the retrenchment within 3 months of the cover or cession starting.', 'A family business, or an employer outside South Africa.', 'You are retrenched again from an employer BrightRock has already paid a claim for.'],
      yours: 'Your debts with an Instalment Protector',
      footer: 'A brief summary of BrightRock’s debt instalment protector - full terms in BrightRock’s latest Product Guide.'
    },
    notDiscussed: 'This was not discussed in our last meeting.',
    heading: '{name}, here’s what we’ll cover today',
    headingNoName: 'Here’s what we’ll cover today',
    policies: { none: 'You have no personal policies in place right now.', one: 'You have one policy with {insurers} right now. We’ll show you what it covers.', many: 'You have {count} policies with {insurers} right now. We’ll show you what they cover.',
      oneNoName: 'You have one policy in place right now. We’ll show you what it covers.', manyNoName: 'You have {count} policies in place right now. We’ll show you what they cover.' },
    fna: { some: 'Based on our last meeting, we’ll show you what you ideally need to take out.', accepted: 'You accepted this cover. The insurer is now assessing your application.', standard: 'You accepted this cover and the insurer approved it at standard rates.',
      terms: 'You accepted this cover. The insurer has come back with its terms, and we’ll go through them with you.', counter: 'The insurer has sent a counter offer for this cover, and we’ll go through it with you.', counteraccepted: 'You accepted the insurer’s counter offer for this cover.',
      counterrefused: 'You decided not to take up the insurer’s counter offer for this cover.', declined: 'The insurer was not able to offer this cover.', notaccepted: 'You decided not to take out this cover.' },
    shortfall: { some: 'We’ll show you the gap between what you have and what you need.' },
    reduced: { some: 'A more affordable way to close that gap.', accepted: 'You accepted this more affordable cover. The insurer is now assessing your application.', standard: 'You accepted this more affordable cover and the insurer approved it at standard rates.',
      terms: 'You accepted this more affordable cover. The insurer has come back with its terms, and we’ll go through them with you.', counter: 'The insurer has sent a counter offer for this more affordable cover, and we’ll go through it with you.', counteraccepted: 'You accepted the insurer’s counter offer for this more affordable cover.',
      counterrefused: 'You decided not to take up the insurer’s counter offer for this more affordable cover.', declined: 'The insurer was not able to offer this more affordable cover.', notaccepted: 'You decided not to take out this more affordable cover.' },
    group: { none: 'You have no group benefits in place. Your employer doesn’t cover you for anything.', some: 'Your employer covers you for {cover}.', someNoAmounts: 'You have group benefits through your employer.', fundOnly: 'Your employer provides a retirement fund, but no group risk cover.' },
    groupCover: { life: 'life cover', sev: 'severe illness cover', lsd: 'disability cover', ip: 'income protection' },
    retirement: { has: 'You already have a retirement annuity.', cannotAfford: 'You can’t afford an RA right now.', asked: 'We’ll show you what a retirement annuity could do for you.', none: 'You don’t have a retirement annuity.' },
    investments: { none: 'You don’t have any investments right now.', one: 'You have one investment with {providers} right now.', many: 'You have {count} investments with {providers} right now.', oneNoName: 'You have one investment right now.', manyNoName: 'You have {count} investments right now.' },
    goals: { none: 'You didn’t ask us for a goal analysis at this time.', done: 'A goal analysis was done for you.', asked: 'You asked us for a goal analysis. We’ll go through it once it is back.' },
    medical: { medical: 'You have medical aid in place.', hospital: 'You have a hospital plan in place.', none: 'You don’t have medical aid.' },
    will: { upToDate: 'Your will is in place and up to date.', needsUpdate: 'Your will is in place but needs updating.', has: 'You have a will.', none: 'You don’t have a will.' },
    shortterm: { review: 'Your short-term insurance is being reviewed, and we’re waiting for feedback.', has: 'You have short-term insurance in place.', none: 'You don’t have short-term insurance.', spouse: 'Your spouse looks after your short-term insurance.' }
  };
  var NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function words(n) { return n >= 0 && n < NUMBER_WORDS.length ? NUMBER_WORDS[n] : String(n); }
  function listOf(a) { a = a.filter(Boolean); return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  /* One provider, one spelling (round 2.4, Paul 30 November): "NinetyOne" and "Ninety One" are one provider: names are compared by their letters and digits only, and the spelling with the spaces is the one shown. */
  function unique(a) {
    var by = {}, order = [];
    a.forEach(function (x) {
      var t = String(x == null ? '' : x).trim(), k = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (!k) return;
      if (!by[k]) { by[k] = t; order.push(k); } else if ((t.match(/ /g) || []).length > (by[k].match(/ /g) || []).length) by[k] = t;
    });
    return order.map(function (k) { return by[k]; });
  }

  /* The eleven cards: a card with a page behind it (opens) is bright and opens that tab; the others show their sentence only. */
  var AREAS = [
    { id: 'policies', head: 'Current personal risk policies', icon: 'policies', opens: 'policies' },
    { id: 'fna', head: 'Life cover: FNA quote', icon: 'fna', opens: 'fna' },
    { id: 'shortfall', head: 'Shortfall', icon: 'shortfall', opens: 'shortfall' },
    { id: 'reduced', head: 'Reduced quote', icon: 'reduced', opens: 'reduced' },
    { id: 'group', head: 'Group benefits', icon: 'group', opens: null },
    { id: 'retirement', head: 'Retirement planning', icon: 'retire', opens: null },
    { id: 'investments', head: 'Investments', icon: 'investments', opens: null },
    { id: 'goals', head: 'Goal analysis', icon: 'goals', opens: null },
    { id: 'medical', head: 'Medical aid', icon: 'medical', opens: null },
    { id: 'will', head: 'Will', icon: 'will', opens: null },
    { id: 'shortterm', head: 'Short-term insurance', icon: 'home', opens: null }
  ];
  var W = WORDING;
  /* Where the client's decision on a quote has got to, from the Studio's own state (round 1.2): the card for a quote block says what was decided, not the first-meeting wording. The most advanced quote of the block counts. */
  var DECISION_RANK = ['counteraccepted', 'standard', 'counter', 'terms', 'accepted', 'some', 'declined', 'counterrefused', 'notaccepted'];
  function decisionOf(state, q) {
    if (q.status === 'notaccepted') return 'notaccepted';
    if (q.status !== 'accepted') return 'some';
    var u = calc.uwOf(q); if (u === 'declinedHealth' || u === 'declinedOther') return 'declined';
    var c = calc.liveCounter(state, q); if (c) return c.status === 'accepted' ? 'counteraccepted' : c.status === 'notaccepted' ? 'counterrefused' : 'counter';
    return u === 'standard' ? 'standard' : u === 'loadings' || u === 'exclusions' || u === 'both' ? 'terms' : 'accepted';
  }
  function decisionState(state, blockId) {
    var yr = calc.startYear(state), decided = calc.historyList(state).filter(function (x) { var d = schema.parseDMY(x.q.date); return x.block === blockId && /did not take it up|Declined|turned down/.test(x.why) && (!d || d.y >= yr); }).map(function (x) { return x.q; });   // Studio 2.5: a quote of THIS review the client or the insurer turned down is in History, but the card still tells that story
    var ds = calc.mainQuotes(state, blockId).concat(decided).map(function (q) { return decisionOf(state, q); }), best = null;
    DECISION_RANK.forEach(function (k) { if (!best && ds.indexOf(k) >= 0) best = k; });
    return best;
  }
  function sentenceFor(state, id) {
    var f = facts(state), a = answers(state), B = (state && state.blocks) || {}, o = (f && f.other) || {}, none = W.notDiscussed;
    if (id === 'policies') {
      var ps = calc.policies(state), ins = unique(ps.map(function (e) { return e.item.insurer; }));
      if (!ps.length) return a.hasRisk === 'No' ? W.policies.none : none;
      if (ps.length === 1) return ins.length ? fill(W.policies.one, { insurers: listOf(ins) }) : W.policies.oneNoName;
      return ins.length ? fill(W.policies.many, { count: words(ps.length), insurers: listOf(ins) }) : fill(W.policies.manyNoName, { count: words(ps.length) });
    }
    if (id === 'fna') { var fd = decisionState(state, 'fna'); return fd ? W.fna[fd] : none; }
    if (id === 'shortfall') return calc.shortfall(state).has ? W.shortfall.some : none;
    if (id === 'reduced') { var rd = decisionState(state, 'reduced'); return rd ? W.reduced[rd] : none; }
    if (id === 'group') {
      var gi = calc.groupItems(state), risk = gi.filter(function (g) { return g.kind === 'risk'; });
      if (risk.length) {
        var gt = calc.groupTotals(state), cover = ['life', 'sev', 'lsd', 'ip'].filter(function (k) { return calc.isNum(gt[k]) && gt[k] > 0; }).map(function (k) { return W.groupCover[k]; });
        return cover.length ? fill(W.group.some, { cover: listOf(cover) }) : W.group.someNoAmounts;
      }
      if (gi.length) return W.group.fundOnly;
      return a.hasGroup === 'No' ? W.group.none : none;
    }
    if (id === 'retirement') {
      if ((f && f.ret_ra && f.ret_ra.length) || a.hasRa === 'Yes') return W.retirement.has;
      if ((a.raqReqs || []).some(function (r) { return /afford/i.test(r); })) return W.retirement.cannotAfford;
      if (f && f.raq && f.raq.length) return W.retirement.asked;
      return a.hasRa === 'No' ? W.retirement.none : none;
    }
    if (id === 'investments') {
      var iv = calc.investments(state), prov = unique(iv.map(function (i) { return i.provider; }));
      if (!iv.length) return a.hasInv === 'No' ? W.investments.none : none;
      if (iv.length === 1) return prov.length ? fill(W.investments.one, { providers: listOf(prov) }) : W.investments.oneNoName;
      return prov.length ? fill(W.investments.many, { count: words(iv.length), providers: listOf(prov) }) : fill(W.investments.manyNoName, { count: words(iv.length) });
    }
    if (id === 'goals') {
      var gs = calc.active(B.goals && B.goals.items), figures = gs.some(function (g) { return ['currentValuePm', 'futureValuePm', 'aci', 'premium'].some(function (k) { return calc.isNum(g[k]); }); });
      if (figures) return W.goals.done;
      if (gs.some(function (g) { return g.requested === true; }) || (f && (f.rgar || f.egar))) return W.goals.asked;
      return f ? W.goals.none : none;
    }
    if (id === 'medical') return o.ma && o.ma.value === 'Medical aid' ? W.medical.medical : o.ma && o.ma.value === 'Hospital plan' ? W.medical.hospital : o.ma && o.ma.value === 'None' ? W.medical.none : none;
    if (id === 'will') {
      var w = o.will || {};
      if (w.value === 'Yes') return w.up === 'Yes' ? W.will.upToDate : w.up === 'No' ? W.will.needsUpdate : W.will.has;
      return w.value === 'No' ? W.will.none : none;
    }
    if (id === 'shortterm') {
      var s = o.shortterm || {};
      if (a.refSti === 'Cameron to contact client') return W.shortterm.review;
      return s.value === 'Yes' ? W.shortterm.has : s.value === 'No' ? W.shortterm.none : s.value === 'Handled by spouse' ? W.shortterm.spouse : none;
    }
    return none;
  }
  /* The Overview page's cards: [{ id, head, icon, text, opens, bright }]. A card opens its tab only when that tab can be opened (a tab with nothing to show is greyed). */
  function cover(state) {
    return AREAS.map(function (ar) {
      var opens = ar.opens && tabOn(state, ar.opens) ? ar.opens : null;
      return { id: ar.id, head: ar.head, icon: ar.icon, text: sentenceFor(state, ar.id), opens: opens, bright: !!opens };
    });
  }
  /* Round 2.4 (Paul, 30 November 12:47): the front page tells THIS review's story, with the years. Three sections: Where you are now; This review (the servicing changes, each with its premium before and after, then the FNA, the shortfall, the reduced and comparative quotes
     and the goal analysis that are in the overview); Also in place (group benefits, investments, retirement, medical aid, will, short-term). A card says what is in the overview and carries a year chip: NEW \u00b7 <this year> for something dated in this review's
     year, the year itself for something older (an FNA that was not redone says so). Nothing is ever "not discussed": an area with nothing to say is left off and named in one small line. */
  var SV_IDS = ['svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction'];
  function yearChip(state, date) { var d = schema.parseDMY(date), yr = +schema.reviewYear(state); return !d ? null : d.y >= yr ? { text: 'NEW \u00b7 ' + d.y, kind: 'new' } : { text: String(d.y), kind: 'old' }; }          // the year of THIS review (its meeting, else the Fact Find's date, else the overview's): a quote of that year or later belongs to it
  function capital(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function story(state) {
    var yr = +schema.reviewYear(state), left = [], main = function (id) { return calc.shownQuotes(state, id).filter(function (q) { return !calc.parentOf(state, q); }); };
    var card = function (id, head, icon, text, opens, chip) { var o = opens && tabOn(state, opens) ? opens : null; return { id: id, head: head, icon: icon, text: text, opens: o, bright: !!o, chip: chip || null }; };
    var area = function (id) { return AREAS.filter(function (a) { return a.id === id; })[0]; };
    var viaFF = function (id, suffix, chip) { var ar = area(id), t = sentenceFor(state, id); if (t === W.notDiscussed) { left.push(ar.head); return null; } return card(id, ar.head, ar.icon, t + (suffix || ''), ar.opens, chip); };
    var sections = [];
    /* A. where you are now (round 2.9, rulebook section 10: the current policies, the last needs analysis when it is Background, group benefits, investments and retirement) */
    var now = [], ps = calc.policies(state);
    if (ps.length) {
      var pt = calc.policyTotals(state), ins = unique(ps.map(function (e) { return e.item.insurer; })), prem = pt.premium.all > 0 ? ', ' + calc.fmtR(pt.premium.all) + ' a month' : '';
      now.push(card('policies', 'Current personal risk policies', 'policies', ps.length === 1 ? 'One policy: ' + ([ps[0].item.insurer, ps[0].item.policyNo].filter(Boolean).join(' ') || 'details to come') + prem + '.' : capital(words(ps.length)) + ' policies' + (ins.length ? ' with ' + listOf(ins) : '') + prem + '.', 'policies'));
    } else { var pn = viaFF('policies'); if (pn) now.push(pn); }
    var bgq = fnaBackground(state) ? main('fna')[0] : null, bger = bgq ? calc.earlierOf(state, bgq) : null;
    if (bgq) now.push(card('lastfna', 'Your last needs analysis', 'fna', (bger ? bger.text : 'Your last needs analysis is from an earlier review') + '.', 'lastfna', yearChip(state, bgq.date)));          // no premium: it is Background
    /* B. this review */
    var rv = [], svPol = [], svIds = {};
    SV_IDS.forEach(function (id) {
      main(id).forEach(function (q) {
        var pol = calc.servicingPolicy(state, q), ref = pol ? [pol.insurer, pol.policyNo].filter(Boolean).join(' ') || 'The policy' : 'The policy', pr = calc.servicingDiff(state, q).premium, reason = String(q.reason || '').trim().replace(/[.\s]+$/, '');
        if (pol) { svIds[pol.id || pol.policyNo || ref] = 1; if (pol.insurer) svPol.push(pol.insurer); }
        var t = (reason ? reason + ': ' : '') + ref + (calc.isNum(pr.now) && calc.isNum(pr.next) ? ' goes from ' + calc.fmtR(pr.now) + ' to ' + calc.fmtR(pr.next) + ' a month (' + calc.fmtDiff(pr.diff) + ').' : ' is being changed.'), ef = id === 'svFna' ? calc.earlierOf(state, q) : null;
        if (ef) t += ' ' + ef.text + '.';                                                               // Paul (13:16): the same sentence on the front page for a servicing FNA of an earlier year
        rv.push(card(id + ':' + q.id, schema.blocksById[id].title, 'policies', t, 'servicing', yearChip(state, q.date)));
      });
    });
    var fq = main('fna')[0], er = fq ? calc.earlierOf(state, fq) : null, noFnaCard = null;
    if (fq && !bgq) { var fd = decisionState(state, 'fna'); rv.push(card('fna', 'Life cover: FNA quote', 'fna', er ? er.text + '.' : (W.fna[fd] || W.fna.some), 'fna', yearChip(state, fq.date))); }
    else if (!calc.anyFna(state)) { noFnaCard = card('fna', 'Life cover: FNA quote', 'fna', 'No FNA on file.', null); rv.push(noFnaCard); }          // a servicing FNA has its own card in the servicing section: the new business FNA is then not named as left off                                   // Paul: with no FNA at all the page says so (never "not discussed"); on a file that holds nothing else it is dropped at the end (no story to tell)
    var sq = main('shortfallQuote')[0];
    if (sq) rv.push(card('shortfall', 'Shortfall', 'shortfall', W.shortfall.some, 'shortfall', yearChip(state, sq.date)));
    else if (er) rv.push(card('shortfall', 'Shortfall', 'shortfall', 'No shortfall quote this year, because no new FNA was done.', 'shortfall'));
    else if (calc.shortfall(state).has) rv.push(card('shortfall', 'Shortfall', 'shortfall', W.shortfall.some, 'shortfall'));
    else left.push('Shortfall');
    var rq = main('reduced')[0];
    if (rq) rv.push(card('reduced', 'Reduced quote', 'reduced', W.reduced[decisionState(state, 'reduced')] || W.reduced.some, 'reduced', yearChip(state, rq.date))); else left.push('Reduced quote');
    var cqs = main('comparative');
    if (cqs.length) rv.push(card('comparative', 'New business quote', 'fna', 'A quote from ' + (listOf(unique(cqs.map(function (q) { return q.insurer; }))) || 'another insurer') + ' to set beside what you have now.', 'reduced', yearChip(state, cqs[0].date))); else left.push('New business quote');
    var gt = sentenceFor(state, 'goals'); if (gt === W.notDiscussed || gt === W.goals.none) left.push('Goal analysis'); else rv.push(card('goals', 'Goal analysis', 'goals', gt, null));          // a goal analysis nobody asked for is left off, not described
    if (rv.length) {
      var svI = unique(svPol), many = Object.keys(svIds).length > 1;
      sections.push({ id: 'review', title: SV_IDS.some(function (id) { return main(id).length; }) ? 'This review: changes to your ' + (svI.length ? listOf(svI) + ' ' : '') + (many ? 'policies' : 'policy') : (noFnaCard && rv.length === 1 ? 'This review' : 'This review: what we quoted'), cards: rv });
    }
    /* C. also in place */
    var also = [], grpDates = calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; }).map(function (g) { return schema.parseDMY(g.statementDate); }).filter(Boolean).sort(function (a, b) { return b.y * 10000 + b.m * 100 + b.d - (a.y * 10000 + a.m * 100 + a.d); }), gy = grpDates[0] && grpDates[0].y < yr ? grpDates[0].y : null;
    [['group', gy ? ' (statement from ' + gy + ')' : '', gy ? { text: String(gy), kind: 'old' } : null], ['investments'], ['retirement']].forEach(function (x) { var c = viaFF(x[0], x[1], x[2]); if (c) now.push(c); });          // round 2.9: where you are now
    if (now.length) sections.unshift({ id: 'now', title: 'Where you are now', cards: now });
    var bz = calc.business(state);
    if (bz.shown) sections.push({ id: 'business', title: 'Business', cards: [card('business', bz.name || 'Your business', 'policies', (bz.policies.length ? capital(words(bz.policies.length)) + ' business ' + (bz.policies.length === 1 ? 'policy' : 'policies') + ' in place' : 'No business policies in place') + (bz.quotes.length ? '; this review looks at ' + listOf(bz.quotes.map(function (q) { return q.type.toLowerCase(); })) + ' cover.' : '.'), 'business')] });
    [['medical'], ['will'], ['shortterm']].forEach(function (x) { var c = viaFF(x[0]); if (c) also.push(c); });
    if (also.length) sections.push({ id: 'also', title: 'Also in place', cards: also });
    if (noFnaCard && sections.length === 1 && sections[0].cards.length === 1) sections = [];          // a file that holds nothing at all has no cards, not even "No FNA on file"
    return { heading: heading(state), sections: sections, left: left.length ? 'Not part of this review: ' + listOf(left) + '.' : '' };
  }
  function heading(state) {
    var n = String((state && state.header && state.header.fname) || '').trim();
    return n ? fill(W.heading, { name: n }) : W.headingNoName;
  }

  /* ---------- the key-points library (private: found by the page, kept in the browser, never in the repository) ---------- */
  /* The benefit keys a point can carry (the file's "benefit"). The columns: life, sev, lsd, ip, aci, abi. Extra topics shown with a column or a line: see PIL_EXTRA and lineBenefits. Older keys stay valid. */
  var KP_BENEFITS = {
    life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector', aci: 'ACI (yearly premium increase)', abi: 'ABI (annual benefit increase)',
    sevUpTo200: 'Severe illness: the up to 200% extender', sevAdvanced: 'Severe illness: the advanced option', traumaIQ: 'Trauma IQ', sevChild: 'Severe illness for the children (10% doubling to 20% with child care cover)', sevChildExtra: 'Extra conditions for the children', sevChildClaim: 'What a child’s claim also pays',
    rareChildhood: 'Children’s rare childhood diseases', ipClaimRoutes: 'Income protector: the two ways to claim', ipWaiting: 'Income protector: the waiting period',
    childCare: 'Child care cover', debt: 'Debts', debtAccelerated: 'Accelerated debt cover', debtStandalone: 'Standalone debt cover', household: 'Household needs', death: 'Death-related needs', dread: 'Additional expense needs (dread)',
    instalmentProtector: 'Instalment Protector', childCover: 'Child care cover (older key)', conversion: 'Conversion'
  };
  var KP_SECTIONS = { insured: 'The life insured', children: 'The children' };
  var PIL_EXTRA = { sev: ['sevUpTo200', 'sevAdvanced', 'traumaIQ', 'sevChild', 'sevChildExtra', 'sevChildClaim'], ip: ['ipClaimRoutes', 'ipWaiting'] };
  function bkey(b) { return String(b == null ? '' : b).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function sectionOf(p) {
    var s = bkey(p.section);
    if (s === 'children' || s === 'child' || s === 'kids') return 'children';
    if (s === 'insured' || s === 'lifeinsured' || s === 'life') return 'insured';
    return /^(sevchild|rarechildhood|childcare|childcover)/.test(bkey(p.benefit)) ? 'children' : 'insured';
  }

  /* The file as Paul keeps it ({app:"wr-keypoints", schema:"0.x", points:[...]}). Only a point with an approval (who and when) and a source (the page of the client's own quote) is ever kept: an unapproved one, or
     one with no source, is dropped here and never shows; so is one too long to be a short card (it is counted, so the page can say so). */
  function parseKeyPoints(text) {
    var j; try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { ok: false, error: 'This is not a readable key-points file.' }; }
    if (!j || j.app !== 'wr-keypoints' || !Array.isArray(j.points)) return { ok: false, error: 'This is not a key-points file (it should say "wr-keypoints").' };
    if (!/^0\./.test(String(j.schema || ''))) return { ok: false, error: 'This key-points file has a layout this page does not know (' + String(j.schema || 'none') + ').' };
    var good = [], dropped = 0, tooLong = 0, noSource = 0;
    j.points.forEach(function (p) {
      var okp = p && typeof p.text === 'string' && p.text.trim() && typeof p.insurer === 'string' && typeof p.benefit === 'string' && p.approved && typeof p.approved === 'object' && p.approved.by && p.approved.date;
      if (!okp) { dropped++; return; }
      var src = typeof p.source === 'string' ? p.source.trim() : '';
      if (!src) { noSource++; return; }
      if (String(p.text).trim().length > KP_LONG || src.length > KP_SOURCE_LONG) { tooLong++; return; }
      good.push({ id: String(p.id || ''), insurer: String(p.insurer), product: String(p.product || ''), benefit: String(p.benefit), section: sectionOf(p), text: String(p.text).trim(), source: src });
    });
    return { ok: true, points: good, total: j.points.length, dropped: dropped, noSource: noSource, tooLong: tooLong };
  }
  function sameInsurer(a, b) { a = calc.norm(a); b = calc.norm(b); return !!a && !!b && (a === b || a.indexOf(b + ' ') === 0 || b.indexOf(a + ' ') === 0); }
  function anyInsurer(a) { return !calc.norm(a) || /^(all|any|every)( insurers?)?$/.test(calc.norm(a)); }
  /* The benefit keys a highlighted LINE asks about, most specific first. */
  function lineBenefits(l) {
    if (!l) return [];
    if (l.type === 'child') return ['childCare', 'traumaIQ', 'rareChildhood', 'childCover'];
    if (l.type === 'debt') return ['debt'].concat(l.accelerated === true ? ['debtAccelerated'] : l.accelerated === false ? ['debtStandalone'] : [], calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0 ? ['instalmentProtector'] : []);
    if (l.type === 'household') return ['household'];
    if (l.type === 'death') return ['death'];
    if (l.type === 'dread') return ['dread'];
    return [];
  }
  function benefitsFor(pil, extra) {
    var out = [];
    function add(k) { if (k && out.indexOf(k) < 0) out.push(k); }
    (extra || []).forEach(add);
    if (pil) { add(pil); (PIL_EXTRA[pil] || []).forEach(add); }
    return out;
  }
  /* The approved points for the insurer (and the product, when the point names one; a point with no insurer is for every insurer) and the benefits asked about, at most KP_MAX: one point of each benefit in turn,
     so that a column with several topics shows a little of each, then the next of each, each in the file's order. */
  function pointsFor(points, insurer, benefits, product, max) {
    var out = [], cap = max || KP_MAX, byKey = (benefits || []).map(function (b) {
      var k = bkey(b);
      return (points || []).filter(function (p) {
        if (bkey(p.benefit) !== k) return false;
        if (!anyInsurer(p.insurer) && !sameInsurer(p.insurer, insurer)) return false;
        if (p.product && product && calc.norm(product).indexOf(calc.norm(p.product)) < 0 && calc.norm(p.product).indexOf(calc.norm(product)) < 0) return false;
        return true;
      });
    }), seen = {};
    for (var round = 0; out.length < cap && round < 20; round++) {
      var any = false;
      byKey.forEach(function (list) {
        var p = list[round]; if (p) any = true;
        if (p && out.length < cap && !seen[p.id || p.text]) { seen[p.id || p.text] = 1; out.push(p); }
      });
      if (!any) break;
    }
    return out;
  }

  /* The ACI card is built from the client's own quote, not from the library (Paul: "Premiums rise <x>% a year, plus the age adjuster."): the figure is the quote's, and the age adjuster is named only when the quote's own words name one. */
  function aciCard(q) {
    if (!q) return null;
    var t = typeof q.aciText === 'string' ? q.aciText.trim() : '', m = /(\d+(?:[.,]\d+)?)\s*%/.exec(t), x = m ? m[1].replace(',', '.') : (calc.isNum(q.aci) ? String(q.aci) : null);
    if (x == null) return null;
    return { id: 'aci', section: 'insured', text: 'Premiums rise ' + x + '% a year' + (/age/i.test(t) ? ', plus the age adjuster.' : '.'), source: 'This quote' + (q.number ? ', ' + (/bright/i.test(q.insurer || '') ? 'CP ' : 'quote ') + q.number : ''), generated: true };
  }

  /* Placeholder cards (same layout) shown for a BrightRock quote until the checked library is found; they state no fact. Paul's switch (Key points: on / off) hides them like any card. */
  var PLACEHOLDER_SOURCE = 'BrightRock quote, page to come';
  var PLACEHOLDERS = {
    life: [['insured', 'Placeholder: what the life cover pays, and when.'], ['insured', 'Placeholder: how the cover follows the client’s needs.']],
    sev: [['insured', 'Placeholder: severe illness cover for the life insured.'], ['insured', 'Placeholder: the severe illness extender.'], ['insured', 'Placeholder: the advanced option.'], ['insured', 'Placeholder: Trauma IQ.'],
      ['children', 'Placeholder: severe illness cover for the children, with child care cover.'], ['children', 'Placeholder: the extra conditions for the children.'], ['children', 'Placeholder: what a child’s claim also pays.']],
    lsd: [['insured', 'Placeholder: what lump sum disability pays, and when.']],
    ip: [['insured', 'Placeholder: what the income protector pays.'], ['insured', 'Placeholder: the ways to claim, and the waiting period.']],
    abi: [['insured', 'Placeholder: how the benefits increase each year.']]
  };
  function placeholdersFor(pil) {
    return (PLACEHOLDERS[pil] || []).map(function (p, i) { return { id: 'ph-' + pil + '-' + i, section: p[0], text: p[1], source: PLACEHOLDER_SOURCE, placeholder: true }; });
  }

  /* What shows on the right for what is highlighted: sections of cards. o = { kp, insurer, product, pil, extra (the highlighted lines' benefit keys), quote }.
     The ACI column shows only the ACI card. Severe illness (and any highlight that has both) is in two sections with banners: the life insured, the children. Returns { sections: [{ key, label, cards }], total }. */
  function keyCards(o) {
    o = o || {}; var cards = [];
    if (o.pil === 'aci') { var a = aciCard(o.quote); if (a) cards = [a]; }
    else if (o.pil || (o.extra && o.extra.length)) {
      var bens = benefitsFor(o.pil, o.extra);
      if (o.kp) cards = pointsFor(o.kp.points, o.insurer, bens, o.product);
      else if (/bright/i.test(o.insurer || '') && o.pil && o.placeholders !== false) cards = placeholdersFor(o.pil).slice(0, KP_MAX);
    }
    var sections = [], by = {};
    cards.forEach(function (c) { var k = c.section || 'insured'; if (!by[k]) { by[k] = { key: k, label: null, cards: [] }; sections.push(by[k]); } by[k].cards.push(c); });
    sections.sort(function (x, y) { return (x.key === 'insured' ? 0 : 1) - (y.key === 'insured' ? 0 : 1); });
    var banners = o.pil === 'sev' || sections.length > 1;
    sections.forEach(function (s) { s.label = banners ? KP_SECTIONS[s.key] : null; });
    return { sections: sections, total: cards.length };
  }

  return { TABS: TABS, ORDER: ORDER, TAB_OF: TAB_OF, hasContent: hasContent, blockOn: blockOn, tabOn: tabOn, firstBlock: firstBlock, tabBlocks: tabBlocks, shownOrder: shownOrder, lineKeys: lineKeys,
    WORDING: WORDING, AREAS: AREAS, decisionOf: decisionOf, decisionState: decisionState, sentenceFor: sentenceFor, cover: cover, story: story, yearChip: yearChip, instalmentLines: instalmentLines, heading: heading, parseKeyPoints: parseKeyPoints, pointsFor: pointsFor, lineBenefits: lineBenefits, benefitsFor: benefitsFor, aciCard: aciCard, placeholdersFor: placeholdersFor, keyCards: keyCards,
    KP_BENEFITS: KP_BENEFITS, KP_SECTIONS: KP_SECTIONS, KP_FILE: KP_FILE, KP_MAX: KP_MAX, KP_LONG: KP_LONG, PLACEHOLDERS: PLACEHOLDERS, PLACEHOLDER_SOURCE: PLACEHOLDER_SOURCE };
});
