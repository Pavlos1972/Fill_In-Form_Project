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
  /* Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 15): the tabs in the MENU's order, each a real button: Front page; Your risk policy, Group benefits, Investments, Retirement funds, Needs & shortfall (always there: an empty one says
     so in one line); Servicing change(s), New policies, Investments & goals (only when they hold something); Business (when there is one); Also in place. A tab with nothing to show is left off, never greyed. */
  var SV_BLOCKS = schema.BLOCKS.filter(function (b) { return b.servicing; }).map(function (b) { return b.id; });
  var TABS = [
    { id: 'map', l: 'Front page', blocks: ['map'] },
    /* Studio 3.9.2 (Paul's redesign): the Studio's structure, client-friendly names; a section with nothing in it is left off the Presentation only (the Studio and the PDF keep it). */
    { opt: true, id: 'policies', l: 'Your risk policy', group: 'now', blocks: ['policies'] },
    { opt: true, id: 'group', l: 'Group risk benefits', group: 'now', blocks: ['group'] },
    { opt: true, id: 'investments', l: 'Investments', group: 'now', blocks: ['investments'] },
    { opt: true, id: 'retirement', l: 'Retirement and pension / provident funds', group: 'now', blocks: ['retire'] },
    { opt: true, id: 'other', l: 'Medical aid, will & short-term', group: 'now', blocks: ['other'] },          // Studio 3.9.2: moved in from "Also in place"
    { opt: true, id: 'needs', l: 'Needs & shortfall', group: 'review', blocks: ['needs'] },          // Studio 3.9 (Paul's choice A): at the top of This review
    { opt: true, id: 'servicing', l: 'Servicing quotes', group: 'review', blocks: SV_BLOCKS },
    { opt: true, id: 'newq', l: 'New policy quotes', group: 'review', blocks: ['fna', 'shortfallQuote', 'reduced', 'comparative'] },
    { opt: true, id: 'invgoals', l: 'Investments & goals', group: 'review', blocks: ['proposed', 'goals'] },
    { opt: true, id: 'business', l: 'Business', group: 'biz', blocks: ['business'] }
  ];
  var TAB_GROUPS = [{ id: 'now', title: 'Where you are now' }, { id: 'review', title: 'This review' }, { id: 'biz', title: 'Business' }];
  var ORDER = ['map', 'policies', 'group', 'investments', 'retire', 'other', 'needs'].concat(SV_BLOCKS, ['fna', 'shortfallQuote', 'reduced', 'comparative', 'proposed', 'goals', 'business']);
  var NOW_IDS = { policies: 1, group: 1, investments: 1, retire: 1, needs: 1, other: 1 };
  /* "Servicing change" for one quote, "Servicing changes" for more. */
  /* Studio 3.10.57 (Paul 17/12): 'Your Risk policies' (his wording) with more than one personal risk policy shown, 'Your risk policy' with one. */
  function policiesLabel(state) { var n = 0; try { n = calc.policies(state || {}).length; } catch (e) { n = 0; } return n > 1 ? 'Your Risk policies' : 'Your risk policy'; }
  function tabLabel(state, t) { return t && t.id === 'policies' ? policiesLabel(state) : t.l; }          // Studio 3.9.2: "Servicing quotes", always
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
    /* Studio 3.9.2: a Where-you-are-now section shows only when it holds something */
    if (id === 'policies') return calc.policies(state).length > 0;
    if (id === 'group') return calc.groupItems(state).some(function (g) { return g.kind === 'risk'; });
    if (id === 'investments') return calc.discretionary(state).length > 0 || (calc.investFromRisk ? calc.investFromRisk(state).length > 0 : false);          /* Studio 3.10.10 (row 12): an endowment from the Fact Find's risk list is named there */
    if (id === 'retire') return calc.retirementFunds(state).length > 0;
    if (id === 'needs') return !!calc.fnaShown(state);
    if (id === 'other') return otherHolds(state);
    if (id === 'instalment') return instalmentLines(state).length > 0;
    if (id === 'business') return !!calc.business(state).shown;
    if (id === 'fna') return false;          /* Studio 3.8 (Paul, item 9): every FNA is on Needs & shortfall, never a quote tab */
    if (id === 'shortfallQuote' || id === 'reduced' || id === 'comparative') return calc.quotes(state, id).length > 0;
    if (schema.blocksById[id] && schema.blocksById[id].servicing) return calc.reviewQuotes(state, id).length > 0;
    if (id === 'proposed') return calc.shownProposed(state).length > 0 || calc.requestedProposals(state).length > 0;          // Studio 3.10.43 (4): the section shows 'Requested, not received yet'
    if (id === 'goals') return calc.active(B.goals && B.goals.items).some(function (g) { return g.requested; });
    return false;
  }
  /* Medical aid, will & short-term holds something: an item with a company, product, number, note or premium, or a Fact Find answer about one of them. */
  function otherHolds(state) {
    var items = calc.active(state && state.blocks && state.blocks.other && state.blocks.other.items);
    if (items.some(function (i) { return i.company || i.product || i.policyNo || i.note || calc.isNum(i.premium); })) return true;
    return ['medical', 'will', 'shortterm'].some(function (k) { return sentenceFor(state, k) !== W.notDiscussed; });
  }
  function fnaBackground(state) { return !!calc.fnaShown(state); }          /* Studio 3.8 (Paul, item 9) */
  function blockOn(state, id) { return hasContent(state, id) || cmtOn(state, id); }
  /* Studio 3.10.13 (item 4): a section with a comment is shown (its first block opens the tab) */
  function cmtOn(state, id) { var t = TABS.filter(function (x) { return x.id === TAB_OF[id]; })[0], sec = t && schema.sectionOfTab(t.id); return !!(sec && schema.sectionComment(state, sec.key) && t.blocks[0] === id && !t.blocks.some(function (b) { return hasContent(state, b); })); }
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
    group: { none: 'You have no group benefits in place. Your employer doesn’t cover you for anything.', some: 'Your employer covers you for {cover}.', someNoAmounts: 'You have group benefits through your employer.', noFigures: 'No group benefit figures are on file.', fundOnly: 'Your employer provides a retirement fund, but no group risk cover.' },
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
    { id: 'group', head: 'Group risk benefits', icon: 'group', opens: null },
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
    return u === 'standard' ? (calc.hasTerms && calc.hasTerms(state, q) ? 'terms' : 'standard') :          // Studio 3.10.63: standard only with no terms on file
       u === 'loadings' || u === 'exclusions' || u === 'both' ? 'terms' : 'accepted';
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
        return cover.length ? fill(W.group.some, { cover: listOf(cover) }) : (risk.some(calc.groupHasFigures) ? W.group.someNoAmounts : W.group.noFigures);          // Studio 3.3 (item 3)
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
      var iv = calc.shownInvestments(state), prov = unique(iv.map(function (i) { return i.provider; }));
      if (!iv.length) return a.hasInv === 'No' ? W.investments.none : none;
      if (iv.length === 1) return prov.length ? fill(W.investments.one, { providers: listOf(prov) }) : W.investments.oneNoName;
      return prov.length ? fill(W.investments.many, { count: words(iv.length), providers: listOf(prov) }) : fill(W.investments.manyNoName, { count: words(iv.length) });
    }
    if (id === 'goals') {
      var gs = calc.active(B.goals && B.goals.items), figures = gs.some(function (g) { return ['currentValuePm', 'futureValuePm', 'aci', 'premium'].some(function (k) { return calc.isNum(g[k]); }); });
      if (figures) { var gdn = gs.map(function (g) { return calc.goalDone(state, g); }).filter(Boolean); if (gdn.length && gdn.every(function (x) { return x.older; })) return 'A goal analysis was done for you in ' + Math.max.apply(null, gdn.map(function (x) { return x.year; })) + '.'; return W.goals.done; }          // Studio 3.10 (item 12): an older report says its year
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
  /* Studio 3.10.22 (E, the Fix Skills chat's real Load: a gap cover tile for a client with NO gap cover showed only "Broker on record not known"): a cover of block 11 the client does not have (nothing on file names a provider,
     plan, policy number or premium, and the Fact Find does not say the client has it) says "You do not have <cover>." (medical aid, will and short-term keep their old sentences) and shows no broker line. */
  var HELD_FF = { medical: ['Medical aid', 'Hospital plan'], gap: ['Yes'], will: ['Yes'], shortterm: ['Yes', 'Handled by spouse'] }, FF_OF = { medical: 'ma', gap: 'gap', will: 'will', shortterm: 'shortterm' };
  function notHeld(state, it) {
    if (!it || it.key === 'legacy' || !HELD_FF[it.key]) return false;
    if (['company', 'product', 'policyNo'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || calc.isNum(it.premium)) return false;
    var o = (facts(state) || {}).other || {}, a = o[FF_OF[it.key]] || {}, v = String(a.value || '').trim();
    if (!v || HELD_FF[it.key].indexOf(v) >= 0) return false;                     // no Fact Find answer: not known, so nothing is said (round210)
    if (it.key === 'shortterm' && answers(state).refSti === 'Cameron to contact client') return false;
    return true;
  }
  var NOT_HELD = { medical: W.medical.none, will: W.will.none, shortterm: W.shortterm.none };
  function notHeldSentence(state, key, label) { return NOT_HELD[key] || 'You do not have ' + String(label || key).toLowerCase() + '.'; }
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
  /* Studio 3.10.11 (item 4): the year of the newest source document behind a front card */
  function yOf(d) { var p = schema.parseDMY(d); if (p) return p.y; var m = /(\d{1,2})\D(\d{1,2})\D((?:19|20)\d{2})/.exec(String(d || '')); return m ? +m[3] : 0; }
  function maxY(list) { return list.reduce(function (a, d) { var y = yOf(d); return y > a ? y : a; }, 0); }
  function ffYear(state) { var h = state && state.factFind && state.factFind.facts && state.factFind.facts.header; return yOf(h && h.date) || 0; }
  function polDates(it) { var d = [it.src && it.src.date, it.src && it.src.docDate]; (Array.isArray(it.figSrc) ? it.figSrc : []).forEach(function (x) { if (x && (x.kind === 'schedule' || x.kind === 'astute')) d.push(x.date); }); if (it.latestSrc) d.push(it.latestSrc.date); return d; }
  function cardYear(state, id) {
    var d = [], q = function (b) { calc.shownQuotes(state, b).forEach(function (x) { d.push(x.date); }); };
    if (id === 'policies') calc.riskItems(state).forEach(function (it) { if (!calc.isBusiness || !calc.isBusiness(state, it)) d = d.concat(polDates(it)); });
    else if (id === 'group') calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; }).forEach(function (g) { d.push(g.statementDate, g.valueSource && g.valueSource.date); });
    else if (id === 'investments') calc.discretionary(state).forEach(function (i) { d.push(i.valueDate, i.valueSource && i.valueSource.date); });
    else if (id === 'retirement') calc.retirementFunds(state).forEach(function (f) { d.push(f.date); });
    else if (id === 'other') return ffYear(state);
    else if (id === 'needs') { var fs = calc.fnaShown(state); if (fs) d.push(fs.quote.date); }
    else if (/^sv:/.test(id)) SV_BLOCKS.forEach(q);
    else if (id === 'fna') q('fna'); else if (id === 'shortfallQuote') q('shortfallQuote'); else if (id === 'reduced') q('reduced'); else if (id === 'comparative') q('comparative');
    else if (id === 'proposed') calc.shownProposed(state).forEach(function (p) { d.push(p.date, p.src && p.src.date); });
    else if (id === 'goals') calc.active(state.blocks.goals && state.blocks.goals.items).forEach(function (g) { d.push(g.date); });
    else if (id === 'business') { var bz = calc.business(state); (bz.policies || []).forEach(function (p) { d = d.concat(p && p.item ? polDates(p.item) : [p && p.date]); }); }
    return maxY(d);
  }
  function capital(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  /* Studio 3.0 (spec 15): the front page tells the true story of THIS review in plain sentences, with NO figures on the cards (Paul, answer j): where you are now, this review, the business, also in place. A card opens its
     tab when there is one. */
  function story(state) {
    var yr = +schema.reviewYear(state), left = [], main = function (id) { return calc.shownQuotes(state, id).filter(function (q) { return !calc.parentOf(state, q); }); };
    var card = function (id, head, icon, text, opens, chip) { var o = opens && tabOn(state, opens) ? opens : null; return { id: id, head: head, icon: icon, text: text, opens: o, bright: !!o, chip: chip || null }; };
    var sections = [], now = [], rv = [];
    /* A. where you are now */
    /* Studio 3.9.2: the Studio's order and names; a card with nothing to say is left off (never "No ... recorded") */
    var pt = sentenceFor(state, 'policies'); if (hasContent(state, 'policies')) now.push(card('policies', policiesLabel(state), 'policies', pt === W.notDiscussed ? 'No personal risk policies are recorded.' : pt, 'policies'));
    var gtx = sentenceFor(state, 'group'), gd = calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; }).map(function (g) { return schema.parseDMY(g.statementDate); }).filter(Boolean).sort(function (a, b) { return b.y - a.y; })[0];
    if (hasContent(state, 'group')) now.push(card('group', 'Group risk benefits', 'group', gtx === W.notDiscussed ? 'No group benefits are recorded.' : gtx, 'group', gd && gd.y < yr ? { text: String(gd.y), kind: 'old' } : null));
    var di = calc.discretionary(state), prov = unique(di.map(function (i) { return i.provider; }));
    if (di.length) now.push(card('investments', 'Investments', 'investments', !di.length ? 'You don’t have any personal investments right now.' : di.length === 1 ? 'You have one investment' + (prov.length ? ' with ' + listOf(prov) : '') + '.' : 'You have ' + words(di.length) + ' investments' + (prov.length ? ' with ' + listOf(prov) : '') + '.', 'investments'));
    var rf = calc.retirementFunds(state), rfp = unique(rf.map(function (f) { return f.provider; }));
    if (rf.length) now.push(card('retirement', 'Retirement and pension / provident funds', 'retire', !rf.length ? 'No retirement funds are recorded.' : (rf.length === 1 ? 'You have one retirement fund' : 'You have ' + words(rf.length) + ' retirement funds') + (rfp.length ? ' with ' + listOf(rfp) : '') + '.', 'retirement'));
    var oth = [['medical', 'Medical aid'], ['will', 'Will'], ['shortterm', 'Short-term insurance']].map(function (x) { var t = sentenceFor(state, x[0]); return t !== W.notDiscussed ? t : ''; }).filter(Boolean);
    if (hasContent(state, 'other')) now.push(card('other', 'Medical aid, will & short-term', 'medical', oth.length ? oth.join(' ') : 'Your medical aid, will and short-term cover.', 'other'));
    var fs = calc.fnaShown(state), fd = fs && schema.parseDMY(fs.quote.date);
    if (fs) rv.push(card('needs', 'Needs & shortfall', 'shortfall', !fs ? 'No FNA on file.' : fs.last ? 'Your last needs analysis is from ' + (fd ? fd.y : 'an earlier year') + '; none was done in ' + yr + '.' : 'Your needs analysis was done this review. We’ll show you the gap between what you have and what you need.', 'needs', fs && fd && fd.y < yr ? { text: String(fd.y), kind: 'old' } : null));
    if (now.length) sections.push({ id: 'now', title: 'Where you are now', cards: now });
    /* B. this review */
    var byPol = {}, polOrder = [];
    SV_BLOCKS.forEach(function (id) { calc.reviewQuotes(state, id).forEach(function (q) { var pol = calc.servicingPolicy(state, q), k = pol ? pol.id : 'none'; if (!byPol[k]) { byPol[k] = { pol: pol, n: 0 }; polOrder.push(k); } byPol[k].n++; }); });
    polOrder.forEach(function (k) { var e = byPol[k], ins = e.pol ? calc.tradeName(e.pol.insurer) : ''; rv.push(card('sv:' + k, 'Servicing quotes', 'policies', capital(words(e.n)) + ' servicing quote' + (e.n > 1 ? 's' : '') + ' for your ' + (ins ? ins + ' ' : '') + 'policy this review.', 'servicing')); });
    var fq = main('fna')[0];
    if (fq && !fnaBackground(state)) { var fdst = decisionState(state, 'fna'); rv.push(card('fna', 'New policy: needs analysis quote', 'fna', W.fna[fdst] || W.fna.some, 'newq')); }
    if (main('shortfallQuote').length) rv.push(card('shortfallQuote', 'New policy: shortfall quote', 'shortfall', W.shortfall.some, 'newq'));
    if (main('reduced').length) rv.push(card('reduced', 'New policy: reduced quote', 'reduced', W.reduced[decisionState(state, 'reduced')] || W.reduced.some, 'newq'));
    var cqs = main('comparative'); if (cqs.length) rv.push(card('comparative', 'New policy: comparative quote', 'fna', 'A quote from ' + (listOf(unique(cqs.map(function (q) { return calc.tradeName(q.insurer); }))) || 'another insurer') + ' to set beside what you have now.', 'newq'));
    var np = calc.shownProposed(state).length; if (np) rv.push(card('proposed', 'Investments & goals', 'investments', (np === 1 ? 'One investment quote' : capital(words(np)) + ' investment quotes') + ' this review.', 'invgoals'))
    else if (calc.requestedProposals(state).length) rv.push(card('proposed', 'Investments & goals', 'investments', 'Investment quotes requested, not received yet.', 'invgoals'));          /* Studio 3.10.43 (4) */
    var gt = sentenceFor(state, 'goals'), gd = calc.active(state.blocks.goals && state.blocks.goals.items).map(function (g) { return g.date; }).filter(Boolean).sort(function (a, b) { var x = schema.parseDMY(a), y = schema.parseDMY(b); return (y ? y.y * 1e4 + y.m * 100 + y.d : 0) - (x ? x.y * 1e4 + x.m * 100 + x.d : 0); })[0];
    if (gt === W.goals.done || gt === W.goals.asked || /^A goal analysis was done for you in /.test(gt)) rv.push(card('goals', 'Goal analysis', 'goals', gt, 'invgoals', gd ? yearChip(state, gd) : null));          // Studio 3.10 (item 12): the year the report was done
    /* Studio 3.10.21 (item 10): a counter offer waiting for the client gets its own card under This review; it opens the counter offer */
    SV_BLOCKS.concat(['fna', 'shortfallQuote', 'reduced', 'comparative']).forEach(function (id) { var cq = calc.clientQuotes(state, id); calc.shownQuotes(state, id).forEach(function (q) { var c = calc.replacedBy(state, q); if (!c || cq.indexOf(q) < 0) return; var o = card('counter:' + c.id, 'Revised terms', 'policies', (calc.tradeName(c.insurer || q.insurer) || 'The insurer') + ' has reviewed your application and offered revised terms. Here is what changes for you.', calc.isServicing(q) ? 'servicing' : 'newq'); o.go = { b: id, i: cq.indexOf(q) };          /* Studio 3.10.29: the page of the chain (the signed quote first, the counter offer below it) */ o.counter = true; rv.unshift(o); }); });
    if (rv.length) sections.push({ id: 'review', title: 'This review', cards: rv });
    if (rv.length === (fs ? 1 : 0)) left.push('quotes');
    /* C. the business */
    var bz = calc.business(state);
    if (bz.shown) sections.push({ id: 'business', title: 'Business', cards: [card('business', bz.name || 'Your business', 'policies', (bz.policies.length ? capital(words(bz.policies.length)) + ' business ' + (bz.policies.length === 1 ? 'policy' : 'policies') + ' in place' : 'No business policy is recorded') + (bz.quotes.length ? '; ' + words(bz.quotes.length) + ' business ' + (bz.quotes.length === 1 ? 'quote' : 'quotes') + ' asked for this review.' : '.'), 'business')] });
    /* Studio 3.10.11 (item 4, Paul 10/12 09:34): EVERY card shows the year of its newest source document, the year only (3.4 showed the chips only when one card had an older year, so a review with nothing old had none):
       older than this review amber, this review plain. A card with no dated document carries the Fact Find's year (medical aid, will and short-term come from the Fact Find), else this review's year. */
    var all = []; sections.forEach(function (sc) { all = all.concat(sc.cards); });
    all.forEach(function (c) { var y = cardYear(state, c.id) || ffYear(state) || yr; c.chip = { text: String(y), kind: y < yr ? 'old' : 'cur' }; });
    return { heading: heading(state), sections: sections, left: left.length && !rv.length ? 'Nothing was quoted in this review.' : '' };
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
    wait: 'Waiting period', instalmentProtector: 'Instalment Protector', childCover: 'Child care cover (older key)', conversion: 'Conversion'
  };
  var KP_SECTIONS = { insured: 'The life insured', children: 'The children' };
  var PIL_EXTRA = { wait: ['ipWaiting'], sev: ['sevUpTo200', 'sevAdvanced', 'traumaIQ', 'sevChild', 'sevChildExtra', 'sevChildClaim'], ip: ['ipClaimRoutes', 'ipWaiting'] };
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
    return { id: 'aci', section: 'insured', text: 'Premiums rise ' + x + '% a year' + (/age/i.test(t) ? ', plus the age adjuster.' : '.'), source: q.policyNo && !q.number ? 'This policy, ' + q.policyNo : 'This quote' + (q.number ? ', ' + (/bright/i.test(q.insurer || '') ? 'CP ' : 'quote ') + q.number : ''), generated: true };          // Studio 3.5.2 (item 6): a policy's ACI card too
  }

  /* Studio 3.9.2 (Paul's redesign, item 5): two more cards built from the client's own policy or quote, like the ACI card: the Waiting period (the hourglass chip) and the Instalment Protector (moved off the slide into the Income
     protector key points and a debt line's). */
  var IP_SENTENCE = 'Instalment Protector: if you are retrenched, the insurer pays each debt\u2019s instalment straight to the bank, for a period set by the insurer\u2019s rules.';
  function srcOf(q) { return q.policyNo && !q.number ? 'This policy, ' + q.policyNo : 'This quote' + (q.number ? ', ' + (/bright/i.test(q.insurer || '') ? 'CP ' : 'quote ') + q.number : ''); }
  function waitCard(q) {
    if (!q) return null;
    var w = []; calc.activeLines(q).forEach(function (l) { var v = calc.waitVal(l); if (v && v !== 'N/A' && v !== '-' && w.indexOf(v) < 0) w.push(v); });
    if (!w.length) return null;
    return { id: 'wait', section: 'insured', text: 'The income protector starts paying after a waiting period of ' + w.join(' or ') + '.', source: srcOf(q), generated: true };
  }
  function instalmentCard(q) {
    if (!q || !calc.activeLines(q).some(function (l) { return l.type === 'debt' && l.ip && typeof l.ip === 'object' && calc.isNum(l.ip.monthly) && l.ip.monthly > 0; })) return null;
    return { id: 'instalment', section: 'insured', text: IP_SENTENCE, source: srcOf(q), generated: true };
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
      var bens = benefitsFor(o.pil, o.extra), gen = [];
      if (o.pil === 'wait') { var wc = waitCard(o.quote); if (wc) gen.push(wc); }
      if (o.pil === 'ip' || (o.extra || []).indexOf('instalmentProtector') >= 0) { var ic = instalmentCard(o.quote); if (ic) gen.push(ic); }
      if (o.kp) cards = pointsFor(o.kp.points, o.insurer, bens, o.product, KP_MAX - gen.length);
      else if (/bright/i.test(o.insurer || '') && o.pil && o.placeholders !== false) cards = placeholdersFor(o.pil).slice(0, Math.max(0, KP_MAX - gen.length));
      cards = gen.concat(cards);
    }
    var sections = [], by = {};
    cards.forEach(function (c) { var k = c.section || 'insured'; if (!by[k]) { by[k] = { key: k, label: null, cards: [] }; sections.push(by[k]); } by[k].cards.push(c); });
    sections.sort(function (x, y) { return (x.key === 'insured' ? 0 : 1) - (y.key === 'insured' ? 0 : 1); });
    var banners = o.pil === 'sev' || sections.length > 1;
    sections.forEach(function (s) { s.label = banners ? KP_SECTIONS[s.key] : null; });
    return { sections: sections, total: cards.length };
  }

  return { tabLabel: tabLabel, policiesLabel: policiesLabel, TAB_GROUPS: TAB_GROUPS, TABS: TABS, ORDER: ORDER, TAB_OF: TAB_OF, hasContent: hasContent, blockOn: blockOn, tabOn: tabOn, firstBlock: firstBlock, tabBlocks: tabBlocks, shownOrder: shownOrder, lineKeys: lineKeys,
    WORDING: WORDING, AREAS: AREAS, decisionOf: decisionOf, decisionState: decisionState, sentenceFor: sentenceFor, notHeld: notHeld, notHeldSentence: notHeldSentence, cover: cover, story: story, yearChip: yearChip, instalmentLines: instalmentLines, heading: heading, parseKeyPoints: parseKeyPoints, pointsFor: pointsFor, lineBenefits: lineBenefits, benefitsFor: benefitsFor, aciCard: aciCard, waitCard: waitCard, instalmentCard: instalmentCard, IP_SENTENCE: IP_SENTENCE, placeholdersFor: placeholdersFor, keyCards: keyCards,
    KP_BENEFITS: KP_BENEFITS, PIL_EXTRA: PIL_EXTRA, KP_SECTIONS: KP_SECTIONS, KP_FILE: KP_FILE, KP_MAX: KP_MAX, KP_LONG: KP_LONG, PLACEHOLDERS: PLACEHOLDERS, PLACEHOLDER_SOURCE: PLACEHOLDER_SOURCE };
});
