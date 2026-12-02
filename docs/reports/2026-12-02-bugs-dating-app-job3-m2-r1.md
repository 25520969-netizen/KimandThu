# Bug report: dating-app-job3, Milestone 2 (round 1)

- **Scope:** Milestone 2 of `docs/plans/2026-12-02-dating-app-job3.md` (Tasks 2.1–2.3). Changed files from `docs/room/out/07-coder.md`: `src/ui/wishes_controller.js`, `src/ui/wish_templates.js`, `src/styles/wishes.css`, `src/ui/dates_controller.js`, `index.html`, `app.js`, `sw.js`, and the three test files; plus direct callers/callees (`app.js` `openMemoryDialog`/`submitMemoryForm`/`afterMemorySaved`/`openPlaceMenu`/`switchView`/`showToast`, `dates_controller.js` `openPlanSheet`/`submitPlanForm`/`afterPlanSaved`/`refresh`, `src/services/wishes.js` link/prefill helpers, `src/ui/app_shell.js` dialog handling, `src/ui/overlay_stack.js`).
- **UI checks:** none mapped (plan line 12: "UI checks: none").
- **Open findings:** Critical 0, High 0, Medium 0, Low 2.

## Method

| Command / action | Result |
|---|---|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `543 passed, 0 failed`, `exit=0` (run twice, last run after all probes) |
| `sh scripts/test.sh` full output, `grep -c FAIL` | 0 FAIL lines |
| `git diff -U0 tests \| grep -c "^-[^-]"` | `0` — no existing test line removed or changed in M2 |
| `git diff docs/plans/2026-12-02-dating-app-job3.md` | only checkbox ticks and one `## Deviations` line |
| `grep -rn '7\.9' app.js sw.js index.html` | no hit; `sw.js:6` `CACHE_VERSION = "8.0"`, all `?v=8.0` in `index.html` |
| Throwaway jsc probe (scratch folder, deleted): real `WishesController` + `createDatesStore(dtFakeStorage())` + fake DOM; drove `runAction("wish-done")` then clicked `wish-done-memory`, `cancel-wish-done-btn`, `wish-done-ok`; called `showSavedToast()` with `currentView = "places"` | done sheet opens with the title; "memory" → sheet closed, wish `done`, Moment dialog opened with the wish title, toast without action; "Để sau" → wish stays `open`; "ok" → `done`, toast with `Hoàn tác`; outside the wishes view the saved toast carries `Xem` |
| Code reading | see below |

## Checked and found correct (no finding)

- `submitPlanForm` (`src/ui/dates_controller.js:965-990`): `onSaved` read before `close()`, called after `afterPlanSaved` and only when `!editingId`; `openPlanSheet` (`:873-906`) resets `planForm` on every open, so a stale `onSaved` cannot leak into a later plan.
- `submitMemoryForm` (`app.js:696-725`): `onSaved` runs after `afterMemorySaved` → `renderTimeline` (which now refreshes wishes, `app.js:1479`), then `linkMemory` commits and re-renders, so the card shows "Xem khoảnh khắc ›" once linked. `openMemoryDialog` reassigns `memorySavedCallback` on every open (`app.js:652`).
- Done sheet: generic Back/Esc/backdrop handling applies to every `dialog` (`src/ui/app_shell.js:109-128`); the done → Moment dialog hand-off is protected by `OverlayStack` deferred pushes (`src/ui/overlay_stack.js:29-35`).
- `#wish-done-modal` (`index.html:568-578`) matches the plan's markup; `lock()` closes it (`wishes_controller.js:385-388`).
- Templates (`src/ui/wish_templates.js:60-94`): dates passed through `esc`, suffixes are constants, no nested buttons, no `style=`.
- Place menu item (`app.js:3007-3012`) is only reachable by the couple: `.place__more` is rendered only with `opts.couple` (`src/ui/templates.js:192-194`).
- Refresh hooks cannot recurse: `WishesController.render` does not call back into `DatesController.refresh` or `renderTimeline`.

## Low

| ID | Location | Issue | Evidence | Confidence |
|---|---|---|---|---|
| BUG-01 | `src/services/wishes.js:149-155`, `src/ui/wishes_controller.js:216` | "Lên kế hoạch hẹn" stays in the menu of an open wish that already has a live linked plan; saving a second plan silently overwrites `planId`, and the first plan loses its row on the card. The plan's menu rule (Copy, line 85) does not exclude it, so this is a plan gap rather than a coder deviation. | `wishMenuActions` returns `["edit", "plan", …]` for every open wish; `linkPlan` replaces `planId` unconditionally (`wishes_controller.js:255-258`). | Confirmed (by reading) |
| BUG-02 | `src/ui/wishes_controller.js:22-37`, `:375-389`, `:439-445` | `doneId` is not declared in the constructor and not cleared in `lock()`, unlike `DatesController` (`dates_controller.js:46`, `:1205`). No user-visible effect found: `finishDone` is only reachable after `openDoneSheet` sets it again. | code reading | Confirmed (by reading); impact none found |

## Fixed since last report
none (first report for this milestone)

## Not verified
- No browser: the Task 2.3 Browser check (done sheet, heart burst origin, plan row update after marking a plan done, NHS at 320 px, console errors) was not run.
- `submitPlanForm`'s `onSaved` path and `finishDone`'s `cardOrigin`/`celebrate` were not executed against a real DOM (the probe's fake `querySelector` returned null, so `celebrate` was not reached).
