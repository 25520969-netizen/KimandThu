# Bug Report: dating-app-job4, Milestone 1 (Hỏi nhau: daily question)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ e3370a9 + uncommitted M1 working tree
- **Scope:** Milestone 1 of `docs/plans/2026-12-02-dating-app-job4.md` (Tasks 1.1 to 1.5): the files listed under "Changed files" in `docs/room/out/05-coder.md` and their direct callers (`app.js` wiring, `app_shell.js`)
- **Summary:** Critical 0 · High 0 · Medium 1 · Low 3

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh` (full output) | `622 passed, 0 failed`; 0 `FAIL` lines; exit 0 (jsc always exits 0, see plan D10) |
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `622 passed, 0 failed`, `exit=0` |
| `git diff -U0 tests \| grep -E '^-[^-]'` | exactly 2 removed lines: E1 (`"src/styles/wishes.css"];`) and E2 (`"src/ui/wish_templates.js": readText(...) };`) |
| `git diff -U0 tests/run_tests.js \| grep -E '^[-+][^-+]'` | 8 inserted lines only, none removed |
| Scratch jsc script (deleted afterwards) loading `local_date`, `escape_html`, `vi_format`, `calendar_month`, `question_seed`, `couple_questions`, `dates_store`, `icons`, `question_templates`, `route`, `questions_controller` | reproduced BUG-01 and BUG-L1 (output quoted below) |
| No lint or type checker exists in this project (plan, Final verification) | not executed |
| Browser behaviour (render, focus, bindDom) | not executed: no browser tool |

Static analysis covered: `src/services/couple_questions.js`, `src/ui/questions_controller.js`, `src/ui/question_templates.js`, `src/styles/questions.css`, the M1 diff of `app.js`, `src/adapters/dates_store.js`, `src/ui/app_shell.js` (incl. `bindSegmented`, `updateFab`), `src/ui/route.js`, `src/ui/icons.js`, `sw.js`, `index.html` (`#view-questions`, Hẹn hò title row, script/link tags), `src/utils/escape_html.js`, `src/styles/base.css:47` (`[hidden]` rule).

Checked and found correct: reveal rule (no answer text with a form; D14 panel-wide hand-over filter; D15 stale-form drop), deterministic daily item, store backup of unreadable data (`loadList` filters non-records), escaping of every name/question/answer/draft/`data-day`, guest lock and `applyView` guard, FAB hidden on `questions`, Hẹn hò tab highlight, keyboard roving on the new tablist (global `bindSegmented`), `[hidden]` honoured despite `.questions-me { display: flex }` (`base.css:47` uses `!important`), sw precache of the five new files, version 8.2.

## Findings

### [BUG-01] An open form survives midnight and saves its text as the answer to the next day's question
- **Severity:** Medium
- **Category:** Edge case
- **Confidence:** Confirmed
- **Location:** `src/ui/questions_controller.js:L99-L105` (`usableForm`), `:L163-L167` (`setDraft`), `:L183-L207` (`submitAnswer`), `:L48-L50` (`todayIso`)
- **Evidence:**
  ```
  rollover: typed for q-046 (Điều gì người kia làm khiến bạn thấy được quan tâm?), saved as day 2026-12-19 questionId q-047
  handover next day: mode=ask form={"for":"them","draft":""} handOverOpen=true
  ```
- **Reproduction:** scratch jsc script: controller with `now` = 2026-12-18 23:59, `me` "one"; `setDraft("daily", "...")`; move `now` to 2026-12-19 00:01; `submitAnswer("daily", "me", forms.daily.draft)`. Second case: on 2026-12-18 save An's answer, `openForm("daily", "them")`, move to 2026-12-19, `cardView("daily")`.
- **Expected vs actual:** expected the form (and its draft) to belong to the day/question it was opened for, so text typed for yesterday's question is not filed under a different question; actual: `forms.daily` carries no day, `usableForm` re-validates it against the new day, and `submitAnswer` saves the draft under the new day's `questionId` (q-047) although the user read and answered q-046 (the screen is not re-rendered at midnight). A hand-over form opened yesterday also stays open the next day (panel shows only Bình's hand-over form while An has not answered that day).
- **Root cause & impact:** the form state has no `day`; every method recomputes `todayIso()` at call time. A couple answering late in the evening (a likely time for this feature) can store an answer that does not match its question; once both answered it locks and the mismatch is permanent and, after M3, synced to the partner.
- **Fix hint (optional, one line):** store the day in `forms[deck]` and treat a form whose day is not today as unusable (closed).
- `Route: triage — S:n F:n I:n P:y X:y R:n C:n`

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/services/couple_questions.js:L53-L56`, `:L94-L95` | `answersForDay` matches by `deck/day/who` (first hit) but `saveAnswer` upserts by `id`; a stored record for the same deck/day/who with a non-canonical id (hand-edited or foreign data) makes every edit create a second record that is never shown. Confirmed by scratch script: `dup: saved id=ans-daily-2026-12-19-one shown mine=cũ count=2`. Not reachable from M1 UI. |
| BUG-L2 | `src/ui/questions_controller.js:L373-L383` | After a `missing` error the `#q-daily-error` message stays visible while the user types; it only disappears on the next re-render. Static reading; not run in a browser. |
| BUG-L3 | `src/ui/question_templates.js:L35-L42` | If Settings has the same name (after trimming) for both partners, the choose card shows two identical buttons with no way to tell "one" from "two". Static reading. |

## Test gaps
- No test covers a day change between opening a form and saving it (BUG-01) — `tests/unit/ui/test_questions_controller.js`.
- DOM paths (`render`, `bindDom`, `onClick`, `submitDailyForm`, focus/caret restore, `celebrateReveal`, offline toast) are only covered by `doc: null` no-throw tests and static source checks — `src/ui/questions_controller.js:L247-L397`.

## Not verified
- Task 1.5 Browser check (layout at 320/375/430 px, focus keeping on `refresh()`, heart burst, offline toast, guest unlock sheet, back navigation, console errors) — no browser tool in this session.
- Seed content wording (tone, theme interleaving beyond what `test_question_seed.js` checks) — not reviewed line by line.
