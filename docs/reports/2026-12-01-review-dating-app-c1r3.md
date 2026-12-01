# Review: docs/plans/2026-12-01-dating-app.md
Verdict: APPROVED
Blockers: 0 · Major: 0 · Minor: 0

Round 3 (re-review). Per the re-review rule I checked only what Revision 3 changed and the open findings of `docs/reports/2026-12-01-review-dating-app-c1r2.md` (PR-09, PR-10). No new findings.

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| — | — | — | No open findings | — |

Previous findings (c1r2):
- PR-09 (Major): resolved. Confirmed by reading the plan and the code.
  - Task 2.4 `undoIdeaDelete` (plan :509-513) and Task 3.3 `undoPlanDelete` (plan :719) now start with `if (!this.app.undo.cancel("date_<kind>:" + id)) return false;` and restore nothing on `false`. This matches `undoMemoryDelete` (`app.js:1572`) and `undoPlaceDelete` (`app.js:2801`).
  - The schedule key and the cancel key are the same string. Both live in the new `deleteIdeaWithUndo` / `deletePlanWithUndo` (plan :507, :718), and the DOM flow and the tests both call them (plan :521, :727).
  - `UndoQueue.cancel` returns `false` when nothing is pending and clears the timer otherwise (`src/services/undo_queue.js:32-38`). The default delay is 5000 ms (`:11`). So `timers.advance(5000)` fires the commit, and the late-undo tests (plan :539, :743) correctly expect `false`.
  - The tests use `makeUndoTimers`, which is a top-level function declaration at `tests/unit/services/test_undo_queue.js:3-14`. Test files are evaluated with an indirect `eval` (`tests/run_tests.js:125`), so it is a global, and `test_undo_queue.js` comes before every UI test in `TEST_FILES` (`tests/run_tests.js:56` vs `:58-65`). The PR-09 tests (plan :534-538, :742) assert three things: the record is back in memory and in the store, there is no tombstone, and the `queueDelete` spy was never called. `queueDelete` is an instance method (plan :448), so the spy on the instance works. BCs that wait 6 s were added to Tasks 2.4 (:547-548) and 3.3 (:756).
  - The planner noted (plan :1078) that my c1r2 review cited `app.js:1573` for the cancel line. I re-checked: the line is `app.js:1572`, so the planner is right, and my citation was one line off.
- PR-10 (Minor): resolved. The Global constraint (plan :22) now allows three named stricter additions, including `REQUIRED_ICONS` += `calendar`, `star`, `shuffle`, `x-circle`, `coin` (`tests/unit/ui/test_icons.js:3-5`, iterated at `:7`).

Re-confirmed in this round:
- Baseline: `sh scripts/test.sh` → exit 0, `212 passed, 0 failed` on HEAD `3a70328`.
- M1–M4 each have a `Difficulty:` line (plan :133, :281, :561, :838).
- The UI-1…UI-28 mapping (plan :13) is unchanged.
- No leftover Revision 2 text says "undo restores" without a scheduled commit. The `restores` hits at plan :476 and :755 are BC steps that follow a real delete or hide. The test at :965 calls `removePlanLocally` directly and involves no undo.

Not checked: browser behaviour (no preview run). Unchanged parts of the plan were not re-reviewed, per the re-review rule.
