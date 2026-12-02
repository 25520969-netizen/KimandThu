# Bug Report: dating-app-job2, Milestone 1 (Lịch tháng trong Hẹn hò), recheck r2

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 076c98e + uncommitted M1 working tree (branch `dev-room/dating-app`)
- **Scope:** recheck of Milestone 1 after the BUG-01 fix: the coder's changed files in `docs/room/out/08-coder.md` (`app.js`, `tests/unit/ui/test_static_assets.js`, the plan's `## Deviations`), the callers of `renderTimeline` in `app.js`, and `src/ui/calendar_controller.js` (`refresh`, `render`, `isVisible`, focus handling)
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 3

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `424 passed, 0 failed`, `exit=0` (matches the coder's claim; 422 + the 2 new BUG-01 tests) |
| `git diff -- tests/ \| grep -E '^-[^-]'` | the same 6 removed lines as listed in r1 (the `run_tests.js` trailing comma, the three allowed stricter additions, the two E1 lines). No new removed line |
| Scratch probe in `jsc`: copy of the runner, test list = `test_journey_app.js` + probe appended in one file (real `app.js` loaded as in `tests/unit/app/test_journey_app.js:3-8`, `calendar` replaced by a spy). Scratch folder deleted afterwards | `33 passed, 0 failed`. Output: `empty: ["refresh"]`, `nonempty: ["refresh"]`, `commit: ["refresh"] 0`, `undo: ["refresh"]`, `nocal ok`, `merge: ["refresh"] 0` |
| Not executed: browser check (agenda delete, then Lịch) | no browser tool in this session |
| Not executed: lint / type check | the project has none |

Static reading: `app.js:1467-1475` (`renderTimeline`: `if (this.calendar) this.calendar.refresh();` after `renderOnThisDay()`, before the empty early return); `app.js:1110-1117` (settings save: refresh after `updateCounter()`, before `settingsModal.close()`); `renderTimeline` callers at `app.js:194, 605, 740, 1569, 1580, 1595, 1703, 3173, 3292, 3322, 3370, 3452`. That covers `deleteMemory` (`:1569`), `commitMemoryDelete` (`:1580`), `undoMemoryDelete` (`:1595`), `afterMemorySaved` (`:740`, edit and new save) and `mergeMemories` (`:3370`). The call at `:194` runs in the constructor before `initDates` builds the calendar; the `if (this.calendar)` guard covers it (probe `nocal ok`). `refresh()` only renders when `isVisible()` holds (`calendar_controller.js:118-120`, `:94-97`), and `render()` locks for guests (`:101`). The `applyAuthMode` static test still passes. The deviation line is logged at `docs/plans/2026-12-02-dating-app-job2.md:572`.

## Fixed since last report
- **BUG-01**: confirmed fixed. Every memory-changing path that ends in `renderTimeline` now calls `calendar.refresh()` (probe output above), and the settings save calls it after the start date changes (`app.js:1115`). Two new static tests guard both spots (end of `tests/unit/ui/test_static_assets.js`, "Lịch BUG-01: …"), and both pass in the 424 run.

## Findings
None open at Critical, High or Medium.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/calendar_controller.js:20-21` | Still open from r1. `selectedIso`/`monthKey` are set only in the constructor, so an app left open past midnight keeps yesterday selected. Likely, not reproduced. |
| BUG-L2 | `src/ui/dates_controller.js` `afterPlanSaved` (calendar early return) | Still open from r1. A plan saved from Lịch with its date moved to another day leaves Lịch on the old day. Possible UX gap, not asked for by the plan. |
| BUG-L3 | `src/ui/calendar_controller.js:126-139` (`focusMemo`/`restoreFocus` cover `#cal-month` only); now also `app.js:3173` | Still open from r1, and it may now happen more often. `#cal-agenda` is replaced on every render, so focus on an agenda button falls back to `<body>`. Since the fix, `renderTimeline` also refreshes Lịch, and `app.js:3173` calls `renderTimeline()` with no condition at the end of the pending-flush path. So a background sync can re-render a visible Lịch and drop agenda focus. Possible, not reproduced (needs a browser). |

## Test gaps
- No test covers the DOM paths of `CalendarController` (`render`, `bindDom`, `onClick`, `onKeydown`, focus memo). This is unchanged from r1.
- The BUG-01 tests are static source checks. They do not run `renderTimeline` or the settings handler. The probe above covered the behaviour once, but nothing permanent does.

## Not verified
- Task 1.5 browser check and the browser flow of the BUG-01 fix (agenda → detail → Xóa → Lịch updates): not run (no browser tool).
- Settings save path: checked only by reading the code and by the static test, not by running it (it needs DOM inputs).
