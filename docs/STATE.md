# Chat 7: the builder's state (Paul's rule of 10 December 19:39, CLAUDE.md rule 36)

> Read this after a compaction, with `CLAUDE.md`. Do not re-read everything from the beginning. Search `docs/HISTORY.md` for any detail.
> Updated before each compaction and with each build. Invented names and figures only (rule 7).

## Who and where

- I am **Chat 7**, the builder. Branch `claude/wonderful-volta-fm3hql` only. Messages go through Paul. The **Fix Skills chat** retests on Paul's real files and relays decisions.
- **Only Paul's own typed "merge" in this chat merges.** No pull request until Paul says. `gh api` REST only.
- Reports: plain, short, tabulated. A build ready to retest ends with a "FROM CHAT 7 - ... READY FOR RETEST" block (branch, app commit, what to retest, questions). A release ends with the FOR THE FIX SKILLS CHAT block (routine step 8).

## Current state (10 December 2026, evening)

| Item | State |
|---|---|
| Released | Studio 3.10.14 (PR 174, `ba47cc3`); Fact Find 6.6; RA 2.3; IA 2.1 |
| Building | **Studio 3.10.15** (Paul's GO 19:11): items A-F (commit `7f50b75`), then G1-G4 and H (the Fix Skills chat's relay, same GO), on this branch, NOT merged |
| Contract | revision zz (3.10.15 item H): the format of the keys inside `settings.accepted` only; no key added or removed |
| Reader | stays 3.10.14 (`docs.READER`): no document is read, or paid for, again |
| Tags | `?v=20261210e`; `PAGE_VERSION` 3.10.15 |

## Studio 3.10.15 in one table (full record: `docs/HISTORY.md`, top of section 0)

| Item | Fix | Where |
|---|---|---|
| A | first balanced JSON; one retry (16000 + "return only the JSON" when cut off); error names file and reason; a re-read failure of a document read before: amber "Saved figures kept" | `ov-docs.js` `firstObject`, `parseReply`, `readWithClaude`; `ov-ui.js` `intakeOne`, `progEnd`; `overview.css` |
| B | policy death need with no income portion: N/A, no red "needed" (quote rule); an overview's R0 is never a figure | `ov-calc.js` `stdTable`; `ov-docs.js` `applyOldFigures`; `ov-check.js` `settleOldFigs` |
| C | Total income protected without the debts when the printed monthly total equals the lines without them, unless the printed figure is ONE need line's own figure (Paul's 3.5.3 rule) | `ov-calc.js` `incomeTotals` |
| D | a policy debt the Fact Find no longer lists: instalment N/A + amber `debt.gone` | `ov-check.js` `goneSettle`; `ov-docs.js` `ffGoneLine` |
| E | the Fact Find's name of a matched debt: amber `debt.ffname` in the Checks panel only | `ov-check.js` |
| F | a ticked line keeps a figure the document never gives, no "read again gives" | `ov-docs.js` `keepPerson` |
| G1 | insurer names one name (`calc.tradeName`), compared by `calc.insurerKey` | `ov-calc.js`, `ov-docs.js` `applyQuote`, `keepItem` |
| G2 / G4 | death income portion re-read as null / 0 / "Not found": kept, no check; death-term wordings one term; prompt asks null | `ov-docs.js` `noFig`, `termWord`, `keepPerson` |
| G3 | a figure from the e-mail / overview / Fact Find is never "not printed on the quote" | `ov-calc.js` `otherSrc`, `unprintedOf`; `ov-check.js`; `ov-ui.js` |
| H | ticks by a stable key (amounts by value, counts left out); older keys read and moved on Open; Undo takes both | `ov-calc.js` `subjectOf`, `acceptKey`, `stableAcceptKey`; `ov-check.js` `checkKey`; `ov-store.js` `acceptCheck`, `fromJSON` |

Tests: `tests/overview-studio31015.test.js` (14 tests, all fail on `ba47cc3`; G/H also fail on `7f50b75`), `tests/browser/t-overview-studio31015.js` (19 checks). Old tests changed to the brief's rules: `overview-studio352` (unit and browser: a policy's death line N/A, "needed" on a quote only); pins widened elsewhere.

## Questions open for Paul (asked in the report)

1. **B:** should a REAL (non-zero) figure in an older overview's block with the policy's own number still fill a missing death income portion on a read policy (Paul's 3.10.2 rule, kept), or never (the brief's wider wording)? The same for servicing quotes (3.5.4 / 3.8 rules kept).
2. **C:** should the debts be left out of Total income protected even when the schedule prints no monthly total? That would change the locked BrightRock golden (rule 6), so it waits for Paul's word.

## What I was doing

- Studio 3.10.15 with G and H: built and pushed; `npm test` 1,846 pass; browser suite 4,104 checks, 0 failed; both goldens unchanged. READY FOR RETEST sent to the Fix Skills chat. Waiting for the retest and Paul's own typed "merge".

## Next in the queue (nothing built until Paul says)

- After 3.10.15: the records-only handover pull request (`docs/HANDOVER-TO-CHAT-7.md`) only on Paul's word.
- Other open items: see CLAUDE.md "Open queue".
