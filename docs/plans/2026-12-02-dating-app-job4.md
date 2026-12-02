# Plan: Hỏi nhau — daily couple questions and games (Roadmap item 4)

- **Status:** APPROVED
- **Source:** `docs/room/request.md` (job 4 request: "Hãy chọn hạng mục giá trị cao nhất trong lộ trình mà chưa làm xong … gói gọn trong 2–4 milestone, mỗi milestone để app ở trạng thái chạy được."), `docs/room-autopilot/request-original.md` (binding constraints 1–8), `docs/advice/2026-12-01-dating-app.md:89` (Roadmap item 4: "**Câu hỏi và trò chơi cho cặp đôi** (3-4 milestones): daily question with both answers revealed together, "would you rather", truth/dare style cards from a fake seed set; answers synced, history viewable."), `docs/advice/2026-12-01-design-dating-app.md` (Hẹn hò component vocabulary and copy rules), `docs/room-archive/*/summary.md` (items 1, 2 and 3 finished). Revised after `docs/reports/2026-12-02-review-dating-app-job4-c1r1.md` (PR-01 to PR-04, D14 to D17).
- **Goal:** Kim and Thư get "Hỏi nhau": one question a day (the same on both phones) and one "Bạn chọn gì?" either-or a day, each person answers on their own phone (or hands over one phone), the partner's answer is shown only after one's own is saved, past days form a history, a "Thật lòng hay thử thách" card deck is there for playing together, a home card shows today's question, and answers sync between both phones, offline-first and backward compatible.
- **Approach:**
  - M1 adds a seed of 60 daily questions, a pure `couple_questions.js` service, answer storage and a per-phone "who am I" choice in the existing dates store, templates, styles, a `QuestionsController` and a couple-only view `#questions` reached from a "Hỏi nhau" button in the Hẹn hò title row. Segments "Hôm nay" and "Đã hỏi". Local only; answers carry "Chưa đồng bộ".
  - M2 adds the daily "Bạn chọn gì?" either-or (same reveal rules), a "Trò chơi" segment with the "Thật lòng hay thử thách" deck, the Moments home card "Câu hỏi hôm nay" and a history summary line.
  - M3 adds sync: outbox type `answer` behind its own capability gate, Kind `answer` rows in the existing `Dates` sheet, additive authenticated GET keys, and the README redeploy note.
