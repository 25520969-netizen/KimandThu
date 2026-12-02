# Bug Report: dating-app Milestone 4 (sync of plans and ideas), round 2 (recheck)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 6fc2424 + uncommitted Milestone 4 working tree (branch `dev-room/dating-app`)
- **Scope:** recheck of BUG-01 (triage `docs/reports/2026-12-01-triage-dating-app-m4-t5.md`) and the coder's changed files in `docs/room/out/31-coder.md` (`src/services/sync_engine.js`, the appended tests in `tests/unit/services/test_sync_engine.js` and `tests/unit/ui/test_dates_controller.js`), plus their direct callers in `app.js` (`initSync`, `sendToBackend`, `handleWriteConfirmed`, `syncFromBackend`, `applyPulledData`, `applyDatesData`) and `src/services/sync_policy.js` (`isConfirmedByServer`, used by `reconcile`).
- **Summary:** Critical 0 · High 1 · Medium 0 · Low 4 (BUG-L1..L3 carried over unchanged, plus BUG-L4)

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh > <scratch>/t.out 2>&1; echo "exit=$?"` (macOS `jsc`) | `exit=0`; `387 passed, 0 failed` |
| `git diff -- tests/ \| grep -cE '^-[^-]'` | `0` (no existing test line removed or changed) |
| `grep -c "script-src 'self';" index.html` / `grep -c 'CACHE_VERSION = "7.5"' sw.js` / `grep -c "roll back" README.md` | `1` / `1` / `1` |
| `git diff --stat -- tests/unit/backend/test_apps_script.js \| wc -l` | `0` |
| `jsc <scratch>/r2/repro.js` (throwaway: real `SyncEngine`, `DatesController`, `createDatesStore(null)`, `createMemoryOutboxStore()`, `reconcile` + `mergePulled` in the order of `app.js:3299-3332`; deleted afterwards) | exit 0; output quoted under BUG-01 (fixed) and BUG-02 |
| Browser checks of Tasks 4.3 / 4.4, UI-21 | Not executed: no browser tool in this run |

Static analysis: `src/services/sync_engine.js` (whole file), `src/services/sync_policy.js:35-85`, `src/services/sync_merge.js:1-80`, `src/ui/dates_controller.js:150-190, 375-385`, `src/services/date_plans.js:244-252`, `app.js:3118-3180, 3225-3345, 3385-3430`, the appended tests.

## Fixed since last report
- **BUG-01**: Confirmed fixed. `src/services/sync_engine.js:117` now returns without `remove`/`onConfirmed` when the entry was replaced during the send (success and ignored), and `flush()` (`:75-95`) returns the running promise and runs one more pass. Re-running the r1 scenario (tick 0, tick 1 while tick 0 is in flight, release) on the fixed code: `A after tick-0 confirmed: keys=["date_plan:plan-1797649200000-0"] syncState=pending holds=2` and the sends are `["[false,false]","[true,false]","[true,true]"]`, so the second edit stays queued, stays pending and is sent. The 5 new tests pass in the run above.

## Findings

### [BUG-02] An edit still waiting in the outbox is dropped by the next pull if the server already has an older copy of that plan or idea
- **Severity:** High
- **Category:** Logic & data flow / Concurrency
- **Confidence:** Confirmed
- **Location:** `src/services/sync_policy.js:L75-L76` (`isConfirmedByServer`, date types), `src/services/sync_engine.js:L141-L148` (`reconcile`), `app.js:L3299` and `L3324` (`syncFromBackend` → `applyPulledData`)
- **Evidence:**
  ```
  // sync_policy.js:75-76: "confirmed" means only "the server has a row with this id", whatever its version
  if (p.type === "date_plan") return idList(pulled.datePlans).includes(id);
  if (p.type === "date_idea") return idList(pulled.dateIdeas).includes(id);
  ```
  Repro output (real engine + controller; the pulled delta holds the plan's older server copy):
  ```
  B queued after failed send: date_plan:plan-1797649200000-0 attempts=1 local=[false,true] syncState=pending
  B after pull: reconcile removed=["date_plan:plan-1797649200000-0"] keys=[] local=[false,false] syncState=undefined sends=["[false,false]","[false,true]"]
  B orphan payloads on reload: 0
  C tick during GET: in flight=1 reconcile removed=["date_plan:plan-1797649200000-0"] keys=[] local=[false,false]
  C after v2 send fails: keys=[] local=[false,false] orphans=0
  ```
- **Reproduction:** throwaway `jsc` script. Create a plan with two checklist items and let it sync (server copy = v1). (B) Make the send fail, tick item 1 (entry gets `attempts=1`, backoff `nextAttemptAt` in the future), then let a pull succeed before the backoff ends: `await engine.flush()` (skips the not-due entry), `engine.reconcile(data)`, `ctrl.mergePulled(data)` with `data.datePlans = [v1]`. (C) Start the pull; after its `flush()` returns and before the GET reply, tick item 1 (the send is held open); then reconcile + merge with v1; then fail the held send. Script deleted after the run.
- **Expected vs actual:** expected the queued newer edit to stay queued and pending until it reaches the server / actual: `reconcile` removes it as "confirmed" because the server has a row with that id, `mergePulled` then sees the plan as not pending and overwrites the local copy with the older server version (`syncState` cleared by `mergeFields`, `sync_merge.js:17-24`), and nothing re-queues it (`orphanPendingPayloads` finds 0). In (B) the edit is gone on both phones. In (C) the tick is visibly reverted; if the in-flight send then fails, `scheduleRetry` (`sync_engine.js:133`) returns because the entry is gone, so it is lost; if it succeeds, it comes back only at a later poll.
- **Root cause & impact:** the date confirmation is by id only (as specified in plan Task 4.1, `docs/plans/2026-12-01-dating-app.md:864`), and the date payload carries no version (`date_plans.js:244-252` has no `updatedAt`), so `reconcile` cannot tell an older server row from the queued write. The BUG-01 fix makes a pull wait for a running pass, but it does not cover entries that are not sent before the GET: an entry in backoff (B, e.g. ticks made with no signal, then the signal returns before the backoff ends; backoff grows from 2 s to 5 min, `sync_policy.js:8-9`) or an edit made while the GET is in flight (C; an Apps Script GET takes seconds). It hits whenever the plan's row is in the delta, i.e. it was written after the last cursor (`serverTime - 5000`, `app.js:3332`), which is the normal case for a plan edited moments earlier, or on any full pull (`since=0`). The triage expected the flush change to close this gap ("That drops the queued newer edit the same way, so it is folded into this fix"); it closes it only for due, sendable entries. Same id-only pattern exists for Moments/Places (pre-existing). BUG-L1 is the gated special case of this defect.
- **Fix hint (optional, one line):** do not treat a date entry as confirmed by a pull unless the pulled row is known to be at least as new as the queued write (or the entry was not touched since the GET started).
- Route: triage — S:y F:n I:y P:y X:y R:n C:n

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `app.js:L3324`, `L3329`; `src/services/sync_policy.js:L75-L76` | Carried over from r1, unchanged: `reconcile` runs before `applyDatesData` opens the `canSend` gate, so on the first pull after a redeploy a gated date entry whose id the server already has is dropped. Special case of BUG-02. Possible. |
| BUG-L2 | `app.js:L175`, `L3129` | Carried over from r1, unchanged: `datesBackendReady` is per device, not per backend URL. Possible. |
| BUG-L3 | `src/ui/dates_controller.js:L126-L134`; `app.js:L3234-L3237`, `L3290-L3292` | Carried over from r1, unchanged: a pull landing between a local edit and its `enqueue` overwrites the edit. Possible. |
| BUG-L4 | `src/services/sync_engine.js:L54-L58`, `L117-L120` | (The coder's own out-of-scope note.) If `enqueue(v2)`'s `store.put` is issued before a confirmed v1's `remove` runs, the IndexedDB delete is issued after the put and removes v2 from the durable store while v2 stays in memory (and `onConfirmed` is correctly skipped). v2 is still sent by the extra pass, a failed send re-puts it (`scheduleRetry`), and after a reload `orphanPendingPayloads` re-queues the still-pending record, so I found no path to a lost edit. Possible, from code reading; not reproduced against IndexedDB. |

## Test gaps
- No test runs `reconcile` with a queued date entry that was not sent before the pull (backoff, or enqueued during the GET): `tests/unit/services/test_sync_engine.js`, `tests/unit/app/test_journey_app.js`. Test (d) in `tests/unit/ui/test_dates_controller.js` calls `mergePulled` without the `reconcile` that `applyPulledData` runs first (`app.js:3324`).
- `syncFromBackend` itself is not exercised with an in-flight send (the coder says so in `docs/room/out/31-coder.md` § Not verified).

## Not verified
- Task 4.3 / 4.4 browser checks and the offline part of UI-21: no browser tool in this run; not changed in this round.
- Two-phone sync against a redeployed Apps Script: needs the owner's manual redeploy.
- BUG-02 was reproduced with in-memory fakes in the `app.js` call order, not in a browser against the real backend.
