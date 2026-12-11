# Chat 7: the builder's state (Paul's rule of 10 December 19:39, CLAUDE.md rule 36)

> Read this after a compaction, with `CLAUDE.md`. Do not re-read everything from the beginning. Search `docs/HISTORY.md` for any detail.
> Updated before each compaction and with each build. Invented names and figures only (rule 7).

## Who and where

- I am **Chat 7**, the builder. Branch `claude/wonderful-volta-fm3hql` only. Only **the Fix Skills chat (WR Skills Fixes 1)** relays to me; messages go through Paul.
- **Only Paul's own typed "merge" in this chat merges.** No pull request until then. `gh api` REST only (GraphQL, `gh pr` refused).
- Paul's standing instruction (11/12 14:09): keep this chat compacted to save tokens; replies plain, short, tabulated.
- A build ready to retest ends with "FROM CHAT 7 - ... READY FOR RETEST" (branch, commit, tests, what to retest). A release ends with the FOR THE FIX SKILLS CHAT block (routine step 8).

## Current state (11 December 2026, after 3.10.17)

| Item | State |
|---|---|
| Released | **Studio 3.10.17** (PR 177, squash `3a77cf7`, 11 Dec; Tests run 48779709602 on `5045dae`; Publish run 48779921378 deploy success; ZIP sent). Fact Find 6.6; RA 2.3; IA 2.1 |
| Installed | Studio 3.10.17 on Paul's laptop (from `3a77cf7`, fingerprint `9d4d7f53ac5d484d`, 85 files; live PAGE_VERSION 3.10.17) |
| Contract | revision **bbb** (3.10.17: `creditLife`, `creditFacility`, `creditLender`, `premiumRate`, `creditFor`, `movedFrom`, `premiumFrom`, `spouseOwn`, group `docvOld`) |
| Reader | `READER` 3.10.17; `READS` has `creditLife`, `spouseOwn` = 3.10.17 (`ov-docs.js` ~line 330) |
| Tags | `?v=20261211b`; `PAGE_VERSION` 3.10.17 (`ov-schema.js`) |
| Tests | 1,871 unit; browser 4,121 checks, 0 scripts failed. `t-overview-round096` check 7 can fail on timing in the full run (passes alone) |
| Branch | resynced with main (`git merge -s ours`), records up to date |

## NEXT: Studio 3.10.18 (Paul's GO; no explain-back needed; build, then post the commit for the retest, STOP)

Full text of each item: CLAUDE.md Open queue, "Studio 3.10.18 QUEUED". Each test on an invented client and each must FAIL on 3.10.17 (make an old copy: `git archive 3a77cf7 app | tar -x -C <scratch>/old31017`, run with `OV_APP=<scratch>/old31017/app`).

| Item | In short | Likely place |
|---|---|---|
| (l) | A welcome / acceptance letter naming a contract number always makes an item (investment plan to Investments: insurer, product, number, premium p.m., start, premium term, escalation, value "Not on file"; risk to policies); a letter older than this review: amber "Figures from the <year> welcome letter - request a current schedule"; no item possible: amber check names the file | `ov-docs.js` classify / apply, `ov-ui.js` `intakeOne`, `ov-check.js` |
| (m) | A Fact Find row with only the insurer matches that insurer's schedule(s); several empty rows each taken by one schedule; no blank duplicate; counts follow | `calc.linkFfRows`, `store.onePolicyPerNumber` neighbour |
| (n) | Lines with a cover amount and R0.00 premium (vitality fund, cash conversion) and a benefit with a premium and no cover: own lines as printed; never added into the main life cover unless the schedule's total includes them | policy prompt, `applyPolicy`, totals |
| (o) | An investment strategy / portfolio summary is listed, not ticked, never a quote card; the same file never loaded twice | `classify`, the Load list in `ov-ui.js` |
| (p) | The yellow "Updated by the overview at hh:mm" bar only for a real save of THIS client's overview in another tab after this page opened the client; never during a Load; shows date and file name; a Load sets the opened time | `ov-ui.js` (search "Updated by the overview") |
| (q) | New optional `abiText` beside `abi` ("CPI p.a.", "CPI + 1%"); a word increase leaves `abi` null and shows abiText in the ABI cell (Studio, PDF, Presentation); a number stays a number; Astute and policy prompts told; contract revision **ccc** | `ov-docs.js`, `calc.abiVal`, `ov-ui/present/pdf` |
| (r) | Afrikaans documents shown in ENGLISH: readings return English; ONE table of words in the code (Old Mutual Greenlight names in CLAUDE.md); Inflasie-gekoppel / VPI feeds (q); a saved file translated only on a re-read | `ov-docs.js` (a translation table + prompts) |
| (s) | A `READS` entry for the rule A2 fund change, so an Astute report read by 3.10.16 is read again once on the next Load | `ov-docs.js` `READS`, the Astute staleness |

Release steps (CLAUDE.md routine): bump `PAGE_VERSION` 3.10.18, `READER` if readings change, `?v=` tags, the test pins (search tests for `3.10.17` and `20261211b`); records in the same commit (README, FORM-CHANGES, contract revision ccc, HISTORY row, CLAUDE.md queue line); `npm test`; `bash tests/browser/run.sh <dir>` then `git checkout -- tests/browser/*.png`; rule 7 grep; commit, push, READY FOR RETEST, STOP.

## Rules that bite most often

- Goldens never change without Paul's word (rule 6); the BrightRock standard table likewise.
- New tests must fail on the old build (rule 8); layout changes need a layout test (rule 34).
- No client names or figures anywhere (rule 7). Never say "live" before the deploy step succeeds (rule 10).
- Merge only the exact commit the Tests run passed on (rule 2); a "no artifact" Publish failure gets a FRESH run.
- `folders-ui.js` is shared by all four pages: a change there is told to the Fix Skills chat (rule 13).
- No `startIn` anywhere in `folders-ui.js` (round 0.97 / 0.98 tests).
