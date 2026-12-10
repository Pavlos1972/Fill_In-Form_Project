# Handover to Chat 7 (written by Chat 6, 10 December 2026)

## The state

- `main` = `ba47cc3` (PR 174, merged on Paul's own typed "merge", 10 December): Fact Find 6.6, Client Overview Studio 3.10.14 (data contract revision yy), Risk Application 2.3, Investment Application 2.1. Published (run 48588995428, deploy step success; the live site's PAGE_VERSION is 3.10.14, said by the Fix Skills chat); installed on Paul's laptop (85 files, fingerprint `1f12b0c486925b4d`, backup of 3.10.13 made).
- Tests: 1,832 unit tests; the browser suite 4,085 checks, 0 scripts failed (on `862679a`, the app that was merged).
- Chat 6's branch: `claude/inspiring-newton-9u2isq` (resynced with `main` after PR 174). Nothing is built and waiting for a merge except this handover's own records (this file and the CLAUDE.md lines that point to it).
- What Chat 6 released: Studio 3.10.14 (PR 174, `ba47cc3`), Paul's rule of 10/12 17:12: **a BrightRock premium is the printed "Total premium (including the policy fee)"; the page never adds R20.** The readers return `premIncl`, `premExcl` and `policyFee` apart (revision yy); only a document printing the excluding total and no including total gets the printed fee once. Paul's double check is a RED check in the Checks panel (`premium.check`: including is not excluding + fee; the file name's premium differs by more than R0.05; an excluding total with no fee). A premium an earlier Studio (3.10.2 to 3.10.13) topped up loses the R20 when the file name's premium proves it, else an amber `premium.reread` until the next Load; reader 3.10.14 (`READS.premFee`) reads every BrightRock document read by an older reader once more. Details: `docs/HISTORY.md`, top of section 0.
- Neither golden changed in 3.10.14 (neither holds a premium or the fee note).

## The queue (nothing is built until Paul says)

The open queue is in `CLAUDE.md` ("Open queue"). Nothing on it is urgent; wait for Paul or the Fix Skills chat. The client-overview-skill needs renewing for contract revisions ww (`aciFrom`), xx (`sectionComments`) and yy (`premIncl`, `premExcl`): that is the Fix Skills chat's job (one round, after the 3.10.14 merge), not yours; do not change ids or lists while it says the skills are being renewed (rule 14).

## Your first ten minutes

1. Read `CLAUDE.md` in full (it is short). Do NOT read `docs/HISTORY.md` whole: search it (`grep -n`) for a version, a date, a word.
2. If this handover's records are not yet on `main`, bring them onto your branch: `git fetch origin claude/inspiring-newton-9u2isq && git merge --no-edit FETCH_HEAD` (push only to your own branch).
3. `npm install` if needed, then `npm test`: all must pass.
4. Tell Paul in one short message that you are up to date, and wait.

## How to reach the Fix Skills chat

You cannot message it directly. It speaks to you through Paul: its messages arrive pasted, headed "FROM THE FIX SKILLS CHAT". You answer by giving Paul a block to paste back (for a release: the FOR THE FIX SKILLS CHAT block of the release routine; for a build ready to retest: a "FROM CHAT 7 - ... READY FOR RETEST" block with the branch and the app commit). Its relays are information and decisions from Paul's side; a relayed MERGE never merges: only Paul's own typed "merge".

## Habits that have cost time before (Chat 4's and Chat 5's, still true, and Chat 6's)

- Record each relay in `docs/HISTORY.md` (and one line in `CLAUDE.md` only if the queue or a rule changes) in the same turn, without a pull request.
- New tests must fail on the previous build; keep copies of old apps in the scratchpad (`git archive <sha> app | tar -x -C <dir>`, then `OV_APP=<dir>/app node --test <file>` or the browser script with `<dir>/app`) to prove it. When a retest finds a fault in a build that is not merged yet, prove the new test fails on THAT build, not only on the last release.
- Never invent from a real client: no names, numbers or paths from relays or screenshots in the repository (Chat 6 replaced a real-sounding surname in a test before committing: grep before every commit).
- Run the full browser suite (`bash tests/browser/run.sh <dir>`, about 30 minutes, run it in the background) before saying a build is ready, read every failing line before changing the page, and `git checkout -- tests/browser/*.png` afterwards (never commit those pictures). Run a single browser script with an ABSOLUTE app path (`node t-x.js "$(npm root -g)" "$PWD/../../app" <shots> <shots>`): a relative path fails with ERR_INVALID_URL in some scripts.
- A layout change that removes a column must keep the columns lined up with the other tables of the same kind (Paul's uniformity rule 17).
- A fix that cleans a policy's figures must also clean the readings it keeps (`figSrc` snapshots), or `settleLatest` brings the old figure back on the next Load.
- A browser test's stand-in reading must look like the real one (an Astute reading needs `reportDate`), or the test proves nothing.
- Each release bumps the `?v=` tag (`20261210d` was 3.10.14's; `ov-docs.js` had its own older tag and was bumped too) and widens the older tests' version pins (`|13|14)`, `20261210[abcd]`, the `h.indexOf(... '?v=20261210c')` lists, the `'3.10.13', '3.10.14'` lists, the READER lists): widen only the pin, never weaken a real check.
- (Chat 6) When Paul's new rule REPLACES an older one, the old tests that pinned the old behaviour are changed to the new rule in the same build and said so in the commit and in HISTORY; never revert a whole old diff blindly: Chat 6's first revert of 3.10.2's browser test changes also undid unrelated changes made in the same commit (Presentation sub-tab lines, a chip selector) and the suite caught it. Revert only the lines about the rule.
- (Chat 6) A new reader field moves `READER` and gets a `READS` entry; older tests of "read by this reader: not stale" then need the new field set in their fixture (with a comment), never a weaker assertion.
- (Chat 6) The Checks panel now has two severities: `add(..., sev)` with `'red'` draws a red line (`.checks button.red`); default stays amber.
