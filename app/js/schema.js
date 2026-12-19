/* The Fact Find definition: sections, fields, lists and documents.
   One place describes the form, so the screen, the saved file, the checks and the PDF all agree.
   Field keys:  id, l (label), t ('txt' | 'sel' | 'area'), o (options), free (pick a value or type your own),
                preset (default value), calc (name of a calculation in calc.js), risky (check the spelling or number),
                opt (optional, left out of the progress count), wide (full width), link ([text, url]), hint,
                cal (a calendar button beside a date box), cond (show the box only when true, same form as a block's),
                lookup (a box with a look-up button: the id of the box holding the name to search for, or 'client'), lookupBtn (the button's words), nopdf (left off the PDF), rows (lines of a text box), len (shows a live digit count: see validate.lengthState).
                grey (a box whose cond is false stays on screen, greyed out, instead of going away),
                sl (the label shown on screen, when it is shorter than the label voice uses), vl (the label voice and Claude use, when the two kinds of life quote need telling apart),
                t 'multi' (tick boxes; multi: 'ins' makes it a list of insurers; nona: no "(not asked yet)" row).
   Block keys:  title, fields, focus (the "Priorities to be Focused on" box, written from the green priorities by actions.js and Claude), actions (the action points box), list, note (a line under the block's boxes, shown on screen and printed), cond (show only when true), condMsg, help (guidance shown on screen and printed in the PDF),
                grey (when cond is false the block stays on screen greyed out, under condMsg, instead of going away), nomsg (no condMsg above a greyed block), own (the block's own cond, apart from its area being switched off: a block with its own condMsg is hidden when that rule fails, but greyed when only its area is off),
                pri (the priority area of the Client priorities page the block belongs to), head (the block holding that area's decision and comments boxes),
                lane ('br' BrightRock Fractured or 'std' Standard) and row ('fna', 'sf', 'red'): where a life quote block sits in the two-column grid of the Life area, sqd and sq (a row of the standard quote details table, and which boxes make it up),
                strip (the line at the top of the BrightRock Risk Calculation page), half (two blocks side by side), protector / actions (their own layouts).
   List keys:   need (the list shown and empty is one unanswered item in the progress count), a column's def (the value a new row starts with: a row that holds only such values counts as empty), dense (one short row for each quote instead of a card). Panel keys: inline (the area's decision, referral or request and comments are in one row). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.FF = root.FF || {}; root.FF.schema = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  var YN = ['Yes', 'No'], YNS = ['Yes', 'No', 'Not sure'], BROKER = ['Paul K', 'Other broker', 'Through company', 'None'], DEFAULT_BROKER = 'Other broker', STI_BROKER = ['Cameron Maritz', 'Other broker', 'Through company', 'None'];        // every "Broker on record" starts as Other broker (a new row, or one of the four boxes in Medical, will & short-term from the start); the adviser changes it when it is different
  var QTYPE = ['New Business', 'Servicing', 'N/A'];                         // what kind of quote it is
  var INS = ['Old Mutual', 'Momentum', 'Liberty', 'Sanlam', 'Discovery', 'BrightRock', 'Hollard', 'Assupol', 'Clientele', 'Other'];
  var INS_INV = ['Old Mutual', 'Momentum', 'Sanlam', 'Liberty', 'Discovery', 'Allan Gray', 'Stanlib', 'Other'];      // the providers an RA quote and an investment quote can be asked of (the list of the Investment Capture Sheet; BrightRock sells risk cover only)
  var INS_STD = ['Old Mutual', 'Momentum', 'Liberty', 'Sanlam', 'Discovery', 'Hollard', 'Assupol', 'Clientele', 'BrightRock (standard)', 'Other'];     // the insurers a standard quote can be asked of (BrightRock too: it does standard as well as fractured)
  var BANKS = ['Nedbank', 'FNB', 'Investec', 'Standard Bank', 'ABSA', 'Discovery Bank', 'Capitec', 'Wesbank'];
  var WHO = ['Client', 'Spouse', 'Joint', 'Business', 'Ex-Spouse/Partner'];
  var ACI = ['Fixed', 'CPI', 'None'], REQ = ['Request a quote', 'Not required'];       // the answer of every quote request, and of every row of a quote list (version 3.4: Cannot afford now and Not interested are gone from the lists; an older file keeps what it says)
  var N = function (id, l, rows) { var f = { id: id, l: l || 'Notes', t: 'area', wide: 1, opt: 1 }; if (rows) f.rows = rows; return f; };
  /* 5.9 (Paul, 12:31): BIZ_AREA: Business Assurance shows for a business owner, or when business assurance is held or asked for. */
  var BIZ = { f: 'bizowner', eq: 'Yes' }, BIZ_AREA = { any: [{ f: 'bizowner', eq: 'Yes' }, { f: 'biz_assur', eq: 'Yes' }, { f: 'bs_req', eq: 'Request a quote' }, { f: 'cl_req', eq: 'Request a quote' }, { f: 'km_req', eq: 'Request a quote' }, { rows: 'bizpol' }] }, HAS_BIZPOL = { all: [BIZ, { f: 'biz_assur', nin: ['No'] }] };
  var MED_SCHEMES = ['Discovery Health', 'Momentum Medical Scheme', 'Bonitas Medical Fund', 'Bestmed Medical Scheme', 'Fedhealth Medical Scheme', 'Medihelp Medical Scheme', 'KeyHealth Medical Scheme', 'Medshield Medical Scheme', 'CompCare Medical Scheme', 'GEMS (Government Employees Medical Scheme)', 'POLMED (SA Police Service)', 'SAMWUMED (Municipal Workers)', 'Transmed (Transport industry)', 'LA Health (Local Authorities)', 'Bankmed (Banking sector)', 'Sizwe Hosmed Medical Scheme', 'Profmed (Professionals only)', 'Anglovaal Group Medical Scheme (AGMS)', 'Sasolmed', 'Cape Medical Plan (Cape Medical Scheme)', 'Hosmed Medical Scheme', 'Genesis Medical Scheme', 'Suremed Health', 'Resolution Health Medical Scheme', 'Makoti Medical Scheme', 'BMW Medical Aid Scheme', 'Anglo Medical Scheme', 'Other'];
  var GAP_PROVIDERS = ['TRA (Total Risk Administrators)', 'Turnberry', 'Ambledown Financial Services', 'Stratum Benefits', 'Kaelo', 'Zestlife', 'GapCover', 'Oneplan', 'Discovery', 'Momentum', 'Sanlam', 'Old Mutual', 'Dis-Chem Health', 'NetcarePlus', 'Other'];
  var INV_PROVIDERS = ['Old Mutual', 'Momentum', 'Sanlam', 'Liberty', 'Discovery Invest', 'Allan Gray', 'Coronation', 'Ninety One', 'PSG', 'Sygnia', 'Satrix', '10X Investments', 'Glacier by Sanlam', 'Investec', 'Nedgroup Investments', 'STANLIB', 'Absa', 'FNB', 'Nedbank', 'Standard Bank', 'Capitec', 'EasyEquities', 'Other'];
  var NOT_DIVORCED = ['Single', 'Married in community of property', 'Married out of community (with accrual)', 'Married out of community (no accrual)', 'Customary marriage', 'Civil union', 'Life partner', 'Widowed'];       // 5.3: Spousal Maintenance is for a divorced client only: greyed under every other marital status (open while the marital status is not answered)
  var NO_CHILD_MAINT = ['Married in community of property', 'Married out of community (with accrual)', 'Married out of community (no accrual)', 'Customary marriage', 'Civil union', 'Life partner', 'Widowed'];       // 5.3: Child Maintenance is for a divorced or single client (the other parent pays): greyed under the rest
  var MARRIED = ['Married in community of property', 'Married out of community (with accrual)', 'Married out of community (no accrual)', 'Customary marriage', 'Civil union'];     // the marital statuses that have a date of marriage
  var STAGES = ['Not Yet in School', 'Pre-school', 'Primary', 'High School', 'Tertiary'];
  var ADVISOR = 'Paul Kafentzis';                                                                // printed in the PDF header; there is no Advisor box on the form
  var PRIORITY = 'Priority: client agrees', NOT_PRIORITY = 'Not a priority', NOT_PRIORITY_OLD = 'Not a priority: client not interested';     // the answers of a priority's decision box (empty = not discussed yet). Version 3.4: the one no is plain "Not a priority" and the reason is in the Comments (the form writes it when it sets the decision itself); a file saved earlier opens with the old words changed to the new
  var UNSURE = 'Client not sure, needs to think about it', BUDGET = 'Client needs to check their budget', CAN_THINK = { life: 1, biz: 1, ra: 1, inv: 1 };        // two more answers (both yellow) for the areas where a client often wants time
  var SPOUSE = { f: 'marital', nin: ['Single', 'Divorced', 'Widowed'] }, HAS_PARTNERS = { all: [BIZ, { f: 'biz_partners', eq: 'Yes' }] };      // a spouse or partner to ask about; business partners to ask about
  var HAS_LEGACY = { f: 'has_legacy', eq: 'Yes' };          // 6.4 (Paul 08/12 11:29): the estate protection plan's details only when Yes
  var HAS_RISK = { f: 'has_risk', nin: ['No'] }, HAS_GROUP = { f: 'has_group', nin: ['No', 'Not sure'] };
  var HAS_DEBTS = { f: 'has_debts', nin: ['No'] }, HAS_KIDS = { f: 'has_kids', nin: ['No'] }, HAS_INV = { f: 'has_inv', nin: ['No'] }, HAS_RA = { f: 'has_ra', nin: ['No'] }, HAS_PP = { f: 'has_pp', nin: ['No'] };      // the Yes/No answer that opens a list
  var MA_ON = { f: 'ma', nin: ['None'] }, GAP_ON = { f: 'gap', nin: ['No'] }, WILL_ON = { f: 'will', nin: ['No'] }, STI_ON = { f: 'sti', nin: ['No', 'Handled by spouse'] };      // the answers that open the boxes under them
  var FNA_ON = { f: 'fna_req', nin: ['Not required', 'No FNA done'] }, SF_ON = { f: 'sf_req', nin: ['Not required'] };      // a quote that is not required has no type or insurer: those boxes go
  var BF_FNA_ON = { f: 'bf_fna_req', nin: ['Not required', 'No FNA done'] }, BF_SF_ON = { f: 'bf_sf_req', nin: ['Not required'] };      // the same for the BrightRock Fractured quotes (no insurer: it is always BrightRock)
  var FNA_REQ = ['Request a quote', 'Not required', 'No FNA done'];
  /* What each BrightRock Fractured quote is based on: a note under its block on Client priorities, and the words the action points use when that quote is asked for. */
  /* 6.7 (F11): the benefit change quote's request is on, and its What to change list's columns (Benefit / need, Change, an optional amount, a note). */
  var CHG_BR_ON = { f: 'bf_chg_req', eq: 'Request a quote' }, CHG_ON = { f: 'chg_req', eq: 'Request a quote' };
  var CHG_BEN = ['Life cover', 'Severe illness', 'Lump sum disability', 'Income protector', 'Household protector', 'Child protector', 'Debt line', 'Death-related income', 'Additional expense', 'Other'];
  var CHG_ACT = ['Add', 'Increase to', 'Increase by', 'Decrease to', 'Decrease by', 'Remove', 'Keep as is'];          // 6.7.2: Decrease to / by (a real meeting wrote two decreases as 'Increase by')
  var CHG_COLS = [{ k: 'ben', l: 'Benefit / need', o: CHG_BEN, free: 1 }, { k: 'chg', l: 'Change', vl: 'Action', o: CHG_ACT }, { k: 'amt', money: 1, l: 'Amount (R, optional)', num: 1 }, { k: 'note', l: 'Note', wide: 1 }];
  var BR_BASIS = { fna: 'BR FNA Quote based on Fact Find', sf: 'BR Shortfall Quote based on BR FNA Quote minus Group Risk', red: 'BR Reduced Quote based on BR Shortfall Quote (if BR Shortfall Quote is applicable)' };
  var NO_GROUP = 'No Group exists for a Shortfall Quote to be compiled. (Group risk through employer, on the Personal & group risk cover page, is No or Not sure.)';

  /* The first block of a priority area: the client's decision (empty until discussed) and the box for the reason or the adviser's instructions. */
  var TITLES = { life: 'Life', biz: 'Business Assurance', ra: 'RA', rgar: 'RGAR', inv: 'Invest', egar: 'EGAR', med: 'Medical Aid', will: 'Will', st: 'Short Term' };
  function HEAD(id) {
    return { pri: id, head: 1, layout: 'g12', fields: [
      { id: 'pr_' + id, l: TITLES[id] + ': client decision', sl: 'Client decision', t: 'sel', o: CAN_THINK[id] ? [PRIORITY, UNSURE, BUDGET, NOT_PRIORITY] : [PRIORITY, NOT_PRIORITY], s: 6 },
      { id: 'pr_' + id + '_cm', l: TITLES[id] + ': comments (the reason, or your instructions)', sl: 'Comments (reason or instructions)', t: 'area', rows: 3, s: 6 },
      { id: 'pr_' + id + '_why', l: TITLES[id] + ': reason it is not a priority', sl: 'Reason', t: 'sel', o: WHY, opt: 1, voice: 1, cond: { f: 'pr_' + id, eq: NOT_PRIORITY }, s: 6 }          // 6.8 (D3): Not a priority asks the reason
    ] };
  }

  function riskCalc(p) {
    return [
      { id: p + '_hh', l: 'Client take-home income (R)', t: 'txt', calc: 'hh', s: 3 },
      { id: p + '_cc', l: 'Minus childcare costs (R)', t: 'txt', calc: 'cc', s: 3 },
      { id: p + '_dr', l: 'Minus debt repayments paid by the client (R)', t: 'txt', calc: 'dr', calcNote: 'dr', s: 3 },
      { id: p + '_need', l: 'Total household income needed (R)', t: 'txt', calc: 'need', s: 3 }
    ];
  }

  /* Dread disease cover starts at the amount given (BrightRock fractured cover, dd: R 500 000.00; standard quote, dds: R 0.00) with a term of WOL (typed over when different); p is the prefix of the ids (dd: fractured cover, dds: standard quote). */
  function dread(p, cover) {
    return [
      { id: p + '_cover', money: 1, l: 'Dread disease cover (R)', t: 'txt', opt: 1, preset: cover, s: 3 },
      { id: p + '_term', l: 'Term', t: 'sel', o: ['WOL', 'Specified Age', 'Other'], opt: 1, preset: 'WOL', s: 3 },
      { id: p + '_termv', l: 'Term value', t: 'txt', opt: 1, s: 3 },
      { id: p + '_aci', l: 'ACI', t: 'sel', o: ['Fixed', 'Age-rated', 'Other'], opt: 1, preset: 'Fixed', s: 3 },
      { id: p + '_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1, s: 3 },
      { id: p + '_abiv', pct: 1, l: 'ABI', t: 'txt', opt: 1, preset: '3%', s: 3 },
      N(p + '_cmt', 'Comments', 1)
    ];
  }
  /* "Request Current Policy Schedule(s)": the last item of each section that holds policies. A tick-box dropdown (t: 'multi', the choices ticked are kept as one text joined with "; ", empty = not asked yet) and, beside it,
     a small box for "Other". The block is always open (it is never locked: a client may mention a policy before it is typed in); group risk has no Astute choice. */
  /* The first choice of each schedule box says what was asked for, in the words of its own area. (Older files held "Requested from client in meeting": store.js changes it to the area's wording when a file is opened.) */
  var PS_CLIENT_OLD = 'Requested from client in meeting', PS_ASTUTE = 'Draw from Astute (with signed LOA)', PS_OTHER = 'Other';
  var PS_CLIENT = { risk: 'Requested Personal Risk Covers in meeting, await client response', grp: 'Requested Group Risk Covers in meeting, await client response', ra: 'Requested Retirement Annuities in meeting, await client response',
    pp: 'Requested Pension and Provident Funds in meeting, await client response', inv: 'Requested Investments in meeting, await client response' };
  /* The choices of a schedule box, in this order: what was asked of the client (the area's own words), Policy Schedules saved in Client File (nothing to chase), Draw from Astute (not for group risk), Other.
     "Client does not need to send through" is no longer a choice (PS_NOSEND): a file that holds it opens with Policy Schedules saved in Client File (store.js). */
  var PS_SAVED = 'Policy Schedules saved in Client File', PS_NOSEND = 'Client does not need to send through', PS_NONE = 'No policy schedules to request';
  /* gate: the Yes/No above (has_risk, has_group, has_ra, has_pp, has_inv). When it says No there is nothing to request: the block greys out under PS_NONE (on screen and in the PDF), the points are left out and the choices are cleared (store.js). */
  function PS(id, group, gate) {
    return { title: 'Request Current Policy Schedule(s)', layout: 'g12', cond: gate, grey: 1, condMsg: PS_NONE, pdfMsg: 1, fields: [
      { id: 'ps_' + id, l: 'Schedule(s) requested', t: 'multi', o: group ? [PS_CLIENT[id], PS_SAVED, PS_OTHER] : [PS_CLIENT[id], PS_SAVED, PS_ASTUTE, PS_OTHER], s: 7 },
      { id: 'ps_' + id + '_ot', l: 'Other schedule arrangement', t: 'txt', opt: 1, voice: 1, cond: { f: 'ps_' + id, has: PS_OTHER }, grey: 1, s: 5 }
    ] };
  }
  var WAIT = ['7 days', '14 days', '1 month', '3 months', 'Other'];
  var MEETING_TYPES = ['Teams Meeting', 'Telephonic Meeting', 'Physical Meeting', 'Other'];
  var APPT_OUTCOMES = ['Completed', 'Did not meet with the client', 'Cancelled by the client', 'Rescheduled'];
  /* 6.8 (the Fact Find life cycle, Paul 19/12): the reason a client says no (Not a priority), the quote kinds of a business card, the insurer of a quote card (BrightRock Fractured is the
     lane of the BrightRock Risk Calculation page; every other choice a standard quote), the purpose and product of an RA quote row, and the kinds of a meeting entry. */
  var WHY = ['Can\u2019t afford', 'Not interested', 'Already in place', 'Cancelling the product', 'Other'];
  var BIZ_QKIND = ['New business', 'Servicing', 'Like-for-like'];
  var BR_FRACT = 'BrightRock Fractured', CARD_INS = [BR_FRACT].concat(INS_STD);
  var RA_PURPOSE = ['Retirement', 'Tax saving', 'Transfer / preservation', 'Other'], RA_PRODUCT = ['Retirement annuity', 'Preservation fund', 'Other'];
  var MTG_KIND = ['Fact Find meeting', 'Follow-up meeting', 'Review meeting', 'Telephone call', 'E-mail', 'Other'];
  var CARD_KINDS = { fna: 'FNA', sf: 'Shortfall', lfl: 'Like-for-like', red: 'Reduced', chg: 'Benefit change' }, CARD_ORDER = ['fna', 'sf', 'lfl', 'red', 'chg'];
  var BIZ_COVERS = { bs: 'Buy & Sell', cl: 'Contingent liability', km: 'Keyman' }, BIZ_ORDER = ['bs', 'cl', 'km'];

  var sections = [
    /* 6.8 (B, Paul 19/12): Meeting info, the first page. One Meeting line (Date = the FIRST meeting of the year: before it, the booked first appointment), the stamps of the meetings held (newest on top,
       worked out from Meeting notes, never typed) and the Follow-up meeting line (the next meeting booked: cleared when its notes arrive). Off screen, kept in the file: the earlier Meetings held and
       Previous appointments lists (they became Meeting notes entries) and the LOA question (now a 1. Paperwork action point). */
    { id: 'mtginfo', title: 'Meeting info', roomy: 1, fit: 1, blocks: [
      { title: 'Meeting', layout: 'g12', fields: [
        { id: 'consent', l: 'Consent to record', vl: 'Consent to record and transcribe', t: 'sel', o: YN, s: 2 },
        { id: 'date', l: 'First meeting completed', t: 'txt', date: 1, cal: 1, opt: 1, s: 3 }          /* retest 11a: empty on a new file (the first appointment booked, or the first meeting, fills it) */,
        { id: 'meet', l: 'Type of meeting', t: 'sel', o: MEETING_TYPES, preset: 'Teams Meeting', s: 3 },
        { id: 'ref', l: 'Referral from', t: 'sel', o: ['D&R Marketing', 'Current client', 'Referral prospect', 'Spouse', 'Other'], s: 2 },
        { id: 'on_call', l: 'Others on the call', t: 'txt', opt: 1, voice: 1, hint: 'e.g. spouse', s: 2 }
      ] },
      { title: 'Meetings held', stamps: 1, notitle: 1 },
      { title: 'Follow-up meeting', layout: 'g12', followup: 1, fields: [
        { id: 'next_appt', l: 'Follow-up meeting (date)', sl: 'Date', t: 'txt', date: 1, cal: 1, hint: 'e.g. 05/11/2026', s: 3 },
        { id: 'next_day', l: 'Follow-up meeting (day)', sl: 'Day', t: 'txt', calc: 'weekday', s: 3 },
        { id: 'next_time', l: 'Follow-up meeting (time)', sl: 'Time', t: 'txt', time: 1, hint: 'e.g. 14:30', s: 3 },
        { id: 'fu_meet', l: 'Follow-up meeting (type)', sl: 'Type', t: 'sel', o: MEETING_TYPES, opt: 1, voice: 1, s: 3 }
      ] },
      { title: 'Kept from earlier forms', hide: 1, cond: { never: 1 }, fields: [
        { id: 'loa', l: 'Can we send you a LOA to sign?', t: 'sel', o: ['Yes', 'No', 'Not now'] }
      ] },
      { list: 'meetings', hide: 1, cond: { never: 1 } },
      { list: 'appts', hide: 1, cond: { never: 1 } }
    ] },

    { id: 'info', title: 'Client info', roomy: 1, fit: 1, blocks: [
      { title: 'Client', layout: 'g12', fields: [
        { id: 'fname', l: 'First name', t: 'txt', s: 3 },
        { id: 'sname', l: 'Surname', t: 'txt', risky: 1, s: 3 },
        { id: 'dob', l: 'Date of birth', t: 'txt', date: 1, risky: 1, hint: 'e.g. 14/03/1986', s: 3 },
        { id: 'age', l: 'Age at date of form', t: 'txt', calc: 'age', s: 3 },
        { id: 'idtype', l: 'ID or passport', t: 'sel', o: ['ID', 'Passport'], preset: 'ID', voice: 1, s: 3 },
        { id: 'idno', l: 'ID / passport number', t: 'txt', risky: 1, len: 1, s: 4 },
        { id: 'gender', l: 'Gender', t: 'sel', o: ['Female', 'Male'], s: 2 },
        { id: 'nat', l: 'Nationality', t: 'sel', o: ['South African', 'Other'], preset: 'South African', voice: 1, s: 3 },
        { id: 'nat_other', l: 'Other', t: 'txt', cond: { f: 'nat', eq: 'Other' }, grey: 1, s: 3 },
        { id: 'tax', l: 'Income tax number', t: 'txt', risky: 1, len: 1, s: 4 }
      ] },
      { title: 'Contact details', layout: 'g12', fields: [
        { id: 'cell', l: 'Personal cell number', t: 'txt', risky: 1, s: 3 },
        { id: 'work_cell', l: 'Work cell number', t: 'txt', risky: 1, none: 'No work cell number', s: 3 },
        { id: 'work', l: 'Work number', t: 'txt', risky: 1, none: 'No work number', s: 3 },
        { id: 'home', l: 'Home number', t: 'txt', risky: 1, none: 'No home number', s: 3 },
        { id: 'pemail', l: 'Personal email', t: 'txt', risky: 1, none: 'No personal email', s: 6 },
        { id: 'wemail', l: 'Work email', t: 'txt', risky: 1, none: 'No work email', s: 6 }
      ] },
      { title: 'Background', layout: 'g12', fields: [
        { id: 'smoker', l: 'Smoker', t: 'sel', o: ['Non-smoker', 'Smoker'], s: 3 },
        { id: 'edu', l: 'Highest education', t: 'sel', o: ['Matric', 'Matric & diploma', '4-year diploma', '3-year degree', 'Postgraduate', 'Other'], s: 3 },
        { id: 'edu_notes', l: 'Qualification details', t: 'area', s: 6 }
      ] },
      { title: 'Public profile (LinkedIn)', fields: [
        { id: 'profile', l: 'Public profile summary', t: 'area', wide: 1, opt: 1, nopdf: 1, lookup: 'client', lookupBtn: 'Search LinkedIn', rows: 3, hint: 'Filled in by itself when the name and employer or occupation are known. Needs the Anthropic key on the laptop; it is not available on the practice page.' }
      ] },
      { fields: [N('n_info')] }
    ] },

    { id: 'occ', title: 'Occupation', blocks: [
      { title: 'Work', fields: [
        { id: 'employed', l: 'Employed', t: 'sel', o: YN },
        { id: 'employer', l: 'Employer', t: 'txt' },
        { id: 'co_does', l: 'What does the company do?', t: 'area', wide: 1, lookup: 'employer' },
        { id: 'bizowner', l: 'Business owner', t: 'sel', o: YN },
        { id: 'occ', l: 'Occupation', t: 'txt' },
        { id: 'ft', l: 'Full time or contract', t: 'sel', o: ['Full time', 'Contract'] },
        { id: 'years', l: 'Years in this occupation', t: 'txt' }
      ] },
      { title: 'Business owner details', cond: BIZ, condMsg: 'These fields appear when Business owner is set to Yes.', fields: [
        { id: 'biz_name', l: 'Business name', t: 'txt' },
        { id: 'biz_struct', l: 'Type of ownership', t: 'sel', o: ['Sole proprietor', 'Partnership', 'Private company (Pty) Ltd', 'Close corporation', 'Trust', 'Other'] },
        { id: 'biz_struct_other', l: 'Other', t: 'txt', cond: { f: 'biz_struct', eq: 'Other' }, grey: 1 },
        { id: 'biz_does', l: 'What does the business do?', t: 'area', wide: 1, lookup: 'biz_name' },
        { id: 'biz_partners', l: 'Has partners or co-owners', t: 'sel', o: YN },
        { id: 'biz_pct', l: 'Your shareholding / interest %', t: 'txt' },
        { id: 'biz_loans', l: 'Business loans / surety signed', t: 'sel', o: ['Yes', 'No', 'Unsure'] },
        { id: 'biz_assur', l: 'Business assurance in place (buy & sell, keyman, contingent liability)', t: 'sel', o: ['Yes', 'No', 'Not sure'] }
      ] },
      { title: 'Existing business assurance policies', cond: HAS_BIZPOL, condMsg: 'Existing business assurance policies appear when Business owner = Yes and Business assurance in place is not No.', list: 'bizpol' },
      { title: 'Partners and shareholders', cond: HAS_PARTNERS, condMsg: 'Partner and shareholder details appear when Business owner = Yes and Has partners = Yes.', list: 'shares' },
      { title: 'Duties split', help: 'The percentages must add up to 100%.', fields: [
        { id: 'd_desk', l: 'Deskbound / office %', t: 'txt' },
        { id: 'd_supo', l: 'Supervising staff in office %', t: 'txt' },
        { id: 'd_trav', l: 'Travelling (not commute) %', t: 'txt' },
        { id: 'd_sups', l: 'Supervising staff on site %', t: 'txt' },
        { id: 'd_light', l: 'Light manual %', t: 'txt' },
        { id: 'd_mod', l: 'Moderate manual %', t: 'txt' },
        { id: 'd_heavy', l: 'Heavy manual %', t: 'txt' },
        { id: 'd_tot', l: 'Total (must be 100%)', t: 'txt', calc: 'd_tot' },
        { id: 'd_desc', l: 'Brief description of duties', t: 'area', wide: 1 }
      ] },
      { fields: [N('n_occ')] }
    ] },

    { id: 'income', roomy: 1, title: 'Income & household', blocks: [
      { fields: [
        { id: 'gross', money: 1, l: 'Gross monthly income (R)', t: 'txt', risky: 1 },
        { id: 'dnet', l: 'Direct Net Income (R p.m.)', t: 'txt', calc: 'dnet', link: ['Check on TaxTim', 'https://www.taxtim.com/za/calculators/income-tax'] },
        { id: 'net', money: 1, l: 'Take-home net income (R p.m.)', t: 'txt', risky: 1 },
        { id: 'rent', money: 1, l: 'Rental Income', t: 'txt', opt: 1, voice: 1 },
        { id: 'spmaint', money: 1, l: 'Spousal Maintenance', t: 'txt', opt: 1, voice: 1, cond: { f: 'marital', nin: NOT_DIVORCED }, grey: 1 },
        { id: 'maint', money: 1, l: 'Child Maintenance', t: 'txt', opt: 1, voice: 1, cond: { f: 'marital', nin: NO_CHILD_MAINT }, grey: 1 },
        { id: 'spinc', money: 1, l: 'Spouse\u2019s income (earlier form)', t: 'txt', opt: 1, legacy: 1, cond: { f: 'spinc', nin: [''] } },      // the old Spousal Income box (what a current spouse earns): kept so an old file is never misread, shown only while it holds an answer, never filled by voice
        { id: 'tinc', l: 'Total Income', t: 'txt', calc: 'tinc' },
        { id: 'exp', money: 1, l: 'Monthly expenses / budget (R)', t: 'txt', risky: 1 },
        { id: 'disp', l: 'Disposable income (R)', t: 'txt', calc: 'disp' },
        { id: 'marital', l: 'Marital status', t: 'sel', o: ['Single', 'Married in community of property', 'Married out of community (with accrual)', 'Married out of community (no accrual)', 'Customary marriage', 'Civil union', 'Life partner', 'Divorced', 'Widowed'] },
        { id: 'marr_date', l: 'Date of marriage', t: 'txt', date: 1, cal: 1, hint: 'e.g. 14/03/2010', cond: { f: 'marital', in: MARRIED } }
      ], help: 'Direct Net Income is gross income less PAYE and UIF, calculated from the SARS tables. It matches TaxTim\'s "Take-home pay" for a client under 65 with no pension contribution and no medical aid credits. Take-home net income is what the employer actually pays after all deductions.' },
      { title: 'Spouse / partner', cond: SPOUSE, condMsg: 'Spouse details are not needed for this marital status.', fields: [
        { id: 'sp_name', l: 'Spouse / partner name', t: 'txt', risky: 1 },
        { id: 'sp_tel', l: 'Spouse telephone number', t: 'txt', risky: 1 },
        { id: 'sp_occ', l: 'Spouse occupation', t: 'txt' }
      ] },
      { fields: [N('n_income')] }
    ] },

    { id: 'debts', title: 'Debts', blocks: [{ fields: [{ id: 'has_debts', l: 'Has debts', t: 'sel', o: YN }] }, { list: 'debts', help: 'In the BrightRock calculation only the debts the client pays (Payer: Client, or not set) come off the take-home income. Debts paid by the spouse, jointly, by the business or by an ex-spouse or partner are left out.', cond: HAS_DEBTS, grey: 1, condMsg: 'No debts, so there is nothing to record.' }, { cond: HAS_DEBTS, endline: 'debts_end', fields: [{ id: 'debts_end', l: 'No more debts', t: 'txt', opt: 1, line: 1, cond: { f: 'debts_end', nin: [''] } }] }, { fields: [N('n_debts')] }] },

    { id: 'kids', title: 'Children', blocks: [{ fields: [{ id: 'has_kids', l: 'Has children', t: 'sel', o: YN }] }, { list: 'kids', help: 'Childcare (R p.m.) is whatever amount is agreed on the call for each child (crèche, aftercare, nanny, day mother and the like). It comes off the take-home income in the BrightRock calculation.', cond: HAS_KIDS, grey: 1, condMsg: 'No children, so there is nobody to record.' }, { fields: [N('n_kids')] }] },

    { id: 'cover', title: 'Personal & group risk cover', blocks: [
      { title: 'Personal risk cover', fields: [
        { id: 'has_risk', l: 'Has personal risk cover', t: 'sel', o: YN },
        { id: 'joint', l: 'Joint life with spouse', t: 'sel', o: YN, cond: { all: [HAS_RISK, SPOUSE] }, grey: 1 }
      ] },
      { title: 'Existing personal risk policies', list: 'risk', cond: HAS_RISK, grey: 1, condMsg: 'No personal risk cover is in place, so there are no policies to record.' },
      PS('risk', false, HAS_RISK),
      { title: 'Group risk cover', fields: [
        { id: 'has_group', l: 'Group risk through employer', t: 'sel', o: ['Yes', 'No', 'Not sure'] }
      ] },
      { title: 'Existing group risk policies', list: 'grp', cond: HAS_GROUP, grey: 1, condMsg: 'No group risk cover is in place (Group risk through employer is No or Not sure), so there are no policies to record.' },
      PS('grp', true, { f: 'has_group', nin: ['No'] }),
      { fields: [N('n_cover')] }
    ] },

    { id: 'retire', title: 'Retirement funding', blocks: [
      { title: 'Retirement annuities', fields: [{ id: 'has_ra', l: 'Has retirement annuities', t: 'sel', o: YN }] },
      { title: 'Existing retirement annuities', list: 'ret_ra', cond: HAS_RA, grey: 1, condMsg: 'No retirement annuity is in place, so there is none to record.' },
      PS('ra', false, HAS_RA),
      { title: 'Pension and provident funds', fields: [{ id: 'has_pp', l: 'Has pension or provident funds', t: 'sel', o: YN }] },
      { title: 'Existing pension and provident funds', list: 'ret_pp', cond: HAS_PP, grey: 1, condMsg: 'No pension or provident fund is in place, so there is none to record.' },
      PS('pp', false, HAS_PP),
      { fields: [N('n_retire')] }
    ] },

    { id: 'inv', title: 'Investments', blocks: [
      { fields: [{ id: 'has_inv', l: 'Has investments', t: 'sel', o: YN }] },
      { list: 'inv', cond: HAS_INV, grey: 1, condMsg: 'No investments are in place, so there are none to record.' },
      PS('inv', false, HAS_INV),
      { fields: [N('n_inv')] }
    ] },

    /* Medical, will & short-term: the same boxes and the same four notes boxes, laid out in rows (half: two blocks side by side). */
    { id: 'other', title: 'Medical, will & short-term', blocks: [
      { title: 'Medical aid', half: 1, layout: 'g12', fields: [
        { id: 'ma', l: 'Medical aid', t: 'sel', o: ['Medical aid', 'Hospital plan', 'None'], s: 6 },
        { id: 'ma_prov', l: 'Medical aid provider', t: 'sel', free: 1, o: MED_SCHEMES, cond: MA_ON, grey: 1, s: 6 },
        { id: 'ma_plan', l: 'Plan', t: 'txt', risky: 1, cond: MA_ON, grey: 1, s: 6 },
        { id: 'ma_broker', l: 'Broker on record', vl: 'Medical aid broker on record', t: 'sel', o: BROKER, preset: DEFAULT_BROKER, voice: 1, cond: MA_ON, grey: 1, s: 6 },
        N('n_ma', 'Notes', 2)
      ] },
      { title: 'Gap cover', half: 1, layout: 'g12', fields: [
        { id: 'gap', l: 'Gap cover', t: 'sel', o: ['Yes', 'No', 'Not sure'], cond: MA_ON, grey: 1, s: 6 },                     // 4.6: there is no gap cover without a medical aid: greyed while Medical aid is None
        { id: 'gap_prov', l: 'Gap cover provider', t: 'sel', free: 1, o: GAP_PROVIDERS, cond: { all: [MA_ON, GAP_ON] }, grey: 1, s: 6 },
        { id: 'gap_broker', l: 'Broker on record', vl: 'Gap cover broker on record', t: 'sel', o: BROKER, preset: DEFAULT_BROKER, voice: 1, cond: { all: [MA_ON, GAP_ON] }, grey: 1, s: 6 },
        N('n_gap', 'Notes', 2)
      ] },
      { title: 'Will', layout: 'g12', fields: [
        { id: 'will', l: 'Has a will', t: 'sel', o: YN, s: 4 },
        { id: 'will_up', l: 'Will is up to date', t: 'sel', o: YN, cond: WILL_ON, grey: 1, s: 4 },
        { id: 'will_where', l: 'Held with', t: 'sel', o: ['Capital Legacy', 'Other provider'], cond: WILL_ON, grey: 1, s: 4 },
        { id: 'will_where_other', l: 'Other', t: 'txt', cond: { all: [WILL_ON, { f: 'will_where', eq: 'Other provider' }] }, grey: 1, s: 4 },
        { id: 'will_broker', l: 'Broker on record', vl: 'Will broker on record', t: 'sel', o: BROKER, preset: DEFAULT_BROKER, voice: 1, cond: WILL_ON, grey: 1, s: 4 },
        { id: 'will_date', l: 'Last updated', t: 'txt', date: 1, cond: WILL_ON, grey: 1, s: 4 },
        N('n_will', 'Notes', 2)
      ] },
      /* 6.6 (Paul 09/12 12:38): the block moved from Personal & group risk cover to Medical, will & short-term, beside the Will; same ids, values kept. 6.4 (Paul's GO 08/12 11:29, option A): a Capital Legacy (estate protection) plan is its OWN block, never a row of the personal risk list; its figures enter no risk total, no income or expense sum, no Priority, no quote request and no BrightRock calculation */
      { title: 'Estate protection (Capital Legacy)', layout: 'g12', legacy: 1, fields: [
        { id: 'has_legacy', l: 'Has a legacy protection plan', t: 'sel', o: YNS, s: 4 },
        { id: 'leg_prov', l: 'Provider', t: 'txt', preset: 'Capital Legacy', cond: HAS_LEGACY, s: 4 },
        { id: 'leg_no', l: 'Plan number', t: 'txt', cond: HAS_LEGACY, s: 4 },
        { id: 'leg_prod', l: 'Product', t: 'txt', hint: 'e.g. Platinum Legacy Protection Plan', cond: HAS_LEGACY, s: 4 },
        { id: 'leg_start', l: 'Start date', t: 'txt', date: 1, cal: 1, cond: HAS_LEGACY, s: 4 },
        { id: 'leg_prem', money: 1, l: 'Monthly premium (R p.m.)', t: 'txt', cond: HAS_LEGACY, s: 4 },
        { id: 'leg_val', money: 1, l: 'Plan value (R)', t: 'txt', opt: 1, cond: HAS_LEGACY, s: 4 },
        { id: 'leg_broker', l: 'Broker on record', vl: 'Legacy plan broker on record', t: 'sel', o: BROKER, preset: DEFAULT_BROKER, voice: 1, cond: HAS_LEGACY, s: 4 },
        N('n_legacy', 'Notes', 2)
      ] },
      { title: 'Short-term insurance', layout: 'g12', fields: [
        { id: 'sti', l: 'Has short-term insurance', t: 'sel', o: ['Yes', 'No', 'Handled by spouse'], s: 3 },
        { id: 'sti_broker', l: 'Broker on record', vl: 'Short-term broker on record', t: 'sel', o: STI_BROKER, keepOld: 1, preset: DEFAULT_BROKER, voice: 1, cond: STI_ON, grey: 1, s: 3 },
        { id: 'sti_car', l: 'Car', t: 'sel', o: YN, cond: STI_ON, grey: 1, s: 3 },
        { id: 'sti_house', l: 'Household contents', t: 'sel', o: YN, cond: STI_ON, grey: 1, s: 3 },
        { id: 'sti_struct', l: 'Structural', t: 'sel', o: YN, cond: STI_ON, grey: 1, s: 3 },
        { id: 'sti_personal', l: 'Total personal spend (R)', t: 'txt', money: 1, cond: STI_ON, grey: 1, s: 3 },
        { id: 'sti_biz', l: 'Business', t: 'sel', o: YN, cond: { all: [STI_ON, BIZ] }, grey: 1, s: 3 },
        { id: 'sti_biz_spend', l: 'Total business spend (R)', t: 'txt', money: 1, cond: { all: [STI_ON, BIZ, { f: 'sti_biz', eq: 'Yes' }] }, grey: 1, s: 3 },
        N('n_sti', 'Notes', 2)
      ] }
    ] },


    { id: 'health', roomy: 1, title: 'Health', blocks: [
      { fields: [
        { id: 'h_gen', l: 'General health good', t: 'sel', o: YN },
        { id: 'h_dia', l: 'High blood sugar', t: 'sel', o: YN },
        { id: 'h_chol', l: 'High cholesterol', t: 'sel', o: YN },
        { id: 'h_bp', l: 'High blood pressure', t: 'sel', o: YN },
        { id: 'h_bmi', l: 'High BMI', t: 'sel', o: YN },
        { id: 'h_oth', l: 'Other health issues', t: 'sel', o: YN },
        N('h_notes', 'Health notes')
      ] }
    ] },

    /* Client priorities identified: what is recommended to the client, area by area. Each area has a decision (priority, or not a priority), a box for the reason or instructions,
       a short summary of what the client has now (written from the rest of the form, see summary.js) and the quotes and referrals that belong to it. The earlier advisor pages are merged in here. */
    { id: 'prio', adv: 1, title: 'Client priorities and quotes needed', intro: 'What the client decides, area by area, and what we need to quote or refer. A priority turns the area green, not a priority red, and "not sure" or "check the budget" yellow.', blocks: [
      { prioStrip: 1 },          // 6.8 (D1): one strip of chips, an area each, in its colour (the Priorities to be Focused on box below is kept in the file, off screen)
      { title: 'Priorities to be Focused on', focus: 1, hide: 1, cond: { never: 1 }, fields: [{ id: 'focus', l: 'What is needed for each green priority', t: 'area', wide: 1, opt: 1, nonotes: 1, heads: 'focus', rows: 10 }] },
      HEAD('life'),
      /* The two kinds of quote, side by side: BrightRock Fractured (built on the BrightRock Risk Calculation page, so BrightRock is the only insurer) and Standard (any insurer, BrightRock too). Each has the same three rows,
         FNA, Shortfall and Reduced. lane / row place a block in that grid; vl is the label voice and Claude use, so the two kinds of the same quote are told apart. */
      { pri: 'life', lane: 'br', row: 'fna', title: 'FNA quote', note: BR_BASIS.fna, layout: 'g12', fields: [
        { id: 'bf_fna_req', l: 'FNA quote', vl: 'BrightRock Fractured FNA quote', t: 'sel', o: FNA_REQ, s: 6 },
        { id: 'bf_fna_type', l: 'Type of quote', vl: 'BrightRock Fractured FNA type of quote', t: 'sel', o: QTYPE, cond: BF_FNA_ON, s: 6 },
        { id: 'bf_fna_pol', l: 'Policy or CP number', vl: 'BrightRock Fractured FNA policy or CP number', t: 'txt', opt: 1, voice: 1, cond: BF_FNA_ON, s: 12 }
      ] },
      { pri: 'life', lane: 'std', row: 'fna', title: 'FNA quote', layout: 'g12', fields: [
        { id: 'fna_req', l: 'FNA quote', vl: 'Standard FNA quote', t: 'sel', o: FNA_REQ, s: 6 },
        { id: 'fna_type', l: 'Type of quote', vl: 'Standard FNA type of quote', t: 'sel', o: QTYPE, cond: FNA_ON, s: 6 },
        { id: 'fna_ins', l: 'Insurer(s)', vl: 'Standard FNA insurers', t: 'multi', multi: 'ins', o: INS_STD, nona: 1, cond: FNA_ON, s: 12 },
        { id: 'fna_pol', l: 'Policy or CP number', vl: 'Standard FNA policy or CP number', t: 'txt', opt: 1, voice: 1, cond: FNA_ON, s: 12 }
      ] },
      { pri: 'life', lane: 'br', row: 'sf', title: 'Shortfall quote', note: BR_BASIS.sf, cond: HAS_GROUP, condMsg: NO_GROUP, pdfMsg: 1, layout: 'g12', fields: [
        { id: 'bf_sf_req', l: 'Shortfall quote', vl: 'BrightRock Fractured shortfall quote', t: 'sel', o: REQ, s: 6 },
        { id: 'bf_sf_type', l: 'Type of quote', vl: 'BrightRock Fractured shortfall type of quote', t: 'sel', o: QTYPE, cond: BF_SF_ON, s: 6 },
        { id: 'bf_sf_pol', l: 'Policy or CP number', vl: 'BrightRock Fractured shortfall policy or CP number', t: 'txt', opt: 1, voice: 1, cond: BF_SF_ON, s: 12 }
      ] },
      { pri: 'life', lane: 'std', row: 'sf', title: 'Shortfall quote', cond: HAS_GROUP, condMsg: NO_GROUP, layout: 'g12', fields: [
        { id: 'sf_req', l: 'Shortfall quote', vl: 'Standard shortfall quote', t: 'sel', o: REQ, s: 6 },
        { id: 'sf_type', l: 'Type of quote', vl: 'Standard shortfall type of quote', t: 'sel', o: QTYPE, cond: SF_ON, s: 6 },
        { id: 'sf_ins', l: 'Insurer(s)', vl: 'Standard shortfall insurers', t: 'multi', multi: 'ins', o: INS_STD, nona: 1, cond: SF_ON, s: 12 },
        { id: 'sf_pol', l: 'Policy or CP number', vl: 'Standard shortfall policy or CP number', t: 'txt', opt: 1, voice: 1, cond: SF_ON, s: 12 }
      ] },
      /* 5.9 (Paul, 13:22; option A chosen 13:52): a like-for-like quote matches the client's current policy schedule (the cover as it stands now). */
      { pri: 'life', lane: 'br', row: 'lfl', title: 'Like-for-like quote', note: 'BR Like-for-like Quote based on the current policy schedule', layout: 'g12', fields: [
        { id: 'bf_lfl_req', l: 'Like-for-like quote', vl: 'BrightRock Fractured like-for-like quote', t: 'sel', o: REQ, s: 6 },
        { id: 'bf_lfl_type', l: 'Type of quote', vl: 'BrightRock Fractured like-for-like type of quote', t: 'sel', o: QTYPE, cond: { f: 'bf_lfl_req', eq: 'Request a quote' }, s: 6 },
        { id: 'bf_lfl_pol', l: 'Policy or CP number', vl: 'BrightRock Fractured like-for-like policy or CP number', t: 'txt', opt: 1, voice: 1, cond: { f: 'bf_lfl_req', eq: 'Request a quote' }, s: 12 }
      ] },
      { pri: 'life', lane: 'std', row: 'lfl', title: 'Like-for-like quote', layout: 'g12', fields: [
        { id: 'lfl_req', l: 'Like-for-like quote', vl: 'Standard like-for-like quote', t: 'sel', o: REQ, s: 6 },
        { id: 'lfl_type', l: 'Type of quote', vl: 'Standard like-for-like type of quote', t: 'sel', o: QTYPE, cond: { f: 'lfl_req', eq: 'Request a quote' }, s: 6 },
        { id: 'lfl_ins', l: 'Insurer(s)', vl: 'Standard like-for-like insurers', t: 'multi', multi: 'ins', o: INS_STD, nona: 1, cond: { f: 'lfl_req', eq: 'Request a quote' }, s: 12 },
        { id: 'lfl_pol', l: 'Policy or CP number', vl: 'Standard like-for-like policy or CP number', t: 'txt', opt: 1, voice: 1, cond: { f: 'lfl_req', eq: 'Request a quote' }, s: 12 }
      ] },
      { pri: 'life', lane: 'br', row: 'red', title: 'Reduced quotes', note: BR_BASIS.red, list: 'bfred' },
      { pri: 'life', lane: 'std', row: 'red', title: 'Reduced quotes', list: 'redq' },
      /* 6.7 (F11, Paul 14/12): a benefit-led quote. The client asks to change named benefits (add one, raise one, keep the rest as they are), not for a monthly amount: so no amount is asked and it is never a
         reduced quote. Each request has its own What to change list (bfchg / chgq). On a current policy it is a Servicing quote on that policy; otherwise a New Business quote. */
      { pri: 'life', lane: 'br', row: 'chg', title: 'Benefit change quote', note: 'BR quote that changes named benefits (no monthly amount): list what to change below', layout: 'g12', fields: [
        { id: 'bf_chg_req', l: 'Benefit change quote', vl: 'BrightRock benefit change quote', t: 'sel', o: REQ, s: 6 },
        { id: 'bf_chg_type', l: 'Type of quote', vl: 'BrightRock benefit change type of quote', t: 'sel', o: QTYPE, cond: CHG_BR_ON, s: 6 },
        { id: 'bf_chg_pol', l: 'Policy or CP number', vl: 'BrightRock benefit change policy or CP number', t: 'txt', opt: 1, voice: 1, cond: CHG_BR_ON, s: 12 },
        { id: 'bf_chg_what', l: 'What to change', vl: 'BrightRock benefit change: what to change', t: 'area', nonotes: 1, rows: 4, opt: 1, voice: 1, cond: CHG_BR_ON, s: 12 }
      ], list: 'bfchg', listCond: { never: 1 } },          // 6.8 (D5): What to change is four lines of text; the earlier list is kept in the file, off screen (store.js turns its rows into text)
      { pri: 'life', lane: 'std', row: 'chg', title: 'Benefit change quote', layout: 'g12', fields: [
        { id: 'chg_req', l: 'Benefit change quote', vl: 'Standard benefit change quote', t: 'sel', o: REQ, s: 6 },
        { id: 'chg_type', l: 'Type of quote', vl: 'Standard benefit change type of quote', t: 'sel', o: QTYPE, cond: CHG_ON, s: 6 },
        { id: 'chg_ins', l: 'Insurer', vl: 'Standard benefit change insurer', t: 'sel', o: INS_STD, opt: 1, cond: CHG_ON, s: 6 },
        { id: 'chg_pol', l: 'Policy or CP number', vl: 'Standard benefit change policy or CP number', t: 'txt', opt: 1, voice: 1, cond: CHG_ON, s: 6 },
        { id: 'chg_what', l: 'What to change', vl: 'Standard benefit change: what to change', t: 'area', nonotes: 1, rows: 4, opt: 1, voice: 1, cond: CHG_ON, s: 12 }
      ], list: 'chgq', listCond: { never: 1 } },
      /* What to ask for in a standard quote (it used to be the second half of the Risk Calculation page): shown as one table, a row for each cover (sqd groups the four blocks). */
      { pri: 'life', sqd: 'lc', sq: { name: 'Life cover', amt: 'lc_sa', term: ['lc_term', 'lc_termv'], aci: ['lc_aci', 'lc_aciv'], abi: 'lc_abiv', cmt: 'lc_cmt' }, title: 'Life cover: standard', fields: [
        { id: 'lc_sa', money: 1, l: 'Sum assured (R)', t: 'txt', opt: 1 },
        { id: 'lc_term', l: 'Term', t: 'sel', o: ['WOL', 'Fixed term', 'Other'], opt: 1 },
        { id: 'lc_termv', l: 'Term value', t: 'txt', opt: 1 },
        { id: 'lc_aci', l: 'ACI', t: 'sel', o: ACI, opt: 1 },
        { id: 'lc_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1 },
        { id: 'lc_abiv', pct: 1, l: 'ABI', t: 'txt', opt: 1 },
        N('lc_cmt', 'Comments')
      ] },
      { pri: 'life', sqd: 'pd', sq: { name: 'Permanent disability', amt: 'pd_sa', term: ['pd_term', 'pd_termv'], aci: ['pd_aci', 'pd_aciv'], abi: 'pd_abiv', cmt: 'pd_cmt' }, title: 'Permanent disability: standard', fields: [
        { id: 'pd_sa', money: 1, l: 'Sum assured (R)', t: 'txt', opt: 1 },
        { id: 'pd_term', l: 'Term', t: 'sel', o: ['To age 65', 'To age 70', 'Fixed term', 'Other'], opt: 1 },
        { id: 'pd_termv', l: 'Term value', t: 'txt', opt: 1 },
        { id: 'pd_aci', l: 'ACI', t: 'sel', o: ACI, opt: 1 },
        { id: 'pd_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1 },
        { id: 'pd_abiv', pct: 1, l: 'ABI', t: 'txt', opt: 1 },
        N('pd_cmt', 'Comments')
      ] },
      { pri: 'life', sqd: 'ip', sq: { name: 'Income protection / sickness benefit', amt: 'ips_amt', term: ['ips_age'], aci: ['ips_aci', 'ips_aciv'], abi: 'ips_abiv', wait: 'ips_wait', cmt: 'ips_cmt' }, title: 'Income protection / sickness benefit: standard', fields: [
        { id: 'ips_age', l: 'Income protection age', t: 'sel', o: ['65', '70'], opt: 1, preset: '65' },
        { id: 'ips_amt', money: 1, l: 'Insured amount (R p.m.)', t: 'txt', opt: 1 },
        { id: 'ips_wait', l: 'Waiting period', t: 'sel', o: WAIT, opt: 1 },
        { id: 'ips_aci', l: 'ACI', t: 'sel', o: ['Fixed', 'Age-rated', 'Other'], opt: 1, preset: 'Fixed' },
        { id: 'ips_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1 },
        { id: 'ips_abiv', pct: 1, l: 'ABI', t: 'txt', opt: 1, preset: '5%' },
        N('ips_cmt', 'Comments')
      ] },
      { pri: 'life', sqd: 'dd', sq: { name: 'Dread disease', amt: 'dds_cover', term: ['dds_term', 'dds_termv'], aci: ['dds_aci', 'dds_aciv'], abi: 'dds_abiv', cmt: 'dds_cmt' }, title: 'Dread disease: standard', fields: dread('dds', 'R 0.00') },
      { pri: 'life', fields: [{ id: 'pref_spend', money: 1, l: 'Preferred monthly spend (R)', t: 'txt', opt: 1, voice: 1 }] },
      /* 5.9 (Paul, 1 December): Business assurance is a priority area of its own, number 2, right after Personal Risk Covers: the client decides it like the others, and it has its own group in the action points. */
      Object.assign(HEAD('biz'), { cond: BIZ_AREA, grey: 1, nomsg: 1 }),          // review of the finished build: the decision is there only for a business owner, like the area
      { pri: 'biz', cond: HAS_PARTNERS, grey: 1, nomsg: 1, title: 'Buy & Sell', help: 'Partner names, ID numbers, cell numbers and shareholding % come from the Partners and shareholders list on the Occupation page.', fields: [
        { id: 'bs_req', l: 'Buy & Sell quote', t: 'sel', o: REQ },
        { id: 'bs_qkind', l: 'Buy & Sell: kind of quote', sl: 'Quote', t: 'sel', o: BIZ_QKIND, opt: 1, voice: 1, cond: { f: 'bs_req', eq: 'Request a quote' } },          // 6.8 (D6)
        { id: 'bs_ins', l: 'Insurer', t: 'sel', free: 1, o: INS },
        { id: 'bs_pol', l: 'Buy & Sell: policy or CP number', sl: 'Policy or CP number', t: 'txt', opt: 1, voice: 1, cond: { f: 'bs_req', eq: 'Request a quote' } },
        { id: 'bs_value', money: 1, l: 'Agreed cover value (R)', t: 'txt' },
        { id: 'bs_basis', l: 'Basis of value', t: 'sel', o: ['Formal valuation', 'Shareholders agreement', 'Agreed between parties'] },
        { id: 'bs_own', l: 'Partner completes own Fact Find', t: 'sel', o: YN }
      ] },
      { pri: 'biz', cond: BIZ_AREA, grey: 1, nomsg: 1, title: 'Contingent liability', fields: [
        { id: 'cl_req', l: 'Contingent liability quote', t: 'sel', o: REQ },
        { id: 'cl_qkind', l: 'Contingent liability: kind of quote', sl: 'Quote', t: 'sel', o: BIZ_QKIND, opt: 1, voice: 1, cond: { f: 'cl_req', eq: 'Request a quote' } },
        { id: 'cl_ins', l: 'Contingent liability: insurer', sl: 'Insurer', t: 'sel', free: 1, o: INS, opt: 1, voice: 1, cond: { f: 'cl_req', eq: 'Request a quote' } },
        { id: 'cl_pol', l: 'Contingent liability: policy or CP number', sl: 'Policy or CP number', t: 'txt', opt: 1, voice: 1, cond: { f: 'cl_req', eq: 'Request a quote' } },
        { id: 'cl_lender', l: 'Lender / credit provider', t: 'txt' },
        { id: 'cl_bal', money: 1, l: 'Loan account balance (R)', t: 'txt' },
        { id: 'cl_life', l: 'Life to be insured', t: 'txt' }
      ] },
      { pri: 'biz', cond: BIZ_AREA, grey: 1, nomsg: 1, title: 'Keyman', fields: [
        { id: 'km_req', l: 'Keyman quote', t: 'sel', o: REQ },
        { id: 'km_qkind', l: 'Keyman: kind of quote', sl: 'Quote', t: 'sel', o: BIZ_QKIND, opt: 1, voice: 1, cond: { f: 'km_req', eq: 'Request a quote' } },
        { id: 'km_ins', l: 'Keyman: insurer', sl: 'Insurer', t: 'sel', free: 1, o: INS, opt: 1, voice: 1, cond: { f: 'km_req', eq: 'Request a quote' } },
        { id: 'km_pol', l: 'Keyman: policy or CP number', sl: 'Policy or CP number', t: 'txt', opt: 1, voice: 1, cond: { f: 'km_req', eq: 'Request a quote' } },
        { id: 'km_name', l: 'Keyman name', t: 'txt' },
        { id: 'km_role', l: 'Keyman role', t: 'txt' },
        { id: 'km_amt', money: 1, l: 'Cover amount (R)', t: 'txt' },
        { id: 'km_basis', l: 'Basis of cover amount', t: 'sel', o: ['Multiple of salary', 'Profit contribution', 'Replacement cost', 'Other'] }
      ] },
      HEAD('ra'),
      { pri: 'ra', title: 'Retirement annuity quotes', list: 'raq' },
      HEAD('rgar'),
      { pri: 'rgar', title: 'Retirement goal analysis (RGAR)', help: 'To generate the RGAR report you need the client\'s current or paid-up retirement annuities, pension and/or provident fund(s), and proof of income where there is a pension and/or provident fund.', layout: 'g12', fields: [
        { id: 'rgar_req', l: 'RGAR', t: 'sel', o: ['Request an RGAR', 'Not required'], s: 4 },
        { id: 'ret_age', l: 'When does the client want to retire? (age)', t: 'sel', o: ['50', '55', '60', '65', '70'], s: 4 },
        { id: 'ret_net', money: 1, l: 'Income wanted at retirement, today\'s terms (R p.m., net)', t: 'txt', s: 4 }
      ] },
      HEAD('inv'),
      { pri: 'inv', title: 'Investment quotes', list: 'invq' },
      HEAD('egar'),
      { pri: 'egar', title: 'Education goal analysis (EGAR)', fields: [{ id: 'egar_req', l: 'EGAR', t: 'sel', o: ['Request an EGAR', 'Not required'] }] },
      HEAD('med'),
      { pri: 'med', title: 'Referral', fields: [
        { id: 'ref_med', l: 'Medical & gap (Valerie)', t: 'sel', o: ['Valerie to contact for medical aid', 'Valerie to contact for gap cover', 'Valerie to contact for both', 'Not required'] }
      ] },
      HEAD('will'),
      { pri: 'will', title: 'Referral', fields: [
        { id: 'ref_will', l: 'Will (Capital Legacy)', t: 'sel', o: ['Capital Legacy to contact client', 'Not required'] }
      ] },
      HEAD('st'),
      { pri: 'st', title: 'Referral', fields: [
        { id: 'ref_sti', l: 'Short-term (Cameron)', t: 'sel', o: ['Cameron to contact client', 'Not required', 'Already with Cameron (broker on record)'] }          // 6.7 (F14, Paul 14/12): Cameron already the broker on record: no referral

      ] },
      { fields: [N('n_prio')] }
    ] },

    /* BrightRock Risk Calculation: always on its own page in the list (not tied to the Life area or to what cover the client has now). It is only how a BrightRock Fractured quote is built (the needs the cover is made from);
       the standard quotes of every other insurer are asked for on Client priorities and quotes needed. Income protection also splits the insured amount into the instalment protector, one box for each debt on the Debts page, and household needs. */
    { id: 'calc', adv: 1, title: 'BrightRock Risk Calculation', intro: 'How a BrightRock Fractured quote is built. This page is for BrightRock only: standard quotes (every other insurer, and BrightRock standard) are asked for, and described, on Client priorities and quotes needed.', blocks: [
      { strip: 'br' },
      /* The client's BrightRock policy in force (3.9), from the policy schedule in the client's file (BR Cover Summary, "Definition sets and policy structure"): BrightRock is needs-based and gives one figure for the whole policy,
         the Yearly premium increase, which is the ACI of all four benefits; and the policy's SEVERE ILLNESS cover (6.7.1, Paul 15/12: never the Cover Summary's "That you can recover from" column, which is the income protector), summed over the needs; R 0.00 there counts as empty. Typed here, or written by a skill that reads the schedule.
         Shown only when the existing personal risk policies hold a BrightRock policy. The ACI value of each fractured quote below follows it (store.brFollow); the ABI never does; the Dread cover quoted is the greater of
         R 500 000.00 and this. */
      { title: 'Current BrightRock policy (from the policy schedule)', layout: 'g12', hide: 1, cond: { never: 1 },          // 6.7 (F16, Paul 14/12): no longer shown on the page or the PDF; the two boxes stay in the file (the review skill and the Studio write them) and their figures show in the boxes below (store.brFollow)

        help: 'Type these from the client\'s BrightRock policy schedule (BR Cover Summary). The Yearly premium increase is the ACI of every BrightRock Fractured quote below (the ABI is never filled from it). The Dread disease cover quoted is the greater of R 500 000.00 and the severe illness cover on the policy (added up over the needs; R 0.00 counts as none).', fields: [
        { id: 'br_aci', pct: 1, l: 'Yearly premium increase on the policy (the ACI)', t: 'txt', opt: 1, s: 6 },
        { id: 'br_dd_cover', money: 1, l: 'Severe illness on the BrightRock policy (R)', t: 'txt', opt: 1, s: 6 }
      ] },
      { title: 'Life cover: fractured cover', layout: 'g12', fields: riskCalc('lc').concat([
        { id: 'lc_f_aci', l: 'ACI', t: 'sel', o: ACI, opt: 1, preset: 'Fixed', s: 3 },
        { id: 'lc_f_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1, s: 3 },
        { id: 'lc_wol', pct: 1, l: 'Life cover (WOL) ABI', t: 'txt', opt: 1, preset: '3%', s: 3 },
        { id: 'lc_ccabi', pct: 1, l: 'Childcare ABI', t: 'txt', opt: 1, preset: '5%', s: 3 }
      ]) },
      /* Lump Sum Disability (it used to be called Permanent disability, and shared the Life cover's household figures): its own four calculation boxes, the same sums as the Life cover (the ids pd_hh, pd_cc, pd_dr, pd_need),
         then ACI, ACI value, Household needs ABI (5%; there is no Life cover (WOL) ABI here) and Childcare ABI. */
      { title: 'Lump Sum Disability: fractured cover', layout: 'g12', fields: riskCalc('pd').concat([
        { id: 'pd_f_aci', l: 'ACI', t: 'sel', o: ACI, opt: 1, preset: 'Fixed', s: 3 },
        { id: 'pd_f_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1, s: 3 },
        { id: 'pd_hhabi', pct: 1, l: 'Household needs ABI', t: 'txt', opt: 1, preset: '5%', s: 3 },
        { id: 'pd_ccabi', pct: 1, l: 'Childcare ABI', t: 'txt', opt: 1, preset: '5%', s: 3 }
      ]) },
      { title: 'Income protection / sickness benefit: fractured cover', protector: 1, layout: 'g12', fields: [
        { id: 'ip_age', l: 'Income protection age', t: 'sel', o: ['65', '70'], opt: 1, preset: '65' },
        { id: 'ip_amt', l: 'Insured amount (R p.m.)', t: 'txt', calc: 'ip_amt' },
        { id: 'ip_hh', l: 'Household needs (R p.m.)', t: 'txt', calc: 'ip_hh' },
        { id: 'ip_wait', l: 'Waiting period', t: 'sel', o: WAIT, opt: 1, preset: '1 month', s: 3 },
        { id: 'ip_aci', l: 'ACI', t: 'sel', o: ['Fixed', 'Age-rated', 'Other'], opt: 1, preset: 'Fixed', s: 3 },
        { id: 'ip_aciv', pct: 1, l: 'ACI value', t: 'txt', opt: 1, s: 3 },
        { id: 'ip_abiv', pct: 1, l: 'ABI', t: 'txt', opt: 1, preset: '5%', s: 3 },
        N('ip_cmt', 'Comments', 1)
      ] },
      { title: 'Dread disease: fractured cover', layout: 'g12', fields: dread('dd', 'R 500 000.00') },
      { fields: [N('n_calc', 'Notes', 2)] }
    ] },

    /* 6.8 (E, Paul 19/12): Client history notes (it was Admin: the id stays 'admin'): the Current Client File Summary Notes only. The next appointment moved to Meeting info, the action points to
       Meeting notes, the LOA question off screen (a 1. Paperwork action point). */
    { id: 'admin', adv: 1, title: 'Client history notes', blocks: [
      /* Current Client: for a client whose Referral from is Current client only. A skill reads the client's file in AdviceTech (Basic Info) and writes the summary, in points, into this box in the saved file (id cc_notes). Typed by hand too; never filled by voice, and not read for the action points. heads: a line that is all capitals (4 or more characters, not starting with "- ") is shown and printed bold; the text stays plain. */
      { title: 'Current Client', full: 1, cond: { f: 'ref', eq: 'Current client' }, grey: 1, condMsg: 'Only for a current client: this is active when Referral from (on Meeting info) is Current client.', fields: [{ id: 'cc_notes', l: 'Current Client File Summary Notes', t: 'area', wide: 1, opt: 1, nonotes: 1, heads: 1, rows: 12 }] }
    ] },

    /* 6.8 (F, Paul 19/12): Meeting notes, the last page: the year in short (drafted by the last summary skill, ticked by Paul), the action points for Sitamah of the latest meeting (in the ten headings,
       rule 15; an earlier meeting's points with Done / Open / Closed) and every meeting of the year, newest on top, with its notes in full. Never filled by voice. */
    { id: 'mtgnotes', adv: 1, title: 'Meeting notes', blocks: [
      { title: 'Concluding statement', fields: [{ id: 'year_short', l: 'Concluding statement', t: 'area', wide: 1, opt: 1, nonotes: 1, rows: 3, hint: 'Two or three lines on the client\u2019s year, drafted by the last summary and ticked by you.' }] },
      { title: 'Action Points for Personal Assistant', actions: 1, fields: [{ id: 'pa_actions', l: 'Action points for Sitamah Nathoo (personal assistant)', t: 'area', wide: 1, opt: 1, nonotes: 1, heads: 'pa', rows: 16 }] },
      { title: 'Meetings of the year', mtg: 1, list: 'mtg' }
    ] }
  ];

  /* The standard quote details are on a page that voice reads, so voice fills them: each box has a label of its own ("Standard life cover: sum assured (R)") so the four covers are told apart, and the
     comments boxes are typed only (they are not the page's notes box, which is where "let me make a note" goes). */
  var SQ_VOICE = { lc: 'Standard life cover: ', pd: 'Standard permanent disability: ', ip: 'Standard income protection: ', dd: 'Standard dread disease: ' };
  sections.forEach(function (sec) { sec.blocks.forEach(function (b) {
    if (!b.sqd) return;
    b.fields.forEach(function (f) { if (f.t === 'area') { f.nonotes = 1; return; } f.voice = 1; f.vl = SQ_VOICE[b.sqd] + f.l; });
  }); });

  /* The areas of the Client priorities page. dec / cm are the ids of the area's decision and comments boxes (made below). sum: the boxes (f) and lists (l, with the columns used, or 0 for all)
     that the area's summary is written from, and nothing else, so a summary only ever speaks about its own area. */
  /* sum.t: totals worked out by the page (never added up by Claude): [label, [[list, column], ...]]. */
  var panels = [
    { id: 'life', n: 1, title: 'Personal Risk Covers', sub: 'Life cover, disability, dread disease, income protection', src: 'Personal risk cover, group risk cover, credit life, total debt and childcare to be covered',
      sum: { f: ['has_risk', 'joint', 'has_group', 'pref_spend', 'bf_fna_req', 'bf_fna_type', 'bf_sf_req', 'bf_sf_type', 'fna_req', 'fna_type', 'fna_ins', 'sf_req', 'sf_type', 'sf_ins', 'bf_chg_req', 'bf_chg_type', 'chg_req', 'chg_type', 'chg_ins'], l: { risk: 0, grp: 0, debts: ['type', 'prov', 'desc', 'cl'], bfchg: 0, chgq: 0, bfred: 0, redq: 0 },
        t: [['Total debt to be covered (balances)', [['debts', 'bal']]], ['Total monthly debt repayments', [['debts', 'inst']]], ['Total childcare cost to be covered, per month', [['kids', 'cost']]]] } },
    { id: 'biz', n: 2, title: 'Business Assurance', sub: 'Buy & sell, contingent liability, keyman', src: 'Occupation: the business and its existing business assurance policies', cond: BIZ_AREA, condMsg: 'Business Assurance applies when the client is a business owner, or business assurance is in place or asked for (Occupation page).',
      sum: { f: ['biz_assur', 'biz_struct', 'biz_partners', 'biz_pct', 'biz_loans'], l: { bizpol: 0, shares: ['name', 'pct'] } } },
    { id: 'ra', n: 3, title: 'Retirement Planning', sub: 'Retirement Annuities', src: 'Retirement funding: retirement annuities, pension and provident funds',
      sum: { f: [], l: { ret_ra: 0, ret_pp: 0, raq: 0 } } },
    { id: 'rgar', n: 4, title: 'RGAR', sub: 'Retirement goal analysis', src: 'Retirement funding totals, retirement age and income goal',
      sum: { f: ['rgar_req', 'ret_age', 'ret_net'], l: {}, t: [['Total saved across all retirement funds (including living annuities)', [['ret_ra', 'val'], ['ret_pp', 'val'], ['inv', 'val', 'type', 'Living annuity']]], ['Total monthly contributions to retirement funds', [['ret_ra', 'contrib'], ['ret_pp', 'contrib']]]] } },
    { id: 'inv', n: 5, title: 'Investment Planning', sub: 'Investments', src: 'Investments',
      sum: { f: [], l: { inv: 0, invq: 0 } } },
    { id: 'egar', n: 6, inline: 1, title: 'EGAR', sub: 'Education goal analysis', src: 'Children (education stage and cost)',
      sum: { f: ['egar_req'], l: { kids: ['age', 'stage', 'cost'] } } },
    { id: 'med', n: 7, inline: 1, title: 'Medical Aid', sub: 'Medical aid and gap cover', src: 'Medical aid and gap cover',
      sum: { f: ['ma', 'ma_prov', 'ma_plan', 'ma_broker', 'gap', 'gap_prov', 'gap_broker', 'ref_med'], l: {} } },
    { id: 'will', n: 8, inline: 1, title: 'Will', sub: 'Will and estate planning', src: 'Will',
      sum: { f: ['will', 'will_up', 'will_where', 'will_where_other', 'will_broker', 'will_date', 'ref_will'], l: {} } },
    { id: 'st', n: 9, inline: 1, title: 'Short Term', sub: 'Short-term insurance', src: 'Short-term insurance',
      sum: { f: ['sti', 'sti_broker', 'sti_car', 'sti_house', 'sti_struct', 'sti_personal', 'sti_biz', 'sti_biz_spend', 'ref_sti'], l: {} } },
  ];
  /* The nine priority areas are numbered 1 to 9 in the order they are on the page (n); the heading, in the PDF as well, is "1. Personal Risk Covers". 5.9: Business Assurance is number 2 and the client decides it like the others (until 5.8 it had no number and no decision). */
  function areaTitle(P) { return (P.n ? P.n + '. ' : '') + P.title; }
  var panelsById = {};
  panels.forEach(function (p) { panelsById[p.id] = p; if (!p.nodec) { p.dec = 'pr_' + p.id; p.cm = 'pr_' + p.id + '_cm'; } });

  /* Lists that grow. cards: show each row as a spread-out card (and in the PDF as its own block).
     sum: columns that get a total.  calc: a column worked out from other columns. */
  var SIZED = ['A specific spend', 'The client\'s current spend'];
  /* 6.8: the columns of a card's quote details, named as the earlier boxes they mirror (lc_* life cover, pd_* disability, ips_* income protection, dds_* dread disease) and with the same choices. */
  var QDET_COLS = [];
  ['lc', 'pd', 'ip', 'dd'].forEach(function (g) { sections.forEach(function (sec) { sec.blocks.forEach(function (b) { if (b.sqd !== g) return; b.fields.forEach(function (f) { var c = { k: f.id, l: f.l, g: g }; ['o', 'money', 'pct', 'preset'].forEach(function (x) { if (f[x]) c[x] = f[x]; }); if (f.t === 'area') c.t = 'area'; QDET_COLS.push(c); }); }); }); });
  var lists = {
    risk: { need: 1, title: 'Existing personal risk policies', add: 'Add policy', cols: [
      { k: 'prov', l: 'Provider', o: INS, free: 1 }, { k: 'spend', money: 1, l: 'Spend (R p.m.)', num: 1 }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER }, { k: 'notes', l: 'Notes' }
    ], sum: { spend: 'Total spend' } },
    grp: { need: 1, title: 'Existing group risk policies', add: 'Add group policy', cols: [
      { k: 'prov', l: 'Provider / administrator', o: INS, free: 1 }, { k: 'spend', money: 1, l: 'Spend (R p.m.)', num: 1 }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER }, { k: 'notes', l: 'Notes' }
    ], sum: { spend: 'Total spend' } },
    ret_ra: { need: 1, title: 'Retirement annuities', add: 'Add retirement annuity', cols: [
      { k: 'prov', l: 'Provider / administrator', o: INS.concat(['Allan Gray']), free: 1 }, { k: 'status', l: 'Current or paid-up', o: ['Current', 'Paid-up'] },
      { k: 'val', money: 1, l: 'Value (R)', num: 1 }, { k: 'contrib', money: 1, l: 'Monthly contribution (R p.m.)', num: 1 }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER }, { k: 'notes', l: 'Notes' }          // 6.2: the row's own notes (what the Overview proves: number, start date)
    ], sum: { val: 'Total value', contrib: 'Total contributions' } },
    ret_pp: { need: 1, title: 'Pension and provident funds', add: 'Add pension / provident fund', cols: [
      { k: 'type', l: 'Type', o: ['Pension fund', 'Provident fund'] }, { k: 'prov', l: 'Provider / administrator', o: INS.concat(['Allan Gray']), free: 1 },
      { k: 'val', money: 1, l: 'Value (R)', num: 1 }, { k: 'contrib', money: 1, l: 'Monthly contribution (R p.m.)', num: 1 }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER }, { k: 'notes', l: 'Notes' }          // 6.2: the row's own notes (what the Overview proves: number, start date)
    ], sum: { val: 'Total value', contrib: 'Total contributions' } },
    inv: { need: 1, title: 'Investments', add: 'Add investment', cols: [
      { k: 'type', l: 'Type', o: ['Unit trust', 'Tax-free savings', 'Endowment', 'Offshore', 'Share portfolio', 'Living annuity', 'Other'] },
      { k: 'prov', l: 'Provider', free: 1, o: INV_PROVIDERS },
      { k: 'val', money: 1, l: 'Current value (R)', num: 1 }, { k: 'prem', money: 1, l: 'Monthly premium (R p.m.)', num: 1 }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER }, { k: 'notes', l: 'Notes' }          // 6.2: the row's own notes (what the Overview proves: number, start date)
    ], sum: { val: 'Total value', prem: 'Total monthly' } },
    bizpol: { cards: 'Business policy', title: 'Existing business assurance policies', add: 'Add business policy', cols: [
      { k: 'type', l: 'Type', o: ['Buy & sell', 'Contingent liability', 'Keyman', 'Other'] }, { k: 'prov', l: 'Insurer', o: INS, free: 1 },
      { k: 'cover', money: 1, l: 'Cover amount (R)', num: 1 }, { k: 'prem', money: 1, l: 'Premium (R p.m.)', num: 1 },
      { k: 'paid', l: 'Premium paid by', o: ['The business', 'The shareholders personally', 'Not sure'] }, { k: 'broker', l: 'Broker on record', o: BROKER, def: DEFAULT_BROKER },
      { k: 'notes', l: 'Notes', t: 'area', wide: 1 }
    ], sum: { cover: 'Total cover', prem: 'Total premiums' } },
    shares: { title: 'Partners and shareholders', add: 'Add partner / shareholder', cols: [
      { k: 'name', l: 'Full name' }, { k: 'id', l: 'ID number' }, { k: 'cell', l: 'Cell number' }, { k: 'pct', l: 'Shareholding %', num: 1 }
    ], sum: {} },
    debts: { need: 1, cards: 'Debt', title: 'Debts', add: 'Add debt', cols: [
      { k: 'type', l: 'Type', o: ['Home loan', 'Vehicle finance', 'Credit card', 'Personal loan', 'Revolving credit', 'Other'] }, { k: 'prov', l: 'Loan provider / bank', o: BANKS, free: 1 },
      { k: 'desc', l: 'Description' }, { k: 'owner', l: 'Owner', o: WHO }, { k: 'payer', l: 'Payer', o: WHO }, { k: 'term', l: 'Term left (months)' },
      { k: 'inst', money: 1, l: 'Instalment (R p.m.)', num: 1 }, { k: 'sinst', money: 1, l: 'Spouse instalment (R p.m.)', num: 1, rowCond: { k: 'payer', in: ['Joint', 'Spouse'] } },
      { k: 'bal', money: 1, l: 'Balance (R)', num: 1 }, { k: 'asset', money: 1, l: 'Asset value (R)', num: 1 },
      { k: 'cl', l: 'Credit life with lender', o: YNS }, { k: 'surety', l: 'Surety signed', o: ['Yes', 'No', 'Unsure'] },
      { k: 'notes', l: 'Notes', t: 'area', wide: 1 }
    ], sum: { inst: 'Total monthly', sinst: 'Total spouse monthly', bal: 'Total liabilities', asset: 'Total assets' } },
    appts: { novoice: 1, cards: 'Appointment', title: 'Previous appointments', add: 'Add a previous appointment', empty: 'None yet. When the day of the next appointment has passed, the form asks what happened and records it here; the date is then open for the next appointment.', cols: [
      { k: 'date', l: 'Date', date: 1, cal: 1 }, { k: 'time', l: 'Time' }, { k: 'outcome', l: 'What happened', o: APPT_OUTCOMES }
    ], sum: {} },
    meetings: { novoice: 1, dense: 1, fold: 1, cards: 'Meeting', title: 'Meetings held', add: 'Add another meeting', empty: 'This is the only meeting so far. When the client is seen again, press the button: Date completed then becomes the date of the last meeting, and each meeting records who was on the call and which pages were covered.', cols: [
      { k: 'date', l: 'Date', date: 1, cal: 1 }, { k: 'day', l: 'Day', calc: 'day' }, { k: 'type', l: 'Type of meeting', o: MEETING_TYPES }, { k: 'who', l: 'Others on the call', wide: 1 }, { k: 'covered', l: 'What was covered (written by the form)', wide: 1 }
    ], sum: {} },
    kids: { need: 1, cards: 'Child', title: 'Children', add: 'Add child', cols: [
      { k: 'name', l: 'Name' }, { k: 'sname', l: 'Surname' }, { k: 'gender', l: 'Gender', o: ['Female', 'Male'] }, { k: 'dob', l: 'Date of birth', date: 1 }, { k: 'age', l: 'Age', calc: 'age' },
      { k: 'stage', l: 'Education stage', o: STAGES }, { k: 'cost', money: 1, l: 'Childcare (R p.m.)', num: 1 }
    ], sum: { cost: 'Total childcare' } },
    bfred: { dense: 1, cards: 'Reduced quote', title: 'Reduced quotes (BrightRock Fractured)', add: 'Add reduced quote', cols: [
      { k: 'req', l: 'Request', o: REQ }, { k: 'type', l: 'Type of quote', o: QTYPE }, { k: 'size', l: 'Sized at', o: SIZED }, { k: 'amt', money: 1, l: 'Monthly amount (R p.m.)', num: 1 },
      { k: 'pol', l: 'Policy or CP number' }, { k: 'rid', l: 'Card', hide: 1 }          // 6.8: the card's own number (the quote card it mirrors) and its Policy / CP number
    ], sum: {} },
    redq: { dense: 1, cards: 'Reduced quote', title: 'Reduced quotes (Standard)', add: 'Add reduced quote', cols: [
      { k: 'req', l: 'Request', o: REQ }, { k: 'type', l: 'Type of quote', o: QTYPE }, { k: 'ins', l: 'Insurer', o: INS_STD, free: 1 }, { k: 'size', l: 'Sized at', o: SIZED }, { k: 'amt', money: 1, l: 'Monthly amount (R p.m.)', num: 1 },
      { k: 'pol', l: 'Policy or CP number' }, { k: 'rid', l: 'Card', hide: 1 }
    ], sum: {} },
    bfchg: { dense: 1, cards: 'Change', title: 'What to change (BrightRock benefit change quote)', add: 'Add a change', cols: CHG_COLS, sum: {} },
    chgq: { dense: 1, cards: 'Change', title: 'What to change (Standard benefit change quote)', add: 'Add a change', cols: CHG_COLS, sum: {} },
    raq: { dense: 1, cards: 'RA quote', title: 'Retirement annuity quotes', add: 'Add RA quote', cols: [
      { k: 'req', l: 'Request', o: REQ }, { k: 'purpose', l: 'Purpose', o: RA_PURPOSE, def: 'Retirement' }, { k: 'product', l: 'Product', o: RA_PRODUCT, def: 'Retirement annuity' }, { k: 'ins', l: 'Insurer', o: INS_INV },
      { k: 'monthly', money: 1, l: 'Monthly amount (R p.m.)', num: 1 }, { k: 'aci', l: 'ACI', o: ACI }, { k: 'aciv', l: 'ACI value', pct: 1 }, { k: 'lump', money: 1, l: 'Lump sum (R)', num: 1 },
      { k: 'rid', l: 'Row', hide: 1 }          // 6.8 (D7): Purpose, Product, ACI and ACI value; rid: the row's own number for its status lines
    ], sum: {} },
    invq: { dense: 1, cards: 'Investment quote', title: 'Investment quotes', add: 'Add investment quote', cols: [
      { k: 'req', l: 'Request', o: REQ }, { k: 'purpose', l: 'Purpose', o: ['Children\'s education', 'General investing'] }, { k: 'product', l: 'Product', o: ['Tax-free savings', 'Endowment', 'Unit trust / voluntary funds', 'Living annuity', 'Offshore', 'Other'] },
      { k: 'ins', l: 'Insurer', o: INS_INV }, { k: 'monthly', money: 1, l: 'Monthly amount (R p.m.)', num: 1 }, { k: 'aci', l: 'ACI', o: ACI }, { k: 'aciv', l: 'ACI value', pct: 1 }, { k: 'lump', money: 1, l: 'Lump sum (R)', num: 1 },
      { k: 'rid', l: 'Row', hide: 1 }
    ], sum: {} },
    /* 6.8 (Q3, Paul 19/12, rule 46): the quote cards of Client priorities, one row each, any number of any kind, one insurer per card. key: the card's key for its details and status lines
       (life.fna, life.redq.<rid>, biz.km ...), set when the card is made and never changed. kind: fna / sf / lfl / red / chg (Personal risk) or bs / cl / km (Business: the cover). lane: br
       (BrightRock Fractured), std or biz. The first card of each kind and lane is written into the earlier boxes as well (bf_fna_req, fna_req, fna_ins ...; bfred / redq rows; bs_ / cl_ / km_) so
       the skills and the Studio keep reading them (store.cardsMirror). */
    rq: { novoice: 1, title: 'Quotes to ask for', add: 'Add a quote', cols: [
      { k: 'key', l: 'Card' }, { k: 'rid', l: 'Card number' }, { k: 'kind', l: 'Quote' }, { k: 'lane', l: 'Lane' }, { k: 'ins', l: 'Insurer', o: CARD_INS, free: 1 },
      { k: 'pol', l: 'Policy or CP number' }, { k: 'type', l: 'Type of quote', o: QTYPE }, { k: 'size', l: 'Sized at', o: SIZED }, { k: 'amt', money: 1, l: 'Amount (R p.m.)', num: 1 }, { k: 'what', l: 'What to change', t: 'area' }
    ], sum: {} },
    /* 6.8 (Q1 / Q2, Paul 19/12): the quote details per benefit of each quote card (every card but BrightRock Fractured, business cards too), one row per card, keyed by the card's key. The
       first standard card's details are written into lc_* / pd_* / ips_* / dds_* too (store.cardsMirror); a business card's never are. */
    qdet: { novoice: 1, title: 'Quote details per benefit', add: 'Add details', cols: [{ k: 'key', l: 'Card' }].concat(QDET_COLS), sum: {} },
    /* 6.8 (F4, Paul 19/12): the meetings of the year, one entry each, written by the summary skills (or typed): date, time, type, length, kind, source (the transcript or summary it came from),
       the gist, the notes in full, that meeting's action points and, once a later meeting has been held, what came of each point. Never filled by voice. */
    mtg: { novoice: 1, cards: 'Meeting', title: 'Meetings of the year', add: 'Add a meeting\u2019s notes', empty: 'No meeting notes yet. The summary skills add an entry for each meeting held; you can add one by hand.', cols: [
      { k: 'date', l: 'Date', date: 1, cal: 1 }, { k: 'time', l: 'Time' }, { k: 'type', l: 'Type of meeting', o: MEETING_TYPES }, { k: 'length', l: 'Length' }, { k: 'kind', l: 'Kind', o: MTG_KIND, free: 1 },
      { k: 'source', l: 'Source' }, { k: 'gist', l: 'In short', wide: 1 }, { k: 'notes', l: 'Notes', t: 'area', wide: 1 }, { k: 'pa', l: 'Action points', t: 'area', wide: 1 }, { k: 'pa_state', l: 'What came of the action points', t: 'area', wide: 1 }
    ], sum: {} }
  };

  /* A block of a priority area that is not applicable (not a priority, or no business) stays on screen greyed out; its answers are left out of the voice reading, the progress count and the PDF.
     The decision box that switches an area off is listed here as the cond of each of the area's blocks. */
  sections.forEach(function (sec) {
    sec.blocks.forEach(function (b) {
      var p = b.pri && panelsById[b.pri]; if (!p) return;
      b.own = b.cond || null;                                                                 // own: the block's own rule (a Shortfall quote needs a Group), apart from the area being switched off
      if (!b.condMsg) { b.grey = 1; b.nomsg = 1; }                                            // a block with a message of its own (Shortfall) says so and goes away, as before
      if (p.dec && !b.head) { var off = { f: p.dec, nin: [NOT_PRIORITY] }; b.cond = b.cond ? { all: [b.cond, off] } : off; }
    });
  });

  /* Every field, flat, for lookups. */
  var byId = {};
  sections.forEach(function (s) { s.blocks.forEach(function (b) { (b.fields || []).forEach(function (f) { byId[f.id] = f; }); }); });

  return { version: '6.8.1', released: 'December 2026', sections: sections, lists: lists, panels: panels, panelsById: panelsById, advisor: ADVISOR, brBasis: BR_BASIS, areaTitle: areaTitle, psClient: PS_CLIENT, defaultBroker: DEFAULT_BROKER, psNoSend: PS_NOSEND, psSaved: PS_SAVED, psNone: PS_NONE, psClientOld: PS_CLIENT_OLD, PRIORITY: PRIORITY, NOT_PRIORITY: NOT_PRIORITY, NOT_PRIORITY_OLD: NOT_PRIORITY_OLD, UNSURE: UNSURE, BUDGET: BUDGET, fieldsById: byId, WHY: WHY, BIZ_QKIND: BIZ_QKIND, BR_FRACT: BR_FRACT, CARD_INS: CARD_INS, CARD_KINDS: CARD_KINDS, CARD_ORDER: CARD_ORDER, BIZ_COVERS: BIZ_COVERS, BIZ_ORDER: BIZ_ORDER, QDET_COLS: QDET_COLS, MTG_KIND: MTG_KIND, CAN_THINK: CAN_THINK, NO_GROUP_MSG: NO_GROUP };
});
