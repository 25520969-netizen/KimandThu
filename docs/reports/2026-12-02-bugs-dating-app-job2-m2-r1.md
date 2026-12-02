# Bug Report: dating-app-job2, Milestone 2 (Ngày đặc biệt và thẻ nhắc), r1

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 98b09d1 + uncommitted M2 working tree (branch `dev-room/dating-app`)
- **Scope:** Milestone 2 of `docs/plans/2026-12-02-dating-app-job2.md` (Tasks 2.1-2.4): the changed files listed in `docs/room/out/10-coder.md` (`src/services/special_days.js`, `src/adapters/dates_store.js`, `src/ui/calendar_templates.js`, `src/styles/calendar.css`, `src/ui/calendar_controller.js`, `index.html`, `sw.js`, the test files) and their direct callers (`app.js` `initDates`, `applyAuthMode`, `renderTimeline`, settings save, `showToast`; `src/ui/dates_controller.js` `onViewClick`/`runAction`/`runPlanAction`, FAB delegation, `bindHomeCard`; `src/ui/app_shell.js` `bindSheets`/`requestClose`; `confirm_sheet.js`, `action_menu.js`, `undo_queue.js`)
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 4

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `459 passed, 0 failed`, `exit=0` (matches the coder's claim) |
| `sh scripts/test.sh` (full output saved to scratch), `grep -c FAIL` | `0` FAIL lines |
| `git diff -- tests/ \| grep -E '^-[^-]'` | 4 removed lines, all in the Task 1.3 FAB test of this job: label `"Lên kế hoạch hẹn"` → `"Thêm ngày đặc biệt"` (allowed by the plan) and `fabAction().run()` → `planOnSelectedDay()` (logged in the plan's Deviations). No baseline test removed or weakened |
| `grep -rn "v=7\.6\|\"7\.6\"" index.html sw.js app.js src` | no match; `grep -c "v=7.7" index.html` → 47 |
| `grep -rn "Xoá\|Huỷ"` over the new/changed M2 sources and `index.html` | no match |
| Scratch probe run with the `jsc` binary from `scripts/test.sh` (loads every `SOURCE_FILES` entry of `tests/run_tests.js`, then probes P1-P9 with a fake localStorage and fake undo timers); scratch folder deleted afterwards | exit 0; output quoted in the Low table and below |
| Not executed: Task 2.4 Browser check and all DOM paths (sheet, menu, delete confirm, focus, home cards) | no browser tool in this session |
| Not executed: lint / type check | the project has none |

Probe output (verbatim):
```
P1 daysError=true saved=true count=1 backup={bad
P2 undo returned=true inMemory=0 stored=[] tomb=null pendingTasks=0
P3 [1,7,"2026-12-22","2026-12-22"]
P4 {"record":null,"missing":[]}
P5 [["f","2027-02-28",2]] [["n","2027-01-01",7]] [["f","2028-02-29",0]]
P6 ["2026-12-30","2027-12-30"]
P7 {"iso":"2027-04-02","years":2,"daysLeft":0}
P8 60
P9 1
```

Edge cases checked with no defect found: Feb 29 yearly day → `2027-02-28` reminder in a common year and `2028-02-29` in a leap year (P5); a reminder across the year end (`2026-12-25` → `2027-01-01`, 7 days, P5); a multi-year range gives one occurrence per year, never before the original date (P6); the love-anniversary card on the anniversary day itself gives `daysLeft: 0` (P7); editing an id that no longer exists saves nothing (P4). Click delegation: the DatesController view handler sees `day-*` actions, finds no plan and returns (`dates_controller.js:589-630`); the home card sits in the hero, outside `timelineContainer` and `onThisDayCard`, so the `.otd-row` memory handler (`app.js:1516-1531`) never sees it. `confirmSheet`, `actionMenu.open` item shape and `showToast(message, duration, action)` match their definitions (`confirm_sheet.js:13`, `action_menu.js:4`, `app.js:817-838`). All icons used exist in `src/ui/icons.js`. Script order in `index.html` and `tests/run_tests.js` puts `special_days.js` after `calendar_month.js` and before the templates and controller. `body.is-guest .couple-only { display: none !important; }` (`base.css:103`) hides `#special-day-home` for guests in addition to `homeReminders()` returning `[]`.

## Findings

None at Critical, High or Medium.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/calendar_controller.js:71-77` (`commitDays`), `:236-241` (`renderDays`) | Confirmed (P1). When `journey_special_days_v1` is unreadable (`daysError: true`), saving a new day succeeds (the raw data is backed up to `_unreadable`), but `daysError` is never cleared, so `renderDays` keeps showing "Không tải được ngày đặc biệt. Thử lại nhé." right after the "Đã lưu ngày đặc biệt" toast, until the user taps Thử lại. No data loss. Hint: clear `daysError` after a successful save. |
| BUG-L2 | `src/ui/calendar_controller.js:124-129` (`undoDayDelete`) | Confirmed (P2, with `setItem` forced to throw). The return value of `commitDays` is ignored: when the restore save fails, `undoDayDelete` still returns `true`, the undo entry is already cancelled, and the day is gone from memory and storage with no tombstone and no failure toast. This needs a localStorage write failure at the moment of undo, right after a successful save of a larger list, so it is unlikely. Plan Task 2.3 says `commitDays` "on failure keep state and return false". |
| BUG-L3 | `src/services/special_days.js:43-47` (`normalizeRemind`), `:51-55` (date) | Confirmed (P3). The normalizer accepts more than the plan's rule: `remindDays: true` → `1` and `"0x7"` → `7` (plan: "from a number or a non-empty numeric string"); a date is cut to 10 characters before `parseIsoDate`, so `"2026-12-22T10:00"` is kept as `"2026-12-22"` (plan: "kept only when `parseIsoDate` accepts it"). The form only sends select values and `type="date"` strings, so there is no user-visible impact in M2. It may matter when M3 feeds pulled records through it. |
| BUG-L4 | `src/services/special_days.js:174` (`dueSpecialDayReminders`), `src/adapters/dates_store.js:55-69` (`loadList`) | Confirmed (P9). Stored records are not normalized on load (only `isRecordWithId` is checked), and `day.remindDays >= 0` coerces strings, so a stored `remindDays: "7"` still gives a reminder while `reminderText` (`calendar_templates.js:140-143`) uses a strict `=== 0`, so a stored `"0"` still reminds but the card shows no reminder tag (the `"0"` case comes from reading the code and was not probed). M2 writes only normalized numbers, so this is latent. It matters once M3 accepts pulled data. |

## Test gaps
- The DOM paths of Tasks 2.3/2.4 (`openDaySheet`, `submitDayForm`, `confirmDiscardDay`, `openDayMenu`, `deleteDay`, `showOnCalendar`, `renderDays`, `renderHomeCards`, `bindHomeCards`) are not covered by the unit suite (they need a document). The coder states this in `docs/room/out/10-coder.md` under Not verified.
- `fabAction().run()` is no longer called by any test. The changed FAB test calls `planOnSelectedDay()` directly. This is a logged deviation. The new run path (`openDaySheet`) is a no-op with `doc: null`.
- No test for saving in the `daysError` state (BUG-L1) or for undo when the store write fails (BUG-L2).
- Process note: the coder says the "expect FAIL" red steps of Tasks 2.1-2.4 were not observed (`docs/room/out/10-coder.md`, Evidence), but the plan's checkboxes for those steps are ticked (plan lines 332, 362, 393, 411).

## Not verified
- Task 2.4 Browser check (FAB label, sheet validation and focus, discard confirm, menu, delete/undo toast, home card tap → `#dates/calendar`, offline toast, guest, 320 px layout): not run, no browser tool.
- Escape/backdrop close of `#special-day-modal` going through `beforeClose`: checked by reading `app_shell.js:106-145` only, not executed.
