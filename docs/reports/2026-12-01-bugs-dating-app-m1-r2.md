# Bug Report: dating-app Milestone 1, recheck (round 2)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 3a70328 (plus uncommitted M1 changes)
- **Scope:** recheck of Milestone 1 of `docs/plans/2026-12-01-dating-app.md` after the fix for BUG-01 (triage `docs/reports/2026-12-01-triage-dating-app-m1-t2.md`). Changed files per `docs/room/out/16-coder.md`: `src/adapters/dates_store.js`, `tests/unit/adapters/test_dates_store.js`. Direct callers of the store: none outside tests yet (`index.html` and `sw.js` only load and precache it).
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 6 (carried over, unchanged)

## Fixed since last report
- **BUG-01** (corrupt tombstone lists overwritten without a backup): Confirmed fixed. `src/adapters/dates_store.js:L107-L111` now calls `unreadable.set(key, String(raw))` for invalid JSON or a non-array, and `unreadable.delete(key)` for a valid array, the same as `loadList` (`:L62-L66`). The return type `string[]`, the filter and dedupe, `saveValue`, `backupUnreadable` and the exports are unchanged, as the triage required.

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh; echo "exit=$?"` | `exit=0`; `260 passed, 0 failed` (r1 had 258; +2 new store tests) |
| `ls -lT` on all M1 source and test files | only `src/adapters/dates_store.js` (05:09:43) and `tests/unit/adapters/test_dates_store.js` (05:09:40) changed after the r1 report (05:08:17); every other M1 file is older than r1 |
| `grep -c 'v=7\.1' index.html sw.js`; `grep -c 'CACHE_VERSION = "7.2"' sw.js` | `0`, `0`; `1` |
| Scratch jsc script loading the real `dates_store.js` (`/System/Library/.../jsc repro.js`) | exit 0. Corrupt plan tombstones → load `[]`, save `true`, backup `["plan-1",` written; a second corrupt cycle keeps the first backup; corrupt then externally repaired key → reload `["i1"]`, save writes no stale backup; corrupt plan tombstones do not affect the idea tombstone key or the plans key; a throwing `setItem` returns `false` and leaves the corrupt value in place; a valid array with non-strings filters to `["a"]` and writes no backup |
| Red check: scratch copy of `dates_store.js` with the two fix lines (108, 111) removed, same scenario | `without fix backup = undefined`, so the new test at `test_dates_store.js:78-87` would fail without the fix (not tautological) |

Scratch files were deleted afterwards.

Static review: `src/adapters/dates_store.js` (whole file) and `tests/unit/adapters/test_dates_store.js` (whole file). The two new tests (`:78-87`, `:89-97`) match the triage instruction: plan key with `'["plan-1",'`, idea key with `'{"a":1}'`, backup checked after the save, reload checked. No existing test was changed (the r1-era tests at `:11-76`, `:99-110` match what r1 reviewed).

## Findings
None open at Critical, High or Medium.

## Low-severity items
Still open; carried over unchanged from `docs/reports/2026-12-01-bugs-dating-app-m1-r1.md` (they were not sent for fixing, and their files have not changed since r1, per the `ls -lT` row above).

| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/services/date_ideas.js` (`hiddenIdeaList`) | Not in seed order when a hidden seed is also a favourite (inherits favourites-first order). |
| BUG-L2 | `src/services/date_plans.js` (`planBucket`, `planStartMs`, `nextHomeDatePlan`) | A planned record with a missing or malformed `date` counts as upcoming, and `nextHomeDatePlan` throws on it. Reachable from stored or (M4) synced data. |
| BUG-L3 | `src/services/date_plans.js` (`toggleChecklistItem`) | Throws on a plan record without a `checklist` array. |
| BUG-L4 | `src/adapters/dates_store.js:L70-L91` (`backupUnreadable`, `saveValue`) | The backup depends on an earlier load on the same store instance; a save with no prior load overwrites corrupt data with no backup. Applies to tombstones too now. Design risk for M2/M4 callers, follows the plan's wording. |
| BUG-L5 | `src/services/date_ideas.js`, `src/services/date_plans.js` (`clampText`) | `.slice(0, max)` can split a UTF-16 surrogate pair. |
| BUG-L6 | `src/services/date_ideas.js` (`setIdeaFavorite`); `src/services/date_plans.js` (`planPrefillFromPlace`) | Orphan seed state for an unknown seed id; `"Hẹn ở undefined"` for a place without a name. |

## Test gaps
- The r1 gap for corrupt tombstones is now covered (`test_dates_store.js:78-97`).
- Still open: no `hiddenIdeaList` test with two or more hidden seeds where one is a favourite; no test feeding malformed stored plans (missing `date` or `checklist`) to the selectors.

## Design checks (M1 logic parts)
- UI-5, UI-7, UI-11, UI-13, UI-16, UI-20: the files they depend on (`date_ideas_seed.js`, `date_ideas.js`, `date_plans.js`, `vi_format.js`) have not changed since r1, where they were checked; their tests are among the 260 passing tests.

## Not verified
- Task 1.4 Browser check (no console error at load, `DATE_IDEA_SEED.length === 36`, `typeof createDatesStore === "function"`, EFS): not run, no browser tool.
- Low items L1–L6 were not re-run by script in this round; they are carried over based on the unchanged file times.
- Tests ran on jsc only (no Node on this machine).