- **Stack:** vanilla JS SPA, no build step (`index.html`, `app.js`, `src/**`), IIFE modules that attach to `window`, plain CSS per feature, dependency-free runner `tests/run_tests.js` run by `sh scripts/test.sh` (macOS `jsc`; no Node on this machine), Google Apps Script backend `google-apps-script.js` tested with in-memory fakes.
- **Baseline:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `568 passed, 0 failed`, `exit=0` (run 2026-12-02 on HEAD `e3370a9`; the tree has only `.DS_Store` changes).
- **UI checks:** none. There is no design spec for Roadmap item 4; this plan fixes the UI by reusing the Hẹn hò and Ước mơ components (A1).
- **Global constraints:**
  - No new dependency, framework or build step. New JS files use the IIFE pattern of `src/services/wishes.js` and export only the names listed in the task Interfaces. Every new name was searched for on 2026-12-02 (`grep -rn -i "question\|answer\|hỏi nhau\|thật lòng" src app.js index.html google-apps-script.js sw.js tests` → only unrelated comment hits at `app.js:3477, 3495`): none exists yet.
  - Keep the CSP (`index.html:6`) unchanged: no inline `<script>`, no `on*=` attribute, no `style=` in new markup or templates. Every user or seed string goes through `escapeHtml` in templates (including `aria-label`, textarea content and names), or `textContent` in the DOM.
  - Never call the real backend to write. Do not change `DEFAULT_CONFIG.apiUrl` (`app.js:14`). Do not read, use or write any secret. All test and seed data is fake: test names are "An" and "Bình", never the couple's names.
  - Do not change the stored shape of existing records (memories, places, period, plans, ideas, special days, wishes), any existing localStorage key, or any existing sheet or column. The `Dates` header (`google-apps-script.js:30`) stays as it is; answers are a new `Kind` value in it.
  - Do not use `Intl`, `toLocaleDateString` or `structuredClone` in code the tests load (`src/utils/vi_format.js:2-3`: the `jsc` shell lacks ICU). Never parse an ISO day with `new Date("YYYY-MM-DD")`; days are compared as strings and validated with `parseIsoDate`; day arithmetic uses `isoDayNumber` (`src/services/calendar_month.js:21-35`).
  - New Vietnamese copy is exactly as written in §Copy. Use "Xóa" and "Hủy" (never "Xoá"/"Huỷ"), never "Hoàn thành" (banned in `index.html` by `tests/unit/ui/test_static_assets.js:590-595`), no emoji.
  - Existing tests: exactly eight existing lines change in this job, all named here and nowhere else.
    - **E1** `tests/unit/ui/test_static_assets.js:9`: `"src/styles/questions.css"` is appended to `NEW_CSS` (Task 1.2; a stricter addition: every CSS rule test then also runs on `questions.css`).
    - **E2** `tests/unit/ui/test_static_assets.js:367`: the emoji-in-button sources gain `"src/ui/question_templates.js": readText("src/ui/question_templates.js")` (Task 1.2, stricter addition; the line's closing ` };` moves to the new entry).
    - **E3–E8** the authenticated GET key arrays gain `"answers"` at the end (Task 3.2): `tests/unit/backend/test_apps_script_dates.js:48` and `:49`, `tests/unit/backend/test_apps_script_special_days.js:37` and `:38`, `tests/unit/backend/test_apps_script_wishes.js:45` and `:46`. The new keys are additive and only in authenticated responses; the guest-shape assertions stay unchanged.
    - Nothing is removed, weakened or skipped. Every other test change is a new test. New files are registered in `tests/run_tests.js` by inserting new lines only (Conventions).
  - Every milestone ends with the TEST gate passing and a cache-version bump (`sh scripts/bump_version.sh`). Do not commit, push or deploy (the router commits).
- **Review focus:**
  1. Reveal on screen: the partner's answer is never rendered before one's own answer for that day is saved on this phone; a card that shows a form renders no answer text; while a hand-over form (`for: "them"`) is open on any deck, the today panel shows only the card(s) with a hand-over form, and after a hand-over save the next deck that still waits for the partner opens its hand-over form at once ("pass the phone" must never show the other answer, on either card, D14); answers lock once both exist, and an open form disappears when they do (D15); past days are read-only.
  2. Same question on both phones: the daily item comes from `isoDayNumber(today) mod length` (UTC arithmetic on the ISO string, no timezone off-by-one), and once anyone answered, the earliest stored `questionId` wins.
  3. Navigation and guests: `#questions` is couple-only (guests get the unlock sheet, then Moments), the Hẹn hò tab stays highlighted, no FAB, a failed `QuestionsController` falls back to Hẹn hò and never breaks the app; the exact substrings the existing wishes tests look for stay in place.
  4. Draft safety: a background `refresh()` (sync pull, settings save, auth change) never wipes a half-typed answer or steals focus from it.
  5. Sync (M3): answers have their own gate (`answersBackendReady`); a backend deployed for job 3 answers `"ignored"` to an unknown type (`google-apps-script.js:438-439`) and the engine then drops the entry (`src/services/sync_engine.js:123-126`), so an `answer` entry is never sent before an authenticated GET returns `answers`; a pull never confirms an `answer` upsert; the guest GET is unchanged; `deleted.answers` exists so a row marked deleted by hand cannot crash `doGet` (`google-apps-script.js:524-526`).

> Coder: execute tasks in order, tick each checkbox when its step is done and its Verify passes, log any deviation in §Deviations. **Browser check** blocks are not steps: never tick or edit them; report them per BC rule 8. Line numbers were checked on 2026-12-02 against HEAD `e3370a9`; they shift after edits, so always locate code by the symbol or selector named next to the range.

## Conventions used by every task

- **TEST:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → prints `<n> passed, 0 failed` and `exit=0`. The exit code of `sh scripts/test.sh` alone is not evidence: under `jsc`, `quit(1)` still exits 0 (job-3 plan, Conventions), so the runner's `quit(code)` (`tests/run_tests.js:149`) has no effect. "Expect FAIL" means: `sh scripts/test.sh | tail -n 15` shows `≥ 1 failed` with `FAIL` lines naming the new tests, or a load error naming the not-yet-created file; the TEST gate then prints nothing and `exit=1`. `<n>` grows with every task and never drops below the previous task's count.
- **Register files by inserting lines only** (`tests/run_tests.js`). `SOURCE_FILES` (`:18-54`): `"src/services/question_seed.js",` and `"src/services/couple_questions.js",` after `:38` (`wishes.js`), `"src/ui/question_templates.js",` after `:46` (`wish_templates.js`), `"src/ui/questions_controller.js",` after `:52` (`wishes_controller.js`; `:53` `calendar_controller.js` stays the last element). `TEST_FILES` (`:55-96`): `"tests/unit/services/test_question_seed.js",` and `"tests/unit/services/test_couple_questions.js",` after `:75` (`test_wishes.js`), `"tests/unit/backend/test_apps_script_answers.js",` after `:80` (M3), `"tests/unit/ui/test_question_templates.js",` after `:86`, `"tests/unit/ui/test_questions_controller.js",` after `:89`.
- **Names in test files:** every file is run by an indirect `eval` (`tests/run_tests.js:153-154`), and `test(name, fn)` runs `fn` at once (`:107-114`). Top-level `function` declarations become shared globals, so reuse `dtFakeStorage` (`tests/unit/adapters/test_dates_store.js:3-9`) and `createGasHarness` (`tests/unit/backend/test_apps_script.js:3`) and never copy them; files registered before `test_dates_store.js` (the seed and service tests) must not call `dtFakeStorage`. Top-level `const` names are local to their file, so each new file defines its own constants. Prefixes (checked free on 2026-12-02): `QD_`/`qd…` (seed), `QS_`/`qs…` (service), `QT_`/`qt…` (templates), `QC_`/`qc…` (controller), `GA_`/`ga…` (backend).
- **Static tests** go at the end of `tests/unit/ui/test_static_assets.js` and reuse `indexHtml`, `swSource`, `appSource`, `NEW_CSS`, `readText`; one CSS rule is pulled out with `css.match(/<escaped selector>\s*\{[^}]*\}/)` as the existing tests do; code slices use `appSource.slice(appSource.indexOf("<method>("), …)` as `test_static_assets.js:905-924` does.
- **Controller tests** (`tests/unit/ui/test_questions_controller.js`) build `new QuestionsController({ app: qcApp(), store, now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null })` and call `init()`. `qcApp(extra)` returns `{ isAuthenticated: true, currentView: "questions", config: { partnerOne: "An", partnerTwo: "Bình" }, …extra }`. Fixture answers are written with `store.saveAnswers([...])` and the identity with `store.saveQuestionMe("one")` before `init()`. Non-DOM methods must work with `doc: null`; `render`, `refresh`, `show`, `lock` return at once without a document. Capture queue calls by overriding `ctrl.queueRecord` (never by asserting that `app.sendToBackend` is unused, because Task 3.3 changes that).
- **Fixture dates** (checked with Python in this session): "now" is `new Date(2026, 11, 19, 10, 0)`, a Saturday, so `todayIso` is `2026-12-19` (`T7 19/12`); 2026-12-18 is a Friday (`T6 18/12/2026`), 2026-12-17 a Thursday. `isoDayNumber`: 2026-12-17 → 20804, 2026-12-18 → 20805, 2026-12-19 → 20806, 2026-12-20 → 20807. So with 60 daily questions today is index 46 (`q-047`), yesterday index 45 (`q-046`); with 40 either-or pairs today is index 6 (`p-007`); with a 3-item list today is index 1, 2026-12-18 index 0, 2026-12-20 index 2, and 1969-12-31 (day −1) index 2.
- **Browser check (BC):** same procedure as `docs/plans/2026-12-01-dating-app.md:42-75` (steps 1–8, NHS, EFS), used unchanged. Its `app.js` line numbers refer to an older HEAD; the behaviour it relies on is the same on `e3370a9` (`syncFromBackend` returns early on an empty `apiUrl`, `app.js:3351`). BC 5a removes every outbox entry; answers, like plans and wishes, stay in localStorage. Blocks are plain bullets, never ticked. With a browser tool, run them and quote the results in the handoff note; without one, list each block under `## Not verified` as `Task N.M Browser check: not run (no browser tool)`. Blocks not run are the owner's manual checklist.

## Requirements of this job

| ID | Requirement | Acceptance (testable) |
|----|-------------|-----------------------|
| Q1 | "Hỏi nhau" is a couple-only view (`#questions`, `#questions/history`; M2 `#questions/games`) opened from a "Hỏi nhau" button in the Hẹn hò title row; "‹ Hẹn hò" goes back; the Hẹn hò tab stays highlighted; no FAB; a guest on `#questions` gets the unlock sheet, then Moments | route, static and app tests; BC |
| Q2 | Each phone remembers who is using it ("Ai đang dùng điện thoại này?", the two names from Settings); "Đổi" changes it; stored on the phone only, never synced | store, controller and template tests; BC |
| Q3 | One daily question, the same on both phones for the same local day (deterministic from the day; the earliest stored answer's question wins); a built-in seed of 60 fake, generic questions | seed and service tests |
| Q4 | Answer rules: answer today (≤ 300 characters); the partner's answer stays hidden until one's own is saved; both show once both answered; one's own answer can be edited until both answered, then it locks; past days are read-only; "<tên> trả lời trên máy này" lets the partner answer on the same phone without seeing the first answer | service, template and controller tests; BC |
| Q5 | History "Đã hỏi <n>": past days with any answer, latest first, both answers with names, "Chưa trả lời" where missing; empty and error states | service, template and controller tests |
| Q6 | (M2) Daily "Bạn chọn gì?" either-or (40 fake pairs) with the same reveal, lock and hand-over rules; "Hai đứa cùng chọn" / "Mỗi đứa một ý"; shown in history | seed, service, template and controller tests; BC |
| Q7 | (M2) "Thật lòng hay thử thách" deck (20 + 20 fake cards) in a "Trò chơi" segment; a draw never repeats one of the last 5 cards of that deck while others exist; nothing is stored | seed, route, template and controller tests; BC |
| Q8 | (M2) Couple-only home card "Câu hỏi hôm nay" on Moments with the answer state; tapping it opens "Hôm nay"; a summary line on "Đã hỏi" | service, template, controller and static tests; BC |
| Q9 | (M3) Answers sync between both phones: outbox type `answer`, own capability gate, Kind `answer` rows in `Dates`, additive authenticated GET keys, a pull never confirms an upsert; the README states the manual redeploy | sync-policy, backend and app tests; README grep |
| Q10 | No regression: all tests green (only E1–E8 change existing lines), CSP kept, tokens-only CSS, escaping, Kẹo Bông card box, precache and version bump each milestone | TEST; static tests |
| Q11 | Won't (now): deleting answers, answering a past day late, questions written by the couple, push reminders, streaks or scores, photos in answers | — |

| ID | Tasks |
|----|-------|
| Q1 | 1.3, 1.4, 1.5 |
| Q2 | 1.1, 1.2, 1.3 |
| Q3 | 1.1, 1.3 |
| Q4 | 1.1, 1.2, 1.3 |
| Q5 | 1.1, 1.2, 1.3 |
| Q6 | 2.1 |
| Q7 | 2.2 |
| Q8 | 2.3 |
| Q9 | 1.1 (payload), 3.1, 3.2, 3.3, 3.4 |
| Q10 | 1.2, 1.4, and the last step of every milestone |

## Data model (fixed here; every task uses these shapes)

- **Answer** (localStorage `journey_answers_v1`), keys in exactly this order: `{ id: "ans-<deck>-<day>-<who>", deck: "daily" | "pick", day: "YYYY-MM-DD" (the local day the question was asked), questionId: string (≤ 40, a seed id), who: "one" | "two" (Settings "Tên người 1" / "Tên người 2"), text: string (≤ 300; "" for pick), choice: "" | "a" | "b" ("" for daily), createdAt: ms, updatedAt: ms, syncState?: "pending" }`. The id is deterministic, so answering again updates the same record and each person's answer is its own record.
- **Who is on this phone** (localStorage `journey_question_me_v1`): the JSON string `"one"` or `"two"`; anything else reads as `""` (not chosen). Never synced.
- **Outbox (M3):** `{ type: "answer", id, deck, day, questionId, who, text, choice, createdAt }`, outbox key `answer:<id>`. There is no delete type (Q11).
- **Backend (M3):** rows in the existing `Dates` sheet with `Kind` = `"answer"`, `Title` = the `questionId` (formula-safe), `Date` = `day`, `DataJson` = the sanitized record. GET (authenticated only) adds `answers: []` and `deleted.answers: []`.

## Seed content rules (Tasks 1.1, 2.1, 2.2)

- File `src/services/question_seed.js`, frozen like `src/services/date_ideas_seed.js:8-11` (`freezeAll`). Ids are stable forever: never reorder, rename or remove an entry; new entries are only appended.
- `DAILY_QUESTIONS` (M1): 60 `{ id: "q-001"…"q-060", text }`; text ≤ 120 characters, ends with `?`. Mix four themes in a repeating order so neighbouring days differ: kỷ niệm của hai đứa, hiểu nhau hơn, ước mơ và tương lai, vui vẻ linh tinh (15 each). Examples: "Khoảnh khắc nào gần đây khiến bạn thấy thương người kia nhất?", "Nếu được đi đâu cùng nhau ngay ngày mai, bạn chọn nơi nào?", "Một thói quen nhỏ của người kia mà bạn thầm thích là gì?".
- `PICK_QUESTIONS` (M2): 40 `{ id: "p-001"…"p-040", a, b }`; each option ≤ 40 characters, no `?`, `a !== b`; shown as "<a> hay <b>?". Examples: `{ a: "Đi biển", b: "Đi núi" }`, `{ a: "Nấu ăn ở nhà", b: "Đi ăn ngoài" }`, `{ a: "Xem phim cả ngày", b: "Dạo phố cả ngày" }`.
- `TRUTH_CARDS` (M2): 20 `{ id: "t-001"…"t-020", text }`, ≤ 140 characters, ends with `?`. Example: "Lần đầu gặp, bạn để ý điều gì ở người kia trước tiên?". `DARE_CARDS` (M2): 20 `{ id: "d-001"…"d-020", text }`, ≤ 140 characters, ends with `.`; safe, free, doable at home within five minutes, no public embarrassment. Example: "Nhìn vào mắt người kia và kể ba điều bạn biết ơn người ấy.".
- Everything: Vietnamese, sentence case, generic ("bạn", "người kia", "hai đứa"), no names, no links, no long numbers, no emoji; tender or playful; nothing sexual, nothing about health or the period, ex-partners, break-ups, alcohol or debt. Tests enforce the checkable parts (Task 1.1, 2.1, 2.2).

## Copy (exact strings)

- Hẹn hò title row button: `Hỏi nhau` (chat icon). View: region `aria-label="Trang hỏi nhau"`, back button `Hẹn hò` (chevron-left icon), title `Hỏi nhau`, tablist `aria-label="Phần hỏi nhau"`, tabs `Hôm nay`, (M2) `Trò chơi`, `Đã hỏi <n>`.
- Me line: `Bạn đang trả lời với tên <tên>` + ` · ` + button `Đổi` with `aria-label="Đổi người đang trả lời"`.
- Choose card: `Ai đang dùng điện thoại này?` / `Mỗi người chọn tên của mình trên máy của mình. Đổi lại được bất cứ lúc nào.` / one button per name.
- Daily card: eyebrow `Câu hỏi hôm nay · <T7 19/12>`; label `Câu trả lời của bạn` or `Câu trả lời của <tên>`; placeholder `Viết vài dòng thật lòng nhé`; error `Viết vài chữ rồi lưu nhé.`; submit `Lưu câu trả lời`; `Hủy`; hand-over hint `Đưa máy cho <tên> trả lời nhé. Câu trả lời của bạn đang được giấu.`; ask status `<tên> đã trả lời · Trả lời để xem nhé` or `<tên> chưa trả lời`; own answer label `Bạn`; buttons `Sửa`, `<tên> trả lời trên máy này`; waiting `Đang chờ <tên> trả lời`; revealed `Hai đứa đã trả lời`; `Chưa đồng bộ`.
- History: eyebrow `<T6 18/12/2026>`; missing `Chưa trả lời`; empty `Chưa có câu hỏi nào đã qua` / `Câu trả lời của hai đứa sẽ nằm ở đây từ ngày mai.`; error `Không tải được câu trả lời. Thử lại nhé.` / `Thử lại`.
- Toasts: `Đã lưu câu trả lời`; offline `Đã lưu trên máy, sẽ đồng bộ khi có mạng.`; failure `Chưa lưu được. Thử lại nhé.`.
- (M2) Either-or card: eyebrow `Bạn chọn gì? · <T7 19/12>`; question `<a> hay <b>?`; option group `aria-label="Chọn một"`; hand-over hint `Đưa máy cho <tên> chọn nhé. Lựa chọn của bạn đang được giấu.`; ask status `<tên> đã chọn · Chọn để xem nhé` or `<tên> chưa chọn`; own pick `Bạn chọn: <lựa chọn>`; buttons `Đổi lựa chọn`, `<tên> chọn trên máy này`, `Hủy`; waiting `Đang chờ <tên> chọn`; revealed lines `<tên>: <lựa chọn>`, then `Hai đứa cùng chọn` or `Mỗi đứa một ý`; history `Bạn chọn gì?`, `<tên>: Chưa chọn`.
- (M2) Games: `Thật lòng hay thử thách` / `Hai đứa thay phiên bốc một lá rồi làm theo nhé.` / buttons `Thật lòng`, `Thử thách` / before the first draw `Chọn một lá để bắt đầu.` / card eyebrow `Thật lòng` or `Thử thách` / status `<Thật lòng|Thử thách>: <lá bài>`.
- (M2) Home card: eyebrow `Câu hỏi hôm nay`; lines `Chọn tên của bạn để trả lời`, `Hai đứa chưa ai trả lời`, `<tên> đã trả lời · Đến lượt bạn`, `Đang chờ <tên> trả lời`, `Hai đứa đã trả lời · Xem nhé`; `aria-label="Câu hỏi hôm nay: <câu hỏi>. <dòng trạng thái>"`. Summary: `Hai đứa đã cùng trả lời <n> câu hỏi` + ` · Cùng chọn <m>/<k> lần` when k > 0.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/services/question_seed.js` | Create (1.1), Modify (2.1, 2.2) | frozen built-in questions, either-or pairs, truth and dare cards |
| `src/services/couple_questions.js` | Create (1.1), Modify (2.1, 2.3) | pure answer logic: daily item, answer upsert, reveal state, history, summary, payload |
| `src/adapters/dates_store.js` | Modify (1.1) | answer list and the per-phone "who" key |
| `src/ui/question_templates.js` | Create (1.2), Modify (2.1, 2.2, 2.3) | pure HTML: choose card, me line, daily and either-or cards, history, games, home card |
| `src/styles/questions.css` | Create (1.2), Modify (2.1, 2.2, 2.3) | Hỏi nhau view, cards, answers, options, deck, home card (tokens only) |
| `src/ui/icons.js` | Modify (1.2) | new `chat` glyph |
| `src/ui/questions_controller.js` | Create (1.3), Modify (2.1, 2.2, 2.3, 3.3) | view, forms, answers, games, home card, sync seam |
| `src/ui/route.js` | Modify (1.4, 2.2) | `#questions`, `#questions/history`, `#questions/games` |
| `src/ui/app_shell.js` | Modify (1.4) | view name, Hẹn hò tab highlight, no FAB |
| `index.html` | Modify (1.4, 2.2, 2.3) | Hẹn hò title row, view, home slot, CSS and scripts |
| `sw.js` | Modify (1.4) | precache new files (version through the bump script) |
| `app.js` | Modify (1.5, 3.3) | view wiring, controller start, guest lock, settings refresh, sync |
| `src/services/sync_policy.js` | Modify (3.1) | outbox type, `isAnswerOutboxKey`, confirmation rule |
| `google-apps-script.js` | Modify (3.2) | Kind `answer`: sanitizer, POST handler, authenticated GET keys |
| `README.md` | Modify (3.4) | feature, architecture, sheet, manual redeploy, rollback, privacy |
| `tests/run_tests.js` | Modify | register new files (inserted lines only) |
| `tests/unit/services/test_question_seed.js`, `tests/unit/services/test_couple_questions.js`, `tests/unit/ui/test_question_templates.js`, `tests/unit/ui/test_questions_controller.js`, `tests/unit/backend/test_apps_script_answers.js` | Create | new tests |
| `tests/unit/adapters/test_dates_store.js`, `tests/unit/ui/test_icons.js`, `tests/unit/ui/test_route.js`, `tests/unit/ui/test_static_assets.js`, `tests/unit/app/test_journey_app.js`, `tests/unit/services/test_sync_policy.js`, `tests/unit/backend/test_apps_script_dates.js`, `tests/unit/backend/test_apps_script_special_days.js`, `tests/unit/backend/test_apps_script_wishes.js` | Modify | append tests; E1–E8 are the only edits of existing lines |

---

## Milestone 1: Câu hỏi mỗi ngày — trả lời, giấu và mở cùng nhau
Difficulty: routine

Ends with: Hẹn hò has a "Hỏi nhau" button; the couple-only `#questions` view asks "who is on this phone", shows today's question with an inline answer form, hides the partner's answer until one's own is saved, offers "<tên> trả lời trên máy này", reveals both, and lists past days in "Đã hỏi". Local only, marked "Chưa đồng bộ". Version 8.2.

### Task 1.1: Question seed, answer service and local store (covers Q2, Q3, Q4, Q5, Q9 payload)

**Files**
- Create: `src/services/question_seed.js` (`DAILY_QUESTIONS` only in M1), `src/services/couple_questions.js`
- Modify: `src/adapters/dates_store.js:11-20` (`DATES_STORAGE_KEYS` += `answers: "journey_answers_v1"`, `questionMe: "journey_question_me_v1"`), `:126-137` (returned object += `loadAnswers`, `saveAnswers`, `loadQuestionMe`, `saveQuestionMe`)
- Test: Create `tests/unit/services/test_question_seed.js`, `tests/unit/services/test_couple_questions.js`; append to `tests/unit/adapters/test_dates_store.js`
- Modify: `tests/run_tests.js` (register the two sources and two test files, Conventions)

**Interfaces** (pure; inputs are never mutated; `couple_questions.js` loads after `calendar_month.js` and uses its `parseIsoDate` and `isoDayNumber`; `clamp(v, max)` = `String(v == null ? "" : v).trim().slice(0, max)`)
- Seed: `DAILY_QUESTIONS: ReadonlyArray<{id, text}>` (§Seed content rules).
- `QUESTION_DECKS = ["daily", "pick"]`, `QUESTION_PEOPLE = ["one", "two"]`, `PICK_CHOICES = ["a", "b"]`, `QUESTION_LIMITS = { text: 300, questionId: 40 }`.
- `normalizeWho(value): "one" | "two" | ""` (exact match only); `otherWho(who): "one" | "two" | ""` (`"one"` ↔ `"two"`, anything else `""`).
- `answerId(deck, day, who): string` → `"ans-" + deck + "-" + day + "-" + who`.
- `dailyItemFor(items, day): object | null` — `null` when `items` is empty or `parseIsoDate(day)` is `null`; else `items[((isoDayNumber(day) % n) + n) % n]`.
- `questionForDay(items, answers, deck, day): object | null` — the answers with that `deck` and `day`, sorted by `createdAt` ascending then `id` ascending; the first whose `questionId` is an item id gives that item; otherwise `dailyItemFor(items, day)`.
- `answersForDay(answers, deck, day): { one: object | null, two: object | null }` — matched by `deck`, `day` and `who`.
- `canAnswer(pair, day, todayIso): boolean` — `day === todayIso && !(pair.one && pair.two)`.
- `answerState(pair, me, day, todayIso): { mode: "past" | "choose" | "ask" | "wait" | "reveal", mine: object | null, theirs: object | null }` — `day !== todayIso` → `"past"`; `normalizeWho(me) === ""` → `"choose"` (mine and theirs `null`); else `mine = pair[me]`, `theirs = pair[otherWho(me)]`, both → `"reveal"`, only mine → `"wait"`, otherwise `"ask"` (theirs may be set).
- `saveAnswer(answers, fields: {deck, day, questionId, who, text?, choice?}, now): { answers: object[], record: object }` — throws `Error("deck")` for an unknown deck, `Error("who")` for an unknown person, `Error("date")` unless `parseIsoDate(day)` accepts it, `Error("question")` when the clamped `questionId` is empty, `Error("missing:text")` for a daily answer whose clamped text is empty, `Error("missing:choice")` for a pick whose choice is not `"a"`/`"b"`. Daily keeps `text` (clamped to 300) and `choice: ""`; pick keeps `choice` and `text: ""`. An existing record with the same `answerId` becomes `Object.assign({}, existing, { questionId, text, choice, updatedAt: now })` (keeps `id`, `deck`, `day`, `who`, `createdAt` and the key order); otherwise a new record in the Data-model key order with `createdAt: now, updatedAt: now` is appended.
- `historyDays(answers, todayIso): Array<{ day, daily: {one, two}, pick: {one, two} }>` — the distinct days that `parseIsoDate` accepts and that are `< todayIso` (string compare), latest first, each with `answersForDay` for both decks.
- `answerPayload(record): object` — exactly the Data-model outbox object (`type: "answer"`), never `syncState` or `updatedAt`.
- Store: `loadAnswers(): {items, error}`, `saveAnswers(items): boolean` (the same `loadList` / `saveValue` as wishes, so unreadable data is backed up to `journey_answers_v1_unreadable` before an overwrite); `loadQuestionMe(): "one" | "two" | ""` (missing, unparsable or any other value → `""`); `saveQuestionMe(who): boolean` (writes `"one"`, `"two"` or `""`, the latter for anything else, through `saveValue`).

**Steps**
- [x] Write `test_question_seed.js`: `DAILY_QUESTIONS.length === 60`; ids equal `q-001`…`q-060` in order and are unique; texts are unique, non-empty, ≤ 120 characters and end with `?`; no name (the regex of `tests/unit/services/test_date_ideas_seed.js:35`), no `@`/`http`, no run of 8 digits, no emoji (`/\p{Extended_Pictographic}/u`); lowercased text contains none of `kinh nguyệt`, `người yêu cũ`, `chia tay`, `rượu`, `bia`, `tình dục`; `Object.isFrozen(DAILY_QUESTIONS)` and `Object.isFrozen(DAILY_QUESTIONS[0])`; `dailyItemFor(DAILY_QUESTIONS, "2026-12-19").id === "q-047"` and `"2026-12-18"` → `"q-046"`.
- [x] Write `test_couple_questions.js` (`const QS_ITEMS = [{ id: "q-001", text: "A?" }, { id: "q-002", text: "B?" }, { id: "q-003", text: "C?" }]`, today `2026-12-19`):
  - `normalizeWho`: `"one"`, `"two"` kept; `"One"`, `"x"`, `""`, `undefined` → `""`. `otherWho("one") === "two"`, `otherWho("two") === "one"`, `otherWho("") === ""`. `answerId("daily", "2026-12-19", "one") === "ans-daily-2026-12-19-one"`.
  - `dailyItemFor(QS_ITEMS, …)`: `2026-12-19` → `q-002`, `2026-12-18` → `q-001`, `2026-12-20` → `q-003`, `1969-12-31` → `q-003`; `"2026-02-30"` → `null`; `[]` → `null`.
  - `questionForDay`: daily answers for `2026-12-19` with questionId `q-003` (createdAt 5) and `q-001` (createdAt 9) → `q-003`; only an unknown `q-999` → `q-002`; a `pick` answer with `q-003` is ignored for the daily deck → `q-002`.
  - `saveAnswer` create: `saveAnswer([], { deck: "daily", day: "2026-12-19", questionId: "q-002", who: "one", text: "  Vì bạn hay cười  " }, 1000).record` equals `{ id: "ans-daily-2026-12-19-one", deck: "daily", day: "2026-12-19", questionId: "q-002", who: "one", text: "Vì bạn hay cười", choice: "", createdAt: 1000, updatedAt: 1000 }` (assertEqual compares JSON, so the key order is checked too).
  - `saveAnswer` update: a second call for the same deck, day and who with new text at `now` 2000 → one record, same id, `createdAt` 1000, `updatedAt` 2000, new text, and an existing `syncState` is kept. A pick `{ deck: "pick", …, choice: "b", text: "x" }` → `choice` `"b"`, `text` `""`. Text of 350 characters → 300.
  - `saveAnswer` throws for: text `"   "`; pick choice `"c"`; deck `"x"`; who `"three"`; day `"2026-02-30"`; questionId `""`.
  - `answerState` with me `"one"` on today: no answers → `ask`, theirs `null`; only `two` → `ask` with theirs set; only `one` → `wait`; both → `reveal`; me `""` → `choose`; day `2026-12-18` → `past`. `canAnswer`: today with one answer → `true`; today with both → `false`; `2026-12-18` with none → `false`.
  - `historyDays`: answers on `2026-12-19` (today), `2026-12-18` (daily `one`, pick `one`), `2026-12-17` (daily `two`) and a record with day `"x"` → days `["2026-12-18", "2026-12-17"]`; the first has `daily.one` and `pick.one` set, `daily.two` `null`.
  - `Object.keys(answerPayload(record))` equals `["type", "id", "deck", "day", "questionId", "who", "text", "choice", "createdAt"]` and `type` is `"answer"`.
  - No input is mutated (compare a `JSON.stringify` copy taken before each call).
- [x] Append store tests (reuse `dtFakeStorage`): missing key → `{ items: [], error: false }`; a round trip under `journey_answers_v1` keeps `syncState`; a non-array value → `error: true`, and the next save first copies the raw string to `journey_answers_v1_unreadable`; `loadQuestionMe()` on a fresh storage → `""`; `saveQuestionMe("two")` → the raw value is `"\"two\""` and `loadQuestionMe()` → `"two"`; raw `"\"three\""` and raw `"{bad"` → `""`; `saveQuestionMe("x")` → `loadQuestionMe()` → `""`; the plan, idea, special-day and wish keys stay absent.
- [x] Register; run TEST → expect FAIL.
- [x] Write the 60 daily questions (§Seed content rules) and implement the service and the store changes.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`, `<n>` > 568.

**Done when:** TEST passes; the existing store tests (plans, ideas, special days, wishes) are unchanged and green.

### Task 1.2: Templates, styles and the `chat` icon (covers Q2, Q4, Q5, Q10)

**Files**
- Create: `src/ui/question_templates.js`, `src/styles/questions.css`
- Modify: `src/ui/icons.js:45` (`GLYPHS` += `"chat": '<path d="M6 5h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6l-4.5 3v-3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/><path d="M8 10.5h8M8 14h5"/>'` after `"coin"`)
- Test: Create `tests/unit/ui/test_question_templates.js`; append to `tests/unit/ui/test_icons.js`; E1 and E2 in `tests/unit/ui/test_static_assets.js:9` and `:367`; append static tests
- Modify: `tests/run_tests.js` (register)

**Interfaces**
- Consumes: `escapeHtml`, `icon`.
- Produces (every name argument is escaped; `answerBlock(label, answer)` is a private helper: `<div class="q-answer"><p class="t-meta muted q-answer__who">label</p>` + (answer ? `<p class="hand q-answer__text">“text”</p>` + (`syncState === "pending"` → `<span class="status status--warn t-meta">` + `icon("cloud-pending")` + `Chưa đồng bộ</span>`) : `<p class="t-meta muted">Chưa trả lời</p>`) + `</div>`):
  - `questionChooseHtml(names: {one, two}): string` — `<section class="q-card q-choose" aria-labelledby="q-choose-title">` with `<h3 class="t-headline" id="q-choose-title">Ai đang dùng điện thoại này?</h3>`, the helper text (`t-meta muted`), and `<div class="q-actions">` holding `<button type="button" class="btn btn--secondary" data-action="q-me" data-who="one">` + name one + `</button>` and the same for `two`.
  - `questionMeLineHtml(name): string` — inline content for the `<p id="questions-me">`: `Bạn đang trả lời với tên <strong>name</strong> · <button type="button" class="btn btn--text q-me__change" data-action="q-me-change" aria-label="Đổi người đang trả lời">Đổi</button>`.
  - `dailyQuestionCardHtml(vm): string` — `vm = { dayLabel, question: {id, text}, mode: "ask" | "wait" | "reveal", names: {me, them}, mine, theirs, form: null | {for: "me" | "them", draft} }`. Output `<section class="q-card" data-deck="daily" aria-labelledby="q-daily-title">`, `<p class="t-meta muted">Câu hỏi hôm nay · dayLabel</p>`, `<h3 class="t-title q-card__question" id="q-daily-title" tabindex="-1">text</h3>`, then:
    1. When `form` is set, or `mode === "ask"` (then the form is `{ for: "me", draft: "" }`): for `them` first `<p class="t-meta">` hand-over hint; then `<form class="q-form" novalidate><div class="field"><label for="q-daily-input">` (`Câu trả lời của bạn` or `Câu trả lời của <them>`) `</label><textarea id="q-daily-input" rows="3" maxlength="300" enterkeyhint="done" autocomplete="off" placeholder="Viết vài dòng thật lòng nhé" aria-describedby="q-daily-error">` + escaped draft + `</textarea><p class="field-error" id="q-daily-error" role="alert" hidden>` + `icon("alert", { size: 14 })` + `Viết vài chữ rồi lưu nhé.</p></div><div class="q-actions"><button type="submit" class="btn btn--primary">Lưu câu trả lời</button>` + (`for === "them"` or `mine` set → `<button type="button" class="btn btn--text" data-action="q-cancel">Hủy</button>`) + `</div></form>`; then, only when `for === "me"` and `mode === "ask"`, the ask status: theirs → `<p class="status status--success t-meta">` + check icon + `<them> đã trả lời · Trả lời để xem nhé</p>`, else `<p class="t-meta muted"><them> chưa trả lời</p>`. **No answer text is rendered while a form is shown.**
    2. Otherwise `wait`: `answerBlock("Bạn", mine)`, `<div class="q-actions"><button type="button" class="btn btn--secondary" data-action="q-edit">Sửa</button><button type="button" class="btn btn--soft" data-action="q-them"><them> trả lời trên máy này</button></div>`, `<p class="status t-meta muted">` + `icon("clock")` + `Đang chờ <them> trả lời</p>`.
    3. Otherwise `reveal`: `answerBlock(me, mine)`, `answerBlock(them, theirs)`, `<p class="status status--success t-meta">` + check icon + `Hai đứa đã trả lời</p>`.
  - `questionHistoryCardHtml(entry, names: {one, two}): string` — `entry = { day, dayLabel, daily: { question: {id, text} | null, one, two } | null }`; `<article class="q-card q-history" data-day="day"><p class="t-meta muted">dayLabel</p>` + (daily → `<h3 class="t-headline">question text</h3>` (omitted when `question` is `null`) + `answerBlock(names.one, daily.one)` + `answerBlock(names.two, daily.two)`) + `</article>`.
  - `questionsHistoryEmptyHtml(): string` — `<div class="empty"><span class="empty__art" aria-hidden="true">` + `icon("chat", { size: 64 })` + `</span><p class="t-headline">Chưa có câu hỏi nào đã qua</p><p class="muted">Câu trả lời của hai đứa sẽ nằm ở đây từ ngày mai.</p></div>`.
  - `questionsErrorHtml(): string` — `<div class="empty"><p class="t-headline">Không tải được câu trả lời. Thử lại nhé.</p><button type="button" class="btn btn--secondary" data-action="q-retry">Thử lại</button></div>`.
- `questions.css` required declarations (tokens only):
  - `.q-card`: `display: flex; flex-direction: column; gap: var(--s-3); padding: var(--s-4); border: 1.5px solid var(--c-card-edge); border-radius: var(--r-lg); background: var(--c-surface); box-shadow: var(--e-card);` and `.q-card p, .q-card h3 { margin: 0; }`; `.q-history { content-visibility: auto; contain-intrinsic-size: auto 200px; }`.
  - `.q-answer` (flex column, `gap: var(--s-1)`, `padding: var(--s-3)`, `border-radius: var(--r-md)`, `background: var(--c-sunken)`); `.q-answer__text { white-space: pre-wrap; overflow-wrap: anywhere; }`.
  - `.q-actions` (flex, wrap, `align-items: center`, `gap: var(--s-2)`); `.q-actions .btn { min-height: 44px; }`; `.q-form .field { margin-block: 0; }`.
  - `.questions-head` (as `.wishes-head`, `src/styles/wishes.css:3`); `.questions-back { padding-inline: 0; }`; `.questions-me` (flex, wrap, `align-items: center`, `gap: var(--s-1)`, `margin: 0`); `.q-me__change { min-height: 44px; padding-inline: var(--s-2); }`; `.segmented__option [id^="count-questions"] { margin-inline-start: var(--s-1); color: var(--c-muted); }`.
  - `.dates-head__links { display: flex; flex-wrap: wrap; gap: var(--s-2); }` and `.dates-head__links .btn { flex: none; padding-inline: var(--s-3); }` (used in Task 1.4).
  - No `:hover` rule, no `@keyframes`, no `transition`, no colour literal, no `--c-*` definition.

**Steps**
- [x] Write `test_question_templates.js` (`const QT_EVIL = '<img src=x onerror=alert(1)>"&\'';`, `const QT_NAMES = { one: "An", two: "Bình" };`, a `qtVm(over)` builder with `dayLabel: "T7 19/12"`, `question: { id: "q-047", text: "Điều gì làm bạn cười hôm nay?" }`, `names: { me: "An", them: "Bình" }`):
  - Choose card: the title text, two `data-action="q-me"` buttons with `data-who="one"` then `"two"` and the names in that order. Me line: `Bạn đang trả lời với tên`, `<strong>An</strong>`, `data-action="q-me-change"`, `aria-label="Đổi người đang trả lời"`, `>Đổi<`, and no `<p`.
  - Ask (form `null`, theirs `null`): `data-deck="daily"`, `Câu hỏi hôm nay · T7 19/12`, the question, `id="q-daily-title" tabindex="-1"`, `<form class="q-form" novalidate>`, `id="q-daily-input"`, `maxlength="300"`, `Câu trả lời của bạn`, `Lưu câu trả lời`, `id="q-daily-error"` with `hidden`, `Bình chưa trả lời`, no `data-action="q-cancel"`.
  - Ask with theirs `{ text: "bí mật của Bình" }`: `Bình đã trả lời · Trả lời để xem nhé` and no `bí mật`.
  - Form for `them` in `wait` (mine `{ text: "câu của An" }`): `Câu trả lời của Bình`, the hand-over hint, `data-action="q-cancel"`, no `câu của An`.
  - Edit (form `{ for: "me", draft: "câu của An" }`, mode `wait`): the textarea holds `câu của An`, `data-action="q-cancel"` present.
  - Wait (form `null`, mine pending): `Bạn`, `class="hand q-answer__text"`, the answer, `Chưa đồng bộ`, `data-action="q-edit"`, `>Sửa<`, `data-action="q-them"`, `Bình trả lời trên máy này`, `Đang chờ Bình trả lời`, no `<form`.
  - Reveal: `An` and `Bình` labels with both texts in that order, `Hai đứa đã trả lời`, no `<form`, no `q-edit`, no `q-them`, no `Chưa đồng bộ` when neither answer is pending.
  - History card: `data-day="2026-12-18"`, `T6 18/12/2026`, the question, An's answer and `Chưa trả lời` for Bình; `daily: null` → only the date line; `question: null` → no `<h3`.
  - Empty state has the two texts and an `<svg` of width 64; error has `data-action="q-retry"`.
  - Escaping: `QT_EVIL` as both names, question text, answer text and draft → no `<img`, `&lt;img` present.
  - Hygiene for every output above (including the `QT_EVIL` ones): no `/<[a-z][^>]*\son[a-z]+\s*=/i` once attribute values are stripped (`html.replace(/"[^"]*"/g, '""')`, as `tests/unit/ui/test_date_templates.js:135-136`); on the raw output: no `style=`, no nested buttons (`/<button(?:(?!<\/button>)[\s\S])*<button/` does not match), no `Xoá`/`Huỷ`/`Hoàn thành`, no emoji (`/\p{Extended_Pictographic}/u`).
- [x] Append to `test_icons.js` a new test: `icon("chat")` starts with `<svg`, has `stroke-width="1.75"` and `aria-hidden="true"` (the existing `REQUIRED_ICONS` line stays unchanged).
- [x] Apply E1 and E2; append static tests: `questions.css` has no hex/rgb/hsl colour and defines no `--c-*` property (same loop as `test_static_assets.js:843-849`); the `.q-card` rule has `border: 1.5px solid var(--c-card-edge)`, `border-radius: var(--r-lg)`, `background: var(--c-surface)`, `box-shadow: var(--e-card)`; `questions.css` has no `@keyframes` and no `transition`.
- [x] Register; run TEST → expect FAIL.
- [x] Implement `question_templates.js`, `questions.css` and the glyph.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes; the existing CSS checks (hover guard, no `transition: all`, ≤ 3 `infinite`, no gradient, no uppercase, no `100vh`) now also run on `questions.css` through `NEW_CSS`.

### Task 1.3: QuestionsController (covers Q1, Q2, Q3, Q4, Q5)

**Files**
- Create: `src/ui/questions_controller.js`
- Test: Create `tests/unit/ui/test_questions_controller.js`
- Modify: `tests/run_tests.js` (register)

**Interfaces**
- Consumes: Tasks 1.1 and 1.2, `formatLocalDate` (`src/utils/local_date.js:13`), `formatWeekdayShort`, `formatDayMonth`, `formatDateVi` (`src/utils/vi_format.js`), `buildHash`, `app.showToast(message, duration, action)` (`app.js:827`), `app.celebrate({ reason, origin })` (`app.js:3040`), `app.switchView`, `app.config.partnerOne` / `partnerTwo`, `app.isAuthenticated`, `app.currentView`, store `loadAnswers` / `saveAnswers` / `loadQuestionMe` / `saveQuestionMe`.
- Produces `class QuestionsController` (`root.QuestionsController`):
  - `constructor(deps: {app, store?, now?, random?, doc?})` — same defaults as `WishesController` (`src/ui/wishes_controller.js:22-27`); state `route = { questionsTab: "today" }`, `me = ""`, `answers = []`, `answersError = false`, `forms = { daily: null }`.
  - Non-DOM: `init()` (`load()`, then `if (this.doc) this.bindDom()`), `load()` (answers and error from the store, `me = store.loadQuestionMe()`, forms reset), `todayIso()`, `isVisible()` (`Boolean(this.doc && this.app.currentView === "questions")`), `names(): {one, two}` (trimmed `app.config.partnerOne` / `partnerTwo`; empty or missing → `"Người 1"` / `"Người 2"`), `nameOf(who)`, `chooseMe(who): boolean` (`normalizeWho`; `""` → `false`; `store.saveQuestionMe` failing → `false`; then set `me`, reset forms, `refresh()`), `clearMe(): boolean` (saves `""`, resets `me` and forms, `refresh()`), `queueRecord(record)` (**M1/M2: returns `Promise.resolve()` and does nothing**, D5; Task 3.3 fills it in), `itemsFor(deck)` (`"daily"` → `DAILY_QUESTIONS`, anything else `[]`; Task 2.1 adds `"pick"`), `dayState(deck): {day, question, pair, state}` (today; `question = questionForDay(itemsFor(deck), answers, deck, day)`; `pair = answersForDay(...)`; `state = answerState(pair, me, day, day)`), `cardView(deck): vm | null` (`null` when the mode is `"choose"` or the question is `null`; `dayLabel = formatWeekdayShort(day) + " " + formatDayMonth(day)`; `names = { me: nameOf(me), them: nameOf(otherWho(me)) }`; `form` is `forms[deck]` only while that form can still be used, that is `canAnswer(pair, day, day)` is true and, for a `for: "them"` form, `pair[otherWho(me)]` is `null`; otherwise `form` is `null`, D15; `cardView` never changes `forms`), `todayCards(): Array<{deck, vm}>` (`[]` when `me` is `""`; else `{ deck, vm: cardView(deck) }` for each deck of `QUESTION_DECKS` in that order, entries whose `vm` is `null` dropped; then, when any kept `vm.form` has `for === "them"`, only the entries whose `vm.form` has `for === "them"` are kept, D14), `handOverOpen(): boolean` (`todayCards().some(c => Boolean(c.vm.form) && c.vm.form.for === "them")`), `todayPanelHtml(): string` (pure, works with `doc: null`: `questionsErrorHtml()` when `answersError`; else `questionChooseHtml(names())` when `me` is `""`; else every `todayCards()` entry rendered by its deck's template, joined with `""`: `daily` → `dailyQuestionCardHtml(vm)`, Task 2.1 adds `pick` → `pickQuestionCardHtml(vm)`; in M1 `cardView("pick")` is `null` because `itemsFor("pick")` is `[]`), `openForm(deck, forWhom): boolean` (only when `me` is set and `canAnswer`; `"me"` → draft = own text (daily) or own choice (pick) or `""`; `"them"` → only when the partner has no answer yet, draft `""`; then `refresh()`), `cancelForm(deck)` (`forms[deck] = null`, `refresh()`), `setDraft(deck, value)` (keeps the `for` of the usable form, `cardView(deck).form`, or `"me"` when there is none, and stores the text; no render; D15), `submitAnswer(deck, forWhom, value): {record, error}` (see below), `historyView(): Array<{day, dayLabel, daily}>` (`historyDays(answers, todayIso())` → `dayLabel = formatWeekdayShort(day) + " " + formatDateVi(day)`; `daily` is `null` when neither daily answer exists, else `{ question: questionForDay(DAILY_QUESTIONS, answers, "daily", day), one, two }`), `setRoute(route)` (only `"today"` / `"history"`), `routeState(): {questionsTab}`, `selectTab(tab)` (valid tab → set, `syncTabUi()`, `render()`, and `history.replaceState({ view: "questions" }, "", buildHash({ view: "questions", questionsTab }))` only when `isVisible()`, as `wishes_controller.js:223-230`).
  - `submitAnswer(deck, forWhom, value)`: `error: "closed"` when `me` is `""`, the question is `null`, `canAnswer` is false, or `forWhom === "them"` and the partner already answered; on `closed`, `forms[deck] = null` (D15; no render here, the caller renders); `who = forWhom === "them" ? otherWho(me) : me`; `saveAnswer(answers, { deck, day: today, questionId: question.id, who, text: value, choice: value }, now)` — an `Error("missing:…")` → `error: "missing"`; the record gets `syncState: "pending"`; `store.saveAnswers(next)` failing → `error: "save"` with state unchanged; on success `answers = next`, `forms[deck] = null`; then, only when `forWhom === "them"`, every other deck of `QUESTION_DECKS` whose `dayState(other)` has a non-null `question` and mode `"wait"` gets `forms[other] = { for: "them", draft: "" }` (the hand-over goes on to the next deck that still waits for the partner, D14; nothing happens in M1, where `dayState("pick").question` is `null`); then `queueRecord(record)`, `refresh()`, `{ record, error: "" }`.
  - DOM: `show()` (`syncTabUi()`, `render()`); `render()` (no doc → return; guest → `lock()`; remember whether `#q-daily-input` has focus; `#count-questions-history` ← `historyView().length`; `#questions-me` ← `questionMeLineHtml(nameOf(me))` and visible when `me` is set, else empty and `hidden`; `#questions-panel-today` ← `todayPanelHtml()`; `#questions-panel-history` ← error, or the history cards (`questionHistoryCardHtml(entry, names())`), or `questionsHistoryEmptyHtml()`; each panel's `hidden` follows `route.questionsTab`; `syncTabUi()`; if the textarea had focus and a new `#q-daily-input` exists, focus it and put the caret at its end); `refresh()` (`if (this.isVisible()) this.render()`); `syncTabUi()` (`aria-selected` and `tabindex` on `[data-questions-tab]`); `lock()` (empties both panels, empties and hides `#questions-me`, count `"0"`); `focusCard(deck)` (focuses `#q-<deck>-title`; when that card is not rendered, the first `.q-card__question` in `#questions-panel-today`; nothing when neither exists); `focusForm(deck)` (`"daily"` → `#q-daily-input` with the caret at its end; any other deck → `#q-<deck>-title`; nothing when the element does not exist).
  - `bindDom()`: on `#view-questions` one `click` listener (`[data-questions-tab]` → `selectTab`; `#questions-back-btn` → `app.switchView("dates")`; `[data-action]` with `deck = closest("[data-deck]")?.dataset.deck`: `q-me` → `chooseMe(dataset.who)`, `q-me-change` → `clearMe()`, `q-edit` → `openForm(deck, "me")` then `focusForm(deck)`, `q-them` → `openForm(deck, "them")` then `focusForm(deck)`, `q-cancel` → `cancelForm(deck)`, `q-retry` → `load(); render()`), one `input` listener (`#q-daily-input` → `setDraft("daily", value)`, so a refresh never loses typing) and one `submit` listener (`form.q-form` → `preventDefault()`, `submitDailyForm()`); on `#open-questions-btn` a click → `app.switchView("questions")`.
  - `submitDailyForm()`: `forWhom` = the `for` of `cardView("daily").form`, or `"me"` when that is `null` (the form on screen decides, never a stale `forms.daily`, D15); `submitAnswer("daily", forWhom, #q-daily-input value)`; `missing` → show `#q-daily-error` and focus the textarea; `save` → toast `Chưa lưu được. Thử lại nhé.`; `closed` → `render()`; success → toast (`Đã lưu trên máy, sẽ đồng bộ khi có mạng.` when `navigator.onLine === false`, else `Đã lưu câu trả lời`), `focusCard("daily")`, and when the new mode is `"reveal"`, `handOverOpen()` is `false` and `app.celebrate` is a function, `app.celebrate({ reason: "save", origin: <the [data-deck="daily"] section> })` (while a hand-over continues on another deck, D14, the burst waits for the last save).

**Steps**
- [x] Write the tests (doc: null; Conventions; a `qcController({ answers, me, store, app })` helper that overrides `queueRecord` to record `JSON.stringify(record)`):
  - Fresh store → `answers` `[]`, `me` `""`, `answersError` `false`; a `dtFakeStorage()` whose `journey_answers_v1` is `"{bad"` → `answersError` `true`.
  - `names()` → `{ one: "An", two: "Bình" }`; with `config: {}` → `{ one: "Người 1", two: "Người 2" }`.
  - `chooseMe("two")` → `true`, `me` `"two"`, `store.loadQuestionMe()` `"two"`; `chooseMe("x")` → `false`; `clearMe()` → `me` `""` and stored `""`.
  - With `me` `""`: `dayState("daily").state.mode` is `"choose"`, `cardView("daily")` is `null`, `submitAnswer("daily", "me", "a")` → `{ record: null, error: "closed" }`.
  - With `me` `"one"`: `cardView("daily")` has mode `"ask"`, `question.id` `"q-047"`, `dayLabel` `"T7 19/12"`, names `{ me: "An", them: "Bình" }`, `form` `null`.
  - `submitAnswer("daily", "me", "  ")` → `{ record: null, error: "missing" }`, nothing queued. `submitAnswer("daily", "me", "Vì bạn hay cười")` → id `"ans-daily-2026-12-19-one"`, questionId `"q-047"`, `syncState` `"pending"`, the store holds it when `queueRecord` runs (read the store inside the override), queued once; mode now `"wait"`, `forms.daily` `null`.
  - `openForm("daily", "me")` → `true`, `forms.daily` `{ for: "me", draft: "Vì bạn hay cười" }`; `setDraft("daily", "Mới")` keeps `for: "me"`; `cancelForm("daily")` → `null`. `openForm("daily", "them")` → `{ for: "them", draft: "" }`; `submitAnswer("daily", "them", "Vì bạn chu đáo")` → `who` `"two"`, mode `"reveal"`; then `openForm("daily", "me")` → `false` and `submitAnswer("daily", "me", "x")` → `"closed"`.
  - `setDraft("daily", "đang gõ")` with no form open → `forms.daily` `{ for: "me", draft: "đang gõ" }`.
  - A store whose `saveAnswers` returns `false` → `error: "save"`, `answers` unchanged, nothing queued.
  - A stored answer by `two` for today with questionId `"q-005"` → `cardView("daily").question.id` is `"q-005"` and the mode is `"ask"` with `theirs` set.
  - `historyView()` with daily answers on `2026-12-18` (one, questionId `"q-010"`) and `2026-12-17` (two) and one for today → two entries, `2026-12-18` first, `dayLabel` `"T6 18/12/2026"`, `daily.question.id` `"q-010"`, `daily.two` `null`.
  - `setRoute({ questionsTab: "history" })` → `routeState()` `{ questionsTab: "history" }`; `setRoute({ questionsTab: "x" })` → unchanged.
  - `todayPanelHtml()` (D14): with `me` `""` it contains `Ai đang dùng điện thoại này?` and no `data-deck`; with the `"{bad"` store it contains `data-action="q-retry"`; with `me` `"one"` and no answers, `todayCards().map(c => c.deck)` equals `["daily"]` and the HTML contains `data-deck="daily"` and `Câu trả lời của bạn`.
  - Hand-over hides the first answer (D14): `me` `"one"`; `submitAnswer("daily", "me", "Vì bạn hay cười")`; `openForm("daily", "them")` → `handOverOpen()` is `true`, and `todayPanelHtml()` contains `Câu trả lời của Bình` and `Đưa máy cho Bình trả lời nhé.` but not `Vì bạn hay cười`.
  - A form that can no longer be used disappears (D15): `me` `"one"`; `submitAnswer("daily", "me", "Vì bạn hay cười")`; `openForm("daily", "me")` → `true`; then the partner's answer arrives as a pull would bring it (`ctrl.answers = saveAnswer(ctrl.answers, { deck: "daily", day: "2026-12-19", questionId: "q-047", who: "two", text: "Vì bạn chu đáo" }, 3000).answers`) → `cardView("daily").form` is `null`, its mode is `"reveal"`, `todayPanelHtml()` contains no `<form`; `submitAnswer("daily", "me", "x")` → `{ record: null, error: "closed" }` and `forms.daily` is `null`. Second case on a fresh controller: `me` `"one"`, no answers, `openForm("daily", "them")` → `true`; Bình's answer arrives the same way → `cardView("daily").form` is `null`, mode `"ask"`, `handOverOpen()` is `false`, and `todayPanelHtml()` contains `Câu trả lời của bạn` and `Bình đã trả lời · Trả lời để xem nhé` but not `Vì bạn chu đáo`; `setDraft("daily", "Của An")` then makes `forms.daily` equal `{ for: "me", draft: "Của An" }`.
  - `render()`, `refresh()`, `show()`, `lock()` do not throw with `doc: null`; `isVisible()` is `false` with `doc: null`, `true` with `doc: {}` and `currentView: "questions"`, `false` with `doc: {}` and `currentView: "dates"` (build the two `doc: {}` controllers without `init()`).
- [x] Register; run TEST → expect FAIL.
- [x] Implement `questions_controller.js`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes with the new controller tests.

### Task 1.4: Shell — route, markup, tab highlight, no FAB, precache (covers Q1, Q10)

**Files**
- Modify: `src/ui/route.js:3` (doc comment adds `"#questions"`, `"#questions/history"`), `:37-39` (after the wishes block in `parseRoute`: `value === "questions" || value.indexOf("questions/") === 0` → `{ view: "questions", placesFilter: "unvisited", questionsTab: value === "questions/history" ? "history" : "today" }`), `:48` (after it in `buildHash`: `view === "questions"` → `"#questions/history"` when `questionsTab === "history"`, else `"#questions"`)
- Modify: `src/ui/app_shell.js:9` (`VIEW_NAMES` += `"questions"`), `:63` (`fab.hidden = view === "be" || view === "questions";`), `:82-86` (`bindViewState`: keep `:82` `const tabView = view === "wishes" ? "dates" : view;` exactly as it is, because `test_static_assets.js:889` looks for that text; add `const activeTab = view === "questions" ? "dates" : tabView;` after it, and `:85` compares with `activeTab`)
- Modify: `index.html`:
  - after `:36` add `<link rel="stylesheet" href="src/styles/questions.css?v=8.1">`;
  - `:167`: inside `<div class="section-head page dates-head">`, after `<h2 class="large-title">Hẹn hò</h2>`, wrap the existing `#open-wishes-btn` button unchanged in `<div class="dates-head__links">` and add after it `<button type="button" class="btn btn--soft dates-head__questions" id="open-questions-btn">` + an 18 px SVG with the `chat` path of Task 1.2 (same attributes as the star SVG on that line) + `Hỏi nhau</button>`, then close the div;
  - after `:145` (end of `#view-be`, so before `#view-wishes`; the existing wishes test slices from `#view-wishes` to `id="view-dates"`, `test_static_assets.js:858-866`) add `<div id="view-questions" class="app-view" role="region" aria-label="Trang hỏi nhau" hidden><section id="questions" aria-labelledby="questions-title">` › `<div class="page questions-head">` with `<button type="button" class="btn btn--text questions-back" id="questions-back-btn">` + the chevron-left SVG of `:150` + `Hẹn hò</button>`, `<h2 class="large-title" id="questions-title">Hỏi nhau</h2>`, `<p class="t-meta muted questions-me" id="questions-me" hidden></p>` › `<div class="page"><div class="segmented segmented--full" role="tablist" aria-label="Phần hỏi nhau">` with `<button type="button" class="segmented__option" role="tab" id="tab-questions-today" data-questions-tab="today" aria-controls="questions-panel-today" aria-selected="true">Hôm nay</button>` and `<button type="button" class="segmented__option" role="tab" id="tab-questions-history" data-questions-tab="history" aria-controls="questions-panel-history" aria-selected="false">Đã hỏi <span id="count-questions-history">0</span></button>` › `<div id="questions-panel-today" class="dates-list page" role="tabpanel" aria-labelledby="tab-questions-today"></div>` and `<div id="questions-panel-history" class="dates-list page" role="tabpanel" aria-labelledby="tab-questions-history" hidden></div>`;
  - scripts: `src/services/question_seed.js` then `src/services/couple_questions.js` after `:824` (`wishes.js`), `src/ui/question_templates.js` after `:832` (`wish_templates.js`), `src/ui/questions_controller.js` after `:841` (`wishes_controller.js`, so before `app_shell.js` and `app.js`), all with `?v=8.1`.
- Modify: `sw.js:8-69` (`SHELL_FILES` += `"src/styles/questions.css"` after `:20`, `"src/services/question_seed.js"` and `"src/services/couple_questions.js"` after `:48`, `"src/ui/question_templates.js"` after `:57`, `"src/ui/questions_controller.js"` after `:66`)
- Test: append to `tests/unit/ui/test_route.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Produces: `parseRoute("#questions")` → `{ view: "questions", placesFilter: "unvisited", questionsTab: "today" }`; `parseRoute("#questions/history").questionsTab === "history"`; `buildHash({ view: "questions", questionsTab: "history" }) === "#questions/history"`.

**Steps**
- [x] Route tests: the two parses above; `#questions/xyz` → `questionsTab` `"today"`; `#questionsx` → `{ view: "moments", placesFilter: "unvisited" }`; `buildHash(parseRoute(h)) === h` for `#questions` and `#questions/history`. (Do not assert anything about `#questions/games`; Task 2.2 adds it.)
- [x] Static tests:
  - `#view-questions` opens with `class="app-view" role="region" aria-label="Trang hỏi nhau" hidden`, sits after `id="view-be"` and before `id="view-wishes"`, and holds `id="questions-back-btn"`, `id="questions-me"`, `id="questions-panel-today"`, `id="questions-panel-history"`; its `data-questions-tab` values start with `"today"` and end with `"history"`.
  - The `#view-dates` slice (`/<div id="view-dates"[\s\S]*?<footer/`) has `<div class="dates-head__links">`, `id="open-questions-btn"` after `id="open-wishes-btn"`, both before the first `data-dates-tab`, and the button text `Hỏi nhau`.
  - `app_shell.js`: `VIEW_NAMES` includes `"questions"`; it contains `view === "questions" ? "dates" : tabView` and `fab.hidden = view === "be" || view === "questions"`.
  - `questions.css` is linked after `wishes.css`; the scripts load in the order `wishes.js < question_seed.js < couple_questions.js`, `calendar_month.js < couple_questions.js`, `wish_templates.js < question_templates.js`, `wishes_controller.js < questions_controller.js < app_shell.js`; `sw.js` lists the five new files.
- [x] Run TEST → expect FAIL.
- [x] Implement the route, markup, shell changes and precache entries.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the existing precache, CSP, icon-only-button, wishes-shell and "one cache version" tests pass with the new markup).

**Done when:** TEST passes; no existing test line changed in this task.

### Task 1.5: App wiring and version 8.2 (covers Q1, Q10)

**Files**
- Modify: `app.js:55` (`VIEW_NAMES` += `"questions"`); after `:373` add `this.viewQuestions = document.getElementById("view-questions");`; after `:195` (`this.initWishes();`) add `this.initQuestions();` (still before `this.initPlaces();`, which does the first `switchView`); add the method `initQuestions()` **directly above the `initWishes` doc comment** (`app.js:1725`), with its own one-line doc comment (`/** Hỏi nhau: a failure here must never stop the rest of the app, so it is caught and the view falls back to Hẹn hò. */`) and the body of `initWishes` (`:1726-1736`) with `this.questions = new QuestionsController(...)`, `this.questions.init()`, `console.error("Không khởi tạo được Hỏi nhau:", e)` and `this.questions = null`. Never place it between `initDates() {` and `initPlaces() {`: `test_static_assets.js:786-788` asserts exactly 2 `console.error(` calls in that slice (D11).
- Modify: `app.js:594-620` (`applyAuthMode`): guest branch, after `if (this.wishes) this.wishes.lock();` add `if (this.questions) this.questions.lock();`, and `:609` becomes `if (this.currentView === "dates" || this.currentView === "wishes" || this.currentView === "questions") this.switchView("moments");`; in the `hasInitialRender` block, after `if (this.wishes) this.wishes.refresh();` add `if (this.questions) this.questions.refresh();`.
- Modify: `app.js:1125` (settings save: after `if (this.calendar) this.calendar.refresh();` add `if (this.questions) this.questions.refresh();`, so renamed partners show at once).
- Modify: `app.js:1952` and `:1960` (after each `this.wishes.setRoute(...)` line add the same line for `questions`: `if (route.view === "questions" && this.questions) this.questions.setRoute(route);` and the `initialRoute` twin).
- Modify: `app.js:2093-2133` (`applyView`): `:2094` guard becomes `(viewName === "be" || viewName === "dates" || viewName === "wishes" || viewName === "questions") && !this.isAuthenticated`; after `:2099` add `if (viewName === "questions" && !this.questions) viewName = "dates";`; `:2107` `views` adds `questions: this.viewQuestions`; after the wishes branch (`:2116-2117`) add `else if (viewName === "questions" && this.questions) { this.questions.show(); }`; `:2127-2129` the `buildHash` argument also merges `viewName === "questions" && this.questions ? this.questions.routeState() : {}`.
- Run: `sh scripts/bump_version.sh 8.2`
- Test: append to `tests/unit/app/test_journey_app.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Produces: `journeyApp.questions` (a `QuestionsController` or `null`); `journeyApp.switchView("questions")`.

**Steps**
- [x] Tests:
  - `test_journey_app.js`: on `Object.create(JourneyAppClass.prototype)` with `inst.config = { partnerOne: "An", partnerTwo: "Bình" }`, `inst.initQuestions()` sets `inst.questions instanceof QuestionsController` (the harness `window` has no `localStorage`, so the store uses memory). With `globalThis.QuestionsController` temporarily replaced by a constructor that throws (restore it in `finally`), `inst.questions === null` and nothing throws.
  - Static: the constructor slice (`    this.initDOM();` … `this.syncReady = this.initSync();`) has `this.initQuestions()` after `this.initWishes()` and before `this.initPlaces()`; `VIEW_NAMES` in `app.js` includes `"questions"`; the `applyAuthMode() {` … `autoGrow(textarea)` slice has `this.questions.lock()`, `this.currentView === "questions"` and `this.questions.refresh()` after `this.wishes.refresh()`; the `applyView(viewName, updateHistory` slice has `viewName === "questions"` in the auth-guard line, `questions: this.viewQuestions`, `this.questions.show()` and `this.questions.routeState()`; the `initPlaces() {` … `placeFormSnapshot() {` slice contains `this.questions.setRoute(` exactly twice; the settings slice of `test_static_assets.js:798-800` (from `this.config.startDate = dateVal` to `this.showToast("Đã lưu cài đặt")`) contains `this.questions.refresh()`; `initQuestions() {` comes before `initWishes() {` in `app.js`.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 8.2` → `Version set to 8.2`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the "one cache version everywhere" test passes at 8.2).

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode (BC step 4). Hẹn hò shows "Ước mơ chung" and "Hỏi nhau" under the title; at 320, 375 and 430 px nothing is clipped and NHS holds.
- Tap "Hỏi nhau": URL `#questions`, title "Hỏi nhau", the Hẹn hò tab has `aria-current="page"`, no FAB, the card "Ai đang dùng điện thoại này?" shows the two Settings names, and the me line is hidden.
- Choose the first name: the me line reads "Bạn đang trả lời với tên <tên> · Đổi"; the card shows "Câu hỏi hôm nay · <T…> <dd/MM>", the question, the textarea and "<người kia> chưa trả lời".
- "Lưu câu trả lời" with an empty textarea: "Viết vài chữ rồi lưu nhé." and focus in the textarea. Type and save: toast "Đã lưu câu trả lời"; the card shows "Bạn", the answer, "Chưa đồng bộ", "Sửa", "<người kia> trả lời trên máy này" and "Đang chờ <người kia> trả lời".
- "Sửa": the textarea holds the answer; "Hủy" returns. "<người kia> trả lời trên máy này": the label reads "Câu trả lời của <người kia>", the hint shows, and the first answer is nowhere on screen; saving shows both answers with names and "Hai đứa đã trả lời", a heart burst (none with reduced motion), and no "Sửa".
- While typing a new answer (after "Đổi" and choosing again on a fresh day, or by `journeyApp.questions.cancelForm("daily")` on a `wait` card then "Sửa"), run `journeyApp.questions.refresh()` in the console: the typed text and the focus stay.
- "Đổi": the choose card returns; choosing the other name shows the revealed card with that name first.
- "Đã hỏi 0" shows "Chưa có câu hỏi nào đã qua". Browser Back from Hỏi nhau returns to Hẹn hò; "‹ Hẹn hò" does too; reload on `#questions/history` keeps "Đã hỏi".
- Offline (DevTools offline): saving shows "Đã lưu trên máy, sẽ đồng bộ khi có mạng."; after a reload the answer is still there.
- Guest (plain reload, not unlocked): opening `#questions` shows the unlock sheet, then Moments; both panels are empty.
- NHS at 320 px on Hỏi nhau; EFS (Hẹn hò segments and Ước mơ chung still open); BC 5a cleanup; no console error.

**Done when:** TEST passes at version 8.2; the existing test "Lịch wiring" (`tests/unit/ui/test_static_assets.js:782-789`) is unchanged and green; and the Browser check is reported per BC rule 8.

---

## Milestone 2: Bạn chọn gì, Thật lòng hay thử thách và thẻ câu hỏi hôm nay
Difficulty: routine

Ends with: "Hôm nay" also has the daily "Bạn chọn gì?" either-or with the same reveal and hand-over rules; a "Trò chơi" segment deals "Thật lòng" and "Thử thách" cards; Moments shows the "Câu hỏi hôm nay" home card; "Đã hỏi" has a summary line and shows picks. Still local only. Version 8.3.

### Task 2.1: Daily "Bạn chọn gì?" (covers Q6)

**Files**
- Modify: `src/services/question_seed.js` (+ `PICK_QUESTIONS`, §Seed content rules), `src/services/couple_questions.js` (+ `pickChoiceLabel`, `pickResult`)
- Modify: `src/ui/question_templates.js` (+ `pickQuestionCardHtml`; `questionHistoryCardHtml` renders `entry.pick`), `src/styles/questions.css` (+ `.q-pick`, `.q-pick__option`)
- Modify: `src/ui/questions_controller.js`
- Test: append to `tests/unit/services/test_question_seed.js`, `tests/unit/services/test_couple_questions.js`, `tests/unit/ui/test_question_templates.js`, `tests/unit/ui/test_questions_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- `pickChoiceLabel(item, choice): string` — `"a"` → `item.a`, `"b"` → `item.b`, else `""`; `pickResult(pair): "same" | "different" | ""` — `""` unless both have a choice.
- `pickQuestionCardHtml(vm): string` — `vm` as the daily card but `question: {id, a, b}` and `form.draft` is `"" | "a" | "b"`. `<section class="q-card" data-deck="pick" aria-labelledby="q-pick-title">`, eyebrow `Bạn chọn gì? · dayLabel`, `<h3 class="t-title q-card__question" id="q-pick-title" tabindex="-1">a hay b?</h3>`, then:
  1. form shown (as rule 1 of the daily card): for `them` the hand-over hint; `<div class="q-pick" role="group" aria-label="Chọn một">` with `<button type="button" class="q-pick__option" data-action="q-pick" data-choice="a" aria-pressed="<draft === 'a'>">a</button>` and the same for `b`; `Hủy` (`data-action="q-cancel"`) when for `them` or own pick exists; ask status `<them> đã chọn · Chọn để xem nhé` (success, check icon) or `<them> chưa chọn` (muted). No pick label is rendered while the options are shown.
  2. `wait`: `<p class="t-meta">Bạn chọn: <strong>label</strong></p>` + pending mark, `<div class="q-actions">` with `q-edit` `Đổi lựa chọn` (secondary) and `q-them` `<them> chọn trên máy này` (soft), status `Đang chờ <them> chọn` (clock icon, muted).
  3. `reveal`: `<p class="t-meta"><me>: <strong>label</strong></p>`, the same for `them`, then `same` → `<p class="status status--success t-meta">` + check icon + `Hai đứa cùng chọn</p>`, else `<p class="t-meta muted">Mỗi đứa một ý</p>`.
- History: `entry.pick: { question: {id, a, b} | null, one, two } | null`; when set, the card adds `<div class="q-history__pick"><p class="t-meta muted">Bạn chọn gì?</p>` + `<p class="t-headline">a hay b?</p>` (omitted when `question` is `null`) + one line per person `<tên>: <label>` or `<tên>: Chưa chọn` + the result line when both picked `</div>`.
- Controller: `forms = { daily: null, pick: null }`; `itemsFor("pick")` → `PICK_QUESTIONS`; `todayPanelHtml()` (Task 1.3) renders the `pick` entry of `todayCards()` with `pickQuestionCardHtml(vm)`, after the daily one; the panel-wide hand-over rule, the stale-form rule and the hand-over chaining of Task 1.3 (D14, D15) now apply to both decks unchanged, so the today panel never shows one deck's own answer or pick while the other deck has a hand-over form open; `historyView()` entries add `pick` (`null` when neither pick exists, else `{ question: questionForDay(PICK_QUESTIONS, answers, "pick", day), one, two }`), and an entry with only picks now has `daily: null`; click `q-pick` → `submitPickChoice(dataset.choice)` (`forWhom` = the `for` of `cardView("pick").form`, or `"me"` when that is `null`, as in `submitDailyForm`; `submitAnswer("pick", forWhom, choice)`; `save` → the failure toast; `closed` → `render()`; success → `focusCard("pick")` and the reveal burst under the same condition as in `submitDailyForm`, with the `[data-deck="pick"]` section as origin; no success toast). `q-edit` / `q-them` / `q-cancel` already use the section's `data-deck`.
- CSS: `.q-pick { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-2); }`; `.q-pick__option { min-height: 56px; padding: var(--s-3); border: 1.5px solid var(--c-control); border-radius: var(--r-md); background: var(--c-surface); color: var(--c-text); font: inherit; text-align: center; overflow-wrap: anywhere; }`; `.q-pick__option[aria-pressed="true"] { border-color: var(--c-primary); background: var(--c-primary-soft); color: var(--c-primary-strong); }`; `.q-history__pick` (flex column, `gap: var(--s-1)`).

**Steps**
- [x] Seed tests (append): `PICK_QUESTIONS.length === 40`, ids `p-001`…`p-040` in order and unique; every `a` and `b` is a non-empty string ≤ 40 characters without `?`, `a !== b`; pairs (`a + "|" + b`) unique; the name, link, number, emoji and banned-word checks of Task 1.1 on `a + " " + b`; frozen; `dailyItemFor(PICK_QUESTIONS, "2026-12-19").id === "p-007"`.
- [x] Service tests: `pickChoiceLabel({ a: "Biển", b: "Núi" }, "b") === "Núi"`, `"x"` → `""`; `pickResult` → `"same"`, `"different"`, and `""` when one side is missing.
- [x] Template tests (`qtPickVm(over)` with `question: { id: "p-007", a: "Đi biển", b: "Đi núi" }`): ask → `data-deck="pick"`, `Bạn chọn gì? · T7 19/12`, `Đi biển hay Đi núi?`, `id="q-pick-title"`, two `data-action="q-pick"` buttons with `data-choice="a"` then `"b"`, both `aria-pressed="false"`, `role="group" aria-label="Chọn một"`, `Bình chưa chọn`; ask with theirs `{ choice: "b" }` → `Bình đã chọn · Chọn để xem nhé` and no `<strong>` (no pick label is rendered); form for `them` with mine `{ choice: "a" }` → the hint and no `Bạn chọn`; edit (form `{ for: "me", draft: "a" }`) → the `a` button has `aria-pressed="true"`; wait → `Bạn chọn: <strong>Đi biển</strong>`, `Đổi lựa chọn`, `Bình chọn trên máy này`, `Đang chờ Bình chọn`; reveal same → `Hai đứa cùng chọn`; reveal different → `An: <strong>Đi biển</strong>`, `Bình: <strong>Đi núi</strong>`, `Mỗi đứa một ý`; history with `pick` → `Bạn chọn gì?`, `Bình: Chưa chọn`; `pick: null` → no `q-history__pick`; Task 1.2 escaping and hygiene checks hold for the new outputs.
- [x] Controller tests: with `me` `"one"`, `cardView("pick").question.id` is `"p-007"`; `submitAnswer("pick", "me", "c")` → `"missing"`; `submitAnswer("pick", "me", "a")` → id `"ans-pick-2026-12-19-one"`, `choice` `"a"`, `text` `""`, pending, queued once, mode `"wait"`; `openForm("pick", "me")` → draft `"a"`; `submitAnswer("pick", "me", "b")` → same id, `choice` `"b"`; `openForm("pick", "them")` then `submitAnswer("pick", "them", "b")` → mode `"reveal"`, `pickResult` `"same"`; then `openForm("pick", "me")` → `false`. `historyView()` with only a pick answer on `2026-12-18` → one entry, `daily` `null`, `pick.question.id` from the stored `questionId`.
- [x] Controller tests for two cards at once (D14, review PR-01; `doc: null`, through `todayCards()` and `todayPanelHtml()`; fresh controller, `me` `"one"`):
  - `submitAnswer("daily", "me", "Vì bạn hay cười")` and `submitAnswer("pick", "me", "a")`, no hand-over → `todayCards().map(c => c.deck)` equals `["daily", "pick"]`; `todayPanelHtml()` contains `Vì bạn hay cười` and `Bạn chọn:`.
  - `openForm("daily", "them")` → `todayCards().map(c => c.deck)` equals `["daily"]`; `todayPanelHtml()` contains `Câu trả lời của Bình` but not `data-deck="pick"`, not `Bạn chọn:` and not `Vì bạn hay cười`.
  - `cancelForm("daily")`, then `openForm("pick", "them")` → `["pick"]`; `todayPanelHtml()` contains `Đưa máy cho Bình chọn nhé.` but not `data-deck="daily"`, not `Vì bạn hay cười` and not `Bạn chọn:`.
  - `submitAnswer("pick", "them", "b")` → success; the daily deck still waits for Bình, so `forms.daily` equals `{ for: "them", draft: "" }`, `handOverOpen()` is `true`, `todayCards().map(c => c.deck)` equals `["daily"]`, and `todayPanelHtml()` contains `Câu trả lời của Bình` but not `Vì bạn hay cười` and not `Bạn chọn:`.
  - `submitAnswer("daily", "them", "Vì bạn chu đáo")` → both decks are in `"reveal"`, `forms` equals `{ daily: null, pick: null }`, `handOverOpen()` is `false`, `todayCards().map(c => c.deck)` equals `["daily", "pick"]`.
  - Chaining only follows a hand-over: on another fresh controller, `submitAnswer("daily", "me", "Vì bạn hay cười")` then `submitAnswer("pick", "me", "a")` → `forms` equals `{ daily: null, pick: null }`.
- [x] Static test: the `.q-pick__option` rule has `min-height: 56px` and `border: 1.5px solid var(--c-control)`.
- [x] Run TEST → expect FAIL.
- [x] Write the 40 pairs and implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; the M1 tests are unchanged and green.

**Done when:** TEST passes.

### Task 2.2: "Trò chơi" — Thật lòng hay thử thách (covers Q7)

**Files**
- Modify: `src/services/question_seed.js` (+ `TRUTH_CARDS`, `DARE_CARDS`)
- Modify: `src/ui/route.js` (`parseRoute`: `"questions/games"` → `questionsTab: "games"`; `buildHash`: `questionsTab === "games"` → `"#questions/games"`; doc comment adds `"#questions/games"`)
- Modify: `index.html` (in `#view-questions`: a third tab `<button type="button" class="segmented__option" role="tab" id="tab-questions-games" data-questions-tab="games" aria-controls="questions-panel-games" aria-selected="false">Trò chơi</button>` between the two existing tabs, and `<div id="questions-panel-games" class="dates-list page" role="tabpanel" aria-labelledby="tab-questions-games" hidden></div>` between the two existing panels)
- Modify: `src/ui/question_templates.js` (+ `questionGameHtml`), `src/styles/questions.css` (+ `.q-game__buttons`, `.q-game__card`), `src/ui/questions_controller.js`
- Test: append to `tests/unit/services/test_question_seed.js`, `tests/unit/ui/test_route.js`, `tests/unit/ui/test_question_templates.js`, `tests/unit/ui/test_questions_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- `questionGameHtml(vm: { card: null | {kind: "truth" | "dare", text} }): string` — `<section class="q-card q-game" aria-labelledby="q-game-title"><h3 class="t-headline" id="q-game-title">Thật lòng hay thử thách</h3><p class="t-meta muted">Hai đứa thay phiên bốc một lá rồi làm theo nhé.</p><div class="q-game__buttons"><button type="button" class="btn btn--secondary" data-action="q-draw" data-kind="truth">Thật lòng</button><button type="button" class="btn btn--primary" data-action="q-draw" data-kind="dare">Thử thách</button></div>` + (card → `<div class="q-game__card"><p class="t-meta">Thật lòng|Thử thách</p><p class="t-title" id="q-game-text" tabindex="-1">text</p></div>`, else `<p class="t-meta muted">Chọn một lá để bắt đầu.</p>`) + `<p class="visually-hidden" role="status">` + (card ? `<Thật lòng|Thử thách>: text` : "") + `</p></section>`.
- Controller: `TABS` += `"games"` (`setRoute`, `selectTab`); state `card = null`, `recent = { truth: [], dare: [] }`; `drawCard(kind): object | null` — unknown kind → `null`; `deck = kind === "truth" ? TRUTH_CARDS : DARE_CARDS`; `picked = pickRandomIdea(deck, recent[kind], this.random)` and `recent[kind] = rememberShownIdea(recent[kind], picked.id)` (`src/services/date_ideas.js:166-181`, window 5); `card = { kind, id, text }`; `refresh()`; returns `card`. `render()` fills `#questions-panel-games` with `questionGameHtml({ card })` and sets its `hidden` by tab; `lock()` empties it; click `q-draw` → `drawCard(dataset.kind)` then focus `#q-game-text`.
- CSS: `.q-game__buttons { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-2); }`, `.q-game__buttons .btn { min-height: 44px; }`; `.q-game__card { display: flex; flex-direction: column; gap: var(--s-2); padding: var(--s-4); border-radius: var(--r-md); background: var(--c-primary-soft); color: var(--c-primary-strong); }`.

**Steps**
- [x] Seed tests: `TRUTH_CARDS` and `DARE_CARDS` have 20 entries each, ids `t-001`…`t-020` and `d-001`…`d-020` in order; texts unique across both decks, ≤ 140 characters; truth texts end with `?`, dare texts end with `.`; the name, link, number, emoji and banned-word checks; frozen.
- [x] Route tests: `parseRoute("#questions/games").questionsTab === "games"`; `buildHash(parseRoute("#questions/games")) === "#questions/games"`; the Task 1.4 route tests stay unchanged.
- [x] Template tests: no card → both `data-action="q-draw"` buttons (`truth` then `dare`), `Chọn một lá để bắt đầu.`, no `id="q-game-text"`; `{ kind: "dare", text: "Hát một câu." }` → `Thử thách`, `id="q-game-text"`, and the status `Thử thách: Hát một câu.`; escaping and hygiene hold.
- [x] Controller tests (`random: () => 0`): `drawCard("truth")` → `t-001`; five more draws → `t-002`…`t-006` (never one of the last five); `recent.truth` has length 5; `drawCard("dare")` → `d-001` (decks are independent); `drawCard("x")` → `null`; `setRoute({ questionsTab: "games" })` → `routeState()` `{ questionsTab: "games" }`.
- [x] Static test: `#view-questions` `data-questions-tab` values are exactly `["today", "games", "history"]`; `id="questions-panel-games"` sits between the other two panels.
- [x] Run TEST → expect FAIL.
- [x] Write the 40 cards and implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes.

### Task 2.3: Home card "Câu hỏi hôm nay", summary line and version 8.3 (covers Q8)

**Files**
- Modify: `src/services/couple_questions.js` (+ `historySummary`)
- Modify: `src/ui/question_templates.js` (+ `questionHomeCardHtml`, `questionSummaryHtml`), `src/styles/questions.css` (+ home card rules), `src/ui/questions_controller.js`
- Modify: `index.html` (after `:90` `#special-day-home` add `<div id="question-home" class="question-home couple-only" hidden></div>`, so the order is counter card, `#date-home-card`, `#special-day-home`, `#question-home`, `#period-chip`)
- Run: `sh scripts/bump_version.sh 8.3`
- Test: append to `tests/unit/services/test_couple_questions.js`, `tests/unit/ui/test_question_templates.js`, `tests/unit/ui/test_questions_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- `historySummary(days): { days, bothDaily, bothPick, samePick }` — over `historyDays` output: count of entries, entries with both daily answers, entries with both picks, and those with the same choice.
- `questionSummaryHtml(summary): string` — `""` when `bothDaily + bothPick === 0`; else `<p class="t-meta muted q-summary">Hai đứa đã cùng trả lời <bothDaily> câu hỏi` + (`bothPick > 0` → ` · Cùng chọn <samePick>/<bothPick> lần`) + `</p>`.
- `questionHomeCardHtml(vm: {text, line}): string` — `<button type="button" class="otd-row question-home-card" aria-label="Câu hỏi hôm nay: <text>. <line>"><span class="question-home-card__badge" aria-hidden="true">` + `icon("chat")` + `</span><span class="otd-row__text"><span class="t-meta muted">Câu hỏi hôm nay</span><span class="t-headline question-home-card__title">text</span><span class="t-meta">line</span></span>` + `icon("chevron-right")` + `</button>` (the pattern of `specialDayHomeCardHtml`, `src/ui/calendar_templates.js:214-225`).
- Controller: `homeCardView(): {text, line} | null` — `null` when `!app.isAuthenticated` or there is no daily question; `text` = today's daily question; `line` by `dayState("daily").state.mode`: `choose` → `Chọn tên của bạn để trả lời`; `ask` → theirs ? `<them> đã trả lời · Đến lượt bạn` : `Hai đứa chưa ai trả lời`; `wait` → `Đang chờ <them> trả lời`; `reveal` → `Hai đứa đã trả lời · Xem nhé`. `renderHomeCard()` (no doc → return; `#question-home` gets the card or is emptied and `hidden`); `refresh()` now calls `renderHomeCard()` first, then `if (this.isVisible()) this.render()`; `lock()` empties and hides `#question-home`; `openFromHome()` (`route.questionsTab = "today"`, `app.switchView("questions")`); `bindHomeCard()` (called from `bindDom()`: a click on `#question-home .question-home-card` → `openFromHome()`; `setInterval(() => this.renderHomeCard(), 60000)` as `calendar_controller.js:370-378`; then one `renderHomeCard()`); `render()` puts `questionSummaryHtml(historySummary(historyDays(...)))` before the history cards.
- CSS: `.question-home-card__badge { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: var(--r-pill); background: var(--c-primary-soft); color: var(--c-primary-strong); }`; `.question-home-card__badge .ui-icon { color: var(--c-primary-strong); }` (overrides `.otd-row .ui-icon`, `src/styles/moments.css:266`); `.question-home-card__title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`; `.q-summary { margin: 0; }`.

**Steps**
- [x] Service tests: `historySummary` over three days (both daily + same pick, both daily + different pick, only one daily) → `{ days: 3, bothDaily: 2, bothPick: 2, samePick: 1 }`; `[]` → all zero.
- [x] Template tests: `questionSummaryHtml({ days: 3, bothDaily: 2, bothPick: 2, samePick: 1 })` → `Hai đứa đã cùng trả lời 2 câu hỏi · Cùng chọn 1/2 lần`; with `bothPick: 0` → no `Cùng chọn`; all zero → `""`. Home card: `class="otd-row question-home-card"`, `Câu hỏi hôm nay`, the text and the line, the `aria-label`, an `<svg`; `QT_EVIL` text is escaped; hygiene holds.
- [x] Controller tests: `homeCardView()` with `me` `""` → line `Chọn tên của bạn để trả lời` and `text` = `DAILY_QUESTIONS[46].text`; `me` `"one"` and no answers → `Hai đứa chưa ai trả lời`; only Bình's answer → `Bình đã trả lời · Đến lượt bạn`; only An's → `Đang chờ Bình trả lời`; both → `Hai đứa đã trả lời · Xem nhé`; `isAuthenticated: false` → `null`. `renderHomeCard()` and `openFromHome()` (with a recording `switchView` stub) do not throw with `doc: null`; `openFromHome()` sets `questionsTab` `"today"` and calls `switchView("questions")`.
- [x] Static tests: `<div id="question-home" class="question-home couple-only" hidden></div>` exists, after `id="special-day-home"` and before `id="period-chip"`; the existing slot test (`test_static_assets.js:816-823`) is unchanged and green.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 8.3` → `Version set to 8.3`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode, a name chosen. "Hôm nay" shows the question card and, below it, "Bạn chọn gì? · <T…> <dd/MM>" with two options side by side at 320 px (NHS holds, long options wrap).
- Tap an option: the card shows "Bạn chọn: <lựa chọn>", "Chưa đồng bộ", "Đổi lựa chọn", "<người kia> chọn trên máy này", "Đang chờ <người kia> chọn". "Đổi lựa chọn" shows the options with the current one pressed; "Hủy" returns.
- "<người kia> chọn trên máy này": the hint shows and no own pick is visible; tapping an option shows both picks and "Hai đứa cùng chọn" or "Mỗi đứa một ý", with a heart burst.
- Two cards (D14): with no partner answer or pick for today (if needed, remove `journey_answers_v1` in DevTools › Application › Local Storage and reload), save the own answer and the own pick; then "<người kia> trả lời trên máy này" shows only the question card (no "Bạn chọn gì?" card, no own pick, no own answer anywhere on screen); saving it opens "Đưa máy cho <người kia> chọn nhé…" on the either-or card straight away, again with nothing of the first person visible; after the pick, both cards show both sides and one heart burst plays. "Hủy" on a hand-over form brings both cards back.
- "Trò chơi" (URL `#questions/games`): "Chọn một lá để bắt đầu."; "Thật lòng" and "Thử thách" show a card and move focus to its text; six "Thật lòng" draws in a row show six different cards.
- Moments: the card "Câu hỏi hôm nay" sits under the counter (and under any date or special-day card), shows today's question on one line and the right state line; tapping it opens Hỏi nhau on "Hôm nay". After answering, going back to Moments shows the new state line.
- Settings: rename "Tên người 2" and save (only in a profile with `apiUrl = ""`, BC step 4; never type a passcode) → the me line, cards and home card use the new name at once. Rename it back.
- Guest (plain reload): no home card, no Hỏi nhau.
- NHS at 320 px on all three segments and on Moments; EFS; BC 5a cleanup; no console error.

**Done when:** TEST passes at version 8.3 and the Browser check is reported per BC rule 8.

---

## Milestone 3: Đồng bộ câu trả lời giữa hai điện thoại
Difficulty: hard

Ends with: answers queue in the outbox and sync through the `Dates` sheet (Kind `answer`) once the owner redeploys the Apps Script by hand; until then, and with a backend deployed for jobs 1–3, they stay queued and pending without breaking any other sync. Version 8.4.

### Task 3.1: Client sync policy for answers (covers Q9)

**Files**
- Modify: `src/services/sync_policy.js:15-23` (`KEY_PREFIX_BY_TYPE` += `answer: "answer"`), after `:47-50` add `isAnswerOutboxKey`, `:73-92` (`isConfirmedByServer`: add `"answer"` to the BUG-02 line `:90`), `:94-102` (export)
- Test: append to `tests/unit/services/test_sync_policy.js`

**Interfaces**
- `outboxKey({ type: "answer", id })` → `"answer:<id>"`.
- `isAnswerOutboxKey(key: string): boolean` — `String(key).startsWith("answer:")`. `isDatesOutboxKey`, `isSpecialDayOutboxKey` and `isWishOutboxKey` stay as they are and are `false` for these keys.
- `isConfirmedByServer`: `answer` → always `false` (only the send reply confirms an upsert).

**Steps**
- [x] Tests: the outbox key; `isAnswerOutboxKey` true for `"answer:ans-daily-2026-12-19-one"`, false for `"answerx:1"`, `"wish:w"`, `"special_day:d"`, `"date_plan:p"`, `"memory:m1"`, `"period"`, `""`; the three other gate helpers are `false` for an `answer:` key; `isConfirmedByServer` is `false` for an `answer` whose id is in `pulled.answers`, with an old-backend pull (no `answers` key) and with `{}`; `outboxKey({ type: "delete_answer", id: "x" })` throws (no delete type).
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_sync_policy.js` test is unchanged.

**Done when:** TEST passes.

### Task 3.2: Backend — Kind `answer` in the Dates sheet (covers Q9)

**Files**
- Modify: `google-apps-script.js:266` (section comment: the sheet also holds answers, Kind `"answer"`), after `:282` add `ANSWER_DECKS_ = ["daily", "pick"]`, `ANSWER_PEOPLE_ = ["one", "two"]`, `ANSWER_CHOICES_ = ["a", "b"]`, `ANSWER_CLAMP_ = { text: 300, questionId: 40 }`, after `sanitizeWish_` (`:361-382`) add `sanitizeAnswer_`, `:384-389` (`sanitizeDateRecord_`: `kind === "answer"` → `sanitizeAnswer_(data)`), `:398-401` (`handleDateRecord_`: the `Title` cell is `sheetText_(kind === "answer" ? record.questionId : (record.title || ""))` and the `Date` cell is `record.day` for `"answer"`, unchanged for the other kinds; a small `dateCellOf_(record, kind)` helper is allowed), `:414-430` (`POST_HANDLERS` += `answer: function (ss, d) { return handleDateRecord_(ss, d, "answer"); }`; no delete handler), `:515` (`DATES_OUT_KEYS_` += `answer: "answers"`), `:552-563` (inside `if (isAuth)`: `out.answers = [];` after `out.wishes = [];` and `out.deleted.answers = [];` after `out.deleted.wishes = [];`)
- Test: Create `tests/unit/backend/test_apps_script_answers.js`; E3–E8 in `tests/unit/backend/test_apps_script_dates.js:48-49`, `tests/unit/backend/test_apps_script_special_days.js:37-38`, `tests/unit/backend/test_apps_script_wishes.js:45-46`
- Modify: `tests/run_tests.js` (register after `test_apps_script_wishes.js`)

**Interfaces**
- `sanitizeAnswer_(data)` → `{ deck, day, questionId, who, text, choice, createdAt }` where `deck` is one of `ANSWER_DECKS_` or `"daily"`; `day` matches `DATE_PATTERN_` or `""`; `questionId = clip_(data.questionId, 40)`; `who` is one of `ANSWER_PEOPLE_` or `"one"`; `text = deck === "daily" ? clip_(data.text, 300) : ""`; `choice` is one of `ANSWER_CHOICES_` when `deck === "pick"`, else `""`; `createdAt = Number(data.createdAt) || 0`. Only these keys reach `DataJson`; the `Title` cell goes through `sheetText_` (`:289-292`).
- GET (authenticated) keys in this order: `…, "deleted", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"`; `deleted`: `"memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"`. Guest GET is unchanged.

**Steps**
- [x] Write `test_apps_script_answers.js` (fake data; `const GA_PASS = { passcode: "correct-horse-battery" }`; a `GA_ANSWER(id, extra)` payload builder with `deck: "daily", day: "2026-12-19", questionId: "q-047", who: "one", text: "Vì bạn hay cười", choice: "", createdAt: 1000`; own copies of the header and of plan, idea, day and wish builders, see Conventions):
  1. Upsert twice → one row with Kind `"answer"`, `Title` `"q-047"`, `Date` `"2026-12-19"`; an authenticated GET returns one `answers` item with every payload field as sent and a numeric `updatedAt > 0`.
  2. After an `answer` write, the guest GET keys still equal the 8 keys of `test_apps_script_dates.js:45` and `deleted` the 2 keys of `:46`, and `"answers" in guest` is `false`; the authenticated keys and `deleted` keys are as in Interfaces.
  3. A row marked deleted by hand (`g.sheets.Dates.rows[1][7] = true`) → GET lists its id in `deleted.answers` and not in `answers`, without an error; a later upsert returns `deleted: true` and stays deleted.
  4. `since` returns only answers changed after the mark (busy-wait helper as `test_apps_script_wishes.js:14`).
  5. An unauthorized `answer` POST (`postRaw` without or with a wrong passcode) → `code: "unauthorized"` and no `Dates` sheet; a `delete_answer` POST with the passcode → `status: "ignored"`.
  6. Sanitizing: `DataJson` has no passcode string, no `evil`, no `type`; text of 350 → 300; questionId of 50 → 40; deck `"evil"` → `"daily"`; who `"three"` → `"one"`; day `"19/12/2026"` → `""`; a pick with `text: "x", choice: "b"` → `text` `""`, `choice` `"b"`; a pick with choice `"c"` → `""`; a daily with `choice: "a"` → `""`; questionId `"=1+1"` → `Title` cell `"'=1+1"`, `DataJson.questionId` `"=1+1"`.
  7. A plan, an idea, a special day, a wish and an answer posted together → each comes back only under its own key.
  8. An `answer` row with corrupt `DataJson` is skipped without an error; the `Dates` header is still exactly the 8 columns of `google-apps-script.js:30`.
- [x] Apply E3–E8.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the backend changes.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every other existing backend test is unchanged and green.

**Done when:** TEST passes; `git diff -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` prints `0` (the `Dates` header line is untouched).

### Task 3.3: Controller and app sync integration (covers Q9)

**Files**
- Modify: `src/ui/questions_controller.js` (sync methods)
- Modify: `app.js` — after `:69` add `const ANSWERS_BACKEND_KEY = "journey_answers_backend_v1";` with a Vietnamese comment like `:68`; after `:181` add `this.answersBackendReady = this.loadData(ANSWERS_BACKEND_KEY, false) === true;`; `:3176-3178` (`canSend` gains `&& (!isAnswerOutboxKey(entry.key) || this.answersBackendReady === true)`); after `:3210` (the wishes orphan loop, before the memory loop) add `if (this.questions) for (const p of this.questions.orphanPendingPayloads(new Set(this.syncEngine.keys()))) await this.enqueueDirect(p);`; `:3340-3342` (`handleWriteConfirmed`: `else if (p.type === "answer" && this.questions) this.questions.markSynced(p.id);`); after `:3386` (`await this.applyWishesData(data);`) add `await this.applyAnswersData(data);`; after `applyWishesData` (`:3494-3510`) add `applyAnswersData` with its own doc comment.
- Test: append to `tests/unit/ui/test_questions_controller.js` and `tests/unit/app/test_journey_app.js`

**Interfaces**
- Controller (as `wishes_controller.js:63-123`): `queueRecord(record)` → `app.sendToBackend(answerPayload(record))` (resolves at once when `app.sendToBackend` is not a function); `deltaOptions()` → `{ pendingIds: typeof app.pendingIdsFor === "function" ? app.pendingIdsFor("answer") : [], tombstones: [] }`; `mergePulled(data)` (`applyDelta(this.answers, { upserts: data.answers || [], deletedIds: (data.deleted || {}).answers || [] }, deltaOptions())`; assign and `refresh()` only when it changed and the save succeeded); `markSynced(id)`; `orphanPendingPayloads(queuedKeys: Set<string>)` (pending answers whose `"answer:" + id` is not queued → payloads); `unsyncedPayloads(data)` (`findUnsyncedLocal(this.answers, data.answers || [], (data.deleted || {}).answers || [], deltaOptions())` → payloads).
- App: `async applyAnswersData(data)` — the same shape as `applyWishesData`: return unless `data.isAuth === true` and `this.questions`; `supported = Array.isArray(data.answers)`; save the flag only when it changes; when supported, `this.questions.mergePulled(data)`, enqueue `unsyncedPayloads` with `enqueueDirect` when `data.since === 0`, and `flush()` once when the flag just became true. It never calls `sendToBackend` (the `syncReady` deadlock noted in the job-1 plan's Out of scope).

**Steps**
- [x] Controller tests: `mergePulled` adds the partner's answer for today and the mode turns from `"wait"` to `"reveal"`; a server tombstone in `deleted.answers` removes a local answer; an answer whose id is pending in the outbox (`app.pendingIdsFor` stub) keeps the local text; it works when `data.deleted` is missing; `markSynced` removes `syncState` and saves; `orphanPendingPayloads(new Set(["answer:ans-daily-2026-12-19-one"]))` returns only the other pending answer's payload; `unsyncedPayloads` returns local answers the server does not have and skips ids in `deleted.answers`; `queueRecord` calls a stub `app.sendToBackend` with `answerPayload(record)`.
- [x] App tests (on `Object.create(JourneyAppClass.prototype)`, with a `jaAnswersInst` helper built like `jaWishesInst`, `test_journey_app.js:437-447`):
  - `applyAnswersData`: an old backend (no key) keeps the flag `false` and merges nothing; the key sets and saves the flag once (`["journey_answers_backend_v1", true]`), merges once and flushes once; a later pull without the key turns it off; a guest pull and `questions: null` change nothing; with `syncReady: new Promise(() => {})`, unsynced payloads are enqueued directly (no `sendToBackend`).
  - `initSync` with the real gate (the pattern of `test_journey_app.js:491-511`, with `questions: null` added): dates, special days and wishes ready, `answersBackendReady = false`; enqueue `wish:wish-1` and `answer:ans-1`, flush → the wish was sent and `answer:ans-1` is still queued; set `answersBackendReady = true`, flush → the answer is sent and the queue is empty.
  - `applyPulledData` end to end (the pattern of `test_journey_app.js:513-533`): a gated `answer:ans-1` upsert whose id the server already has survives the first pull that carries `answers: [...]` and is then sent with the local text.
  - `restoreQueuedState` order: with dates, calendar, wishes and questions stubs each returning one orphan and one pending memory, the calls are `date_plan…`, `special_day…`, `wish…`, `answer…`, then the memory.
  - `handleWriteConfirmed` for `answer` calls `questions.markSynced("ans-1")`.
  - Static: the `async initSync()` … `async purgeRetiredOutbox()` slice contains `isAnswerOutboxKey`; `applyPulledData` calls `applyAnswersData` after `applyWishesData`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_journey_app.js` test is unchanged and green.

**Browser check** (not a step, never ticked; BC rule 8)
- BC 5b, then couple mode with `apiUrl = ""` (BC step 4). Answer today's question; `journeyApp.syncEngine.keys()` contains `"answer:ans-daily-<hôm nay>-<one|two>"`; `journeyApp.answersBackendReady` is `false`, so nothing is sent; the answer shows "Chưa đồng bộ".
- Reload (after BC 5a): the page loads normally, BC 5b holds, the answer is still there and is queued again by `restoreQueuedState` (`journeyApp.syncEngine.keys()`); Moments, Places, Bé, Hẹn hò, Lịch, Ước mơ chung and Hỏi nhau work (EFS). End with BC 5a. No console error.

**Done when:** TEST passes and the Browser check is reported per BC rule 8.

### Task 3.4: README, version 8.4, final checks (covers Q9, Q10)

**Files**
- Modify: `README.md` — after `:12` add the feature line `- **Hỏi nhau** (couple-only, Hẹn hò › Hỏi nhau, and the "Câu hỏi hôm nay" card on Moments): one question and one "Bạn chọn gì?" a day, the same on both phones; each person's answer stays hidden from the other until both have answered; past days in "Đã hỏi"; a "Thật lòng hay thử thách" card deck to play together. Answers sync between both phones once the new backend is deployed (see below).`; architecture (`:17-34`): add `src/services/    question_seed, couple_questions   Hỏi nhau: built-in questions and cards, answer logic, sync payload`, `src/ui/          question_templates, questions_controller   Hỏi nhau screen, home card, sync seam`, `questions.css` in the styles line, and "and answers" in the `dates_store` line; `:46`: `Dates` also holds answers as rows with Kind `answer`; after `:58` add **Updating to the Hỏi nhau version (manual redeploy required).** (paste the newest `google-apps-script.js` and redeploy with Deploy → Manage deployments → Edit → New version, same URL; until then answers stay on each phone with "Chưa đồng bộ" and each phone sees only its own answers, while plans, ideas, special days, wishes, Moments, Places and Bé keep syncing; no new sheet or column) and the rollback paragraph (the old script ignores the Kind `answer` rows; answers stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again); after `:78` add `- Answers (Hỏi nhau) need the passcode too, like plans: only an authenticated request gets them, and unauthenticated writes are refused. Hiding the partner's answer until both have answered is a screen rule between two people who share the passcode, not a secret: tapping "Đổi" and choosing the other name shows that person's saved answers on this phone.`
- Run: `sh scripts/bump_version.sh 8.4`

**Steps**
- [x] Edit the README.
- [x] Run `sh scripts/bump_version.sh 8.4` → `Version set to 8.4`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.
- [x] Run the guards and quote each output in the handoff note:
  - `grep -c "manual redeploy required" README.md` → `4` (Hẹn hò, Lịch, Ước mơ and the new paragraph).
  - `grep -c "shows that person's saved answers on this phone" README.md` → `1` (D16).
  - `git diff e3370a9 -- app.js | grep -E '^[-+].*apiUrl: "https'; echo "exit=$?"` → no line, `exit=1` (the default `apiUrl` is untouched).
  - `git diff e3370a9 -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` → `0`.
  - `git diff e3370a9 -- tests/ | grep -E '^-[^-]'` → exactly these 8 old lines and nothing else: `test_static_assets.js:9` (`  "src/styles/wishes.css"];`), `:367` (`    "src/ui/wish_templates.js": readText("src/ui/wish_templates.js") };`), `test_apps_script_dates.js:48` and `:49`, `test_apps_script_special_days.js:37` and `:38`, `test_apps_script_wishes.js:45` and `:46`.
  - `grep -c 'Xoá\|Huỷ\|Hoàn thành' src/ui/question_templates.js src/ui/questions_controller.js src/services/question_seed.js index.html` → `0` for each file.
- [x] In the handoff note, state that the Apps Script must be redeployed by hand for answers to sync (request constraint 6, `docs/room-autopilot/request-original.md:9`).

**Done when:** TEST passes at version 8.4 and every guard prints its expected value.

---

## Final verification
- `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `<n> passed, 0 failed`, `exit=0`, with `<n>` > 568.
- There is no lint or type checker in this project; the static tests in `tests/unit/ui/test_static_assets.js` are the style and CSP gate.
- The Task 3.4 guards print their expected values.
- Browser checks (Tasks 1.5, 2.3, 3.3): their results, or explicit `Not verified` lines, in the coder's handoff notes. Blocks not run are the owner's manual checklist; a later block wins where behaviour changed.

## Assumptions
- A1. There is no design spec for Roadmap item 4. This plan fixes the UI by reusing the Hẹn hò and Ước mơ components (sub-view head with "‹ Hẹn hò", segmented control, the Kẹo Bông card box, `.status`, `.empty`, `.field`, the `otd-row` home card) and the tokens; it adds one icon glyph (`chat`), no colour token and no typeface. Caveat (`.hand`) is used only for the couple's answers, as Kẹo Bông allows.
- A2. Each person picks their own name once on their own phone. If both phones pick the same name, their answers overwrite each other (last write wins); the choose card asks each person to pick their own name, and "Đổi" fixes it.
- A3. Hiding the partner's answer is a screen rule, not a secret: after sync the answer is stored on the phone and the backend gives it to any authenticated request (both share the passcode). "Đổi" and choosing the other name shows that person's saved answers on this phone at once (`answerState` then treats them as "mine"), even in the middle of a hand-over (review PR-03); "Hủy" on a hand-over form ends the hand-over and shows the phone owner's view again. README says so (Task 3.4).
- A4. Both phones use the same time zone (Vietnam), so they agree on "today". Once anyone answered, the stored `questionId` wins on both phones anyway.
- A5. Seed ids never change (§Seed content rules). Adding questions later changes which question future days get, never stored answers. A stored `questionId` that this app version does not know falls back to the computed question of that day.
- A6. The room's coder has had no browser tool so far (job-2 and job-3 plans), so Browser check blocks are expected to come back as Not verified and the owner runs them by hand.
- A7. The "Thật lòng hay thử thách" deck stores nothing; its last-five window lives in memory and resets on reload.

## Out of scope / out-of-scope observations
- `scripts/test.sh` exits 0 under `jsc` even when tests fail; this plan works around it with the TEST gate (D10).
- `README.md:66` says `python3 -m http.server 8000`, while the request uses port 8765 (`docs/room-autopilot/request-original.md:8`).
- `src/ui/dates_controller.js` (1211 lines) and `src/ui/wishes_controller.js` (627 lines) are far over the ~300-line guideline; a split is left for a later job.

## Decision log
- D1 (planner, 2026-12-02): Roadmap item 4 is chosen. Items 1, 2 and 3 are finished with no rollback (`docs/room-archive/2026-12-01-dating-app/summary.md`, `docs/room-archive/2026-12-02-dating-app-job2/summary.md`, `docs/room-archive/2026-12-02-dating-app-job3/summary.md`: "Rollback (git stash): 0", all milestones done), so item 4 is the highest-value unfinished item of the ordered roadmap (`docs/advice/2026-12-01-dating-app.md:81-90`). Three milestones, inside the roadmap's "3-4".
- D2 (planner): Hỏi nhau is a couple-only sub-view of Hẹn hò (`#questions`), like Ước mơ chung, not a 5th tab (a test fixes the tab bar at 4 buttons, `tests/unit/ui/test_static_assets.js:535-544`) and not a 5th Hẹn hò segment (4 already need the narrow-font rule, `test_static_assets.js:761-766`). The entry is a second soft button next to "Ước mơ chung" in the Hẹn hò title row (a wrapping `.section-head`, `test_static_assets.js:414-419`), plus the Moments home card from M2. The Hẹn hò tab stays highlighted on the view.
- D3 (planner): the daily question and the daily either-or are chosen from the local day (`isoDayNumber(day) mod length`), so both phones show the same item offline and without sync. Once anyone answered, the earliest stored answer's `questionId` wins, so a later seed change cannot split the two phones for that day.
- D4 (planner): reveal rules. The partner's answer is rendered only when one's own answer for that day exists on this phone; one's own answer can be edited until both exist, then it locks (no changing after seeing the other answer); past days are read-only and fully shown. "<tên> trả lời trên máy này" (hand-over) lets a couple sitting together answer on one phone; a card that shows a form renders no answer text, and D14 extends this to the whole today panel. This also makes M1 testable on one phone before sync exists.
- D5 (planner): M1 and M2 are local only; `queueRecord` is a no-op there. Before Task 3.1, `outboxKey` throws for the new type (`src/services/sync_policy.js:26-29`). Pending answers made in M1/M2 are queued in M3 by the orphan loop and, after a full pull, by `unsyncedPayloads` (the job-2 D5 / job-3 D4 pattern).
- D6 (planner): who is on this phone is a local choice (`journey_question_me_v1`) mapped to Settings "Tên người 1" / "Tên người 2" (`index.html:685-690`, `app.js:10-11`, config `journey_config_v3` is per phone, `app.js:150`); it is never synced, so each phone keeps its own. Answers store `who: "one" | "two"`, never a name, so renaming in Settings relabels every answer.
- D7 (planner): the answer form is inline in the card, not a sheet, so the hand-over flow never leaves the first answer visible behind a sheet. A delegated `input` listener keeps the draft in controller state (`setDraft`), and `render()` restores focus, so the refreshes that other features trigger (`applyAuthMode`, settings save, sync pulls) never wipe typing.
- D8 (planner): answers are stored through the dates store (same backup of unreadable data) and synced as Kind `answer` rows in the existing `Dates` sheet (the job-1 D2 / job-2 D3 / job-3 D3 pattern): no new sheet, no new column; the old script skips unknown kinds (`google-apps-script.js:522-523`), so a rollback is harmless. Answers have their own capability flag because a job-3 backend returns `wishes` but answers `"ignored"` to `answer` (`google-apps-script.js:438-439`). There is no client delete, but `deleted.answers` is still returned, because `collectDates_` pushes a deleted row into `out.deleted[key]` (`google-apps-script.js:524-526`) and a missing array there would make `doGet` fail.
- D9 (planner): no question round. The job runs on autopilot while the owner is away, the request asks the room to choose the item itself (`docs/room/request.md:7`), and the choices above change no existing data or cost.
- D10 (planner): the TEST gate greps the summary line because the `jsc` exit code is always 0 (job-3 plan, Conventions).
- D11 (planner): `initQuestions()` sits directly above the `initWishes` doc comment (`app.js:1725`), outside every existing static-test slice of `app.js` (`initDates() {` … `initPlaces() {` at `test_static_assets.js:786-788` asserts exactly 2 `console.error(` calls; `bindTimelineEvents() {` … `retryMemoryPhoto(id) {` ends at `app.js:1547`).
- D12 (planner): the tab-highlight change in `app_shell.js` adds a new `activeTab` line and keeps `const tabView = view === "wishes" ? "dates" : view;` as it is, because `test_static_assets.js:889` asserts that exact text and this job may not change that line.
- D13 (planner): the "Thật lòng hay thử thách" deck reuses `pickRandomIdea` / `rememberShownIdea` (`src/services/date_ideas.js:166-181`, window of 5) instead of a new picker, and stores nothing.
- D14 (review PR-01, Major, 2026-12-02): the hand-over rule now holds for the whole today panel, not per card. The review: "Make the rule hold for the whole today panel. For example: while any deck has a `for: "them"` form open, `render()` shows only that deck's card, or the other card renders without `mine`/`theirs`." The first option is taken, because a card without either answer would still show a misleading state. Changes: Task 1.3 adds the pure `todayCards()`, `handOverOpen()` and `todayPanelHtml()`, and `render()` fills the today panel from `todayPanelHtml()`; while any deck has a usable `for: "them"` form, only the card(s) with such a form are rendered. After a successful hand-over save, every other deck still in `"wait"` gets a `for: "them"` form at once, so the partner, who still holds the phone, never sees the first person's other answer before giving their own (otherwise the review's leak would come back right after the first hand-over save). Because a card can now be hidden, `focusForm(deck)` replaces the hard-coded `#q-daily-input` focus, `focusCard` and the render-time focus restore are null-safe, and the reveal burst waits until no hand-over is open. Tests: Task 1.3 (`todayPanelHtml()` and single-deck hand-over) and Task 2.1 (two cards at once, both directions, chaining), as the review asked ("open `openForm("daily", "them")` while the pick is in `wait`, and assert that An's pick label (and, the other way round, An's daily text) is absent"). The old wording of Review focus 1 ("while a form is open no answer text is rendered at all") and of D4 ("while any form is open no answer text is rendered") was too broad: taken literally it would also hide the own revealed pick while one's own daily form is open. It is replaced by the exact rule above. Task 2.3 Browser check gains a two-card block.
- D15 (review PR-02, Minor, 2026-12-02): `cardView(deck)` returns `form: null` when `canAnswer` is false, or when a `for: "them"` form meets an existing partner answer, and `submitAnswer` clears `forms[deck]` when it returns `"closed"`. A pull that completes the pair therefore shows the locked, revealed card instead of a form that can never be saved. `setDraft`, `submitDailyForm` and `submitPickChoice` take `for` from the usable form (`cardView(deck).form`), so what the owner types into the form on screen is saved as the owner's answer and is not lost to a `"closed"` reply left over from a stale hand-over form; `submitPickChoice` now renders on `closed`, as `submitDailyForm` already did. Two controller tests are added in Task 1.3.
- D16 (review PR-03, Minor, 2026-12-02): A3 and the README privacy line (Task 3.4) now say that "Đổi" to the other name shows that person's saved answers. A3 also says that "Hủy" ends a hand-over. No code change. Task 3.4 gains a grep guard for the README sentence.
- D17 (review PR-04, Minor, 2026-12-02): no plan change, as the review says ("No plan change needed."). Coder: if `src/ui/questions_controller.js` grows well past ~300 lines, note a follow-up split (games or home card) in §Deviations.

## Deviations (filled by coder)
- M1 (Task 1.3): `QuestionsController` defaults `store` to `createDatesStore(null)` (in-memory) instead of `null`, so the non-DOM methods never hit a null store; `app.js` always passes a real store. Smallest change consistent with the plan's intent.
- M1 (all tasks): the "run TEST → expect FAIL" steps were not run before implementing. They were run afterwards by temporarily removing each task's implementation (seed and service; templates; controller; route, shell, index.html, sw.js, app.js) and each time the TEST gate printed nothing with `exit=1`; the files were then restored and the gate is green (622 passed).
- M1 (D17): `src/ui/questions_controller.js` is about 400 lines after M1. Follow-up: split the games or home card into their own file when M2 adds them.
- BUG-01: day-change staleness added to D15. `QuestionsController` keeps `formsDay` (not inside `forms[deck]`); `usableForm` returns null for a stale form, `submitAnswer` returns `closed` and resets forms, `renderPanels` drops stale forms. Beyond the Task 1.3 wording; two tests appended to `test_questions_controller.js`.
- M2 (Task 2.1): the M1 test `QuestionsController: todayPanelHtml follows the state` asserted `todayCards()` is `["daily"]` (true only in M1, Task 1.3). With the pick deck present it is `["daily", "pick"]`, so that one expected value in `tests/unit/ui/test_questions_controller.js` was changed to `["daily", "pick"]`. This contradicts "the M1 tests are unchanged" in Task 2.1 and the "exactly eight lines" rule; it is a necessary consequence of the milestone, not a weakened check.
- M2 (Task 2.1): the plan's template test "form for `them` ... no `Bạn chọn`" cannot hold because the card eyebrow is `Bạn chọn gì? · <dayLabel>`; the test asserts the absence of `Bạn chọn:` (the own-pick label) instead.
- M2 (Task 2.1): history rendering of a pick whose stored `questionId` is unknown (`question: null`) shows the stored letter in upper case (`A` / `B`) as the option label, because the plan gives no copy for that case.
- M2 (all tasks): the "run TEST → expect FAIL" steps were run before implementing (each time the tests of the task failed); the milestone's TEST gate now prints `656 passed, 0 failed`.
- M3 (D17): `src/ui/questions_controller.js` is 564 lines after Task 3.3 (the sync seam adds about 45). Follow-up: split the games, home card or sync seam into their own file in a later job.
- M3 (Task 3.3): `deltaOptions()` returns `tombstones: []` exactly as the Interfaces say; answers have no local delete, so no deleted-id list is kept (unlike wishes).
