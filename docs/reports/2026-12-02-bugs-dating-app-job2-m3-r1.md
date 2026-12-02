# Bug Report: dating-app-job2, Milestone 3 (special-day sync), round 1

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ df0695b + uncommitted M3 working tree
- **Scope:** Milestone 3 (Tasks 3.1–3.4) of `docs/plans/2026-12-02-dating-app-job2.md`: the coder's changed files listed in `docs/room/out/12-coder.md`, plus their direct callers (`SyncEngine.attempt/reconcile`, `applyDelta`/`findUnsyncedLocal`, `applyPulledData`, `restoreQueuedState`, `saveDayFields`/`commitDayDelete`)
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 2

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh` (full output saved to a scratch file) | `484 passed, 0 failed`, exit 0; `grep -c FAIL` → 0 |
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` (plan TEST gate) | `484 passed, 0 failed`, `exit=0` |
| `grep -c "manual redeploy required" README.md` | `2` |
| `git diff 076c98e -- app.js \| grep -E '^[-+].*apiUrl: "https'; echo "exit=$?"` | no line, `exit=1` |
| `git diff 076c98e -- google-apps-script.js \| grep -c 'header: \["ID", "Kind"'` | `0` |
| `git diff 076c98e -- tests/ \| grep -E '^-[^-]'` | exactly the 8 planned old lines |
| `grep -c 'Xoá\|Huỷ' src/ui/calendar_templates.js src/ui/calendar_controller.js index.html` | `0` for each file |
| `grep -c '?v=7.8' index.html` / `grep -c '?v=' index.html` / `sw.js:6` | 47 / 47 / `CACHE_VERSION = "7.8"` |
| Scratch jsc script: real `SyncEngine` + `sync_policy`, gate open, backend answering `ignored` to `delete_special_day` | `sent=["delete_special_day"] keys=[]` (entry dropped, no `onConfirmed`) |
| Scratch jsc script: all `SOURCE_FILES`, real `CalendarController`, `saveDayFields` (new + edit, `remindDays: "3"`) then `deleteDayWithUndo` + commit | 3 payloads sent through `app.sendToBackend` (`special_day` ×2 with `remindDays: 3` as a number, then `delete_special_day`); tombstone saved |
| Browser check (Task 3.3) | Not executed: no browser tool |

Scratch scripts were deleted afterwards.

Static analysis covered: `src/services/sync_policy.js` (diff), `google-apps-script.js` (diff, `sheetText_`, `requireId_`, `handleDateRecord_` :353, `handleDeleteDateRecord_` :367, `doPost`, `collectDates_`, `doGet`), `app.js` (`initSync`, `restoreQueuedState`, `sendToBackend`, `handleWriteConfirmed`, `pendingIdsFor`, `syncFromBackend`, `applyPulledData`, `applyDatesData`, `applySpecialDaysData`, `enqueueDirect`, `initDates`, `resetSyncCursor`), `src/ui/calendar_controller.js` (constructor, `load`, sync methods, `commitDays`, `saveDayFields`, delete/undo, `refresh`), `src/ui/dates_controller.js:126-190` (the pattern copied), `src/services/sync_engine.js` (`flushPass`, `attempt`, `reconcile`), `src/services/sync_merge.js`, `src/services/special_days.js` (`normalizeRemind`, `specialDayPayload`), README diff, all M3 test diffs.

Checked and found correct (no finding):
- Gate: `canSend` holds `special_day:` keys until `specialDaysBackendReady`; the flag loads in the constructor before `initSync`; `reconcile` never confirms a `special_day` upsert and confirms `delete_special_day` only from `deleted.specialDays`, so an old backend can never remove a gated entry.
- `restoreQueuedState` runs after `initDates` has created and loaded the calendar (`app.js:191` before `:203`), so M2-era pending days are re-queued.
- Backend: auth checked before the handler; guest GET shape unchanged; only the 7 sanitized keys reach `DataJson`; `Title` goes through `sheetText_`; tombstones block re-upsert; the header line is untouched.
- Client `remindDays` is normalized to a number (`special_days.js` `normalizeRemind`), so the backend's strict `typeof === "number"` check does not reset it to 7.
- Pending local edits win over pulled rows (`pendingIds`), pending deletes hide pulled upserts, server tombstones are remembered; races between a send and a newer edit are handled by `SyncEngine.attempt` (replaced entries are not confirmed).

## Findings

No Critical, High or Medium findings.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `app.js` `syncFromBackend` (flush before pull) + `src/services/sync_engine.js` `attempt` (`ignored` → remove); README "To roll back" paragraph of the Lịch section | Confirmed (scratch run above). After the owner rolls the Apps Script back, `specialDaysBackendReady` stays `true` until the next authenticated pull, and `syncFromBackend` flushes before it pulls. A queued `delete_special_day` is then sent, answered `ignored` and dropped for good (the orphan loop only re-queues *pending records*, not tombstones), so after the next redeploy the other phone still has the deleted day. Edits in that window are re-queued on the next start (record stays `pending`), so only deletes are lost. README says special days just "stay on each phone, marked 'Chưa đồng bộ'". Same pattern as the job-1 date gate; rare (manual rollback + delete in one sync window). |
| BUG-L2 | `google-apps-script.js:353-376` (`handleDateRecord_`, `handleDeleteDateRecord_`) | Possible. Neither handler checks the existing row's `Kind`, so a `special_day`/`delete_special_day` with an id that belongs to a plan or idea row rewrites that row as Kind `day`. Needs an authenticated writer and a cross-type id collision; client ids are prefixed (`day-`, `plan-`, `idea-`), so not reachable from the app as written. |

## Test gaps
- No controller test drives `saveDayFields` / `commitDayDelete` through to `app.sendToBackend`; the M3 test calls `queueRecord`/`queueDelete` directly (`tests/unit/ui/test_calendar_controller.js` "queueRecord and queueDelete send through the app"). The scratch run above confirms the wiring works today.
- No test for the backend-rollback window (BUG-L1).

## Not verified
- Task 3.3 Browser check (BC 5b, couple mode with empty `apiUrl`, reload): not run, no browser tool.
- A real Apps Script deployment (Sheets date-cell coercion, LockService, quotas): not exercised; only the in-memory harness, as the plan requires.

## Fixed since last report
- n/a (first M3 report)
