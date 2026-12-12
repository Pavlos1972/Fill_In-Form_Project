# Chat 7: the builder's state (Paul's rule of 10 December 19:39, CLAUDE.md rule 36)

> Read this after a compaction, with `CLAUDE.md`. Do not re-read everything from the beginning. Search `docs/HISTORY.md` for any detail.
> Updated before each compaction and with each build. Invented names and figures only (rule 7).

## Who and where

- I am **Chat 7**, the builder. Branch `claude/wonderful-volta-fm3hql` only. Only **the Fix Skills chat (WR Skills Fixes 1)** relays to me; messages go through Paul.
- **Only Paul's own typed "merge" in this chat merges.** No pull request until then. `gh api` REST only (GraphQL, `gh pr` refused).
- Paul's standing instruction (11/12 14:09): keep this chat compacted to save tokens; replies plain, short, tabulated.
- A build ready to retest ends with "FROM CHAT 7 - ... READY FOR RETEST" (branch, commit, tests, what to retest). A release ends with the FOR THE FIX SKILLS CHAT block (routine step 8).

## 3.10.25 QUEUED, BUILDING (WR Skills Fixes 1, Paul's GO 12/12 17:26; freeze: WRONG-data fixes from two real clients after Load on 3.10.24; six items, nothing removed)

