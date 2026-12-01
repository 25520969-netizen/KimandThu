# Bug Report: dating-app Milestone 1 (pure date services and local storage)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 3a70328 (plus uncommitted M1 changes)
- **Scope:** Milestone 1 of `docs/plans/2026-12-01-dating-app.md` (Tasks 1.1–1.4): the files listed in `docs/room/out/13-coder.md` and their direct callers (none yet outside tests; `index.html` and `sw.js` only load or precache them). Design checks mapped to M1: UI-5, UI-7, UI-11, UI-13, UI-16, UI-20 (logic parts).
- **Summary:** Critical 0 · High 0 · Medium 1 · Low 6

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh` | exit 0; `258 passed, 0 failed` |
| `git diff --stat` and `git diff src/utils/vi_format.js sw.js tests/run_tests.js index.html` | only the planned edits: 3 formatters, 4 SHELL_FILES entries + CACHE_VERSION 7.2, 4 SOURCE_FILES + 4 TEST_FILES, 4 new script tags and the 7.1 → 7.2 bump |
| `grep -rn 'v=7\.1' index.html sw.js` | no output (nothing left on 7.1) |
| Python comparison of spec §5 items 1–36 against `DATE_IDEA_SEED` (title, note, budget, id) | 36 vs 36; only difference is item 36's note, which the plan (Task 1.1) requires |
| Scratch jsc script loading the 6 real source files (`jsc <scratch>/repro.js`) | exit 0; outputs quoted per finding below; script deleted afterwards |

Static analysis covered: `src/services/date_ideas_seed.js`, `src/services/date_ideas.js`, `src/services/date_plans.js`, `src/adapters/dates_store.js`, the diff of `src/utils/vi_format.js`, `tests/run_tests.js`, `sw.js`, `index.html`, and the four new test files plus the `test_vi_format.js` additions.

## Findings

### [BUG-01] Corrupt tombstone lists are silently overwritten without a backup
- **Severity:** Medium
- **Category:** Error handling
- **Confidence:** Confirmed
- **Location:** `src/adapters/dates_store.js:L97-L111` (`loadDeletedIds`, `saveDeletedIds`)
- **Evidence:**
  ```js
  function loadDeletedIds(kind) {
    const raw = readRaw(deletedKey(kind));
    if (!raw) return [];
    try { ... } catch (err) {
      return [];            // raw string is not remembered in `unreadable`
    }
  }
  ```
  Scratch run with `journey_deleted_date_plan_ids = '["plan-1",'`:
  ```
  loadDeleted corrupt => []
  after save keys => {"journey_deleted_date_plan_ids":"[\"plan-2\"]"}
  ```
- **Reproduction:** fake storage from the plan's Task 1.4 test; set the tombstone key to invalid JSON; `loadDeletedIds("plan")`, then `saveDeletedIds("plan", ["plan-2"])`; no `journey_deleted_date_plan_ids_unreadable` key is written.
- **Expected vs actual:** expected, per the plan's Review focus 4 ("unreadable localStorage is backed up before it is overwritten"): the raw string is copied to `<key>_unreadable` before the save. Actual: the corrupt string is dropped and overwritten, and the caller gets no `error` signal (the function returns a bare array).
- **Root cause & impact:** only `loadList` records unreadable data; the tombstone path catches and discards it. The plan's Task 1.4 interface describes the backup only for the `{items, error}` loads, so the plan does not cover tombstones. Impact: the tombstone ids are lost for good. Once M4 sync lands, those tombstones are what stops deleted plans or ideas from coming back from the other phone or the sheet (Review focus 1, "tombstones block resurrection").
- **Fix hint (optional, one line):** have the tombstone load use the same remember-and-backup path as `loadList`.
- Route: triage — S:n F:n I:n P:y X:y R:n C:n

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/services/date_ideas.js:L150-L152` (`hiddenIdeaList`) | Not "in seed order" as the interface says when a hidden seed is also a favourite: it inherits `buildIdeaList`'s favourites-first order. Scratch: hide seed-005 and seed-002, favourite seed-005 → `["seed-005","seed-002"]`. The existing test (`test_date_ideas.js:133`) has only one hidden idea, so it cannot catch this. |
| BUG-L2 | `src/services/date_plans.js:L183-L193` (`planStartMs`, `nextHomeDatePlan`); `:L128-L131` (`planBucket`) | A planned record with a missing or malformed `date` counts as "upcoming" (`undefined < todayIso` is false), and `nextHomeDatePlan` then throws. Scratch: `nextHome no date => THROWS TypeError: null is not an object (evaluating 'd[1]')`. Not reachable through `createDatePlan`, but the store accepts any object with an id (by design), so it is reachable from stored data, and from synced data once M4 lands. The home card renders on Moments (Task 3.5). |
| BUG-L3 | `src/services/date_plans.js:L112-L118` (`toggleChecklistItem`) | Throws on a plan record without a `checklist` array. Scratch: `THROWS TypeError: undefined is not an object (evaluating 'p.checklist[index]')`. `planChecklistProgress` handles the same case with `|| []`. Same reachability as L2. |
| BUG-L4 | `src/adapters/dates_store.js:L70-L91` (`backupUnreadable`, `saveValue`) | The backup depends on an earlier `load*` on the same store instance. A save with no load first, or from a second store instance, overwrites corrupt data with no backup. Scratch: `{"journey_date_plans_v1":"{corrupt"}` + `savePlans([])` → `{"journey_date_plans_v1":"[]"}`. This follows the plan's wording ("remembers the raw string"), so it is a design risk for M2/M4 callers, not a deviation. |
| BUG-L5 | `src/services/date_ideas.js:L21-L23`, `src/services/date_plans.js:L24-L26` (`clampText`) | `.slice(0, max)` counts UTF-16 units, so it can split a surrogate pair. Scratch: 79 × "a" + an emoji → length 80 and last unit `d83d` (a lone surrogate), which would be stored and synced. |
| BUG-L6 | `src/services/date_ideas.js:L77-L79` (`setIdeaFavorite`); `src/services/date_plans.js:L223-L229` (`planPrefillFromPlace`) | `setIdeaFavorite([], "seed-999", true, 1)` makes an orphan state record for an id that is not in the seed. `planPrefillFromPlace({id:"p"})` gives title `"Hẹn ở undefined"`. Both are edge inputs that the M1 callers do not produce. |

