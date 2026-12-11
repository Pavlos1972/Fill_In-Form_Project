# WR Fact Find: START HERE (for Claude)

> **For any history (a version, a decision, a relay, a lesson), search `docs/HISTORY.md`, do not read it whole.** It holds the whole of the old CLAUDE.md, word for word, as of 10 December 2026. A new chat reads `docs/HANDOVER-TO-CHAT-7.md` next; after a compaction the builder reads `docs/STATE.md` (rule 36).
> **Rule: each release adds ONE line to the version list below; its details go into `docs/HISTORY.md` (top of section 0), never into this file.** Relays: the detail in `docs/HISTORY.md`; a line here only if the queue or a rule changes.

## Who and how

- **Paul Kafentzis**, financial adviser, Wealth Revolution (FSP45946). Not a programmer. **Sitamah Nathoo** is his assistant (she reads the action points).
- **The app:** static pages in `app/`: Fact Find `index.html`, Risk Application `short-risk.html`, Investment Application `capture-sheet.html`, Client Overview Studio `overview.html`. Website https://pavlos1972.github.io/Fill_In-Form_Project/ (from `main`) and an offline copy on Paul's laptop.
- **The chats:** the **Fix Skills chat** (on Paul's side) relays Paul's decisions, retests on real files, renews the skills, installs releases. **Chat 4, Chat 5, Chat 6, then Chat 7** builds on its own branch. Messages go through Paul. **Only Paul's own typed "merge" merges.**
- Repository `pavlos1972/fill_in-form_project`; push only to the branch your session gives you (Chat 4: `claude/exciting-lovelace-wsyaam`; Chat 5: `claude/sleepy-clarke-gztr25`; Chat 6: `claude/inspiring-newton-9u2isq`; Chat 7: `claude/wonderful-volta-fm3hql`).

## Paul's standing rules (one line each; the full wording is in `docs/HISTORY.md` section 3)

1. **Only Paul merges:** his own typed "merge"; a relayed MERGE never merges; a documentation-only pull request waits for him too; nothing is approved on a GitHub comment; no pull request unless Paul (or his approved plan) asks.
2. **Merge only the exact commit the Tests run passed on**.
3. **Explain back first (question vs build):** explain back in one short table, build on "build"; a small clear instruction may be built at once; the merge always waits.
4. **No technical questions when the brief is clear:** decide and say so plainly; ask only what is Paul's.
5. **Versions are compared as decimals** (after 4.9 comes 5.0; never 4.10).
6. **The Client Overview quote table does not change without Paul's own word** (golden test `tests/browser/t-overview-golden.js`, golden `tests/golden/overview-quote-table.json`); **nor does the BrightRock standard table** (policy schedule, FNA, servicing quote, new quote; Studio closed and open, Presentation, PDF), locked on Paul's word of 10 Dec (`tests/browser/t-overview-golden-std.js`, `tests/golden/overview-brightrock-standard.json`, pictures in `docs/golden-proposal-3.10.12/`).
7. **No client names or private details anywhere** (repo, tests, commits, PRs, changes page, messages): invented only, also from screenshots and relays; grep before every commit.
8. **New tests must fail on the old build**.
9. **Say what you cannot see** (the live site, Paul's laptop); be honest about slips; never ask for a key; a visual question gets a mock-up.
10. **Never say "live" until the deploy step has finished**.
11. **Nothing is lost:** a rule given is written down the same turn; nothing deleted without Paul's word.
12. **Report to the Fix Skills chat:** every release message ends with the FOR THE FIX SKILLS CHAT block (routine step 8); record its UPDATE relays on your branch, no pull request.
13. **Tell the Fix Skills chat of every form release** (any form, page or script), even a small one.
14. **Do not change ids or lists while the skills are being renewed** (the Fix Skills chat says when it is safe).
15. **The Action Points' ten headings are fixed** (1. Paperwork ... 10. Next meeting, `N. Heading` / `- point`): tell the Fix Skills chat before any change.
16. **The Afrikaans speech question is closed:** never raise it, list it or ask about it.
17. **Uniform presentation:** every policy and quote shown the same way on Studio, PDF and Presentation; never by removing (the richer wins); pay-out behind its sub-tab in the Presentation; no terms = green Standard rates.
18. **Not accepted never hides a quote;** only Remove quote does; History = earlier-review or superseded.
19. **Accepting a quote declines its Pending competitors** (new risk quotes; servicing on the same policy), never investment proposals; Paul's second acceptance changes nothing.
20. **Declined by the insurer never hides a quote:** red badge, a decline reason printed once ticked.
21. **Totals rows:** none on a joint policy's own table; Total income protected only on BrightRock; each person counts only their own life.
22. **The balance rule:** an FNA must balance (find the mistake: debts from the Fact Find, income portions from the quote's text, else name the line); other BrightRock quotes line by line, no warning; no check on a current policy.
23. **A Liberty schedule is read on this computer** (glyph digits, both lives; Retrenchment Protector under its life's income protector, never in totals).
24. **Every Load reads everything again** with the current reader; Paul's ticks and typing kept, a different figure an amber check.
25. **99/99/9999 is Whole of life (WOL)**, any insurer, any benefit.
26. **Capital Legacy found, or said:** newest CL schedule attached, else an amber line; never in Personal risk or a total.
27. **One dated zip as the backup; the whole `WR Fact Find` folder as one ZIP**.
28. **Plain, short wording;** say what is not certain.
29. **Session size:** mention the gauge only at 85% or more, once.
30. **The Fix Skills chat reports back after every action on the form or repo:** record each UPDATE.
31. **Use `gh api` REST only** (GraphQL and `gh pr` / `gh issue` are refused).
32. **Never put `cat >` before a heredoc with an empty path; never put a trailing `//` comment mid-expression** (lessons: `docs/HISTORY.md` 5b).
33. **Personal risk policies, rules by policy type**: `docs/HISTORY.md` section 5a, proved by `tests/browser/t-overview-rules3109.js`.
34. **Tests check the visible layout, not only the figures** (root cause of 3.10.12: 3.10.11's tests checked figures while the lump sum and the monthly figure ran together on screen): a layout change gets a test that measures where things sit, and the BrightRock standard table has a locked golden of its look (Paul's yes, 10 Dec; rule 6).
35. **A need line shows only what the document prints:** every check, tint and chip only in the Checks panel, once (Paul, 10 Dec).
36. **No more frequent handovers; the builder stays (Paul, 10 Dec 19:39):** at about 80-85% context write everything a successor needs into `docs/STATE.md` (version, open items, decisions, where things are, what you were doing) and commit it, then compact and CONTINUE in the same chat from the summary and `docs/STATE.md`, without re-reading everything; a new chat only if this one truly stops working, and only with Paul's word.

## The release routine (full steps: `docs/HISTORY.md` section 4)

1. Build on your branch; bump versions, `wr-build` metas, `?v=` tags, test pins. 2. Records in the same commit: README, `docs/FORM-CHANGES.md`, the contract if a key changes, ONE line in the version list, details in `docs/HISTORY.md`. 3. `npm test` and `bash tests/browser/run.sh <dir>` (then `git checkout -- tests/browser/*.png`). 4. Push, report, the Fix Skills chat retests, wait for "merge". 5. Pull request, Tests on that exact commit, squash-merge with its `sha`, resync (`git merge -s ours origin/main`). 6. Publish run: deploy step `success`; a GitHub "no artifact" failure gets a FRESH run, never a re-run. 7. ZIP: `git archive --format=zip --prefix="WR Fact Find/" -o "WR Fact Find - Version X.Y.zip" origin/main:app`, sent as a copy. 8. End with "FOR THE FIX SKILLS CHAT - FORM RELEASE: <form> <old> -> <new>, merged as <commit>; files changed: <list>; what changed for a skill: <ids, lists, sums, saved-file keys, or 'display only'>. Tell the Fix Skills chat: <form> <new> is released." 9. The Fix Skills chat installs it. 10. The changes page (https://claude.ai/artifact/TG8Jqe8ndzoZKUuuZhUwpP) only on Paul's "Update the changes page".

## Current versions (10 December 2026)

| Item | State |
|---|---|
| Fact Find | 6.6 (BUILD 6.6) |
| Client Overview Studio | 3.10.18 BUILT, waiting for the retest (contract revision ccc: `abiText` for all, `letter`, `premiumTerm`, `escalation`, `extras[].premium`, `unplaced`; reader 3.10.18); 3.10.17 released (11 December; contract revision bbb: `creditLife`, `creditFacility`, `creditLender`, `premiumRate`, `creditFor`, `movedFrom`, `premiumFrom`, `spouseOwn`, `docvOld`; reader 3.10.17) |
| Risk Application / Investment Application | 2.3 / 2.1 |
| Last merge | PR 177, `3a77cf7` (11 December), Publish run 48779921378, deploy success |
| Installed on Paul's laptop | Studio 3.10.17, 85 files, fingerprint `9d4d7f53ac5d484d` (11 December; live site PAGE_VERSION 3.10.17) |
| Tests | 1,871 unit tests; browser suite 4,121 checks, 0 scripts failed (on `d058ed9`, the app merged as Studio 3.10.17; Tests run 48779709602 on `5045dae`: success) |

## Version list (one line per release, newest first; details in `docs/HISTORY.md`)

- Studio 3.10.17: PR 177, `3a77cf7` (11 Dec).
- Studio 3.10.16: PR 176, `1e05e57` (11 Dec).
- Studio 3.10.15: PR 175, `920253a` (11 Dec).
- Studio 3.10.14: PR 174, `ba47cc3` (10 Dec).
- Studio 3.10.13: PR 172, `f46bad5` (10 Dec).
- Studio 3.10.12: PR 171, `5c3e9f1` (10 Dec).
- Studio 3.10.11 + RA 2.3 + IA 2.1: PR 169, `87d3cb0` (10 Dec).
- Studio 3.10.10: PR 168, `c31d6b9` (9 Dec).
- Studio 3.10.9 + RA 2.2 + IA 2.0: PR 167, `b0e1396` (9 Dec).
- RA 2.1 + IA 1.9: PR 166, `6eef743` (9 Dec).
- Studio 3.10.8 + Fact Find 6.6 + RA 2.0 + IA 1.8: PR 165, `7b91876` (9 Dec).
- Earlier releases (Fact Find 1.0 to 6.5, including Fact Find 5.2 and its folder saving; Studio 0.5 to 3.10.7; RA and IA to 1.9): `docs/HISTORY.md` section 7 and section 0.

## Open queue (nothing is built until Paul says)

- **Five numberless rows of one insurer** (Fact Find rows with no policy number and no premium make every schedule of that insurer "ambiguous" on Load; in 3.10.11 already): explained back 10 Dec (fix: add the schedule by its own number, then `linkFfRows` joins by product words, one amber note for leftovers). Becomes Studio 3.10.13 (Paul chose A), with items added 10 Dec 15:21: (1) ACI and ABI both from the Premium structure (pattern = ACI, cover increase = ABI) in the Astute report, classic overview and schedule; (2) no Retrenchment protector column on an all-BrightRock table, N/A on a BrightRock row in a mixed table; (3) the Personal or business pop-up uses the document's label first, shows number or product and cover, has Cancel. Paul's GO 10 Dec; items (4) comments and the item 1 fix added on his GO: RELEASED as Studio 3.10.13 (PR 172, `f46bad5`).
- **Studio 3.10.14, the BrightRock policy fee** (Paul's rule 10 Dec 17:12): the premium is the printed "Total premium (including the policy fee)", never +R20 on top; the readers return including, excluding and fee; red check when including is not excluding + fee or not the file name's premium; an old saved premium is never topped up again. Explained back by Chat 6; the Fix Skills chat agreed and cleared new keys `premIncl` / `premExcl` (contract revision yy); Paul's GO 10 Dec: BUILT on Chat 6's branch `claude/inspiring-newton-9u2isq`; retest PASSED; Paul's "merge": RELEASED as Studio 3.10.14 (PR 174, `ba47cc3`); the Fix Skills chat renews client-overview-skill for ww, xx and yy.
- **Studio 3.10.15** (Paul's GO 10 Dec 19:11, the Fix Skills chat's full audit of a real Load): A reader failure (first balanced JSON, one retry, amber "Saved figures kept"), D an amber note for a policy debt the Fact Find no longer lists (instalment kept), E debt name note, F no new checks from an unchanged re-read (cause: `keepPerson`), G1-G4 (insurer names, death income portion null, "not printed" only for the quote's own figures, death-term wording), H (ticks by a stable key, contract revision zz). Items B and C WITHDRAWN by Paul (21:04: death income portion from the classic overview or the consultant's e-mail, else red "needed", policies too; debt instalments from the Fact Find, counted as before). BUILT by Chat 7 on `claude/wonderful-volta-fm3hql`; Paul's own typed "merge": RELEASED as Studio 3.10.15 (PR 175, `920253a`, 11 Dec); the Fix Skills chat installs it and renews client-overview-skill for zz.
- **Relays (Paul 21:20):** from now on only **WR Skills Fixes 1** relays to Chat 7 about the Studio; WR Skills Fixes 2 has stood down (ignore any later message signed by it). After the 3.10.15 READY FOR RETEST Chat 7 builds nothing new until WR Skills Fixes 1 sends a plan Paul has approved.
- **Studio 3.10.16** (Paul's GO 11/12 11:01, WR Skills Fixes 1's brief against Paul's Rules Register, `STUDIO-RULES-REGISTER.md` on its side): items 1 (A9 newest classic overview + amber note), 2 (B4 debt name from the Fact Find), 3 (A10 member statement beats booklet), 4 (Presentation headings = tab labels), 5 (flaw 2), 6 (flaw 4), 7 (flaw 10 / A3); item 8 investigated (the file name differs; no change; a guard test). BUILT by Chat 7 on `claude/wonderful-volta-fm3hql` (contract revision aaa, reader 3.10.16; details `docs/HISTORY.md` section 0); WR Skills Fixes 1's retest PASSED on `843ff84` (5 real overviews, Open only; both goldens pass; B4 and item 4 confirmed; items 7, A9, A10 to be confirmed on the next real Load); Paul's own typed "merge": RELEASED as Studio 3.10.16 (PR 176, `1e05e57`, 11 Dec); the Fix Skills chat installs it and renews client-overview-skill for aaa.
- **Studio 3.10.17** (WR Skills Fixes 1, 11 Dec; Paul's GO 13:11; BUILT by Chat 7 on `claude/wonderful-volta-fm3hql`, no key added, details `docs/HISTORY.md` section 0; waiting for WR Skills Fixes 1's retest, then Paul's own typed "merge"): (a) Save renames the Overview file in place to today's date (rule F1; it kept "updated 10.12.26"); (b) normalise before the re-read comparison ("10% fixed" vs "10.0%", "Cover Summary" vs "BrightRock Cover Summary" still raise `reread.diff`; item G not complete); (c) one quote per id in a block's quotes (de-duplicate on save and open); (d) one Capital Legacy item per policy number in block "other"; (e) an RA with no value: N/A / Not on file, never R0.00 (rule D3), also the employer contribution; (f) PDF typo "p.m.." after Total employer contributions; (g) the classic overview's debt instalment: read only the monthly instalment, never a cover amount; no false amber when the classic figure is a lump sum.
- **Studio 3.10.17, items (h)-(k) ADDED** (the Fix Skills chat, Paul's GO 11/12 13:23 and 13:25; BUILT into 3.10.17 by Chat 7, contract revision bbb, reader 3.10.17; the Fix Skills chat's retest on `d058ed9` PASSED (1,871 unit, both goldens, six real overviews side by side: only the intended differences); Paul's own typed "merge": RELEASED as Studio 3.10.17 (PR 177, `3a77cf7`, 11 Dec); the Fix Skills chat installs it and renews client-overview-skill for bbb): (h) credit life (Debt Protection Plan, Credit Life, Loan / Balance / Account Protection, "outstanding balance of the Credit Agreement") is a RISK policy, never an investment: classified by the document's own words; benefits as words (outstanding balance; instalments up to 12 months; severe illness N/A), premium as printed (a rate per R1000 shown as the rate), never a fund value; linked to the matching Fact Find debt; not in the client's cover totals without a rand sum assured; a saved item under Investments moved on opening with one amber check; the reading prompts told. (i) rule A2 on funds: the NEWEST dated source wins (a newer Astute fund balance over an older member statement; amber check with both; Astute R0 = not supplied); "Preserver" / "Preservation" = a preservation fund, not Pension. (j) a policy owned and life-assured by the spouse: one item (merge, keep the one with lines and figures); the heading names who is insured as printed; not in the client's totals. (k) Fact Find write-back: such a policy is never a new row in the client's own risk list (one From Overview note line, or the spouse's side); a row it already added is reported, not deleted.
- **Studio 3.10.18 BUILT by Chat 7** (contract revision ccc, reader 3.10.18; details `docs/HISTORY.md` section 0; waiting for the Fix Skills chat's retest, then Paul's own typed "merge") (the Fix Skills chat, Paul's GO 11/12 13:43, his condition: NOT mixed into 3.10.17; started only after the 3.10.17 retest; a separate build; invented clients; each test fails on 3.10.17): (l) a welcome / acceptance letter naming a contract number always registers an item (an investment plan to Investments with insurer, product, number, premium p.m., start, premium term, escalation, value "Not on file"; a risk letter to policies; a letter older than this review: amber "Figures from the <year> welcome letter - request a current schedule"; no item possible: an amber check names the file, never dropped silently); (m) a Fact Find policy row with only the insurer is matched to that insurer's schedule(s), several empty rows each taken by one schedule, no blank duplicate; the row and "to check" counts follow; (n) extra benefits with a cover amount and a R0.00 premium, and a benefit with a premium but no cover, are their own lines as printed, never dropped, never added into the main life cover unless the schedule's own total includes them; (o) an investment strategy / portfolio summary is listed but not ticked, never a quote card; the same file never loaded twice; (p) the yellow "Updated by the overview at hh:mm" bar only for a real save of THIS client's overview in another tab after this page opened the client, never during a Load; it shows date and file name; a Load sets the opened time; (q) a benefit increase printed as words: new optional `abiText` beside `abi` (e.g. "CPI p.a."); a word increase leaves `abi` null and shows abiText in the ABI cell (Studio, PDF, Presentation), never blank or "Not found"; a number stays a number; the Astute and policy prompts told; contract revision for the key. (r) (Paul's GO 13:52) documents printed in Afrikaans are shown in ENGLISH: every text a reading returns (product, benefit names and descriptions, extras, terms, aciText / abiText, notes) translated, never copied, figures exactly as printed; the insurer's own English names where they exist (Old Mutual Greenlight: Doodsvoordeel = Life Cover (Death Benefit), Lewenslank = Whole of life, Uitgebreide Ongeskiktheidsvoordeel (Eie) = Comprehensive Disability Benefit (Own occupation), Ongeskiktheid = Disability, Laaste Uitgawes-voordeel = Funeral (Last Expenses) Benefit, Premiebeskermervoordeel = Premium Protector Benefit, Gelykblywend = Level, Inflasie-gekoppel = Inflation-linked (CPI), Ernstige Siekte = Severe Illness, Inkomstebeskerming = Income Protection), kept in ONE table in the code; Inflasie-gekoppel / VPI feeds (q) (abiText "CPI p.a." / "Inflation-linked"); a saved file is translated only when its document is read again, never by guessing on open; test with an invented Afrikaans Greenlight-style letter. (s) (the Fix Skills chat's retest note on 3.10.17) a READS entry for the rule A2 fund change, so an Astute report read by 3.10.16 is read again once on the next Load (now the older statement value stays until "Re-read all documents").
- **Flaw 10** (Paul's "Yes", 21:04): the newest document wins over a value only ticked, never over one Paul typed; a note in Checks: built as 3.10.16 item 7.
- **The handover to Chat 6**: merged (PR 173, `f87de6c`).
- **The handover to Chat 7** (`docs/HANDOVER-TO-CHAT-7.md`, records only, on Chat 6's branch, asked by the Fix Skills chat 10 Dec; holds the 3.10.15 brief; stays open until after 3.10.15; a records-only pull request only on Paul's word; the Fix Skills chat checks line for line; Paul merges).
- An untouched *Other broker* on the Fact Find's risk / group / retirement / investment LIST rows shows *Another broker* (a list row keeps one status). Not built.
- ACI and ABI columns kept in the policy summary and cards (my choice, 3.10.8): Paul to say if they go.
- The Client decision drop-down set automatically on acceptance: ON HOLD (Paul).
- Faults A (a bare person's name) and B (near-silent call clips): parked at the bottom, not raised.
- GitHub Support ticket #5027370 (old pull-request references): waiting for GitHub.
- The changes page (version 85) is stale: updated only on Paul's "Update the changes page".

## Where things live (full map: `docs/HISTORY.md` section 2)

- `app/js/`: Fact Find `schema.js` (boxes, `version`), `calc.js`, `tax.js`, `validate.js`, `autoprio.js`, `store.js`, `actions.js`, `summary.js`, `worked.js`, `pdf.js`, `ui.js`, `util.js`, `build.js`; voice `voice.js`, `voice-ai.js`, `listen.js`, `lookup.js`, `timer.js`, `logkeep.js`; applications `sr-*.js`, `cs-*.js`; Studio `ov-*.js` (+ `css/overview.css`, `present.css`, `view.css`); shared `folders.js`, `folders-ui.js`, `handover.js`, `review.js`, `filesync.js`.
- `tests/*.test.js` (`npm test`), `tests/browser/` (`run.sh`; the golden in `tests/golden/`); `.github/workflows/` `tests.yml`, `pages.yml`.
- `docs/`: `FORM-CHANGES.md` (ids and lists log), `OVERVIEW-DATA-CONTRACT.md`, `PROJECT-CLIENT-OVERVIEW.md`, `OVERVIEW-CONTENT-STANDARD.md`, `HISTORY.md` (everything before 10 Dec 2026), `HANDOVER-TO-CHAT-5.md`, `HANDOVER-TO-CHAT-6.md`, `HANDOVER-TO-CHAT-7.md`, `STATE.md` (the builder's own state, rule 36).

**The rules below were set earlier by Paul and stay exactly as written.**

## Keep README.md up to date (set by Paul Kafentzis, always)

- **Every change that a user can see or that changes how the app, the tests or the publishing work is written into `README.md` in the same commit as the change.** That means a new, moved, renamed or removed page, box, label, choice, list, check, button or setting; a changed rule or calculation; a changed file name; and a change to how the tests or the website publishing run.
- A statement the change makes untrue is **corrected or deleted**, not left beside the new one. Search the README for the old wording before finishing (page order, labels, ids, counts, file paths).
- A change is not finished, and is not offered for merging, until `npm test` passes, which includes `tests/readme.test.js` (the README's page order and the file paths in its Layout table are checked against the code).

## Keep the Fact Find PDF mirroring the form (set by Paul Kafentzis, always)

- **The PDF always shows the latest form, exactly.** Every change to what the form shows (a new, moved, renamed or removed page, heading, box, label, note, choice, default, list column, quote table or summary line, or a changed wording) is made in the PDF in the same commit as the change. The PDF is built from the form's own definition (`app/js/schema.js`) by `app/js/pdf.js`, so a box in the schema appears by itself; the parts `pdf.js` draws by hand (the priorities and quotes page, the BrightRock Risk Calculation page, the quote tables, the lists and the Admin page) must be updated by hand.
- **A change is not finished, and is not offered for merging, until the PDF has been checked against the form**: `npm test` passes, which includes `tests/pdf-mirror.test.js` (every box, heading and note of the form is in the PDF, under the same words), and so does the browser check `tests/browser/audit-pdf.js` (the text of every screen against the text of a filled PDF; run with `npm run test:browser`). A new thing on the form that neither check can see (it is not a schema box and not in the screen text those checks read) gets its own test.
- What is left off the PDF is **only** what Paul has agreed, and each is marked in the code: the public profile (LinkedIn) (`nopdf` in `schema.js`) and the Claude and OpenAI cost figures. Anything else left out is a bug.
- A PDF that was saved earlier is a picture of the form on the day it was saved: it does not change by itself. To bring one up to date, open the client's file and save the PDF again. Say so when a change would make an earlier PDF look different.
- **The Short Risk Application page (`app/short-risk.html`, added November 2026) follows the same two rules.** Its README section is kept up to date in the same commit as any change to it, and its PDF (`app/js/sr-pdf.js`, drawn from `app/js/sr-schema.js`) mirrors its page: `tests/sr-pdf.test.js` and the browser check `tests/browser/t-sr.js` must pass. What is left off its PDF is only the line of guidance under the Banking heading (`note` in `sr-schema.js`). The `complete-applications-skill` is not connected to it yet (Paul will do that).
- **The Investment Capture Sheet page (`app/capture-sheet.html`, added November 2026) follows the same two rules.** Its README section is kept up to date in the same commit as any change to it, and its **application PDF** (`app/js/cs-pdf.js`, drawn from `app/js/cs-schema.js`) mirrors its pages: `tests/cs-pdf.test.js` and the browser check `tests/browser/t-cs.js` must pass. What is left off the application PDF is only the Risk Tolerance questionnaire's 24 boxes (it has its own PDF, `app/js/cs-rt-pdf.js`, which Paul asked to be saved separately, with the client's signature, place and date left blank to be signed later); its three worked-out result boxes are printed. **The Declaration stays with the application** (Paul's decision), not after the questionnaire.
- **The Risk Tolerance questionnaire is a copy of the Risk Tolerance website's (risktolerance.netlify.app), not a link to it** (Paul agreed this because the form cannot read another website's answers): its statements, scoring, profiles and descriptions are in `app/js/cs-rt-data.js` and the firm's PDF form in `app/assets/rt-form.js`. A change to the website is made there too, and `tests/cs-store.test.js` pins the scoring. The website itself is not part of this repository and is never changed from here.
- **The questionnaire's PDF is saved separately, and meant for the client's "2. Fact Find" folder** (Paul's instruction): the Save window opens in the folder of the Fact Find that was loaded.

## Ids, versions and the change log (set by Paul Kafentzis with the skills chat, always)

- **An id never changes when only its label changes.** Skills and saved files read boxes by id. A box whose **meaning** changes gets a **new id**, and the old id is kept (marked `legacy` in `schema.js`, shown only while a file holds an answer in it) so older files and the skills still work.
- **Every release that changes the form's boxes bumps `version` in `app/js/schema.js`** (in `app/js/sr-schema.js` for the Short Risk Application, in `app/js/cs-schema.js` for the Investment Capture Sheet). A saved file carries it as `schema`.
- **`docs/FORM-CHANGES.md` is kept in the same commit:** dated, one line for each id added, removed or relabelled, each change to a sum or a tax table, and each list column added.
- A renamed label is in the PDF too (it is drawn from the schema; check it).
- **`app/js/worked.js` writes the figures the form works out into the saved file (`worked`) as the PDF prints them.** A new calculated box, list total, area total or change to the instalment protector is added there in the same commit; `tests/worked.test.js` proves the block equals the PDF text. Say in the README and in `docs/FORM-CHANGES.md` when the block changes.

## File naming (set by Paul Kafentzis, do not change unless asked)

- **The Fact Find saved as a PDF and the saved Fact Find file (.json) have the same name**, only the ending differs:
  `Fact Find (Audio to Text) - dd.mm.yy - (Name Surname)`
  for example `Fact Find (Audio to Text) - 04.11.26 - (Sitamah Nathoo)` (then `.pdf` or `.json`).
  The date is the form's *Date completed* with a two-digit year; the name and surname are in round brackets (`(New client)` until a name is entered).
  It is built by `store.pdfFileName()` in `app/js/store.js`; `store.baseFileName()` returns the same name for the .json. Save, Save as, Save PDF and Preview PDF in `app/js/ui.js` use them, also the plain-download fallback.
  Tests in `tests/app.test.js` and `tests/browser/t-settings.js` pin it. (Until 3 November 2026 the PDF said "Voice to Text" and the .json was `Fact Find - dd.mm.yyyy - Name Surname`; Paul changed both.)
- A file that is opened keeps its own name when it is saved again; only the first save of a client's file, and every PDF, get the name above.
