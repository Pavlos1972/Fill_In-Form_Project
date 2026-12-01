# Gap list: OVERVIEW-STUDIO-SPEC.md against what is built (Studio 2.8 merged, 2.9 on branch)

Prepared by the Fix Skills chat, 01/12/2026, after Paul said "go" on the spec and the mock-ups. No client data in this file.
Source of truth: `docs/OVERVIEW-STUDIO-SPEC.md` (the spec wins over every earlier rulebook and round). Read from the branch `claude/exciting-lovelace-wsyaam` (commit 1e63c03) and `main` (0e34b73).

## A. What is built and stays as it is
| Built | Spec section |
|---|---|
| Roles and the History rule (History never shown on screen, PDF or Presentation) | 6 |
| The quote table itself (golden test) | 0, 8 part 5 |
| Pending "Accepted change" banner on a current policy | 6 |
| Business section and the Funeral line (2.8) | 12 |
| Retirement funds page exists (2.7) | 7.4 |
| Presentation design (white, WR blue and orange, key-points panel) | 15 |
| Fact Find 6.0 (broker on record: the schedule is already ours) | 13 |

## B. What must change (one row per gap)
| # | Spec | Built today | Change |
|---|---|---|---|
| 1 | 2 Menu | 16 blocks under 4 headings; a sub-page per policy for servicing quotes; a counters page; a History fold and a "dots" legend inside the menu; the FNA page appears only when it is a background FNA | The menu of section 2 only: Client details; WHERE THE CLIENT IS NOW (Personal risk policies, Group benefits, Investments, Retirement funds, Medical aid will & short-term, Needs & shortfall); THIS REVIEW (Servicing quotes, New policy quotes, Investments & goals); BUSINESS only when relevant. One dot and one grey line per entry. No legend, no History fold, no sub-lists. History appears only in the Load window's folded "Not used" list. Counter offers stay inside the quote they belong to |
| 2 | 2 Top bar | Other forms, New, Open, Save, Read folder, More | Fixed bar of section 2, plus the quiet More menu (Save as, New review year, Folders, Settings, Check all blocks) so no feature is lost |
| 3 | 7.2 Group | Block 2 "Group benefits & personal investments"; pension and provident rows sit in it and add into its premium; a personal-investments total sits under Life cover | Group benefits = the five fixed rows only (group life, severe illness, lump sum disability, income disability, funeral). No investments row, no pension or provident row, no total under Life cover |
| 4 | 7.3 / 7.4 | Retirement funds page holds only pension and provident; a retirement annuity is counted with investments | Retirement funds = every RA, provident, pension and preservation fund. Investments = TFSA, unit trusts, endowments only. Columns of 7.4 including **Employee contribution** and **Employer contribution** (provident / pension from the payslip, "R p.m. - POI needed" when none; RA employer = N/A) |
| 5 | 7.6 Needs & shortfall | "Shortfall (needs calculation)" block; a separate FNA page (2.9) for the background FNA; investments reduce only life cover | One page "Needs & shortfall": the FNA shown (this year's, or the last one with the line "No <year> FNA on file - the latest FNA is from <year> (<date>)", no status, no premium decision) and the shortfall. **Current cover = group benefits + investments + retirement funds**, per pillar; personal risk policies never count. A servicing FNA counts as this year's FNA. One line points to any shortfall quote |
| 6 | 9 Servicing quotes | Five blocks by kind (svFna, svShortfall, svReduced, svIncrease, svReduction), a page per policy | One page "Servicing quotes", grouped by policy, one block per quote (section 8); the kind is a chip. The kind follows the lines against the policy: **new kind "Servicing change"** (adds AND removes lines); the file name is only a first guess; one amber check when they disagree |
| 7 | 8 Quote block | Parts differ by kind | Every quote, servicing or new business, has the same nine parts in the same order (heading, kind chip, on-policy, details row, quote table, change moment pay-out, compared with what you have now, what changes, decision) |
| 8 | 8 / 4.4 totals | A servicing quote's totals can double-count a debt instalment; its debt lines need not match the policy's | Totals copied from the quote's printed totals; an instalment counted once; the debt lines compared with the policy's lines and the difference written as "What changes" |
| 9 | 10 New business | Four blocks by kind | One page "New policy quotes", blocks in the order FNA, Shortfall, Reduced, Comparative; a shortfall quote offered only with group risk or investments |
| 10 | 11 Investments & goals | The History rule was applied to risk quotes only; a prior-year investment quote shows as proposed | Review-year investment quotes only; earlier years are History. RGAR / EGAR: figures, or "Client did not request one at this time." |
| 11 | 4 Display standard | N/A and R0 mixed; "On my death", "Policy anniversary"; insurer names spelled several ways; need-line ACI and ABI empty; need type empty on some lines | One standard: N/A where a benefit does not apply and R0 only when the document prints R0; terms "To age 65" / "<n> months" / "On death" / "Whole of life"; one trade name per insurer always with the number; ACI "<n>% fixed" or the document's words and ABI per line, **both filled from the policy's own figures**; need type defaults to **Standalone**; amounts "Not on document" in amber where a document lacks them |
| 12 | 5 Sources | A statement from an earlier year can beat a newer Fact Find figure; a statement read is not always applied | Newest dated source wins per figure; a document read is always applied; the difference is flagged with both figures; an investment-value difference is flagged |
| 13 | 3 One page layout | Layouts differ between pages | Every section: title, one-line note, table with Total row, detail block, + Add, Back / Next, one checks line per document |
| 14 | 13 Fact Find link | Plain links in a menu; "Fill from Fact Find..." reads a saved file | Other forms → Fact Find, Risk Application, Investment Application each open THIS client; the question when another client is open; **Update Fact Find** button with Accept (Overview is master for what the client HAS; Fact Find is master for WANTS / NEEDS, automatic when the Studio opens); review client and prospect flows of 13.3 |
| 15 | 14 Loading | Load by "More" | "Load from client folder" on the top bar, the routing of 14, one checks line per document |
| 16 | 15 PDF | PDF block order differs from the Presentation; 2.9 adds Retirement funds and Business pages | PDF in menu order; empty Where-the-client-is-now pages say so in one line; every other page left off when empty, never greyed |
| 17 | 15 Presentation | 2.9: own order, "Good to know", Shortfall tab, quote tabs greyed | Tabs in menu order with these tabs: Front page, Your risk policy, Group benefits, Investments, Retirement funds, Needs & shortfall, Servicing change(s) / New policies / Investments & goals when they hold something, Business when relevant, Also in place. A tab with nothing is left off, never greyed. Front page in plain sentences, no figures (section 15). Back, Next and arrow keys follow the tab order |
| 18 | 17 Acceptance tests | Round tests by round | The 14 acceptance tests of section 17 on the invented client in section 16; all must pass before "merge" |

## C. Chat 4's 11 questions: where the spec answers each
| Chat 4's question | Answer |
|---|---|
| Pension / provident on two pages | One page only: Retirement funds (7.2, 7.4) |
| Personal investments row on Group | Goes; investments have their own page (7.2, 7.3) |
| History rule for investments and goals | Review-year only (6, 11) |
| Background FNA: where, which words | On Needs & shortfall (7.6); its sentence: "No <year> FNA on file - the latest FNA is from <year> (<date>)" in the Studio; plain sentences in the Presentation (15) |
| Where the Shortfall sits | On Needs & shortfall, under Where the client is now (7.6) |
| Tabs with nothing to show | One rule: left off, never greyed, for the PDF and the Presentation (15) |
| PDF order | Menu order (15) |
| Business section | Stays as built (12) |
| Display standard | Section 4 |
| How a servicing quote is put together | Sections 8 and 9 |
| Group risk and Fact Find links | Sections 5 and 13 |

## D. How to build it (one release, not five)
Paul has said this is the last change. Build it as **one release, Studio 3.0**, in internal steps, each tested on the invented client before the next, and one merge on Paul's word:
1. Display standard, sources and the shortfall maths (sections 4, 5, 7.6).
2. The menu, the top bar and the one page layout (sections 2, 3), with the pages of 7 and 11.
3. The quote block and the Servicing and New policy quotes pages, including "Servicing change" (sections 8, 9, 10).
4. The Fact Find link and the information flow (section 13) and Load (section 14).
5. PDF and Presentation (section 15).
6. Step 6, the Studio's Claude chat box, only after 1 to 5 are accepted.

Before building: **explain back in plain tables** (what you will change, what stays, any point where the spec and the code cannot agree) and wait for Paul's "build". Paul says "merge" himself in this chat. No client data goes into the repository.
