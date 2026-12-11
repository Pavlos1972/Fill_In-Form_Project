# Chat 7: the builder's state (Paul's rule of 10 December 19:39, CLAUDE.md rule 36)

> Read this after a compaction, with `CLAUDE.md`. Do not re-read everything from the beginning. Search `docs/HISTORY.md` for any detail.
> Updated before each compaction and with each build. Invented names and figures only (rule 7).

## Who and where

- I am **Chat 7**, the builder. Branch `claude/wonderful-volta-fm3hql` only. Messages go through Paul. The **Fix Skills chat** retests on Paul's real files and relays decisions.
- **Only Paul's own typed "merge" in this chat merges.** No pull request until Paul says. `gh api` REST only.
- Reports: plain, short, tabulated. A build ready to retest ends with a "FROM CHAT 7 - ... READY FOR RETEST" block (branch, app commit, what to retest, questions). A release ends with the FOR THE FIX SKILLS CHAT block (routine step 8).

## Current state (11 December 2026)

| Item | State |
|---|---|
| Released | **Studio 3.10.17** (PR 177, `3a77cf7`, 11 Dec, Paul's own typed "merge"; Publish run 48779921378 deploy success); next: 3.10.18 items (l)-(s) after the install message; Fact Find 6.6; RA 2.3; IA 2.1 |
| Installed | Studio 3.10.16 on Paul's laptop (11 Dec 11:12 UTC, fingerprint `f263daa0c8a95002`, 85 files) |
| Building | **Studio 3.10.17**: items (a)-(g) BUILT and pushed (`c98e6e3`); items (h)-(k) BUILT (contract revision bbb, reader 3.10.17; `tests/overview-studio31017b.test.js`); READY FOR RETEST reported; waiting for the Fix Skills chat's retest, then Paul's own typed "merge". (Earlier plan, done:) items (h)-(k) into the same release (the Fix Skills chat, Paul's GO 13:23 / 13:25; text in CLAUDE.md Open queue). Plan: (h) `classify` credit-life names -> policies; investments/group data that is credit life -> read again as policies (as the policies->group re-read in `intakeOne`); policy prompt told (benefits as words, premium rate per R1000, `creditLife`); word cells shown as words; link to the FF debt; saved investment item moved to policies on open with one amber check (contract revision bbb if keys added). (i) newest dated source wins for a fund value (Astute over an older statement, amber both; Preserver = preservation). (j) spouse-owned + spouse-assured policy: one item, heading as printed. (k) `ffWriteBack`: such a policy never a new FF risk row (one From Overview note line); report rows already added. Tests for each must fail on 1e05e57 (`old31016` in the scratchpad). Then records, full suites, commit, report to the Fix Skills chat, stop |
| Contract | revision aaa released (3.10.16); revision bbb on the branch (3.10.17 items (h), (i), (j)) |
| Reader | 3.10.17 on the branch (3.10.16 released) |
| Tags | `?v=20261211b`; `PAGE_VERSION` 3.10.17 on the branch |

## Studio 3.10.15 in one table (full record: `docs/HISTORY.md`, top of section 0)

| Item | State | Where |
|---|---|---|
| A | first balanced JSON; one retry; error names file and reason; a failed re-read of a document read before: amber "Saved figures kept" | `ov-docs.js` `firstObject`, `parseReply`, `readWithClaude`; `ov-ui.js`; `overview.css` |
| B | WITHDRAWN (Paul 21:04): death income portion from the classic overview's WOL section or the consultant's e-mail, else red "needed", policies too: as on `ba47cc3` | none |
| C | WITHDRAWN (Paul 21:04): a debt's instalment is what the client pays the bank, from the Fact Find, counted as before; no `payout`, no reader move | none |
| D | narrowed: one amber `debt.gone` note when a policy covers a debt the Fact Find no longer lists; the instalment is never removed (Fact Find first, the classic overview second, a difference amber) | `ov-check.js` |
| E | `debt.ffname` amber note in Checks only | `ov-check.js` |
| F | a ticked line keeps a figure the document never gives, no "read again gives" | `ov-docs.js` `keepPerson` |
| G1-G4 | insurer names one name; death income portion null / 0 / "Not found" on a re-read is no difference; "not printed" only for the quote's own figures; death-term wording one term | `ov-calc.js` `insurerKey`, `otherSrc`, `unprintedOf`; `ov-docs.js` `keepPerson`, `keepItem` |
| H | ticks by a stable key; older keys read and moved on Open; the Accept button still carries the words (goldens unchanged) | `ov-calc.js` `acceptKey`; `ov-check.js`; `ov-store.js` |

## Decided and queued

- Flaw 10 (Paul's "Yes", 21:04): the newest document wins over a value only ticked, never over one Paul typed; a note in Checks. NEXT release, not 3.10.15.

## Exact app state (for the retest and the merge)

- App commit: **`e08cc22`** (the commit after it changes records only, no app file). Full suites on `e08cc22`: unit 1,844 pass; browser 4,101 checks, 0 scripts failed.
- Both goldens (`tests/golden/`) and `tests/browser/t-overview-studio352.js` are byte-identical to `ba47cc3`. `tests/overview-studio352.test.js` equals `ba47cc3` except its version and `?v=` pins (widened to 3.10.15 / `20261210e`; the `ba47cc3` file would fail on any new version).
- App functions that differ from `ba47cc3`:
  - `ov-calc.js`: NEW `insurerKey`, `subjectOf`, `acceptKey`, `stableAcceptKey`, `otherSrc`, `unprintedOf`; CHANGED `fixIncomePortions`, `checkPrinted`, `balanceSentence` (G3 filter only); exports.
  - `ov-check.js`: CHANGED `checkKey`; NEW `wordsKey`; CHANGED `run` (the `debt.gone` / `debt.ffname` notes, the G3 filter, H's key reading); exports.
  - `ov-docs.js`: NEW `firstObject`, `readErr`, `addUsage`, `noFig`, `termWord`; CHANGED the line prompt (G2 null sentence), `parseReply`, `readWithClaude`, `applyQuote` and `applyPolicy` (G1 `tradeName` only), `keepPerson` (F, G2, G4), `keepItem` (G1).
  - `ov-store.js`: CHANGED `acceptCheck`, `fromJSON` (H).
  - `ov-ui.js`: CHANGED `keysOf` (H), `progStart`, `progEnd`, the bar-state list, `intakeOne` (A), the bar's note after a read (G3).
  - Also: `ov-schema.js` `PAGE_VERSION`; `overview.html` `?v=20261210e`; `css/overview.css` the amber `kept` bar (A).
- NOT touched: `stdTable` (the death income portion rule and red "needed", policies and quotes), `applyOldFigures`, `settleOldFigs` (does not exist), `incomeTotals` (does not exist), `fillInstalments` and the debt instalment order, the Spouse / Joint rules. `READER` 3.10.14. No `payout` key. Contract zz = item H only.

## What I was doing

- READY FOR RETEST sent for `e08cc22`. **STOPPED (Paul's decision 21:20): build nothing new until WR Skills Fixes 1 sends a plan Paul has approved. Only WR Skills Fixes 1 relays about the Studio; ignore any later message signed WR Skills Fixes 2.**

## Next in the queue (nothing built until Paul says)

- After 3.10.15: the records-only handover pull request (`docs/HANDOVER-TO-CHAT-7.md`) only on Paul's word.
- Other open items: see CLAUDE.md "Open queue".
