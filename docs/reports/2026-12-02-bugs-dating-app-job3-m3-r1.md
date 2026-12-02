# Bug report: dating-app-job3, Milestone 3 (round 1)

- **Scope:** Milestone 3 of `docs/plans/2026-12-02-dating-app-job3.md` (Tasks 3.1–3.4). Changed files from `docs/room/out/09-coder.md`: `src/services/sync_policy.js`, `google-apps-script.js`, `src/ui/wishes_controller.js`, `app.js`, `README.md`, `index.html`, `sw.js`, and the test files. Also the direct callers and callees: `src/services/sync_engine.js` (`flushPass`, `attempt`), `src/services/sync_merge.js` (`applyDelta`, `findUnsyncedLocal`), `src/adapters/dates_store.js` (`loadList`, `saveValue`), `src/ui/calendar_controller.js:62-122` (the pattern M3 copies), and `app.js` `sendToBackend`, `pendingIdsFor`, `handleWriteConfirmed`, `restoreQueuedState`, `initWishes`, `applyPulledData`.
- **UI checks:** none mapped (plan line 12: "UI checks: none").
- **Open findings:** Critical 0, High 0, Medium 0, Low 2.

## Method

| Command / action | Result |
|---|---|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `568 passed, 0 failed`, `exit=0` |
| `sh scripts/test.sh` full output, then `grep -c FAIL` | `0` FAIL lines |
| `grep -c "manual redeploy required" README.md` | `3` |
| `git diff ea6613c -- app.js \| grep -E '^[-+].*apiUrl: "https'; echo "exit=$?"` | no line, `exit=1` |
| `git diff ea6613c -- google-apps-script.js \| grep -c 'header: \["ID", "Kind"'` | `0` |
| `git diff ea6613c -- tests/ \| grep -E '^-[^-]'` | exactly 6 lines: E3 (2), E4 (2), E1, E2 as the plan names them |
| `grep -c 'Xoá\|Huỷ\|Hoàn thành' src/ui/wish_templates.js src/ui/wishes_controller.js index.html` | `0`, `0`, `0` |
| `grep -n "8\.0" index.html sw.js` | no hit (version 8.1 everywhere) |
| `git diff -- app.js google-apps-script.js src/ sw.js` and code reading | see below |

## Checked and found correct (no finding)

- Gate: `canSend` holds `wish:` keys until `wishesBackendReady` (`app.js` diff in `initSync`). `sendToBackend` only enqueues and flushes (`app.js:3284-3295`), and `flushPass` filters by `canSend` (`src/services/sync_engine.js:102`), so no wish entry reaches a job-1 or job-2 backend before an authenticated GET returns `wishes`.
- `applyWishesData` (`app.js:3498-3510`) has the same shape as `applySpecialDaysData`: it returns on a guest pull or with no controller, saves the flag only when it changes, merges, enqueues with `enqueueDirect` only when `since === 0`, flushes once when the gate opens, and never calls `sendToBackend`.
- `isConfirmedByServer`: `wish` is never confirmed by a pull, and `delete_wish` is confirmed only by `deleted.wishes` (`src/services/sync_policy.js` diff). `isWishOutboxKey("wishx:1")` is false because it matches the prefix `"wish:"`.
- Controller: `mergePulled`, `markSynced`, `orphanPendingPayloads` and `unsyncedPayloads` match `calendar_controller.js:75-122`. The key prefix `UNDO_KEY_PREFIX = "wish:"` (`wishes_controller.js:12`) equals the outbox prefix that `orphanPendingPayloads` uses. Every local mutation goes through `commitWishes(next, record)` or `updateWishRecord`, which queue the record. Undo of a delete re-adds the record without queueing anything, which is correct because no delete was sent. Done-undo uses `reopen`, which is queued.
- Backend: `sanitizeWish_` matches the plan's Interfaces (target only for whole numbers 2–99, progress clamped to target, doneOn only when done and matching `DATE_PATTERN_`). The `Title` cell goes through `sheetText_`. The `Date` cell is `record.doneOn`, which is always a string. The handlers are registered after the auth check (test 5 green). `out.wishes` and `out.deleted.wishes` are only inside `if (isAuth)`. `collectDates_` skips corrupt rows.
- A wish's `placeId`, `memoryId` and `planId` are clipped to 64 characters on the server (the client allows 120). Real ids are short (`"place-" + Date.now()` at `app.js:1846` and `:2729`, `"mem-" + Date.now()` at `app.js:731`), so links survive.
- Unreadable local data: `loadList` returns `[]` with `error: true`, and `saveValue` backs up the raw value before any overwrite (`src/adapters/dates_store.js:66-94`), so a pull that merges into an empty list cannot lose the old data.

## Low

| ID | Location | Issue | Confidence |
|---|---|---|---|
| L1 | `src/services/sync_engine.js:123-126`, `app.js:3508`, `app.js:3197` | **Rollback window.** After a rollback to the job-2 script, the flag stays `true` until the next pull. Wish entries flushed before that pull get `status: "ignored"` (`google-apps-script.js:439` in the old script works the same way) and are removed from the outbox. An upsert comes back only when the app restarts (orphan loop) or on a `since === 0` pull. A dropped `delete_wish` never comes back: the local tombstone stays, but the other phone and the sheet keep the wish. Special days work the same way (pre-existing pattern). This only happens if the owner rolls back. Hint: re-queue pending records when the gate re-opens. | Likely (read from code, not reproduced) |
| L2 | `README.md:58` | The rollback paragraph says "wishes stay on each phone, marked "Chưa đồng bộ"". Only wishes edited after the rollback get that mark. Wishes that were already synced stay unmarked. The same wording is used for special days. | Confirmed (code reading: `markSynced` removes `syncState`, and nothing sets it again on a rollback) |

## Not verified

- Browser checks of Task 3.3 (and Tasks 1.5 and 2.3): no browser tool in this session.
- A real Apps Script deployment: the backend was exercised only through the in-memory fakes in `tests/unit/backend`.
- L1 was not reproduced with a throwaway test.
