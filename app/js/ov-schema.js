/* The Client Overview: what it is made of (docs/OVERVIEW-DATA-CONTRACT.md is the written contract that this file, the page, the PDF, the Presentation and the filling skill all follow).
   The blocks in their fixed order, the four pillars, the line types, the quote statuses, Paul's standard settings, the file name. Loads in the browser (window.OV.schema) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.OV = root.OV || {}; root.OV.schema = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  /* VERSION is the layout of the saved file (docs/OVERVIEW-DATA-CONTRACT.md): the filling skill stops on one it does not know. PAGE_VERSION is the page's own version, which changes with every stage. */
  var VERSION = '0.1', PAGE_VERSION = '3.10.67', APP_ID = 'wr-overview';

  /* The four pillars, in the order of the columns. life and lsd have a lump sum and a monthly figure; sev only a lump sum; ip only a monthly figure. */
  var PILLARS = [
    { id: 'life', l: 'Life cover', keys: ['lump', 'monthly'] },
    { id: 'sev', l: 'Severe illness', keys: ['lump'] },
    { id: 'lsd', l: 'Lump sum disability', keys: ['lump', 'monthly'] },
    { id: 'ip', l: 'Income protector / sickness benefit', keys: ['monthly'] }
  ];

  /* The pillars' short names, as the summary of a counter offer's terms and the totals row name them. */
  var PILLAR_SHORT = { life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector' };

  /* The sixteen blocks under FOUR headings (Paul, 25 November, round 2.0), the same order on the screen, in the PDF and in the Presentation: where the client is now; servicing quotes (on a current policy, each tied to ONE policy);
     new business quotes (a new policy); investments and goals. kind says how the block is drawn; qkind is the kind of quote a quote block holds; ff: the block follows the Fact Find (items are added and removed only there);
     add: the label of the "+ Add" button at the bottom of the block (a schedule, a quote or a report is added WHOLE, read from its document: no line is ever added by hand). */
  var GROUPS = [
    { id: 'now', title: 'Where the client is now', pdf: 'Where you are now' },
    { id: 'servicing', title: 'Servicing quotes', pdf: 'This review: servicing quotes' },
    { id: 'newbiz', title: 'New policy quotes', pdf: 'This review: new policy quotes' },
    { id: 'inv', title: 'Investments & goals', pdf: 'Investments & goals' }
  ];
  /* Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 2): THE MENU. Ten entries at most, in three groups, in this order; the PDF and the Presentation follow it. Each page draws one or more of the blocks above (the saved file keeps its blocks):
     a page id is never saved. The Business group is there only when the client has a business. */
  var PAGES = [
    { id: 'policies', group: 'now', title: 'Personal risk policies', blocks: ['policies'] },
    { id: 'group', group: 'now', title: 'Group risk benefits', blocks: ['group'] },
    { id: 'investments', group: 'now', title: 'Investments', blocks: ['investments'] },
    { id: 'now:retire', group: 'now', title: 'Retirement and pension / provident funds', blocks: ['investments', 'group'] },
    { id: 'other', group: 'now', title: 'Medical aid, will & short-term', blocks: ['other'] },
    { id: 'now:needs', group: 'review', title: 'Needs & shortfall', blocks: ['shortfall'] },          // Studio 3.9 (Paul's choice A, 04/12 14:25): an FNA is review work, so Needs & shortfall heads This review (the id stays)
    { id: 'review:servicing', group: 'review', title: 'Servicing quotes', blocks: ['svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'] },
    { id: 'review:new', group: 'review', title: 'New policy quotes', blocks: ['fna', 'shortfallQuote', 'reduced', 'comparative'] },
    { id: 'review:goals', group: 'review', title: 'Investments & goals', blocks: ['proposed', 'goals'] },
    { id: 'biz:main', group: 'biz', title: 'Business cover', blocks: [] }
  ];
  /* Studio 3.10.13 (item 4, Paul 10/12 15:27): a small comments box under every section; the key in the saved file (sectionComments), the Studio page, the Presentation tab and the PDF page it belongs to */
  var SECTIONS = [
    { key: 'policies', page: 'policies', tab: 'policies' }, { key: 'group', page: 'group', tab: 'group' }, { key: 'investments', page: 'investments', tab: 'investments' },
    { key: 'retire', page: 'now:retire', tab: 'retirement' }, { key: 'other', page: 'other', tab: 'other' }, { key: 'needs', page: 'now:needs', tab: 'needs' },
    { key: 'servicing', page: 'review:servicing', tab: 'servicing' }, { key: 'newq', page: 'review:new', tab: 'newq' }, { key: 'goals', page: 'review:goals', tab: 'invgoals' },
    { key: 'business', page: 'biz:main', tab: 'business' }
  ];
  function sectionOfPage(id) { return SECTIONS.filter(function (x) { return x.page === id; })[0] || null; }
  function sectionOfTab(id) { return SECTIONS.filter(function (x) { return x.tab === id; })[0] || null; }
  function sectionComment(state, key) { var c = state && state.sectionComments; return c && typeof c[key] === 'string' ? c[key].replace(/\s+$/, '') : ''; }
  var MENU_GROUPS = [{ id: 'now', title: 'Where the client is now' }, { id: 'review', title: 'This review' }, { id: 'biz', title: 'Business' }];
  var pagesById = {}; PAGES.forEach(function (p) { pagesById[p.id] = p; });
  /* The page a block is drawn on (the FNA block's quote is on New policy quotes; a last FNA of an earlier year shows on Needs & shortfall). */
  function pageOfBlock(id) { if (pagesById[id]) return id; if (id === 'shortfall') return 'now:needs'; for (var i = 0; i < PAGES.length; i++) if (PAGES[i].blocks.indexOf(id) >= 0 && PAGES[i].id !== 'now:retire') return PAGES[i].id; return id; }
  var groupsById = {}; GROUPS.forEach(function (g) { groupsById[g.id] = g; });
  var BLOCKS = [
    { id: 'policies', n: 1, group: 'now', title: 'Personal risk policies', kind: 'policies', ff: true, add: 'Add policy schedule' },
    { id: 'group', n: 2, group: 'now', title: 'Group risk benefits', kind: 'group', ff: true },
    { id: 'investments', n: 3, group: 'now', title: 'Investments', kind: 'investments', ff: true },
    { id: 'other', n: 4, group: 'now', title: 'Medical aid, will & short-term', kind: 'other' },
    { id: 'shortfall', n: 5, group: 'now', title: 'Needs & shortfall', kind: 'shortfall' },
    { id: 'svFna', n: 6, group: 'servicing', title: 'Servicing FNA quote', kind: 'quotes', qkind: 'svfna', one: 'servicing FNA quote', add: 'Add servicing FNA quote', servicing: true },
    { id: 'svShortfall', n: 7, group: 'servicing', title: 'Servicing shortfall quote', kind: 'quotes', qkind: 'svshortfall', one: 'servicing shortfall quote', add: 'Add servicing shortfall quote', servicing: true },
    { id: 'svReduced', n: 8, group: 'servicing', title: 'Servicing reduced quote', kind: 'quotes', qkind: 'svreduced', one: 'servicing reduced quote', add: 'Add servicing reduced quote', servicing: true },
    { id: 'svIncrease', n: 9, group: 'servicing', title: 'Straight increase', kind: 'quotes', qkind: 'svincrease', one: 'straight increase quote', add: 'Add straight increase quote', servicing: true },
    { id: 'svReduction', n: 10, group: 'servicing', title: 'Straight reduction', kind: 'quotes', qkind: 'svreduction', one: 'straight reduction quote', add: 'Add straight reduction quote', servicing: true },
    { id: 'svChange', n: 10.5, group: 'servicing', title: 'Servicing change', kind: 'quotes', qkind: 'svchange', one: 'servicing change quote', add: 'Add servicing change quote', servicing: true },          // Studio 3.0 (spec 9, Paul 01/12/2026): adds AND removes lines (one bond swapped for another)
    { id: 'fna', n: 11, group: 'newbiz', title: 'FNA quote', kind: 'quotes', qkind: 'fna', one: 'FNA quote', add: 'Add FNA quote' },
    { id: 'shortfallQuote', n: 12, group: 'newbiz', title: 'Shortfall quote', kind: 'quotes', qkind: 'shortfall', one: 'shortfall quote', add: 'Add shortfall quote' },
    { id: 'reduced', n: 13, group: 'newbiz', title: 'Reduced quotes', kind: 'quotes', qkind: 'reduced', one: 'reduced quote', add: 'Add reduced quote' },
    { id: 'comparative', n: 14, group: 'newbiz', title: 'Comparative quotes', kind: 'quotes', qkind: 'comparative', one: 'comparative quote', add: 'Add comparative quote' },
    { id: 'proposed', n: 15, group: 'inv', title: 'Proposed investments', kind: 'proposed', add: 'Add proposal' },
    { id: 'goals', n: 16, group: 'inv', title: 'Goal analysis reports', kind: 'goals', add: 'Add goal report' }
  ];
  var blocksById = {}; BLOCKS.forEach(function (b) { blocksById[b.id] = b; });
  /* Round 2.2 (Paul, 25 November 18:48): every QUOTE line of the menu has a checklist line (round 2.4: no tick box: what is needed is derived, see calc.needed): the five servicing blocks, the four new business blocks and Proposed investments (the investment quote requests of the Fact Find). The checklist reads: asked for / loaded / still outstanding. */
  var NEED_BLOCKS = ['svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange', 'fna', 'shortfallQuote', 'reduced', 'comparative', 'proposed'];
  NEED_BLOCKS.forEach(function (id) { blocksById[id].need = true; });
  var blockOfQuote = { fna: 'fna', shortfall: 'shortfallQuote', reduced: 'reduced', comparative: 'comparative', svfna: 'svFna', svshortfall: 'svShortfall', svreduced: 'svReduced', svincrease: 'svIncrease', svreduction: 'svReduction', svchange: 'svChange' };
  var NB_KINDS = ['fna', 'shortfall', 'reduced', 'comparative'];                                              // new business: a new policy (feeds the ROA)
  var SV_KINDS = ['svfna', 'svshortfall', 'svreduced', 'svincrease', 'svreduction', 'svchange'];                           // servicing: a change to ONE current policy (feeds the SROA)
  var QUOTE_KINDS = NB_KINDS.concat(SV_KINDS);
  function isServicingKind(kind) { return SV_KINDS.indexOf(kind) >= 0; }
  /* What a servicing quote means (Paul, 25 November): the current policy re-quoted to full needs; the gap added on top of the current schedule; the current policy cut down; one line added or raised; a line removed or lowered. */
  var SV_MEANING = { svfna: 'The current policy re-quoted to full needs.', svshortfall: 'The gap, added on top of the current schedule.', svreduced: 'The current policy cut down.', svincrease: 'One line added or raised: no FNA and no shortfall.', svreduction: 'A line removed or lowered, or the premium reduced.', svchange: 'Lines added AND lines removed (for example one bond replaced by another).' };

  var INSURERS = ['BrightRock', 'Momentum', 'Sanlam', 'Discovery', 'Old Mutual', 'Liberty', 'Hollard', 'Assupol'];

  /* A quote's status progresses (Paul, 24 November, round 1.1): the CLIENT'S decision first (status: pending, then accepted or not accepted), and only for an accepted quote the INSURER'S underwriting (uw: pending underwriting, then one
     of six outcomes). Older files said declined / medical / underwriting in status: they are converted when a file opens (calc.settleQuote). */
  var STATUS = [
    { id: 'pending', l: 'Pending client decision' },
    { id: 'accepted', l: 'Accepted' },
    { id: 'notaccepted', l: 'Not accepted' }
  ];
  var statusLabel = {}; STATUS.forEach(function (s) { statusLabel[s.id] = s.l; });
  var UW = [
    { id: 'pending', l: 'Pending underwriting' },
    { id: 'reduction', l: 'Reduction in progress' },          // Studio 3.10.59 (item 2, Paul 17/12 15:06): the client accepted, the insurer is processing the reduction (no underwriting); counts as accepted
    { id: 'standard', l: 'Accepted at standard rates' },
    { id: 'loadings', l: 'Accepted with loadings' },
    { id: 'exclusions', l: 'Accepted with exclusions' },
    { id: 'both', l: 'Accepted with loadings and exclusions' },
    { id: 'declinedHealth', l: 'Declined (health)' },
    { id: 'declinedOther', l: 'Declined (other)' }
  ];
  var uwLabel = {}; UW.forEach(function (u) { uwLabel[u.id] = u.l; });
  var UW_ISSUED = ['standard', 'loadings', 'exclusions', 'both'], UW_DECLINED = ['declinedHealth', 'declinedOther'];
  /* What an older file called a status, as (client decision, underwriting). "declined" is a GUESS: the insurer declined a quote the client had accepted. */
  var LEGACY_STATUS = { underwriting: ['accepted', 'pending'], declined: ['accepted', 'declinedOther'], medical: ['accepted', 'declinedHealth'] };
  var TERM_BENEFITS = ['All benefits', 'Life cover', 'Severe illness', 'Lump sum disability', 'Income protector'];
  /* Counter offers (round 1.2, 24 November): when the client accepts a quote and underwriting comes back with loadings or exclusions, the insurer sends a counter offer LETTER and a counter offer QUOTE. A counter offer is a quote of the same
     kind and block as the one the client accepted (counterOf = that quote's id). BrightRock's letter prints its terms in a grid: ROWS are need groups, the three COLUMN GROUPS are below. BrightRock has FOUR separate pillars and every loading or
     exclusion cell belongs to exactly ONE of them, never a combined label (Paul's final word, 24 November, 22:27; he first said "can recover from = income protector only"): caused by death = LIFE COVER (a death-related line is always life cover);
     permanent = LUMP SUM DISABILITY; can recover from = INCOME PROTECTOR (the temporary expenses cover of the household, child care and debt rows); and the ADDITIONAL EXPENSE needs row (dread), which only carries severe illness, is
     SEVERE ILLNESS whatever column group the letter prints it under. A need is not a pillar, and a loading or exclusion belongs to PILLARS, not to line items (Paul, 25 November 08:30): it is shown once per pillar, in the Loadings and exclusions row under the totals and in the terms block, never on a line. ONE table, here: the column groups
     and the need group that has only one pillar. Round 1.3 (the earlier readings, a combined "severe illness and income protector", are gone). */
  var NEED_GROUPS = [
    { id: 'needs', l: 'Household, childcare, healthcare, debt and death-related needs' },
    { id: 'dread', l: 'Additional expense needs', only: { pillars: ['sev'], benefit: 'Severe illness' } }          // the row that only carries severe illness: every cell of it is severe illness
  ];
  var COLUMN_GROUPS = [
    { id: 'recover', l: 'Cover that you can recover from', pillars: ['ip'], benefit: 'Income protector' },
    { id: 'permanent', l: 'Cover that\u2019s permanent', pillars: ['lsd'], benefit: 'Lump sum disability' },
    { id: 'death', l: 'Cover that\u2019s caused by death', pillars: ['life'], benefit: 'Life cover' }
  ];
  var needGroupById = Object.create(null); NEED_GROUPS.forEach(function (g) { needGroupById[g.id] = g; });
  var columnGroupById = Object.create(null); COLUMN_GROUPS.forEach(function (g) { columnGroupById[g.id] = g; });
  /* The benefit and the pillar of ONE cell of the letter's grid (a need group and a column group): a need group that has only one pillar (the additional expense row) decides it, otherwise the column group does. null: not a cell. */
  function cellOf(need, column) {
    var cg = columnGroupById[column]; if (!cg) return null;
    var ng = needGroupById[need]; if (ng && ng.only) return { pillars: ng.only.pillars.slice(), benefit: ng.only.benefit };
    return { pillars: cg.pillars.slice(), benefit: cg.benefit };
  }
  /* The benefit name for a set of cells: one pillar as it is, every pillar as All benefits, otherwise the pillars listed one after the other (Life cover, lump sum disability, income protector). */
  function cellsBenefit(cells) {
    var names = [], pil = {};
    (cells || []).forEach(function (a) { var c = a && cellOf(a.need, a.column); if (!c) return; if (names.indexOf(c.benefit) < 0) names.push(c.benefit); c.pillars.forEach(function (p) { pil[p] = 1; }); });
    if (!names.length) return '';
    var order = ['Life cover', 'Severe illness', 'Lump sum disability', 'Income protector', 'Severe illness and income protector'], at = function (b) { var i = order.indexOf(b); return i < 0 ? order.length : i; };
    names.sort(function (a, b) { return at(a) - at(b); });                                                   // always in the order of the columns on the page
    if (names.length > 1 && ['life', 'sev', 'lsd', 'ip'].every(function (p) { return pil[p]; })) return 'All benefits';
    return names.map(function (b, i) { return i ? b.charAt(0).toLowerCase() + b.slice(1) : b; }).join(', ');                 // a list of separate pillars (an exclusion printed in several cells), never one combined label
  }
  /* The four pillars a typed benefit name stands for. */
  var BENEFIT_PILLARS = Object.assign(Object.create(null), { 'All benefits': ['life', 'sev', 'lsd', 'ip'], 'Life cover': ['life'], 'Severe illness': ['sev'], 'Lump sum disability': ['lsd'], 'Income protector': ['ip'], 'Severe illness and income protector': ['sev', 'ip']          /* only so that a row typed with this label in 1.2 still draws; it is not offered any more */ });
  var LOADING_KINDS = [{ id: 'medical', l: 'Medical' }, { id: 'occupational', l: 'Occupational' }, { id: 'other', l: 'Other' }];
  var loadingKindLabel = {}; LOADING_KINDS.forEach(function (k) { loadingKindLabel[k.id] = k.l; });
  var BROKER_RECORD = [{ id: 'stays', l: 'Stays with the current broker' }, { id: 'moves', l: 'Moves to Wealth Revolution' }];

  /* The lines of a quote or a policy. monthly is what the monthly figure under a BrightRock lump sum is called. */
  var LINE_TYPES = [
    { id: 'household', l: 'Household needs', monthly: 'Income portion p.m.', abi: 'household' },
    { id: 'child', l: 'Child care', monthly: 'Income portion p.m.', abi: 'child' },
    { id: 'debt', l: 'Debt', monthly: 'Monthly instalment', abi: 'debt' },
    { id: 'death', l: 'Death-related needs', monthly: 'Income portion p.m.', abi: 'death', na: ['lsd', 'ip', 'waiting'], term: 'On death' },
    { id: 'dread', l: 'Additional expense needs (dread)', monthly: 'Monthly', abi: 'dread', na: ['life', 'lsd', 'ip', 'waiting'], term: 'Whole of life' },          // round 3: the additional expense cover is a severe illness amount only: no life cover cell
    { id: 'other', l: 'Other line', monthly: 'Monthly', abi: null }
  ];
  var lineTypesById = {}; LINE_TYPES.forEach(function (t) { lineTypesById[t.id] = t; });
  /* The figures a quote has to give for each need (round 3, 23 November): [pillar, key, what it is called]. A BrightRock line read from a quote is never ticked while one of them is empty; the reading writes "Not found" in a box it could not find. */
  /* Studio 3.0 (spec 4.1): a household need is lump sum disability with its income portion (life cover is not part of it) */
  var FIGURES = { household: [['lsd', 'lump', 'the lump sum'], ['lsd', 'monthly', 'the income portion p.m.']],
    child: [['life', 'lump', 'the lump sum'], ['life', 'monthly', 'the income portion p.m.']], death: [['life', 'lump', 'the lump sum'], ['life', 'monthly', 'the income portion p.m.']],
    debt: [['life', 'lump', 'the debt cover'], ['life', 'monthly', 'the monthly instalment']], dread: [['sev', 'lump', 'the severe illness amount']] };

  /* Paul's standard settings: what the increases normally are. A line that differs is flagged (amber, never printed). */
  var STANDARDS = { aci: 10, abi: { child: 5, household: 5, debt: 0, death: 3, dread: 3 } };

  var PROPOSED_TYPES = ['Tax-free investment', 'Retirement annuity (RA)', 'Endowment', 'Unit trusts (open-ended)', 'Section 14 transfer', 'Pension / provident fund transfer'];
  var CONTRIBUTIONS = [{ id: 'lump', l: 'Lump sum only' }, { id: 'monthly', l: 'Monthly premium only' }, { id: 'both', l: 'Lump sum plus monthly premium' }, { id: 'transfer', l: 'Transfer' }];
  var contributionLabel = {}; CONTRIBUTIONS.forEach(function (c) { contributionLabel[c.id] = c.l; });
  var OTHER_KEYS = [{ key: 'medical', l: 'Medical aid' }, { key: 'gap', l: 'Gap cover' }, { key: 'will', l: 'Will' }, { key: 'legacy', l: 'Legacy protection plan' }, { key: 'shortterm', l: 'Short-term insurance' }];
  var GROUP_KINDS = { risk: 'Group risk', pension: 'Pension fund', provident: 'Provident fund', preservation: 'Preservation fund' };
  var PAID_BY = ['employer', 'employee', 'both'];
  var ST_LABEL = { empty: 'waiting for document', ff: 'from Fact Find, waiting for document', verify: 'to check', confirmed: 'checked' };

  function safeName(s) { return String(s == null ? '' : s).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim(); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function parseDMY(v) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v == null ? '' : v).trim());
    return m ? { d: +m[1], m: +m[2], y: +m[3] } : null;
  }
  function todayDMY() { var t = new Date(); return two(t.getDate()) + '/' + two(t.getMonth() + 1) + '/' + t.getFullYear(); }
  /* "Surname, First names" as the client's folder is named. */
  function clientName(state) {
    var h = (state && state.header) || {}, a = safeName(h.sname), b = safeName(h.fname);
    return a && b ? a + ', ' + b : (a || b);
  }
  function clientFull(state) { var h = (state && state.header) || {}; return [h.fname, h.sname].map(safeName).filter(Boolean).join(' '); }
  /* Studio 3.7 (Paul, 04/12/2026, item 6): "WR Overview - (Surname, Name) - updated dd.mm.yy" for the saved file (.json) AND the Studio's PDF (the date: the overview date, else today). The old shape "WR Overview - dd.mm.yy - (Surname, Name)" is
     Sitamah's own PDF name, so a Studio PDF could have written over it: the Studio never uses it again. */
  function fileName(state) {
    var d = parseDMY(state && state.header && state.header.overviewDate) || parseDMY(todayDMY());
    return 'WR Overview - (' + (clientName(state) || 'New client') + ') - updated ' + two(d.d) + '.' + two(d.m) + '.' + two(d.y % 100);
  }
  /* Sitamah's PDF name ("WR Overview - dd.mm.yy - (Surname, Name)"): the Studio never writes a file of this shape. */
  function sitamahName(name) { return /^WR Overview - \d{2}\.\d{2}\.\d{2} - \(/i.test(String(name || '')); }
  /* The year folder the overview goes in (the year of its date). */
  /* The year of THIS review (round 2.4): the overview's own date (Paul, 30 November 13:16: "the review year (the overview date)"), else the meeting date, else the date of the Fact Find (its Date completed), else today. The sentence about an
     FNA, the year chips and the group statement all use it, so they agree with each other. (A review whose Fact Find was in November and whose overview is dated in January is therefore the January year: the sentence only states the years, it does not call the quote old.) */
  function reviewYear(state) {
    if (state && state.header && +state.header.reviewYear) return String(+state.header.reviewYear);          // Studio 3.6
    var h = state && state.header, f = state && state.factFind && state.factFind.facts && state.factFind.facts.header, d = parseDMY(h && h.overviewDate) || parseDMY(h && h.meetingDate) || parseDMY(f && f.date) || parseDMY(todayDMY());
    return String(d.y);
  }
  function yearOf(state) { var ry = state && state.header && +state.header.reviewYear; if (ry) return String(ry); var d = parseDMY(state && state.header && state.header.overviewDate) || parseDMY(todayDMY()); return String(d.y); }          // Studio 3.6: a next review started early carries its own review year

  return { SECTIONS: SECTIONS, sectionOfPage: sectionOfPage, sectionOfTab: sectionOfTab, sectionComment: sectionComment, PAGES: PAGES, MENU_GROUPS: MENU_GROUPS, pagesById: pagesById, pageOfBlock: pageOfBlock, NEED_BLOCKS: NEED_BLOCKS, version: VERSION, pageVersion: PAGE_VERSION, released: 'December 2026', APP_ID: APP_ID, PILLARS: PILLARS, PILLAR_SHORT: PILLAR_SHORT, GROUPS: GROUPS, groupsById: groupsById, BLOCKS: BLOCKS, blocksById: blocksById, blockOfQuote: blockOfQuote, QUOTE_KINDS: QUOTE_KINDS, NB_KINDS: NB_KINDS, SV_KINDS: SV_KINDS, isServicingKind: isServicingKind, SV_MEANING: SV_MEANING, INSURERS: INSURERS,
    STATUS: STATUS, statusLabel: statusLabel, UW: UW, uwLabel: uwLabel, UW_ISSUED: UW_ISSUED, UW_DECLINED: UW_DECLINED, LEGACY_STATUS: LEGACY_STATUS, TERM_BENEFITS: TERM_BENEFITS, LOADING_KINDS: LOADING_KINDS, loadingKindLabel: loadingKindLabel, BROKER_RECORD: BROKER_RECORD, NEED_GROUPS: NEED_GROUPS, COLUMN_GROUPS: COLUMN_GROUPS, needGroupById: needGroupById, columnGroupById: columnGroupById, cellOf: cellOf, cellsBenefit: cellsBenefit,BENEFIT_PILLARS: BENEFIT_PILLARS, LINE_TYPES: LINE_TYPES, lineTypesById: lineTypesById, STANDARDS: STANDARDS, PROPOSED_TYPES: PROPOSED_TYPES, CONTRIBUTIONS: CONTRIBUTIONS,
    contributionLabel: contributionLabel, OTHER_KEYS: OTHER_KEYS, FIGURES: FIGURES, GROUP_KINDS: GROUP_KINDS, PAID_BY: PAID_BY, ST_LABEL: ST_LABEL, fileName: fileName, sitamahName: sitamahName, yearOf: yearOf, reviewYear: reviewYear, clientName: clientName,
    clientFull: clientFull, parseDMY: parseDMY, todayDMY: todayDMY, safeName: safeName };
});
