# Client Overview Framework - Rulebook (approved by Paul 01/12/2026 13:26)

Written by the Fix Skills chat. Approved by Paul ("go" on the mock-up boards). For the Studio (Chat 4) and the client-overview-skill. Plain words; the how is the builder's to decide, explained back first.
Mock-ups (view only, they hold a REAL client's figures, never copy names or figures into the repository): https://claude.ai/artifact/3FjwJCzwoz8rTw72GryRzz (the bottom "real figures, start to finish" row is the approved target; the concept row and scenarios S1-S3 show the same rules).

## 0. Never changes
- The quote table (the agreed layout: need with name / bank / type, income portion and monthly instalment boxes, Total lump sum, Total income protected, Monthly premium) is never redrawn or changed.
- N/A where a benefit does not apply to a need, never R0 (revision r rules stay).

## 1. Every item has ONE role
| Role | Meaning | Shown? |
|---|---|---|
| Current | In force now (schedule, statement, Astute fallback) | Yes, Where you are now |
| Pending | Accepted / signed, not yet in force; has an effective date | Yes, as a banner on its current policy |
| Proposal | A quote of THIS review not yet decided | Yes, This review |
| Background | The latest FNA when there is none this review | Yes, Where you are now, no premium |
| History | Everything superseded, declined, dead or older | No (folded "History (not shown)" list only) |

## 2. What replaces what
| Event | Result |
|---|---|
| New schedule arrives | Replaces the old one as Current; any Pending change for that policy folds into it |
| Quote signed / accepted | Proposal -> Pending (effective date from the guide / acceptance; if two dates disagree, the Studio's Claude asks) |
| Quote declined / not taken up | -> History |
| New FNA | Replaces the Background FNA |
| Newer quote of the same kind on the same policy | Older one -> History |
| Newer statement / value | Replaces the older value (newest date wins, source and date shown) |
| Dead folder (Transferred, Cancelled, Lapsed, NTU, Not Taken Up, Declined, Withdrawn) | -> History |
| Earlier-year quote (e.g. a 2025 proposal already done) | -> History, never "Proposed" |

## 3. Years
- The review year comes from the overview date.
- Past FNA: shown ONLY when there is no FNA this review, as Background, no premium, with the line "No <year> FNA on file - the latest FNA is from <year> (<date>)".
- Past shortfall quotes: never shown. Past quotes of any kind: never shown.
- Group benefits: shown as current, each figure with a small year chip when it is not from this year.

## 4. Menu (Studio)
- Client details
- WHERE YOU ARE NOW: Current personal risk policies (renamed from "Current policies") · Your last needs analysis (only when Background) · Group benefits · Investments · Retirement funds · Medical aid, will & short-term
- THIS REVIEW: one entry per policy with a servicing quote · New policies (new business quotes) 
- INVESTMENTS & GOALS: Proposed investments · Goal reports
- BUSINESS (only for a business owner / business cover): see 9
- History (not shown), folded at the bottom

## 5. Investments and retirement funds
- Columns: Investment / Policy number / **Start date** / Value / Value date and source / Contribution / **Rate of return**; Total row.
- Retirement funds: Fund / **Start date** / Value / Date (year chip) / Contributions / **Rate of return**.
- Rate of return column always shown; filled only when a provider states one (e.g. an IRR letter: "9.47% p.a. (IRR to 03/12/2025)"); never worked out by the Studio.
- Start date from the statement / Astute / welcome letter.

## 6. Group benefits
- Use the latest figure that exists for each benefit (e.g. life from a 2024 statement, disability from a 2026 Astute) and flag it: amber note "Group life and funeral are the latest amounts we have (<source date>). Astute <date> lists them with R0. Ask the employer / insurer for a current statement."
- Astute giving R0 for a group benefit means "not supplied", never "no cover".

## 7. Pending change banner
- On the current policy: "Accepted change: from <effective date> this policy becomes R<new premium> a month (<quote type> <CP number>, signed <date>): <one line of what changes>. The new schedule replaces these lines when it arrives."
- Badges: Current, Pending.

## 8. (Removed) No Claude chat box
- **Paul, 1 December 19:52 (relayed by the Fix Skills chat): there is NO chat box in the Studio** (no stub, button or placeholder). The Studio itself shows what a chat box would have asked: where two dates disagree, a figure is missing or out of date, or a found quote may not belong to this review, an amber check on the page names both values and the source of each, and Paul picks or types the right one there. Nothing is guessed and nothing is hidden.

## 9. Business section (Paul 13:23)
- Strictly a separate overview, but included in the Presentation (and Studio menu) under its own BUSINESS heading, only when the client owns a business or has business cover.
- Shows: the business's name; structure and the client's shareholding; partners, business loans, surety; existing business policies (insurer, type: keyman / buy and sell / contingent liability, cover, beneficiary); this review's business quotes and what is still needed.
- Fed by the Fact Find's Business assurance page and the new Business Assurance priority.

## 10. Presentation
- Same order: Front page (the true story of this review, e.g. "Your last needs analysis is from 2025; none was done in 2026", "One change this review: ..."), Where you are now (current personal risk policy, last needs analysis if Background, group benefits, investments and retirement), This review (each quote: quote table, pay-out, Compared with what you have now, What changed need by need for servicing), Good to know (e.g. Instalment Protector), Business (if any), Also in place (medical aid, will, short-term).
- Nothing from History appears.

## 11. Model client for building and tests (INVENTED, use this, never a real client)
Daniel Marsh, born 14/03/1979, net R92,000 p.m., meeting 20/11/2026, overview 25/11/2026.
- Current personal risk: BrightRock 700000001, R4,850.00 p.m. Accepted straight increase CP 120000002 (new bond "House - Oakview", R3,900,000), new premium R6,120.00 from 01/02/2027 -> Pending banner.
- Background FNA: 10/12/2025, R10,400.00 (no 2026 FNA) -> "No 2026 FNA on file - the latest FNA is from 2025 (10/12/2025)".
- Group (employer "Northwind Ltd"): life R5,800,000 (statement 2024, chip 2024, Astute 2026 gives R0 -> flag), disability R110,000 p.m. (Astute 2026), funeral R20,000 (2024 chip).
- Investments: Allan Gray RA 500001, start 01/06/2015, R410,000, R1,500 p.m., no rate; Coronation TFSA 500002, start 05/05/2023, R96,000, no rate; Satrix unit trust 500003, start 02/02/2021, R38,000, rate "8.10% p.a. (IRR to 30/09/2026)".
- Retirement fund: provident, start 01/07/2020, R210,000 (31/08/2025, chip 2025).
- History: 2025 accepted servicing quote, 2025 change moment guides, a 2025 tax-free lump sum quote (done), a Transferred RA folder.
- Business: "Marsh Agri (Pty) Ltd", 100%, keyman Discovery R8,000,000 existing; keyman quote requested (still needed: cover amount).

## 12. Build order (suggested)
1. Roles + what replaces what + years (1-3); 2. Menu and rename (4); 3. Columns and flags (5-7); 4. Business section (9); 5. Presentation (10). (A sixth step, a Claude chat box, was removed on Paul's word of 1 December 19:52.)
Each step explained back in a short table, built on Paul's word, merged on his own "merge". Contract changes (new keys: role, effectiveDate, startDate, rateOfReturn, business block) go in the FOR THE FIX SKILLS CHAT block so the client-overview-skill follows.
