# Review: docs/plans/2026-12-02-dating-app-job4.md
Verdict: APPROVED
Blockers: 0 · Major: 0 · Minor: 1

Re-review (round 2). Scope: the open findings of `docs/reports/2026-12-02-review-dating-app-job4-c1r1.md` (PR-01 to PR-04) and the parts of the plan the revision changed (D14 to D17).

| ID | Severity | Plan location | Evidence | Required change |
|----|----------|---------------|----------|-----------------|
| PR-05 | Minor | Task 1.3 `cardView` (D15 stale-form rule) together with `render()` focus restore | Likely, from the plan text. A pull can bring in the partner's own answer, made on the partner's phone, while a `for: "them"` hand-over form is open. `cardView` then drops the form (D15), and the card renders the owner's form instead (rule 1: mode `ask` → `{ for: "me", draft: "" }`, or `reveal`). `render()` puts focus back into the new `#q-daily-input`. The partner may still be holding the phone and typing. If so, their text is saved as the owner's answer, and because both answers then exist it locks at once. This case is rare: it needs a pull to land in the middle of a hand-over. The UI also shows it: the label changes to "Câu trả lời của bạn" and the half-typed text is cleared. | No plan change. Coder: in `render()`, restore textarea focus only when the `for` of the usable daily form is the same before and after the render. Log this in §Deviations. |

Open findings from round 1:
- **PR-01 (Major): resolved.** The rule now covers the whole panel. Task 1.3 adds the pure `todayCards()`, `handOverOpen()` and `todayPanelHtml()`. When any usable `for: "them"` form is open, only those cards are shown. After a hand-over save, the form moves on to the next deck that is still in `wait`. I traced the plan's two-card sequence in Task 2.1 step by step: daily hand-over → `["daily"]`; pick hand-over → `["pick"]`; pick saved → daily chained, `["daily"]`; daily saved → both `reveal`, forms cleared. Each expected substring matches the templates (for example, neither hand-over hint contains `Bạn chọn:`). The reveal burst waits until `handOverOpen()` is false. `focusCard` falls back to the first `.q-card__question`, so it is safe when the card is hidden. The tests the round-1 review asked for are present (Task 1.3, Task 2.1). Review focus 1 and D4 were reworded to match.
- **PR-02 (Minor): resolved.** `cardView` returns `form: null` when `canAnswer` is false, or when a `them` form meets a partner answer that already exists. `submitAnswer` clears `forms[deck]` when it returns `closed`. `setDraft`, `submitDailyForm` and `submitPickChoice` all take `for` from the usable form. Task 1.3 adds both tests (`wait` → `reveal`, and `them` form → `ask`).
- **PR-03 (Minor): resolved.** A3 and the README privacy line in Task 3.4 now name the "Đổi" path and the "Hủy" behaviour. A new guard was added: `grep -c "shows that person's saved answers on this phone" README.md` → `1`.
- **PR-04 (Minor): resolved** by D17, a note to the coder, as the round-1 review asked.

Checks on the changed parts (commands and outputs are in the handoff note):
- Baseline: the TEST gate still prints `568 passed, 0 failed` and `exit=0` on HEAD `e3370a9`.
- References I re-opened: `src/ui/wishes_controller.js:22-27` (constructor defaults) and `:223-230` (`selectTab` / `replaceState`); `app.js:827` `showToast(message, duration = null, action = null)` and `:3040` `celebrate(options)`; `tests/unit/ui/test_date_templates.js:135-136` (the attribute-stripping hygiene regex). `README.md` currently has 3 lines with "manual redeploy required", so the Task 3.4 expectation of `4` is consistent.
- Interfaces stay consistent across tasks. The Task 2.1 controller note now points at Task 1.3's `todayPanelHtml()` and no longer at a separate `render()` concatenation. In M1, `itemsFor("pick")` is `[]`, so `cardView("pick")` is `null` and the chaining is a no-op.
- Each milestone keeps its `Difficulty:` line (routine, routine, hard) and ends with the TEST gate. There is no design spec, so no UI-n checks apply.

Not checked: browser behaviour (no browser tool). The unchanged parts were not re-reviewed, per the re-review rule.
