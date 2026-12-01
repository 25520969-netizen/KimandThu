# Bug Report: dating-app Milestone 2 (round 2, recheck)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ 5175ddd (plus uncommitted M2 changes)
- **Scope:** Recheck of Milestone 2 after the fix for BUG-01. Files changed by the coder, as listed in `docs/room/out/21-coder.md`: `src/ui/dates_controller.js` (`bindPickSheet`) and `tests/unit/ui/test_static_assets.js`. I also checked the direct caller `AppShell.requestClose` (`src/ui/app_shell.js:L143-L145`) and the markup at `index.html:L337-L350`, against Task 2.4 and UI-13.
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 5 (carried over, unchanged)

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh > <scratch>/t.log 2>&1; echo "exit=$?"` | `exit=0`; `304 passed, 0 failed`; `grep -c FAIL` on the log → `0` |
| `sed -n 470,500p src/ui/dates_controller.js` | Line 482: `this.byId("cancel-idea-pick-btn").addEventListener("click", () => modal.close());` |
| `grep -n 'cancel-idea-pick-btn\|id="idea-pick-modal"' index.html` | `337` dialog, `350` button. The button sits inside the dialog, so `requestClose`'s `dialog.querySelector('[id^="cancel-"]')` finds it |
| Scratch jsc probe: loads the real `dates_controller.js` with a fake doc, runs `bindPickSheet()`, fires the cancel click | exit 0; `listeners=1 closed=1 open=false opener focused=1` (the dialog closes, and the existing `close` listener focuses `#idea-random-btn`) |
| Same probe, `requestClose` sequence (click cancel, then `if (dialog.open) dialog.close()`) | `requestClose path closes=1`: no double close and no recursion |
| `grep -n` for the BUG-L1 / L3 code (`reset-filters`, `p.id === selectedId`) | Still present at `dates_controller.js:331` and `date_templates.js:136`: the Low items are unchanged |

Static analysis covered: `bindPickSheet` / `openPick` (`dates_controller.js:L478-L499`), the new test at `test_static_assets.js:L610-L613`, and `app_shell.js:L135-L145`. Scratch probe and log were written to the session scratchpad and deleted afterwards.

## Fixed since last report
- **BUG-01** ("Để sau" on the pick sheet did nothing). Confirmed fixed: `src/ui/dates_controller.js:L482` binds the click to `modal.close()`. The probe shows the sheet closes and focus returns to "Bốc ý tưởng" through the existing `close` listener (UI-13). The `requestClose` path closes the sheet once.

## Findings
None at Critical, High or Medium.

## Low-severity items
Carried over from round 1; not escalated, and not changed in this round. After line 482 was added, the line numbers in `dates_controller.js` past L481 are shifted by +1.

| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/dates_controller.js:L331` (`reset-filters`), `:L341` (`hideRandomEmpty`) | "Xem tất cả" resets the filters but does not hide `#idea-random-empty`, so a stale "no match" line can remain. |
| BUG-L2 | `src/ui/app_shell.js:L50-L61` (`updateFab`) | On a reload at `#dates/ideas` with synchronous `applyView`, the FAB may stay hidden because `root.journeyApp` is not yet assigned. Likely; not reproduced (browser-dependent). |
| BUG-L3 | `src/ui/date_templates.js:L136` (`placeOptionsHtml`) | Strict `p.id === selectedId`; a non-string place id is never pre-selected. Possible. |
| BUG-L4 | `src/ui/dates_controller.js:L270-L273` (`emptyKind`) | Yêu thích plus a budget filter that excludes every favourite shows the "no favourites yet" message with no reset button. |
| BUG-L5 | `src/ui/dates_controller.js:L191-L200`, `:L222-L227` | A failed `saveIdeas` during delete or undo fails silently, and undo still returns `true`. |

## Test gaps
- The BUG-01 regression test (`test_static_assets.js:L610-L613`) is a source-text regex. It proves that the binding exists, not that a click closes the dialog. There is still no DOM-level test for `DatesController` sheets (as noted in round 1).

## Not verified
- The Task 2.4 browser check (closing the pick sheet via "Để sau" returns focus to "Bốc ý tưởng" in a real browser) was not run: no browser tool here. The behaviour was checked only with a fake-DOM probe.
- The other round-1 browser items (UI-1, 2, 13, 24, 25, 26) are still not run, for the same reason.
