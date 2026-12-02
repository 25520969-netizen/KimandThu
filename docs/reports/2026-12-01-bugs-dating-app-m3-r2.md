# Bug Report: dating-app Milestone 3 (round 2, recheck)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 7f61cf5 (plus uncommitted M3 changes and the fixes for round 1)
- **Scope:** A recheck of BUG-01 and BUG-02 from `docs/reports/2026-12-01-bugs-dating-app-m3-r1.md`, following the instructions in `docs/reports/2026-12-01-triage-dating-app-m3-t4.md`. It also covers the files the coder changed, as listed in `docs/room/out/26-coder.md`: `app.js`, `src/ui/action_menu.js` and `tests/unit/ui/test_static_assets.js`. I also checked their direct callers and collaborators: `src/ui/app_shell.js` (`observeMonthLabels`, `bindSheets`, `requestClose`, `bindGrabber`), `src/ui/overlay_stack.js`, `src/ui/dates_controller.js` (`refresh`, `renderPlans` observer call, `openPlanDetail`, `renderDetail`, `bindDetailSheet`, `openPlanMenu`), every `actionMenu.open` caller (`app.js:1387`, `:1653`, `:2968`, `src/ui/app_shell.js:283`, `src/ui/dates_controller.js:596`, `:1000`), and the sheet and action-menu CSS (`src/styles/components.css:191-261`).
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 5

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh > <scratch>/t.log 2>&1; echo "exit=$?"; tail -3 <scratch>/t.log; grep -c FAIL <scratch>/t.log` | `exit=0`; `346 passed, 0 failed`; `0` FAIL lines |
| `git diff app.js src/ui/action_menu.js tests/unit/ui/test_static_assets.js` | The fixes match the triage instructions: `app.js:1489` is guarded and `app.js:2075-2076` adds a moments branch; `action_menu.js:52` and `:74-75` were added; 3 new static tests were appended at the end of `test_static_assets.js` and no existing test changed |
| `grep -n "observeMonthLabels" app.js src/ui/*.js` | There are three callers: `app.js:1489` (guarded by `this.currentView !== "dates"`), `app.js:2076` (applyView moments branch) and `src/ui/dates_controller.js:447` (unchanged) |
| Scratch jsc probe: loads the real `src/ui/action_menu.js` with a minimal fake DOM (body, dialog, menu, one anchor inside the dialog, one in the page), then runs open, close and reopen | exit 0; `open in dialog -> parent: dialog hidden: false`, `close -> parent: body hidden: true`, `reopen from page while open in dialog -> parent: body`, `close -> parent: body` |

Scratch files were written to the session scratchpad and deleted afterwards. No browser tool was available.

## Fixed since last report
- **BUG-01**: Confirmed fixed in code. `applyView` (`app.js:2061`) sets `currentView` and unhides the view before the new branch at `app.js:2075-2076`. That branch re-observes `this.timelineContainer`, the same container `renderTimeline` uses (`app.js:1462`). `renderTimeline` no longer takes the shared observer while Hẹn hò is open (`app.js:1489`). Going back to Hẹn hò still re-observes through `dates.show()` → `renderPlans` (`dates_controller.js:447`). `dates.refresh()` renders only when `currentView === "dates"` (`dates_controller.js:379`), so the new sync-poll call cannot take the observer from Moments. The visual result was not seen in a browser.
- **BUG-02**: Fixed in code. The probe confirms how the menu moves between hosts; the fix itself is still unverified in a browser (Likely). `open` moves `#action-menu` into the anchor's `dialog[open]` (`action_menu.js:74-75`), and `close` moves it back to `<body>` (`:52`). It is appended to the dialog itself, not to `.sheet__card`. `dialog.sheet` has `overflow: visible` and no transform, filter or contain (`components.css:191-199`), so the `position: fixed` menu still uses viewport coordinates from `place()`. The grabber transforms only the card (`app_shell.js:167`). Clicks on menu items do bubble to the detail dialog. They do not trigger `runPlanAction`, because the items carry no `data-action` and `close()` empties the menu before `closest` runs (`dates_controller.js:977-980`). They do not trigger the backdrop close either, because that needs `event.target === dialog` (`app_shell.js:122`). The memory detail ⋯ menu (`app.js:1653`) also sits in a modal sheet and gets the same benefit; its click handler only reacts to `.detail__retry` and `.detail__photo` (`app.js:1634-1641`).

## Findings
No open Critical, High or Medium findings.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/styles/dates.css:L156` | Still open, file unchanged this round. `.date-card + .month-label` never matches, because cards are wrapped in `.dates-list`. |
| BUG-L2 | `tests/unit/ui/test_dates_controller.js:L400-L408` | Still open. The Task 3.5 case "today, 18:00 now" is not tested as written. |
| BUG-L3 | `src/ui/dates_controller.js:L873-L881` | Still open (Likely). The 10th checklist item disables the input and then focuses it. |
| BUG-L4 | `src/ui/dates_controller.js:L1011-L1013`, `:L1080` | Still open. The undo toast after a plan was deleted fails silently. |
| BUG-L5 | `src/ui/dates_controller.js:L955-L960`, `src/ui/action_menu.js:L74-L75` | New, Possible. If a sync refresh calls `renderDetail` and the plan is gone, it closes the detail dialog with `modal.close()`. A menu open at that moment stays inside the closed dialog: invisible, still in the overlay stack, and with its outside-tap listener active. The next tap or Back press closes it, so it recovers, but that first Back press does nothing visible. |

## Test gaps
- The three new tests (`test_static_assets.js`, last 3 tests) are source-text checks. No DOM test covers opening the menu inside a modal or re-observing the labels after a view switch. The previous round's DOM test gaps for M3 remain.

## Not verified
- Neither fix was seen in a browser, because no browser tool was available. That covers BUG-01 (`.is-stuck` comes back after Moments → Hẹn hò → Moments) and BUG-02 (the detail ⋯ menu is visible above the sheet, focused and clickable).
- Esc on a menu inside a modal: `menu.onkeydown` calls `preventDefault()` (`action_menu.js:79`). I expect this to stop the dialog's `cancel` event, so only the menu closes, but I did not test it in Safari or Chrome. If `cancel` still fires, `requestClose` (`app_shell.js:112-115`) would close the detail sheet as well.
- I did not re-run the coder's claim that the new tests failed before the fix.
- The other M3 browser checks (UI-4, UI-9, UI-24, 320 px) were not run, for the same reason as in round 1.