(1) POLICY NUMBER: for an investment, RA or fund, the number in the client's policy folder name (e.g. "<Provider> Invest - <number> - (Linked to PK)") and the provider's own statement win; Astute's "Account Number" only when no folder or statement gives one, then shown small as "Astute account <n>". (2) RATE OF RETURN: when no statement or Astute gives one, take it from the newest classic overview (matched by policy number), shown with "Classic overview dd/mm/yyyy"; "Awaiting from <provider>" stays as printed. (3) WILL AND LEGACY PLAN, same provider: ONE row "Will & legacy protection plan"; the plan number from the folder name ("<Provider> - <number>") when there is no schedule, start date and premium from the classic overview / Fact Find; an empty second item for the same provider merged into it on Open (nothing lost); the Plan/detail cell keeps spaces between parts. (4) CLASSIC OVERVIEW SOURCES: read the classic overview Excel file (.xlsx at the top of "1. Overview", newest by its modified date) as well as the classic PDFs; the Studio's OWN files ("WR Overview - (Surname, Name) - updated dd.mm.yy" .pdf/.json) are never a classic overview; walk back to the newest classic overview that holds the missing figure (a policy debt's instalment and bank). (5) OLD COUNTER OFFERS: a counter offer letter or COL quote dated before this review belongs to the policy's start (history) and is NEVER tied to a quote of this review; on Open untie any such tie, so the FNA card shows the FNA itself with its own View quote. (6) REPLACED QUOTES: a this-review quote whose file is no longer in the client's folder and that an amended quote of the same kind on the same policy replaced (newer date) never shows. TESTS: fixtures shaped like the two real folders (invented): a policy folder named with a number different from Astute's account number; statements with no return %; a classic overview with return %; a will folder named with its plan number holding only change forms; an .xlsx classic overview plus older classic PDFs plus the Studio's own newer PDF; an old counter offer letter folder next to this review's FNA; an amended quote set replacing an earlier set. Each fails on 3.10.24 (make `scratchpad/old31024` from `5d708e1`). Goldens unchanged. Then READY FOR RETEST with the commit. Never merge.

Status: brief recorded; building item by item (progress lines below).
- Items 1 and 2 CODED (no tests yet): `calc.numShown`, `docs.folderNumbers` (Load passes `folders` to ingest), Astute number kept in NEW optional key `astuteNo` (contract revision fff, to be approved by WR Skills Fixes 1), `matchItem` knows `astuteNo`; `docs.oldReturns` + the oldfig prompt's `investments` (returnRate / returnText), basis 'Classic overview dd/mm/yyyy', words shown as printed. Source pin widened in `overview-load.test.js`. 
- Item 3 CODED: `calc.WILL_LEGACY`, `calc.willPlan` (Studio, PDF; the Presentation card title), `calc.settleOther` (in check.settleAll), `docs.folderNumbers` also gives a will / legacy plan its folder number. 
- Item 4 CODED: `docs.classify` (an .xlsx at the top of 1. Overview), `folders.js` lists it, `pickOldSources` ranks an .xlsx by lastModified and returns `older`; ingest walks back while `docs.policyGaps(state)` is not empty; `ovInst` keeps the newer overview's figure; `docs.classicReturns` reads the return column locally (item 2). Older tests changed: 3.5 A (`skipped` without o12, `older` = [o12]), 3.7 item 7 (`older`). 
- Items 5 and 6 CODED: `calc.reviewStart` / `fileDateKey` / `counterOld`, `docs.counterPlan` skips an old letter, `check.settleAll` unties (`oldCounterOf`); `docs.goneQuotes` on Load (ov-ui, beside the "no longer in the folder" notes). Item 3 fix: a will / legacy folder parses as kind 'policies' (special 'legacy'): now allowed. Item 1 fix: an unknown provider folder uses its product words.
- Tests `overview-studio31025` (11, all fail on 3.10.24); version 3.10.25, tags `20261212c`; records written (README, FORM-CHANGES, contract fff, HISTORY, CLAUDE). Committed `2dd37d2`. Browser suite: 4,239 checks passed, 2 scripts failed on intended changes (3.10.17 (d) Will row label, 3.7 item 7 older overview read after the newest); both widened, pass alone. READY FOR RETEST posted on `b0e6774`; WR Skills Fixes 1's RETEST PASSED on `b0e6774` (app identical to `2dd37d2`; its three decisions accepted: contract fff, item 6 without the date check, the two in-item fixes). RELEASED on Paul's own typed "merge": PR 185, `c7f36de` (Tests 48994899006 on `cf87cc8`, Publish 48995025014 deploy success, ZIP 91 files sent). Waiting for WR Skills Fixes 1 to install. NEXT: the quote-rules guard test (below), tests only.

## 3.10.22 RELEASED (PR 182, squash `a3c586b`, 11 Dec; Tests 48842327856 on `b3c6930`; fresh Publish run 48842729955 deploy success; ZIP sent). FREEZE IS NOW IN FORCE. INSTALLED on Paul's laptop (fingerprint `b65b6b88db0eef7e` = release; live site 3.10.22). STAND BY: no new work until WR Skills Fixes 1's audit of a real Load and Save shows something WRONG.

## 3.10.24 BUILT, READY FOR RETEST (Paul's GO 12/12 14:53, freeze fix, six items; 3.10.23 released and installed)

(1) DEBTS: a current POLICY SCHEDULE always shows the debt it prints (name, area, balance, term); its instalment and bank from the documents of that time (classic overview, then an older Fact Find), never renamed from the current Fact Find: REVERSE the 3.10.22 kind-match rename for schedules. QUOTES (servicing, FNA, shortfall, reduced, counter offer, new business): cover amounts as printed, but the debt's name, area, bank and instalment from the CURRENT Fact Find, matched by amount and term (not by name); a servicing quote's debts are added to or replace the policy's. Saved files that 3.10.22 renamed go back to the schedule's own names when opened. (2) READER: BrightRock quotes and schedules read each pillar by its column heading; the household "That's permanent" amount is lump sum disability, never Life cover (two real quotes print household death cover R0 and were read as life = LSD, doubling total life); test with that exact layout. (3) A quote or counter offer whose death-related lump sum equals the current policy's takes the policy's death-related income portion (schedule or classic overview), naming its source, instead of "Not available". (4) SERVICING SECTION SIMPLIFIED, nothing deleted: the signed / replaced quote = one folded line (CP, date, start, premium, "Replaced by counter offer CP n", View quote, See more); the counter offer = one card: header (CP, date, start date, premium, status chip with expiry, View quote, View letter), a 3-line "What changed from the signed quote" box (premium and start date; exclusions added, kept, fallen away; needs and benefits same or changed), ONE table, ONE short exclusion list with the full wording folded; the long amber banner and the amber To-check bar leave the card (Checks panel only); underwriting block, e-mail upload and paste boxes fold under More. (5) GROUP RISK summary: one line per benefit (life, severe illness, lump sum disability, income disability with amount, waiting period, initial period, age; funeral), "none" where there is no benefit; Studio, PDF, Presentation; the newest group statement stays even if old. (6) INVESTMENTS AND PROPOSALS: only the latest copy; loading the same document again replaces it, never adds (one real file had 5 identical copies); older proposals from an earlier review not shown unless accepted; duplicates in saved files tidied on open (keep the newest). Household need term stays N/A under life cover. Tests fail on 3.10.23 for each, invented client, goldens untouched unless item 2 changes a locked cell (tell WR Skills Fixes 1 first). Mock-up Paul approved the direction of: claude.ai artifact 39Txa3t6KqoBRKnr2e9Rdo (real client data, view only, never copy figures into the repo).

RELEASED (12 Dec): Paul's own typed "merge"; PR 184 merged as `5d708e1`, deploy success, ZIP sent. INSTALLED on Paul's laptop (WR Skills Fixes 1: 85 files, fingerprint `eced42220f13ef71`, live site shows 3.10.24). FREEZE (rule 38): stand by until a real Load and Save shows something WRONG.
Status (12 Dec, later): WR Skills Fixes 1's retest of `74edadd` NOT YET: two faults on files saved on 3.10.22 / 3.10.23 (policy debt instalment / bank / payer from the current Fact Find's new debt; a saved signed quote's household misread). FIXED (`check.scheduleInstalment`, then `check.siblingDebt` after the early check of `7b176a8`, payer only via `calc.debtIs`, schedule bank kept, `calc.houseMisread` + `check.settleHousehold`, READER 3.10.24 with `READS.household`); 3 new tests; HISTORY row "RETEST FIXES". RETEST PASSED on `9df5c56` (WR Skills Fixes 1: 1,947/0, both goldens, six real overviews identical to `74edadd`, the new-debt file right). NEXT: only Paul's own typed "merge" (release routine; a relayed merge never merges); then the ZIP and the FOR THE FIX SKILLS CHAT block.
Status (12 Dec): ALL SIX ITEMS BUILT and pushed; READY FOR RETEST posted (commit in the CLAUDE.md queue line and the HISTORY row). Unit tests in `tests/overview-studio31024.test.js` (17; all but 2 guards fail on 3.10.23), browser `tests/browser/t-overview-studio31024.js` (fails on 3.10.23). No new saved-file key: the household fix uses `line.fixed['life.lump']` (from 'household-text' / 'household-total'); duplicates only `removed: true`. Older tests changed are listed in the HISTORY row. NEXT: wait for WR Skills Fixes 1's retest, then Paul's own typed "merge" (release routine, rule 1). Never merge on a relay.

## 3.10.23 RELEASED (Paul's merge, 12 Dec): PR 183, `323f1cf`; Tests 48957834135 on `ad07748`; Publish 48957908312 deploy success; ZIP sent. INSTALLED on Paul's laptop (fingerprint `4b79955f7e82af08`; live site 3.10.23). FREEZE (rule 38) in force: stand by.

## 3.10.23 (was): fix (4) BUILT (browser suite 4,226 checks, 0 failed) (signed premium as before; amber `counter.reissue`; amber `counter.noload` on Paul's 10:24 addition, only when NOTHING printed explains it: start date moved or rate set changed = nothing shown, Paul 10:28; browser 4,227). Tests: unit `overview-studio31023` 9 (7-9 fail on `1650993`), browser 18 checks (5 new fail on `1650993`); round120 / round130 one old-rule assertion each changed to rule 39. npm 1,926/0. Posted READY FOR RETEST; NEXT: WR Skills Fixes 1's retest, then only Paul's own typed "merge" (release routine; block: Studio 3.10.22 -> 3.10.23, no key, display + checks).

## 3.10.23 (freeze fix, Paul's GO 12/12 09:18): BUILT on the branch; three fixes only (counter offer onPolicy from counterOf; no 'Accepted change' while a counter offer waits; letter's exclusion numbers in the header marks). Tags `20261212a`, page 3.10.23, reader 3.10.18, no key. Tests: `overview-studio31023` (5) and `t-overview-studio31023` (11). Retest on `60774f5` PASSED the three fixes; the side effect (the red 'make sure they are included' note on the counter offer card and in the client PDF) fixed in the same release (`servicingTermsNote`: none on a counter offer; `{ client: true }` on the PDF and Presentation). `1650993` posted; WR Skills Fixes 1 retests it (its studio39 change approved). NEXT (after the compaction): fix (4), Paul's GO 12/12 10:21, a wrong premium (freeze allows it): when the letter's "original Cover Proposal" CP differs from the signed servicing quote the counter offer is tied to (BrightRock re-issued and re-priced it when the start date moved), the counter offer's "Premium: before ... after ... difference" uses the SIGNED quote's premium as before (today before = after = the letter's figure, hiding a drop of more than R20); an amber Studio check, to the cent, naming both: "BrightRock re-issued the signed quote as CP <n> from <date> at R<x> (was R<y>)" (signed CP, premium, start date vs the letter's original CP, premium, start date); the client PDF and Presentation before / after use the signed premium too (no adviser wording). Where to look: `calc.counterBanner`, `counterBeforeAfter`, `counterChanges` (premium line), `offer.origPremium` from `applyCounterLetter`, the `counter.tie` check in `ov-check.js` (~line 132). Test on Lena Voss (letter originalNumber 130000005 not on file, tied to signed CP 130000001), failing on `1650993` (make `scratchpad/old1650993`); goldens untouched; then post the commit. Paul's rule recorded as CLAUDE.md rule 39.

## FREEZE after 3.10.22 (Paul, 11 Dec 19:18; CLAUDE.md rule 38)

- After 3.10.22 a release is built ONLY to fix something WRONG: a wrong figure, a wrong debt, a wrong status, or a broken Save / Load.
- Any cosmetic or display wish goes into the COSMETIC BACKLOG below, for one batch later, never a new release.
- Nothing is added to 3.10.22 beyond items A-F and the notHeld fix.

## COSMETIC BACKLOG (one batch later, only on Paul's word)

| Wish | From | Date |
|---|---|---|
| (none yet) | | |

## NOW (11 December, before the compaction)

- **3.10.21 RELEASED** (Paul's own typed "merge", 11 Dec): PR 181, squash `06048c0`, Tests 48833835655 on `b1c8e4a`, fresh Publish run 48834303310 deploy success, ZIP sent. Now 3.10.22 may come onto the branch.
- **ORDER (Paul's rule 37):** kept: 3.10.21 was merged and released first; only then 3.10.22 came onto the branch (merge of the local `wip-31022`).
- **3.10.22 BUILT on the branch** (after the 3.10.21 release): A-F; PAGE_VERSION 3.10.22, tags `20261211g`, READER 3.10.18; contract revision **eee** (one optional key `brEmail` on a quote: file, date, line, premium, wol), APPROVED by WR Skills Fixes 1. npm 1,917/0; new unit tests (10) all fail on 3.10.21; `t-overview-studio31022.js` (12 checks) passes, 9 fail on 3.10.21; full browser suite 4,208 checks, 0 failed. Suite fixes found before the push: (E) a cover with no Fact Find answer says nothing (round210); studio31015 browser test uses a boat (rule F); the not-held content-standard row is 'if any' (studio38). RETEST PASSED on `0a2a53e` (code `cc0c093`). NEXT: only Paul's own typed "merge", then the release routine (the block names `brEmail`, revision eee); then FREEZE (rule 38).
- **NEXT: BUILD 3.10.22** (items A-F; approved; brief in `docs/HISTORY.md` section 0, row "3.10.22 QUEUED"). Post the commit with "FROM CHAT 7 - ... READY FOR RETEST". Each test on an invented client and failing on 3.10.21 (make `scratchpad/old31021` from `0d60390`).
  - Where to look: (A) `ov-ui.js` intake / `isEmail` / `ingest` (the existing "Paste BrightRock email" box and the death income portion via e-mail, 3.10.15 items B/C history), `folders.js` listing (Comparative Quotes year folders), a local .msg text reader (OLE file: scan UTF-16LE / ASCII runs for the line shape); (B) `calc.feeChecks` / `filePremium`; (C) `ov-ui.js` `saveJsonNow` rename (3.10.17 (a), `askWrite` added in 3.10.20); (D) `ov-docs.js` `draftClientText`, `cleanClientText`; (E) `ov-pres.js` / `ov-present.js` other-page tiles (gap cover, broker line); (F) `ov-docs.js` debt-line matching (3.10.16 item B4 `debt name from the Fact Find`, 3.10.15 D/E).
- 3.10.21 facts: tags `20261211f`, PAGE_VERSION 3.10.21, READER 3.10.18; unit 1,907; browser 4,190 on `b04d40f`. For 3.10.22: tags `20261211g`, widen pins (`|20|21)` -> `|20|21|22)`, `1[abcdef])`, `20261211[def]`, the `h.indexOf(... '20261211f')` chains, the pageVersion lists).
- The HISTORY.md real-name question stays with Paul (leave it).

## Current state (11 December 2026, 3.10.17 released; 3.10.18 built)

| Item | State |
|---|---|
| Released | **Studio 3.10.17** (PR 177, squash `3a77cf7`, 11 Dec; Tests run 48779709602 on `5045dae`; Publish run 48779921378 deploy success; ZIP sent). Fact Find 6.6; RA 2.3; IA 2.1 |
| Installed | Studio 3.10.17 on Paul's laptop (from `3a77cf7`, fingerprint `9d4d7f53ac5d484d`, 85 files; live PAGE_VERSION 3.10.17) |
| Contract | revision **bbb** (3.10.17: `creditLife`, `creditFacility`, `creditLender`, `premiumRate`, `creditFor`, `movedFrom`, `premiumFrom`, `spouseOwn`, group `docvOld`) |
| Reader | `READER` 3.10.17; `READS` has `creditLife`, `spouseOwn` = 3.10.17 (`ov-docs.js` ~line 330) |
| Tags | `?v=20261211b`; `PAGE_VERSION` 3.10.17 (`ov-schema.js`) |
| Tests | 1,871 unit; browser 4,121 checks, 0 scripts failed. `t-overview-round096` check 7 can fail on timing in the full run (passes alone) |
| Branch | resynced with main (`git merge -s ours`), records up to date |

## RELEASED: Studio 3.10.18 (PR 178, squash `f1aea02`, 11 Dec; Tests run 48790356363 on `8c7b3a4`; Publish run 48790500658 deploy success; ZIP made; resynced). Next: (u) for 3.10.19, waiting for Paul's two answers.

## (was) Studio 3.10.18 BUILT, RETEST PASSED on `6444903` (WR Skills Fixes 1, 11 Dec: 1,888 unit, both goldens, six real Overviews 0 figure differences; (i-2) and (t) show only after Paul's next Load + Save). WAITING FOR PAUL'S OWN TYPED "merge" (app unchanged since `6444903`; only records commits after it)

| Item | Where it is built |
|---|---|
| (l) welcome letters | `ov-docs.js` `WELCOME` in `classify` (`letter: true`), `isInvestLetter`, `applyLetter`, `unplacedSet`; `ov-ui.js` intake branch before the generic match; `ov-check.js` `letter.old`, `doc.unplaced`; `calc.letterText`; invRow shows Not on file |
| (m) bare FF rows | `calc.linkFfRows` (the `bare` pass); test (0c) in overview-studio31013 changed to the new rule |
| (n) R0 extras | `ov-docs.js` `EXTRA_LINE`, `splitExtraLines`, `extras[].premium`, `EXTRA_P`; `calc.extraText` shows the premium |
| (o) strategy summary | `ov-docs.js` `STRATEGY` -> `listOnly`; `ov-ui.js` never ticked (also rereadSet); `applyQuote` merges a numberless quote of the same file |
| (p) sync bar | `filesync.js` `wants`, `whenText`, `barText`; `ov-ui.js` `syncFrom` asks `FS.wants`; Load sets `loadedAt` |
| (q) abiText | `ov-docs.js` `setAbiText`, `abiWordsOf`, `astutePs`; `calc.abiWords`, `abiVal`, `abiList`, `isAbiWord`; cells in ov-ui / ov-pdf / ov-present |
| (r) Afrikaans | `calc.AF_EN` (ONE table), `toEnglish`, `englishData` (run in `readWithClaude`); LANGUAGE rule in `RULES` |
| (s) Astute re-read | `READS.fundNewest` '3.10.17' in `staleFiles` |
| (i-2) preserver fund | `ov-docs.js` `fundNoKey`, `applyAstuteGroup` (fund match by number, no leading zeros), `applyAstute` `toGroup` |
| comparison N/A | `calc.compare`: N/A in life / sev / lsd / ip on the view rows (copies); PDF, Presentation and Studio already print 'N/A' |
| (t) credit life into FF | `ov-store.js` `creditRow` inside `ffWriteBack` (`movedInv` taken out at the end) |
| guard (two lives, owned by spouse) | `calc.ownerIsOther`, `ownerPays`, `insuredPremium`, `jointPremium`, `policyTotals`; `ov-pdf.js` premium line. (j-2) WITHDRAWN |

Versions: PAGE_VERSION 3.10.18, READER 3.10.18, tags `20261211c` (ov-schema, ov-calc, ov-check, ov-docs, ov-pdf, ov-ui, ov-present; filesync in overview.html AND index.html), contract revision ccc. Tests: `tests/overview-studio31018.test.js` (17, all fail on old31017), `tests/browser/t-overview-studio31018.js` (in run.sh). Old app for checks: `git archive 3a77cf7 app | tar -x -C <scratch>/old31017`.

## RELEASED: Studio 3.10.19 (PR 179, squash `71f08ce`, 11 Dec; Tests run 48797004398 on `754f3b4`; Publish run 48797156936 deploy success; ZIP made; resynced). Next: 3.10.20 below (not started until asked). Open: Paul's word on replacing a client name in `docs/HISTORY.md` line ~90 (3.10.10 retest entry).

## (was) Studio 3.10.19 BUILT, RETEST PASSED on `48bd8a8` (WR Skills Fixes 1, 11 Dec: npm 1,895/0, both goldens, six real Overviews 0 figure diffs, a real PDF's source tags 4 -> 0, no raw notes on the Presentation; the servicing "Why:" line stays: Paul's own words). WAITING FOR PAUL'S OWN TYPED "merge". Contract ddd, reader 3.10.18. Installed on Paul's laptop: 3.10.18 (15:55, fingerprint `97981ceb5e45a6f8`, 85 files).

## RELEASED: Studio 3.10.20 (PR 180, squash `ac4f6f8`, 11 Dec; Tests run 48807469141 on `b325900`; Publish run 48808466569 deploy success; ZIP made; resynced). NEXT: build 3.10.21 (counter offers, items 1-10, defaults approved; offerExpires = contract eee). Open: Paul's word on the client name in `docs/HISTORY.md` ~line 90.

## (was) 3.10.20 RETEST PASSED on `cfd97ad` (WR Skills Fixes 1): WAITING FOR PAUL'S OWN TYPED "merge". 3.10.21 explain-back + defaults APPROVED (offerExpires = contract eee). Paul's answer A (16:51): balance sentence Studio only, ADDED to 3.10.20 (new commit, retest again before the merge).

## Studio 3.10.20 BUILT (11 Dec; WR Skills Fixes 1 cleared the start after installing 3.10.19 at 16:08, fingerprint `6819f0bed4fcd06f`). Waiting for its retest, then Paul's own typed "merge". No key, READER 3.10.18, page 3.10.20, tags `20261211e` (ov-schema, ov-calc, ov-pdf, ov-present).

| Removed from the Presentation and the PDF (Studio + Checks keep them) | Where |
|---|---|
| `legacy.missing` Capital Legacy amber line | `ov-present.js` other page; `ov-pdf.js` other page Note column |
| `gaps` pay-out guide not on file / not read | `cmpView` returns '' without a guide; `hasCmp = !!cmpView(q)` (no tab); `ov-pdf.js` `cmpTable` |
| `risk.invest` endowment in risk | `ov-present.js` investments `ir`; `ov-pdf.js` investments |
| `balance` sentence + red figures (Paul's answer A, 16:51; standard row now yes/no/no) | `ov-present.js` totals rows (`rc` empty); `ov-pdf.js` `totalRows` (`red = null`) |
| `payback.due` "(date passed: check it was paid)" | `calc.ownChips` `client` wording; present/PDF print `o.client || o.text`, never amber |

Save fault (folded in): `ov-ui.js` `askWrite` (permission at the click) + `notWrittenText` (never silent; was `saveFailed` returning false for AbortError); test `t-overview-studio31020b.js`; ov-ui tag e.

QUEUED 3.10.21 (start ONLY after 3.10.20 is merged; explain-back table sent): counter offers on servicing quotes on Load (Counter Offer Letter\<year>, newest year; BR COL / BR COL Quote names; tie to that policy's servicing quote when the letter's original CP is not on file, amber; terms per pillar; compare with the policy's current terms, amber; View buttons Studio + Presentation; invented-client tests). ADDED 16:37 (Paul's yes): (7) both kept, counter offer live on top, original folded/greyed 'Replaced by counter offer CP <n>', only live counts; accepted / not accepted; all quote kinds; (8) Studio banner; (9) amber 'waiting for signature, expires <date>'; (10) Presentation front-page card + counter offer view (before/after per pillar, plain-English exclusion, premium, expiry, View letter/quote, 'This replaces the quote you signed on <date> because <reason>'), PDF the same. Explain-back sent; wait for 3.10.20 merge.

Tests: `tests/overview-studio31020.test.js`, `tests/browser/t-overview-studio31020.js` (walks every Presentation view two clicks deep). Old tests changed: `overview-studio3107` (B), browser 31010 (12), 3107 (B), 3102/3103 pins; golden-std FNA slice end marker + *Compared with what you have now* (golden file unchanged). Content standard Capital Legacy row: if any / no / no. Probe scripts (scratchpad, not in repo): `p20/probe.js`, `p20/bprobe.js`.

## (was) NEXT after the merge: Studio 3.10.20 (do NOT mix into 3.10.19)

Internal checks must never reach the Presentation or the PDF: the Presentation's Medical aid, will & short-term page prints the amber check "No Capital Legacy schedule found in the client's folder - request it from Capital Legacy" under the cards (`calc.legacyMissing`; the PDF's other page also prints it in the Note column, `ov-pdf.js` `lgm`). Sweep every Presentation page and the PDF for any check text; a test that no `check.run` message text appears in either.

## (was) Studio 3.10.19 BUILT (item u)

| Item | Where it is built |
|---|---|
| keys (contract ddd) | `clientText`, `clientTextApproved` on policy / investment / group / other items |
| shown only when approved | `calc.clientShown`, `clientWaiting`, `clientCovers` |
| drafting (answer 1 = B) | `ov-docs.js` `clienttext` SPEC, `clientFacts`, `cleanNote`, `cleanClientText`, `draftClientText`, `setClientDraft`; `ov-ui.js` `draftClientTexts` before every Save (max 15, no key: nothing) |
| edit unapproves (answer 2 = B) | `ov-ui.js` `clientBox` / `withClient` (cards `invCard0`, `groupCard0`, `otherCard0`; policies: `polClientList` under the policies table, never inside it: the locked golden), `data-ctext` input handler, `data-ctok` Approve |
| check | `ov-check.js` `client.text` (amber) |
| Presentation | `hcard` `say`, `inShortList` (policies, group, investments, retirement), other cards In short; counter-offer notes removed |
| PDF | `sayPDF`, policy page In short, other page Note column; counter-offer notes removed |

Versions: PAGE_VERSION 3.10.19, READER 3.10.18, tags `20261211d` (ov-schema, ov-calc, ov-check, ov-docs, ov-pdf, ov-ui, ov-present, overview.css, present.css). Tests: `tests/overview-studio31019.test.js` (7), `tests/browser/t-overview-studio31019.js` (12 checks). Old app: `git archive f1aea02 app | tar -x -C <scratch>/old31018`.

## (was) NEXT: Studio 3.10.19, item (u) (Paul's GO 11/12 14:37; QUEUED, do NOT build until the Fix Skills chat has my explain-back table and Paul approves; explain back right after 3.10.18 is posted)

My explain-back (posted 11 Dec with 3.10.18): optional `clientText` per policy / quote, drafted on Save from the cover's own figures and wording; amber on the Studio with an Approve tick; only approved text in the Presentation / PDF (unapproved: nothing, never the raw note); Studio keeps raw notes; every page that prints notes; contract revision ddd (+ reader if a reading drafts it); tests on an invented client with messy notes, fail on 3.10.18, plus a layout check.
QUESTIONS FOR PAUL (WR Skills Fixes 1 relays the answers; do NOT start (u) before both are answered): (1) ANSWERED 11 Dec: B, a Claude reading drafts `clientText` from the cover's notes and documents (facts only, nothing invented); so a new reader version and a reading prompt, and a paid reading per cover. (2) ANSWERED 11 Dec: B, any edit to an approved `clientText` turns it back to amber (unapproved); it reaches the Presentation / PDF only after Paul ticks Approve again. Both answered; build 3.10.19 (contract ddd) after 3.10.18's merge (done: PR 178) and post the commit for WR Skills Fixes 1's retest.

(u) Client-facing wording in the Presentation and the PDF: never raw notes, source tags, duplicates or internal checks; ONE short client-facing summary per cover, an optional key (e.g. `clientText`), written on Save; amber on the Studio until Paul approves it, only approved text reaches the Presentation / PDF; the Studio keeps the raw notes; the same for every Presentation page that prints notes; contract revision; tests on an invented client with messy notes.

After "merge": the release routine (PR, Tests on the exact head, squash with sha, resync, Publish deploy success, ZIP "WR Fact Find - Version 3.10.18.zip", FOR THE FIX SKILLS CHAT block naming filesync.js as shared with the Fact Find page).

## Rules that bite most often

- Goldens never change without Paul's word (rule 6); the BrightRock standard table likewise.
- New tests must fail on the old build (rule 8); layout changes need a layout test (rule 34).
- No client names or figures anywhere (rule 7). Never say "live" before the deploy step succeeds (rule 10).
- Merge only the exact commit the Tests run passed on (rule 2); a "no artifact" Publish failure gets a FRESH run.
- `folders-ui.js` is shared by all four pages: a change there is told to the Fix Skills chat (rule 13).
- No `startIn` anywhere in `folders-ui.js` (round 0.97 / 0.98 tests).


## Paul's QUOTE RULES (approved 12/12; standing: every release must keep them; relayed by WR Skills Fixes 1 after the 3.10.25 retest)

- Only an earlier-year FNA on file (e.g. a 2025 FNA): it shows as that year's FNA under Needs.
- An amended set of this review's quotes replacing an earlier set of the same review: only the newest set shows.
- A shortfall or reduced quote of an earlier year: never shown (History).
- A counter offer from before this review: history, never tied to a quote of this review.
- Newest documents win for schedules, group, investments, funds and other cover.

GUARD TEST BUILT (after the 3.10.25 merge and install, fingerprint e9634c583f8d13c0; tests only, no app change, no release): `tests/overview-quote-rules.test.js`, one invented client (Lena Voss), one test per rule (5); runs in `npm test`. Every release must keep it passing; a change to any of these rules only on Paul's word.
Observation (not built, freeze): `docs.applyInvestment` takes the document it is given, so an OLDER statement applied after a newer one would win; on Load only the newest statement per policy is ticked (`folders.newestOf`), so it is not reached today.


## 3.10.26 QUEUED, BUILDING (WR Skills Fixes 1, 12/12; a FAULT in 3.10.25 item 2 found on Paul's real Load; fix only this)

Brief (verbatim in substance): `classicReturns()` looks for the % on the SAME line as the policy number. In the real classic overview (PDF printed from Excel, and the .xlsx) the number sits on its own line in the name cell, then "DOC dd/mm/yyyy", sometimes a note line ("S14 TRANSFER FROM ..."), "Values as at", and the figures on a LATER line: "<date> R<gross> R<penalty> R<net> <return>% <aci>% R<premium>" or "... R<net> Awaiting from <provider> <aci>% R<premium>". The number may be printed with slashes (715307/665448/TFSA style) where the Studio has hyphens. FIX: for each item find the line with its number, take the block up to the next item's number line (at most 8 lines); in the first figures line take "Awaiting from <provider>" if present, else the FIRST % after the net value (the rate of return; the next % is the ACI). Same for the .xlsx (cells of the same row block). ALSO: when the policy folder name carries the same number as Astute, show it as the policy number, not "Astute account". TEST: a fixture shaped exactly like this (invented figures), 4 items, one Awaiting, one with a note line, slashes vs hyphens; must fail on 3.10.25. Version 3.10.26, goldens unchanged, READY FOR RETEST with the commit. Never merge.

- 3.10.26 BUILT: `docs.classicReturns` by blocks, `astuteNo` dropped when the folder / statement number equals it; tests `overview-studio31026` (6, all fail on 3.10.25); version 3.10.26, tags `20261212d`; records written. NEXT: browser suite, commit, push, READY FOR RETEST. Never merge.

- HOLD (WR Skills Fixes 1, 12/12, Paul wants all changes together): 3.10.26 work (`63741fb`) stays on the branch; NO READY FOR RETEST; start nothing else until one brief arrives with more items (another client audit, Paul's counter offer layout). The quote-rules guard test (tests only) may carry on (built, `3337154`).
- Browser suite on `63741fb` (3.10.26, on HOLD): 4,241 checks passed, 0 scripts failed.

## 3.10.26 ONE BRIEF (WR Skills Fixes 1, Paul's GO 12/12 18:45; freeze: wrong or missing data on two real clients; HOLD lifted)

Keep the rates-of-return work and add: (1) RATES OF RETURN + READING RULE: every document, above all the classic overview (Excel and PDF), is read whole first and understood by blocks (which block is which policy / investment, where its figures sit, often several lines below the name or number), then the figure is taken from the right block; never search one line; numbers compared without punctuation (slashes = hyphens). (2) SIGNED QUOTE AND COUNTER OFFER, any insurer: TWO quotes in full, one under the other, nothing greyed: TOP = the original quote the client signed, status Signed, View quote opens the client's SIGNED copy (Quotes (Accepted) or a "- signed" file), no View letter; BELOW = the counter offer quote with its own CP, status waiting for the client's signature (Signed once a signed copy exists), View quote opens the counter offer quote, View letter opens the insurer's counter offer letter. Counter offer still the live one for totals; the signed quote kept in full for the record. (3) BRIGHTROCK E-MAIL (.msg in Comparative Quotes/<year>): for EVERY BrightRock quote take the death-related income portion from the e-mail line holding THAT quote's CP number, any wording and spacing ("( HH WOL Value = R... pm)", "(HH WOL Value = ...)", "Value of HH WOL = ...", "HH WOL value R..."); the e-mail holds the whole thread: never a figure from another CP's line; looked for there first, before the classic overview. A real FNA line with "( HH" (space after the bracket) was missed. (4) CAPITAL LEGACY: a will folder "CL Will - <PN number>" is Capital Legacy (CL = Capital Legacy), like "Capital Legacy - <PN number>". A Capital Legacy "Welcome Letter" IS the plan schedule: product, plan number, monthly premium, plan value, benefits and commencement date into the one Will & legacy protection plan row. Its PDF text is in a private font code (each character at U+F000 + its ASCII code): decode (subtract 0xF000); the same for any PDF whose text comes out in that range. A change form is not a schedule. TESTS: fixtures shaped like the real cases (invented): classic overview with the % lines below the number and an Awaiting line; a signed quote + counter offer quote + letter; a thread e-mail with three CP lines in three wordings incl. "( HH" plus older CP lines; a "CL Will - PN..." folder with a private-font Welcome Letter. Each fails on 3.10.25. Goldens unchanged. READY FOR RETEST with the commit. Never merge.

- ONE BRIEF BUILT (12/12): item 1 = `63741fb`; item 2 `docs.signedCopies` on Load (signed copy by CP in "Quotes (Accepted)" or a "signed" name -> `signedFile`, contract revision ggg, to be approved), `cardOf` renders `.signedpair` (signed quote full card on top, badge "Signed", View quote = signed copy, no View letter; the counter offer full card below), `calc.counterBadge` "Counter offer signed" once its own signed copy exists; item 3 `docs.brEmailLines` per-CP segments, four wordings, `applyBrEmail` beats the classic overview's figure (never a typed one); item 4 `folders.parsePolicyFolder` "CL Will - PN..", `newestOf` drops change forms / prefers the CL Welcome Letter, `docs.puaDecode` + `docs.clPlanFromText`, `classify` clWelcome, `view.pdfText` decodes, `intakeOne` reads the letter locally. Tests: `overview-studio31026` 14 (all fail on 3.10.25), browser `t-overview-studio31026` (fails on 3.10.25); `overview-studio31022` "Paul typed" now via `store.setPath`. Unit 1,977/0.
- Decision to flag in READY FOR RETEST: the Presentation and the PDF still show the client only the live counter offer (3.10.21 rule); the two full cards are the Studio.
- Browser suite on `0e1eb73`: 4,237 passed, 2 scripts failed: round120 (it pinned the 3.10.21 badges: now Signed / Counter offer signed, as the brief says, its letter has a signed copy) and round150 (a Capital Legacy PDF in plain text was sent to Claude as text: now only a private-font PDF is). Both fixed; `t-overview-studio31026` added to run.sh; suite re-run.
- WR Skills Fixes 1's early check of `0e1eb73` (Paul's real documents): e-mail PASS; fixed (A) .xlsx rate = the cell right after the net value, E-notation fractions x100 to 2 decimals; (B) "Awaiting from" anywhere in the block wins (provider from the next line), PDF rate only the % directly after the net value with the ACI after it; (C) the CL Welcome Letter's table (Product Name | Monthly Premium | Plan Value; Commencement Date yyyy-mm-dd; "Your total premium of R..."), U+F099 = TM, stripped. 3 tests added (fail on `0e1eb73` and 3.10.25). Unit 1,980/0.
- WR Skills Fixes 1's re-run of `78c2c73`: xlsx 5/5 PASS, e-mail PASS; fixed (B2) the split "Awaiting from" provider from the line starting with the values-as-at date (never DOC / figures), else "Awaiting from provider"; (C2) the CL table's row whose premium is a rand amount. 2 tests (fail on `78c2c73`). Unit 1,982/0.
- Browser suite on `e74dc6e`: 4,248 checks passed, 0 scripts failed; goldens untouched. READY FOR RETEST sent.
- WR Skills Fixes 1: RETEST 3.10.26 PASSED on `6846ef8` (app `e74dc6e`): 1,982/0, both goldens, 6 overviews identical to 3.10.25, the readers on Paul's real documents right, two full cards; contract ggg (`signedFile`) APPROVED. Waiting for Paul's own typed "merge".
- RELEASED Studio 3.10.26 on Paul's own typed "merge": PR 186, squash `605d928`, Tests run 49003944884 on `489bd95`, Publish run 49004030694 deploy success; ZIP sent; FOR THE FIX SKILLS CHAT block sent. FREEZE still in force; build nothing until WR Skills Fixes 1 sends a WRONG-data fix.
- WR Skills Fixes 1: 3.10.26 INSTALLED on Paul's laptop (backup of 3.10.25 first; 85 files, fingerprint `64af7ad55a9dd684` = the merge's app folder; live site shows 3.10.26). Next on its side: Paul loads and saves two real clients; it reports WRONG data only. Nothing to build.

## 3.10.27 (WR Skills Fixes 1's post-install audit of 3.10.26, 12/12; freeze fix)
- Fault: Load read the CL Welcome Letter with `pdfText` (flat), so `clPlanFromText` missed the table; its early check had used `pdfLines`. Fix: `intakeOne` reads it with `pdfLines` (array joined, decoded); `clPlanFromText` takes a benefit only from a table row (`benName`). Tests: 2 unit (fail on 3.10.26), browser `t-overview-studio31027` drives `OV.app.ingest` with `wrTarget` = the legacy row (fails on 3.10.26). Version 3.10.27, js tags `20261212e`, CSS stays `20261212d`. Unit 1,984/0.
- Browser suite on `c7bcd11`: 4,255 checks passed, 0 scripts failed; goldens untouched. READY FOR RETEST sent.
