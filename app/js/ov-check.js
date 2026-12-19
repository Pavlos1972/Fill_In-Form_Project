/* The Client Overview's checks (docs/OVERVIEW-DATA-CONTRACT.md section 10): amber, for Sitamah and Paul only, never printed, never in the way of saving. Also the dot of each block in the left menu
   (green: complete; amber: needs a look; grey: waiting for a document; hollow: nothing to do here). Loads in the browser (window.OV.check) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ov-schema.js'), require('./ov-calc.js'));
  else { root.OV = root.OV || {}; root.OV.check = factory(root.OV.schema, root.OV.calc); }
})(typeof self !== 'undefined' ? self : this, function (schema, calc) {
  var isNum = calc.isNum, fmtR = calc.fmtR, norm = calc.norm;
  function qLabel(q) {
    var n = q.number ? (/bright/i.test(q.insurer) ? 'CP ' : 'Quote ') + q.number : '';
    return [calc.tradeName(q.insurer), q.counterOf ? 'counter offer' : { fna: 'FNA', shortfall: 'shortfall quote', reduced: 'reduced quote', comparative: 'quote', svfna: 'servicing FNA', svshortfall: 'servicing shortfall quote', svreduced: 'servicing reduced quote', svincrease: 'straight increase', svreduction: 'straight reduction', svchange: 'servicing change' }[q.kind], n].filter(Boolean).join(' ');
  }
  /* The heading of a quote as the screen shows it: "BrightRock Reduced Quote CP 100000051". */
  function qTitle(q) {
    var n = q.number ? (/bright/i.test(q.insurer) ? 'CP ' : 'Quote ') + q.number : '';
    return [calc.tradeName(q.insurer), q.counterOf ? 'Counter Offer' : { fna: 'FNA', shortfall: 'Shortfall Quote', reduced: 'Reduced Quote', comparative: 'Comparative Quote', svfna: 'Servicing FNA', svshortfall: 'Servicing Shortfall Quote', svreduced: 'Servicing Reduced Quote', svincrease: 'Straight Increase', svreduction: 'Straight Reduction', svchange: 'Servicing change' }[q.kind], n].filter(Boolean).join(' ');
  }
  /* Checks that stay in the Checks panel as notes but never hold a block's dot or a quote's row amber (Paul, 23 November: only real line differences, a missing pay-out guide or missing figures do): the quote's income against the client's net income,
     an increase that differs from the standard settings, a premium above the budget. */
  var NOTE_IDS = { 'fna.income': 1, standards: 1, budget: 1, 'src.note': 1, 'guard.terms52': 1 };          /* Studio 3.10.56 (rule 52): insurer terms confirmed on opening: a note, never counted */          // Studio 3.5: where a figure came from the current Fact Find is said, never counted
  function checkKey(p) { return calc.acceptKey(p.id, p.where || '', p.message); }
  function wordsKey(p) { return [p.id, p.where || '', p.message].join('|'); }          // the Accept button carries the check's words (as before 3.10.15: the locked goldens hold this markup); store.acceptCheck keeps it under the stable key          /* Studio 3.10.15 (item H): a stable key (calc.acceptKey); older keys are read through calc.stableAcceptKey */
  function realOnes(problems) { return (problems || []).filter(function (p) { return !NOTE_IDS[p.id]; }); }
  /* Studio 3.5.3 (item 2): a "printed total" that is the figure of ONE line (other lines having figures in that column too) is not a total: the reading took a need's figure (the household's monthly) for the schedule's total */
  function lineFigure(owner, pid, k, v) {
    if (!isNum(v)) return false; var vals = calc.activeLines(owner).map(function (l) { var c = l[pid]; return c && typeof c === 'object' && isNum(c[k]) ? c[k] : null; }).filter(function (x) { return x !== null && x !== 0; });
    return vals.length > 1 && vals.some(function (x) { return Math.abs(x - v) < 0.005; });
  }
  function hasFigures(x) { return calc.activeLines(x).some(function (l) { return ['life', 'sev', 'lsd', 'ip'].some(function (p) { var c = l[p]; return c && typeof c === 'object' && Object.keys(c).some(function (k) { return isNum(c[k]) && c[k] !== 0; }); }); }); }

  /* opts.ran: the page has looked through a folder or a document, or run its checks, in this visit (the document blocks, FNA and reduced quotes, can only say "nothing found" then).
     opts.done (round 2, 23 November): the blocks whose search or check has FINISHED in this visit ({ blockId: true }). A block never says "nothing found" before it is in there: until then the menu shows a neutral waiting state. Left out: every block counts as finished. */
  /* Studio 3.5.6: the words for a figure in a cell its table shows as N/A (the dread line has severe illness only). */
  function misText(m) {
    var pl = (schema.PILLARS.filter(function (p) { return p.id === m.pid; })[0] || {}).l || m.pid, lab = ((schema.lineTypesById[m.line.type] || {}).l || m.line.type);
    return lab + ': ' + fmtR(m.v) + ' is held under ' + pl.toLowerCase() + (m.k === 'monthly' ? ' (monthly)' : '') + ', a cell this need does not have; it is not counted in the totals.' + (m.line.type === 'dread' ? ' The additional expense amount belongs under severe illness.' : '');
  }
  function run(state, opts) {
    var out = [], tol = (state.settings && state.settings.tolerance) || 1, h = state.header || {}, std = (state.settings && state.settings.standards) || schema.STANDARDS;
    var facts = state.factFind && state.factFind.facts, B = state.blocks, debtPrior0 = null;
    var matched = {};                                                                                    // the ids of the quote lines that are the same as a row of the Fact Find (child, debt)
    var ROW = null;          // Studio 3.1: the item or quote each check is about (row), so every amber row on the screen matches one line of the Checks panel
    function add(id, block, where, message, line, short, sev) { out.push({ id: id, severity: sev || 'amber', block: block, where: where, message: message, short: short || message, line: line || null, row: ROW }); }          // line: the id of the line the problem is about, so the screen can flag it and say why on the line (short: the words for the line)
    var differs = function (a, b) { return isNum(a) && isNum(b) && Math.abs(a - b) > tol; };

    var conflicts = calc.acceptanceConflicts(state);                                                      // round 1.1: only one quote may be in an accepted state (unless ticked: a second policy alongside the first)
    schema.QUOTE_KINDS.forEach(function (kind) {
      var block = schema.blockOfQuote[kind];
      calc.quotes(state, block).forEach(function (q) {
        ROW = q.id; var where = qLabel(q), t = calc.totals(q), lines = calc.activeLines(q), figures = hasFigures(q), ffInst = {};
        var cf = conflicts.filter(function (c) { return c.quote === q; })[0];
        if (calc.isServicing(q) && !calc.servicingPolicy(state, q)) add('sv.policy', block, where, q.onPolicy ? 'The current policy this quote is tied to (' + [q.onPolicy.insurer, q.onPolicy.number].filter(Boolean).join(' ') + ') is not in Current personal risk policies (it is no longer there, or its schedule has not been read yet): read its schedule, or choose the policy again.' : 'A servicing quote is about ONE current policy: choose which one (the policy box on the quote).');
        if (q.nameKind && q.nameKind !== q.kind && schema.blockOfQuote[q.nameKind]) add('kind.name', block, where, 'The file name says ' + schema.blocksById[schema.blockOfQuote[q.nameKind]].title.toLowerCase() + '; its lines ' + ({ svchange: 'add AND remove lines', svincrease: 'only add or raise lines', svreduction: 'only remove or lower lines' }[q.kind] || 'say otherwise') + ', so it is shown as ' + schema.blocksById[block].title + '.');          // Studio 3.0 (spec 9): the kind follows the lines
        if (!calc.parentOf(state, q) && schema.blocksById[block] && schema.blocksById[block].need && calc.needed(state, block).by === 'added') add('notasked', block, where, 'Not asked for in the Fact Find: this quote of this review was found in the client\u2019s folder and loaded.', null, 'Not asked for in the Fact Find');          /* Studio 3.7 (Paul, 04/12/2026, item 4) */
        { var ac = calc.acceptanceOf(state, q); if (ac && !ac.verdict) add('accept.unconfirmed', block, where, ac.why, null, 'Acceptance not confirmed'); }          // Studio 3.9.4 (Paul 05/12, item 3): the Studio screen only, never the Presentation
        { var ws = calc.whyStale && calc.whyStale(state, q); if (ws) add('why.stale', block, where, 'Why this quote was written before ' + ws.join(' and ') + ' - check it still holds (Edit, Clear or tick Still correct on the quote).', null, 'Why this quote: check it still holds'); }          // Studio 3.10.59 (item 1, Paul 17/12 15:06): the Studio only; the text is never changed by itself
        if (cf) add('accept.second', block, where, 'Another quote is also accepted (' + cf.others.map(qLabel).join(' and ') + '): only one quote can be accepted, unless this is a deliberate second policy alongside the first (tick that on the quote).');
        { var dt = calc.deathSrcs(state, q), dl0 = lines.filter(function (l) { return l.type === 'death'; })[0], dm0 = dl0 && calc.lineVal(dl0, 'life', 'monthly');
          if (dt && dt.twin && !(isNum(dm0) && dm0 > 0)) add('death.twin', block, where, 'Death-related income portion: ' + dt.twin.length + ' sources with the same lump sum (' + fmtR(calc.lineVal(dl0, 'life', 'lump')) + ') give different figures: ' + dt.twin.map(function (s) { return s.from.replace(/^from /, '').replace(/, same lump sum$/, '') + ' gives ' + fmtR(s.v); }).join(', ') + '. Not guessed: type the income portion on the line.', dl0.id, 'Income portion: two sources differ'); }          // Studio 3.10.61
        calc.guideMissing(q).forEach(function (nm) { add('guide.missing', block, where, nm + ' is on the quote but not in the ' + calc.guideLine(q).text.replace(/^Product guide: /, '') + ' product guide.'); });          // Studio 3.10.3 (item 6)
        if (kind === 'fna' && isNum(h.netIncome) && figures) {
          [['life', t.life.monthly, 'Life cover'], ['lsd', t.lsd.monthly, 'Lump sum disability'], ['ip', t.ip.monthly, 'Income protector']].forEach(function (x) {
            if (differs(x[1], h.netIncome)) add('fna.income', block, where, x[2] + ' protects ' + fmtR(x[1]) + ' a month; the client\'s net income is ' + fmtR(h.netIncome) + '.');
          });
        }
        if (kind !== 'comparative' && facts) {
          var mk = calc.matchChildren(lines, facts.children || []), md = calc.matchDebts(lines, facts.debts || []), fullName = function (x) { return ((x.name || '') + ' ' + (x.sname || '')).trim(); };
          mk.pairs.forEach(function (p) {
            var c = p.ff, l = p.line, nm = fullName(c), bad = 0;
            if (p.loose) { add('quote.children', block, where, nm + ': the quote has the child as "' + fullName(l) + '"; the Fact Find has the surname "' + c.sname + '".', l.id); bad++; }
            var m = calc.lineVal(l, 'life', 'monthly');
            if (differs(m, c.cost)) { add('quote.children', block, where, nm + ': the quote has ' + fmtR(m) + ' a month; the Fact Find has ' + fmtR(c.cost) + ' (the quote wins: correct the Fact Find).', l.id); bad++; }
            if (!bad) matched[l.id] = 1;
          });
          /* Studio 3.10.58: a generic debt line ('Bond') whose cover and instalment are TWO OR MORE Fact Find debts' is never guessed: one amber line names them (the line keeps its printed words) */
          lines.forEach(function (l) {
            if (l.type !== 'debt' || (l.typed && (l.typed.debt || l.typed.bank)) || (l.via && l.via.debt === 'from the Fact Find') || !calc.debtGeneric(l.docDebt || l.debt)) return;
            var tw = calc.quoteDebt(l, facts.debts || [], debtPrior0 || (debtPrior0 = calc.debtPrior(state))).twins; if (tw.length < 2) return;
            add('debt.twin', block, where, (l.debt || 'Debt') + ': ' + tw.length + ' Fact Find debts fit this line (cover ' + fmtR(calc.lineVal(l, 'life', 'lump')) + ', instalment ' + fmtR(calc.lineVal(l, 'life', 'monthly')) + '): ' + tw.map(function (d) { return (d.desc || d.type || 'a debt') + (d.prov ? ' (' + d.prov + ')' : ''); }).join(', ') + '. Not guessed: type the debt and its bank on the line.', l.id, 'Which Fact Find debt? ' + tw.length + ' fit this line');
          });
          mk.missing.forEach(function (c) { if (figures || mk.pairs.length || mk.extra.length) add('quote.children', block, where, fullName(c) + ' is in the Fact Find, not in the quote.'); });
          mk.extra.forEach(function (l) { if (l.name || l.sname) add('quote.children', block, where, fullName(l) + ' is in the quote, not in the Fact Find.', l.id); });
          md.pairs.forEach(function (p) {
            var d = p.ff, l = p.line, label = d.desc || d.type || 'a debt', m = calc.lineVal(l, 'life', 'monthly'), bk = norm(l.bank), fb = norm(d.prov), bad = 0;
            if (bk && fb && bk.indexOf(fb) < 0 && fb.indexOf(bk) < 0) { add('quote.debts', block, where, label + ': the quote has the bank "' + l.bank + '"; the Fact Find has "' + d.prov + '".', l.id); bad++; }
            if (!bk && !fb) { add('quote.debts', block, where, label + ': bank missing in the Fact Find and the quote.', l.id, 'Bank missing in the Fact Find and the quote.'); bad++; }
            /* Studio 3.10.5: the Monthly instalment is always the Fact Find's (check.fillInstalments), so a quote's own figure is never compared or noted here (the 3.10.4 note is gone) */
            if (!bad) matched[l.id] = 1;
            if (isNum(d.inst)) ffInst[l.id] = d.inst;
          });
          md.missing.forEach(function (d) { if (figures || md.pairs.length || md.extra.length) add('quote.debts', block, where, calc.isServicing(q) ? 'Debt ' + (d.desc || d.type || 'a debt') + ' is in the Fact Find, not in this quote - was it replaced?' : (d.desc || d.type || 'A debt') + ' is in the Fact Find, not in the quote.'); });          // Studio 3.0 (spec 14.5)
          md.extra.forEach(function (l) { if (l.debt) add('quote.debts', block, where, l.debt + ' is in the quote, not in the Fact Find.', l.id); });
        }
        if (kind === 'shortfall' && !q.counterOf) {
          var sf = calc.shortfall(state);
          if (sf.has && figures) {
            [['life', t.life.lump, sf.short.life, 'Life cover'], ['sev', t.sev.lump, sf.short.sev, 'Severe illness'], ['lsd', t.lsd.lump, sf.short.lsd, 'Lump sum disability'], ['ip', t.ip.monthly, sf.short.ip, 'Income protector']].forEach(function (x) {
              if (differs(x[1], x[2])) add('shortfall.match', block, where, x[3] + ': the quote has ' + fmtR(x[1]) + (x[0] === 'ip' ? ' a month' : '') + '; the form works out a shortfall of ' + fmtR(x[2]) + '.');
            });
          }
        }
        lines.forEach(function (l) {
          var key = (schema.lineTypesById[l.type] || {}).abi;
          if (key && isNum(l.abi) && isNum(std.abi[key]) && l.abi !== std.abi[key]) add('standards', block, where, (l.label || l.type) + ': the annual benefit increase is ' + l.abi + '%; your standard is ' + std.abi[key] + '%.');
        });
        if (kind !== 'comparative') lines.forEach(function (l) {                                           // a BrightRock line read from the quote: every figure is there, or the line says so and stays to check (never an empty box ticked green)
          if (l.by !== 'page' || !l.src || l.src.kind !== 'quote' || (l.st !== 'verify' && l.st !== 'confirmed')) return;
          var parts = [], shorts = [], isDeath = l.type === 'death';
          (schema.FIGURES[l.type] || []).forEach(function (r) {
            var c = l[r[0]], v = c && typeof c === 'object' ? c[r[1]] : null, notFound = v === 'Not found', empty = v === null || v === undefined || v === '';
            if (!notFound && !empty) return;
            var fnd = isDeath && r[1] === 'monthly' ? r[2] + ' is not on the quote: see the BrightRock email' : r[2] + (notFound ? ' is not found on the quote' : ' is empty');
            if (l.type === 'debt' && r[1] === 'monthly' && isNum(ffInst[l.id])) fnd += ' (the Fact Find has ' + fmtR(ffInst[l.id]) + ')';
            parts.push(fnd); shorts.push((isDeath && r[1] === 'monthly' ? 'Not on the quote: see the BrightRock email' : notFound ? 'Not found on the quote: ' + r[2].replace(/^the /, '') : 'Empty: ' + r[2].replace(/^the /, '')) + (l.type === 'debt' && r[1] === 'monthly' && isNum(ffInst[l.id]) ? ' (Fact Find: ' + fmtR(ffInst[l.id]) + ')' : ''));
          });
          if (!parts.length) return;
          var who = l.type === 'child' ? ((l.name || '') + ' ' + (l.sname || '')).trim() : l.type === 'debt' ? (l.debt || '') : '', lab = ((schema.lineTypesById[l.type] || {}).l || l.type) + (who ? ' ' + who : '');
          add('figures', block, where, lab + ': ' + parts.join('; ') + '.', l.id, shorts.join('. ') + '.');
        });
        if (isNum(q.aci) && isNum(std.aci) && q.aci !== std.aci && lines.length) add('standards', block, where, 'The annual contribution increase is ' + q.aci + '%; your standard is ' + std.aci + '%.');
        calc.misplaced(q).forEach(function (m) { add('misplaced', block, where, misText(m), m.line.id); });          // Studio 3.5.6: a figure in a cell the table shows as N/A is not counted: say so
        var rq = calc.ratesOf(state, q); if (!rq && calc.readFromDoc(q)) add('rates.missing', block, where, 'Smoker status not on the document (nor in the Fact Find).');          // Studio 3.9.1 (Paul 15:16)
        if (rq && calc.isServicing(q)) { var rp0 = calc.ratesOf(state, calc.servicingPolicy(state, q)); if (rp0 && rp0.text !== rq.text) add('rates.differ', block, where, 'This quote is on ' + rq.text.toLowerCase() + '; the policy it is on is on ' + rp0.text.toLowerCase() + '.'); }
        var tm = calc.termsMatch(state, q);          // Studio 3.9 (Paul, rule 5) and 3.9.1: item by item, number and pillar
        if (tm && !tm.checked) add('terms.quote.unchecked', block, where, 'Terms not checked in this quote: its Underwriting terms page ' + (q.printedTerms && q.printedTerms.status === 'unreadable' ? 'could not be read' : 'has not been read yet (Replace quote reads it)') + '.');
        else if (tm && tm.missing.length) add('terms.missing', block, where, 'The policy\'s ' + tm.missing.join(', ') + (tm.missing.length > 1 ? ' are' : ' is') + ' not in this quote\'s Underwriting terms as the policy has ' + (tm.missing.length > 1 ? 'them' : 'it') + ': make sure they are included before it is loaded into the overview.');
        if (q.printedTotals) {
          schema.PILLARS.forEach(function (p) {
            var pt = q.printedTotals[p.id]; if (!pt || typeof pt !== 'object') return;
            p.keys.forEach(function (k) { if (differs(pt[k], t[p.id][k]) && !lineFigure(q, p.id, k, pt[k])) add('totals.printed', block, where, 'The quote prints ' + fmtR(pt[k]) + ' for ' + p.l.toLowerCase() + (k === 'monthly' ? ' (monthly)' : '') + '; the lines add up to ' + fmtR(t[p.id][k]) + '.'); });
          });
        }
        if (isNum(q.disabilityAge) && isNum(h.disabilityAge) && q.disabilityAge !== h.disabilityAge) add('age', block, where, 'The quote covers disability to age ' + q.disabilityAge + '; the Fact Find says ' + h.disabilityAge + '.');
        if (h.premiumBudgetSrc && h.premiumBudgetSrc.kind === 'reducedquote' && calc.budgetQuote(state) === q && h.premiumBudget === q.premium) add('budget.src', block, where, 'The client\'s premium budget is now ' + fmtR(q.premium) + ': the premium of this reduced quote, the newest of this review (' + [h.premiumBudgetSrc.file, h.premiumBudgetSrc.date].filter(Boolean).join(', ') + ').');          /* Studio 3.10.44 (2) */
        if (kind === 'reduced' && !q.counterOf && isNum(q.premium) && isNum(h.premiumBudget) && q.premium > h.premiumBudget + tol) add('budget', block, where, 'The premium of ' + fmtR(q.premium) + ' is above the client\'s budget of ' + fmtR(h.premiumBudget) + (h.premiumBudgetSrc && (h.premiumBudgetSrc.file || h.premiumBudgetSrc.date) ? ' (the newest budget: ' + [h.premiumBudgetSrc.file, h.premiumBudgetSrc.date].filter(Boolean).join(', ') + ')' : '') + '.');          // Studio 3.10.43 (7): where the budget came from
        if (calc.cmpApplies(q) && figures && !q.cmp && !calc.cmpNone(q) && calc.quoteRole(state, q).role !== 'background') add('gaps', block, where, (q.cmpFile ? calc.cmpUnread(q) : calc.cmpMissing(q) + '.'));          /* Studio 3.5: Paul's words; every BrightRock quote with a household need */
        if (q.counterOf) { var nt = calc.termsToCheck(q); if (nt) add('counter.terms', block, where, nt + (nt === 1 ? ' term' : ' terms') + ' read from the counter offer letter or the underwriters\' e-mail ' + (nt === 1 ? 'is' : 'are') + ' to check (the Terms checked button confirms them).'); }          // round 1.2
        if (q.counterOf && q.offer) { var cpm = calc.counterPremium(state, q), po = q.offer, pw = calc.premiumWarning(state, q);
          if (pw) add('counter.premium', block, where, pw);                                                    // round 1.3 (Paul): the revised Cover Proposal must match the letter exactly: any difference, even a cent, names both figures
          var csg = calc.counterSigned(state, q);
          if (csg && csg.reissued) {          /* Studio 3.10.23 fix (4) (rule 39): the letter names the signed quote under a re-issued CP; the premium before is the signed one */
            var rs = csg.reissued; add('counter.reissue', block, where, calc.tradeName(q.insurer || csg.signed.insurer) + ' re-issued the signed quote as CP ' + rs.no + (rs.start ? ' from ' + rs.start : '') + (isNum(rs.premium) ? ' at ' + fmtR(rs.premium) : '') + ' (was ' + (isNum(csg.signedPremium) ? fmtR(csg.signedPremium) : 'premium not on file') + ', signed CP ' + (csg.signedNo || '?') + ', start ' + (csg.signedStart || 'not on file') + ')' + (isNum(rs.premium) && isNum(csg.signedPremium) && cpm && cpm.prev === csg.signed ? (Math.round(rs.premium * 100) === Math.round(csg.signedPremium * 100) ? '; the same premium' : ', difference ' + fmtR(Math.round((rs.premium - csg.signedPremium) * 100) / 100)) + '. The counter offer\'s premium before is the signed ' + fmtR(csg.signedPremium) : '') + '.');
          }
          if (csg && !csg.loading && isNum(csg.noLoadDiff)) {          /* Studio 3.10.23 fix (4) (Paul 12/12 10:24): no loading, so the counter offer must cost what the signed quote costs, to the cent */
            var ins = calc.tradeName(q.insurer || csg.signed.insurer) || 'the insurer', rs2 = csg.reissued;
            add('counter.noload', block, where, 'No loading on this counter offer, so its premium should equal the signed quote: signed CP ' + (csg.signedNo || '?') + ' ' + fmtR(csg.signedPremium) + ' (start ' + (csg.signedStart || 'not on file') + ') vs counter offer CP ' + (csg.counterNo || '?') + ' ' + fmtR(csg.counterPremium) + ' (start ' + (csg.counterStart || 'not on file') + '), difference ' + fmtR(csg.noLoadDiff) + (rs2 ? '; the letter names the signed quote as re-issued CP ' + rs2.no + (isNum(rs2.premium) ? ' ' + fmtR(rs2.premium) : '') + ' (start ' + (rs2.start || 'not on file') + ')' : '') + ': query with ' + ins + '.');
          }
          if (!(csg && csg.reissued) && cpm && cpm.prev && isNum(po.origPremium) && isNum(cpm.prev.premium) && Math.abs(cpm.prev.premium - po.origPremium) > 0.05 && Math.abs(calc.exFee(cpm.prev) - po.origPremium) > 0.05) add('counter.premium', block, where, 'The letter\'s original premium (' + fmtR(po.origPremium) + ') is not the premium of the quote before it (' + fmtR(cpm.prev.premium) + '): the signed quote\'s figure is the one shown as the premium before (rule 39).'); }          // a cent on the before side is rounding
        if (q.counterOf && calc.parentOf(state, q)) {          /* Studio 3.10.21 (items 2, 4, 9): a counter offer tied without its original on file; waiting for the client's signature; its terms against the policy's current terms */
          var crt = calc.parentOf(state, q), dg = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); }, oN = dg(q.offer && q.offer.originalNumber);
          if (oN && oN !== dg(crt.number) && !calc.allQuotes(state).some(function (x) { return dg(x.number) === oN; })) { var tp = calc.isServicing(crt) ? calc.servicingPolicy(state, crt) : null; add('counter.tie', block, where, 'Counter offer CP ' + oN + ' not on file; tied to ' + (calc.isServicing(crt) ? 'servicing quote' : 'quote') + ' CP ' + (crt.number || '?') + (calc.isServicing(crt) ? ' on policy ' + ((tp && tp.policyNo) || (crt.onPolicy && crt.onPolicy.number) || '?') : '') + '.'); }
          if (q.status !== 'accepted' && q.status !== 'notaccepted' && !calc.dead(crt) && !calc.reducedBy(state, q)) { var cx = calc.counterExpiry(q); add('counter.wait', block, where, 'Counter offer waiting for the client\'s signature, ' + (cx ? 'expires ' + cx : calc.NO_EXPIRY.charAt(0).toLowerCase() + calc.NO_EXPIRY.slice(1)) + '.'); }
          var cch = !calc.dead(q) && calc.counterChanges(state, q);
          if (cch && cch.base === 'policy') {
            var cpn = (cch.policy && cch.policy.policyNo) || (crt.onPolicy && crt.onPolicy.number) || '?';
            if (!cch.baseKnown) add('counter.vspolicy', block, where, 'Counter offer CP ' + (calc.counterNo(q) || '?') + ': the current terms of policy ' + cpn + ' are not on file, so they cannot be compared. The counter offer: ' + (cch.none ? 'standard terms' : cch.pillars.map(function (x) { return x.label + ': ' + x.after.loadings.map(function (l) { return l.text; }).concat(x.after.exclusions.map(function (e) { return e.text; })).join(', '); }).join('; ')) + '.');
            else if (!cch.none) add('counter.vspolicy', block, where, 'Counter offer CP ' + (calc.counterNo(q) || '?') + ' against the current terms of policy ' + cpn + ': ' + cch.pillars.map(function (x) { return x.text; }).join('; ') + '. Both are shown; check which is right.');
          }
        }
        if (q.cmp && q.cmp.number && q.number && norm(q.cmp.number) !== norm(q.number)) add('cmp.match', block, where, 'The change moment pay-out is for CP ' + q.cmp.number + ', not for this quote (CP ' + q.number + ').');
      });
    });

    /* Fact Find 6.2 / Studio 3.6: a figure the documents prove that differs from one Paul typed or ticked in the Fact Find is never written over it: an amber check with both values (from the last Save) */
    /* Studio 3.10.10 (Paul's GO 09/12, rows 11, 12): a passed PayBack due date; an endowment or retirement optimiser listed among the Fact Find's personal risk policies */
    /* Studio 3.10.17 (k): the spouse's own policy linked to a row of the client's OWN risk list in the Fact Find (an earlier Save added it): reported, never deleted */
    calc.active(B.policies && B.policies.items).forEach(function (it) { if (it.spouseOwn && it.ffKey && /^risk[:|]/.test(String(it.ffKey))) { ROW = it.id; add('spouse.ffrow', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', 'This is the spouse\u2019s own policy (owner and life assured), but the Fact Find lists it in the client\u2019s own risk list: remove that row in the Fact Find if it is not the client\u2019s (the Studio does not delete it).', null, 'Spouse\u2019s policy in the client\u2019s list'); } });
    /* Studio 3.10.18 (item l): figures from a welcome letter older than this review: amber, request a current schedule; a document read that made no item: amber, named (never dropped silently) */
    { var ry = +schema.reviewYear(state) || 0, lyr = function (x) { var m = /(\d{4})\s*$/.exec(String(x && x.letter && x.letter.date || '')); return m ? +m[1] : null; };
      [['investments', function (x) { return calc.nameNo(x.provider, x.policyNo); }], ['policies', function (x) { return calc.nameNo(x.insurer, x.policyNo); }]].forEach(function (b) {
        calc.active(B[b[0]] && B[b[0]].items).forEach(function (it) { var y = lyr(it); if (it.letter && y && ry && y < ry) { ROW = it.id; add('letter.old', b[0], b[1](it) || 'A plan', 'Figures from the ' + y + ' welcome letter - request a current schedule.', null, 'Figures from the ' + y + ' welcome letter'); } });
      });
      ROW = null; (state.unplaced || []).forEach(function (u) { if (u && u.file) add('doc.unplaced', 'investments', u.file, u.file + ' was read, but no item could be made from it (' + (u.why || 'nothing to place it by') + '): check the document.', null, 'Read, no item made'); });
    }
    /* Studio 3.10.19 (item u): a cover's client text that waits for Paul's Approve: amber (only approved text reaches the Presentation and the PDF; any edit unapproves it) */
    calc.clientCovers(state).forEach(function (c) { if (calc.clientWaiting(c.item)) { ROW = c.item.id; add('client.text', c.block, c.name, 'The client text waits for your Approve: it reaches the Presentation and the PDF only once approved.', null, 'Client text to approve'); } });
    ROW = null;
    /* Studio 3.10.17 (h, rule 4): a credit life plan a saved file held under Investments was moved to Personal risk policies on opening: ONE amber check */
    calc.active(B.policies && B.policies.items).forEach(function (it) { if (it.movedFrom === 'investments' && it.creditLife) { ROW = it.id; add('credit.moved', 'policies', (it.insurer || 'Credit life') + (it.policyNo ? ' ' + it.policyNo : ''), (it.product || 'A credit life plan') + ' is credit life (a risk policy): it was listed under Investments and is now under Personal risk policies; no fund value is shown.', null, 'Moved from Investments'); } });
    calc.active(B.policies && B.policies.items).forEach(function (it) { if (it.payback && calc.paybackDue(it)) { ROW = it.id; add('payback.due', 'policies', calc.nameNo(it.insurer, it.policyNo), 'The next PayBack on ' + calc.nameNo(it.insurer, it.policyNo) + ' was due ' + it.payback.nextDue + ': the date has passed; check it was paid.', null, 'PayBack due date passed'); } });
    calc.active(B.policies && B.policies.items).forEach(function (it) { if (!it.ffNotHeld) return; ROW = it.id; var h = it.ffNotHeld; add('ff.notheld', 'policies', h.insurer || 'A Fact Find row', 'The client mentioned ' + (h.words || 'a cover') + ' with ' + h.insurer + '; none of the ' + h.n + ' ' + h.insurer + (h.n === 1 ? ' schedule' : ' schedules') + ' on file holds it.', null, 'Not on any schedule'); });          /* Studio 3.10.50 (item 6, Paul's rule A): Studio only */
    calc.investFromRisk(state).forEach(function (it) { ROW = it.id; add('risk.invest', 'investments', calc.nameNo(it.insurer, it.policyNo) || 'Fact Find risk row', calc.investFromRiskText(it, state) + '.', null, 'Not a risk policy'); });
    ROW = null; { var lgm = calc.legacyMissing(state); if (lgm) { var oi = calc.active(B.other && B.other.items), lgi = oi.filter(function (x) { return x.key === 'legacy' && (x.company || x.product || x.policyNo); })[0] || oi.filter(function (x) { return x.key === 'will'; })[0]; ROW = lgi ? lgi.id : null; } if (lgm) add('legacy.missing', 'other', 'Legacy protection plan', lgm + '.', null, 'Capital Legacy schedule not on file'); }          /* Studio 3.10.7 (item B) */
    calc.active(B.policies && B.policies.items).forEach(function (it) { ROW = it.id; calc.feeChecks(it).forEach(function (c) { add(c.red ? 'premium.check' : 'premium.reread', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', c.message, null, c.short, c.red ? 'red' : null); }); });          /* Studio 3.10.14 (Paul 10/12 17:12): the BrightRock premium double check, red */
    calc.allQuotes(state).forEach(function (q) { ROW = q.id; calc.feeChecks(q).forEach(function (c) { add(c.red ? 'premium.check' : 'premium.reread', schema.blockOfQuote[q.kind], qLabel(q), c.message, null, c.short, c.red ? 'red' : null); }); });
    /* Studio 3.10.22 (B, Paul's rule: the premium already includes the policy fee, never add anything): the BrightRock e-mail's premium for a CP must equal the quote's premium to the cent; any difference is amber, naming both */
    calc.allQuotes(state).forEach(function (q) { var e = q.brEmail; ROW = q.id; if (!e || !isNum(e.premium) || !isNum(q.premium) || calc.cents(e.premium) === calc.cents(q.premium)) return;
      add('email.premium', schema.blockOfQuote[q.kind], qLabel(q), 'Premium: the BrightRock e-mail' + (e.file ? ' (' + e.file + (e.date ? ', ' + e.date : '') + ')' : '') + ' gives CP ' + (q.number || '') + ' a premium of ' + calc.fmtR2(e.premium) + '; the quote shows ' + calc.fmtR2(q.premium) + ' (a difference of ' + calc.fmtR2(Math.abs(calc.r2(q.premium - e.premium))) + '): check which is right. The premium already includes the policy fee: nothing is added.', null, 'E-mail premium ' + calc.fmtR2(e.premium)); });
    ROW = null; (Array.isArray(state.ffClashes) ? state.ffClashes : []).forEach(function (c) { if (c && c.label) add('ffclash', 'policies', c.label, c.what + ': the Fact Find says ' + fmtR(c.ff) + ' (typed or ticked there), the ' + (c.src || 'document') + ' says ' + fmtR(c.ov) + '. The Fact Find was not changed: correct it there, or the document.'); });
    if (facts) (facts.debts || []).forEach(function (d) { var po = calc.payerOf(d); if (po.clash) add('debt.payer', 'policies', 'Debt ' + (d.desc || d.type || '') + (d.prov ? ', ' + d.prov : ''), po.clash + '.'); });          // Studio 3.9 (Paul 14:29): the amounts decide who pays; the Payer box that disagrees is named
    if (facts) {
      calc.riskItems(state).forEach(function (it) {          // Studio 3.10.6: a Capital Legacy plan is never a risk policy, so no policy check is raised for it
        ROW = it.id;
        calc.misplaced(it).forEach(function (m) { add('misplaced', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', misText(m), m.line.id); });          // Studio 3.5.6
        calc.guideMissing(it).forEach(function (nm) { add('guide.missing', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', nm + ' is on the schedule but not in the ' + calc.guideLine(it).text.replace(/^Product guide: /, '') + ' product guide.'); });          // Studio 3.10.3 (item 6)
        var hasFig = !!it.figWin && Array.isArray(it.figSrc) && it.figSrc.some(function (x) { return x && x.kind === 'oldfig'; });          /* Studio 3.10.8: the latest-dated rule lists the overview's differences itself */
        if (it.figDiff && it.figDiff.length) add('latest.diff', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', calc.figDiffLead(it) + ': ' + calc.figDiffText(it) + '.');          /* Studio 3.10.8 (Paul 13:04): ONE amber check per policy */
        var anv = calc.anniversaryDue(state, it); if (anv) add('anniv', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', anv.text + '.');          /* Studio 3.10.8 (Paul 13:04): never works out the increased figures */
        if (!hasFig) (Array.isArray(it.oldDiff) ? it.oldDiff : []).forEach(function (x) { var fmt = function (v) { return typeof v === 'number' ? calc.fmtR2(v) : String(v); }; add('old.diff', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', x.what + ': the schedule gives ' + fmt(x.schedule) + ', the classic overview (' + x.file + ') gives ' + fmt(x.overview) + '. The schedule is used.'); });          // Studio 3.10.3 (item 6)
        if (it.joint && it.joint.undecided) add('joint.who', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', 'The joint schedule names ' + it.joint.self + ' and ' + it.joint.other + ' and nothing tells which life is the client: choose it on the policy.');          // Studio 3.10.3 (item 5)
        var tw = calc.termsUnchecked(it); if (tw) add('terms.unchecked', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', tw + '.');
        var otc = calc.otherTerms(it); if (otc.applies && otc.clash) add('terms.choice', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', otc.clash + '.');          /* Studio 3.10.9 (item 6): Paul's choice and the document disagree */
        { var rc = calc.ratesClash(state).filter(function (c) { return c.item === it; })[0]; if (rc) add('rates.ffdiff', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', 'The schedule prints ' + rc.doc.toLowerCase() + '; the Fact Find says ' + rc.ff.toLowerCase() + '. The schedule is used.'); }          // Studio 3.9.3 (Paul 05/12, item 2): the Studio screen only, never the Presentation
        if (calc.readFromDoc(it) && !calc.ratesOf(state, it)) add('rates.missing', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', 'Smoker status not on the document (nor in the Fact Find).');          // Studio 3.9.1 (Paul 15:16)          // Studio 3.9 (the Fix Skills chat): a schedule page that could not be read: never the "no terms" line
        if (it.printedTotals && typeof it.printedTotals === 'object' && calc.activeLines(it).length) {          // Studio 3.1 (spec 4.4): a schedule's printed total that differs from its lines by more than R1
          var lt = calc.totals(it);
          schema.PILLARS.forEach(function (p) { var pt = it.printedTotals[p.id]; if (!pt || typeof pt !== 'object') return; p.keys.forEach(function (k) { if (differs(pt[k], lt[p.id][k]) && !lineFigure(it, p.id, k, pt[k])) add('totals.printed', 'policies', calc.nameNo(it.insurer, it.policyNo) || 'A policy', 'The schedule prints ' + fmtR(pt[k]) + ' for ' + p.l.toLowerCase() + (k === 'monthly' ? ' (monthly)' : '') + '; the lines add up to ' + fmtR(lt[p.id][k]) + '.'); }); });
        }
        if (!it.ffKey) return;
        var r = (facts.risk || []).filter(function (x) { return x.ffKey === it.ffKey; })[0];
        if (!r) { add('ff.missing', 'policies', it.insurer || 'A policy', 'is not in the Fact Find any more.'); return; }
        /* Studio 3.10.52 (fault 2, Paul's yes 16/12 12:17): never ask to change a Fact Find figure the NEWEST dated document confirms (an older schedule never beats a newer Astute report) */
        var npm = calc.newestPremium ? calc.newestPremium(it) : null, newestOk = !!(npm && !differs(npm.v, r.spend));
        if (!newestOk && it.st !== 'ff' && it.st !== 'empty' && differs(it.premium, r.spend) && differs(calc.exFee(it), r.spend)) add('doc.vs.factfind', 'policies', it.insurer, 'the document says ' + fmtR(it.premium) + ' a month; the Fact Find has ' + fmtR(r.spend) + ' (the document wins: correct the Fact Find).');
      });
      calc.active(B.group.items).forEach(function (it) {
        ROW = it.id;
        if (!it.ffKey) return;
        var list = it.kind === 'risk' ? facts.grp : facts.ret_pp;
        if (!(list || []).some(function (x) { return x.ffKey === it.ffKey; })) add('ff.missing', 'group', it.provider || 'A group item', 'is not in the Fact Find any more.');
      });
      calc.active(B.investments.items).forEach(function (it) {
        ROW = it.id;
        if (!it.ffKey) return;
        var r = (facts.ret_ra || []).concat(facts.inv || []).filter(function (x) { return x.ffKey === it.ffKey; })[0];
        if (!r) { add('ff.missing', 'investments', it.provider || 'An investment', 'is not in the Fact Find any more.'); return; }
      });
    }
    if (facts) calc.active(B.proposed.items).forEach(function (it) {
      ROW = it.id;                                   // a proposed investment read from a quote against what the Fact Find asked for
      if (!it.ffKey || it.st === 'ff' || it.st === 'empty') return;
      var r = (facts.raq || []).concat(facts.invq || []).filter(function (x) { return x.ffKey === it.ffKey; })[0]; if (!r) return;
      if (differs(it.lump, r.lump)) add('doc.vs.factfind', 'proposed', it.provider || 'A proposal', 'the quote has a lump sum of ' + fmtR(it.lump) + '; the Fact Find asked for ' + fmtR(r.lump) + '.');
      if (differs(it.monthly, r.monthly)) add('doc.vs.factfind', 'proposed', it.provider || 'A proposal', 'the quote has a premium of ' + fmtR(it.monthly) + ' a month; the Fact Find asked for ' + fmtR(r.monthly) + '.');
    });
    calc.groupItems(state).forEach(function (g) {
      ROW = g.id;
      var where = g.provider || 'Group benefit';
      if (calc.isNum(g.lifeMultiple)) add('group.multiple', 'group', where, 'The group life is stated only as ' + g.lifeMultiple + ' x pensionable salary' + (calc.isNum(g.salary) ? ' (salary ' + fmtR(g.salary) + ')' : '') + ': check the amount with the scheme.');          // Studio 3.3 (item 3)
      if (g.kind === 'risk') schema.PILLARS.forEach(function (p) { var c = g[p.id]; if (c && isNum(c.amount) && c.amount > 0 && (c.endAge == null || c.endAge === '')) add('gaps', 'group', where, p.l + ': the age the benefit ends is not filled in (read it from the statement).'); });
      else if (g.st !== 'ff' && g.st !== 'empty' && g.employer == null && g.employee == null) add('gaps', 'group', where, 'The contributions are not filled in: a payslip (POI) is needed.');
      if (g.kind === 'risk' && g.astuteZero && g.astuteZero.list && g.astuteZero.list.length) add('gaps', 'group', where, 'Astute ' + (g.astuteZero.date || '') + ' lists ' + g.astuteZero.list.length + ' benefit' + (g.astuteZero.list.length > 1 ? 's' : '') + ' with R0: the latest amounts on file are kept. Ask the employer / insurer for a current statement.');          // round 2.7, rulebook section 6
    });
    /* Studio 3.0 (spec 5.2 rule 4): where the newest source differs from another source by more than R1 (and 1%), ONE amber line names both and says which one is used. Spec 7.4: a fund statement's own percentages that disagree with the payslip amounts. */
    calc.investments(state).forEach(function (i) { ROW = i.id; calc.sourceConflicts(i, ['gross', 'monthly']).forEach(function (c) { add('source.older', calc.isRA(i) ? 'investments' : 'investments', calc.nameNo(i.provider, i.policyNo) || 'An investment', (c.key === 'monthly' ? 'Contribution: ' : 'Value: ') + c.text + '.'); }); });
    calc.groupItems(state).forEach(function (g) {
      ROW = g.id;
      if (g.kind === 'risk') return;
      calc.sourceConflicts(g, ['value']).forEach(function (c) { add('source.older', 'group', calc.nameNo(g.provider, g.policyNo) || 'A retirement fund', 'Value: ' + c.text + '.'); });
      if (g.docvOld && g.docv && g.docv.kind === 'astute' && g.docv.v && isNum(g.docv.v.value) && isNum(g.docvOld.value) && Math.abs(g.docv.v.value - g.docvOld.value) >= 0.005) add('source.newer', 'group', calc.nameNo(g.provider, g.policyNo) || 'A retirement fund', 'Value: the newer Astute report (' + (g.docv.date || 'no date') + ') prints ' + fmtR(g.docv.v.value) + '; the older statement (' + (g.docvOld.date || 'no date') + (g.docvOld.file ? ', ' + g.docvOld.file : '') + ') printed ' + fmtR(g.docvOld.value) + ' - the newest is used (rule A2).', null, 'Newer value used');          /* Studio 3.10.17 (i) */
      var w = String(g.contribWords || ''), ee = /\bEE\s*([\d.]+)\s*%/i.exec(w), er = /\bER\s*([\d.]+)\s*%/i.exec(w);
      [[ee, g.employee, 'employee', 'EE'], [er, g.employer, 'employer', 'ER']].forEach(function (x) { if (!x[0] || !isNum(x[1])) return; var pc = parseFloat(x[0][1]); if ((pc === 0) !== (x[1] === 0)) add('fund.contrib', 'group', g.provider || 'A retirement fund', 'The statement says ' + x[3] + ' ' + x[0][1] + '%; the payslip shows ' + fmtR(x[1]) + ' p.m. ' + x[2] + ' contribution.'); });
    });
    /* Studio 3.10.30 (item 4, Paul's yes 13/12 08:35): the policy number safeguard: a number corrected because the Astute and the classic overview agree, and a number one document prints differently (only flagged) */
    (function () { var B = state.blocks; calc.numItems(state).forEach(function (it) {
      ROW = it.id; var bk = calc.active(B.policies.items).indexOf(it) >= 0 ? 'policies' : calc.active(B.investments.items).indexOf(it) >= 0 ? 'investments' : 'group', who = calc.tradeName(it.insurer || it.provider) || 'An item', me = it.policyNo || it.memberNo || '';
      if (it.numFixed && calc.digitsOf(it.numFixed.new) === calc.digitsOf(me)) add('number.fixed', bk, who + ' ' + me, 'Policy number corrected from ' + it.numFixed.old + ' to ' + it.numFixed.new + ' (' + (it.numFixed.agree || ('Astute ' + (it.numFixed.astute || '') + ' and classic overview ' + (it.numFixed.classic || ''))) + ' agree).');          /* Studio 3.10.32 (item 3): also the policy folder's name */
      calc.numDiffs(state, it).forEach(function (x) { add('number.diff', bk, who + ' ' + me, 'Policy number differs: ' + me + ' vs ' + x.no + ' (' + x.doc + (x.date ? ' ' + x.date : '') + ') - check.'); });
    }); })();
    /* Studio 3.10.31 (items 1-4): a figure that cannot be right was let go (ABI above 100, a funeral amount above R1,000,000, a group waiting period or monthly cost that is not the scheme's own): ONE amber line each */
    (state.guardFix || []).forEach(function (x) { ROW = x.id; add('guard.' + x.kind, x.block, x.who, x.text); });
    /* Studio 3.10.32 (item 1): the Astute printed only a single payment / lump sum (money paid in): it is never the value */
    calc.active(state.blocks.investments.items).concat(calc.active(state.blocks.group.items)).forEach(function (it) { var a = it.astuteNoValue; if (!a || typeof a !== 'object') return; ROW = it.id;
      add('astute.novalue', calc.active(state.blocks.investments.items).indexOf(it) >= 0 ? 'investments' : 'group', calc.nameNo(it.provider, it.policyNo) || calc.tradeName(it.provider) || 'An investment', 'Astute ' + (a.date || '') + ': ' + (isNum(a.paid) ? fmtR(a.paid) + ' is the single payment (money paid in)' : 'the single payment is money paid in') + ', not a value - ' + (isNum(it.gross) ? 'the value shown is from ' + (calc.srcWord ? calc.srcWord((it.valueSource || {}).kind) : 'another document') + (it.valueDate ? ' ' + it.valueDate : '') + '.' : 'no value on file: request a current statement.')); });
    /* Studio 3.10.31 (item 5, rule 49, Paul 13/12): an ACTIVE item on the newest Astute that is not in the Fact Find is shown (it was added from the report): ONE amber line each */
    (function () { var B = state.blocks; [['policies', B.policies.items], ['investments', B.investments.items], ['group', B.group.items]].forEach(function (x) { calc.active(x[1]).forEach(function (it) {
      if (!it.fromAstute || it.ffKey) return; ROW = it.id;
      add('astute.notff', x[0], calc.nameNo(it.insurer || it.provider, it.policyNo) || calc.tradeName(it.insurer || it.provider) || 'An Astute entry', 'Astute ' + (it.fromAstute.date || '') + ': not in the Fact Find - add it there too.');
    }); }); })();
    /* Studio 3.10.65 (Paul 19/12): the newest Astute report with no summary of its own (none, one of an older report, or one of another report): ONE amber line, on the Studio only; with its summary, each figure the Studio's own reading of the report gives differently: one amber line each */
    (function () { var a = state.header && state.header.astuteSum; if (!a || typeof a !== 'object') return; ROW = null;
      if (a.status && a.status !== 'used') add('astute.nosummary', 'investments', 'Astute report', 'No Astute summary for the ' + (a.date ? a.date + ' ' : '') + 'report - run the summary' + (a.status === 'other' && a.summary ? ' (' + a.summary + ' is not this report\u2019s: ' + (a.why || 'another report') + ')' : a.status === 'older' && a.why ? ' (' + a.why + ')' : '') + '.');
      (Array.isArray(a.diffs) ? a.diffs : []).forEach(function (d) { add('astute.sumdiff', 'investments', 'Astute report', String(d)); });
    })();
    /* Studio 3.10.30 (item 1, Paul 13/12 08:32): a Fact Find investment or fund row of a provider the newest Astute has no active policy with is not shown: ONE amber line each, on the Studio only */
    calc.notActiveItems(state).forEach(function (i) { ROW = i.id; var na = calc.notActive(state, i); add('astute.none', i.kind && i.kind !== 'ra' && !calc.isRA(i) && calc.groupItems(state).indexOf(i) >= 0 ? 'group' : 'investments', calc.nameNo(i.provider, i.policyNo) || calc.tradeName(i.provider) || 'A Fact Find row', (na.inactive ? 'Astute ' + (na.date || '') + ': ' + (calc.nameNo(i.provider, i.policyNo) || calc.tradeName(na.provider)) + ' is listed as Inactive - not shown as a current investment.' : 'Astute ' + (na.date || '') + ': ' + calc.tradeName(na.provider) + ' has no active policy - the Fact Find row is not shown.')); });
    calc.investments(state).forEach(function (i) {
      ROW = i.id;
      if (calc.notActive(state, i)) return;
      if (i.st !== 'ff' && i.st !== 'empty' && i.aci == null) add('gaps', 'investments', calc.nameNo(i.provider, i.policyNo) || 'An investment', 'The annual contribution increase is not filled in: look for it on the schedule (type Not on document if it is not there).');
    });
    /* Studio 3.5 (Paul 14:57): a figure taken from the newest overview or the newest old Fact Find stays to check until the adviser ticks its line; one from the current Fact Find is said as a note */
    var oldOwners = calc.active(state.blocks.policies.items).map(function (it) { return { o: it, block: 'policies', where: calc.nameNo(it.insurer, it.policyNo) || 'A policy' }; });
    schema.QUOTE_KINDS.forEach(function (k) { var b = schema.blockOfQuote[k]; calc.quotes(state, b).forEach(function (q) { oldOwners.push({ o: q, block: b, where: qLabel(q) }); }); });
    /* Studio 3.10.15 (items D, as narrowed by Paul 21:04, and E): a current BrightRock policy's debt line against the current Fact Find. No matching Fact Find debt: ONE amber note, the cover is named and Paul decides whether it must change;
       the instalment is NOT removed (Paul's order stays: the Fact Find, then the classic overview as the second reference, a difference amber). A matched debt the Fact Find names differently: the schedule's name stays on the table, the Fact Find's name is one small amber note here only (rule 35). */
    var ffDebtsNow = (facts && facts.debts) || [];
    if (ffDebtsNow.length) calc.active(state.blocks.policies.items).forEach(function (it) {
      if (!/bright/i.test(String(it.insurer || ''))) return;
      var where = calc.nameNo(it.insurer, it.policyNo) || 'A policy', lines = calc.activeLines(it), pairs = calc.matchDebts(lines, ffDebtsNow, { byKind: true }).pairs;
      lines.forEach(function (l) {
        if (l.type !== 'debt') return;
        var p = pairs.filter(function (x) { return x.line === l; })[0], lump = calc.lineVal(l, 'life', 'lump');
        if (!p) { ROW = it.id; add('debt.gone', 'policies', where, 'The policy covers ' + (l.debt || 'a debt') + (calc.isNum(lump) ? ' (' + fmtR(lump) + ')' : '') + '; the Fact Find no longer lists it - check whether the cover must change.', l.id, 'Not in the Fact Find'); return; }
        var ffName = String(p.ff.desc || p.ff.type || '').trim();
        if (ffName && l.debt && norm(ffName) !== norm(l.debt) && !calc.sameDebtName(ffName, l.debt)) { ROW = it.id; add('debt.ffname', 'policies', where, (l.debt || 'Debt') + ': Fact Find: ' + ffName + (p.ff.prov ? ' (' + p.ff.prov + ')' : '') + '.', l.id, 'Fact Find: ' + ffName); }
        else if (l.docDebt && norm(l.docDebt) !== norm(l.debt)) { ROW = it.id; add('debt.ffname', 'policies', where, l.debt + ': the schedule names it ' + l.docDebt + '; the Fact Find\u2019s name is shown.', l.id, 'Schedule: ' + l.docDebt); }          /* Studio 3.10.16 (item 2, rule B4): the Fact Find's name is on the table; the schedule's own wording here only */
      });
    });
    /* Studio 3.10.5 (Paul 08/12 18:39, item 4): cession letters (amber): a letter whose bank or ceded amount does not match a debt line of its policy; a letter whose policy is not on this overview; a debt line to be ceded with no letter */
    calc.active(state.blocks.policies.items).forEach(function (it) {
      var where = calc.nameNo(it.insurer, it.policyNo) || 'A policy', debts = calc.activeLines(it).filter(function (l) { return l.type === 'debt'; });
      calc.cessionsOf(it).forEach(function (c) {
        if (debts.some(function (l) { return calc.cessionFor({ cessions: [c] }, l); })) return;
        var same = debts.filter(function (l) { return calc.sameBank(c.bank, l.bank); })[0];
        if (same) add('cession.match', 'policies', where, 'Cession letter ' + c.file + ': the amount ceded to ' + c.bank + ' does not fit the cover on ' + (same.debt || 'the debt line') + '.', same.id, 'The amount ceded in the letter does not fit this line\'s cover');
        else add('cession.match', 'policies', where, 'Cession letter ' + c.file + ': its bank (' + (c.bank || 'not printed') + ') does not match the bank of any debt line on this policy.');
      });
      if (!/bright/i.test(String(it.insurer || ''))) return;
      debts.forEach(function (l) {
        if (l.paidBy === 'spouse' || !(l.ip && typeof l.ip === 'object' && isNum(l.ip.monthly) && l.ip.monthly > 0) || calc.cessionFor(it, l)) return;
        add('cession.missing', 'policies', where, (l.debt || 'A debt') + ': ' + calc.toCedeText(l) + ', but no cession letter was found in the policy folder.', l.id, 'No cession letter found');
      });
    });
    ((state.settings && state.settings.cessionsLoose) || []).forEach(function (c) { add('cession.loose', 'policies', 'Cession letter', c.file + ': its policy number (' + (c.policyNo || 'not printed') + ') is not on this overview.'); });
    /* Studio 3.10.5 (Paul 08/12 18:34, 1a): a debt's Monthly instalment shows the Fact Find's figure; when the newest classic overview prints a different one for the same debt, an amber check names both figures and both sources for Paul */
    oldOwners.forEach(function (ow) {
      calc.activeLines(ow.o).forEach(function (l) {
        if (l.type === 'debt' && l.paidBy !== 'spouse' && /bright/i.test(String(ow.o.insurer || '')) && !l.oldsrc && l.life && typeof l.life === 'object' && !isNum(l.life.monthly) && l.life.monthly !== 'N/A') {          // neither the Fact Find nor the classic overview has it
          if (!ow.o.kind) { add('debt.inst', ow.block, ow.where, (l.debt || 'A debt') + ': the Monthly instalment is not in the classic overview or an older Fact Find (a schedule never takes the current Fact Find\u2019s).', l.id, 'Monthly instalment not in the classic overview or an older Fact Find'); return; }          // Studio 3.10.24 (item 1)
          add('debt.inst', ow.block, ow.where, (l.debt || 'A debt') + ': the Monthly instalment is not in the Fact Find or the classic overview.', l.id, 'Monthly instalment not in the Fact Find or the classic overview'); return;
        }
        if (l.type !== 'debt' || !l.ovInst || !isNum(l.ovInst.v) || l.paidBy === 'spouse') return;
        if (calc.lumpLike(l.ovInst.v, l, ow.o)) return;          /* Studio 3.10.17 (g): a lump sum an earlier reading took for the instalment: no amber */
        var src = l.oldsrc && (l.oldsrc['life.monthly'] || l.oldsrc['lsd.monthly']), cell = l.life && typeof l.life === 'object' ? l.life : l.lsd, m = cell && cell.monthly;
        if (!src || src.kind !== 'factfind-json' || !isNum(m) || Math.abs(m - l.ovInst.v) < 0.005) return;
        var ov = String(l.ovInst.file || 'the classic overview') + (l.ovInst.date ? ' ' + l.ovInst.date : ''), txt = 'Monthly instalment: the Fact Find has ' + fmtR(m) + ', the classic overview has ' + fmtR(l.ovInst.v);
        add('debt.inst', ow.block, ow.where, (l.debt || 'A debt') + ': ' + txt + ' (' + String(src.file || 'the Fact Find') + '; ' + ov + ').', l.id, txt);
      });
    });
    /* Studio 3.5 (Paul 14:47): the source of a figure taken from the newest overview is ONE line per document here, and nowhere on the tables */
    var bySrc = {}, order = [];
    oldOwners.forEach(function (ow) {
      calc.activeLines(ow.o).forEach(function (l) {
        if (l.via) Object.keys(l.via).forEach(function (key) {          // another source of a figure (the quote's BrightRock e-mail): named here too, never on the table
          var t = l.via[key]; if (typeof t !== 'string' || !t || (l.oldsrc && l.oldsrc[key]) || (key === 'lsd.monthly' && l.via['life.monthly'])) return;
          var k2 = 'via|' + t; if (!bySrc[k2]) { bySrc[k2] = { src: { file: '', date: '' }, via: t, ow: ow, line: l, items: [] }; order.push(k2); }
          bySrc[k2].items.push(ow.where + ': ' + ((schema.lineTypesById[l.type] || {}).l || l.type) + (l.type === 'debt' && l.debt ? ' ' + l.debt : ''));
        });
        if (!l.oldsrc) return;
        Object.keys(l.oldsrc).forEach(function (key) {
          if (key === 'lsd.monthly' && l.oldsrc['life.monthly']) return;          // the debt's one instalment is one figure
          if (l.type === 'debt' && /\.monthly$/.test(key) && l.oldsrc[key] && l.oldsrc[key].kind === 'factfind-json') return;          /* Studio 3.10.5 (the Fix Skills chat's test): the Fact Find IS the source of a debt's instalment: not listed */
          var src = l.oldsrc[key] || {}, done = l.st === 'confirmed' || src.kind === 'factfind-json', k = (src.file || '') + '|' + (src.date || '') + '|' + (src.kind || '') + '|' + (done ? 'n' : 'c');
          if (!bySrc[k]) { bySrc[k] = { src: src, done: done, ow: ow, line: l, items: [] }; order.push(k); }
          var lab = ((schema.lineTypesById[l.type] || {}).l || l.type) + (l.type === 'debt' && l.debt ? ' ' + l.debt : '');
          bySrc[k].items.push(ow.where + ': ' + lab + ' ' + (key === 'waiting' ? 'waiting period' : l.type === 'debt' ? 'monthly instalment' : 'income portion p.m.'));
        });
      });
    });
    /* Studio 3.10.3 (Paul 08/12, item 1b): a figure taken from an overview block whose number differs from the quote's, matched by its figures: ONE amber check per quote, until the line is ticked */
    var proofSeen = {};
    oldOwners.forEach(function (ow) {
      calc.activeLines(ow.o).forEach(function (l) {
        if (!l.oldsrc || l.st === 'confirmed') return;
        Object.keys(l.oldsrc).forEach(function (key) { var src = l.oldsrc[key] || {}; if (!src.proof || proofSeen[ow.o.id]) return; proofSeen[ow.o.id] = 1; ROW = ow.o.id; add('oldmatch', ow.block, ow.where, src.proof + ' (' + (src.file || 'the overview') + '). Tick the line once it is right.', l.id, 'Matched by its figures'); });
      });
    });
    order.forEach(function (k) {
      var g = bySrc[k], n = g.items.length; ROW = g.ow.o.id;
      if (g.src.kind === 'factfind-json') { add('src.note', g.ow.block, g.ow.where, n + (n === 1 ? ' figure' : ' figures') + ' not on the document taken from the current Fact Find ' + (g.src.file || '') + ': ' + g.items.join('; ') + '.', g.line.id, 'From the Fact Find'); return; }
      if (g.via) { add('src.note', g.ow.block, g.ow.where, n + (n === 1 ? ' figure' : ' figures') + ' not on the document taken ' + g.via + ': ' + g.items.join('; ') + '.', g.line.id, 'Taken ' + g.via); return; }          // the quote's own e-mail: said, not counted
      add(g.done ? 'src.note' : 'oldfig', g.ow.block, g.ow.where, n + (n === 1 ? ' figure' : ' figures') + ' not on the document taken from ' + (/fact ?find/i.test(g.src.file || '') ? 'the newest old Fact Find ' : 'the newest overview ') + (g.src.file || '') + (g.src.date ? ' (' + g.src.date + ')' : '') + ': ' + g.items.join('; ') + (g.done ? '.' : '. Tick each line once it is right.'), g.line.id, 'From the ' + (/fact ?find/i.test(g.src.file || '') ? 'old Fact Find' : 'overview'));          // to check until the adviser ticks the line; afterwards still named, as a note
    });
    /* Studio 3.2 (item 10, Paul): the BrightRock income balance rule, on the initial FNA and the current policy schedule only: ONE amber check with the three totals, the lines behind each and the missing line */
    oldOwners.forEach(function (ow) {
      var b = calc.incomeBalance(ow.o); if (!b || b.ok) return;
      ROW = ow.o.id;
      var part = function (pid, word) { return word + ' ' + fmtR(b.totals[pid]) + ' p.m. (' + (b.behind[pid].join(' + ') || 'no lines') + ')'; };
      var miss = b.missing.map(function (m) { return m.text; });
      if (!b.missing.length) { add('balance', ow.block, ow.where, 'The income does not balance: ' + part('life', 'Life cover') + '; ' + part('lsd', 'Lump sum disability') + '; ' + part('ip', 'Income protector') + '. ' + (b.printed ? 'Every figure was checked against the quote\'s own text: the quote itself prints figures that do not balance.' : 'No figure is missing: one was probably read wrong; compare the lines with the quote.'), null, b.printed ? 'Does not balance on the quote itself' : 'Does not balance: a figure read wrong?'); return; }          /* Studio 3.10.7 (Paul 09:54): never "information is missing" when nothing is */
      add('balance', ow.block, ow.where, 'The income does not balance: ' + part('life', 'Life cover') + '; ' + part('lsd', 'Lump sum disability') + '; ' + part('ip', 'Income protector') + '. ' + (miss.length ? 'Missing: ' + miss.join('; ') + '.' : 'No line is empty: check the income portions (child care, death-related) against the document.'), null, 'Does not balance: ' + (miss.length ? miss.join('; ') + ' missing' : 'check the income portions'));
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.7 (Paul 10:41): a document read again gave another figure than the one Paul ticked or typed: both named, his kept */
      var say = function (what, k, d) { ROW = ow.o.id; add('reread.diff', ow.block, ow.where, (what ? what + ' ' : '') + k.replace('.monthly', ' (monthly)').replace('.lump', '') + ': you ticked or typed ' + (calc.isNum(d.kept) ? calc.fmtR2(d.kept) : d.kept) + '; the document read again gives ' + (d.doc == null || d.doc === '' ? 'nothing' : calc.isNum(d.doc) ? calc.fmtR2(d.doc) : d.doc) + ' (yours is kept: change it if the document is right).', null, 'Read again: differs from yours'); };
      if (ow.o.keptDiff) Object.keys(ow.o.keptDiff).forEach(function (k) { say('', k, ow.o.keptDiff[k]); });
      calc.activeLines(ow.o).forEach(function (l) { if (l.keptDiff) Object.keys(l.keptDiff).forEach(function (k) { say((l.debt || l.label || l.type) + ':', k, l.keptDiff[k]); }); });
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.16 (item 1, Paul's rule A9): the newest classic overview's figure is used; an older classic overview that printed another figure for the SAME line is named (both figures, both dates) */
      var dk = function (x) { var p = schema.parseDMY(x || ''); return p ? p.y * 10000 + p.m * 100 + p.d : 0; };
      calc.activeLines(ow.o).forEach(function (l) {
        if (!l.ovFigs || typeof l.ovFigs !== 'object') return;
        Object.keys(l.ovFigs).forEach(function (k) {
          var list = (Array.isArray(l.ovFigs[k]) ? l.ovFigs[k] : []).filter(function (x) { return x && isNum(x.v); }).slice().sort(function (a, b) { return dk(b.date) - dk(a.date); }); if (list.length < 2) return;
          var top = list[0], olds = list.slice(1).filter(function (x) { return Math.abs(x.v - top.v) >= 0.005 && dk(x.date) < dk(top.date); }); if (!olds.length) return;
          var what = l.type === 'debt' ? (l.debt || 'Debt') + ' instalment' : l.type === 'death' ? 'Death-related income portion' : ((schema.lineTypesById[l.type] || {}).l || l.type);
          ROW = ow.o.id; add('old.ovdiff', ow.block, ow.where, what + ': the newest classic overview (' + (top.date || 'no date') + ') prints ' + calc.fmtR2(top.v) + '; ' + olds.map(function (x) { return 'an older one (' + (x.date || 'no date') + ') printed ' + calc.fmtR2(x.v); }).join('; ') + ' - the newest is used.', l.id, 'Older overview differs');
        });
      });
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.16 (item 7, flaw 10, Paul's rule A3): the newest document's figure replaced one Paul only ticked (never one he typed): both named, until he ticks again */
      var fig = function (v) { return v == null || v === '' ? 'nothing' : calc.isNum(v) ? calc.fmtR2(v) : String(v); };
      var say = function (what, k, d) { ROW = ow.o.id; add('reread.newer', ow.block, ow.where, (what ? what + ' ' : '') + k.replace('.monthly', ' (monthly)').replace('.lump', '') + ': the newest document gives ' + fig(d.doc) + '; you had ticked ' + fig(d.was) + ' (not typed), so the document\u2019s figure is used.', null, 'Read again: the newest document\u2019s figure'); };
      if (ow.o.docWins && !(ow.o.st === 'confirmed' && ow.o.by === 'person')) Object.keys(ow.o.docWins).forEach(function (k) { say('', k, ow.o.docWins[k]); });
      calc.activeLines(ow.o).forEach(function (l) { if (l.docWins && !(l.st === 'confirmed' && l.by === 'person')) Object.keys(l.docWins).forEach(function (k) { say((l.debt || l.name || l.label || l.type) + ':', k, l.docWins[k]); }); });
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.11 (item 11, Paul 10/12 10:04): each child's own figures */
      var F = function (v) { return v == null || v === '' ? 'nothing' : calc.isNum(v) ? calc.fmtR2(v) : String(v); }, W = function (k) { return k.replace('life.lump', 'life cover').replace('lsd.lump', 'lump sum disability').replace('life.monthly', 'income portion (life cover)').replace('lsd.monthly', 'income portion (lump sum disability)'); };
      calc.activeLines(ow.o).forEach(function (l) {
        var hf0 = l.type === 'household' && l.fixed && l.fixed['life.lump'], hf = hf0 && /^household-/.test(hf0.from || '') ? { was: hf0.was, now: hf0.now, how: hf0.from === 'household-text' ? 'text' : 'total' } : null;          // Studio 3.10.24 (item 2): the existing key line.fixed, no new key
        if (hf) { ROW = ow.o.id; add('household.life', ow.block, ow.where, 'Household: life cover read as ' + F(hf.was) + ' (the "That\u2019s permanent" amount, lump sum disability); the ' + (hf.how === 'text' ? 'document\u2019s own text prints ' + F(hf.now) + ' under "That\u2019s caused by death"' : 'document\u2019s printed total life cover leaves no room for it') + ', so ' + F(hf.now) + ' is used.', l.id, 'Household life cover corrected from the document'); return; }
        if (l.type !== 'child') return; var who = 'Child ' + (l.name || '');
        (l.childFix || []).forEach(function (x) { ROW = ow.o.id; add('child.text', ow.block, ow.where, who + ': ' + W(x.k) + ' read as ' + F(x.was) + '; the quote\u2019s own text prints ' + F(x.now) + ' for this child (the text\u2019s figure is used).', null, 'Child figures corrected from the quote'); });
        if (l.childKept) Object.keys(l.childKept).forEach(function (k) { var d = l.childKept[k]; ROW = ow.o.id; add('child.kept', ow.block, ow.where, who + ': ' + W(k) + ': the quote read again gives ' + F(d.doc) + '; the earlier reading, which the Fact Find confirmed, gave ' + F(d.kept) + ' (kept: compare with the quote).', null, 'Read again: child figures differ'); });
      });
      var kids = calc.activeLines(ow.o).filter(function (l) { return l.type === 'child'; }), sig = function (l) { return ['life', 'lsd'].map(function (pid) { var c = l[pid] || {}; return [c.lump, c.monthly].join('/'); }).join('|'); };
      var same = kids.length > 1 && kids.some(function (a, i) { return kids.some(function (b, j) { return j > i && String(a.name || '').toLowerCase() !== String(b.name || '').toLowerCase() && sig(a) === sig(b) && /[1-9]/.test(sig(a)) && !(a.match === 'factfind' && b.match === 'factfind'); }); });          // the Fact Find giving both children the same costs explains it
      if (same) { ROW = ow.o.id; add('child.same', ow.block, ow.where, 'The child lines ' + kids.map(function (k) { return k.name; }).filter(Boolean).join(' and ') + ' have exactly the same figures: each child\u2019s own figures should be checked against the quote.', null, 'Two children, one set of figures'); }
      /* Studio 3.10.16 (item 6, flaw 4): two child lines with ONE name while the Fact Find has different children: neither the quote's own figures nor the ages proved which child each line is */
      var ffk = (facts && facts.children) || [], nm = function (l) { return norm(String(l.name || '').trim().split(/\s+/)[0] + ' ' + String(l.sname || '')); };
      var twice = kids.filter(function (l) { return String(l.name || '').trim() && kids.filter(function (o) { return nm(o) === nm(l); }).length > 1; });
      if (twice.length && ffk.length > 1) { ROW = ow.o.id; add('child.samename', ow.block, ow.where, twice.length + ' child lines carry the name ' + (twice[0].name + ' ' + (twice[0].sname || '')).trim() + '; the Fact Find\u2019s children are ' + ffk.map(function (c) { return (c.name + ' ' + (c.sname || '')).trim(); }).join(' and ') + ': check which line is which child.', null, 'Two children, one name'); }
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.7 (Paul 10:36, rule 2): an income portion of a BrightRock quote that is not printed on the quote, named */
      calc.unprintedOf(ow.o, ow.o.printCheck).forEach(function (u) {          /* Studio 3.10.15 (item G3): never a figure from the e-mail or the classic overview */ var l = calc.activeLines(ow.o).filter(function (x) { return x.id === u.line; })[0]; if (!l) return; ROW = ow.o.id;
        add('quote.printed', ow.block, ow.where, (l.label || l.type) + ': the ' + ({ life: 'life cover', lsd: 'lump sum disability', ip: 'income protector' }[u.pillar]) + ' income portion ' + calc.fmtR2(u.v) + ' is not printed on the quote: check it against the quote.', l.id, 'Not printed on the quote'); });
    });
    oldOwners.forEach(function (ow) {          /* Studio 3.10.7: a figure corrected from the quote's own text, amber until ticked */
      calc.activeLines(ow.o).forEach(function (l) { if (!l.fixed || (l.st === 'confirmed' && l.by === 'person')) return; ROW = ow.o.id;
        Object.keys(l.fixed).forEach(function (k) { var f = l.fixed[k], ff = f.from === 'factfind'; if (/^household-/.test(f.from || '')) return;          // Studio 3.10.24 (item 2): named once, by household.life
 add('balance.fixed', ow.block, ow.where, (l.debt || l.label || l.type) + ': ' + (ff ? 'corrected from the Fact Find: was ' + calc.fmtR2(f.was) + ', the Fact Find says ' + calc.fmtR2(f.now) : 'corrected from the quote: was ' + calc.fmtR2(f.was) + ', the quote prints ' + calc.fmtR2(f.now)) + '.', l.id, ff ? 'Corrected from the Fact Find' : 'Corrected from the quote'); }); });
    });
    ROW = null;
    if (state.factFind && state.factFind.changed > 0) add('ff.changed', null, 'Fact Find', 'The Fact Find changed: ' + state.factFind.changed + (state.factFind.changed === 1 ? ' item' : ' items') + ' since it was last read.');

    if (h.previous) {                                                                                   // a review year: what was carried over from last year's overview and still waits for its latest document
      var waiting = 0;
      ['policies', 'group', 'investments', 'goals', 'other'].forEach(function (bid) { calc.active(B[bid].items).forEach(function (it) { if (it.src && it.src.kind === 'previous' && it.st === 'verify') waiting++; }); });
      if (waiting) add('review.carried', 'policies', 'Review of ' + (h.previous.date || 'last year'), waiting + (waiting === 1 ? ' item was' : ' items were') + ' carried over from last year\'s overview and still ' + (waiting === 1 ? 'waits' : 'wait') + ' for the latest schedule or statement (a document replaces it; typing a figure checks it).');
    }
    var notes = emptyNotes(state, opts);
    /* Studio 3.5.3 (item 2, Paul): a check Paul has accepted leaves the card, the count and the dot; it stays only in the Checks panel as "accepted by Paul". It is kept by its words, which carry its figures, so it comes back
       by itself when the figures change (a new reading, other lines) and never on a reload or a second Load of the same figures. */
    var acc0 = (state.settings && state.settings.accepted) || {}, acc = {}, live = [], accd = [], once = {};
    Object.keys(acc0).forEach(function (k) { var sk = calc.stableAcceptKey(k); if (!acc[sk]) acc[sk] = acc0[k]; });          /* Studio 3.10.15 (item H): a tick saved under the full words (before 3.10.15) is read by its stable key */
    out = out.filter(function (p) { var k = [p.id, p.block, p.where, p.message].join('|'); if (once[k]) return false; once[k] = 1; return true; });          /* Studio 3.10.12 (item 4): every check in the Checks panel ONCE (the same words about the same document are one check) */
    out.forEach(function (p) { var a = acc[checkKey(p)]; if (a) { p.accepted = a; accd.push(p); } else live.push(p); });
    return { problems: live, accepted: accd, dots: dots(state, live, notes), notes: notes, byBlock: byBlock(live), matched: matched };
  }
  /* What a block says when it was checked and nothing is there (Paul, 23 November): a short comment under the block's name in the menu, and a RED dot when the whole block is empty.
     A block that follows the Fact Find is checked once the Fact Find has been read; the FNA and the reduced quotes (documents only) once the page has looked through a folder or a document (opts.ran).
     Each note is { text, all }: all = nothing at all is there (red); a half-empty block (group benefits there, no personal investments) has the comment and keeps its own dot. kind 'na': not needed (dashed). */
  function emptyNotes(state, opts) {
    var n = {}, ff = state.factFind && state.factFind.facts, ran = !!(opts && opts.ran), B = state.blocks || {}, asked = (ff && ff.asked) || {};
    var done = opts && opts.done, say = function (id, text, all, kind) { if (done && !done[id]) return; n[id] = { text: text, all: !!all, kind: kind || (all ? 'red' : 'part') }; };
    if (ff && !calc.policies(state).length) say('policies', 'No current policies', true);
    /* Round 2.2 (Paul, 25 November 18:48): a quote block that is not NEEDED (calc.needed, round 2.4: what the Fact Find asked for, or a block that holds a quote; derived, never ticked) says "Not asked for" and is never red; a needed one that is still empty is outstanding (red once the folder was searched and nothing was found);
       when nothing is known (no Fact Find read yet: needed.on is null) the earlier messages stand. */
    var nd = function (id) { return calc.needed(state, id).on; }, notAsked = function (id) { say(id, 'Not asked for', false, 'na'); }, notYet = function (id) { say(id, 'Asked for: not loaded yet', false, 'part'); };
    if (!calc.quotes(state, 'fna').length) { if (nd('fna') === false) notAsked('fna'); else if (ran) say('fna', 'No FNA quote found', true); else if (nd('fna') === true) notYet('fna'); }
    if (ff || ran) {
      var gi = calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; }).length;          // Studio 3.0 (spec 7.2): the group page holds the group benefits only (investments and retirement funds have their own pages)
      if (!gi) say('group', 'No group benefits in place.', true);
    }
    if (!calc.quotes(state, 'shortfallQuote').length) {
      if (!calc.hasGroupRisk(state)) { if (ff || ran) say('shortfallQuote', 'Not needed: no group risk', false, 'na'); }
      else if (nd('shortfallQuote') === false) notAsked('shortfallQuote');
      else if (nd('shortfallQuote') === null && ff && !asked.sf) say('shortfallQuote', 'No shortfall quote requested', true);
      else if (ran) say('shortfallQuote', 'No shortfall quote found', true);
      else if (nd('shortfallQuote') === true) notYet('shortfallQuote');
    }
    if (ff || ran) schema.SV_KINDS.forEach(function (k) {                                                   // round 2.0: nothing red about an empty servicing block that nobody asked for; round 2.2: one that was asked for is outstanding
      var id = schema.blockOfQuote[k]; if (calc.quotes(state, id).length) return;
      if (nd(id) === true) { if (ran) say(id, 'Asked for: none found in the folder', true); else notYet(id); } else if (nd(id) === false) notAsked(id); else say(id, 'Not requested', false, 'na');
    });
    if (!calc.quotes(state, 'reduced').length) { if (nd('reduced') === false) notAsked('reduced'); else if (ran) say('reduced', 'No reduced quotes found', true); else if (nd('reduced') === true) notYet('reduced'); }
    if (!calc.quotes(state, 'comparative').length) {
      if (nd('comparative') === false) notAsked('comparative');
      else if (nd('comparative') === null && ff && !asked.comparative) say('comparative', 'No comparative quotes', true);
      else if (ran) say('comparative', 'No comparative quote found', true);
      else if (nd('comparative') === true) notYet('comparative');
    }
    if (ff && !calc.shownInvestments(state).length) say('investments', 'No personal investments in place.', true);
    if (ff) {                                                                                                // round 2.2: a proposal counts only once a document or the adviser filled it (the Fact Find's own row is the request)
      var pLoaded = calc.proposalsLoaded(state).length, pAny = calc.active((B.proposed || {}).items).length, pn = nd('proposed');
      if (pn === false) { if (!pLoaded) notAsked('proposed'); } else if (pn === true) { if (!pLoaded) { if (ran) say('proposed', 'Asked for: no proposal found', true); else notYet('proposed'); } } else if (!pAny) say('proposed', 'No proposed investments', true);
    }
    if (ff && !calc.pageShown(state, 'goals')) say('goals', 'No goal analysis requested', true);
    var un = (opts && opts.unopened) || {};                                                                  // round 2.3: a file that was FOUND but could not be opened must not make its block say "none found"
    Object.keys(un).forEach(function (id) {
      var cur = n[id]; if (!un[id] || !un[id].length || !cur) return;                                          // nothing to correct: the block holds something (round 2.4: a file in the list was ticked, so a block nobody asked for was ADDED by the adviser and still says it could not be opened)
      n[id] = { text: 'Found, but could not be opened: ' + un[id].join(', '), all: false, kind: 'part', unopened: true };
    });
    var holds = function (it) { return ['company', 'product', 'policyNo', 'note'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || calc.isNum(it.premium); };            // an item the Fact Find only marked "not ours" holds nothing
    if (ff && calc.active((B.other || {}).items).length && !calc.active((B.other || {}).items).some(holds)) say('other', 'No medical aid, gap cover, will or short-term recorded', true);
    return n;
  }
  /* The Checks panel (Paul, 22 November): one line for each document read, e.g. "BrightRock FNA CP 100000031 checked", and one for its change moment pay-out, instead of the long list of every single check.
     A line is checked (every row of the document checked, nothing flagged), to check (rows still amber, or something differs from the Fact Find or from Paul's standards) or waiting (nothing read or typed yet).
     The documents are every quote and every item that a document filled (a schedule, a statement, a proposal, a report); an item that still only has the Fact Find's figures has no document yet. */
  function docLines(state, problems) {
    var out = [], B = state.blocks || {}, probs = realOnes(problems);
    function make(block, title, rows, own) {
      var toCheck = rows.filter(function (r) { return r && (r.st === 'verify' || r.st === 'ff'); }).length, flagged = own.length, any = rows.some(function (r) { return r && (r.st === 'confirmed' || r.st === 'verify' || r.st === 'ff'); });
      var st = toCheck || flagged ? 'tocheck' : (rows.some(function (r) { return r && r.st === 'confirmed'; }) ? 'checked' : 'waiting');
      var text = st === 'checked' ? title + ' checked' : st === 'waiting' ? title + ': waiting for its figures' : title + ': ' + [toCheck ? toCheck + ' to check' : '', flagged ? flagged + (flagged === 1 ? ' difference' : ' differences') + ' flagged' : ''].filter(Boolean).join(', ');
      out.push({ block: block, title: title, state: st, toCheck: toCheck, flagged: flagged, text: text, tip: own.map(function (p) { return p.message; }).join(' ') || (any ? '' : 'Nothing has been read or typed for this yet.') });
    }
    schema.QUOTE_KINDS.forEach(function (kind) {
      var block = schema.blockOfQuote[kind];
      calc.quotes(state, block).forEach(function (q) {
        var where = qLabel(q), own = probs.filter(function (p) { return p.block === block && p.where === where; });
        make(block, qTitle(q), [q].concat(calc.activeLines(q)), own.filter(function (p) { return p.id !== 'cmp.match'; }));
        if (q.cmp) make(block, qTitle(q) + ' change moment pay-out', [q.cmp], own.filter(function (p) { return p.id === 'cmp.match'; }));
      });
    });
    var named = { policies: function (i) { return [i.insurer || 'Policy', i.policyNo].filter(Boolean).join(' '); }, group: function (i) { return (schema.GROUP_KINDS[i.kind] || 'Group') + ' ' + (i.provider || ''); }, investments: function (i) { return [i.provider || 'Investment', i.product].filter(Boolean).join(' '); },
      proposed: function (i) { return [i.type, i.provider, i.quote ? 'Quote ' + i.quote : ''].filter(Boolean).join(' '); }, goals: function (i) { return i.kind === 'rgar' ? 'Retirement Goal Analysis Report' : 'Education Goal Analysis Report'; } };
    Object.keys(named).forEach(function (block) {
      calc.active((B[block] || {}).items).forEach(function (it) {
        var k = it.src && it.src.kind; if (!it.src || !it.src.file || k === 'factfind' || k === 'previous' || k === 'typed') return;
        var title = named[block](it), where = block === 'policies' ? it.insurer : block === 'group' ? it.provider : block === 'investments' ? it.provider : it.provider;
        make(block, title, [it].concat(calc.activeLines(it)), probs.filter(function (p) { return p.block === block && where && p.where === where; }));
      });
    });
    return out;
  }
  /* A line the quote gives is checked by the page (Paul, 22 and 23 November). The quote is the document, so a line that is IN the quote is confirmed (green tick) whether or not the Fact Find has anything like it:
     household needs, death-related needs, additional expense (dread) and the plain benefit lines (match "quote"). A child or a debt line is held to the Fact Find: where the two agree (name, bank, amounts) it is confirmed
     (match "factfind"); one that differs, or that is in the quote and not in the Fact Find, shows "to check" with its reason. Only a line the page itself read (st verify, by page) is touched; a person's typing stays.
     The quote's own row is confirmed too (st only, no key) when nothing at all is flagged for it. Returns how many lines were checked. */
  function autoMatch(state, q) {
    var res = run(state), n = 0, flagged = {}, where = qLabel(q), block = schema.blockOfQuote[q.kind], hold = 0;
    realOnes(res.problems).forEach(function (p) { if (p.line) flagged[p.line] = 1; });          // a note (where a figure came from) never holds a line amber
    calc.activeLines(q).forEach(function (l) {
      if (l.st !== 'verify' || l.by !== 'page') return;
      if (l.oldsrc && Object.keys(l.oldsrc).some(function (k) { return l.oldsrc[k] && l.oldsrc[k].kind !== 'factfind-json'; })) return;          // Studio 3.5: a figure from the newest overview or old Fact Find stays to check until the adviser ticks it
      if (l.type === 'child' || l.type === 'debt') { if (res.matched[l.id] && !flagged[l.id]) { l.st = 'confirmed'; l.match = 'factfind'; n++; } }
      else if (!flagged[l.id]) { l.st = 'confirmed'; l.match = 'quote'; n++; }
    });
    res = run(state);
    hold = realOnes(res.problems).filter(function (p) { return p.block === block && p.where === where; }).length;
    if (!hold && q.st === 'verify' && q.by === 'page' && calc.activeLines(q).length && !calc.activeLines(q).some(function (l) { return l.st === 'verify' || l.st === 'ff'; })) { q.st = 'confirmed'; }
    return n;
  }
  /* Every quote already in the overview is brought up to the current rules (round 3, 23 November): a file saved, or a draft restored, by an older version gets its dread line without life cover, its income portions of 0, and its lines ticked by the quote
     (a quote read by 0.9 had them "to check"). Returns how many things changed. */
  /* A debt's instalment the quote did not print (round 4, 23 November): the same debt has one instalment, so it is taken from the client's OTHER BrightRock quote of that debt (same name, abbreviations set aside), else from the Fact
     Find's debt, and the line says where it came from (via). Only a line the page read from a quote, and only a box that is empty or "Not found". Returns how many were filled. */
  var KIND_WORD = { fna: 'FNA quote', shortfall: 'shortfall quote', reduced: 'reduced quote' };
  /* Studio 3.0 (spec 4.3): a debt line's name and bank come from the document; where the document lacks them, from the matching Fact Find debt (by name, then amount). Never blank when the Fact Find has them. Only empty boxes
     are filled, and the line says where they came from. Returns how many boxes were filled. */
  /* Studio 3.5.4 (item 5, Paul): a debt's bank is never carried from another debt. It comes from the document; else from the Fact Find's debt of THAT name (the same words, or the one Fact Find debt that names it in other words);
     else from the newest overview's matching block (applyOldFigures); else it stays blank and the table says "Bank not known" in amber. A bank the page itself put there earlier from another debt (a debt of the Fact Find that
     belongs to another line of the same quote, or a match by amounts only) is taken away again. */
  var DEBT_WORD = { home: 'home loan', vehicle: 'vehicle loan', card: 'credit card', overdraft: 'overdraft', student: 'student loan' };
  /* Studio 3.10.24 (item 1, Paul's rule 12/12 14:53): which Fact Find debt a debt line is.
     A current POLICY SCHEDULE: none. It shows the debt it prints (name, area, balance, term), which the client is still paying for; its instalment and bank come from the documents of that time (the classic overview, then an
     older Fact Find), never from the current Fact Find (3.10.22's rename by kind is reversed). A QUOTE (servicing, FNA, shortfall, reduced, counter offer, new business): its cover amounts as printed, but its debt is the CURRENT
     Fact Find's debt with the same amount (the debt cover = the balance) and term, never by name (a quote may carry a stale house name); a line no amount and term single out keeps the earlier name match. */
  function debtPairs(o, lines, ffDebts, prior) {
    if (!o || !o.kind) return [];
    var debts = lines.filter(function (l) { return l.type === 'debt'; }), used = {}, usedD = {}, pairs = [];
    var near = function (a, b) { return isNum(a) && isNum(b) && b > 0 && Math.abs(a - b) < 1; };
    ffDebts.forEach(function (d, i) {
      var c = debts.filter(function (l) { if (used[l.id]) return false; if (calc.debtByFigures(l, d, ffDebts, prior)) return true; if (!near(calc.lineVal(l, 'life', 'lump'), d.bal)) return false; var a = calc.termMonths(l.term), b = calc.termMonths(d.term); return a == null || b == null || a === b; });          /* Studio 3.10.58: or its cover AND instalment are this one debt's, the quote's words generic */
      if (c.length === 1) { pairs.push({ line: c[0], ff: d, byAmount: true }); used[c[0].id] = 1; usedD[i] = 1; }
    });
    var rest = calc.matchDebts(debts.filter(function (l) { return !used[l.id]; }), ffDebts.filter(function (d, i) { return !usedD[i]; }), { byKind: false }).pairs;
    return pairs.concat(rest);
  }
  /* Studio 3.10.24 (retest fault 1, WR Skills Fixes 1): a file saved on 3.10.22 / 3.10.23 gave a SCHEDULE's debt the current Fact Find's instalment (oldsrc kind factfind-json). On Open it goes: the classic overview's figure
     kept on the line (ovInst, else the newest of ovFigs) comes back with its own source; else the cell is blank and the amber check (debt.inst) names it. Never the current Fact Find's; a figure Paul typed stays. */
  function scheduleInstalment(o, l) {
    if (o.kind || l.type !== 'debt' || !l.oldsrc || (l.typed && (l.typed['life.monthly'] || l.typed['lsd.monthly']))) return 0;
    var keys = ['life.monthly', 'lsd.monthly'].filter(function (k) { return l.oldsrc[k] && l.oldsrc[k].kind === 'factfind-json'; });
    if (!keys.length) return 0;
    var dk = function (d) { var p = schema.parseDMY(d || ''); return p ? p.y * 10000 + p.m * 100 + p.d : 0; }, ok = function (x) { return x && isNum(x.v) && !calc.lumpLike(x.v, l, o); };
    var ov = ok(l.ovInst) ? l.ovInst : (l.ovFigs && Array.isArray(l.ovFigs['life.monthly']) ? l.ovFigs['life.monthly'].filter(ok).sort(function (a, b) { return dk(b.date) - dk(a.date); })[0] : null) || null;
    keys.forEach(function (key) {
      var c = l[key.split('.')[0]]; delete l.oldsrc[key];
      if (!c || typeof c !== 'object' || c.monthly === 'N/A') return;
      if (ov) { c.monthly = ov.v; l.oldsrc[key] = { file: String(ov.file || ''), date: ov.date || '' }; } else c.monthly = null;
    });
    if (!Object.keys(l.oldsrc).length) delete l.oldsrc;
    if (l.st === 'confirmed' && l.by !== 'person') { l.st = 'verify'; delete l.match; }
    return 1;
  }
  /* Studio 3.10.24 (retest of 7b176a8, WR Skills Fixes 1): a schedule's debt with no Monthly instalment or no bank takes them from ANOTHER BrightRock quote or policy in the file for the SAME debt (the same printed name AND the
     same lump sum, R1), dated before the current Fact Find (an earlier review's quote of that time), with that source named (via, in the Checks panel); never a figure that came from the current Fact Find. Only when none: blank
     with the amber check. A figure or bank Paul typed is never touched. */
  function siblingDebt(state, o, l) {
    if (o.kind || l.type !== 'debt' || l.paidBy === 'spouse' || !/bright/i.test(String(o.insurer || ''))) return 0;
    var cell = l.life && typeof l.life === 'object' ? l.life : null, needInst = cell && !isNum(cell.monthly) && cell.monthly !== 'N/A' && !(l.typed && l.typed['life.monthly']), needBank = !String(l.bank || '').trim() && !(l.typed && l.typed.bank);
    if (!needInst && !needBank) return 0;
    var nm = String(l.docDebt || l.debt || '').trim(), lump = calc.lineVal(l, 'life', 'lump'); if (!nm || !isNum(lump)) return 0;
    var dk = function (d) { var p = schema.parseDMY(String(d || '').replace(/[.\-]/g, '/')); return p ? p.y * 10000 + p.m * 100 + p.d : 0; };
    var ffh = state.factFind && state.factFind.facts && state.factFind.facts.header, ffd = dk(ffh && ffh.date), fffile = String((state.factFind && state.factFind.file) || '');
    var dateOf = function (x) { return x.kind ? x.date : (x.scheduleDate || x.doc); };
    var cands = [];
    calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).forEach(function (x) {
      if (x === o || x.removed || !/bright/i.test(String(x.insurer || ''))) return;
      var xd = dk(dateOf(x)); if (!xd || (ffd && xd >= ffd)) return;
      var nowFF = {}; if (x.kind) debtPairs(x, calc.activeLines(x), (state.factFind && state.factFind.facts && state.factFind.facts.debts) || [], calc.debtPrior(state)).forEach(function (p) { nowFF[p.line.id] = 1; });          // a quote line that IS a current Fact Find debt holds the current Fact Find's figures
      calc.activeLines(x).forEach(function (y) {
        if (y.type !== 'debt' || nowFF[y.id]) return;
        var yl = calc.lineVal(y, 'life', 'lump'); if (!isNum(yl) || Math.abs(yl - lump) >= 1) return;
        if (![y.debt, y.docDebt].some(function (t) { return t && calc.sameDebtName(String(t), nm); })) return;
        var ym = y.life && typeof y.life === 'object' ? y.life.monthly : null, ys = y.oldsrc && y.oldsrc['life.monthly'];
        var fromNow = ys && ys.kind === 'factfind-json' && String(ys.file || '') === fffile;
        cands.push({ x: x, y: y, d: xd, inst: isNum(ym) && ym > 0 && !fromNow && !calc.lumpLike(ym, y, x) ? ym : null, bank: String(y.bank || '').trim() && !(fromNow && y.via && y.via.bank === 'from the Fact Find') ? String(y.bank).trim() : '' });
      });
    });
    cands.sort(function (a, b) { return b.d - a.d; });
    var name = function (c) { return 'from ' + (c.x.kind ? calc.kindLabel(c.x) + ' CP ' + (c.x.number || '') : 'policy ' + (c.x.policyNo || '')) + ' of ' + (dateOf(c.x) || '') + ' (the same debt, before the current Fact Find)'; };
    var n = 0, ci = needInst ? cands.filter(function (c) { return c.inst != null; })[0] : null, cb = needBank ? cands.filter(function (c) { return c.bank; })[0] : null;
    if (ci) { cell.monthly = ci.inst; if (l.lsd && typeof l.lsd === 'object' && l.lsd.monthly !== 'N/A' && !isNum(l.lsd.monthly)) l.lsd.monthly = ci.inst; l.via = l.via || {}; l.via['life.monthly'] = name(ci); n++; }
    if (cb) { l.bank = cb.bank; l.via = l.via || {}; l.via.bank = name(cb); n++; }
    if (n && l.st === 'confirmed' && l.by !== 'person') { l.st = 'verify'; delete l.match; }
    return n;
  }
  function fillDebtNames(state) {
    var n = 0, facts = state.factFind && state.factFind.facts, ffDebts = (facts && facts.debts) || [], owners = [];
    if (!ffDebts.length) return 0;
    schema.QUOTE_KINDS.forEach(function (k) { calc.quotes(state, schema.blockOfQuote[k]).forEach(function (q) { owners.push(q); }); });
    calc.active(state.blocks.policies.items).forEach(function (it) { owners.push(it); });
    var blank = function (v) { return v == null || String(v).trim() === ''; }, keys = function (d) { return [norm(d.desc), norm(d.type), norm(d.prov + ' ' + d.type)].filter(Boolean); };
    var named = function (l, d) {          // the line's own name is this Fact Find debt's name
      if (blank(l.debt)) return false;
      if (keys(d).indexOf(norm(l.debt)) >= 0) return true;
      /* every word of the line's name is a word (or the start of one: Rev = Revolving) of THIS Fact Find debt: House - Riverside is not the Fact Find's House (a new bond), FNB Rev Credit is FNB's Revolving credit */
      var words = function (t) { return norm(t).split(' ').filter(function (w) { return w.length > 1; }); }, mine = words([d.desc, d.type, d.prov].join(' '));
      var covered = function (x) { var ws = words([x.desc, x.type, x.prov].join(' ')); return words(l.debt).every(function (t) { return ws.some(function (w) { return w === t || (t.length >= 3 && w.indexOf(t) === 0) || (w.length >= 3 && t.indexOf(w) === 0); }); }); };
      return !!mine.length && covered(d) && ffDebts.filter(covered).length === 1;
    };
    var prior = calc.debtPrior(state);
    var isDebt = function (l, d, o) { return named(l, d) || calc.debtIs(l, d, ffDebts) || (!!(o && o.kind) && calc.debtByFigures(l, d, ffDebts, prior)); };          /* Studio 3.10.58: a QUOTE's generic line with this debt's cover and instalment */          /* Studio 3.8 (Paul, item 7): by its name, else its balance and term */
    owners.forEach(function (o) {
      var lines = calc.activeLines(o), pairs = debtPairs(o, lines, ffDebts, prior), mine = function (l) { return pairs.filter(function (p) { return p.line === l; })[0]; };
      if (!o.kind) lines.forEach(function (l) {          /* Studio 3.10.24 (item 1): a schedule's own debt name comes back (a file 3.10.22 renamed), and a bank the current Fact Find gave it goes */
        if (l.type !== 'debt' || (l.typed && l.typed.debt)) return;
        if (l.via && l.via.debt === 'from the Fact Find' && !blank(l.docDebt)) { l.debt = l.docDebt; delete l.docDebt; delete l.via.debt; n++; }
        if (l.via && l.via.bank === 'from the Fact Find' && !(l.typed && l.typed.bank)) { delete l.bank; delete l.via.bank; n++; }
        if (l.via && !Object.keys(l.via).length) delete l.via;
        n += scheduleInstalment(o, l);
        n += siblingDebt(state, o, l);
      });
      pairs.forEach(function (p) {
        var l = p.line, d = p.ff, wasBlank = blank(l.debt), kind = !!p.byKind;          /* Studio 3.10.22 (F): matched by kind (the one home loan of each): the Fact Find's name, bank and payer rule; the printed cover stays */
        if (wasBlank && (d.desc || d.type)) { l.debt = d.desc || d.type; l.via = l.via || {}; l.via.debt = 'from the Fact Find'; n++; }
        if (blank(l.bank) && d.prov && (wasBlank || kind || isDebt(l, d, o))) { l.bank = d.prov; l.via = l.via || {}; l.via.bank = 'from the Fact Find'; n++; }
        else if (kind && d.prov && !blank(l.bank) && norm(l.bank) !== norm(d.prov) && !(l.typed && l.typed.bank) && !(l.via && l.via.bank === 'typed') && !(l.oldsrc && l.oldsrc.bank)) { l.bank = d.prov; l.via = l.via || {}; l.via.bank = 'from the Fact Find'; n++; }
        /* Studio 3.10.16 (item 2, Paul's rule B4): the debt line's NAME is the matched Fact Find debt's (the quote or schedule may print an old town); the match stays as before (its name, else its balance and term) and the bank
           rule B3 is untouched. What the document printed is kept in docDebt (named in Checks only); a name Paul typed is never replaced. */
        var ffn = String(d.desc || d.type || '').trim();
        if (!wasBlank && ffn && norm(l.debt) !== norm(ffn) && (kind || isDebt(l, d, o)) && !(l.typed && l.typed.debt)) { if (blank(l.docDebt)) l.docDebt = l.debt; l.debt = ffn; l.via = l.via || {}; l.via.debt = 'from the Fact Find'; n++; }
      });
      if (o.kind) lines.filter(function (l) { return l.type === 'debt' && !blank(l.bank) && !(l.oldsrc && l.oldsrc.bank); }).forEach(function (l) {          // Studio 3.10.24 (retest fault 1): a schedule's own bank is never taken away for another Fact Find debt's
        var own = mine(l), ok = own && norm(own.ff.prov) === norm(l.bank) && (own.byKind || isDebt(l, own.ff, o) || (l.via && l.via.debt));
        if (ok) return;
        var fromPage = l.via && l.via.bank === 'from the Fact Find';
        var other = pairs.some(function (p) { return p.line !== l && norm(p.ff.prov) === norm(l.bank); }) && !ffDebts.some(function (d) { return norm(d.prov) === norm(l.bank) && isDebt(l, d, o); });
        if (fromPage || other || calc.foreignBank(state, l)) { delete l.bank; if (l.via) { delete l.via.bank; if (!Object.keys(l.via).length) delete l.via; } n++;
          var o2 = mine(l); if (o2 && o2.ff.prov && isDebt(l, o2.ff, o)) { l.bank = o2.ff.prov; l.via = l.via || {}; l.via.bank = 'from the Fact Find'; } }          // Studio 3.5.6: then its own Fact Find debt's bank, if the Fact Find has one
      });
    });
    return n;
  }
  /* Studio 3.5 (Paul 14:57): source (1) of a missing figure is the client's CURRENT Fact Find (the JSON the Studio reads): a debt's monthly instalment it holds fills the empty cell (life cover and lump sum disability, the debt's
     one instalment) of every BrightRock policy and quote, with ONE source kept (`oldsrc`, named only in the Checks panel). Then the newest overview, then the newest old Fact Find (ov-docs.js applyOldFigures). No other quote is a source. */
  /* Studio 3.7 (Paul, 04/12/2026, item 5): who pays a debt, from the Fact Find's Payer. Spouse: the client pays nothing, so the monthly instalment of life cover and lump sum disability is N/A (with the red note "Monthly instalment paid
     by spouse"), never counted, never missing. Joint (50/50): the client's half shows (the Fact Find's own instalment is already the client's half) with the red note "50% of instalment paid by spouse". Returns 1 when the line changed. */
  function payerSettle(l, d) {
    var po = d ? calc.payerOf(d) : { who: '' }, want = po.who, was = l.paidBy || '', ch = 0;          // Studio 3.9 (Paul 14:29): who pays is read from ALL the debt's boxes, not the Payer box alone
    if (want) { if (was !== want) { l.paidBy = want; ch = 1; } } else if (was) { delete l.paidBy; ch = 1; }
    if (want === 'joint' && isNum(po.spouse)) { if (l.spouseInst !== po.spouse) { l.spouseInst = po.spouse; ch = 1; } } else if (l.spouseInst !== undefined) { delete l.spouseInst; ch = 1; }
    if (want === 'joint' && isNum(po.client)) { if (l.clientInst !== po.client) { l.clientInst = po.client; ch = 1; } } else if (l.clientInst !== undefined) { delete l.clientInst; ch = 1; }          /* Studio 3.10.4: the client's own half from the Fact Find (the quote's figure may be its cover, even R0) */
    ['life', 'lsd'].forEach(function (pid) {
      var c = l[pid]; if (!c || typeof c !== 'object') return;
      if (want === 'spouse' && c.monthly !== 'N/A') { c.monthly = 'N/A'; if (l.oldsrc) delete l.oldsrc[pid + '.monthly']; if (l.via) delete l.via[pid + '.monthly']; ch = 1; }
      else if (want !== 'spouse' && was === 'spouse' && c.monthly === 'N/A') { c.monthly = null; ch = 1; }          // no longer the spouse's: the client's instalment is filled again
    });
    return ch;
  }
  /* Studio 3.10.7 (Paul 09:57, a FIXED rule; the content standard says it too): when an FNA (or servicing FNA) does not balance the mistake is FOUND, in this order, by this ONE function: (a) each DEBT line's instalment against the
     Fact Find's (the client's own share): a differing figure is corrected to the Fact Find's (fillInstalments, amber "corrected from the Fact Find"); (b) each INCOME PORTION line against the quote's own text layer
     (calc.fixIncomePortions, amber "corrected from the quote"); (c) only if it still does not balance, the line, the figure and the source are named (calc.balanceSentence). text: the quote's text layer, or '' when there is none. */
  /* Studio 3.10.7 (Paul 10:36): the ONE balance function. (1) an FNA (new business or servicing): it must balance; when it does not, the mistake is found (debts from the Fact Find, income portions from the quote's text), then the line named.
     (2) every other BrightRock quote: no balance check, but each debt instalment is the Fact Find's (client's share) and each income portion the quote's printed figure, a difference corrected (was / now) or named.
     (3) a current policy schedule: no balance check (Paul's 3.5 rule). */
  function findBalanceMistake(state, x, text) {
    if (calc.lineQuoteCheck(x)) { fillInstalments(state, x); calc.checkPrinted(x, text); return null; }
    var b0 = calc.incomeBalance(x); if (!b0 || b0.ok) return b0;
    fillInstalments(state, x);
    var b1 = calc.incomeBalance(x); if (b1 && b1.ok) return b1;
    calc.fixIncomePortions(x, text);
    return calc.incomeBalance(x);
  }
  function fillInstalments(state, only) {
    var n = 0, facts = state.factFind && state.factFind.facts, ffDebts = (facts && facts.debts) || [], all = calc.active(state.blocks.policies.items).filter(function (it) { return /bright/i.test(it.insurer || ''); });
    if (!ffDebts.length) return 0;
    var file = (state.factFind && state.factFind.file) || 'the current Fact Find';
    schema.QUOTE_KINDS.forEach(function (k) { calc.quotes(state, schema.blockOfQuote[k]).forEach(function (q) { if (/bright/i.test(q.insurer || '')) all.push(q); }); });
    (only ? [only] : all).forEach(function (q) {
      var lines = calc.activeLines(q), ffOf = {};
      (q.kind ? debtPairs(q, lines, ffDebts, calc.debtPrior(state)) : calc.matchDebts(lines, ffDebts, { byKind: false }).pairs.filter(function (p) { return calc.debtIs(p.line, p.ff, ffDebts); })).forEach(function (p) { ffOf[p.line.id] = p.ff; });          // Studio 3.10.24 (retest fault 1): a schedule's payer only from the SAME debt (its name, else its balance and term), never a new debt's          // Studio 3.10.24 (item 1): a policy's pairing serves only the payer rule
      lines.forEach(function (l) {
        if (l.type === 'debt') n += payerSettle(l, ffOf[l.id]);          // Studio 3.7 (item 5)
        if (l.type !== 'debt' || !q.kind || !ffOf[l.id] || !calc.isNum(ffOf[l.id].inst) || l.paidBy === 'spouse') return;          // Studio 3.10.24 (item 1): a schedule's instalment comes from the documents of its time, never the current Fact Find
        var did = false;
        ['life', 'lsd'].forEach(function (pid) {
          if (!l[pid] || typeof l[pid] !== 'object') return;          // a cell that is N/A on this line is never made into a figure
          var m = l[pid].monthly, ffv = ffOf[l.id].inst, was = l.oldsrc && l.oldsrc[pid + '.monthly'];
          /* Studio 3.10.5 (Paul 08/12 18:30): the Monthly instalment of a debt line is the monthly repayment to the bank and comes ONLY from the Fact Find's matched debt (the client's own share); the quote's figure there is its instalment COVER (that you can recover from) and is always replaced, on every BrightRock quote, servicing quote, counter offer and policy */
          if (calc.isNum(m) && Math.abs(m - ffv) < 0.005 && was && was.kind === 'factfind-json') return;
          if (calc.isNum(m) && m > 0 && Math.abs(m - ffv) >= 0.005 && (calc.balanceApplies(q) || calc.lineQuoteCheck(q))) { l.fixed = l.fixed || {}; l.fixed[pid + '.monthly'] = { was: m, now: ffv, from: 'factfind' }; }          /* Studio 3.10.7 (Paul 09:57): said, amber */
          l[pid].monthly = ffv; l.oldsrc = l.oldsrc || {}; l.oldsrc[pid + '.monthly'] = { file: String(file), date: '', kind: 'factfind-json' };
          if (l.via) { delete l.via[pid + '.monthly']; if (!Object.keys(l.via).length) delete l.via; }
          did = true;
        });
        if (did) n++;          // the adviser's own Fact Find: the line is checked against it as before (autoMatch)
      });
    });
    return n;
  }
  /* Studio 3.1 (one source of truth for "to check"): a row read from a document (a policy and its lines, an investment, a group item, a proposal, a goal report) that no check names, because it agrees with the Fact Find or has
     nothing to compare, is checked by the page (a green tick, match "document"). What a check names stays amber and its chip says what and where, so the amber rows, the menu counts, Progress and the Checks panel are one list.
     A person's choice is never touched; a row from the Fact Find alone (waiting for its document) is not a document row. */
  var DOC_KINDS = { schedule: 1, group: 1, astute: 1, investment: 1, proposal: 1, goal: 1, statement: 1 };
  function settleRows(state) {
    var probs = realOnes(run(state, { ran: true }).problems), n = 0, onLine = {}, onRow = {};
    probs.forEach(function (p) { if (p.line) onLine[p.line] = true; else if (p.row) onRow[p.row] = true; });
    var docRow = function (r) { var k = r && r.src && r.src.kind; return !!k && !!DOC_KINDS[k]; };
    var fromOld = function (l) { return l.oldsrc && Object.keys(l.oldsrc).some(function (k) { return l.oldsrc[k] && l.oldsrc[k].kind !== 'factfind-json'; }); };          // Studio 3.5: a figure from the newest overview or old Fact Find waits for the adviser's tick
    var ok = function (r) { return r && r.st === 'verify' && r.by !== 'person' && !fromOld(r); };
    ['policies', 'investments', 'group', 'proposed', 'goals'].forEach(function (bid) {
      calc.active((state.blocks[bid] || {}).items).forEach(function (it) {
        var ls = calc.activeLines(it);
        ls.forEach(function (l) { if (ok(l) && (docRow(l) || docRow(it)) && !onLine[l.id]) { l.st = 'confirmed'; l.by = 'page'; l.match = 'document'; n++; } });
        if (ok(it) && docRow(it) && !onRow[it.id] && !ls.some(function (l) { return l.st === 'verify'; })) { it.st = 'confirmed'; it.by = 'page'; it.match = 'document'; n++; }
      });
    });
    return n;
  }
  /* Studio 3.10.24 (item 3, Paul 12/12 14:53): a BrightRock quote or counter offer whose death-related lump sum equals the CURRENT policy's (to the cent) takes the policy's death-related income portion (from its schedule or
     the classic overview), naming that source, instead of "Not available". Only a figure the quote's own document does not give; never one Paul typed or ticked. The policy: the quote's own (servicing), else the client's
     one current BrightRock policy. Returns how many it filled. */
  /* Studio 3.10.36 (D11, the Fix Skills chat's sweep: a reduced quote's death-related income portion 'Not found' while its FNA of the same review prints it): the order is the BrightRock e-mail, the classic overview, then the FNA of
     the SAME review (same policy for a servicing quote; the same year, or a date missing); only a box with nothing in it, never one Paul typed or one a document gave */
  /* Studio 3.10.36 (D12, the Fix Skills chat's sweep: a reduced quote's debt 'Mahindra ...' with no bank while the FNA of the same review gives Nedbank for the same debt): a QUOTE's debt line with no bank takes the bank of
     the same debt (by name) on the FNA of the same review, else of the one Fact Find debt of that name; never a current policy's line (its bank is from documents of its time) */
  function debtBankFromFna(state) {
    var n = 0, bl = function (v) { return v == null || String(v).trim() === ''; }, yr = function (x) { var d = schema.parseDMY(x && x.date); return d ? d.y : 0; }, pk = function (x) { return x.onPolicy ? String(x.onPolicy.id || x.onPolicy.number || '') : ''; };
    var qs = calc.allQuotes(state).filter(function (q) { return q && !q.removed; });
    qs.forEach(function (q) {
      if (q.kind === 'fna' || q.kind === 'svfna') return; var sv = calc.isServicing(q);
      var fnas = qs.filter(function (f) { if (f.kind !== (sv ? 'svfna' : 'fna') || f.counterOf) return false; if (sv && pk(f) !== pk(q)) return false; var a = yr(f), b = yr(q); return !(a && b && a !== b); });
      calc.activeLines(q).forEach(function (l) {
        if (l.type !== 'debt' || !bl(l.bank) || bl(l.debt) || (l.typed && l.typed.bank)) return;
        var hits = []; fnas.forEach(function (f) { calc.activeLines(f).forEach(function (x) { if (x.type === 'debt' && !bl(x.bank) && !bl(x.debt) && norm(String(x.debt)) === norm(String(l.debt)) && hits.indexOf(String(x.bank)) < 0) hits.push(String(x.bank)); }); });
        var from = 'the FNA of the same review';          // the SAME debt by its whole name ('House' is not 'House - Riverside', 3.5.3); the Fact Find's bank of THAT name is the older rule's (3.5.4)
        if (hits.length !== 1) return;
        l.bank = hits[0]; l.via = l.via || {}; l.via.bank = 'from ' + from; n++;
      });
    });
    return n;
  }
  function deathFromFna(state) {
    var n = 0, deathOf = function (x) { var d = calc.activeLines(x).filter(function (l) { return l.type === 'death'; }); return d.length === 1 ? d[0] : null; }, yr = function (x) { var d = schema.parseDMY(x && x.date); return d ? d.y : 0; };
    var empty = function (v) { return v === null || v === undefined || v === '' || v === 'Not found' || v === calc.NO_INFO; };
    calc.allQuotes(state).forEach(function (q) {
      if (q.removed || q.counterOf || !/^(svreduced|svshortfall|reduced|shortfall)$/.test(String(q.kind || ''))) return;
      var ql = deathOf(q);
      /* Studio 3.10.37 (8): a figure an earlier build copied from the FNA whose lump sum differs is taken back (Not found: the BrightRock e-mail or the classic overview fills it) */
      if (ql && ql.life && typeof ql.life === 'object' && ql.via && /^from the FNA /.test(String(ql.via['life.monthly'] || '')) && !(ql.typed && ql.typed['life.monthly'])) {
        var src0 = calc.allQuotes(state).filter(function (f) { return f && !f.removed && (f.kind === 'svfna' || f.kind === 'fna') && !!f.number && String(ql.via['life.monthly']).indexOf('from the FNA ' + f.number + ' ') === 0; })[0];
        var fl0 = src0 ? deathOf(src0) : null, a0 = calc.lineVal(ql, 'life', 'lump'), b0 = fl0 ? calc.lineVal(fl0, 'life', 'lump') : null;
        if (!fl0 || !isNum(a0) || !isNum(b0) || Math.round(a0) !== Math.round(b0)) { ql.life.monthly = 'Not found'; delete ql.via['life.monthly']; n++; }
      } if (!ql || !(ql.life && typeof ql.life === 'object') || !empty(ql.life.monthly) || (ql.st === 'confirmed' && ql.by === 'person') || (ql.typed && ql.typed['life.monthly']) || (ql.oldsrc && ql.oldsrc['life.monthly'])) return;
      var sv = calc.isServicing(q), pk = function (x) { return x.onPolicy ? String(x.onPolicy.id || x.onPolicy.number || '') : ''; };
      var fnas = calc.allQuotes(state).filter(function (f) { if (f.removed || f.counterOf || f.kind !== (sv ? 'svfna' : 'fna')) return false; if (sv && pk(f) !== pk(q)) return false; var a = yr(f), b = yr(q); if (a && b && a !== b) return false; var fl = deathOf(f), fm = fl && calc.lineVal(fl, 'life', 'monthly'); return isNum(fm) && fm > 0; });
      if (fnas.length !== 1 || deathTwin(state, q)) return;
      var fl = deathOf(fnas[0]), qlump = calc.lineVal(ql, 'life', 'lump'), flump = calc.lineVal(fl, 'life', 'lump');
      if (!isNum(qlump) || !isNum(flump) || Math.round(qlump) !== Math.round(flump)) return;          /* Studio 3.10.37 (8): an income portion belongs to its lump sum: copied only when the death-related lump sums match (R100,000 is not R319,000) */
      ql.life.monthly = calc.lineVal(fl, 'life', 'monthly'); ql.via = ql.via || {}; ql.via['life.monthly'] = 'from the FNA ' + (fnas[0].number || '') + ' of the same review'; n++;
    });
    return n;
  }
  /* Studio 3.10.61 (Paul 17/12 17:41-17:42): every quote kind (a counter offer and a reduced COL too): a death-related line with a lump sum and no income portion of its own takes it from a matching source (calc.deathSrcs).
     Only an empty box (blank, R0, Not found) or one this rule filled before; never one Paul typed or confirmed, nor the quote's own figure (e-mail, classic overview of its CP). Two sources with different figures: no guess. */
  function deathFromQuote(state) {
    var n = 0;
    calc.allQuotes(state).forEach(function (q) {
      if (!q || q.removed) return;
      var d = calc.activeLines(q).filter(function (l) { return l.type === 'death'; }); if (d.length !== 1) return; var ql = d[0];
      if (!(ql.life && typeof ql.life === 'object')) return; if (ql.st === 'confirmed' && ql.by === 'person') return; if (ql.typed && ql.typed['life.monthly']) return; if (ql.oldsrc && ql.oldsrc['life.monthly']) return;
      var cur = ql.life.monthly, via = ql.via && ql.via['life.monthly'], mine = typeof via === 'string' && calc.DEATH_BORROW.test(via);
      if (!mine && !(cur === null || cur === undefined || cur === '' || cur === 'Not found' || cur === calc.NO_INFO || cur === 0)) return;
      var r = calc.deathSrcs(state, q), pk = r && r.pick;
      if (!pk) { if (mine) { ql.life.monthly = null; delete ql.via['life.monthly']; n++; } return; }
      if (mine && Math.round(cur * 100) === Math.round(pk.v * 100) && via === pk.from) return;
      ql.life.monthly = pk.v; ql.via = ql.via || {}; ql.via['life.monthly'] = pk.from; n++;
    });
    return n;
  }
  function deathTwin(state, q) { var r = calc.deathSrcs(state, q); return !!(r && (r.twin || (r.pick && r.pick.parent))); }          // Studio 3.10.61: the older stand-ins never guess between two figures, nor beat the quote it comes from
  function deathFromPolicy(state) {
    var n = 0, pols = calc.active(state.blocks.policies.items).filter(function (p) { return /bright/i.test(String(p.insurer || '')); });
    var deathOf = function (x) { var d = calc.activeLines(x).filter(function (l) { return l.type === 'death'; }); return d.length === 1 ? d[0] : null; };
    calc.allQuotes(state).forEach(function (q) {
      if (q.removed || !/bright/i.test(String(q.insurer || (q.counterOf && (calc.parentOf(state, q) || {}).insurer) || ''))) return;
      var p = (calc.isServicing(q) || q.counterOf) ? calc.servicingPolicy(state, q) : null; if (!p && pols.length === 1) p = pols[0]; if (!p) return;
      if (deathTwin(state, q)) return;
      var ql = deathOf(q), pl = deathOf(p); if (!ql || !pl) return;
      var qv = calc.lineVal(ql, 'life', 'lump'), pv = calc.lineVal(pl, 'life', 'lump'), pm = calc.lineVal(pl, 'life', 'monthly');
      if (!isNum(qv) || !isNum(pv) || Math.round(qv * 100) !== Math.round(pv * 100) || !isNum(pm) || !(pm > 0)) return;
      if (!(ql.life && typeof ql.life === 'object')) return; if (ql.st === 'confirmed' && ql.by === 'person') return; if (ql.typed && ql.typed['life.monthly']) return;
      var cur = ql.life.monthly, mine = ql.via && typeof ql.via['life.monthly'] === 'string' && /^from policy /.test(ql.via['life.monthly']);
      if (!mine && !(cur === null || cur === undefined || cur === '' || cur === 'Not found' || cur === calc.NO_INFO || (cur === 0 && !(ql.oldsrc && ql.oldsrc['life.monthly'])))) return;
      if (ql.oldsrc && ql.oldsrc['life.monthly']) return;          // the newest overview already gave this quote's own figure
      var os = pl.oldsrc && pl.oldsrc['life.monthly'], from = 'from policy ' + (p.policyNo || '') + '\u2019s ' + (os ? 'classic overview' + (os.date ? ' of ' + os.date : '') : (pl.via && pl.via['life.monthly']) ? String(pl.via['life.monthly']).replace(/^from /, '') : 'schedule') + ' (the same death-related lump sum)';
      if (mine && Math.round(cur * 100) === Math.round(pm * 100) && ql.via['life.monthly'] === from) return;
      ql.life.monthly = pm; ql.via = ql.via || {}; ql.via['life.monthly'] = from; n++;
    });
    return n;
  }
  /* Studio 3.10.24 (retest fault 2, WR Skills Fixes 1): a file saved before 3.10.24 can hold the KNOWN household misread: a BrightRock household line whose life cover lump AND monthly equal its lump sum disability lump AND
     monthly exactly. On Open it is corrected from the figures the file holds: the document's own printed total life cover equal to the other lines' life cover (to the cent) proves the household's life cover is R0. Recorded in the
     existing line.fixed['life.lump'] (from 'household-total') for the amber check household.life. With no printed total the figures stay and the quote is read again on the next Load (docs READS.household). A figure Paul typed stays. */
  function settleHousehold(x) {
    var h = calc.houseMisread(x); if (!h) return 0;
    var pt = x.printedTotals && x.printedTotals.life && isNum(x.printedTotals.life.lump) ? x.printedTotals.life.lump : null; if (pt === null) return 0;
    var others = calc.activeLines(x).filter(function (l) { return l !== h; }).reduce(function (a, l) { var v = calc.lineVal(l, 'life', 'lump'); return a + (isNum(v) ? v : 0); }, 0);
    if (Math.round(pt * 100) !== Math.round(others * 100)) return 0;
    h.fixed = h.fixed || {}; h.fixed['life.lump'] = { was: h.life.lump, now: 0, from: 'household-total' }; h.life.lump = 0; h.life.monthly = 0; h.st = 'verify'; h.by = 'page'; delete h.match;
    return 1;
  }
  function settleAll(state) {
    var n = 0;
    calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).forEach(function (x) { n += calc.retypeLines(x); });          // Studio 3.5.1: a BrightRock line labelled as a need is that need
    calc.active(state.blocks.policies.items).forEach(function (x) { if (/bright\s*rock/i.test(String(x.insurer || ''))) (x.lines || []).forEach(function (l) { n += calc.settleLine(l); }); });          // the need rules hold on a policy as on a quote
    n += fillDebtNames(state) + fillInstalments(state) + calc.alignPremiums(state);          // Studio 3.10.24 (item 1): the quote's debt is named first, then its instalment
    calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).forEach(function (x) { n += settleHousehold(x); });          // Studio 3.10.24 (retest fault 2): the household misread in a file saved before
    calc.rawAll(state).forEach(function (c) { if (!c.removed && calc.counterOld(state, c)) { c.oldCounterOf = c.counterOf; delete c.counterOf; c.removed = true; c.oldCounter = true; n++; } });          // Studio 3.10.25 (item 5): an old counter offer tied to this review's quote is untied (kept, marked removed)
    n += calc.settleOther(state);          // Studio 3.10.25 (item 3): an empty second will / legacy item of the same provider merged
    n += deathFromPolicy(state);          // Studio 3.10.24 (item 3): a quote with the policy's death-related lump sum takes the policy's income portion
    n += deathFromFna(state);
    n += deathFromQuote(state);          // Studio 3.10.61: the quote it comes from, or the same lump sum on another quote of this review or the current policy
    n += debtBankFromFna(state);          // Studio 3.10.36 (D12): a quote's debt with no bank takes the bank of the same debt on the FNA of the same review, else the Fact Find's          // Studio 3.10.36 (D11): a reduced or shortfall quote with no income portion of its own takes the FNA of the same review's
    calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).forEach(function (x) { n += calc.settleWol(x); });          // Studio 3.10.7 (Paul 10:25): 99/99/9999 is whole of life (WOL), also in a file saved before
    n += calc.settleFees(state);          // Studio 3.10.2 (item 2): the BrightRock policy fee in every premium, also in a file saved before
    n += calc.settlePolicyTerms(state);
    n += calc.settleLatestAll(state);
    calc.active(state.blocks.policies.items).forEach(function (x) { n += calc.settleAciAbi(x); });          /* Studio 3.10.13 (item 1, Paul's rule): the Premium structure gives the ACI, the cover increase the ABI, also in a file saved before (after the latest-dated source has settled) */
    n += calc.linkFfRows(state);          /* Studio 3.10.11 (item 6): a Fact Find row with no number joins its one schedule, or is an amber note */          // Studio 3.10.8 (Paul 13:04): per figure the latest-dated source of each current policy wins, also in a file saved before          // Studio 3.9: a current policy's loadings and exclusions from its own documents
    calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).forEach(function (x) { (x.lines || []).forEach(calc.settleOldv); });          // Studio 3.5: no old pick lists          // round 1.3: the letter's premiums win a cent of rounding, also in a file the skill built
    ['svIncrease', 'svReduction', 'svChange'].forEach(function (b) {          // Studio 3.0 (spec 9): a straight servicing quote goes to the kind its lines say; the file name's guess is kept (nameKind) for the check
      (state.blocks[b] ? state.blocks[b].quotes.slice() : []).forEach(function (q) {
        if (q.removed) return; var k = calc.linesKind(state, q); if (!k || k === q.kind) return;
        if (!q.nameKind) q.nameKind = q.kind; var to = schema.blockOfQuote[k];
        [q].concat(calc.counterOffers(state, q)).forEach(function (x) { Object.keys(state.blocks).forEach(function (bb) { var arr = state.blocks[bb].quotes; if (!Array.isArray(arr)) return; for (var i = arr.length - 1; i >= 0; i--) if (arr[i] === x) arr.splice(i, 1); }); x.kind = k; state.blocks[to].quotes.push(x); }); n++;          /* Studio 3.10.17 (c): taken out of EVERY block first, so a quote is never in a block twice */
      });
    });
    calc.investments(state).forEach(function (i) { if (i.docv && i.ffv) n += calc.settleSources(i, ['gross', 'monthly'], 'gross'); });          // Studio 3.0 (spec 5.2): the newest source, also in a file opened from disk
    calc.groupItems(state).forEach(function (g) { if (g.kind !== 'risk' && g.docv && g.ffv) n += calc.settleSources(g, ['value'], 'value'); });
    schema.QUOTE_KINDS.forEach(function (kind) {
      calc.quotes(state, schema.blockOfQuote[kind]).forEach(function (q) {
        (q.lines || []).forEach(function (l) { n += calc.settleLine(l); });
        if (calc.activeLines(q).some(function (l) { return l.by === 'page' && l.st === 'verify'; }) || (q.st === 'verify' && q.by === 'page' && calc.activeLines(q).length)) n += autoMatch(state, q);
      });
    });
    n += settleRows(state);          // Studio 3.1: rows no check names are checked by the page
    return n;
  }
  function byBlock(problems) { var m = {}; problems.forEach(function (p) { (m[p.block || '_'] = m[p.block || '_'] || []).push(p); }); return m; }

  /* The dot of every block. */
  function dots(state, problems, notes) {
    var d = {}, bad = byBlock(realOnes(problems));
    notes = notes || {};
    schema.BLOCKS.forEach(function (b) {
      var blk = state.blocks[b.id] || {}, list = ((blk.items || []).filter(function (r) { return !r.removed; })).concat(blk.quotes ? calc.quotes(state, b.id) : []), amber = !!(bad[b.id] || []).length;          // round 2.4: the quotes a section shows (an older FNA that is not shown holds no dot)
      if (b.id === 'proposed') list = calc.shownProposed(state);          // Studio 3.0 (spec 11): an earlier year's investment quote is History and holds no dot
      if (b.id === 'shortfall') { var sfq = calc.shortfall(state); d[b.id] = sfq.has && hasFigures(sfq.quote) ? (amber ? 'amber' : 'green') : 'grey'; return; }          // green only when the FNA has figures, so the result has been worked out
      if (b.id === 'shortfallQuote' && !list.length && !calc.hasGroupRisk(state)) { d[b.id] = 'na'; return; }
      if (!list.length && notes[b.id] && notes[b.id].unopened) { d[b.id] = 'amber'; return; }                         // round 2.3: found, but the file could not be opened: to look at, not red
      if (b.need && !list.length && notes[b.id] && notes[b.id].kind === 'na') { d[b.id] = 'na'; return; }                  // round 2.2: a quote block nobody asked for is dashed (not needed), never grey and never red
      if (notes[b.id] && notes[b.id].all) { d[b.id] = 'red'; return; }                        // checked, and nothing is there
      if (b.id === 'group' && !list.length) { d[b.id] = notes.group && notes.group.text === 'No group benefits' ? 'green' : 'grey'; return; }          // no group benefits but personal investments: nothing here to wait for
      if (!list.length) { d[b.id] = 'grey'; return; }
      var rows = list.slice(); list.forEach(function (r) { (r.lines || []).forEach(function (l) { if (!l.removed) rows.push(l); }); });
      var ver = rows.some(function (r) { return r.st === 'verify' || (b.id === 'other' && r.st === 'ff'); }),                 // block 11 follows the Fact Find and has no document to wait for: what it says is to be checked
         conf = rows.filter(function (r) { return r.st === 'confirmed'; }).length, wait = rows.filter(function (r) { return r.st === 'ff' || (r.st === 'empty' && b.id !== 'other'); }).length;       // an item of block 11 with nothing in it has nothing to wait for
      if (b.id === 'other' && !conf && !ver && rows.every(function (r) { return r.st === 'empty'; })) d[b.id] = 'grey';
      else if (ver || amber) d[b.id] = 'amber';
      else if (conf && !wait) d[b.id] = 'green';
      else if (conf) d[b.id] = 'amber';
      else d[b.id] = 'grey';
    });
    return d;
  }
  /* What a dot means, in words, for the hover text of the menu (stage 7: Paul could not tell what the dots meant). */
  var LEGEND = [['grey', 'Nothing yet'], ['amber', 'To check'], ['green', 'Checked'], ['red', 'Checked, nothing there'], ['na', 'Not needed']];
  function dotText(state, id, dot, problems, note) {
    var p = byBlock(realOnes(problems))[id] || [];
    if (dot === 'red') return 'Checked, nothing there: ' + ((note && note.text) || 'nothing was found for this block') + '.';
    if (dot === 'na') return 'Not needed: a shortfall quote is only needed when the client has group risk, and there is none.';
    if (dot === 'green') return 'Checked: every row here has been checked and nothing is flagged.';
    if (dot === 'amber' && note && note.unopened) return 'To check: ' + note.text + '.';
    if (dot === 'amber') return p.length ? 'To check: ' + p.length + (p.length === 1 ? ' thing is' : ' things are') + ' flagged. ' + [p[0].where, p[0].message].filter(Boolean).join(' ').slice(0, 140) : 'To check: some rows came from the Fact Find or from a document and are waiting for you to check them.';
    return id === 'shortfall' ? 'Nothing yet: the shortfall is worked out as soon as the FNA quote has figures.' : 'Nothing yet: waiting for a document, or for what you type.';
  }
  return { checkKey: checkKey, wordsKey: wordsKey, realOnes: realOnes, fillDebtNames: fillDebtNames, run: run, dots: dots, qLabel: qLabel, qTitle: qTitle, docLines: docLines, autoMatch: autoMatch, settleAll: settleAll, settleRows: settleRows, fillInstalments: fillInstalments, findBalanceMistake: findBalanceMistake, settleHousehold: settleHousehold, scheduleInstalment: scheduleInstalment, payerSettle: payerSettle, NOTE_IDS: NOTE_IDS, dotText: dotText, emptyNotes: emptyNotes, LEGEND: LEGEND };
});
