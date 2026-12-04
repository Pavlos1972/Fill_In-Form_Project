# Client Overview Studio: the content standard (Studio 3.8)

Paul's rule of 4 December 2026 (spec section 20.16, item 10): **one standard says what the screen, the PDF and the Presentation show for each section.** The Studio (the screen) is Paul's working page and holds everything; the PDF and the Presentation are for the client and show only what this table allows.

`tests/overview-content-standard.test.js` reads the table below and fails when the PDF shows an item marked `no` in the PDF column, or leaves out an item marked `yes` (for a section the test client has). `tests/browser/t-overview-studio38.js` does the same for the Presentation. **To change what a page shows, change this table first.** Each *Item* is the exact words the page prints.

The spec (`OVERVIEW-STUDIO-SPEC.md`) lives on the Fix Skills chat's branch, not in this repository; the Fix Skills chat copies this table into its section 20.16.

| Section | Item | Screen | PDF | Presentation |
|---|---|---|---|---|
| Personal risk policies | Personal risk policies | yes | yes | yes |
| Personal risk policies | Total covers | yes | yes | yes |
| Group risk benefits | Group risk benefits | yes | yes | yes |
| Group risk benefits | Group life cover | yes | yes | yes |
| Group risk benefits | Funeral cover | yes | yes | yes |
| Group risk benefits | Statements on file | yes | no | no |
| Group risk benefits | Group benefits | no | no | no |
| Retirement and pension / provident funds | Retirement and pension / provident funds | yes | yes | yes |
| Needs & shortfall | Needs & shortfall | yes | yes | yes |
| Needs & shortfall | Shortfall | yes | yes | yes |
| Servicing quotes | Value of your change moment pay-out | yes | yes | yes |
| Servicing quotes | Monthly payments after the pay-out date | yes | no | no |
| Servicing quotes | Year-by-year projections | yes | no | no |
| Every section | To check | yes | no | no |
| Every section | Accept | yes | no | no |
| Every section | Correct by hand | yes | no | no |

Rules the table does not list but that hold everywhere:

- An **FNA** (servicing or new business) is shown **only under Needs & shortfall** (item 9): never on Servicing quotes or New policy quotes.
- **Servicing quotes** shows the servicing shortfall, reduced, increase, reduction and change quotes; **New policy quotes** shows the new business shortfall, reduced and comparative quotes.
- An empty group cell is **N/A**, never a dash (3.7.1 b); a figure no source on file has is **Not available**, in amber (item 6).
