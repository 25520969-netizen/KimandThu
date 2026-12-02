# Review: docs/plans/2026-12-01-dating-app.md
Verdict: APPROVED
Blockers: 0 · Major: 0 · Minor: 3

Scope: Revision 5, Milestone 4 onward (Tasks 4.1–4.5, Final verification, A3, Decision log T6-BUG-02), checked against triage `docs/reports/2026-12-01-triage-dating-app-m4-t6.md` (BUG-02 `replan`), request, brief R6/R7 and spec UI checks. Milestones 1–3 are unchanged since the approved Revision 4 and were not re-reviewed.

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-11 | Minor | Task 4.5 › Files "Not changed: … `sw.js` (no version bump)"; Decision log T6-BUG-02 "No version bump" | `docs/room/request.md:8`: "đổi asset thì bump version cache (`scripts/bump_version.sh`)". Task 4.5 changes the precached asset `src/services/sync_policy.js` after the 7.5 bump of Task 4.4 (`sw.js` has `CACHE_VERSION = "7.5"`). The planner's reasoning holds in practice: 7.5 is uncommitted and undeployed, and `sw.js:80-91` is stale-while-revalidate, so the only stale case is a browser that loaded the tree between Task 4.4 and Task 4.5 (none in this room). Risk is low, but the plan departs from a literal user rule. | No change required for the coder. The coder states in the handoff that `sync_policy.js` changed after the 7.5 bump with no new bump, per the plan. If the plan is revised again for another reason, add a `sh scripts/bump_version.sh 7.6` step. |
| PR-12 | Minor | Task 4.5, step 2, test 2 ("Use the existing `makeEngine` … with a send that throws") | `tests/unit/services/test_sync_engine.js:3-7`: `makeEngine(sendImpl, clock)` builds `now: () => clock.t`; without a clock, `enqueue` (`src/services/sync_engine.js:48`, `this.now()`) throws. | Coder: call `makeEngine(send, { t: 0 })`. |
| PR-13 | Minor | Task 4.5, last step (greps expected to print `0`) | `grep -c` prints `0` and exits 1 when nothing matches. Run in this session: `git diff -- tests/ \| grep -cE '^-[^-]'` printed `0`, exit 1. | Coder: the printed value is the check. Quote it, and note that exit 1 is how `grep -c` reports a zero count, so it is not a failure. |

Confirmed checks (evidence):
- Fit: option (a) from the triage is implemented in full. BUG-02 scenarios B and C map to tests 3 and 4. BUG-L1 maps to test 5. Moments/Places stay out of scope, with the reason given (`tests/unit/services/test_sync_policy.js:41-42` and `test_sync_engine.js:73-79` are baseline tests). UI-1…UI-28 are all mapped (plan line 13; the spec contains exactly UI-1…UI-28). R6/R7 add Task 4.5.
- Reality: these cited lines match the code: `sync_policy.js:61` (doc comment), `:73-76`, `sync_engine.js:116-126, 141-150`, `app.js:3129, 3290-3293, 3299, 3324, 3329, 3413`, `sync_merge.js:52`, `google-apps-script.js:334-346, 339`, `date_plans.js:244-253`, `test_sync_policy.js:64-79` (68-69 are the two `assertTrue` date-upsert lines), `test_dates_controller.js:530-552` (`dcSettle`, BUG-01 rig), `test_journey_app.js:4` (`noop`), `:127-144` (`jaDatesInst`).
- Root cause: the change targets the confirmation rule itself, not the symptom. `reconcile` is the only caller of `isConfirmedByServer` (grep over `src/`, `app.js`, `tests/`).
- Traced by hand against the code: all five new tests fail before the change and pass after it. Test 2's expected `removed` order `["date_plan:p2", "memory:m1"]` follows the Map insertion order. Test 4's retry after the held send relies on the BUG-01 `flushAgain` path (`sync_engine.js:75-96`), which is in the tree.
- Exception scope: `git diff -U0 -- tests/unit/services/test_sync_policy.js` shows lines 56-85 as added in this job, so the change at lines 68-69 touches no baseline test. Right now the two `assertTrue(…"date_` greps print `2` and `2`, as the plan says.
- Baseline for `n ≥ 392`: `sh scripts/test.sh` → exit 0, `387 passed, 0 failed`.
- Difficulty lines: M1–M3 `routine`, M4 `hard`. Every milestone ends in a state that can be tested.

Not checked: the five new tests were traced by reading the code, not run, because they do not exist yet. Two-phone sync against a redeployed backend cannot be checked here (no real backend).
