# Handover to Chat 6 (written by Chat 5, 10 December 2026)

## The state

- `main` = `f46bad5` (PR 172, merged on Paul's own typed "merge", 10 December): Fact Find 6.6, Client Overview Studio 3.10.13 (data contract revision xx), Risk Application 2.3, Investment Application 2.1. Published (run 48572814588, deploy step success; the live site's PAGE_VERSION is 3.10.13, said by the Fix Skills chat); installed on Paul's laptop (85 files, fingerprint `3043e29b62ec68a4`).
- Tests: 1,820 unit tests; the browser suite 4,075 checks, 0 scripts failed (on `a0cb63c`, the app that was merged).
- Chat 5's branch: `claude/sleepy-clarke-gztr25` (resynced with `main` after PR 172). Nothing is built and waiting for a merge except this handover's own records (this file and the CLAUDE.md lines that point to it).
- What Chat 5 released: Studio 3.10.12 (PR 171, `5c3e9f1`) and Studio 3.10.13 (PR 172, `f46bad5`). 3.10.13 held five items: (0) several Fact Find rows of one insurer with no policy number never block a Load; (1) the Premium structure gives the ACI (the pattern) and the ABI (the cover increase), with the fix from the retest of `8287caf` (old readings cleaned, the ACI in words counts as a figure); (2) no Retrenchment protector column on an all-BrightRock table (the quote tables' column widths); (3) the Personal or business pop-up names the row and has Cancel; (4) a comments box under every section (`sectionComments`, contract revision xx). Details: `docs/HISTORY.md`, top of section 0.
- The BrightRock standard golden's policy part was rewritten for item 2 on Paul's word ("yes, rewrite the BrightRock golden for item 2"); pictures in `docs/golden-3.10.13/`. The Client Overview quote table golden is unchanged since its rewrite in 3.10.12.

## The queue (nothing is built until Paul says)

The open queue is in `CLAUDE.md` ("Open queue"). Nothing on it is urgent; wait for Paul or the Fix Skills chat. The client-overview-skill needs renewing for contract revisions ww (`aciFrom`) and xx (`sectionComments`): that is the Fix Skills chat's job, not yours; do not change ids or lists while it says the skills are being renewed (rule 14).

## Your first ten minutes

1. Read `CLAUDE.md` in full (it is short). Do NOT read `docs/HISTORY.md` whole: search it (`grep -n`) for a version, a date, a word.
2. If this handover's records are not yet on `main`, bring them onto your branch: `git fetch origin claude/sleepy-clarke-gztr25 && git merge --no-edit FETCH_HEAD` (push only to your own branch).
3. `npm install` if needed, then `npm test`: all must pass.
4. Tell Paul in one short message that you are up to date, and wait.

## How to reach the Fix Skills chat

You cannot message it directly. It speaks to you through Paul: its messages arrive pasted, headed "FROM THE FIX SKILLS CHAT". You answer by giving Paul a block to paste back (for a release: the FOR THE FIX SKILLS CHAT block of the release routine). Its relays are information and decisions from Paul's side; a relayed MERGE never merges: only Paul's own typed "merge".

## Habits that have cost time before (Chat 4's, still true, and Chat 5's)

- Record each relay in `docs/HISTORY.md` (and one line in `CLAUDE.md` only if the queue or a rule changes) in the same turn, without a pull request.
- New tests must fail on the previous build; keep copies of old apps in the scratchpad (`git archive <sha> app | tar -x -C <dir>`, then `OV_APP=<dir>/app node --test <file>` or the browser script with `<dir>/app`) to prove it. When a retest finds a fault in a build that is not merged yet, prove the new test fails on THAT build, not only on the last release.
- Never invent from a real client: no names, numbers or paths from relays or screenshots in the repository.
- Run the full browser suite (`bash tests/browser/run.sh <dir>`, about 30 minutes, run it in the background) before saying a build is ready, read every failing line before changing the page, and `git checkout -- tests/browser/*.png` afterwards (never commit those pictures).
- A layout change that removes a column must keep the columns lined up with the other tables of the same kind (Paul's uniformity rule 17): 3.10.13's first build missed this and the browser suite caught it.
- A fix that cleans a policy's figures must also clean the readings it keeps (`figSrc` snapshots), or `settleLatest` brings the old figure back on the next Load (the item 1 fault of `8287caf`).
- A browser test's stand-in reading must look like the real one (an Astute reading needs `reportDate`), or the test proves nothing.
- Each release bumps the `?v=` tag (`20261210c` was 3.10.13's) and widens the older tests' version pins (`|10|11|12|13)`, `20261210[abc]`): widen only the pin, never weaken a real check.
