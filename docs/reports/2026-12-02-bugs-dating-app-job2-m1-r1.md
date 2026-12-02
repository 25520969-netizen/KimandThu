# Bug Report: dating-app-job2, Milestone 1 (Lịch tháng trong Hẹn hò)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 076c98e + uncommitted M1 working tree (branch `dev-room/dating-app`)
- **Scope:** Milestone 1 of `docs/plans/2026-12-02-dating-app-job2.md` (Tasks 1.1-1.5): the coder's changed files listed in `docs/room/out/05-coder.md` and their direct callers in `app.js` and `src/ui/dates_controller.js`
- **Summary:** Critical 0 · High 0 · Medium 1 · Low 3

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `422 passed, 0 failed`, `exit=0` (matches the coder's claim) |
| `git diff tests/ \| grep -E '^-[^-]'` | 6 removed lines: the `run_tests.js:46` trailing-comma line, the three allowed stricter additions (`REQUIRED_ICONS`, `NEW_CSS`, emoji sources) and E1 (title + count). Each is re-added in a stricter form. No test was weakened or skipped |
| Scratch probe run with the `jsc` binary on a copy of the runner (test list = `test_journey_app.js` + probe), scratch folder deleted afterwards | `31 passed, 0 failed`. Probe output quoted in BUG-01 and used for the edge-case checks below |
| CSS custom properties used in `calendar.css` / `dates.css` checked against `src/styles/tokens.css` | all defined (`tokens.css:39, 41, 42` hold the multi-token lines) |
| Not executed: Browser check of Task 1.5 | no browser tool in this session |
| Not executed: lint / type check | the project has none |

Static analysis covered: `src/services/calendar_month.js`, the `milestones.js` diff, `src/ui/calendar_templates.js`, `src/ui/calendar_controller.js`, `src/styles/calendar.css`, diffs of `src/ui/dates_controller.js`, `src/ui/route.js`, `src/ui/icons.js`, `src/styles/dates.css`, `index.html`, `sw.js`, `app.js`. Callers read: `app.js` `applyAuthMode`, `initDates`, `deleteMemory`, `saveEditedMemory`, `undoMemoryDelete`, `mergeMemories`, `applyPulledData`, `syncFromBackend`, the settings save handler, `openMemoryDetail`; `dates_controller.js` `selectTab`, `syncTabUi`, `render`, `refresh`, `onViewClick`, `runAction`, `runPlanAction`, `openPlanSheet`, `commitPlans`.

Edge cases checked with no defect found (scratch probe output): memories with `date` `null` or missing are skipped; a plan with a numeric `date` is skipped; a plan with `time: null` sorts first; `loveMilestonesInRange("2024-02-29T10:00:00", …)` puts the 1st anniversary on `2025-03-01` (the `anniversaryDay` overflow rule, D6); a range starting on the start day has no "year 0" entry; the 100-day milestone agrees with `daysTogether` (`2025-07-11`, 100); `shiftMonth(-1)` then `moveSelection(-1)` crosses into October; `selectDay("2026-02-30")` is refused; the agenda drops a malformed time (`"2x:15"`). Memory dates are stored as local strings (`app.js:653`, `datetime-local` input at `index.html:230`; backend `formatMemoryDate_` writes GMT+7 local text), so `slice(0, 10)` in `collectCalendarEntries` gives the right day.

## Findings

### [BUG-01] Lịch keeps showing deleted or moved Moments (and old love milestones): it is not re-rendered when memories or the start date change
- **Severity:** Medium
- **Category:** Logic (stale state)
- **Confidence:** Confirmed
- **Location:** `src/ui/calendar_controller.js:100-120` (`render`, `refresh`: the only re-render paths); `app.js:1546-1570` (`deleteMemory`), `app.js:729-737` (`saveEditedMemory`), `app.js:1587-1594` (`undoMemoryDelete`), `app.js:3358-3368` (`mergeMemories`), `app.js:1100-1116` (settings save, `config.startDate`)
- **Evidence:** the calendar is re-rendered only by its own clicks/keys, by `DatesController.render` (`dates_controller.js:466`, tab switch / plan commits) and by `applyAuthMode` (`app.js:608`). None of the memory or settings paths call it:
  ```
  P1 (mergeMemories([], ["m1"]) with spy calendar/dates):
  P1 memories after: [] calendar/dates calls: []
  P4 (await deleteMemory("m1"); saveEditedMemory("m2", { date: "2026-12-25T10:00" })):
  P4 memories: ["m2@2026-12-25T10:00"] calls: []
  ```
- **Reproduction:** scratch probe in `jsc` (real `app.js` loaded as in `tests/unit/app/test_journey_app.js:3-8`, `calendar` and `dates` replaced by spies, `confirmSheet` stubbed to resolve `true`). In the browser (not run): Hẹn hò → Lịch → tap a Moment row in the agenda → detail sheet "…" → Xóa → confirm. The detail sheet closes onto Lịch, which still lists the Moment and its ring mark.
- **Expected vs actual:** expected: after a Moment is deleted, restored by undo, edited to another day, or removed/added by a pull, and after the love start date is changed in Cài đặt, the visible Lịch month and agenda match the data (C2). Actual: Lịch keeps the old rows and marks until the user changes tab, month or day. Tapping the stale row does nothing, because `openMemory` (`calendar_controller.js:183-186`) finds no memory and returns silently.
- **Root cause & impact:** M1 made the calendar read app-owned data (`app.memories`, `app.config.startDate`), but only the `DatesController` and auth paths notify it. The plan's Task 1.5 wiring only covers `applyAuthMode`. Delete-from-agenda is a main C2 flow (the agenda opens the Moment detail, and the detail sheet offers Xóa and Sửa), so users see a Moment they just deleted, with a dead row. No stored data is affected.
- **Fix hint (optional, one line):** call `this.calendar.refresh()` wherever `app.js` changes `memories` or `config.startDate` (or after `renderTimeline`).
- Route: triage — S:n F:n I:n P:y X:n R:n C:n

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/calendar_controller.js:20-21, 106-114` | `selectedIso`/`monthKey` are set once in the constructor. If the app stays open past midnight, Lịch still selects yesterday: the ring moves to the new today, but "Hôm nay" and the selection stay on the old day. Likely, not reproduced. |
| BUG-L2 | `src/ui/dates_controller.js:992` (`afterPlanSaved`, calendar early return) | A plan saved from Lịch whose date the user changed in the sheet to another day or month leaves Lịch on the old selected day, so nothing visible confirms where the plan went (only the toast). Possible UX gap; the plan does not ask for the selection to follow the saved date. |
| BUG-L3 | `src/ui/calendar_controller.js:108-115, 130-143` (`focusMemo`/`restoreFocus` cover `#cal-month` only) | `#cal-agenda` is fully replaced on every render. When the focused element is an agenda button (for example "Lên kế hoạch hẹn" after its sheet closes and `commitPlans` → `refresh` re-renders), focus falls back to `<body>`. Possible, not reproduced (needs a browser). |

## Test gaps
- No test covers the DOM paths of `CalendarController` (`render`, `bindDom`, `onClick`, `onKeydown`, `focusMemo`/`restoreFocus`). The coder states this in `docs/room/out/05-coder.md:37`. Arrow-key movement and focus retention are tested only by the (unrun) Browser check. Files: `src/ui/calendar_controller.js`, `tests/unit/ui/test_calendar_controller.js`.
- No test checks that Lịch re-renders after memory or start-date changes (BUG-01).

## Not verified
- Task 1.5 Browser check: not run (no browser tool). This includes the 4-segment fit at 320-430 px (`scrollWidth <= clientWidth`), the real click/keyboard behaviour, NHS/EFS, and the guest `#dates/calendar` flow.
- Expect-FAIL (red) steps of Tasks 1.2-1.5: the coder says it did not run them separately (`05-coder.md:8`), and they cannot be re-checked after the fact.
