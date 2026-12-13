# Client Overview Studio: the content standard (Studio 3.9.2)

Paul's rule of 4 December 2026 (spec section 20.16, item 10): **one standard says what EVERY section shows on the screen (the Studio), in the PDF and in the Presentation, so nothing appears that is not listed.** The Studio is Paul's working page; the PDF and the Presentation are for the client.

**How it is enforced:** `tests/browser/t-overview-studio38.js` loads the invented client Lena Voss (`tests/fixtures/lena-voss.js`, shaped like a real review client's full folder) through a real *Load from client folder*, then reads the text of every Studio page (with the boxes' values and placeholders), the PDF and every Presentation tab and sub-tab, and checks EVERY row: an item marked `yes` must be there, an item marked `no` must not. `tests/overview-content-standard.test.js` checks every `no` row of the PDF column in Node. Matching ignores capitals (the Presentation draws some labels in capitals) and needs whole words. `if any` = shown when the client has one (Lena has none, so it is not checked). **To change what a page shows, change this table first.** Each *Item* is the exact words the page prints.

The spec (`OVERVIEW-STUDIO-SPEC.md`) lives on the Fix Skills chat's branch; the Fix Skills chat copies this table into its section 20.16.

**Studio 3.10.9 (Personal risk policies in the PDF):** one card per policy and no summary table: the heading with the rates, the figures table with its Policy total, the loadings and exclusions, then a *Details* table (insurer, product, policy number, date of commencement, type of policy, premium, ACI, ABI, the four benefit descriptions, cession, broker on record), the pay-out; the TOTAL COVERS table below the last card. So *Type of policy* is printed, and *Date of commencement*, *Life cover description* and *Cession* are printed when the policy has them.

