# Client Overview Studio - THE SPECIFICATION (final)

**Version:** 1.0 draft for Paul's approval, 01/12/2026 (Athens time)
**Written by:** the Fix Skills chat, for Paul, Chat 4 (the Studio) and the client-overview-skill
**Paul's decisions 01/12/2026 17:40:** RAs on Retirement funds; a bond swap is a "Servicing change"; the last FNA and the shortfall on "Needs & shortfall" under Where the client is now; provident / pension values count as cover in the shortfall.
**Mock-ups:** private (made from a real client's figures, kept out of the repository); the 10 screens are described in this document.
**Status:** APPROVED by Paul on 01/12/2026 ("go") together with the mock-ups. Build it as one release, in the order of the gap list.

> **This document is the ONE standard.** It replaces the Overview Framework Rulebook (01/12/2026) and every earlier change list for the Studio's look and behaviour. Where an older note, a revision of the data contract or a chat message says otherwise, this document wins. The data contract (OVERVIEW-DATA-CONTRACT.md) stays the file layout; Chat 4 adds the keys this document needs there.
>
> **No real client in the repository.** Examples here use the invented client **Daniel Marsh** (section 16). No real client appears in this repository.

---

## Index

| # | Section |
|---|---|
| 0 | Never changes |
| 1 | What the Studio is for, in one sentence each |
| 2 | The menu (simple) |
| 3 | One page layout for every section |
| 4 | The display standard (one rule set everywhere) |
| 5 | Where figures come from and which one wins |
| 6 | Roles and years: what shows, what never shows |
| 7 | Where the client is now: the six sections |
| 8 | This review: quotes (how every quote is shown) |
| 9 | Servicing quotes |
| 10 | New business quotes |
| 11 | Investments & goals |
| 12 | Business (only when there is one) |
| 13 | The Fact Find link and the information flow |
| 14 | Loading documents and the checks |
| 15 | PDF and Presentation |
| 16 | Model client for building and tests (invented) |
| 17 | Acceptance tests (what must be true before "merge") |
| 18 | The 27 faults found on 01/12/2026 and where this spec fixes each |

---

## 0. Never changes

1. **The quote table** keeps its agreed layout and is never redrawn: one row per need with the need's name (and for a debt its name, bank and type), the term, Life cover, Severe illness, Lump sum disability, Income protector / sickness benefit, Waiting period, ACI, ABI; the "Income portion p.m." and "Monthly instalment" boxes under a lump sum; the rows **Total lump sum**, **Total income protected**, **Monthly premium**. Every policy table and every quote table in the Studio, the PDF and the Presentation uses this same table.
2. A line is never added or removed by hand: a schedule or a quote is added whole, replaced whole or removed whole.
3. The client's decisions (accepted, declined, underwriting, counter offers, replacements) are only ever Paul's. Nothing sets them automatically.
4. Merging happens only on Paul's own "merge" typed in the building chat.

## 1. What the Studio is for

| Part | Purpose |
|---|---|
| Where the client is now | What the client HAS today, each figure from its newest document, with its date |
| This review | What we quote THIS year: servicing quotes on his policies, new policy quotes |
| Investments & goals | Proposed investments and goal analysis reports of this year |
| Business | The client's business cover (only when there is a business) |
| PDF / Presentation | The same story, printed and presented, in the same order |

## 2. The menu (simple)

Ten entries at most, in three groups. One dot per entry. Nothing else in the menu (no sub-lists of quote kinds, no "needed" ticks, no "Not asked for" lines, no help text).

```
Client details
WHERE THE CLIENT IS NOW
  Personal risk policies
  Group benefits
  Investments
  Retirement funds
  Medical aid, will & short-term
  Needs & shortfall
THIS REVIEW
  Servicing quotes
  New policy quotes
  Investments & goals
BUSINESS                      (only when the client has a business)
  Business cover
```

- **The dot:** grey = nothing yet; amber = something to check (the count beside it, e.g. "2"); green = checked; dashed = not needed (e.g. no business). Hover shows the reasons.
- **Under the entry, one small grey line only**, saying what is there, e.g. "1 policy", "2 quotes", "None requested", "2025 FNA (no 2026 FNA)".
- **Kinds of quote are not menu entries.** They are labels on each quote inside its page (section 8).
- The Business group appears only when the Fact Find says the client owns a business or has business cover, or a business document is loaded.
- Back / Next at the bottom of every page follow the menu order and skip dashed entries.
- **Top bar (fixed):** New · Open · Save · Load from client folder · Other forms ▾ (Fact Find, Risk Application, Investment Application: all open THIS client, section 13) · Update Fact Find (section 13) · Preview PDF · Save PDF · Present. **Plus one quiet "More ▾" menu that keeps today's housekeeping so nothing is lost: Save as · New review year · Folders · Settings · Check all blocks.** Nothing else on the bar.

**Where each thing shows (quick map; nothing extra in the menu).**

| What happened | Where it shows |
|---|---|
| A **new FNA** done this review | **New policy quotes** as an "FNA" quote block; **Needs & shortfall** shows it as the FNA the shortfall is worked from (it replaces the "last FNA" from an earlier year) |
| A **servicing FNA** (on a current policy) | **Servicing quotes**, under that policy, kind "Servicing FNA" |
| **Current group risk** | **Group benefits** (the five rows); it counts as cover in the shortfall |
| The **shortfall** itself | **Needs & shortfall** (need minus group benefits, investments and retirement funds) |
| A **shortfall quote** on new business | **New policy quotes**, kind "Shortfall" (only offered when there is group risk or investments) |
| A **shortfall quote** on a current policy | **Servicing quotes**, kind "Servicing shortfall" |
| A **reduced quote**, new business | **New policy quotes**, kind "Reduced" |
| A **reduced quote** on a current policy | **Servicing quotes**, kind "Servicing reduced" |
| A **comparative quote** | **New policy quotes**, kind "Comparative" |
| Straight increase / straight reduction / one bond swapped for another | **Servicing quotes**, kind "Straight increase", "Straight reduction" or "Servicing change" |
| Investment proposals and RGAR / EGAR | **Investments & goals** |

On **Needs & shortfall**, under the shortfall table, one plain line points to any shortfall quote: "Shortfall quote: see New policy quotes" (or "Servicing quotes"). Nothing else is added to the menu.

## 3. One page layout for every section

Every page of the Studio is built the same way, top to bottom:

| # | Part | Rule |
|---|---|---|
| 1 | **Title** | The menu name, e.g. "Personal risk policies" |
| 2 | **One-line note** | Grey, one sentence max, what the page shows and where it comes from. No blue help boxes. |
| 3 | **Summary table** | One row per item; fixed columns per page (section 7); a **Total** row where the page has amounts; totals line up under their columns |
| 4 | **See more / See less** on each row | Opens that item's full detail block directly under its row (closed by default) |
| 5 | **Detail block** | Same frame everywhere: heading "<Insurer> <number> · <product>", the status chip, the "View document" button, the detail fields in a 4-column grid, then the item's table (the quote table for risk) |
| 6 | **+ Add** button under the last row | "+ Add policy schedule", "+ Add statement", "+ Add quote"; opens the client's folder |
| 7 | **Empty state** | One red-free grey line, e.g. "No group benefits in place." / "No servicing quotes this review." |
| 8 | **Back / Next** | "‹ Back: <page>" left, "Next: <page> ›" right |

The checks panel on the right lists **one line per document** ("BrightRock schedule 700000001 read · 2 to check") and nothing per field.

## 4. The display standard (one rule set everywhere)

Applies to every page, the PDF and the Presentation alike.

### 4.1 Cells

| What the cell holds | Show |
|---|---|
| An amount from the document | The amount, e.g. **R1,198,008** |
| The benefit is not part of that need (e.g. life cover on a household line, income protector on a death-related line) | **N/A** |
| The document gives **R0** for a benefit that is not part of the need | **N/A** (never R0) |
| The benefit is part of the need and the document says zero | **R0** (rare; only where the document prints it on a benefit that belongs to the need) |
| Should be on the document but isn't | **Blank with amber "Not on document"** (never "Not found" in a figure cell) |
| Astute gives R0 for a group benefit | **"Not supplied"** amber (never "no cover") |

The benefit map (which pillar belongs to which need) is fixed for BrightRock:

| Need | Life cover | Severe illness | Lump sum disability | Income protector | Waiting period |
|---|---|---|---|---|---|
| Household needs | N/A | N/A | amount + Income portion p.m. | amount p.m., else N/A | as the document prints it; N/A when it prints none |
| Child care | amount | N/A | amount | N/A | **N/A always** |
| Debt | amount (+ Monthly instalment) | N/A | amount (+ Monthly instalment) | Instalment Protector p.m. if any, else N/A | as the document prints it; N/A when it prints none |
| Death-related needs | amount | N/A | N/A | N/A | N/A |
| Additional expense needs (dread) | N/A | amount | N/A | N/A | N/A |

A policy of any other insurer is ONE row ("Cover") with its four pillar amounts.

### 4.2 Words and numbers

| Item | Standard | Example |
|---|---|---|
| Cover amounts | R, thousands comma, no cents | R4,300,000 |
| Premiums, monthly amounts, values | R, comma, 2 decimals; monthly amounts end "p.m." | R4,399.38 p.m. |
| Percentages | number + % | 3% |
| ACI | the document's own words; if only a figure, "<n>% fixed" | "10% fixed", "7.5% + age rater" |
| Dates | dd/mm/yyyy | 01/05/2024 |
| A figure not from this review's year | small amber **year chip** beside it | R183,020.29 `2025` |
| Insurer names | short trade name, always with the number | BrightRock 700000001, Momentum 01 0000000, Ninety One 700000-000001, STANLIB 700000001, Alexander Forbes, Discovery Health, Capital Legacy |
| Need names | Household needs · Child care · Debt · Death-related needs · Additional expense needs | |
| Terms (same wording everywhere, whatever the document says) | Household / income protector: "To age 65" (or 70); Debt: "<n> months"; Death-related: "On death"; Additional expense: "Whole of life"; Child care: "To age <n>" | |
| Smoker status | "Non-smoker" / "Smoker" | |
| Broker | "WR (Paul K)" green tick, or the other broker's name with a cross; company schemes "Through employer" | |

### 4.3 The need line

| Field | Rule |
|---|---|
| **Type box** (Standalone / Accelerated) | **Defaults to Standalone.** Accelerated only when the document says accelerated. Shown on every need that has it, never blank. |
| **ACI column** | Every line shows the policy's / quote's ACI (same words as 4.2). Never empty. |
| **ABI column** | Every line shows **its own** ABI from the document. When the document gives only one ABI for the whole policy, every line shows that one. "Not on document" only when the document truly has none. |
| **Debt name and bank** | From the document; when the document lacks them, from the matching Fact Find debt (by name, then amount). Never blank when the Fact Find has them. |
| **Status** | Green tick when the line came from a document and agrees with the Fact Find (or there is nothing to compare). Amber "To check: <what> - <where>" only when something is really missing or differs, e.g. "To check: bank not on schedule or Fact Find". |

### 4.4 Totals

- **Copied from the document's printed totals** (Total lump sum, Total income protected, Monthly premium). The Studio also adds up the lines; if its sum differs from the printed total by more than R1, an amber check shows both. The printed total is what is displayed.
- A monthly instalment is shown in its own pillar only, exactly as the document prints it; it is never added into a second pillar.
- Totals rows sit exactly under their columns on every page.

## 5. Where figures come from and which one wins

### 5.1 Sources

| Source | Gives | Date used |
|---|---|---|
| Policy schedule / cover summary | personal risk policy lines, premium, ACI, ABI, start date | date on the document |
| Quote (FNA, shortfall, reduced, servicing, comparative) | quote lines and printed totals | quote date |
| BR CMPO guide | change moment pay-out (same CP number as the quote) | guide date |
| Investment / RA statement, IRR letter | value, contribution, start date, policy number, rate of return | statement date |
| Group statement / employee benefit statement | group life, disability, income, funeral, severe illness | statement date |
| Provident / pension statement | value, contributions, start date | statement date |
| Astute report | any of the above when no document exists, or when it is newer | report date |
| Fact Find (Audio to Text) | what the client told us; needs, priorities, requests | meeting date |

### 5.2 The one rule: the newest dated source wins, per figure

1. For each figure, take the source with the **latest date**.
2. On the same date, a document (schedule, statement, Astute) beats the Fact Find.
3. The figure shows its source and date ("Statement 22/10/2026", "Astute 25/11/2026", "Fact Find 25/11/2026"); a figure from an earlier year carries the year chip.
4. When the winning figure differs from another source by more than R1 (or 1%), one amber check names both, e.g. "Statement 18/04/2024 R222,571.25 is older than Fact Find 25/11/2026 R346,918.90 - Fact Find used". **An older document never beats a newer figure.**
5. A document that is read is **always applied** to its row (policy number, start date, value, value date, contribution, rate of return). Reading a document and leaving the row on its Fact Find figures is a fault.
6. A person's confirmed figure is never overwritten without a check line.

## 6. Roles and years: what shows, what never shows

The review year = the year of the overview date.

| Role | Meaning | Shown where |
|---|---|---|
| **Current** | In force now | Where the client is now |
| **Pending** | Accepted, not yet in force (has an effective date) | Banner on its current policy: "Accepted change: from <date> this policy becomes R<x> p.m. (<kind> <CP>, signed <date>). The new schedule replaces these lines when it arrives." |
| **This review** | A quote dated in the review year, not decided or decided this year | This review |
| **Last FNA** | The latest FNA when there is **no FNA in the review year** | Needs & shortfall page, labelled "No <year> FNA on file - the latest FNA is from <year> (<date>)". No status, no premium decision. |
| **History** | Everything else from earlier years: older quotes of any kind (shortfall, reduced, comparative, servicing, increases, investment quotes), superseded schedules, older statements, dead folders (Transferred, Cancelled, Lapsed, NTU, Not Taken Up, Declined, Withdrawn) | **Never shown** on any page, PDF or Presentation. Listed only in the folded "Not used" list of the Load window. |

So, for historical documents the Studio shows exactly:
1. **The last FNA**, only when there is no FNA in the review year.
2. **All quotes of the review year.**
3. **The current position** (sections 7.1-7.6) from the newest documents.

## 7. Where the client is now: the six sections

All follow section 3's layout and section 4's display standard.

### 7.1 Personal risk policies

| Summary columns | Policy (insurer + number + product + start date) · Life cover · Severe illness · Lump sum disability · Income protector · Waiting period · ACI · ABI · Premium |
|---|---|
| Total row | per pillar, and premium |
| Detail block | Insurer · Product · Policy number · Date of commencement · Monthly premium · ACI (document words) · ABI · Disability to age · Cession · Broker; then the quote table of its lines; then the change moment pay-out if a CMPO guide for this policy is on file |
| Source | Newest schedule; Astute if no schedule; skeleton from the Fact Find until then ("from Fact Find, waiting for schedule") |
| Pending banner | As in section 6 |
| Not in the Fact Find | A policy found in the folder but not in the Fact Find shows red "Not in the Fact Find" and goes onto the Update Fact Find list (section 13) |

### 7.2 Group benefits

| Summary columns | Benefit · Provider · Amount · Ends at · Waiting period · Source and date |
|---|---|
| Rows (always these, in this order) | Group life cover · Severe illness · Lump sum disability · Income disability (p.m.) · Funeral cover |
| Rule | Each benefit takes its newest figure (5.2); year chip when not from the review year; Astute R0 = "Not supplied" |
| Flag (one amber line) | "Group figures are the latest we have (<source> <date>). Ask the employer for a current statement." |
| Not on this page | Investments, retirement funds, provident or pension funds (they have their own pages) |
| Empty | "No group benefits in place." |

### 7.3 Investments

Discretionary money only: tax-free savings, unit trusts, endowments, other investment plans.

| Columns | Investment (provider + product) · Policy number · Start date · Value · Value date and source · Contribution p.m. · Rate of return |
|---|---|
| Total | Value and contribution |
| Rate of return | Column always shown; filled only when the provider states one, with its basis, e.g. "9.47% p.a. (IRR to 03/12/2025)"; never worked out by the Studio |
| Empty | "No personal investments in place." |

### 7.4 Retirement funds

All retirement money: retirement annuities, pension, provident and preservation funds.

| Columns | Fund (provider + product) · Type (RA / Provident / Pension / Preservation) · Policy number · Start date · Value · Value date and source · **Employee contribution p.m. · Employer contribution p.m.** · Rate of return |
|---|---|
| Employee / employer contributions (Paul 01/12/2026; same capture as the earlier Studio) | **Provident and pension funds always carry BOTH: employee R p.m. and employer R p.m., taken from the client's payslip (POI).** The fund statement's own words (e.g. "EE 0.00% ER 3.450%") are shown beneath as the source. **No payslip on file → the amber chip "R p.m. - POI needed"** (never a guess, never a calculated figure). **A retirement annuity has no employer: employee = the client's own contribution (with its yearly increase), employer = N/A.** Waiting period and ABI are N/A for every fund. |
| Total | Value; total employee contribution; total employer contribution ("POI needed" while any provident / pension row has no payslip); two summary lines under the table |
| Check line | If the statement's percentage and its paid-in amounts disagree, one amber line says so with both figures. |
| Employer funds | Broker "Through employer" |
| Empty | "No retirement funds in place." |

### 7.5 Medical aid, will & short-term

One row each, in this order: Medical aid · Gap cover · Will · Short-term insurance. Columns: Item · Provider · Plan / detail · Broker · Note. No documents uploaded here except a legacy protection plan, which is part of the Will row when it is the same provider (one row, never a second empty row). Short-term is managed by Cameron Maritz (note only). "None" rows say "No gap cover." etc.

### 7.6 Needs & shortfall

| Part | Rule |
|---|---|
| The FNA shown | The review year's FNA if there is one (it is a quote and also appears in This review); otherwise the **last FNA** with the line "No <year> FNA on file - the latest FNA is from <year> (<date>)" |
| Its table | The quote table, unchanged, with its printed totals; no premium decision, no status for a last FNA |
| Shortfall | Need (from the FNA shown) minus current cover, per pillar. **Current cover = group benefits + investments + retirement funds (retirement annuities, provident, pension and preservation funds; Paul 01/12/2026) only; personal risk policies are never counted** (they are what we review or replace). |
| Label | "Worked out from the <year> FNA (<date>)" |
| When it can't be worked out | One line saying why, e.g. "No FNA on file." |

## 8. This review: quotes (how every quote is shown)

Every quote, servicing or new business, is one block with exactly these parts, in this order:

| # | Part | Rule |
|---|---|---|
| 1 | **Heading** | "<Insurer> <kind label> <CP number> · <date> · R<premium> p.m." e.g. "BrightRock Straight increase 100000001 · 05/11/2026 · R5,000.00 p.m." |
| 2 | **Kind chip** | Servicing: Servicing FNA · Servicing shortfall · Servicing reduced · Straight increase · Straight reduction · Servicing change. New business: FNA · Shortfall · Reduced · Comparative |
| 3 | **On policy** (servicing only) | "On BrightRock 700000001" |
| 4 | **Details row** | Rates (Non-smoker) · Disability to age · ACI (document words) · Monthly premium |
| 5 | **The quote table** | Section 0, unchanged: exactly the table the Studio has today (verified against Paul's screenshot 01/12/2026). Columns: Need · Term · Life cover · Severe illness · Lump sum disability (Age) · Income protector / sickness benefit (Age) · Waiting period · ACI · ABI. Each need carries its tick or amber "to check" chip, its type box (Standalone default / Accelerated), and for a debt its name, bank and the red "To be ceded to the bank". Life cover and lump sum disability carry an income-portion (or monthly instalment) box under the amount; the income protector carries "p.m." and "Instalment Protector". Under the lines: Total lump sum · Total income protected (per column) · Monthly premium with its rates · the Instalment Protector note. The mock-ups (screens 1, 6, 7) show this exact table; only the display standard's words and N/A rule are applied to it. |
| 6 | **Change moment pay-out** | Every BrightRock quote, from the BR CMPO guide with the same CP number: Activation date; one row per pay-out (Total / Retirement): today's value, projected value, pay-out date. "Guide not on file" amber when missing. |
| 7 | **Compared with what you have now** | One table: rows Life cover · Severe illness · Lump sum disability · Income protector · Premium; columns Now · This quote · Difference. Servicing: "Now" = the one policy it is on. New business: "Now" = all current personal risk policies, plus an "After replacing" row when the quote replaces a policy. Plain figures, no arrows, no strike-throughs. |
| 8 | **What changes** (servicing only, one line each) | Plain sentences of what the quote adds, removes or changes, e.g. "Adds debt House - Oakview R3,900,000 (240 months)." "Removes debt House - Elmwood R1,200,000." |
| 9 | **Decision** | Status (Accepted / Client declined / pending), then underwriting outcome, loadings and exclusions, counter offer, replacement question - all Paul's, as agreed on 24-25/11/2026 |

## 9. Servicing quotes

- One page, "Servicing quotes", grouped **by current policy** (a sub-heading per policy: "BrightRock 700000001"), each quote a block as in section 8.
- **The kind is decided by what the quote does, against the policy it is on:**

| The quote | Kind |
|---|---|
| Re-quoted to full needs (an FNA on the policy) | Servicing FNA |
| The gap added on top of the schedule | Servicing shortfall |
| The policy cut down to a budget | Servicing reduced |
| Only adds or raises lines | Straight increase |
| Only removes or lowers lines | Straight reduction |
| **Adds AND removes lines** (e.g. one bond replaced by another) | **Servicing change** (new kind) |

The Studio compares the quote's lines with the policy's lines to decide; the file name ("Serv Increase") is only a first guess. When the two disagree, the kind follows the lines and one amber check says so.
- Several quotes of one kind on one policy: only the newest is shown.
- A servicing quote never becomes a second policy and replaces nothing.
- Only review-year quotes are shown (section 6).

## 10. New business quotes

- One page, "New policy quotes", each quote a block as in section 8, in the order FNA · Shortfall · Reduced · Comparative.
- A shortfall quote is only possible when the client has group benefits or investments; it is not offered otherwise.
- Only one new business quote can be accepted at a time unless Paul marks a second policy as intended (the warning stays).
- The replacement question ("Will this quote replace an existing policy?") and the red note on the replaced policy stay as agreed.
- Only review-year quotes are shown.

## 11. Investments & goals

| Part | Rule |
|---|---|
| Proposed investments | Review-year investment quotes only (RA, TFSA, endowment, living annuity). Columns: Type · Provider · Quote number · Lump sum · Monthly · Net invested · ACI. A quote from an earlier year is History. |
| Goal analysis reports | RGAR / EGAR: requested this review with figures, or the line "Client did not request one at this time." |

## 12. Business (only when there is one)

Shown only when the client owns a business or has business cover. Business name · structure and the client's shareholding · partners, business loans, surety · existing business policies (insurer + number, type: keyman / buy and sell / contingent liability, cover, and the beneficiary only when a document gives it) · this review's business quotes (section 8 blocks) · what is still needed. Strictly a separate overview; included here and in the Presentation under its own Business heading.

## 13. The Fact Find link and the information flow

### 13.1 One client, linked

- The overview stores which Fact Find it belongs to (file name and client).
- **Other forms ▾ → Fact Find** opens **that client's** Fact Find. If the Fact Find page has another client open, it asks first: "Open Daniel's Fact Find instead of <other client>? (your open one is saved first)". The same for the Risk Application and the Investment Application.
- Opening the Studio for a client reads that client's Fact Find automatically; the header shows "Fact Find 25/11/2026 linked".

### 13.2 Which informs which

| Kind of information | Master | Flows to | How |
|---|---|---|---|
| **What the client HAS** (policies and their lines, cover, premiums, values, contributions, start dates, policy numbers, group benefits, retirement funds, broker on record) | **The Overview** (it reads the documents) | → the Fact Find | Button **Update Fact Find**: shows the list of differences ("Momentum RA value R346,918.90 → statement R… (22/10/2026)"); Paul ticks Accept; the Fact Find rows are updated, marked "from Overview <date>", and the "Schedule(s) requested" boxes of WR policies become "Policy Schedules saved in Client File". |
| **What the client WANTS / NEEDS** (priorities, needs, quote requests, health, notes, action points, children, debts as told) | **The Fact Find** (the meeting) | → the Overview | Automatic when the Studio opens; the quote requests decide which quotes the Load window looks for. |

Rules: only "what the client has" ever moves from the Overview to the Fact Find; Paul accepts every change; nothing is lost (dated note, previous file kept); decisions are never moved.

### 13.3 Review client vs prospect

| | Review client | Prospect |
|---|---|---|
| Start | Fact Find pre-filled (review-fill skill); Studio loads the folder | Fact Find from what the client tells us; rows amber "As told by client" |
| Documents | Schedules, statements, Astute on file → Overview → Update Fact Find | Action points ask for the LOA and schedules; the Overview shows "No schedule yet" |
| When documents arrive | - | Loaded into the Overview → Update Fact Find replaces the "as told" figures (the list shows what was said vs the document) → from then on like a review client |

## 14. Loading documents and the checks

1. **Load from client folder** finds every live policy folder (a "(Linked to PK)" folder is a live WR policy), reads its newest schedule / statement, the Astute, the review-year quotes asked for in the Fact Find, and the CMPO guides; routes each document to its page (a provident or pension statement → Retirement funds; a group statement → Group benefits; a legacy plan → Medical aid, will & short-term).
2. Older-year documents are not read; they appear only in a folded "Not used (earlier years)" list in the Load window.
3. A review-year quote found but not asked for in the Fact Find is listed once with "Add it".
4. Every document read is applied to its row at once (5.2 rule 5) and the page dot updates.
5. **Checks:** amber only for a real problem, each one sentence naming what and where; one line per document in the checks panel; green when everything agrees. Examples of checks that must exist: older document vs newer figure; printed total vs sum of lines; quote kind vs file name; a Fact Find debt missing from a servicing quote ("Debt House - Elmwood is in the Fact Find, not in this quote - was it replaced?"); CMPO guide missing; group figure from an earlier year.

## 15. PDF and Presentation

- **Same order as the menu**, same tables, same display standard, nothing the Studio does not show.
- Where the client is now: always printed; empty sections say so in one line.
- This review / Investments & goals / Business: printed only when they hold something. **One rule for every PDF page and Presentation tab: a page or tab with nothing to show is left off, never greyed** (the Where the client is now pages are the exception: always there, with their one-line empty note).
- Never printed: History, checks, amber notes, adviser-only notes.
- **The Present button opens the Presentation** (tabs in menu order; front page first). It is a button in the top bar, not a menu entry.
- Presentation front page tells the true story of this review in plain sentences (e.g. "Your last needs analysis is from 2025; none was done in 2026." "One change to your BrightRock policy this review."), no figures on the cards.
- Presentation design stays as approved (white background, WR blue and orange, rounded tables, key-points panel with on/off switch).

## 16. Model client for building and tests (INVENTED)

Daniel Marsh, born 14/03/1979, net R92,000 p.m., meeting 20/11/2026, overview 25/11/2026.
- Personal risk: BrightRock 700000001, start 01/05/2023, R4,850.00 p.m., ACI 10% fixed, ABI per line 5% / 0% / 3% / 3%. Lines: Household (lump sum disability R9,000,000 + R50,000 p.m.), Debt House - Oakview R1,100,000 (Nedbank, accelerated, 230 months), Death-related R3,000,000, Additional expense R500,000.
- Servicing change CP 120000002 (05/11/2026, R6,120.00): removes debt House - Oakview, adds debt House - Riverside R3,900,000 (240 months) → kind "Servicing change", check about the removed debt.
- Last FNA 10/12/2025, R10,400.00 (no 2026 FNA).
- Group (Northwind Ltd): life R5,800,000 (statement 15/12/2025, chip 2025), income disability R110,000 p.m., funeral R20,000.
- Investments: Coronation TFSA 500002, start 05/05/2023, R96,000 (statement 22/10/2026); Satrix unit trust 500003, start 02/02/2021, R38,000, "8.10% p.a. (IRR to 30/09/2026)".
- Retirement funds: Allan Gray RA 500001, start 01/06/2015, statement 18/04/2024 R300,000 and Fact Find 20/11/2026 R410,000 → R410,000 used, check names both; provident fund start 01/07/2020, R210,000 (31/08/2025, chip 2025).
- History (never shown): 2025 servicing quote, 2025 CMPO guides, a 2025 tax-free lump-sum quote, a Transferred RA folder.
- Business: "Marsh Agri (Pty) Ltd", 100%, keyman Discovery R8,000,000.

## 17. Acceptance tests (all must pass on Daniel Marsh before "merge"; then Paul checks one live review client)

1. Menu shows exactly the entries of section 2; no quote-kind sub-lists.
2. Every page follows section 3; every table uses section 0's table; totals line up.
3. No "R0" on a benefit that is not part of its need; no "Not found" in a figure cell.
4. Every need line has ACI, ABI, type (Standalone by default), and debt bank where the Fact Find has it.
5. Terms and insurer names follow 4.2 on every page, PDF and Presentation.
6. Every figure shows source and date; newest wins (the RA uses R410,000, not the 2024 statement).
7. Every document read is applied (policy numbers, start dates, values, rates filled).
8. Group page: five benefit rows, no investments, no provident fund.
9. Retirement funds holds the RA and the provident fund; Investments holds the TFSA and unit trust only.
10. Servicing change detected; "What changes" lists the removed and added debt; totals equal the printed totals.
11. History never appears (2025 servicing quote, 2025 TFSA quote, Transferred folder absent everywhere).
12. Last FNA shown on Needs & shortfall with the 2025 sentence; shortfall never counts personal risk policies.
13. Fact Find link opens Daniel's Fact Find; Update Fact Find lists the RA and policy differences and changes nothing until Accept.
14. PDF and Presentation follow the menu order and show nothing the Studio doesn't.

## 18. The 27 faults found on 01/12/2026 on a live review client and where this spec fixes each

| Fault | Fixed by |
|---|---|
| A need-line ACI/ABI empty | 4.3 |
| B type box blank | 4.3 (Standalone default) |
| C past quotes shown | 6 |
| 1 group risk empty | 5.2, 7.2 |
| 2 2024 RA statement beat the 2026 figure | 5.2 rule 4 |
| 3 NinetyOne statements read, not applied | 5.2 rule 5, 14.4 |
| 4 STANLIB difference not flagged | 5.2 rule 4 |
| 5 "straight increase" that swaps a bond | 9 (Servicing change), 14.5 |
| 6 totals double-counting the instalment | 4.4 |
| 7 term formats | 4.2 |
| 8 household difference not shown | 8 part 7 |
| 9 R0 instead of N/A | 4.1 |
| 10 debt bank blank | 4.3 |
| 11 term wording | 4.2 |
| 12 insurer names / rates wording | 4.2 |
| 13 "to check" on matching lines | 4.3 |
| 14 one ABI for the whole policy | 4.3 |
| 15 waiting period blank | 4.1 benefit map |
| 16 investments on the Group page | 7.2, 7.3 |
| 17 provident fund on two pages | 7.2, 7.4 |
| 18 statement date vs file name | 5.2 (date from the document), check |
| 19 mixed-year totals unexplained | 4.2 year chip, 5.2 |
| 20 group statement filed under investments | 14.1 |
| 21 2025 TFSA quote as proposed | 6, 11 |
| 22 past FNA "pending" | 6 (no status) |
| 23 shortfall not worked out / wrong place | 7.6 |
| 24 duplicate empty legacy row | 7.5 |
| Fact Find link not tied to the client | 13.1 |
