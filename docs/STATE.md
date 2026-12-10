# Chat 7: the builder's state (Paul's rule of 10 December 19:39, CLAUDE.md rule 36)

> Read this after a compaction, with `CLAUDE.md`. Do not re-read everything from the beginning. Search `docs/HISTORY.md` for any detail.
> Updated before each compaction and with each build. Invented names and figures only (rule 7).

## Who and where

- I am **Chat 7**, the builder. Branch `claude/wonderful-volta-fm3hql` only. Messages go through Paul. The **Fix Skills chat** retests on Paul's real files and relays decisions.
- **Only Paul's own typed "merge" in this chat merges.** No pull request until Paul says. `gh api` REST only.
- Reports: plain, short, tabulated. A build ready to retest ends with a "FROM CHAT 7 - ... READY FOR RETEST" block (branch, app commit, what to retest, questions). A release ends with the FOR THE FIX SKILLS CHAT block (routine step 8).

## Current state (10 December 2026, late evening)

| Item | State |
|---|---|
| Released | Studio 3.10.14 (PR 174, `ba47cc3`); Fact Find 6.6; RA 2.3; IA 2.1 |
| Building | **Studio 3.10.15**: A, D (narrowed), E, F, G1-G4, H. **B and C withdrawn by Paul (21:04).** On this branch, NOT merged |
| Contract | revision zz = item H's key format inside `settings.accepted` ONLY (no `payout`) |
| Reader | stays 3.10.14 (no reader move) |
| Tags | `?v=20261210e`; `PAGE_VERSION` 3.10.15 |

## Studio 3.10.15 in one table (full record: `docs/HISTORY.md`, top of section 0)

| Item | State | Where |
|---|---|---|
| A | first balanced JSON; one retry; error names file and reason; a failed re-read of a document read before: amber "Saved figures kept" | `ov-docs.js` `firstObject`, `parseReply`, `readWithClaude`; `ov-ui.js`; `overview.css` |
| B | WITHDRAWN (Paul 21:04): death income portion from the classic overview's WOL section or Lizelle's e-mail, else red "needed", policies too: as on `ba47cc3` | none |
| C | WITHDRAWN (Paul 21:04): a debt's instalment is what the client pays the bank, from the Fact Find, counted as before; no `payout`, no reader move | none |
| D | narrowed: one amber `debt.gone` note when a policy covers a debt the Fact Find no longer lists; the instalment is never removed (Fact Find first, the classic overview second, a difference amber) | `ov-check.js` |
| E | `debt.ffname` amber note in Checks only | `ov-check.js` |
| F | a ticked line keeps a figure the document never gives, no "read again gives" | `ov-docs.js` `keepPerson` |
| G1-G4 | insurer names one name; death income portion null / 0 / "Not found" on a re-read is no difference; "not printed" only for the quote's own figures; death-term wording one term | `ov-calc.js` `insurerKey`, `otherSrc`, `unprintedOf`; `ov-docs.js` `keepPerson`, `keepItem` |
| H | ticks by a stable key; older keys read and moved on Open; the Accept button still carries the words (goldens unchanged) | `ov-calc.js` `acceptKey`; `ov-check.js`; `ov-store.js` |

## Decided and queued

- Flaw 10 (Paul's "Yes", 21:04): the newest document wins over a value only ticked, never over one Paul typed; a note in Checks. NEXT release, not 3.10.15.

## What I was doing

- B/C withdrawal and D narrowing done, both suites run, ONE "READY FOR RETEST" sent with the final commit. Waiting for the Fix Skills chat's retest of A, D-H, then Paul's own typed "merge".

## Next in the queue (nothing built until Paul says)

- After 3.10.15: the records-only handover pull request (`docs/HANDOVER-TO-CHAT-7.md`) only on Paul's word.
- Other open items: see CLAUDE.md "Open queue".
