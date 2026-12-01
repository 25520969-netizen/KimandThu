# Review: docs/plans/2026-12-01-dating-app.md
Verdict: NEEDS REVISION
Blockers: 0 · Major: 1 · Minor: 1

Round 2 (re-review). I checked only what Revision 2 changed and the open findings of `docs/reports/2026-12-01-review-dating-app-c1r1.md`.

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-09 | Major | Task 2.4 Interfaces `undoIdeaDelete`; Task 3.3 Non-DOM `undoPlanDelete`; their tests (both texts were edited in R-PR-03) | Confirmed by reading the code (not run). The plan defines `undoIdeaDelete(id, kept)` as "deletes the id from `pendingDeleteIds.idea` and puts `kept` back when it is absent", and Task 3.3 says the same for plans. Neither one cancels the commit that is waiting in the undo queue. The pattern the plan cites cancels first: `if (!this.undo.cancel("memory:" + id)) return;` (`app.js:1573`), and `undoPlaceDelete` does the same (`app.js:2801`). `UndoQueue.cancel` is the only call that stops the timer (`src/services/undo_queue.js:31-38`). If the coder follows the plan as written, Hoàn tác puts the idea or plan back, and 5 s later the scheduled `commitIdeaDelete` / `commitPlanDelete` still runs. It removes the record again, writes a tombstone and, in M4, queues a delete for the other phone. The user's undo is silently reversed and their data is lost. No planned check catches this: the controller tests only assert "`undoIdeaDelete` restores it", and the BCs ("Hoàn tác restores it", Tasks 2.4 and 3.3) never wait 5 s after the undo. | Both undo methods must first call `app.undo.cancel("date_idea:" + id)` / `app.undo.cancel("date_plan:" + id)`, and return without restoring when it returns `false`, as at `app.js:1573`. In the Task 2.4 and 3.3 tests, give the stub app `undo: new UndoQueue(fakeTimers)` and schedule the commit as the DOM flow does. Then undo, fire the fake timers, and assert three things: the record is still present, there is no tombstone, and `queueDelete` was not called. Add the same step to one BC: after Hoàn tác, wait 6 s and the item is still there. |
| PR-10 | Minor | Global constraints, the tests bullet ("only these two") vs Task 2.1 step 1 | Confirmed. The reworded constraint allows only two stricter additions to existing tests. Task 2.1 also appends 5 names to `REQUIRED_ICONS` in `tests/unit/ui/test_icons.js:3-5`, which the existing test at `:7` iterates. This edit also makes the test stricter, but it is a third addition the constraint does not list. A coder who follows the task then breaks the constraint as written, and the change may be flagged under H5. | Add `REQUIRED_ICONS` += `calendar`, `star`, `shuffle`, `x-circle`, `coin` (Task 2.1) to the list of allowed additions. Make the "only these" count three. |

Previous findings (c1r1). All 8 are resolved:
- PR-01: resolved. BC rule 5a removes pending Moments and Places plus every outbox key, and prints `true`. The calls it uses exist: `persistMemories` (`app.js:230`), `saveData("journey_places_v2", …)` (`app.js:2238`), `keys()`/`remove()`/`getEntry()` (`src/services/sync_engine.js:34, 38, 50`). `syncEngine` is assigned before `restoreQueuedState` runs (`app.js:3077-3087`), so 5a still works on a stalled load. Rule 5b and the Task 4.3/4.4 preconditions were added. The date loop runs before the memory loop (`app.js:3111-3113`) and has an ordering test.
- PR-02: resolved. Both templates now use `icon("cloud-pending", …)`.
- PR-03: resolved for `pendingDeleteIds`, with tests in Tasks 2.4, 3.3 and 4.3. The missing undo-queue cancel is the separate finding PR-09.
- PR-04: resolved. The busy state is reset in `finally`, and a BC forces a failed save. `#idea-pick-plan-btn` is primary and block, comes first, and has a static test.
- PR-05: resolved through `linkedMemoryId`, with tests in Tasks 3.1 and 3.3 and a BC in Task 3.4.
- PR-06: resolved. The `isConfirmedByServer` extension matches the existing `const deleted = pulled.deleted || {};` (`src/services/sync_policy.js:61`).
- PR-07: resolved. `README.md` is in English, so `grep -c "roll back"` can match the planned line.
- PR-08: resolved, apart from the gap in PR-10.

Re-confirmed in this round: baseline `sh scripts/test.sh` → exit 0, `212 passed, 0 failed` on HEAD `3a70328`. M1–M4 each have a `Difficulty:` line and end with TEST at exit 0 and a version bump (7.2 / 7.3 / 7.4 / 7.5). The UI-1…UI-28 mapping is unchanged.

Not checked: browser behaviour (no preview run). Unchanged parts of the plan were not re-reviewed, per the round-2 rule.
