# Review: docs/plans/2026-12-02-dating-app-job3.md
Verdict: APPROVED
Blockers: 0 · Major: 0 · Minor: 1

This is a re-review (round 2). I checked only what the plan changed (Task 1.5, D11 and D12) and the open findings of `docs/reports/2026-12-02-review-dating-app-job3-c1r1.md`.

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-01 | Closed (was Major) | Task 1.5, Files, first bullet; Task 1.5 Done when; D11 | The plan now puts `initWishes()` "**directly above the `initDates` doc comment** (`app.js:1717`)" and says "Never put it between `initDates() {` (`:1718`) and `initPlaces() {` (`:1737`)". On HEAD `ea6613c`, I confirmed that the section comment is at `app.js:1714-1716`, the doc comment at `:1717`, `initDates() {` at `:1718`, its closing brace at `:1735`, and `initPlaces() {` at `:1737`. The "Lịch wiring" test (`tests/unit/ui/test_static_assets.js:784-786`) slices `initDates() {` … `initPlaces() {`, so the new method falls outside that slice. I also checked every other `appSource.slice` in that file (`:313, 334, 336, 441, 500, 503, 505, 596, 640, 676, 684, 709, 715, 781, 784, 790, 796`). Line 1717 is not inside any slice that counts or bans what `initWishes` adds. The open-ended slices at `:313` and `:500` start at `app.js:3506` and `:1624`, both after 1717. The constructor order is unchanged, and the Done when now names the "Lịch wiring" test. | None. |
| PR-02 | Minor (unchanged) | File map, `src/ui/wishes_controller.js` | D12 accepts it with no plan change, as the r1 review allowed. | Coder: if `wishes_controller.js` grows well past ~300 lines, note it in §Deviations. |

Checks re-run in this session:
- **Baseline:** the TEST gate still prints `484 passed, 0 failed` and `exit=0` on HEAD `ea6613c`.
- **Structure:** each milestone still has a `Difficulty:` line (M1 routine, M2 routine, M3 hard) and ends with TEST plus a version bump. There is no design spec, so no UI-n checks apply.

Not checked: the parts of the plan that r1 already passed and that did not change (as the role file instructs for a re-review); browser behaviour (no browser tool).
