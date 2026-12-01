# Bug Report: dating-app Milestone 2 (round 1)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 5175ddd (plus uncommitted M2 changes)
- **Scope:** Milestone 2 of `docs/plans/2026-12-01-dating-app.md` (Tasks 2.1–2.4) and the UI checks mapped to those tasks (UI-1, 2, 3, 4 hook, 9, 10, 12, 13, 14, 21 ideas, 22, 23, 24, 25, 26, 27, 28). I looked at the files the coder changed, as listed in `docs/room/out/18-coder.md`: `src/ui/icons.js`, `src/ui/route.js`, `src/ui/app_shell.js`, `src/styles/shell.css`, `src/styles/dates.css`, `src/ui/date_templates.js`, `src/ui/dates_controller.js`, `index.html`, `app.js` (the M2 hunks), `sw.js`, and the test files. I also looked at their direct callers and helpers: `src/services/date_ideas.js`, `src/services/undo_queue.js`, `src/adapters/dates_store.js`, `app.js` `showToast` / `applyView` / `switchView` / constructor.
- **Summary:** Critical 0 · High 0 · Medium 1 · Low 5

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh; echo "exit=$?"` | `exit=0`; `303 passed, 0 failed` (matches the coder's claim; no `FAIL` line) |
| Re-run in the retry session: `sh scripts/test.sh >/dev/null 2>&1; echo "exit=$?"` | `exit=0`; `303 passed, 0 failed` |
| Re-run in the retry session: `grep -n 'cancel-\|closest(.\[id' app.js src/ui/*.js` (filtered of direct `getElementById("cancel-…")` lines) | Only `src/ui/app_shell.js:143` (generic `querySelector`); no handler for `cancel-idea-pick-btn` |
| `grep -c '?v=7.3' index.html`; `grep -c '?v=7.2' index.html`; `grep -c 'CACHE_VERSION = "7.3"' sw.js` | `42`; `0`; `1` |
| Unticked steps in M2 (`grep -n "\- \[ \]"` on plan lines 285–567) | `0` |
| `grep -rn "idea-pick\|cancel-idea\|\[id\^=\|method=\"dialog\"\|formmethod" app.js src/ index.html` | No code references `cancel-idea-pick-btn` apart from the generic `querySelector('[id^="cancel-"]')` in `app_shell.js:143` |
| Scratch jsc probe 2: loads the real `dates_controller.js` with a fake `doc` that records `addEventListener` calls, then runs `init()` | exit 0; it binds listeners for `view-dates`, `idea-random-btn`, `close-idea-modal-btn`, `idea-modal`, `idea-form`, `idea-pick-again-btn`, `idea-pick-modal`, `idea-pick-idea`. `cancel-idea-pick-btn` gets `[]` (no listener) |
| Scratch jsc probe 1: `placeOptionsHtml` with a numeric vs a string place id | `numeric id selected: false`, `string id selected: true` |
| Check that every `var(--…)` in `dates.css` / `shell.css` is defined in `tokens.css` | Every token is defined |
| Static review | `dates_controller.js` (whole file), `date_templates.js` (whole file), `dates.css`, the `route.js` / `app_shell.js` / `app.js` / `index.html` / `sw.js` diffs, `test_dates_controller.js`, the `test_route.js` and `test_icons.js` diffs |

Scratch files were written to the session scratchpad and deleted afterwards.

## Findings

### [BUG-01] The "Để sau" button on the random-pick sheet does nothing
- **Severity:** Medium
- **Category:** Logic
- **Confidence:** Confirmed
- **Location:** `src/ui/dates_controller.js:L478-L487` (`bindPickSheet`); `index.html:L350`
- **Evidence:**
  ```js
  bindPickSheet() {
    const modal = this.byId("idea-pick-modal");
    if (!modal) return;
    this.byId("idea-pick-again-btn").addEventListener("click", () => this.pickAgain());
    modal.addEventListener("close", () => { ... opener.focus(...) });
    this.byId("idea-pick-idea").addEventListener("animationend", ...);
  }
  ```
  `<button type="button" class="btn btn--text btn--block" id="cancel-idea-pick-btn">Để sau</button>` is not inside a form, so the button has no default action. The scratch probe shows `cancel-idea-pick-btn listeners: []`. The grep finds no other handler. `AppShell.requestClose` (`src/ui/app_shell.js:L143-L145`) only *clicks* this button and then closes the dialog itself. Clicking the button calls nothing. Every other cancel button has its own listener: `app.js:2731` for `cancel-mark-visited-btn`, `src/ui/confirm_sheet.js:20` for `cancel-confirm-btn`.
- **Reproduction:** scratch jsc probe 2 (see Method) loads the real `dates_controller.js` with a fake doc, runs `init()`, and prints `cancel-idea-pick-btn listeners: []`; `grep -n 'cancel-' app.js src/ui/*.js` finds no delegated handler apart from `app_shell.js:143`.
- **Expected:** Tapping "Để sau" (spec §4.6) closes the pick sheet, and focus returns to "Bốc ý tưởng" (UI-13).
- **Actual:** Tapping "Để sau" has no effect. The sheet closes only with Esc, a backdrop tap, a grabber drag or Back.
- **Root cause:** The plan lists the button only for the `[id^="cancel-"]` convention of `requestClose` (Task 2.4 static step). Neither the plan nor the code attaches a click handler that closes the dialog.
- **Impact:** The sheet's only visible dismiss control is dead. That is the most common way to leave the sheet on a phone, and the UI-13 "focus returns on close" path cannot be reached with it.
- **Fix hint:** In `bindPickSheet`, bind `cancel-idea-pick-btn` click to `modal.close()`, as `app.js:2731` does.
Route: triage — S:n F:n I:n P:y X:n R:n C:n

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/dates_controller.js:L331` (`reset-filters` handler); `:L341-L344` (`hideRandomEmpty`) | The "Xem tất cả" reset changes both filters but does not call `hideRandomEmpty()`. Repro by code path: with zero matches, tap "Bốc ý tưởng"; the empty line shows (`openPick`, `:L492`). Then tap "Xem tất cả" in the filter empty state. Now 36 cards show and "Không có ý tưởng nào hợp bộ lọc…" is still visible. Plan Task 2.4: "Any input change hides `#idea-random-empty`." Confidence: Confirmed by reading the code; not run in a browser. |
| BUG-L2 | `src/ui/app_shell.js:L50-L61` (`updateFab`); `app.js:L1915` (initial `switchView`), `app.js:L3479-L3480` | `updateFab("dates")` reads `root.journeyApp`. On the initial route, `applyView` runs inside the `JourneyApp` constructor, before `window.journeyApp` is assigned. When it runs synchronously (reduced motion, or no `startViewTransition`), a reload on `#dates/ideas` therefore leaves the FAB hidden until the segment changes. Confidence: Likely, because no browser was available; with a view transition the callback is async and the bug does not show. |
| BUG-L3 | `src/ui/date_templates.js:L136` (`placeOptionsHtml`) | It uses strict `p.id === selectedId`, but select values and stored `placeId` are strings. A Place with a non-string id is never pre-selected (probe: `numeric id selected: false`), so editing an idea silently drops its place link. `app.js` compares ids with `String()` everywhere (e.g. `:2949`), and so does the controller's `placeNameOf`. Current local place ids are `"place-<ms>"` strings, so this only hits numeric ids, for example from legacy or sheet data. Confidence: Possible. M3's plan sheet will reuse this helper. |
| BUG-L4 | `src/ui/dates_controller.js:L270-L273` (`emptyKind`) | With Yêu thích plus a budget filter that excludes every favourite, the screen shows "Chưa có ý tưởng yêu thích… Bấm ngôi sao…" with no reset button, although favourites exist. This follows the plan's rule ("`favorites` for `yeu-thich`"), but the message is misleading. |
| BUG-L5 | `src/ui/dates_controller.js:L222-L227` (`undoIdeaDelete`), `:L191-L200` (`removeIdeaLocally`) | When `saveIdeas` fails, failures are silent. If the store save fails during undo, `commitIdeas` returns `false`: the idea is neither restored nor tombstoned, and `undoIdeaDelete` still returns `true`. If the save fails during delete, `removeIdeaLocally` returns `null` with no toast. These are quota or private-mode edge cases. |

## Test gaps
- No test covers the DOM paths of `DatesController` (`bindDom`, sheets, pick flow, delete with `confirmSheet`). The coder states this in its handoff. BUG-01 and BUG-L1 sit there.
- `route.js`: no test for `#dates/ideas/<slug>/extra` or `#datesX` (by reading the code, both behave sensibly).

## Not verified
- None of the Browser check blocks of Tasks 2.1, 2.3 and 2.4 were run: there is no browser tool. These are UI-1 guest gating in a live DOM, UI-2 label fit at 320–430 px, UI-13 focus handling, UI-24 no horizontal scroll, UI-25 keyboard/focus and UI-26 reduced motion.
- BUG-L2 was not reproduced (it depends on the browser).
