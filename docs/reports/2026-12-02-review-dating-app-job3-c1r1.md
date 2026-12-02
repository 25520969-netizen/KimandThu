# Review: docs/plans/2026-12-02-dating-app-job3.md
Verdict: NEEDS REVISION
Blockers: 0 · Major: 1 · Minor: 1

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-01 | Major | Task 1.5, Files, first bullet ("after `initDates` (`:1718-1735`) add `initWishes()` … `console.error("Không khởi tạo được Ước mơ chung:", e)`") | The existing test "Lịch wiring" slices `appSource.slice(appSource.indexOf("initDates() {"), appSource.indexOf("initPlaces() {"))` and asserts `assertEqual((init.match(/console\.error\(/g) \|\| []).length, 2, "one logged catch per controller")` (`tests/unit/ui/test_static_assets.js:784-786`). `initPlaces() {` is at `app.js:1737`, right after `initDates` ends (`:1735`). Today the slice holds 2 calls (I checked with Python: `console.error in initDates..initPlaces slice: 2`). Putting `initWishes()` with its own `console.error` between them makes it 3. That fails an existing test in Task 1.5's final TEST step. The plan allows only E1–E4 as existing-line edits, and Task 3.4's guard checks for exactly 6 removed test lines, so the coder can't make the test pass by changing it (H5). | Place the `initWishes()` method outside the `initDates() {` … `initPlaces() {` range, for example directly above the `initDates` doc comment (`app.js:1717`) or after `initPlaces`. Keep the constructor call order as planned (`this.initWishes();` after `this.initDates();`, before `this.initPlaces();`). Add to Task 1.5 "Done when" that `test_static_assets.js:780-787` stays unchanged and green. |
| PR-02 | Minor | File map, `src/ui/wishes_controller.js` (Create 1.3, Modify 2.1, 2.2, 2.3, 3.3) | Possible. One class holds the list view, the add/edit sheet, the done sheet, the Moment and plan links and the sync seam. The similar `calendar_controller.js` is already 551 lines, and the plan's Out of scope calls that "over the ~300-line guideline". | No plan change needed. Coder: if the file grows well past ~300 lines, note it in §Deviations, for example as a follow-up to split the sheet code out. |

Checks passed (evidence is in the handoff note):
- **Baseline:** the TEST gate prints `484 passed, 0 failed`, `exit=0`. The `jsc` claim holds: `quit(1)` exits 0, so grepping for the summary line is the right gate.
- **References:** every line range and symbol I opened matches HEAD `ea6613c`. That covers `app.js`, `route.js`, `app_shell.js`, `dates_store.js`, `dates_controller.js`, `calendar_controller.js`, `sync_policy.js`, `sync_engine.js:116-126`, `google-apps-script.js:25-31, 265-400, 475-523`, `index.html`, `sw.js`, `tests/run_tests.js:18-89, 142, 146-147` and `README.md`.
- **Existing tests:** the E1–E4 lines in the backend and static tests, and the test helpers, are as quoted.
- **Assets:** every icon name, CSS token and CSS class the plan uses exists, and `[hidden]` is global (`base.css:47`).
- **New names:** none of them exist yet (`grep -rn wish` finds nothing).
- **Fit:** Roadmap item 3 maps to W1–W8. Items 1 and 2 are finished (archive summaries). There are 3 milestones, each with a `Difficulty:` line, and each ends with TEST plus a version bump. There is no design spec, so no UI-n checks apply (A1).
- **Sync design:** wishes get their own gate (`"ignored"` → drop). A pull never confirms an upsert. Orphans and unsynced records go through `enqueueDirect`, so the `syncReady` deadlock can't occur. The guest GET shape is unchanged and the `Dates` header is untouched. The `Title` cell is protected against formula injection.

Not checked: browser behaviour (no browser tool; the BC blocks cover it); the real Apps Script (forbidden). I read the Task 3.3 harness tests but did not run them.
