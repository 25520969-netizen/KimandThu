# Review: docs/plans/2026-12-02-dating-app-job2.md
Verdict: APPROVED
Blockers: 0 · Major: 0 · Minor: 0

This is round 2. As the role file requires, I checked only the plan's revisions (D12–D15) and the four open findings from `docs/reports/2026-12-02-review-dating-app-job2-c1r1.md`. All four are resolved.

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-01 | Major, resolved | Task 3.4 guard 4; Task 1.3 Files; File map row `tests/run_tests.js` | The guard now expects 8 old lines and lists `tests/run_tests.js:46` (`  "src/ui/dates_controller.js"`). Task 1.3 Files and the File map say that `:46` gains a trailing comma. `tests/run_tests.js:46-47` confirms that `"src/ui/dates_controller.js"` is the last `SOURCE_FILES` element, followed by `];`. I applied every registration in the plan (Tasks 1.1, 1.2, 1.3, 2.1, 3.2) to a scratch copy. `diff -u … \| grep -E '^-[^-]'` printed only `-  "src/ui/dates_controller.js"` (exit 0). The other TEST_FILES insertions all follow non-last elements. | none |
| PR-02 | Minor, resolved | Task 1.2 hygiene step; Task 2.2 template tests | The handler regex now runs on `html.replace(/"[^"]*"/g, '""')`, which is the same as `tests/unit/ui/test_date_templates.js:135-136` (`withoutValues`). The other hygiene checks stay on the raw output. | none |
| PR-03 | Minor, resolved | Task 1.3 `isVisible()` and its new test | `isVisible()` now requires `app.dates`. The new test builds the controller with `doc: {}` and calls only `isVisible()`. That is safe because the constructor default copies `deps.doc` when the key is present (`src/ui/dates_controller.js:29`) and touches no DOM. `app.js:2064` (`this.currentView = viewName;`) confirms the case the guard covers. | none |
| PR-04 | Minor, resolved | Task 2.2 `specialDayOptionsHtml` | Each constant is now mapped to `{ value: String(id ?? value), label }`, and the result is compared with `String(selected)`. This matches the strict `item.value === selected` in `src/ui/date_templates.js:132-135`. The test `specialDayOptionsHtml("remind", "7")` selects `Trước 7 ngày`. | none |

Baseline re-run in this session: `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `392 passed, 0 failed`, `exit=0`. This matches the plan's Baseline. The tree has only `.DS_Store` changes plus the untracked plan and review files.

Note for the coder: Task 1.3 cites `app.js:2076` for the skipped `show()`. That line is the `else if (viewName === "dates" && this.dates)` guard, and `this.dates.show()` is on `:2077`. The meaning is unchanged.

Not checked: the unchanged parts of the plan (they were covered in round 1). Browser behaviour (no browser tool). The real Apps Script deployment (forbidden).
