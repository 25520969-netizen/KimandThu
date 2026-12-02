# Bug Report: dating-app-job4, Milestone 1 (Hỏi nhau: daily question), recheck r2

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ e3370a9 + uncommitted M1 working tree (after the BUG-01 fix in `docs/room/out/08-coder.md`)
- **Scope:** recheck of BUG-01 and the coder's changed files: `src/ui/questions_controller.js`, `tests/unit/ui/test_questions_controller.js`, the plan's `## Deviations` entry; direct callers in `app.js` (`this.questions` at `app.js:611, 622, 1130, 1735-1739, 2139-2140`)
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 4

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh` (full output saved to scratch, then deleted) | last line `624 passed, 0 failed`; `grep -c FAIL` → 0 |
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `624 passed, 0 failed`, `exit=0` |
| `git diff -U0 tests \| grep -E '^-[^-]'` | exactly 2 removed lines: E1 (`"src/styles/wishes.css"];`) and E2 (`"src/ui/wish_templates.js": readText(...) };`) |
| Scratch jsc script (deleted afterwards) loading `local_date`, `escape_html`, `vi_format`, `calendar_month`, `question_seed`, `couple_questions`, `dates_store`, `icons`, `question_templates`, `route`, `questions_controller`, with a minimal fake `doc` so `render()` runs | cases A–E below |
| No lint or type checker exists in this project | not executed |
| Browser behaviour | not executed: no browser tool |

Scratch script output (A–E):
```
A rendered q: Điều gì người kia làm khiến bạn thấy được quan tâm? formsDay 2026-12-18
A submit: {"record":null,"error":"closed"} items 0 formsDay ""
A rerender q: Bạn muốn cùng người kia thử một môn thể thao hay trò chơi nào? formsDay 2026-12-19
A second:  q-047 2026-12-19
B after refresh: forms {"daily":null} formsDay 2026-12-19 draft in html false
C openForm me: true {"daily":{"for":"me","draft":""}} 2026-12-19 html has yesterday false
D after cancel formsDay 2026-12-19 {"daily":null}
E (no render, no draft) submit:  q-047
```
- A: the panel was rendered at 23:58 (q-046), and the user typed only after midnight. The submit returns `closed` and saves nothing; after the re-render the new question shows, and the next submit saves q-047 for 2026-12-19. The case where the screen is on display but no draft was typed before midnight is covered because `renderPanels` stamps the day.
- B: a background `refresh()` after midnight drops the stale draft and renders the new day (see BUG-L4).
- C and D: `Sửa` or `Hủy` on yesterday's screen re-renders the new day; nothing from yesterday is kept.
- E: a controller with `doc: null` that never rendered and has no draft saves for the new day. This is correct because no stale screen exists.

Static analysis: `src/ui/questions_controller.js:53-66` (`resetForms`, `formsStale`, `dropStaleForms`), `:116-121` (`usableForm`), `:159-174` (`openForm`), `:181-186` (`setDraft`, never moves a set day forward), `:194-202` (`chainHandOver`), `:205-233` (`submitAnswer`, stale check before `dayState`), `:314-324` (`renderPanels`). `forms` is reset only through `resetForms`, so `formsDay` is reset at the same time (`constructor` :30-31, `load` :46, `chooseMe` :89, `clearMe` :97). The `forms[deck]` shape `{ for, draft }` is unchanged. `app.js` only calls `lock`, `refresh`, `init`, `setRoute`, `show` and `routeState`; none of these bypasses the stale check.

## Fixed since last report
- **BUG-01**: confirmed fixed. The new tests `test_questions_controller.js:202-211` (draft across midnight) and `:213-224` (hand-over form across midnight) pass in the 624-test run, and scratch cases A–D cover the DOM path (`render` → `renderPanels` stamps the day).

## Findings
None open at Critical, High or Medium.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/services/couple_questions.js:L53`, `:L90` | Still open, unchanged from r1. `answersForDay` matches by deck/day/who but `saveAnswer` upserts by `id`, so a stored record with a non-canonical id makes edits create a hidden second record. The M1 UI cannot reach this. |
| BUG-L2 | `src/ui/questions_controller.js:L409-L413` | Still open, unchanged from r1. Once shown, `#q-daily-error` stays visible while the user types and disappears only on the next re-render. Found by reading the code; not run in a browser. |
| BUG-L3 | `src/ui/question_templates.js:L40-L41` | Still open, unchanged from r1. If both Settings names are the same, the choose card shows two identical buttons. Found by reading the code. |
| BUG-L4 | `src/ui/questions_controller.js:L317`, `:L205-L209` | New, and this is the intended behaviour. Text half-typed before midnight is dropped silently, with no toast, by the first `refresh()`/submit after midnight (scratch case B, case A). This is what the triage chose ("The stale text is dropped", `docs/reports/2026-12-02-triage-dating-app-job4-m1-t1.md`). It is recorded only because it is an exception to Review focus 4, "never wipes a half-typed answer". |

## Test gaps
- The DOM path of the fix (`renderPanels` stamping `formsDay`, so that a screen rendered before midnight with no draft is treated as stale) has no project test. Only the scratch case A above covered it.
- No test for `openForm`/`cancelForm` on a stale screen (scratch cases C, D).

## Not verified
- Task 1.5 browser check: not run (no browser tool).
- The coder's handoff says the new tests were written after the fix, so no one saw them fail first.
