# Bug Report: dating-app Milestone 4 (sync of plans and ideas), Task 4.5 recheck

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 6fc2424 + uncommitted Milestone 4 working tree (branch `dev-room/dating-app`)
- **Note on the file name:** the brief (`docs/room/briefs/37-bug-hunter.md:80`) names this path, which round 1 (step 29) also used. This file replaces that earlier round-1 content. The previous open findings came from `docs/reports/2026-12-01-bugs-dating-app-m4-r2.md`.
- **Scope:** Milestone 4, Task 4.5 (Revision 5, BUG-02 / BUG-L1): the coder's changed files in `docs/room/out/36-coder.md` (`src/services/sync_policy.js`, and the appended tests in `test_sync_policy.js`, `test_sync_engine.js`, `test_dates_controller.js` and `test_journey_app.js`), plus their direct callers: `SyncEngine.reconcile`/`attempt` (`src/services/sync_engine.js:109-150`), `app.js` `applyPulledData` (`:3324` reconcile, `:3329` applyDatesData), `handleWriteConfirmed` (`:3270`), the `canSend` gate (`:3129`), `DatesController.mergePulled`/`markSynced` (`src/ui/dates_controller.js:153-182`), `applyDelta` (`src/services/sync_merge.js:33-66`) and the backend upsert (`google-apps-script.js:334-345`). UI-21's pending mark is covered by the controller tests below.
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 3 (BUG-L2..L4 carried over)

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh > <scratch>/t.out 2>&1; echo "exit=$?"` (macOS `jsc`) | `exit=0`; `392 passed, 0 failed`; `grep -c FAIL` → `0` |
| Mutation check: copied the tree to a scratch folder, put back the Revision 4 rule (`date_plan` → `idList(pulled.datePlans).includes(id)`, same for `date_idea`) in the copy's `sync_policy.js`, ran `sh scripts/test.sh` there (copy deleted afterwards) | `exit=0`; `386 passed, 6 failed`. The 6 FAIL lines are the M4 test "isConfirmedByServer: date plans and ideas, with and without the keys (M4)" and the 5 new BUG-02 / BUG-L1 tests, so the new tests do catch the defect |
| Four Task 4.4 guard greps (apiUrl on `app.js`, `script-src 'self';` on `index.html`, Memories header on `google-apps-script.js`, `CACHE_VERSION = "7.5"` on `sw.js`) | `1` / `1` / `1` / `1` |
| `grep -c "roll back" README.md` | `1` |
| `git diff --stat -- tests/unit/backend/test_apps_script.js \| wc -l` | `0` |
| `git diff -- tests/ \| grep -cE '^-[^-]'` | `0` |
| `grep -c 'assertTrue(isConfirmedByServer(e({ type: "date_' tests/unit/services/test_sync_policy.js` | `0` |
| `grep -c 'assertTrue(isConfirmedByServer(e({ type: "delete_date_' tests/unit/services/test_sync_policy.js` | `2` |
| `git diff -- src/services/sync_policy.js` | The doc comment and the two date lines match the plan's Task 4.5 Interfaces text (`docs/plans/2026-12-01-dating-app.md:1047-1052`); the other branches are unchanged |
| Browser checks of Tasks 4.3 / 4.4 | Not executed: no browser tool in this run (Task 4.5 has no Browser check) |

Static analysis: `src/services/sync_policy.js` diff, `src/services/sync_engine.js:40-150`, `src/services/sync_merge.js:1-80`, `src/ui/dates_controller.js:126-182`, `app.js:3125-3140, 3234-3237, 3270-3277, 3290-3292, 3324-3329`, `google-apps-script.js:330-345`, and the appended tests (`test_sync_engine.js:239-256`, `test_dates_controller.js:582-662`, `test_journey_app.js:248-268`).

## Fixed since last report
- **BUG-02**: Confirmed fixed. `isConfirmedByServer` now returns `false` for `date_plan`/`date_idea`, so `reconcile` keeps queued date upserts and `mergePulled` keeps the pending local copy (`applyDelta` skips pending ids, `sync_merge.js:52`). Scenarios B (backoff) and C (edit during the GET) of the r2 report are now the tests at `test_dates_controller.js:625` and `:644`. Both pass on the current code and fail with the old rule (mutation check above).
- **BUG-L1**: Confirmed fixed. The gated date upsert survives `reconcile` (`app.js:3324`), which runs before `applyDatesData` opens the gate (`:3329`). It is then sent: test `test_journey_app.js:248` passes, and it fails with the old rule.

## Findings
None at Critical, High or Medium.

What I checked for new side effects of "only a send reply confirms a date upsert":
- A send whose reply is lost after the server stored the row: the entry stays queued and is sent again. The backend upsert is idempotent by id (`google-apps-script.js:334-345`), so there is no duplicate row.
- An upsert of a plan the other phone deleted: the backend answers `{status: "success", deleted: true}` (`:339`), and the engine removes the entry (`sync_engine.js:118-120`). The server tombstone is kept in `deletedIds` (`dates_controller.js:157`), and `applyDelta` drops tombstoned ids on the next merge (`sync_merge.js:61`). This behaviour is the same with the old rule, because a deleted row is never in `datePlans`.
- Old backend (no redeploy): the entries were already held by `canSend` (`app.js:3129`) and were never confirmed by a pull, because there are no `datePlans` keys. No change.
- Memory, place, period and date-delete confirmation are unchanged (diff above; new policy test asserts `true` for them).

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L2 | `app.js:L175`, `L3129` | Carried over from r1/r2, code unchanged: `datesBackendReady` is per device, not per backend URL. Possible. |
| BUG-L3 | `src/ui/dates_controller.js:L126-L134`; `app.js:L3234-L3237`, `L3290-L3292` | Carried over, code unchanged: a pull that lands between a local edit and its `enqueue` (which first awaits `syncReady`) does not see the id in `pendingIdsFor`, so it can overwrite the edit. Possible. |
| BUG-L4 | `src/services/sync_engine.js:L54-L58`, `L117-L120` | Carried over, code unchanged: the IndexedDB remove of a confirmed v1 can land after v2's put. I found no path to a lost edit (the extra pass sends v2, and `orphanPendingPayloads` re-queues it after a reload). Possible, from code reading. |

## Test gaps
- `syncFromBackend` itself (flush → GET → `applyPulledData`) is still not exercised end to end with an in-flight send. The new tests reproduce its order with fakes (`app.js:3299, 3324`).
- No test covers a date upsert answered with `deleted: true` followed by the next merge (the behaviour is unchanged by Task 4.5).

## Not verified
- Browser checks of Tasks 4.3 / 4.4 and the offline part of UI-21: no browser tool in this run.
- Two-phone sync against a redeployed Apps Script: it needs the owner's manual redeploy, which has not been done.
- BUG-L2..L4 were not reproduced again. I only confirmed that their code locations did not change in this round.