## Test gaps
- No test for a corrupt tombstone key (`loadDeletedIds` / `saveDeletedIds`): `tests/unit/adapters/test_dates_store.js`.
- No `hiddenIdeaList` test with two or more hidden seeds where one is a favourite: `tests/unit/services/test_date_ideas.js`.
- No test feeding malformed stored plans (missing `date` or `checklist`) to the selectors: `tests/unit/services/test_date_plans.js`.

## Design checks (M1 logic parts)
- UI-11: confirmed. 36 ideas, counts 8/8/7/7/6, wording matches spec §5 apart from the item 36 note that the plan requires (Python comparison above). The test runs pass.
- UI-5, UI-7, UI-13, UI-16, UI-20 (logic): `date_plans.js` and `date_ideas.js` follow the plan's interfaces. The matching tests (`test_date_plans.js:105-158, 175-191`; `test_date_ideas.js:136-171`) are part of the 258 passing tests. The UI parts belong to M2/M3.

## Not verified
- Task 1.4 Browser check (no console error at load, `DATE_IDEA_SEED.length === 36` and `typeof createDatesStore === "function"` in the console, EFS): not run, because I have no browser tool.
- The coder's expect-FAIL (red) runs: not re-run (they are historical; see the plan's Deviations).
- The tests ran on jsc only (no Node on this machine); a browser engine was not exercised.
