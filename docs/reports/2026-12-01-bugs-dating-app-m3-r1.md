# Bug Report: dating-app Milestone 3 (round 1)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 7f61cf5 (plus uncommitted M3 changes)
- **Scope:** Milestone 3 (Tasks 3.1–3.5) of `docs/plans/2026-12-01-dating-app.md`. Files changed by the coder, as listed in `docs/room/out/23-coder.md`: `src/ui/dates_controller.js`, `index.html`, `sw.js`, `app.js`, `src/ui/date_templates.js`, `src/styles/dates.css`, `tests/unit/ui/test_dates_controller.js`, `tests/unit/ui/test_static_assets.js`, `tests/unit/ui/test_date_templates.js`. Direct callers and dependencies I checked: `src/ui/app_shell.js` (`requestClose`, `observeMonthLabels`), `src/ui/action_menu.js`, `src/ui/confirm_sheet.js`, `src/services/date_plans.js`, `app.js` (`applyView`, `renderTimeline`, `showToast`, `openMemoryDialog`, `submitMemoryForm`, `getDeviceGoogleMapsUrl`). I also checked the UI checks mapped to M3 tasks (UI-4, 5, 6, 7, 8, 9, 15–20, 23, 24, 26, 27, 28) against spec §4.7–4.11.
- **Summary:** Critical 0 · High 0 · Medium 2 · Low 4

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh 2>&1 \| tail -5` | `343 passed, 0 failed`. (The jsc runner exits 0 even when tests fail, so the summary line is the evidence.) |
| `sh scripts/test.sh > <scratch>/t.log 2>&1; echo "exit=$?"; grep -c FAIL <scratch>/t.log` | `exit=0`; `0` FAIL lines |
| `git diff --stat` | 11 files changed. This matches the coder's list, plus `docs/.DS_Store` and the plan |
| Scratch jsc probe: loads the real `src/ui/app_shell.js`, stubs `IntersectionObserver`, then calls `AppShell.prototype.observeMonthLabels` first on a Moments container and then on a Hẹn hò panel | exit 0; `after timeline render, moments observed: true` then `after Hen ho render, moments observed: false, dates observed: true` |
| `grep -n "observeMonthLabels" app.js src` | Only two callers: `app.js:1489` (`renderTimeline`) and `src/ui/dates_controller.js:447` |
| `grep -rn "action-menu\|popover" src/ui/*.js app.js index.html` | The menu is only `index.html:660` `<div id="action-menu" class="action-menu" role="menu" hidden>`. It is never moved into a dialog and is not a popover |

Static review covered all of `src/ui/dates_controller.js`, the plan section of `src/ui/date_templates.js` (L150–L313), the full `app.js` diff, the `index.html` diff and the `dates.css` diff. The scratch probe and log were written to the session scratchpad and deleted afterwards. No browser tool was available.

## Findings

### [BUG-01] Visiting Hẹn hò stops the sticky Moments month labels from getting their background
- **Severity:** Medium
- **Category:** Logic
- **Confidence:** Confirmed (the observer hand-over was reproduced with the jsc probe and the missing re-observe was traced in the code; the visual result was not seen in a browser)
- **Location:** `src/ui/dates_controller.js:L445-L447`, `src/ui/app_shell.js:L294-L306`, `app.js:L2069-L2077`
- **Evidence:**
  ```js
  // app_shell.js:294-296 — one shared observer
  observeMonthLabels(container) {
    if (typeof IntersectionObserver === "undefined") return;
    if (this.monthObserver) this.monthObserver.disconnect();
  // dates_controller.js:445-447 (new in M3)
  const panel = this.byId("dates-panel-" + this.route.datesTab);
  const shell = this.doc.defaultView ? this.doc.defaultView.appShell : null;
  if (panel && shell && this.route.datesTab !== "ideas") shell.observeMonthLabels(panel);
  ```
  `applyView` (`app.js:2069-2077`) has branches for places, dates and be, but not for moments. Only `renderTimeline` (`app.js:1489`) re-observes the Moments labels. Probe output: `after Hen ho render, moments observed: false`.
- **Expected:** Moments month labels keep toggling `.is-stuck` (`moments.css:214`, `background: var(--c-glass)`) after the user switches Moments → Hẹn hò → Moments.
- **Actual:** Rendering a Hẹn hò plan panel disconnects the shared observer from the Moments labels. Going back to Moments does not re-render the timeline. The sticky labels (`position: sticky`, `moments.css:205-213`) stay transparent while feed cards scroll under their text. This lasts until something else calls `renderTimeline` (a save or a sync poll). In the other direction, a `renderTimeline` from a poll while Hẹn hò is open (`app.js:3274`, `:3302`) takes the observer away from the plan labels.
- **Root cause:** `AppShell` has one `monthObserver` for the whole app. Task 3.3 tells the controller to call `observeMonthLabels(panel)` but does not account for the observer being shared.
- **Impact:** A visible regression on the main Moments screen (overlapping text under sticky labels) after any visit to Hẹn hò. No data is affected.
- **Fix hint (optional):** Give each container its own observer, or re-observe the active view's labels on every view switch.
- Route: triage — S:n F:y I:n P:y X:n R:n C:n

### [BUG-02] The detail sheet's ⋯ menu opens behind the modal sheet, so Hủy / Xóa / Mở lại / Sửa cannot be reached there
- **Severity:** Medium
- **Category:** Logic
- **Confidence:** Likely (follows from how HTML `showModal()` works; not run in a browser)
- **Location:** `src/ui/dates_controller.js:L937-L943` (`showModal`), `:L981-L984`, `:L991-L1000` (`openPlanMenu` → `root.actionMenu.open`), `src/ui/date_templates.js:L288-L293` (⋯ in the detail actions), `index.html:L660`, `src/ui/action_menu.js:L69-L84`
- **Evidence:**
  ```html
  <!-- index.html:660, a plain div in <body> -->
  <div id="action-menu" class="action-menu" role="menu" hidden></div>
  ```
  ```js
  // dates_controller.js:941-942
  const modal = this.byId("date-detail-modal");
  if (!modal.open) modal.showModal();
  ```
  `action_menu.js` fills that div and positions it with `position: fixed; z-index: 100000` (`components.css:253-261`). It never moves the div into the open dialog and never uses the top layer.
- **Expected:** Spec §4.8: planned → ⋯ (Hủy buổi hẹn · Xóa); done → ⋯ (Mở lại · Xóa); cancelled → ⋯ (Sửa · Xóa), all usable from the detail sheet.
- **Actual:** `showModal()` puts `#date-detail-modal` in the top layer and makes the rest of the document inert. No z-index can raise the body-level `#action-menu` above the top layer, so it is drawn under the sheet. Being inert, it cannot be clicked, and `first.focus()` (`action_menu.js:83-84`) fails. The ⋯ button in the detail sheet therefore does nothing visible. On a done plan, "Mở lại" is reachable only from the card menu. On a cancelled plan, "Sửa" is reachable only from the card menu. On every plan, Hủy and Xóa are unreachable from the detail sheet.
- **Root cause:** The action menu was built for in-page anchors. Task 3.3 maps `plan-menu` with `where = "detail"` to `actionMenu.open` inside a modal dialog without covering this case.
- **Impact:** The documented detail-sheet actions cannot be used from the detail sheet; the card ⋯ is a workaround. No data is affected.
- **Fix hint (optional):** Open the menu inside the top layer (popover, or a node appended to the open dialog).
- Route: triage — S:n F:y I:n P:y X:n R:n C:y

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/styles/dates.css:L156` | `.date-card + .month-label` never matches: every month group wraps its cards in `<div class="dates-list">` (`dates_controller.js:L418-L419`), so a label never directly follows a card. |
| BUG-L2 | `tests/unit/ui/test_dates_controller.js:L400-L408` | Task 3.5 asks for `now = new Date(2026, 11, 19, 18, 0)` with a plan today. The test uses the default 10:00 fixture (`:L11`), so the "today, later in the day" home-card case named in the plan is not covered as written. |
| BUG-L3 | `src/ui/dates_controller.js:L873-L881` | Adding the 10th checklist item disables `#date-checklist-input` (via `renderFormChecklist`) and then calls `input.focus()` on the disabled input. Focus falls to `<body>`, against "keeps focus in the input". Likely; not seen in a browser. |
| BUG-L4 | `src/ui/dates_controller.js:L1011-L1013`, `:L1080` | The undo toasts after cancel or done call `reopenPlan(id)` with no time limit while the toast is visible. If the plan was deleted in the meantime, the call returns `{ok:false}` silently (safe, but the user gets no feedback). |

## Test gaps
- None of the M3 DOM paths have a test: plan sheet submit and busy reset, detail sheet render and checkbox toggle, done sheet, home-card click, `afterPlanSaved` segment switch and highlight. Only the non-DOM methods (`doc: null`) and source-text static checks are covered. Neither finding above could be caught by the current tests.

## Not verified
- All M3 Browser check blocks (Tasks 3.2–3.5): not run, because no browser tool was available. That includes UI-4 (last card above the FAB), UI-9 (skeleton height), UI-24 (text zoom), NHS at 320 px, focus handling, the heart-burst origin and the 60 s home-card refresh.
- BUG-02 is reasoned from the HTML top-layer rules and was not seen in a browser. The visible half of BUG-01 (transparent sticky label) was not seen in a browser either.
