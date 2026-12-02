# Bug Report: dating-app-job4, Milestone 2 (Bạn chọn gì, Thật lòng hay thử thách, thẻ câu hỏi hôm nay)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ fcf8bef + uncommitted M2 working tree
- **Scope:** Milestone 2 (Tasks 2.1, 2.2, 2.3) of `docs/plans/2026-12-02-dating-app-job4.md`: the changed files listed in `docs/room/out/10-coder.md` and their direct callers in `app.js` (`applyAuthMode`, `applyView`, settings save, `initQuestions`).
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 5

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `656 passed, 0 failed`, `exit=0` |
| `sh scripts/test.sh \| tail -n 3` | `656 passed, 0 failed` (no FAIL lines) |
| `git diff --stat` | 16 files changed, 835 insertions(+), 103 deletions(-); matches the coder's changed-file list |
| Scratch probe (jsc, loads `SOURCE_FILES` from `tests/run_tests.js`, `doc: null` controller, deleted afterwards) | P1: after a daily hand-over save with the pick in `ask`, `todayCards()` = daily `reveal` + pick `ask` with `form: null`, `handOverOpen()` false, a pick tap saves `who: "one"`; P2: `answersError = true` → `homeCardView().line` = `Hai đứa chưa ai trả lời`; P3: home aria-label = `Câu hỏi hôm nay: Ban co vui khong?. X` |
| Not executed: Browser checks of Task 2.3 | no browser tool in this session |

There is no lint or type checker in this project (plan §Final verification).

Static analysis covered: `git diff` of `src/services/question_seed.js`, `src/services/couple_questions.js`, `src/ui/question_templates.js`, `src/styles/questions.css`, `src/ui/route.js`, `sw.js`, `index.html`; full read of `src/ui/questions_controller.js`; the test diffs of `test_questions_controller.js`, `test_static_assets.js`, `test_route.js`; `app.js:595-623` (`applyAuthMode`), constructor `app.js:170-208`, `initAuth` around `app.js:394`; `src/services/date_ideas.js:166-181` (`pickRandomIdea`, `rememberShownIdea`); `src/ui/calendar_controller.js:314-379` (reference home-card pattern); `src/styles/base.css:47,103` (`[hidden]` and `.couple-only` rules).

Checked and found consistent with the plan: D14 panel-wide hand-over rule and chaining for both decks (`questions_controller.js:145-152`, `:201-209`), D15 stale-form rule for pick (`usableForm`, `:123-128`), the pick form never renders `Bạn chọn:` or a pressed own choice during a `them` hand-over (draft `""`), celebrate waits for the last hand-over save (`:511-515`), `#questions/games` parse/build (`route.js:40-54`), games draw window of 5 per deck (`:261-270`), home card hidden for guests (`homeCardView` `:373-378`, `lock` `:404-415`, `body.is-guest .couple-only`), `refresh()` re-renders the home card after a save and after settings save (`app.js:1130`), version 8.3 everywhere (static test green), seed content (40 pairs, 20 + 20 cards, no names, links, banned words found on reading).

## Findings

No Critical, High or Medium finding.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `src/ui/questions_controller.js:201-209` (`chainHandOver`) | Chaining only follows a deck in `wait`. If the phone owner has answered the daily question but not the pick (pick in `ask`), after the partner's hand-over save the panel shows the owner's own pick form (`Bạn chọn gì?`, `<tên> chưa chọn`) while the partner still holds the phone; a tap there is saved as the owner's pick (probe P1: `who=one`). Recoverable ("Đổi lựa chọn" until both pick) and the card text names the partner as not yet picked; the plan does not cover this case. Confidence: Confirmed (behaviour), impact Possible. |
| BUG-L2 | `src/ui/questions_controller.js:373-378` (`homeCardView`) | Ignores `answersError`: with unreadable stored answers the Moments card says `Hai đứa chưa ai trả lời` (probe P2) while the view itself shows the error state. |
| BUG-L3 | `src/ui/question_templates.js:209` (`questionHomeCardHtml`) | The aria-label is `Câu hỏi hôm nay: <câu hỏi>. <dòng>`; every daily question ends with `?`, so screen readers get `…?. …` (probe P3). Plan-caused (§Copy, Q8 wording). |
| BUG-L4 | `src/ui/questions_controller.js:352-362` (`render`), `:400` (`bindHomeCard` interval) | Focus is restored only for `#q-daily-input`. Any `refresh()` (sync pull, settings, auth) while focus is on a pick option or `#q-game-text`, and the 60 s home-card re-render while the home card has focus, drop focus to `<body>`. Same pattern as `calendar_controller.js:377`. |
| BUG-L5 | `src/ui/question_templates.js` (`questionGameHtml`, `role="status"` paragraph) and `questions_controller.js:348` | The live region is recreated by `innerHTML` on every render with its text already inside, so screen readers often do not announce it; mitigated because `q-draw` moves focus to `#q-game-text`. |

## Test gaps
- No test drives the DOM handlers `submitPickChoice`, `celebrateReveal`, `renderHomeCard` with a document, or the `q-pick` / `q-draw` click paths (`questions_controller.js:466-515`); they are covered only by the Task 2.3 Browser check, which was not run.
- Existing M1 test line `tests/unit/ui/test_questions_controller.js:141` changed from `["daily"]` to `["daily", "pick"]` (coder Deviation). This is not a weakening (it is the new correct state), but it is outside the plan's E1–E8 list; recorded for the triager/plan owner.

## Not verified
- Task 2.3 Browser check (layout at 320/375/430 px, NHS with three segments, heart burst, real focus movement, screen-reader output) — no browser tool.
- Sync behaviour of pick answers — Milestone 3, not in scope.
