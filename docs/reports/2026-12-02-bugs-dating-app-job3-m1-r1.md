# Bug Report: dating-app-job3, Milestone 1 (Ước mơ chung: list, add, edit, delete)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ ea6613c + uncommitted M1 working tree
- **Scope:** Milestone 1 of `docs/plans/2026-12-02-dating-app-job3.md` (Tasks 1.1–1.5): the coder's changed files from `docs/room/out/05-coder.md` and their direct callers (`app.js` view wiring, `src/ui/app_shell.js`, `src/ui/route.js`, `src/adapters/dates_store.js`, `src/ui/date_templates.js` `placeOptionsHtml`, `src/ui/action_menu.js`, `src/ui/confirm_sheet.js`, `src/services/undo_queue.js`)
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 4

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `533 passed, 0 failed`, `exit=0` |
| `sh scripts/test.sh \| tail -3` | `533 passed, 0 failed` (no FAIL lines) |
| `git diff -U0 tests/ \| grep -E "^-[^-]"` | exactly 2 removed lines, both in `tests/unit/ui/test_static_assets.js`: the `NEW_CSS` line (E1) and the `calendar_templates.js` emoji-source line (E2); nothing else removed |
| `git diff -U0 tests/run_tests.js` | 6 inserted lines only, at the positions the plan's Conventions name |
| Scratch probe (jsc, loads the `SOURCE_FILES` of `tests/run_tests.js`, then exercises `WishesController` with an unreadable `journey_wishes_v1`, `normalizeWishTarget` edge values, `wishSummary` 199/200); scratch folder deleted afterwards | `error before: true` / `saved: true error after: true listHtml shows error: true count open: 1` / `backup: {bad` / `target probes: 0,99,0,0,5,2` / `summary 199/200: {"total":200,"done":199,"percent":100}`; exit 0 |
| not executed: Task 1.5 Browser check | no browser tool in this session |

Static analysis covered: `src/services/wishes.js`, `src/ui/wish_templates.js`, `src/ui/wishes_controller.js`, `src/styles/wishes.css`, diffs of `src/adapters/dates_store.js`, `src/ui/route.js`, `src/ui/app_shell.js`, `app.js`, `index.html`, `src/styles/dates.css`, `sw.js`; `tests/unit/ui/test_wishes_controller.js`; sibling patterns in `src/ui/calendar_controller.js:150-182` and `src/ui/dates_controller.js:878-890`; `src/ui/app_shell.js:110-145, 200-226`; `src/ui/action_menu.js:1-75`; `src/ui/icons.js:57-65` (every icon name used by the new code exists in `GLYPHS`); `src/styles/base.css:47` (`[hidden] { display: none !important; }`, so the `hidden` toggles on the flex `#wish-summary` / `.chips` work).

Checked against the plan and found consistent: Data-model key order and payload keys; `normalizeWishTarget` limits; `updateWish` progress clamp; counter guarded by `canStepWish`; done/reopen keep links; cancel-first undo (`wishes_controller.js:149-154`, same as `calendar_controller.js:177-182`); unreadable-data backup applies to `journey_wishes_v1` through the shared `loadList`/`saveValue` (`dates_store.js:56-93`); tombstone key `journey_deleted_wish_ids` (`dates_store.js:97-101`); guest guard in `applyView`, guest lock and redirect in `applyAuthMode`; `initWishes` placed above the `initDates` doc comment, so the "Lịch wiring" slice is untouched; route parse/build; Hẹn hò tab highlight via `tabView`; FAB branch; escaping of every user string in `wish_templates.js`; precache entries and version 7.9 everywhere.

## Findings

No Critical, High or Medium finding.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/wishes_controller.js:72-78`, `:304-305` | Confirmed (scratch probe above). When `journey_wishes_v1` is unreadable, `wishesError` is set once in `load()` and never cleared. Adding a wish through the FAB saves it (the raw value is first backed up to `journey_wishes_v1_unreadable`), but `listHtml` keeps returning the error state while the counts read `Chưa làm 1` and the summary shows `0/1`, so the new wish appears only after "Thử lại". Same pattern exists in `calendar_controller.js:292` (`daysError`), so this is inherited, not new. Hint: clear the flag after a successful save. |
| BUG-L2 | `src/services/wishes.js:146` | Confirmed (probe: 199 of 200 done → `percent: 100`). `Math.round` makes the overall bar look full while "Đã làm được 199/200 ước mơ" says one is left. The plan fixes this formula (`docs/plans/2026-12-02-dating-app-job3.md:144`), so the code matches the plan; cosmetic only. |
| BUG-L3 | `src/ui/wishes_controller.js:300` (`render` replaces `#wishes-list` innerHTML) | Possible, not verified in a browser. After "Thêm 1 lần" or "Đã làm được", the pressed button is replaced, so keyboard and screen-reader focus drops to `<body>`. |
| BUG-L4 | `src/ui/date_templates.js:140` with `src/ui/wishes_controller.js:222`, `:383` | Possible. `formDefaults` matches Places by `String(p.id)`, but `placeOptionsHtml` preselects with strict `p.id === selectedId`. A Place whose stored `id` is a number would not be preselected when a wish is edited, and saving would drop the link. Current Place ids are strings (`app.js:1842`, `app.js:2725` `"place-" + Date.now()`; backend `google-apps-script.js:455` `String(r[0])`), so only old local data could hit this. |

## Test gaps
- No test drives the DOM paths of `WishesController` (`render`, `openWishSheet`, `submitWishForm`, `confirmDiscard`, `onClick` routing). The plan covers them only through the Task 1.5 Browser check. — `tests/unit/ui/test_wishes_controller.js:1`
- No test covers adding a wish while the controller is in the error state (BUG-L1).

## Not verified
- Task 1.5 Browser check (320/375/430 px fit of the Hẹn hò title row and the wishes view, guest unlock flow, offline toast, discard confirm, Back/Forward, console errors): no browser tool in this session.
- Red-before-green order of Tasks 1.2–1.5: the coder logged under `## Deviations` that the failing runs were reproduced after implementation; I did not re-run those red runs.