| Section | Item | Screen | PDF | Presentation |
|---|---|---|---|---|
| Cover and client details | Your financial overview | no | yes | no |
| Cover and client details | by Broker | no | yes | no |
| Cover and client details | Client details | yes | no | no |
| Cover and client details | First names | yes | no | no |
| Cover and client details | Surname | yes | no | no |
| Cover and client details | Date of birth | yes | no | no |
| Cover and client details | Overview date | yes | no | no |
| Cover and client details | Date of the meeting | yes | no | no |
| Cover and client details | Astute report date | yes | no | no |
| Cover and client details | here’s what we’ll cover today | no | no | yes |
| Personal risk policies | Personal risk policies | yes | yes | yes |
| Personal risk policies | Insurer | yes | yes | if any |
| Personal risk policies | Joint Life Cover | if any | if any | if any |
| Personal risk policies | Joint premium | if any | if any | if any |
| Personal risk policies | Remove policy schedule | yes | no | no |
| Personal risk policies | No policy schedule on file - add one | if any | no | no |
| Personal risk policies | Personal cover | if any | if any | if any |
| Personal risk policies | Type of policy | yes | yes | no |
| New policy quotes | Application button | if any | no | if any |
| Investments & goals | Date not on document | if any | no | no |
| Personal risk policies | Policy number | yes | yes | yes |
| Personal risk policies | Date of commencement | yes | if any | no |
| Personal risk policies | Schedule date not printed | yes | yes | yes |
| Personal risk policies | Household needs | yes | yes | yes |
| Personal risk policies | Debt | yes | yes | yes |
| Personal risk policies | Death-related needs | yes | yes | yes |
| Personal risk policies | Additional expense needs (dread) | yes | yes | yes |
| Personal risk policies | Life cover | yes | yes | yes |
| Personal risk policies | Severe illness | yes | yes | yes |
| Personal risk policies | Lump sum disability | yes | yes | yes |
| Personal risk policies | Income protector | yes | yes | yes |
| Personal risk policies | Waiting period | yes | yes | yes |
| Personal risk policies | ACI | yes | yes | yes |
| Personal risk policies | ABI | yes | yes | yes |
| Personal risk policies | Premium | yes | yes | yes |
| Personal risk policies | Total covers | yes | yes | yes |
| Personal risk policies | Total income protected | yes | yes | yes |
| Personal risk policies | Monthly premium | yes | yes | yes |
| Personal risk policies | Income portion p.m. | yes | yes | yes |
| Personal risk policies | Monthly instalment | yes | yes | yes |
| Personal risk policies | Instalment Protector | yes | yes | yes |
| Personal risk policies | To be ceded to | yes | yes | if any |
| Personal risk policies | Instalment Protector, to be ceded to <bank> (in red, the Presentation's income protector cell of a debt; Studio 3.9.2, the bank named since 3.10.5) | no | no | if any |
| Personal risk policies | Ceded to <bank> · dd/mm/yyyy (green, opens the cession letter; the PDF: Ceded to <bank> (dd/mm/yyyy); Studio 3.10.5) | if any | if any | if any |
| Personal risk policies | Cession letters (n) (beside View policy schedule, only with a letter; Studio 3.10.5) | if any | no | if any |
| Personal risk policies | 50% of instalment paid by spouse | if any | if any | if any |
| Personal risk policies | Spouse pays | if any | if any | if any |
| Personal risk policies | Standalone | yes | yes | yes |
| Personal risk policies | Broker on record: Paul Kafentzis | yes | yes | yes |
| Personal risk policies | Loadings and exclusions | yes | if any | if any |
| Personal risk policies | Non-smoker rates | if any | if any | if any |
| Personal risk policies | Current policy | if any | if any | if any |
| Personal risk policies | Standard rates | if any | if any | if any |
| Personal risk policies | Loadings and exclusions not checked | if any | no | no |
| Personal risk policies | Read from the policy schedule | if any | no | no |
| Personal risk policies | Life cover description | yes | if any | no |
| Personal risk policies | Cession | yes | if any | no |
| Personal risk policies | View policy schedule | yes | no | no |
| Personal risk policies | Upload policy schedule | yes | no | no |
| Personal risk policies | Add policy schedule | yes | no | no |
| Personal risk policies | Details | if any | yes | if any |
| Group risk benefits | Group risk benefits | yes | yes | yes |
| Group risk benefits | Group life cover | yes | yes | yes |
| Group risk benefits | Income disability (p.m.) | yes | yes | yes |
| Group risk benefits | Funeral cover | yes | yes | yes |
| Group risk benefits | Ends at | yes | yes | yes |
| Group risk benefits | Source and date | yes | yes | yes |
| Group risk benefits | Statements on file | yes | no | no |
| Group risk benefits | the actual risk figures | yes | no | no |
| Group risk benefits | View statement | yes | no | yes |
| Investments | Investments | yes | yes | yes |
| Investments | No personal investments in place. | yes | yes | no |
| Retirement and pension / provident funds | Retirement and pension / provident funds | yes | yes | yes |
| Retirement and pension / provident funds | Pension fund | yes | yes | yes |
| Retirement and pension / provident funds | Through employer | yes | yes | yes |
| Retirement and pension / provident funds | administered by | yes | yes | yes |
| Retirement and pension / provident funds | POI needed | yes | yes | yes |
| Retirement and pension / provident funds | A Fact Find investment or fund row of a provider the newest Astute has no active policy with (and no own newer document): NOT shown, not counted (Studio 3.10.30) | no | no | no |
| Retirement and pension / provident funds | 'Astute dd/mm/yyyy: <provider> has no active policy - the Fact Find row is not shown.' (an amber check, Studio 3.10.30) | if any | no | no |
| Retirement funds / Investments / Current policies | An ACTIVE item on the newest Astute that is not in the Fact Find: shown, source Astute dd/mm/yyyy (Studio 3.10.31, rule 49) | if any | if any | if any |
| Retirement funds / Investments / Current policies | 'Astute dd/mm/yyyy: not in the Fact Find - add it there too.' (an amber check, Studio 3.10.31) | if any | no | no |
| Group risk benefits | Funeral cover: children by age: <band> R<amount>; ... (the certificate's scale by age; never a funeral amount above R1,000,000; Studio 3.10.31) | if any | if any | if any |
| Group risk benefits | Lump sum disability: R<amount>, to age <n>, waiting period <as printed> (Studio 3.10.31); no income waiting period without an income benefit | if any | if any | if any |
| Every section | 'ABI <v> is not a percentage (above 100): left blank - check the document.' and the other `guard.*` amber checks (funeral amount, group income waiting period, group monthly cost; Studio 3.10.31) | if any | no | no |
| Every section | 'Policy number corrected from <old> to <new> (Astute dd/mm/yyyy and classic overview dd/mm/yyyy agree).' / 'Policy number differs: <item> vs <document> (<document> dd/mm/yyyy) - check.' (amber checks, Studio 3.10.30) | if any | no | no |
| Retirement and pension / provident funds | Total employer contributions: POI needed | yes | yes | if any |
| Retirement and pension / provident funds | Fact Find | yes | yes | yes |
| Retirement and pension / provident funds | Value: two sources disagree. | yes | no | no |
| Retirement and pension / provident funds | Employee contribution (R p.m.) | yes | no | no |
| Medical aid, will & short-term | Medical aid, will & short-term | yes | yes | if any |
| Medical aid, will & short-term | Medical aid | yes | yes | if any |
| Medical aid, will & short-term | Gap cover | yes | yes | if any |
| Medical aid, will & short-term | Will | yes | yes | yes |
| Medical aid, will & short-term | Short-term insurance | yes | yes | if any |
| Medical aid, will & short-term | Managed by Cameron Maritz | yes | yes | if any |
| Medical aid, will & short-term | This was not discussed in our last meeting. | no | no | no |
| Needs & shortfall | Needs & shortfall | yes | yes | yes |
| Needs & shortfall | Shortfall | yes | yes | yes |
| Needs & shortfall | Current cover | yes | yes | yes |
| Needs & shortfall | Does not balance: | yes | no | no |
| Needs & shortfall | corrected from the Fact Find | if any | if any | if any |
| Needs & shortfall | corrected from the quote | if any | if any | if any |
| Needs & shortfall | Does not balance on the quote itself | if any | if any | if any |
| Servicing quotes | is not printed on the quote | if any | if any | if any |
| Personal risk policies | the document read again gives | if any | no | no |
| Personal risk policies | p.m. Retrenchment Protector | if any | if any | if any |
| Personal risk policies | 99/99/9999 | no | no | no |
| Medical aid, will & short-term | No Capital Legacy schedule found in the client's folder - request it from Capital Legacy | if any | no | no |
| This review | Counter offer badge 'Counter offer, waiting for signature (expires <date>)' (Studio 3.10.21) | if any | if any | if any |
| This review | 'Replaced by counter offer CP <n>' on the original, folded and greyed (Studio 3.10.21) | if any | no | no |
| This review | Counter offer banner 'BrightRock counter offer: ... Not yet signed.' (Studio 3.10.21) | if any | no | no |
| This review | Counter offer card on the front page; 'This replaces the quote you signed on <date> because <reason>'; before / after per pillar (Studio 3.10.21) | no | if any | if any |
| This review | The SIGNED quote in full first, the counter offer (COL) in full below it (Studio 3.10.29: the 3.10.21 rule that hid the signed quote from the client is withdrawn) | if any | if any | if any |
| This review | Under the COL, highlighted: 'Compared with the signed quote CP <n>: premium R<a> → R<b>, +R<d>, +<x.x>%. Added: <pillar>: <loading / exclusion>.' (Studio 3.10.29) | if any | if any | if any |
| This review | A Reduced COL quote as a third full card; directly below it 'Cover difference: signed quote, counter offer and reduced counter offer' (each need line by pillar, signed / COL / Reduced COL, a reduction highlighted: the ONLY place a decrease in cover is highlighted; a monthly premium row) (Studio 3.10.29) | if any | if any | if any |
| This review | 'Replaced by reduced counter offer CP <n>' on the COL; its card says the one decision is on the Reduced COL (Studio 3.10.29; the PDF and the Presentation show the badge only) | if any | if any | if any |
| This review | The quote's own line of BrightRock's e-mail in its 'Paste BrightRock email' box, with the e-mail's name and date (Studio 3.10.22) | if any | no | no |
| Medical aid, will & short-term | A cover the client does not have: 'You do not have gap cover.' (medical aid, will, short-term: their old sentences), no broker line (Studio 3.10.22) | no | if any | if any |
| Needs & shortfall | Shortfall quote: see Servicing quotes. | yes | yes | no |
| Needs & shortfall | Your personal risk policies are not counted. | no | yes | yes |
| Needs & shortfall | The needs analysis | no | no | yes |
| Needs & shortfall | The shortfall | yes | no | yes |
| Needs & shortfall | Servicing FNA | yes | yes | yes |
| Servicing quotes | Servicing quotes | yes | yes | yes |
| Servicing quotes | 1 of n (the compact servicing selector, only with more than one servicing quote; Studio 3.9.2) | no | no | if any |
| Servicing quotes | Document not linked (a View button whose document cannot be reached; Studio 3.9.2) | no | no | if any |
| Servicing quotes | Loadings & exclusions (n) (the red button in the heading card; Studio 3.9.2) | no | no | if any |
| Servicing quotes | Waiting period | yes | yes | yes |
| Servicing quotes | Servicing shortfall | yes | yes | yes |
| Servicing quotes | Servicing reduced | yes | yes | yes |
| Servicing quotes | Straight increase | yes | yes | yes |
| Servicing quotes | Pending client decision | yes | yes | yes |
| Servicing quotes | What changes | yes | yes | yes |
| Servicing quotes | Nothing changed on any need. | yes | yes | yes |
| Servicing quotes | make sure they are included in this quote (an instruction to the adviser: Studio only; never on a counter offer; Studio 3.10.23) | if any | no | no |
| Servicing quotes | included in this quote | if any | if any | if any |
| Servicing quotes | Terms not checked in this quote | if any | no | no |
| Servicing quotes | Loadings and exclusions | if any | if any | if any |
| Servicing quotes | Standard rates | if any | if any | if any |
| Servicing quotes | Smoker status not on the document | if any | no | no |
| Servicing quotes | Disability to age | yes | yes | no |
| Servicing quotes | Reason for the change | yes | no | no |
| Servicing quotes | Replace quote | yes | no | no |
| Servicing quotes | Remove quote | yes | no | no |
| Servicing quotes | View quote | yes | no | yes |
| Servicing quotes | Paste BrightRock email | yes | no | no |
| Servicing quotes | Not available | yes | yes | yes |
| Servicing quotes | Income portion p.m. needed | yes | yes | yes |
| New policy quotes | New policy quotes | yes | no | no |
| New policy quotes | No new policy quotes this review. | yes | no | no |
| New policy quotes | Standard rates | if any | if any | if any |
| Change moment pay-out | Your change moment pay-out value | yes | yes | yes |
| Change moment pay-out | Total for all your needs | yes | yes | yes |
| Change moment pay-out | Your retirement needs | yes | yes | yes |
| Change moment pay-out | Projected value at your change moment date | yes | yes | yes |
| Change moment pay-out | Pay-out date | yes | yes | yes |
| Change moment pay-out | View guide | yes | no | yes |
| Change moment pay-out | Remove guide | yes | no | no |
| Change moment pay-out | Monthly payments after the pay-out date | yes | no | no |
| Change moment pay-out | Growth before the pay-out date | yes | no | no |
| Change moment pay-out | Monthly pay-outs after the pay-out date | yes | no | no |
| Change moment pay-out | Year-by-year projections | yes | no | no |
| Compared with what you have now | Compared with what you have now | yes | yes | yes |
| Compared with what you have now | What you have now | yes | yes | yes |
| Compared with what you have now | This quote | yes | yes | yes |
| Compared with what you have now | Difference | yes | yes | yes |
| Investments & goals | Investments & goals | yes | no | no |
| Investments & goals | Proposed investments | yes | no | no |
| Investments & goals | No investment quotes this review. | yes | no | no |
| Investments & goals | Goal analysis reports | yes | no | no |
| Investments & goals | Retirement Goal Analysis Report (RGAR) | yes | no | no |
| Investments & goals | A goal report's line: current value p.m. · future value p.m. · annual contribution increase · premium (the report's 'Monthly recurring contribution required to fund remaining shortfall' and its 'Debit order increases every year at' %, never the client's existing RA contribution; an older report says the year it was done) (Studio 3.10.30) | if any | if any | if any |
| Investments & goals | Client did not request one at this time. | yes | no | no |
| Every section | To check | yes | no | no |
| Every section | Accept | yes | no | no |
| Every section | Correct by hand | no | no | no |
| Every section | from Fact Find, waiting for document | yes | no | no |
| Every section | This overview | yes | no | no |
| Every section | Next: | yes | no | no |
| Every section | Back: | yes | no | no |
| Every section | Key points: on | no | no | yes |
| Every section | N/A | yes | yes | yes |

Rules the table does not list but that hold everywhere:

- **No *Correct by hand*, anywhere** (Paul, 02/12/2026): lines, quote details, terms and pay-outs come only from documents.
- **No working words in the client's PDF or Presentation:** *to check*, *Accept*, *from Fact Find, waiting for document*, the page buttons (*Replace quote*, *Remove quote*, *Upload ...*, *+ Add ...*, *Next / Back*), the boxes' labels, *Statements on file*, *Value: two sources disagree*.
- **A servicing quote on a policy with terms (Studio 3.9.1, Paul 15:11)** is compared item by item (exclusion number and pillar, loading % and pillar): all there = *This policy has loadings / exclusions (Exclusions 1-5): included in this quote*, the quote's pillar headings carry the same red marks and the quote has its own *Loadings and exclusions* block (as the quote prints it); anything missing or different = the full warning, an amber check naming it (Studio only), the marks and the block only what the quote prints; its terms page unreadable = the full warning and *Terms not checked in this quote* (Studio only).
- **Who pays a debt (Studio 3.9, Paul 14:29)** is read from ALL the Fact Find debt's boxes: both instalments filled = joint (the client's own Instalment shows, *50% of instalment paid by spouse* when equal, else *Spouse pays R... of the instalment*); only the spouse's = *Monthly instalment paid by spouse* with N/A; only the client's = no note; a Payer box that disagrees is an amber check in the Studio only. The same on every policy, FNA and quote debt line.
- **Order (Studio 3.9, Paul's choice A):** *Where the client is now* (Personal risk policies, Group risk benefits, Investments, Retirement and pension / provident funds, Medical aid, will & short-term), then *This review* headed by **Needs & shortfall**, then Servicing quotes, New policy quotes, Investments & goals; the same order on the screen's menu, in the PDF's pages and in the Presentation's tabs. The menu line of Needs & shortfall says which FNA is used: *2026 FNA*, *No 2026 FNA - using the 2025 FNA (dd/mm/yyyy)*, or *No FNA on file*.
- **BrightRock policy fee (Studio 3.10.2, Paul 08/12 12:37):** every BrightRock policy and quote shows the premium including the policy fee, with the line *includes BrightRock policy fee R20.00* under Monthly premium on the screen, in the PDF and in the Presentation; the screen adds *(not printed on the document: R20.00 assumed)* in amber when the document prints no fee (never in the PDF or the Presentation).
- **Your risk policy sub-tabs (Presentation only, Studio 3.10.2, Paul 08/12 12:42):** *All policies* (summary and Total row), one sub-tab per personal risk policy (insurer and number: that policy only, its full table, key points and pay-out sub-tab), *Capital Legacy* when there is a plan; Business cover the same with two or more business policies. The screen and the PDF are unchanged.
- **Capital Legacy plan (Studio 3.10.1, Paul 08/12 11:21):** its own card after the personal risk policies on the screen, in the PDF and in the Presentation: the label *Capital Legacy - estate protection*, the chip *Not counted in totals* (PDF: *Not part of your cover totals*), *Capital Legacy PN...*, product, underwriter, start date, schedule date, broker on record, monthly premium (two decimals), View policy schedule (screen and Presentation); the table Benefit / What it does / Benefit amount with the Plan value; term, premium increases, capitalisation benefits, beneficiary of Immediate Liquidity with %; *Linked to the client's Capital Legacy will* (PDF: *your*) when the will is with Capital Legacy. Never the four pillars, never in a total; the personal Total row carries *The Capital Legacy plan below is not in these totals*.
- **Studio 3.10.5 (Paul 08/12 18:30 to 18:44):** the Capital Legacy card is no longer after the personal risk policies nor on a Your risk policy sub-tab: it is under Medical aid, will & short-term beside the Will (screen, PDF, Presentation), with Upload / View / Remove policy schedule; the policies Total row is *Total covers* (the client's own lines only); a debt's Monthly instalment is the Fact Find's; cession letters as in the table above.
- **Business cover (Studio 3.10.1, Paul 08/12 10:57):** every business policy (keyman, buy and sell, contingent liability, other) shows exactly what a personal risk policy shows, in the same order, on the screen, in the PDF and in the Presentation (row, type label, standard table, detail fields, lines, Loadings and exclusions / Standard rates, pay-out, View button or *Document not linked*, Remove buttons on the screen); its own *Total business cover* row, never added to the personal totals.
- An **FNA** (servicing or new business) is shown **only under Needs & shortfall** (with its counter offers, terms, pay-out and comparison).
- **Servicing quotes** shows the servicing shortfall, reduced, increase, reduction and change quotes; **New policy quotes** the new business shortfall, reduced and comparative quotes.
- The **change moment pay-out** in the PDF and the Presentation is only the *Value of your change moment pay-out* table and its lines; the monthly payments and the year-by-year projections are in the Studio only.
- An empty group cell is **N/A**, never a dash; a figure no source on file has is **Not available** in amber (a quote only); a current policy's need with no income portion is **N/A**.
- **Standard rates** (Studio 3.9.1, Paul 04/12 16:17-16:18): on every policy and quote, when the document was read and shows no loadings and no exclusions, the red *Loadings and exclusions* button is replaced by a GREEN *Standard rates* label that cannot be clicked; only terms give the red button; a page that could not be read, or was never read: neither (the amber check stays).
- A **current policy's loadings and exclusions** (Studio 3.9): small red words under the pillar heading (*Exclusion 3*, *Exclusion 4&5*, *25% loading*) and a *Loadings and exclusions* block below the premium and above the change moment pay-out (See more / See less on the screen and in the Presentation, printed open in the PDF). *No loadings or exclusions apply to this policy.* only when a schedule was read and shows none; nothing in the PDF or the Presentation while the terms were not checked.
- The pension fund row reads the **fund's own name**, with *administered by ...*; the group risk scheme reads the **employer's** name.

## Uniformity (Studio 3.9.1, Paul's standing rule of 4 December 15:17 and 15:19)

Every policy schedule, FNA, shortfall, reduced, comparative, servicing and new policy quote is presented the SAME way: what one has, every other that has it shows in the same place and wording. **Uniformity never removes anything: when kinds differ, the missing element is ADDED (the richer version wins); anything that would be removed needs Paul's yes first.** On the Presentation each element carries `data-uni`; `tests/browser/t-overview-uniform.js` draws a policy, a servicing quote and a new quote on the invented client and fails when an element one has is missing from another that has it, or comes in another order. *if it has one*: shown only when that policy or quote has the thing (terms, a debt with an Instalment Protector).

**Studio 3.9.2 (Paul's Presentation redesign, GO 04/12 16:37; NOTHING removed, uniformity by adding):** in the PRESENTATION every policy and every quote has ONE heading card (`data-uni="head"`): a status badge; a title naming the kind and the number (*BrightRock Policy schedule · <no>*, *BrightRock Servicing quote · CP <no>* (never *change*), *Servicing shortfall quote*, *Reduced quote*, *<Insurer> Comparative quote · Quote <no>*); ONE meta line (`meta`: a policy *product · Start · Schedule date · Disability to age · Broker on record*; a quote *Dated · changes <insurer> policy <no> · starts · Disability to age*); a View button (*Document not linked*, disabled, when the document cannot be reached); the premium big on the right; under it ONE red rates pill (`rates`) and EITHER the red *Loadings & exclusions (n)* button (`terms`) OR the green *Standard rates* (`std`). The grey detail line (`det`) and the Instalment Protector sentence (`ipnote`) are no longer drawn on the Presentation's slides: every fact of the detail line is on the same page (rates: the pill; disability to age: the meta line; ACI: the ACI column; monthly premium: the big premium and the bar), and the sentence is the first Income protector key point (and a debt line's), with *Instalment Protector, ceded to the bank* in red in the debt's income protector cell. The Studio screen and the PDF keep both exactly as before. The servicing *On <policy>* line is in the meta line; the red *...: included in this quote* line goes when every term is printed (the warning when something is missing stays); the servicing selector is a compact *‹ 1 of n ›* only when there is more than one servicing quote. A Waiting period chip and column heading with an hourglass; its key point says the waiting period of the policy or quote.

| Element (in this order; 3.9.1, still true of the Studio screen and the PDF) | data-uni | Policy | Servicing quote | New quote |
|---|---|---|---|---|
| Heading line: a status badge, a kind chip, insurer, number, date, monthly premium | head | yes | yes | yes |
| Rates in red beside the number (*Non-smoker rates* / *Smoker rates*, else the Fact Find's, marked) | rates | yes | yes | yes |
| Detail line: Rates, Disability to age, ACI, Monthly premium | det | yes | yes | yes |
| The standard table (the same columns, order and labels; red pillar marks under the headings when there are terms) | table | yes | yes | yes |
| Loadings and exclusions: a red button opening the full-size view (the Studio and the PDF: the full block); **a document read with no loadings and no exclusions: a GREEN *Standard rates* label that cannot be clicked** (Paul, 04/12 16:17); terms not checked: neither (the amber check stays) | terms | if it has one | if it has one | if it has one |
| Instalment Protector note | ipnote | if it has one | if it has one | if it has one |

**Studio 3.9.3 (Paul 05/12, NOTHING removed):** every servicing quote has, in the Presentation, *Compared with what you have now* and *What changes* (green adds, red removes) on its sub-tab beside *The quote* and *Your change moment pay-out* (the Studio screen and the PDF draw them under the quote); the compare rows are *What you have now (<insurer> <policy no>)* for a servicing quote and *This quote (CP <no>)* on all three. The rates are only *Non-smoker rates* / *Smoker rates* (red) on all three, never any source wording (the schedule first, then the quote, the Fact Find only when no document prints them); a schedule the Fact Find contradicts is a Studio check only. ONE View button per document per screen: a document shown twice keeps the heading card's button. The policy's pending line: *Servicing quote · CP <no>*. The Presentation's *Fact Find* tab (green, at the right end of the top bar) opens the client's Fact Find inside the Presentation, read-only until Edit (typing only, no voice).

**Studio 3.9.4 (Paul 05/12 11:58):** the meta line no longer carries *Disability to age* on the Presentation (the column headings keep *Age 65*; the Studio screen and the PDF keep it); a quote's status badge is a button on the Presentation (the Studio's statuses plus Not accepted; the choice saved into the overview file in place); the broker on record that is Wealth Revolution / Paul / WR reads *Broker on record: Paul Kafentzis* on all three outputs (another broker as printed); an older quote's verdict (*Accepted · now policy <no>* / *Not accepted*) is on its badge on all three outputs, and *Acceptance not confirmed* is a Studio check only.

**Kind-specific, not a difference:** a servicing quote's *On <policy>* line, reason and comparison with the policy; a policy's replacement and pending notes; a new quote's comparison, underwriting and counter offers. **The change moment pay-out (Paul's ruling, 04/12/2026 15:48, option B):** in the Presentation it sits behind the *Your change moment pay-out* sub-tab on BOTH a policy and a quote (a policy's view has *The policy* / *Your change moment pay-out*; the all-policies page shows a button that opens it, not the block under the lines), so nothing needs scrolling; the content is whole, nothing removed. The Studio screen and the PDF stay as they are (the PDF prints only the *Value of your change moment pay-out* table). `tests/browser/t-overview-uniform.js` checks it.

- **Studio 3.10.7 (Paul 09/12):** each life's extra monthly benefit (a Retrenchment Protector) in small type under that life's income protector figure (*R6,000.00 p.m. Retrenchment Protector*), never in Total covers; the amber Capital Legacy line on the Will / legacy row when the client has a Capital Legacy plan and no schedule is on file.

**THE BALANCE RULE (Studio 3.10.7, Paul 09:54 and 09:57, a FIXED rule; ONE function, `check.findBalanceMistake`, for every balance check):** when an FNA (or servicing FNA) does not balance (Total income protected under Life cover, Lump sum disability and Income protector not equal), the page FINDS THE MISTAKE before it says anything: (a) DEBT lines: the monthly instalment comes from the FACT FIND (the client's own share of the matched debt; the classic overview as second reference): a differing figure is corrected, amber *corrected from the Fact Find: was R x, the Fact Find says R y*; (b) INCOME PORTION lines (household, child care, death-related): the quote's own text layer is read on this computer and a figure the quote does not print is replaced by the printed figure that makes it balance, amber *corrected from the quote: was R x, the quote prints R y*; (c) then it checks again; only if it still does not balance is the exact line named with the figure and the source (*Does not balance on the quote itself: lump sum disability R a against R b under life cover and income protector; the quote prints these lump sum disability lines: ...*); (d) a figure really missing keeps *No information available* on that line only, and the sentence names it. Never the vague *information is missing*. Screen, PDF, Presentation.

**PAUL'S ANSWER (10:36), the balance rule by kind, in the ONE function `check.findBalanceMistake`:** (1) an FNA quote (new business or servicing FNA): Total income protected under Life cover and Lump sum disability MUST equal the Income protector total; when it does not, the mistake is found as above, then the line named. (2) EVERY OTHER BrightRock quote (shortfall, reduced, comparative, any new business quote, every servicing quote): the totals do NOT have to balance and no balance warning is given, BUT each debt line's monthly instalment must equal the Fact Find's (the client's own share of a joint debt; a difference corrected amber *corrected from the Fact Find: was R x, the Fact Find says R y*) and each income portion must be the figure the quote prints (a misread figure corrected from the ONE printed figure within 1%, amber *corrected from the quote: was R x, the quote prints R y*; otherwise named: *<line>: the <pillar> income portion R x is not printed on the quote: check it against the quote*). (3) a current policy schedule: no balance check (Paul's 3.5 rule).

## Personal risk policies - rules by policy type (Studio 3.10.9; the Fix Skills chat, Paul 09/12 17:23)

Every rule below is applied on the Studio screen, the PDF AND the Presentation, and is proved by `tests/browser/t-overview-rules3109.js` (one invented client with every policy type; each check line starts with its row; it fails on 3.10.8). Load from client folder reads every document again with the current reader (`rereadAll`, Paul's rule of 09/12 10:41; a file saved by an older Studio is settled again on opening by `check.settleAll`), so these rules apply to files saved by older versions too.

| Row | Rule | Where in the code | Test |
|---|---|---|---|
| 1 BrightRock, single life | Need lines (household, each child, each debt, death-related, additional expense); additional expense = severe illness only, other cells N/A (never R0 or empty); ONE ACI box in BrightRock's words, ABI per line; a debt's instalment ONLY from the Fact Find (then the classic overview, amber when they differ); the change moment pay-out; loadings and exclusions from the schedule; smoker rates in red; cession letters; the income balance check on an FNA only, never on a policy | `calc.stdTable`, `stdNA`, `settleDread`; `check.fillInstalments`, `docs.applyOldFigures` (`debt.inst`); `payoutBlock`, `cmpTable`, `cmpView`; `calc.settlePolicyTerms`, `policyTermLabels`; `calc.ratesOf`; `calc.cessionFor`, `OV.view.cessionList`; `calc.balanceApplies` | `t-overview-rules3109` ROW 1 (also `t-overview-studio356`, `t-overview-studio3105`, `t-overview-studio39`) |
| 2 Any other insurer, single life | One row: four pillars, waiting, ACI, ABI, premium; extra benefits (a Retrenchment Protector) as their own items (its own column); 99/99/9999 = Whole of life (WOL); the latest-dated source wins per figure (schedule, Astute, classic overview, anniversary letter); no Total income protected (BrightRock only) | `store.flattenPolicyLines`, `calc.stdTable` (`retrCol`, `show.income`), `calc.settleWol`, `calc.settleLatest`, `figWinner` | ROW 2 (also `t-overview-studio3107`, `t-overview-studio3108`) |
| 3 Joint life (any insurer) | One card: the client's row first, the other life greyed *not counted in <client>'s totals*; lives matched by first name, initial and title, never by order; one schedule premium never split, *Joint premium, covers both lives (no split on the schedule)*; no Total covers or Total income protected on the joint table (*Policy total (<client>)* only) | `docs.jointFrom`, `rowIsSelf`, `ownRowIp`, `ownExtra`; `calc.stdRows`, `jointPremium`, `lifeName`; `stdRowHTML` (Studio), `stdBody` (PDF), `otherLifeRow` (Presentation) | ROW 3 (also `t-overview-studio3109`, `tests/overview-studio3109.test.js` (2)) |
| 4 The client is a life on someone else's policy | A two-lives block: the client's cover counted, the owner's row greyed and not counted; the premium *paid by the owner, <name>* and never in her total | `docs.applyAstutePolicies` (`astuteMatch`, `insuredNotOwner`, `addInsuredPolicy`); `calc.insuredOnly`, `insuredPremium`, `policyTotals`; `stdTable().ownerRow` | ROW 4 |
| 5 Business policy (keyman, buy and sell, contingent liability) | The Type of policy box; moves to Business cover, drawn exactly like a personal policy with its own totals; asked when no document settles it | `ptypeSel`, `calc.policyUse`, `policyTypeOf`, `bizEntries`, `useAsks`; `policyTable(true)`, `polTablePDF(.., list)`, `policiesView(b, true)` | ROW 5 (also `t-overview-studio3101`) |
| 6 Capital Legacy | Never under Personal risk policies or in any total; only under Medical aid, will & short-term | `calc.isLegacyItem`, `riskItems`, `legacyCard`; `otherBlock`, `legacyPDF`, `legacyView` | ROW 6 (also `t-overview-studio3106`) |
| 7 Loadings and exclusions | BrightRock rules unchanged; other insurers: the choice Standard rates / Loadings and/or exclusions and a box of the terms (Expand / Minimise, Read from the schedule); only from the schedule or underwriting, never made up, the source shown; a choice the document disagrees with is an amber check; kept by a Re-read | `calc.otherTerms`, `policyTermsShown`; `otherTermsHTML`, `readTermsFromSchedule`; `store.setTermsChoice`, `setTermsText`; check `terms.choice`; `policyTermsPDF`, `termsBtn` | ROW 7 (also `t-overview-studio3109`) |
| 8 Totals | ONE TOTAL COVERS row at the bottom = the client's own cover across every policy (her life on a joint policy, her cover as an insured life; never the other life, never a business policy, never Capital Legacy), the Retrenchment protector its own column; every total under its pillar, cards open or closed | `calc.policySummaryTotals`, `policyTotals`; `policyTots` (Studio), the TOTAL COVERS table in `polTablePDF`, `totTbl` (Presentation); one grid `POL_COLGROUP` / `POL_W` | ROW 8 (also `t-overview-studio3109`, `t-overview-studio3108`) |
