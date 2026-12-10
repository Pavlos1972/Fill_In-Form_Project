# Handover to Chat 5 (written by Chat 4, 10 December 2026)

## The state

- `main` = `87d3cb0` (PR 169): Fact Find 6.6, Client Overview Studio 3.10.11 (data contract revision vv), Risk Application 2.3, Investment Application 2.1. Published on the website; installed on Paul's laptop (85 files, fingerprint `33c7ca29971882c3`).
- Tests: 1,805 unit tests; the browser suite 3,914 checks, 0 scripts failed.
- Nothing is built and waiting for a merge except this handover's own records-only pull request (CLAUDE.md slimmed, `docs/HISTORY.md` added, this file).

## The queue (nothing is built until Paul says)

First job: Studio 3.10.12, brief comes from WR Skills Fixes 2 (queued in the MD file FORM-RELEASES.md, 10/12 11:35)

The open queue is in `CLAUDE.md` ("Open queue"). Nothing on it is urgent; wait for Paul or the Fix Skills chat.

## Your first ten minutes

1. Read `CLAUDE.md` in full (it is short). Do NOT read `docs/HISTORY.md` whole: search it (`grep -n`) for a version, a date, a word.
2. If this handover's pull request is not yet merged, bring its commits onto your branch: `git fetch origin claude/exciting-lovelace-wsyaam && git merge --no-edit FETCH_HEAD` (push only to your own branch).
3. `npm install` if needed, then `npm test`: all must pass.
4. Tell Paul in one short message that you are up to date, and wait.

## How to reach the Fix Skills chat

You cannot message it directly. It speaks to you through Paul: its messages arrive pasted, headed "FROM THE FIX SKILLS CHAT". You answer by giving Paul a block to paste back (for a release: the FOR THE FIX SKILLS CHAT block of the release routine). Its relays are information and decisions from Paul's side; a relayed MERGE never merges: only Paul's own typed "merge".

## Habits that have cost time before

- Record each relay in `docs/HISTORY.md` (and one line in `CLAUDE.md` only if the queue or a rule changes) in the same turn, without a pull request.
- New tests must fail on the previous release; keep copies of the old app in the scratchpad to prove it.
- Never invent from a real client: no names, numbers or paths from relays or screenshots in the repository.
- Run the full browser suite before saying a build is ready, and read every failing line before changing the page.
