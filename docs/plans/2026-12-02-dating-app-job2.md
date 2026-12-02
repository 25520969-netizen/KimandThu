# Plan: Lịch & ngày đặc biệt — calendar, special days and reminder cards (Roadmap item 2)

- **Status:** APPROVED
- **Source:** `docs/room/request.md` (job 2 request: "chọn hạng mục giá trị cao nhất trong lộ trình mà chưa làm xong … gói gọn trong 2–4 milestone"), `docs/room-autopilot/request-original.md` (binding constraints 1–8), `docs/advice/2026-12-01-dating-app.md:87` (Roadmap item 2: "calendar view of dates, plans and moments; custom important dates (birthdays, anniversaries) with yearly repeat and countdown; in-app reminder cards; builds on item 1's date logic and `milestones.js`"), `docs/advice/2026-12-01-design-dating-app.md` (Hẹn hò style and component vocabulary), `docs/room-archive/2026-12-01-dating-app/summary.md` (item 1 finished 4/4 milestones, 0 rollbacks).
- **Goal:** inside the couple-only Hẹn hò tab, a "Lịch" segment shows a month calendar of date plans, Moments and love milestones; Kim and Thư can keep "ngày đặc biệt" (birthdays, anniversaries, other days) with yearly repeat and countdown; gentle reminder cards appear on the Moments home page; special days sync between both phones, offline-first and backward compatible.
- **Approach:**
  - M1 adds pure date math (`calendar_month.js`, `loveMilestonesInRange` in `milestones.js`), calendar templates and styles, a `CalendarController`, and the 4th Hẹn hò segment `#dates/calendar`. It reads data that already exists (plans, Moments, the love start date), so it brings value with no new storage.
  - M2 adds special days: a pure service, local storage keys in the existing dates store, a sheet, a list in Lịch, markers in the calendar and reminder cards on the home page. Local only; records carry "Chưa đồng bộ".
  - M3 adds sync: new outbox types behind their own capability gate, Kind `day` rows in the existing `Dates` sheet, additive authenticated GET keys, and the README redeploy note.
- **Stack:** vanilla JS SPA, no build step (`index.html`, `app.js`, `src/**`), IIFE modules that attach to `window`, plain CSS per feature, dependency-free test runner `tests/run_tests.js` run by `sh scripts/test.sh` (macOS `jsc`; no Node on this machine), Google Apps Script backend `google-apps-script.js` tested with in-memory fakes.
- **Baseline:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `392 passed, 0 failed`, `exit=0` (run 2026-12-02 on HEAD `076c98e`; the tree has only `.DS_Store` changes).
- **Global constraints:**
  - No new dependency, framework or build step. New JS files use the IIFE pattern of `src/services/date_plans.js:9, 294` and export only the names listed in the task Interfaces. Every listed name was searched for in `app.js`, `index.html`, `google-apps-script.js`, `sw.js`, `src/`, `tests/` on 2026-12-02: none exists yet.
  - Keep the CSP (`index.html:6`) unchanged: no inline `<script>`, no `on*=` attribute, no `style=` in new markup or templates. Every user string goes through `escapeHtml` in templates (including `aria-label` and `<option>`), or `textContent` in the DOM.
  - Never call the real backend to write. Do not change `DEFAULT_CONFIG.apiUrl` (`app.js:14`). Do not read, use or write any secret. All test data is fake.
  - Do not change the stored shape of existing records (memories, places, period, date plans, date ideas), any existing localStorage key, or any existing sheet or column. The `Dates` header (`google-apps-script.js:30`) stays as it is; special days are a new `Kind` value in it.
  - Do not use `Intl`, `toLocaleDateString` or `structuredClone` in code the tests load (`src/utils/vi_format.js:3`: the `jsc` shell lacks ICU). Never parse an ISO day string with `new Date("YYYY-MM-DD")` (UTC); use string compares and the day-number helpers of Task 1.1.
  - New Vietnamese copy is exactly as written in §Copy. Use "Xóa" and "Hủy" (never "Xoá"/"Huỷ"), no emoji.
  - Click actions: the Hẹn hò view handler (`src/ui/dates_controller.js:574-606`) also sees clicks inside the Lịch panel and ignores unknown action names (`:604-605`, `:614-629`). New `data-action` names therefore always start with `cal-` or `day-` and never reuse a DatesController action name.
  - Existing tests. Exactly two baseline expectations change, both named here and nowhere else:
    - **E1** `tests/unit/ui/test_static_assets.js:551-555`: the segment count `3` becomes `4` (Task 1.4, required by the 4th segment), and the test title's word "three" becomes "four".
    - **E2** `tests/unit/backend/test_apps_script_dates.js:48-49`: both expected key arrays gain `"specialDays"` at the end (Task 3.2). The new keys are additive and only in authenticated responses; the guest-shape assertions at `:45-46` stay unchanged.
    - One test written in this job changes by plan: Task 2.3 changes the Task 1.3 FAB label assertion from `"Lên kế hoạch hẹn"` to `"Thêm ngày đặc biệt"`, because the Lịch FAB's action changes on purpose in M2 (logged in §Deviations).
    - Allowed stricter additions, and only these three: `"src/styles/calendar.css"` appended to `NEW_CSS` (`test_static_assets.js:7-8`, Task 1.2); `"src/ui/calendar_templates.js": readText("src/ui/calendar_templates.js")` added to the emoji-in-button sources (`test_static_assets.js:363-364`, Task 1.2); `"chevron-left", "gift", "sparkle", "bell"` appended to `REQUIRED_ICONS` (`tests/unit/ui/test_icons.js:3-6`, Task 1.2). Nothing is removed, weakened or skipped. Everything else is a new test.
  - Every milestone ends with the TEST gate passing and a cache-version bump (`sh scripts/bump_version.sh`). Do not commit, push or deploy (the router commits).
- **Review focus:**
  1. Local-date correctness: day math by string compare and `Date.UTC` day numbers only; Monday-first grid; month shifts across years; a Moment at `…T23:30` stays on its day; the Feb 29 rule (special days → Feb 28 in common years; love anniversaries keep the existing `milestones.js` rule, D6).
  2. Sync safety: special days have their own gate (`specialDaysBackendReady`). A backend deployed for job 1 answers `"ignored"` to an unknown type (`google-apps-script.js:377-378`) and the engine then drops the entry (`src/services/sync_engine.js:123-126`), so a `special_day` entry must never be sent before an authenticated GET returns `specialDays`. A pull never confirms a `special_day` upsert (the job-1 BUG-02 rule, `src/services/sync_policy.js:75-76`); deletes are confirmed by tombstones.
  3. Backend compatibility and privacy: the guest GET shape is unchanged; special days are returned only to an authenticated GET; no new sheet, no header change; the passcode and unknown fields never reach a cell; formula injection is blocked in the `Title` cell; tombstones block resurrection.
  4. Data safety: local-first saves, the unreadable-data backup of `dates_store.js:70-91` also covers the new keys, delete uses the cancel-first undo pattern (`dates_controller.js:429-434`), and pending deletes hide a record from pulls during the undo window.
  5. UI fit and access: the 4-segment control fits 320–430 px without clipping; calendar cells are 44 px tall; arrow keys move the selected day; guests never get calendar or special-day markup or home cards.

> Coder: execute tasks in order, tick each checkbox when its step is done and its Verify passes, log any deviation in §Deviations. **Browser check** blocks are not steps: never tick or edit them; report them per BC rule 8. Line numbers were checked on 2026-12-02 against HEAD `076c98e`; they shift after edits, so always locate code by the symbol or selector named next to the range.

## Conventions used by every task

- **TEST:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → prints `<n> passed, 0 failed` and `exit=0`. The exit code of `sh scripts/test.sh` alone is not evidence: under `jsc`, `quit(1)` still exits 0 (planner check in this session: a script containing `quit(1)` run with the `jsc` binary from `scripts/test.sh:4` → `exit=0`), so the runner's `quit(code)` (`tests/run_tests.js:133`) has no effect there. "Expect FAIL" means: `sh scripts/test.sh | tail -n 15` shows `≥ 1 failed` with `FAIL` lines naming the new tests, or a load error naming the not-yet-created file; the TEST gate then prints nothing and `exit=1`. `<n>` grows with every task and never drops below the previous task's count.
- **Register files:** new source files go into `SOURCE_FILES` (`tests/run_tests.js:18-47`) and new test files into `TEST_FILES` (`:48-80`), in dependency order (utils → services → adapters → ui). All test files share one global scope (`tests/run_tests.js:138`), so top-level names in a new test file must be unique: use the prefixes `CM_` (calendar month), `CT_` (calendar templates), `CC_` (calendar controller), `SD_` (special days), `GS_` (backend special days), and lower-case `cm…`/`ct…`/`cc…`/`sd…`/`gs…` for helper functions.
- **Static tests** go at the end of `tests/unit/ui/test_static_assets.js` and reuse `indexHtml`, `swSource`, `appSource`, `NEW_CSS`, `readText`; one CSS rule is pulled out with `css.match(/<escaped selector>\s*\{[^}]*\}/)` as the existing tests do.
- **Controller tests** (`tests/unit/ui/test_calendar_controller.js`) build `new CalendarController({ app: ccApp(), store: createDatesStore(null), now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null })`. `ccApp(extra)` returns `{ isAuthenticated: true, currentView: "dates", memories: [], places: [], config: { startDate: "2025-04-02T19:00:00" }, dates: <stub>, …extra }`, where the dates stub has `plans`, `route: { datesTab: "calendar" }`, `routeState()`, and recording `openPlanSheet(opts)` / `openPlanDetail(id)`. Non-DOM methods must work with `doc: null`; `render`, `refresh` and `lock` return at once without a document. Tests that delete use `undo: new UndoQueue(timers)` with `const timers = makeUndoTimers();` inside the test (the global fake at `tests/unit/services/test_undo_queue.js:3`); do not copy it.
- **Fixture dates** (checked with Python in this session): "now" is `new Date(2026, 11, 19, 10, 0)`, a Saturday, so `todayIso` is `2026-12-19`. 2026-12-01 is a Tuesday and December 2026 has 31 days; 2026-11-01 is a Sunday; 2027-02-01 is a Monday (28 days); 2028-02-01 is a Tuesday (29 days). From `2025-04-02`: day 600 is 2026-11-23, day 1000 is 2027-12-28, the 1st anniversary is 2026-04-02. From 2026-12-19: 2026-12-22 is +3 (Tuesday), 2026-12-31 +12, 2027-01-05 +17, 2027-02-28 +71 (Sunday), 2027-03-08 +79, 2027-04-02 +104 (Friday). Build dates with local constructors, never from ISO strings.
- **Browser check (BC):** same procedure as `docs/plans/2026-12-01-dating-app.md:42-75` (steps 1–8, NHS, EFS), used unchanged. Its `app.js` line numbers refer to the older HEAD; the behaviour it relies on is the same on `076c98e` (`syncFromBackend` returns early on an empty `apiUrl`, `app.js:3296`; `postToBackend` rejects, `app.js:3227`). Blocks are plain bullets, never ticked. With a browser tool, run them and quote the results in the handoff note; without one, list each block under `## Not verified` as `Task N.M Browser check: not run (no browser tool)`. Blocks not run are the owner's manual checklist.

## Requirements of this job

| ID | Requirement | Acceptance (testable) |
|----|-------------|-----------------------|
| C1 | "Lịch" is the 4th Hẹn hò segment (`#dates/calendar`): Monday-first month grid, previous/next month, "Hôm nay", today ring, one selected day, arrow-key movement | route, template and controller tests; static tests; BC |
| C2 | The calendar marks date plans (planned or done), Moments and love milestones (each yearly anniversary and every 100 days); the day agenda lists them (cancelled plans too) and opens a plan's detail or a Moment's detail | service, template and controller tests; BC |
| C3 | Plan a date from the selected day (agenda button; FAB in M1); after saving, the app stays on Lịch | controller test, static test, BC |
| C4 | Special days: add, edit, delete with undo; title, kind, date, yearly/once, reminder lead, note; validation; local-first with "Chưa đồng bộ" | service, store and controller tests; BC |
| C5 | Yearly repeat with countdown ("Hôm nay", "Ngày mai", "Còn N ngày") and "Tròn N năm/tuổi"; Feb 29 → Feb 28 in common years; special days on the calendar; an automatic "Kỷ niệm ngày yêu" card from the love start date | service and template tests |
| C6 | Reminder cards on the Moments home page, couple-only: special days whose next occurrence is within their lead (0 ≤ days left ≤ lead), at most 2, nearest first; tapping opens Lịch on that day | service, template and controller tests; BC |
| C7 | Special days sync between both phones: outbox types, a separate capability gate, Kind `day` rows in `Dates`, additive authenticated GET keys, tombstones, a pull never confirms an upsert; the README states the manual redeploy | sync-policy, backend and app tests; README grep |
| C8 | No regression: all tests green (only E1/E2 change), CSP kept, tokens-only CSS, escaping, Kẹo Bông card box, precache and version bump each milestone | TEST; static tests |
| C9 | Won't (now): push notifications, `.ics` export, Google Calendar, lunar (âm lịch) dates, dismissing a reminder card | — |

| ID | Tasks |
|----|-------|
| C1 | 1.1, 1.2, 1.3, 1.4, 1.5 |
| C2 | 1.1, 1.2, 1.3 |
| C3 | 1.3, 1.4 |
| C4 | 2.1, 2.2, 2.3 |
| C5 | 2.1, 2.2, 2.3 |
| C6 | 2.1, 2.2, 2.4 |
| C7 | 2.1 (payload), 3.1, 3.2, 3.3, 3.4 |
| C8 | 1.2, 1.4, 2.2, and the last step of every milestone |

## Data model (fixed here; every task uses these shapes)

- **Special day** (localStorage `journey_special_days_v1`): `{ id: "day-<ms>-<base36>", title (≤ 60), kind: "birthday" | "anniversary" | "other", date: "YYYY-MM-DD" (the original date, year included), repeat: "yearly" | "once", remindDays: -1 | 0 | 1 | 3 | 7 | 14 (-1 = no reminder), note (≤ 200), createdAt: ms, updatedAt: ms, syncState?: "pending" }`.
- **Tombstones:** `journey_deleted_special_day_ids` (array of id strings).
- **Love milestones** are derived from `journeyApp.config.startDate` and never stored or synced.
- **Outbox (M3):** `{ type: "special_day", id, title, kind, date, repeat, remindDays, note, createdAt }` and `{ type: "delete_special_day", id }`, both with outbox key `special_day:<id>`.
- **Backend (M3):** rows in the existing `Dates` sheet with `Kind` = `"day"`, `Title` = the title (formula-safe), `Date` = the date, `DataJson` = the sanitized record. GET (authenticated only) adds `specialDays: []` and `deleted.specialDays: []`.

## Copy (exact strings)

- Segment: `Lịch`. Month header: `Tháng 12, 2026` (`formatMonthLabel`); buttons `aria-label="Tháng trước"`, `aria-label="Tháng sau"`; text button `Hôm nay`. Weekday header: `T2 T3 T4 T5 T6 T7 CN`.
- Day cell `aria-label`: `<Thứ …>, dd/MM/yyyy` then, only when non-zero, `: <n> buổi hẹn, <n> khoảnh khắc, <n> ngày đặc biệt` (in this order), then `, hôm nay` on today. Example: `Thứ Bảy, 19/12/2026: 2 buổi hẹn, 1 khoảnh khắc, 1 ngày đặc biệt, hôm nay`.
- Agenda: empty `Chưa có gì trong ngày này.`; milestone rows `Kỷ niệm <n> năm yêu nhau` / `Tròn <n> ngày yêu nhau` with the line `Tự động từ ngày bắt đầu yêu`; buttons `Lên kế hoạch hẹn` and (M2) `Thêm ngày đặc biệt`.
- FAB on Lịch: `Lên kế hoạch hẹn` (M1), `Thêm ngày đặc biệt` (from M2).
- Special days section: title `Ngày đặc biệt`; empty line `Thêm sinh nhật, ngày kỷ niệm để hai đứa không quên nhé.` with the primary button `Thêm ngày đặc biệt`; error `Không tải được ngày đặc biệt. Thử lại nhé.` with `Thử lại`.
- Automatic card: title `Kỷ niệm ngày yêu`, tag `Tự động`, line `Đổi ngày bắt đầu trong Cài đặt.`
- Kinds `Sinh nhật`, `Kỷ niệm`, `Khác`. Repeat `Hằng năm`, `Một lần`. Reminder options `Không nhắc`, `Đúng ngày`, `Trước 1 ngày`, `Trước 3 ngày`, `Trước 7 ngày` (default), `Trước 14 ngày`.
- Card tags and status: reminder `Nhắc trước <n> ngày` / `Nhắc đúng ngày` (none for -1); ordinal `Tròn <n> năm` (anniversary) / `Tròn <n> tuổi` (birthday); countdown `Hôm nay`, `Ngày mai`, `Còn <n> ngày`; past one-time day `Đã qua`; `Chưa đồng bộ`. Card menu `Xem trên lịch`, `Sửa`, `Xóa`.
- Sheet: titles `Ngày đặc biệt mới` / `Sửa ngày đặc biệt`; labels `Tên ngày đặc biệt`, `Loại`, `Ngày`, `Lặp lại`, `Nhắc trước` with helper `Thẻ nhắc hiện ở trang Khoảnh khắc.`, `Ghi chú (không bắt buộc)`; button `Lưu ngày đặc biệt`, busy `Đang lưu…`; errors `Nhập tên ngày đặc biệt để lưu.`, `Chọn ngày để lưu.`; discard confirm `Bỏ nội dung đang nhập?` / `Bỏ` / `Viết tiếp`.
- Toasts: `Đã lưu ngày đặc biệt`; offline `Đã lưu trên máy, sẽ đồng bộ khi có mạng.`; failure `Chưa lưu được. Thử lại nhé.`; delete `Đã xóa` with action `Hoàn tác`. Delete confirm: title `Xóa ngày đặc biệt này?`, body `Ngày này sẽ bị xóa trên cả hai điện thoại.`, `Xóa` (danger, trash icon), `Giữ lại`.
- Home card: small label = kind label (`Sinh nhật` / `Kỷ niệm` / `Ngày đặc biệt` for other); line `<countdown> · <T2…CN> <dd/MM>` plus ` · Tròn <n> …` when there is an ordinal; `aria-label="Ngày đặc biệt: <tên>, <countdown>"`. Agenda special-day row line: `<kind label>` plus ` · Tròn <n> …`.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/services/calendar_month.js` | Create (1.1) | ISO day math, month grid, calendar entries per day, marker kinds |
| `src/services/milestones.js` | Modify (1.1) | `loveMilestonesInRange` (yearly anniversaries and 100-day multiples in a range) |
| `src/ui/calendar_templates.js` | Create (1.2), Modify (2.2) | pure HTML: month card, agenda, special-day cards, section, home card, select options |
| `src/styles/calendar.css` | Create (1.2), Modify (2.2) | Lịch and special-day styles (tokens only) |
| `src/ui/icons.js` | Modify (1.2) | glyphs `chevron-left`, `gift`, `sparkle`, `bell` |
| `src/ui/calendar_controller.js` | Create (1.3), Modify (2.3, 2.4, 3.3) | Lịch screen, special-day sheet and list, home cards, sync seam |
| `src/ui/route.js` | Modify (1.4) | `#dates/calendar` |
| `src/ui/dates_controller.js` | Modify (1.4) | 4th tab, FAB delegation, render hook, date prefill, stay on Lịch after save |
| `src/styles/dates.css` | Modify (1.4) | 4-segment control that fits narrow screens |
| `index.html` | Modify (1.4, 2.1, 2.2) | segment, Lịch panel, CSS and scripts, special-day sheet, home slot |
| `app.js` | Modify (1.5, 3.3) | create the controller; guest lock/refresh; sync integration |
| `sw.js` | Modify (1.4, 2.1) | precache new files (version through the bump script) |
| `src/services/special_days.js` | Create (2.1) | pure special-day operations, occurrences, countdown, ordinal, sort, reminders, payload |
| `src/adapters/dates_store.js` | Modify (2.1) | special-day keys, load/save, tombstones |
| `src/services/sync_policy.js` | Modify (3.1) | outbox types, `isSpecialDayOutboxKey`, confirmation rules |
| `google-apps-script.js` | Modify (3.2) | Kind `day`: sanitizer, two POST handlers, authenticated GET keys |
| `README.md` | Modify (3.4) | feature, sheet, manual redeploy, rollback, privacy |
| `tests/run_tests.js` | Modify | register new files; the only changed existing line is `:46` (`"src/ui/dates_controller.js"` gains a trailing comma, Task 1.3) |
| `tests/unit/services/test_calendar_month.js`, `test_special_days.js` | Create | service tests |
| `tests/unit/ui/test_calendar_templates.js`, `test_calendar_controller.js` | Create | template and controller tests |
| `tests/unit/backend/test_apps_script_special_days.js` | Create (3.2) | backend tests with `createGasHarness` (`tests/unit/backend/test_apps_script.js:3-77`) |
| `tests/unit/services/test_milestones.js`, `test_sync_policy.js`, `tests/unit/adapters/test_dates_store.js`, `tests/unit/ui/test_route.js`, `test_icons.js`, `test_static_assets.js`, `test_dates_controller.js`, `tests/unit/app/test_journey_app.js`, `tests/unit/backend/test_apps_script_dates.js` | Modify | append tests; E1, E2 and the three stricter additions are the only edits of existing lines |

---

## Milestone 1: Lịch tháng trong Hẹn hò
Difficulty: routine

Ends with: a 4th Hẹn hò segment "Lịch" (`#dates/calendar`) showing a Monday-first month with marks for plans, Moments and love milestones, a day agenda that opens plans and Moments, and "Lên kế hoạch hẹn" for the selected day. Nothing new is stored. Version 7.6.

### Task 1.1: Date math and calendar entries (covers C1, C2)

**Files**
- Create: `src/services/calendar_month.js`
- Modify: `src/services/milestones.js:93-97` (exports; add `loveMilestonesInRange` above them, reusing `dayNumber` `:11-13` and `anniversaryDay` `:32-35`)
- Test: Create `tests/unit/services/test_calendar_month.js`; append to `tests/unit/services/test_milestones.js`
- Modify: `tests/run_tests.js:18-47` (`"src/services/calendar_month.js"` right after `"src/services/date_plans.js"`), `:48-80` (`"tests/unit/services/test_calendar_month.js"` right after `test_date_plans.js`)

**Interfaces** (all pure; inputs are never mutated)
- Produces in `calendar_month.js`:
  - `parseIsoDate(iso: string): {year, month, day} | null` — `YYYY-MM-DD` and a real calendar date only (`"2026-02-30"` → `null`).
  - `isoDayNumber(iso: string): number` — `Date.UTC(y, m - 1, d) / 86400000`; `NaN` when invalid. `isoFromDayNumber(n: number): string` — the inverse, formatted with the UTC getters.
  - `addDaysIso(iso: string, n: number): string`
  - `monthKeyOf(iso: string): string` — `"YYYY-MM"`, or `""` when invalid.
  - `shiftMonthKey(key: string, delta: number): string`
  - `monthRange(key: string): {from: string, to: string}` — first and last day of the month.
  - `buildMonthGrid(key: string, todayIso: string): {key, leading, trailing, days: Array<{iso, day, weekday, isToday}>}` — Monday-first: `leading = (weekday of the 1st + 6) % 7`; `trailing` is the smallest number ≥ 0 that makes `leading + days.length + trailing` a multiple of 7; `weekday` is 0 (CN) … 6 (T7), as `Date#getDay`.
  - `collectCalendarEntries(sources: {plans?: object[], memories?: object[], dayOccurrences?: Array<{iso, day}>, loveStart?: string}, fromIso: string, toIso: string): {[iso: string]: {plans: object[], memories: object[], days: Array<{iso, day}>, milestones: object[]}}` — a key only for days with at least one item. Plans: valid `date` inside the range, any status, sorted by `time` (`""` first) then `createdAt`. Memories: `String(date).slice(0, 10)` is a valid ISO date in range, sorted by the `HH:MM` after `T` (`""` first). `dayOccurrences` are copied by their `iso`. Milestones: `loveMilestonesInRange(loveStart, fromIso, toIso)` when `loveStart` is non-empty. Dates are only ever handled as strings and day numbers.
  - `calendarMarkKinds(entry): string[]` — an ordered subset of `["plan", "memory", "day"]`: `"plan"` when a plan with status `planned` or `done` exists (a cancelled plan is listed in the agenda but adds no mark), `"memory"` when a memory exists, `"day"` when a day occurrence or a milestone exists. `[]` for `undefined`.
- Produces in `milestones.js`: `loveMilestonesInRange(start: string, fromIso: string, toIso: string): Array<{iso, kind: "year" | "days", count: number, label: string}>` — every yearly anniversary (`count` ≥ 1, day from the existing `anniversaryDay`, so Feb 29 behaves as it does in the counter's milestone line) and every 100-day multiple (`count` = 100, 200, …) whose local day is inside `[fromIso, toIso]`. Labels: `"Kỷ niệm " + count + " năm yêu nhau"` and `"Tròn " + count + " ngày yêu nhau"`. Sorted by `iso`, `"year"` before `"days"` on the same day. `[]` for an invalid start. `milestones.js` loads before `calendar_month.js` (`index.html:685, 689`), so it uses its own small helpers for ISO ↔ day number.

**Steps**
- [x] Write `test_calendar_month.js`:
  - `buildMonthGrid("2026-12", "2026-12-19")` → `leading` 1, 31 days, `trailing` 3; `days[18]` is `{ iso: "2026-12-19", day: 19, weekday: 6, isToday: true }`; exactly one `isToday`.
  - `"2026-11"` → leading 6, trailing 6; `"2027-02"` → leading 0, trailing 0, 28 days; `"2028-02"` → 29 days, leading 1, trailing 5.
  - `shiftMonthKey("2026-12", 1)` → `"2027-01"`; `("2027-01", -1)` → `"2026-12"`; `("2026-01", -13)` → `"2024-12"`.
  - `addDaysIso("2026-12-31", 1)` → `"2027-01-01"`; `("2028-02-28", 1)` → `"2028-02-29"`; `("2026-03-01", -1)` → `"2026-02-28"`. `monthRange("2028-02")` → `{ from: "2028-02-01", to: "2028-02-29" }`. `monthKeyOf("bad")` → `""`. `parseIsoDate("2026-02-30")` → `null`. `isoFromDayNumber(isoDayNumber("2026-12-19"))` → `"2026-12-19"`.
  - `collectCalendarEntries` over December 2026 with plans `{id: "p1", date: "2026-12-19", time: "17:30", status: "planned"}`, `{id: "p2", date: "2026-12-19", time: "09:00", status: "done"}`, `{id: "p3", date: "2026-12-20", time: "", status: "cancelled"}`, `{id: "p4", date: "2027-01-02", status: "planned"}`, memories `{id: "m1", date: "2026-12-19T23:30"}`, `{id: "m2", date: "2026-12-05"}`, `{id: "m3", date: "garbage"}`, `{id: "m4", date: "2026-11-30"}`: keys are exactly `2026-12-05`, `2026-12-19`, `2026-12-20`; plans of the 19th in order `p2, p1`; `m1` is on the 19th (not the 20th); marks of the 19th `["plan", "memory"]`, of the 20th `[]` while its entry holds `p3`.
  - `dayOccurrences: [{ iso: "2026-12-22", day: { id: "d1" } }]` → the 22nd has one day and mark `["day"]`. `loveStart: "2025-04-02T19:00:00"` over November 2026 → the 23rd has one milestone and mark `["day"]`.
  - The input arrays are unchanged after every call (compare a `JSON.stringify` copy taken before).
- [x] Append to `test_milestones.js`: `loveMilestonesInRange("2025-04-02T19:00:00", "2026-11-01", "2026-11-30")` → `[{ iso: "2026-11-23", kind: "days", count: 600, label: "Tròn 600 ngày yêu nhau" }]`; over April 2026 → `[{ iso: "2026-04-02", kind: "year", count: 1, label: "Kỷ niệm 1 năm yêu nhau" }]`; over December 2027 → the `days` 1000 entry on `2027-12-28`; a range before the start → `[]`; start `"nope"` → `[]`.
- [x] Register both files; run TEST → expect FAIL.
- [x] Implement `calendar_month.js` and `loveMilestonesInRange`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`, `<n>` > 392.

**Done when:** TEST passes with the new tests, and `git status --short` lists only this task's files, plus `.DS_Store` entries and files under `docs/plans/` and `docs/reports/` (this plan and its review are untracked until the router's first commit; `docs/room/` is excluded in `.git/info/exclude:10`).

### Task 1.2: Calendar templates, styles and icons (covers C1, C2, C8)

**Files**
- Create: `src/ui/calendar_templates.js`, `src/styles/calendar.css`
- Modify: `src/ui/icons.js:11-42` (`GLYPHS`: add `chevron-left`, `gift`, `sparkle`, `bell`)
- Test: Create `tests/unit/ui/test_calendar_templates.js`; Modify `tests/unit/ui/test_icons.js:3-6`, `tests/unit/ui/test_static_assets.js:7-8` and `:363-364` (the three stricter additions, Global constraints), and append static tests.
- Modify: `tests/run_tests.js` (`"src/ui/calendar_templates.js"` right after `"src/ui/date_templates.js"`; the test file right after `test_date_templates.js`)

**Interfaces**
- Consumes: `escapeHtml`, `icon`, `formatMonthLabel`, `formatWeekdayLong`, `formatDateVi` (`src/utils/vi_format.js:39-43, 79-82, 28-31`), `relativeDayLabel` (`src/services/date_plans.js:175-181`), `planStatusHtml` (`src/ui/date_templates.js:179-188`, exported `:329`), `locationLabel` (`src/ui/templates.js:24-30`, exported `:208`), `calendarMarkKinds` (Task 1.1).
- Produces:
  - `calendarDayLabel(iso: string, entry: object | undefined, isToday: boolean): string` — plain text, see §Copy. "buổi hẹn" counts every plan of the day (cancelled too); "ngày đặc biệt" counts day occurrences plus milestones.
  - `calendarMonthHtml(grid, opts: {entries: object, selectedIso: string, showToday: boolean}): string`
  - `calendarAgendaHtml(iso: string, entry: object | undefined, opts: {todayIso: string, canAddDay: boolean}): string`
- Glyphs (24 px grid, 1.75 stroke; the coder may redraw): `chevron-left` `<path d="M15 6l-6 6 6 6"/>`; `gift` `<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.3S10 9 12 9zM12 9c1.5-3 5-3.5 5-1.3S14 9 12 9z"/>`; `sparkle` `<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16z"/>`; `bell` `<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20a2 2 0 0 0 4 0"/>`.
- Markup (fixed, so the controller and tests agree):
  - Month card body: `<div class="cal__head">` with `<button type="button" class="icon-btn cal__nav" data-action="cal-prev" aria-label="Tháng trước">` (chevron-left), `<h3 class="cal__title t-headline" id="cal-title">Tháng 12, 2026</h3>`, `<button … data-action="cal-next" aria-label="Tháng sau">` (chevron-right); when `showToday`, `<button type="button" class="btn btn--text cal__today" data-action="cal-today">Hôm nay</button>`; `<div class="cal__weekdays" aria-hidden="true">` with seven `<span>` T2…CN; `<div class="cal__grid" role="group" aria-labelledby="cal-title">` with `leading` blanks `<span class="cal-day cal-day--blank" aria-hidden="true"></span>`, one `<button type="button" class="cal-day[ is-today]" data-action="cal-select" data-iso="…" aria-pressed="true|false" tabindex="0|-1" [aria-current="date"] aria-label="…"><span class="cal-day__num">19</span><span class="cal-day__marks" aria-hidden="true">…</span></button>` per day (only the selected day has `aria-pressed="true"` and `tabindex="0"`; marks are `<span class="cal-mark cal-mark--plan|memory|day"></span>` in `calendarMarkKinds` order), then `trailing` blanks.
  - Agenda: `<h3 class="t-headline cal-agenda__title" id="cal-agenda-title">Thứ Bảy, 19/12/2026</h3>` followed, when `relativeDayLabel(iso, todayIso)` is non-empty, by `<span class="date-pill">…</span>` inside the heading; then `<ul class="cal-agenda__list">` with, in this order: milestone rows `<li><span class="cal-item cal-item--static">` + `icon("sparkle")` + `<span class="cal-item__text"><span class="cal-item__title">label</span><span class="t-meta muted">Tự động từ ngày bắt đầu yêu</span></span></span></li>`; plan rows `<li><button type="button" class="cal-item" data-action="cal-open-plan" data-id="…">` + `icon("calendar")` + text block (title; meta `time · placeName` from the plan's stored snapshot, each part only when set; then `planStatusHtml(plan, todayIso)`)`</button></li>`; memory rows `<li><button type="button" class="cal-item" data-action="cal-open-memory" data-id="…">` + `icon("camera")` + text block (title; meta `HH:MM · locationLabel(location)`, each part only when set)`</button></li>`. With no rows: `<p class="muted cal-agenda__empty">Chưa có gì trong ngày này.</p>`. Then `<div class="cal-agenda__actions">` with `<button type="button" class="btn btn--soft" data-action="cal-plan-day">` + calendar icon + `Lên kế hoạch hẹn</button>` and, only when `canAddDay`, `<button type="button" class="btn btn--secondary" data-action="cal-add-day">Thêm ngày đặc biệt</button>`.
- `calendar.css` required declarations (tokens only; Kẹo Bông box as `.place` in `src/styles/places.css`):
  - `.cal` and `.cal-agenda`: `border: 1.5px solid var(--c-card-edge)`, `border-radius: var(--r-lg)`, `background: var(--c-surface)`, `box-shadow: var(--e-card)`. `.cal` has `padding: var(--s-3) 0 var(--s-2)` (no inline padding, so 7 columns get the full card width) and `margin-top: var(--s-3)`; `.cal-agenda` has `padding: var(--s-3) var(--s-4)` and `margin-top: var(--s-4)`.
  - `.cal__weekdays` and `.cal__grid`: `display: grid; grid-template-columns: repeat(7, minmax(0, 1fr))`.
  - `.cal-day`: `min-height: 44px`, `min-width: 0`, flex column centred, `border: 0`, `border-radius: var(--r-sm)`, `background: none`, `color: var(--c-text)`, `font-variant-numeric: tabular-nums`. `.cal-day__num`: 30 px circle with `border: 1.5px solid transparent`; `.cal-day.is-today .cal-day__num { border-color: var(--c-primary); }`; `.cal-day[aria-pressed="true"]`: `background: var(--c-primary-soft); color: var(--c-primary-strong)`; `.cal-day:focus-visible`: `outline: 2px solid var(--c-focus); outline-offset: -2px`.
  - Marks 6 × 6 px: `--plan` filled circle `var(--c-primary)`; `--memory` ring `1.5px solid var(--c-primary-strong)`; `--day` 5 px square `var(--c-primary-strong)` rotated 45°. Shapes differ, so meaning never rests on colour alone (the cell's `aria-label` carries the counts).
  - `.cal-item`: full-width row, `min-height: 44px`, `text-align: start`, no border or background; rows are separated by `1px solid var(--c-divider)`.
  - Any `:hover` rule sits inside `@media (hover: hover)`; no `@keyframes`, no `transition: all`, no colour literal.

**Steps**
- [x] Write `test_calendar_templates.js` (use `const CT_EVIL = '<img src=x onerror=alert(1)>"&\'';`):
  - `calendarDayLabel("2026-12-19", { plans: [planned, cancelled], memories: [m], days: [], milestones: [ms] }, true)` → `"Thứ Bảy, 19/12/2026: 2 buổi hẹn, 1 khoảnh khắc, 1 ngày đặc biệt, hôm nay"`; `(…, undefined, false)` → `"Thứ Bảy, 19/12/2026"`.
  - `calendarMonthHtml(buildMonthGrid("2026-12", "2026-12-19"), { entries: {}, selectedIso: "2026-12-19", showToday: false })`: 4 blank cells, 31 `data-action="cal-select"` buttons, one `aria-pressed="true"` (on `data-iso="2026-12-19"`, which also has `tabindex="0"`), 30 `tabindex="-1"`, one `aria-current="date"`, no `cal-today`; title `Tháng 12, 2026`; `aria-label="Tháng trước"` and `"Tháng sau"`; weekday header in the order T2…CN. With `showToday: true` → one `data-action="cal-today"`.
  - Marks: an entry with a planned plan, a memory and a milestone gives `cal-mark--plan`, `cal-mark--memory`, `cal-mark--day` in that order; an entry with only a cancelled plan gives no `cal-mark`.
  - Agenda: a milestone row is not a button; a plan row has `data-action="cal-open-plan"` and its `data-id`, and a done plan shows `Đã xong`; a memory `{ date: "2026-12-19T20:15", location: "Quán" }` shows `20:15 · Quán`; no rows → `Chưa có gì trong ngày này.`; `Lên kế hoạch hẹn` is always there, `Thêm ngày đặc biệt` only with `canAddDay: true`; the heading has the `Hôm nay` pill for `todayIso`, and no pill for `"2026-12-01"`.
  - Escaping: `CT_EVIL` as plan title, plan `placeName`, memory title and location → no `<img`, `&lt;img` present; the `aria-label` of a cell never contains a raw `"` from data.
  - Hygiene for every template output, including the `CT_EVIL` outputs: no `/<[a-z][^>]*\son[a-z]+\s*=/i` in the output with attribute values stripped (`html.replace(/"[^"]*"/g, '""')`, as `tests/unit/ui/test_date_templates.js:135-136`; correctly escaped data inside an attribute would match the raw output), and on the raw output: no `style=`, no nested buttons (`/<button(?:(?!<\/button>)[\s\S])*<button/` does not match), no `Xoá`/`Huỷ`, no emoji (`/\p{Extended_Pictographic}/u`).
- [x] Apply the three stricter additions to the existing tests; append static tests: `calendar.css` has no hex/rgb/hsl colour and defines no `--c-*` property (same check as the UI-22 test at `test_static_assets.js:562-569`); the `.cal` rule has the four box declarations; `.cal-day` has `min-height: 44px`; `calendar.css` has no `@keyframes`.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the glyphs, `calendar_templates.js` and `calendar.css`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes; `icon("chevron-left")`, `icon("gift")`, `icon("sparkle")`, `icon("bell")` render (via `REQUIRED_ICONS`); the existing CSS checks (hover guard, no `transition: all`, Caveat only in `.hand`) now also run on `calendar.css` through `NEW_CSS`.

### Task 1.3: CalendarController (covers C1, C2, C3)

**Files**
- Create: `src/ui/calendar_controller.js`
- Test: Create `tests/unit/ui/test_calendar_controller.js`
- Modify: `tests/run_tests.js` (`"src/ui/calendar_controller.js"` right after `"src/ui/dates_controller.js"`; the test file right after `test_dates_controller.js`). `"src/ui/dates_controller.js"` is the last `SOURCE_FILES` element (`tests/run_tests.js:46`, no trailing comma, `];` on `:47`), so `:46` becomes `  "src/ui/dates_controller.js",` and the new entry is the last element, without a comma. This is the 8th old line of the Task 3.4 diff guard.

**Interfaces**
- Consumes: Task 1.1 and 1.2 functions, `formatLocalDate` (`src/utils/local_date.js:13-16`), `formatMonthLabel`, `formatWeekdayLong`, `formatDateVi`; from the app: `app.dates.plans`, `app.dates.openPlanSheet(opts)` (`dates_controller.js:870`), `app.dates.openPlanDetail(id)` (`:1003`), `app.dates.routeState()` (`:77`), `app.memories`, `app.openMemoryDetail(mem)` (`app.js:1602`), `app.config.startDate`, `app.isAuthenticated`, `app.currentView`.
- Produces `class CalendarController` (`root.CalendarController`):
  - `constructor(deps: {app, store?, now?: () => Date, random?: () => number, doc?: Document | null})` — same defaults as `DatesController` (`dates_controller.js:24-29`); `store` is kept for M2. Sets `this.selectedIso = todayIso()` and `this.monthKey = monthKeyOf(selectedIso)`.
  - Non-DOM: `init()` (M1: `if (this.doc) this.bindDom()`), `todayIso()`, `selectDay(iso): boolean` (`false` and no change for an invalid ISO; otherwise sets `selectedIso` and `monthKey = monthKeyOf(iso)`), `moveSelection(deltaDays): boolean`, `shiftMonth(delta): void` (new `monthKey`; `selectedIso` = today when today is in that month, else its 1st), `goToday(): void`, `plansSource(): object[]` (`app.dates ? app.dates.plans : []`), `dayOccurrences(): Array<{iso, day}>` (M1: `[]`), `monthEntries(): object` (`collectCalendarEntries` over `monthRange(monthKey)` with `plansSource()`, `app.memories || []`, `dayOccurrences()`, `app.config ? app.config.startDate : ""`), `agendaEntry(iso): {plans, memories, days, milestones}` (collected over `[iso, iso]`; empty lists when nothing), `fabAction(): {label: "Lên kế hoạch hẹn", run}`, `planOnSelectedDay(): void` (`app.dates.openPlanSheet({ prefill: { date: this.selectedIso } })` when `app.dates` exists), `isVisible(): boolean` (`doc` and `app.dates` and `app.currentView === "dates"` and `app.dates.routeState().datesTab === "calendar"`; `app.dates` is `null` when `DatesController` failed to start while `applyView` still set `currentView = "dates"`, `app.js:2064, 2076`).
  - DOM: `render()` (no doc → return; guest → `lock()`; else fills `#cal-month` with `calendarMonthHtml(buildMonthGrid(monthKey, today), { entries, selectedIso, showToday: selectedIso !== today || monthKey !== monthKeyOf(today) })` and `#cal-agenda` with `calendarAgendaHtml(selectedIso, entries[selectedIso], { todayIso, canAddDay: false })`, computing `monthEntries()` once), `refresh()` (`if (this.isVisible()) this.render()`), `lock()` (empties `#cal-month`, `#cal-agenda`, `#cal-status`), `bindDom()`.
  - `bindDom()`: one click listener on `#dates-panel-calendar` for `cal-prev` / `cal-next` (`shiftMonth(∓1)`), `cal-today`, `cal-select` (`data-iso`), `cal-open-plan` (`app.dates.openPlanDetail(id)`), `cal-open-memory` (find with `String(m.id) === id`, then `app.openMemoryDetail`), `cal-plan-day`. A keydown listener on `#cal-month`, only when the target is a `.cal-day` button: ArrowLeft −1, ArrowRight +1, ArrowUp −7, ArrowDown +7 → `preventDefault`, `moveSelection`, `render`, focus the selected cell. After a month change write `formatMonthLabel(monthKey)` into `#cal-status`; after a day change write `formatWeekdayLong(iso) + ", " + formatDateVi(iso)`.
  - Focus kept across `render()`: before replacing `#cal-month`, note whether the focused element is inside it and whether it is a day cell or which `data-action` it has; afterwards focus the selected cell (day cell, or `cal-today`, which disappears) or the button with the same `data-action`.

**Steps**
- [x] Write the tests (doc: null; see Conventions):
  - Initial `monthKey` `"2026-12"`, `selectedIso` `"2026-12-19"`.
  - `shiftMonth(1)` → `"2027-01"`, selected `"2027-01-01"`; `shiftMonth(-1)` → back to `"2026-12"`, selected `"2026-12-19"`; `selectDay("2026-11-23")` → `monthKey` `"2026-11"`; `selectDay("bad")` → `false`, no change; `goToday()` → `"2026-12-19"`; after `selectDay("2026-12-31")`, `moveSelection(1)` → `"2027-01-01"` and `monthKey` `"2027-01"`.
  - `monthEntries()` with a stub plan on `2026-12-19` and a memory on `2026-12-05` has both; after `selectDay("2026-11-23")` it has the 600-day milestone. `agendaEntry("2026-12-02")` → four empty lists.
  - `fabAction().label` is `"Lên kế hoạch hẹn"` and `run()` calls the stub `openPlanSheet` once with `{ prefill: { date: "2026-12-19" } }`; with `app.dates: null`, `run()` does not throw and `plansSource()` is `[]`.
  - `render()`, `refresh()`, `lock()` do not throw with `doc: null`; `isVisible()` is `false`.
  - `isVisible()` with a truthy doc (the one exception to `doc: null`): build the controller with `doc: {}` and `ccApp({ dates: null })` → `isVisible()` returns `false` and does not throw; with `ccApp()` (dates stub on `datesTab: "calendar"`, `currentView: "dates"`) → `true`. On these two controllers call only `isVisible()` (no `init`, `render` or `refresh`, which would touch the stub doc).
- [x] Register; run TEST → expect FAIL.
- [x] Implement `calendar_controller.js`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes with the new controller tests.

### Task 1.4: Hẹn hò integration — route, 4th segment, panel, hooks (covers C1, C3, C8)

**Files**
- Modify: `src/ui/route.js:3` (doc comment), `:11-20` (`parseDatesRoute`: `parts[1] === "calendar"` → `datesTab: "calendar"`), `:22-27` (`buildDatesHash`: `"calendar"` → `"#dates/calendar"`)
- Modify: `index.html:148` (add class `dates-tabs`: `class="segmented segmented--full dates-tabs"`), after `:151` add `<button type="button" class="segmented__option" role="tab" id="tab-dates-calendar" data-dates-tab="calendar" aria-controls="dates-panel-calendar" aria-selected="false">Lịch</button>`; after `:165` add the panel `<div id="dates-panel-calendar" class="dates-panel page" role="tabpanel" aria-labelledby="tab-dates-calendar" hidden>` holding `<div class="cal" id="cal-month"></div>`, `<section class="cal-agenda" id="cal-agenda" aria-labelledby="cal-agenda-title"></section>`, `<p class="visually-hidden" id="cal-status" role="status"></p>`; after `:34` add `<link rel="stylesheet" href="src/styles/calendar.css?v=7.5">`; add `<script src="src/services/calendar_month.js?v=7.5"></script>` after `:689` (`date_plans.js`), `src/ui/calendar_templates.js` after `:695` (`date_templates.js`), `src/ui/calendar_controller.js` after `:702` (`dates_controller.js`, so before `app_shell.js` and `app.js`).
- Modify: `src/styles/dates.css` (append): `.dates-tabs .segmented__option { flex: 1 1 auto; padding-inline: var(--s-2); white-space: nowrap; }` and `@media (max-width: 389px) { .dates-tabs .segmented__option { font-size: 0.875rem; } }`. Same specificity as `.segmented--full .segmented__option` (`src/styles/places.css:5`) and loaded later, so it wins for Hẹn hò only; Places keeps equal-width options.
- Modify: `src/ui/dates_controller.js:20` (`DATES_TABS` += `"calendar"`); `:114-117` `fabAction` (first line: `if (this.route.datesTab === "calendar" && this.app.calendar) return this.app.calendar.fabAction();`); `:457-465` `render` (after `this.renderIdeas();`: `if (this.route.datesTab === "calendar" && this.app.calendar) this.app.calendar.render();`); `:886` `openPlanSheet` (`edit ? edit.date : (base.date || "")`); `:989` `afterPlanSaved` (right after the `currentView` check: `if (this.route.datesTab === "calendar") return;`, so a plan saved from Lịch keeps the user on Lịch; the calendar re-renders through `commitPlans` → `refresh` → `render`).
- Modify: `sw.js:8-60` (`SHELL_FILES` += `"src/styles/calendar.css"`, `"src/services/calendar_month.js"`, `"src/ui/calendar_templates.js"`, `"src/ui/calendar_controller.js"`)
- Test: append to `tests/unit/ui/test_route.js`, `tests/unit/ui/test_dates_controller.js`; E1 in `tests/unit/ui/test_static_assets.js:551-555`; append static tests.

**Interfaces**
- Consumes: `CalendarController#fabAction`, `#render` (Task 1.3).
- Produces: `parseRoute("#dates/calendar").datesTab === "calendar"`, `buildHash({ view: "dates", datesTab: "calendar" }) === "#dates/calendar"`; `DatesController` accepts the `calendar` tab in `setRoute`, `selectTab`, `syncTabUi`.

**Steps**
- [x] Tests: route round-trip of `#dates/calendar`; `#dates/xyz` still gives `upcoming` (existing test unchanged). DatesController (doc: null, `dcController` helper at `test_dates_controller.js:7-14`): `setRoute(parseRoute("#dates/calendar"))` → `routeState().datesTab === "calendar"`; with `app.calendar = { fabAction: () => ({ label: "X", run() {} }) }` on that tab → `fabAction().label === "X"`; without `app.calendar` → `"Lên kế hoạch hẹn"`; `selectTab("calendar")` works with no DOM.
- [x] Apply E1. Static tests: the Hẹn hò segmented has class `dates-tabs`, and its `data-dates-tab` values are in the order `upcoming, ideas, past, calendar`; `#dates-panel-calendar` has `role="tabpanel"`, `aria-labelledby="tab-dates-calendar"`, `hidden`, and holds `id="cal-month"`, `id="cal-agenda"` and `id="cal-status"` (with `role="status"` and class `visually-hidden`); `dates.css` contains the `.dates-tabs .segmented__option` rule with `flex: 1 1 auto`, `padding-inline: var(--s-2)`, `white-space: nowrap`, and a `@media (max-width: 389px)` block containing `font-size: 0.875rem` for it; `calendar.css` is linked after `dates.css`; the three scripts load in the order given above; `dates_controller.js` matches `/edit \? edit\.date : \(base\.date \|\| ""\)/`; in the `afterPlanSaved(` slice, `this.route.datesTab === "calendar"` comes before `selectTab(target)`.
- [x] Run TEST → expect FAIL.
- [x] Implement the route, markup, CSS, hooks and precache entries.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the existing precache tests at `test_static_assets.js:25-35` pass with the new files).

**Done when:** TEST passes; E1 is the only changed baseline line of this task.

### Task 1.5: App wiring and version 7.6 (covers C1, C2, C3, C8)

**Files**
- Modify: `app.js:1711-1721` (`initDates`): after the existing `try … catch` add a second, separate one: `this.calendar = new CalendarController({ app: this, store: createDatesStore(storage) }); this.calendar.init();`, whose catch logs `"Không khởi tạo được Lịch:"` and sets `this.calendar = null`. It runs before `initPlaces`, which does the first `switchView` (`app.js:1921-1924`), so an initial `#dates/calendar` renders.
- Modify: `app.js:586-608` (`applyAuthMode`): guest branch, after `if (this.dates) this.dates.lock();` add `if (this.calendar) this.calendar.lock();`; in the `hasInitialRender` block, after `this.dates.refresh()`, add `if (this.calendar) this.calendar.refresh();`.
- Run: `sh scripts/bump_version.sh 7.6`
- Test: append to `tests/unit/app/test_journey_app.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Produces: `journeyApp.calendar` (a `CalendarController` or `null`).

**Steps**
- [x] Tests:
  - `test_journey_app.js`: on `Object.create(JourneyAppClass.prototype)`, `inst.initDates()` sets `inst.dates instanceof DatesController` and `inst.calendar instanceof CalendarController` (`window` in that harness has no `localStorage`, so both stores use memory). With `globalThis.CalendarController` temporarily replaced by a constructor that throws (restore it in `finally`), `inst.calendar === null` and `inst.dates` is still set.
  - Static: in the `applyAuthMode(` slice, `this.calendar.lock()` appears in the guest branch and `this.calendar.refresh()` after `this.dates.refresh()`; the `initDates(` slice has `new CalendarController(` after `new DatesController(` and two `catch` blocks.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 7.6` → `Version set to 7.6`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the "one cache version everywhere" test passes at 7.6).

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode (BC step 4). Open Hẹn hò: four segments "Sắp tới · Ý tưởng · Đã qua · Lịch". At 320, 360, 375, 390 and 430 px wide, every option has `scrollWidth <= clientWidth` and so does the segmented group.
- Tap Lịch: the URL is `#dates/calendar`; the month card shows the current month, weekdays T2…CN, today ringed and selected; the FAB reads "Lên kế hoạch hẹn".
- "Tháng trước" / "Tháng sau" change the month and the status line; "Hôm nay" returns; ArrowLeft/Right/Up/Down move the selected day and cross months; Tab reaches the selected cell only once.
- Navigate to April 2026: 02/04 has a diamond mark and the agenda lists "Kỷ niệm 1 năm yêu nhau" (with the default start date 2025-04-02). November 2025 shows the sample Moment of 20/11/2025 (ring mark); tapping its agenda row opens the Moment detail.
- "Lên kế hoạch hẹn" in the agenda opens the plan sheet with that day filled in; saving keeps Lịch, the day gets a filled dot and the agenda row; tapping the row opens the plan detail; marking it "Đã xong" keeps the dot; "Hủy buổi hẹn" removes the dot and the row shows "Đã hủy".
- Reload on `#dates/calendar` keeps Lịch; Back returns to the previous segment.
- Guest (plain reload, not unlocked): opening `#dates/calendar` shows the unlock sheet, then Moments; `#cal-month` is empty.
- NHS at 320 px on Lịch; EFS; BC 5a cleanup; no console error.

**Done when:** TEST passes at version 7.6 and the Browser check is reported per BC rule 8.

---

## Milestone 2: Ngày đặc biệt và thẻ nhắc
Difficulty: routine

Ends with: special days can be added, edited and deleted (with undo) in Lịch; they show a countdown and an ordinal, appear in the calendar and agenda, and produce gentle reminder cards on the Moments home page; an automatic "Kỷ niệm ngày yêu" card is listed. Local only, marked "Chưa đồng bộ". Version 7.7.

### Task 2.1: Special-days service and local store (covers C4, C5, C6, C7 payload)

**Files**
- Create: `src/services/special_days.js`
- Modify: `src/adapters/dates_store.js:11-16` (`DATES_STORAGE_KEYS` += `specialDays: "journey_special_days_v1"`, `deletedSpecialDays: "journey_deleted_special_day_ids"`), `:93-95` (`deletedKey`: `"plan"` → plans, `"day"` → `deletedSpecialDays`, anything else → ideas, as today), `:120-127` (`loadSpecialDays`, `saveSpecialDays`)
- Modify: `index.html` (`<script src="src/services/special_days.js?v=7.6"></script>` right after `calendar_month.js`), `sw.js` (`SHELL_FILES` += `"src/services/special_days.js"`)
- Test: Create `tests/unit/services/test_special_days.js`; append to `tests/unit/adapters/test_dates_store.js`
- Modify: `tests/run_tests.js` (`"src/services/special_days.js"` right after `calendar_month.js`; the test right after `test_calendar_month.js`)

**Interfaces** (pure; inputs never mutated; consumes `parseIsoDate`, `isoDayNumber` from Task 1.1)
- `SPECIAL_DAY_KINDS = [{ id: "birthday", label: "Sinh nhật" }, { id: "anniversary", label: "Kỷ niệm" }, { id: "other", label: "Khác" }]`; `SPECIAL_DAY_REPEATS = [{ id: "yearly", label: "Hằng năm" }, { id: "once", label: "Một lần" }]`; `SPECIAL_DAY_REMINDERS = [{ value: -1, label: "Không nhắc" }, { value: 0, label: "Đúng ngày" }, { value: 1, label: "Trước 1 ngày" }, { value: 3, label: "Trước 3 ngày" }, { value: 7, label: "Trước 7 ngày" }, { value: 14, label: "Trước 14 ngày" }]`; `SPECIAL_DAY_LIMITS = { title: 60, note: 200 }`; default reminder 7.
- `normalizeSpecialDayFields(fields): {title, kind, date, repeat, remindDays, note}` — trim and clamp; unknown kind → `"other"`; unknown repeat → `"yearly"`; `remindDays` from a number or a non-empty numeric string, kept only when it is one of the six values, else 7; `date` kept only when `parseIsoDate` accepts it, else `""`.
- `missingSpecialDayFields(fields): string[]` (`"title"`, `"date"`, in that order).
- `createSpecialDay(fields, ctx: {id, now}): object` — throws `Error("missing:…")` like `createDatePlan` (`date_plans.js:76-85`); returns `{ id, …normalized, createdAt: now, updatedAt: now }`.
- `updateSpecialDay(days, id, fields, now): object[]` (keeps `id`, `createdAt`; throws on missing fields), `removeSpecialDay(days, id): object[]`.
- `specialDayOccurrence(day, year): string` — the yearly occurrence in `year`; Feb 29 → Feb 28 in a common year; `""` for an invalid date.
- `nextSpecialDayOccurrence(day, todayIso): string | null` — `once`: its date when `>= todayIso`, else `null`; `yearly`: its date when that is still `>= todayIso` (no occurrence before the original date), else this year's occurrence when `>= todayIso`, else next year's; `null` for an invalid date.
- `specialDaysInRange(days, fromIso, toIso): Array<{iso, day}>` — every occurrence inside the range (a range may cross a year end), sorted by `iso` then title. `once`: its date, when inside the range (past one-time days still show on their calendar day). `yearly`: `specialDayOccurrence(day, y)` for each year `y` the range touches, when inside the range and not before the original date. Records without a valid date give nothing.
- `specialDayCountdownLabel(daysLeft): string` — 0 `"Hôm nay"`, 1 `"Ngày mai"`, n `"Còn " + n + " ngày"`.
- `specialDayOrdinalText(day, iso): string` — only for `yearly`: `n = year(iso) − year(day.date)`; `n ≥ 1` → anniversary `"Tròn n năm"`, birthday `"Tròn n tuổi"`; otherwise `""`.
- `sortSpecialDays(days, todayIso): Array<{day, iso, daysLeft, past}>` — upcoming first (by `daysLeft`, then title, then id), then past one-time days (`past: true`, `iso` = their date, latest first), then records without a valid date (`iso: null`, `daysLeft: null`, `past: false`).
- `dueSpecialDayReminders(days, todayIso, limit): Array<{day, iso, daysLeft}>` — `remindDays >= 0` and `0 <= daysLeft <= remindDays`; sorted by `daysLeft`, then title; at most `limit`.
- `specialDayPayload(day): object` — exactly `{ type: "special_day", id, title, kind, date, repeat, remindDays, note, createdAt }`, never `syncState` or `updatedAt`.
- Store: `loadSpecialDays(): {items, error}`, `saveSpecialDays(items): boolean` (same `loadList`/`saveValue` as plans, so unreadable data is backed up to `journey_special_days_v1_unreadable` before an overwrite); `loadDeletedIds("day")` / `saveDeletedIds("day", ids)` use `journey_deleted_special_day_ids`.

**Steps**
- [x] Write `test_special_days.js` (today `2026-12-19`). Named fixtures (one `const SD_FIX` list, titles distinct): `y1` yearly birthday `1999-12-22`, `y2` yearly anniversary `2025-12-19`, `o1` once `2026-12-31`, `o2` once `2026-12-01`, `y3` yearly other `2027-03-08`, `y4` yearly anniversary `2024-02-29`, `y5` yearly other `2020-01-05`, `bad` with date `""`.
  - Normalize: title of 70 chars → 60; note of 250 → 200; kind `"evil"` → `"other"`; repeat `"x"` → `"yearly"`; remindDays `"3"` → 3, `"-1"` → -1, `14` → 14, `5` → 7, `""` → 7, `undefined` → 7; date `"2026-02-30"` → `""`, `"19/12/2026"` → `""`, `"2028-02-29"` kept. `missingSpecialDayFields({ title: " ", date: "" })` → `["title", "date"]`. `createSpecialDay` with a missing title throws.
  - `specialDayOccurrence({ date: "2024-02-29", repeat: "yearly" }, 2027)` → `"2027-02-28"`; `2028` → `"2028-02-29"`.
  - `nextSpecialDayOccurrence`: `y1` → `"2026-12-22"`; `y2` → `"2026-12-19"`; `o1` → `"2026-12-31"`; `o2` → `null`; `y3` → `"2027-03-08"`; `y4` → `"2027-02-28"`; `y5` → `"2027-01-05"`; `bad` → `null`.
  - Countdown: `0` → `"Hôm nay"`, `1` → `"Ngày mai"`, `104` → `"Còn 104 ngày"`.
  - Ordinal: birthday `1999-12-22` at `2026-12-22` → `"Tròn 27 tuổi"`; anniversary `2025-12-19` at `2026-12-19` → `"Tròn 1 năm"`; anniversary `2024-02-29` at `2027-02-28` → `"Tròn 3 năm"`; kind other → `""`; once → `""`; yearly `2027-03-08` at its own date → `""`.
  - `specialDaysInRange(SD_FIX, …)` over December 2026 → isos exactly `["2026-12-01", "2026-12-19", "2026-12-22", "2026-12-31"]` (`o2`, `y2`, `y1`, `o1`; `y3` has no 2026 occurrence because it starts in 2027); over `2026-12-28`…`2027-01-08` → exactly `["2026-12-31", "2027-01-05"]`; over February 2027 → exactly `["2027-02-28"]`.
  - `sortSpecialDays(SD_FIX, "2026-12-19")` → ids `y2, y1, o1, y5, y4, y3` (days left 0, 3, 12, 17, 71, 79), then `o2` (`past: true`, `iso` `"2026-12-01"`), then `bad` (`iso: null`, `daysLeft: null`).
  - `dueSpecialDayReminders`: A = birthday `1999-12-22` remind 7 (3 days), B = anniversary `2025-12-19` remind 0 (today), C = once `2026-12-31` remind 7 (12), D = remind -1 on today, E = yearly `2020-01-05` remind 14 (17) → ids `[B, A]`; with `limit` 1 → `[B]`; A with remind 1 → not due.
  - `specialDayPayload` keys equal `["type", "id", "title", "kind", "date", "repeat", "remindDays", "note", "createdAt"]`.
  - create/update/remove never mutate their input (compare a `JSON.stringify` copy).
- [x] Append store tests (reuse `dtFakeStorage`, `test_dates_store.js:3-9`): missing key → `{ items: [], error: false }`; round trip under `journey_special_days_v1`; `saveDeletedIds("day", ["d1", "d1"])` writes `["d1"]` to `journey_deleted_special_day_ids` and leaves the plan and idea tombstone keys absent; a non-array value → `error: true`, and the next save first copies the raw string to `journey_special_days_v1_unreadable`.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the service and the store changes; add the script tag and the precache entry.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes; `loadDeletedIds("plan")` and `loadDeletedIds("idea")` behave as before (existing store tests unchanged and green).

### Task 2.2: Special-day templates, styles and markup (covers C4, C5, C6, C8)

**Files**
- Modify: `src/ui/calendar_templates.js` (new functions; agenda rows for `entry.days`), `src/styles/calendar.css` (append)
- Modify: `index.html`: after `:87` (`#date-home-card`) add `<div id="special-day-home" class="special-home couple-only" hidden></div>`; inside `#dates-panel-calendar`, after `#cal-agenda`, add `<section class="special-days" id="special-days" aria-labelledby="special-days-title" hidden></section>`; after the `#date-done-modal` dialog (ends `:446`) add the special-day sheet below.
- Test: append to `tests/unit/ui/test_calendar_templates.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Consumes: Task 2.1 constants and functions, `selectOptionsHtml` (`date_templates.js:132-135`), `formatWeekdayShort`, `formatDayMonth`, `formatWeekdayLong`, `formatDateVi`, `icon`, `escapeHtml`.
- Produces:
  - `specialDayKindIcon(kind): string` — `"gift"` (birthday), `"sparkle"` (anniversary), `"calendar"` (other).
  - `specialDayCardHtml(item: {day, iso, daysLeft, past}): string` — `<article class="day-card[ is-past]" data-id>` with a head row: `<button type="button" class="day-card__open" data-action="day-edit" aria-label="<title>, <weekday long> <dd/MM/yyyy>[, <countdown>]">` (kind icon in `.day-card__icon`, title `t-headline clamp-2`, date line `formatWeekdayLong(iso) + ", " + formatDateVi(iso)` muted, then `<span class="date-pill">countdown</span>`, or `<span class="status day-status--past">Đã qua</span>` when `past`, or nothing when `iso` is `null`) and `<button type="button" class="icon-btn day-card__more" data-action="day-menu" aria-label="Thêm thao tác">`; a tags row (kind `tag--soft`; repeat `tag--plain`; ordinal `tag--soft` when non-empty; reminder `tag--plain` with the `bell` icon unless -1; `Chưa đồng bộ` status with `cloud-pending` when `day.syncState === "pending"`); the note as `<p class="day-card__note hand clamp-2">“…”</p>` when non-empty.
  - `loveDayCardHtml(info: {iso, years, daysLeft}): string` — `<article class="day-card day-card--auto">` with no button: sparkle icon, `Kỷ niệm ngày yêu`, date line, countdown pill, tags `Tròn <years> năm` and `Tự động`, line `Đổi ngày bắt đầu trong Cài đặt.`
  - `specialDaysSectionHtml(view: {auto, items}): string` — `<h3 class="t-headline special-days__title" id="special-days-title">Ngày đặc biệt</h3>`, then `<div class="special-days__list">` with the auto card (when `auto`) and the item cards; with no items, the empty line and `<button type="button" class="btn btn--primary" data-action="day-add">Thêm ngày đặc biệt</button>`.
  - `specialDaysErrorHtml(): string` — `.empty` with the error text and `<button type="button" class="btn btn--secondary" data-action="day-retry">Thử lại</button>`.
  - `specialDayHomeCardHtml(rem: {day, iso, daysLeft}): string` — `<button type="button" class="otd-row special-home-card" data-id data-iso aria-label="Ngày đặc biệt: <title>, <countdown>">` with a 48 px soft stub (day number of `iso`), the kind label (`Ngày đặc biệt` for other), the title (`special-home-card__title`) and the line from §Copy, then `icon("chevron-right")`. Same row as the date home card (`date_templates.js:304-313`).
  - `specialDayOptionsHtml(field: "kind" | "repeat" | "remind", selected: string): string` — `<option>`s from the constants. `selectOptionsHtml` reads `item.value` and compares it strictly to `selected` (`src/ui/date_templates.js:132-135`), while `SPECIAL_DAY_KINDS` / `SPECIAL_DAY_REPEATS` use `id` and `SPECIAL_DAY_REMINDERS` uses a numeric `value`; so the function first maps each constant to `{ value: String(item.id !== undefined ? item.id : item.value), label: item.label }` and then returns `selectOptionsHtml(mapped, String(selected))`.
  - `calendarAgendaHtml`: before the plan rows, one row per `entry.days` item: `<li><button type="button" class="cal-item" data-action="day-edit" data-id="<day.id>">` + kind icon + title + line `<kind label>[ · ordinal]`.
- Sheet markup (follow `#idea-modal`, `index.html:295-335`): `<dialog id="special-day-modal" class="sheet special-day-modal" aria-labelledby="special-day-modal-title">` › `.sheet__card` › header with `<h3 id="special-day-modal-title" class="t-title">Ngày đặc biệt mới</h3>` and the close button `id="close-special-day-modal-btn" aria-label="Đóng"` (same SVG as the others) › `<form id="special-day-form" novalidate>` with fields: `special-day-title-input` (text, `maxlength="60"`, `enterkeyhint="next"`, `autocapitalize="sentences"`, `autocomplete="off"`, `required`, `aria-describedby="special-day-title-error"`) and its error `<p class="field-error" id="special-day-title-error" role="alert" hidden>` (alert icon + `Nhập tên ngày đặc biệt để lưu.`); `special-day-kind-select` (`Loại`); `special-day-date-input` (`type="date"`, `required`, no `value`, `aria-describedby="special-day-date-error"`) and its error `Chọn ngày để lưu.`; `special-day-repeat-select` (`Lặp lại`); `special-day-remind-select` (`Nhắc trước`, `aria-describedby="special-day-remind-help"`) with `<p class="t-meta muted" id="special-day-remind-help">Thẻ nhắc hiện ở trang Khoảnh khắc.</p>`; `special-day-note-input` (textarea `rows="2"`, `maxlength="200"`, `enterkeyhint="done"`, `autocomplete="off"`); `.sheet__actions` with submit `id="save-special-day-btn"` `class="btn btn--primary btn--block btn--lg"` `Lưu ngày đặc biệt`.
- `calendar.css` additions: `.day-card` with the four box declarations, `padding: var(--s-4)`, flex column, `gap: var(--s-2)`; `.day-card__open` (flex, `min-width: 0`, no border or background, `text-align: start`); `.day-card__icon` (40 px circle, `var(--c-primary-soft)` / `var(--c-primary-strong)`; in `.is-past`, `var(--c-sunken)` / `var(--c-muted)`); `.day-card__tags` (wrap, `gap: var(--s-2)`); `.day-status--past { color: var(--c-muted); }`; `.special-days { margin-top: var(--s-6); padding-bottom: var(--s-8); }`, `.special-days__list` (flex column, `gap: var(--s-4)`); `.special-days[hidden], .special-home[hidden] { display: none; }`; `.special-home-card .date-stub { width: 48px; min-height: 48px; }`, `.special-home-card .date-stub__day { font-size: 1.25rem; }`, `.special-home-card__title` (one line with ellipsis); `.special-day-modal [hidden] { display: none; }`.

**Steps**
- [x] Template tests: `CT_EVIL` as title and note → escaped in the card, in its `aria-label` and in the home card's `aria-label`; a birthday `1999-12-22` remind 7 pending item at `2026-12-22` shows `Sinh nhật`, `Hằng năm`, `Tròn 27 tuổi`, `Nhắc trước 7 ngày`, `Chưa đồng bộ`, `Còn 3 ngày`; remind 0 shows `Nhắc đúng ngày`, remind -1 shows no reminder tag; a past item shows `Đã qua` and no `date-pill`; an `iso: null` item has neither; `loveDayCardHtml({ iso: "2027-04-02", years: 2, daysLeft: 104 })` has no `<button`, has `Tự động`, `Tròn 2 năm`, `Thứ Sáu, 02/04/2027`, `Còn 104 ngày`; the section with no items has the empty line and `data-action="day-add"`; the error HTML has `data-action="day-retry"`; the home card has `data-iso="2026-12-22"`, the stub day `22` and the line `Còn 3 ngày · T3 22/12 · Tròn 27 tuổi`; `specialDayOptionsHtml("remind", "7")` lists the six labels in order with `Trước 7 ngày` selected; an agenda entry with `days` gives a `data-action="day-edit"` button before the plan rows; the hygiene checks of Task 1.2 hold for every new template, including the `CT_EVIL` outputs, with the handler regex run on the attribute-stripped output exactly as in Task 1.2 (the escaped `aria-label` would match the raw output).
- [x] Static tests: the sheet has `.sheet__card`, `<form id="special-day-form" novalidate>`, a date input with `type="date"` and no `value`, `maxlength="60"` on the title and `maxlength="200"` on the note, and its close button has `aria-label="Đóng"`; `#special-day-home` is `<div id="special-day-home" class="special-home couple-only" hidden></div>` and sits after `id="date-home-card"` and before `id="period-chip"`; `#special-days` is inside `#dates-panel-calendar`; the `.day-card` rule has the four box declarations; `calendar_templates.js` and `index.html` contain no `Xoá`/`Huỷ`.
- [x] Run TEST → expect FAIL.
- [x] Implement the templates, CSS and markup.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the existing "every icon-only button has an aria-label" test covers the new close button).

**Done when:** TEST passes.

### Task 2.3: Special days in the CalendarController (covers C4, C5)

**Files**
- Modify: `src/ui/calendar_controller.js`
- Test: append to `tests/unit/ui/test_calendar_controller.js`

**Interfaces**
- Consumes: Tasks 2.1 and 2.2; `app.undo` (`src/services/undo_queue.js:25-38`), `app.showToast(message, duration, action)` (`app.js:815`), `root.confirmSheet({...})` and `root.actionMenu.open({ anchor, items })` (called the same way as `dates_controller.js:662, 671-673`), `app.config.startDate`.
- Produces (non-DOM): `load()` (`store.loadSpecialDays()` → `this.specialDays`, `this.daysError`; `this.deletedDayIds = store.loadDeletedIds("day")`; `this.pendingDeleteDayIds = new Set()`; `init()` now calls `load()` first), `newId(prefix)` (as `dates_controller.js:121-123`), `commitDays(next, changed): boolean` (save first; on failure keep state and return `false`; then `queueRecord(changed)` when given; then `refresh()`), `saveDayFields(fields, editingId): {record | null, missing: string[]}` (records are saved with `syncState: "pending"`), `removeDayLocally(id)`, `deleteDayWithUndo(id)` (schedules `"special_day:" + id`), `commitDayDelete(id)` (tombstone saved through `store.saveDeletedIds("day", …)`, then `queueDelete(id)`), `undoDayDelete(id, kept): boolean` (first line `if (!this.app.undo.cancel("special_day:" + id)) return false;`), `loveAnniversary(): {iso, years, daysLeft} | null` (first `"year"` item of `loveMilestonesInRange(startDate, today, addDaysIso(today, 366))`), `dayListView(): {auto, items}` (`items = sortSpecialDays(...)`), `dayOccurrences()` (now `specialDaysInRange(specialDays, from, to)` of the visible month), `fabAction()` → `{ label: "Thêm ngày đặc biệt", run: () => this.openDaySheet({ date: this.selectedIso }) }`, `queueRecord(record)` and `queueDelete(id)` (**M2: both return `Promise.resolve()` and do nothing**, see D5; Task 3.3 fills them in).
- Produces (DOM): `render()` also fills `#special-days` (error HTML or the section) and unhides it, and passes `canAddDay: true` to the agenda; `lock()` also empties and hides `#special-days` and closes `#special-day-modal`; clicks: `cal-add-day` and `day-add` → `openDaySheet({ date: selectedIso })`, `day-edit` → `openDaySheet({ edit })`, `day-menu` → `openDayMenu(id, anchor)` (`Xem trên lịch` / calendar icon → `showOnCalendar(id)`; `Sửa` / edit; `Xóa` / trash, danger → `deleteDay(id)`), `day-retry` → `load(); render()`.
  - `openDaySheet({edit?, date?})`: couple only; title per mode; fills the selects (`kind` default `"birthday"`, `repeat` `"yearly"`, `remind` `"7"`); the date is `edit.date`, else `opts.date || ""`; hides both errors; takes a snapshot of the fields; `showModal()`; focuses the title. `modal.beforeClose` asks the discard confirm when the snapshot differs (as `confirmDiscardIdea`, `dates_controller.js:734-737`); the close button goes through `appShell.requestClose(modal)`.
  - `submitDayForm()`: shows the errors from `missingSpecialDayFields` and focuses the first invalid field; busy state on `#save-special-day-btn` (`aria-busy`, `disabled`, `Đang lưu…`, reset in `finally`); on failure the toast `Chưa lưu được. Thử lại nhé.` and the sheet stays open; on success close, toast (offline text when `navigator.onLine === false`, else `Đã lưu ngày đặc biệt`), then `selectDay(nextSpecialDayOccurrence(record, today) || record.date)` and `render()`.
  - `deleteDay(id)`: the delete confirm from §Copy, then `deleteDayWithUndo`, then the toast `Đã xóa` with `Hoàn tác` → `undoDayDelete(id, kept)`.
  - `showOnCalendar(id)`: select the next occurrence (or the date), `render()`, scroll `#cal-month` into view and focus the selected cell.

**Steps**
- [x] Tests (doc: null; capture queue calls by overriding `ctrl.queueRecord` / `ctrl.queueDelete`, never by asserting that `app.sendToBackend` is unused, because Task 3.3 changes that):
  - Fresh store → `specialDays` `[]`, `daysError` `false`; a store whose `journey_special_days_v1` is `"{bad"` → `daysError` `true`.
  - `saveDayFields({ title: " ", date: "" }, "")` → `{ record: null, missing: ["title", "date"] }`, nothing saved, nothing queued.
  - Create → id starts with `"day-"`, `syncState` `"pending"`, the store holds it when `queueRecord` is called (read the store inside the override); edit → same id and `createdAt`, new title, pending.
  - A store whose `saveSpecialDays` returns `false` → `record: null`, `specialDays` unchanged, nothing queued.
  - Delete: `deleteDayWithUndo` removes the day from memory and store and adds the id to `pendingDeleteDayIds`; `timers.advance(5000)` → the tombstone is in `store.loadDeletedIds("day")`, `queueDelete` called once with the id. Undo inside the window → back in memory and store, no tombstone, `queueDelete` never called after `timers.advance(6000)`; undo after the commit → `false`, nothing restored.
  - `loveAnniversary()` → `{ iso: "2027-04-02", years: 2, daysLeft: 104 }`; with `config.startDate: "nope"` → `null`.
  - With a yearly birthday `1999-12-22`: `monthEntries()["2026-12-22"].days.length === 1` and its marks are `["day"]`; `dayListView().items[0].iso === "2026-12-22"`.
  - `fabAction().label === "Thêm ngày đặc biệt"`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes; the M1 controller tests are unchanged except the Task 1.3 FAB assertion, which Task 1.3 wrote in this job and which now has to read `"Thêm ngày đặc biệt"`. Log that one-line change in §Deviations with its old and new value (it is not a baseline test).

### Task 2.4: Home reminder cards and version 7.7 (covers C6, C8)

**Files**
- Modify: `src/ui/calendar_controller.js`
- Run: `sh scripts/bump_version.sh 7.7`
- Test: append to `tests/unit/ui/test_calendar_controller.js`

**Interfaces**
- Produces: `homeReminders(): Array<{day, iso, daysLeft}>` (`app.isAuthenticated ? dueSpecialDayReminders(specialDays, today, 2) : []`), `openFromHome(iso)` (when `app.dates` exists: `app.dates.route.datesTab = "calendar"` as `dates_controller.js:1177` does for the date card, `selectDay(iso)`, `app.switchView("dates")`), `renderHomeCards()` (DOM: fills `#special-day-home` with `specialDayHomeCardHtml` per reminder; `hidden` when there is none), `refresh()` now calls `renderHomeCards()` first, `lock()` also empties and hides `#special-day-home`, `bindDom()` adds a click listener on `#special-day-home` (`[data-iso]` → `openFromHome`), a `setInterval` of 60 000 ms calling `renderHomeCards` (the date card's rhythm, `dates_controller.js:15, 1181`), and a first `renderHomeCards()`.

**Steps**
- [x] Tests: with the Task 2.1 fixtures A and B in the store, `homeReminders()` returns ids `[B, A]`; with `isAuthenticated: false` → `[]`; `openFromHome("2026-12-22")` sets `app.dates.route.datesTab` to `"calendar"`, `selectedIso` to `"2026-12-22"`, and calls the stub `app.switchView("dates")` once; `refresh()` does not throw with `doc: null`.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 7.7` → `Version set to 7.7`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode. On Lịch the FAB reads "Thêm ngày đặc biệt"; the agenda has "Lên kế hoạch hẹn" and "Thêm ngày đặc biệt"; the section "Ngày đặc biệt" shows the automatic "Kỷ niệm ngày yêu" card and the empty line.
- Save with empty fields: both errors show, focus goes to the name, nothing is lost. Add "Sinh nhật Thư" (Sinh nhật, a date 3 days from today with an earlier year, Hằng năm, Trước 7 ngày): toast, the card shows "Còn 3 ngày", "Tròn N tuổi", "Nhắc trước 7 ngày", "Chưa đồng bộ"; the calendar day has a diamond and the agenda row opens the edit sheet; closing an edited sheet asks "Bỏ nội dung đang nhập?".
- ⋯ → "Xem trên lịch" selects that day; ⋯ → "Xóa" confirms, removes it, "Hoàn tác" brings it back; after 6 s it is still there.
- Moments page: the card "Sinh nhật · Sinh nhật Thư · Còn 3 ngày · …" sits under the counter card (and under the date card when present); tapping it opens `#dates/calendar` with that day selected. A day with "Không nhắc", or one beyond its lead, gives no card; at most two cards show.
- Offline (DevTools offline): adding a day shows "Đã lưu trên máy, sẽ đồng bộ khi có mạng."; after a reload the day is still there.
- Guest (plain reload): no reminder card, no calendar markup.
- NHS at 320 px on Lịch and in the sheet; EFS; BC 5a cleanup; no console error.

**Done when:** TEST passes at version 7.7 and the Browser check is reported per BC rule 8.

---

## Milestone 3: Đồng bộ ngày đặc biệt giữa hai điện thoại
Difficulty: hard

Ends with: special days queue in the outbox and sync through the `Dates` sheet (Kind `day`) once the owner redeploys the Apps Script by hand; until then, and with a backend deployed for job 1, they stay queued and pending without breaking any other sync. Version 7.8.

### Task 3.1: Client sync policy for special days (covers C7)

**Files**
- Modify: `src/services/sync_policy.js:15-21` (`KEY_PREFIX_BY_TYPE` += `special_day: "special_day", delete_special_day: "special_day"`), after `:35-38` add `isSpecialDayOutboxKey`, `:61-78` (`isConfirmedByServer`), `:80-86` (export)
- Test: append to `tests/unit/services/test_sync_policy.js`

**Interfaces**
- `outboxKey({ type: "special_day" | "delete_special_day", id })` → `"special_day:<id>"`.
- `isSpecialDayOutboxKey(key: string): boolean` — `String(key).startsWith("special_day:")`. `isDatesOutboxKey` stays as it is and is `false` for these keys.
- `isConfirmedByServer`: `delete_special_day` → `(deleted.specialDays || []).map(String).includes(id)`; `special_day` → always `false` (only the send reply confirms an upsert, the BUG-02 rule at `:75-76`).

**Steps**
- [x] Tests: both outbox keys; `isSpecialDayOutboxKey` true for `"special_day:day-1"`, false for `"special_dayx:1"`, `"date_plan:p"`, `"memory:m1"`, `"period"`, `""`; `isDatesOutboxKey("special_day:day-1") === false`; `isConfirmedByServer` is `false` for a `special_day` whose id is in `pulled.specialDays`, `true` for a `delete_special_day` whose id is in `deleted.specialDays`, and `false` for both types with an old-backend pull (no `specialDays` keys) and with `{}`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_sync_policy.js` test is unchanged.

**Done when:** TEST passes.

### Task 3.2: Backend — Kind `day` in the Dates sheet (covers C7)

**Files**
- Modify: `google-apps-script.js:265-274` (section comment: the sheet also holds special days; add constants `DAY_KINDS_ = ["birthday", "anniversary", "other"]`, `DAY_REPEATS_ = ["yearly", "once"]`, `DAY_REMINDERS_ = [-1, 0, 1, 3, 7, 14]`, `DAY_CLAMP_ = { title: 60, note: 200 }`), after `sanitizeIdea_` (`:317-332`) add `sanitizeSpecialDay_`, `:334-346` (`handleDateRecord_`: `kind === "plan" ? sanitizePlan_(data) : (kind === "day" ? sanitizeSpecialDay_(data) : sanitizeIdea_(data))`, and the `Date` cell `kind === "idea" ? "" : record.date`), `:357-369` (`POST_HANDLERS` += `special_day: function (ss, d) { return handleDateRecord_(ss, d, "day"); }`, `delete_special_day: function (ss, d) { return handleDeleteDateRecord_(ss, d, "day"); }`), `:454` (`DATES_OUT_KEYS_` += `day: "specialDays"`), `:491-498` (inside `if (isAuth)`: `out.specialDays = [];` after `out.dateIdeas = [];` and `out.deleted.specialDays = [];` after `out.deleted.dateIdeas = [];`)
- Test: Create `tests/unit/backend/test_apps_script_special_days.js`; E2 in `tests/unit/backend/test_apps_script_dates.js:48-49`
- Modify: `tests/run_tests.js` (`TEST_FILES`: the new file right after `test_apps_script_dates.js`)

**Interfaces**
- `sanitizeSpecialDay_(data)` → `{ title: clip_(data.title, 60), kind: (one of DAY_KINDS_) || "other", date: DATE_PATTERN_.test(date) ? date : "", repeat: (one of DAY_REPEATS_) || "yearly", remindDays: (typeof data.remindDays === "number" && one of DAY_REMINDERS_) ? data.remindDays : 7, note: clip_(data.note, 200), createdAt: Number(data.createdAt) || 0 }`. Only these keys reach `DataJson`; the `Title` cell goes through `sheetText_` (`:281-284`).
- GET (authenticated) keys in this order: `…, "deleted", "datePlans", "dateIdeas", "specialDays"`; `deleted`: `"memories", "places", "datePlans", "dateIdeas", "specialDays"`. Guest GET is unchanged.

**Steps**
- [x] Write `test_apps_script_special_days.js` (fake data; `const GS_PASS = { passcode: "correct-horse-battery" }`; a `GS_DAY(id, extra)` payload builder):
  1. Upsert twice → one row with Kind `"day"` and `Date` `"2026-12-22"`; an authenticated GET returns one `specialDays` item with `id`, `title`, `kind`, `date`, `repeat`, `remindDays`, `note`, `createdAt` as sent and a numeric `updatedAt > 0`.
  2. After a `special_day` write, the guest GET keys still equal the 8 keys of `test_apps_script_dates.js:45` and `deleted` the 2 keys of `:46`; the authenticated keys and `deleted` keys are as in Interfaces.
  3. `delete_special_day` → `success`, `deletedId`; GET lists it in `deleted.specialDays` and not in `specialDays`; a later upsert returns `deleted: true` and stays deleted; `deleted.datePlans` and `deleted.dateIdeas` stay `[]`.
  4. `since` returns only special days changed after the mark (use the busy-wait helper pattern of `test_apps_script_dates.js:11`).
  5. An unauthorized `special_day` POST (`postRaw` without or with a wrong passcode) → `code: "unauthorized"` and no `Dates` sheet.
  6. Sanitizing: `DataJson` has no passcode string, no `evil`, no `type`; title of 70 chars → 60, note of 250 → 200; kind `"evil"` → `"other"`; repeat `"weird"` → `"yearly"`; `remindDays: 5` → 7, `"3"` → 7, `-1` → -1; date `"19/12/2026"` → `""`; title `"=1+1"` → `Title` cell `"'=1+1"`, `DataJson.title` `"=1+1"`.
  7. A plan, an idea and a special day posted together → each comes back only under its own key (`datePlans`, `dateIdeas`, `specialDays`).
  8. A `day` row with corrupt `DataJson` is skipped without an error; the `Dates` header is still exactly `GD_DATES_HEADER` (`test_apps_script_dates.js:5`).
- [x] Apply E2.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the backend changes.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every other existing backend test is unchanged and green.

**Done when:** TEST passes; `git diff -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` prints `0` (the `Dates` header line is untouched).

### Task 3.3: Controller and app sync integration (covers C7)

**Files**
- Modify: `src/ui/calendar_controller.js` (sync methods)
- Modify: `app.js` — after `:65` add `const SPECIAL_DAYS_BACKEND_KEY = "journey_special_days_backend_v1";` (with a Vietnamese comment like `:64`); after `:175` add `this.specialDaysBackendReady = this.loadData(SPECIAL_DAYS_BACKEND_KEY, false) === true;`; `:3129` `canSend: (entry) => (!isDatesOutboxKey(entry.key) || this.datesBackendReady === true) && (!isSpecialDayOutboxKey(entry.key) || this.specialDaysBackendReady === true)`; `:3159` (right after the date orphan loop, before the memory loop) `if (this.calendar) for (const p of this.calendar.orphanPendingPayloads(new Set(this.syncEngine.keys()))) await this.enqueueDirect(p);`; `:3285-3287` (`handleWriteConfirmed`: `else if (p.type === "special_day" && this.calendar) this.calendar.markSynced(p.id);`); `:3329` (right after `await this.applyDatesData(data);`: `await this.applySpecialDaysData(data);`); after `applyDatesData` (`:3404-3416`) add `applySpecialDaysData`.
- Test: append to `tests/unit/ui/test_calendar_controller.js` and `tests/unit/app/test_journey_app.js`

**Interfaces**
- Controller: `queueRecord(record)` → `app.sendToBackend(specialDayPayload(record))` (resolves at once when `app.sendToBackend` is not a function, as `dates_controller.js:126-129`); `queueDelete(id)` → `app.sendToBackend({ type: "delete_special_day", id })`; `deltaOptions()` → `{ pendingIds: app.pendingIdsFor ? app.pendingIdsFor("special_day") : [], tombstones: deletedDayIds ∪ pendingDeleteDayIds }`; `rememberDeletedDayIds(ids)`; `mergePulled(data)` (server tombstones `(data.deleted || {}).specialDays || []` are remembered, then `applyDelta(this.specialDays, { upserts: data.specialDays || [], deletedIds }, deltaOptions())`; assign and `refresh()` only when the save succeeded, as `dates_controller.js:153-168`); `markSynced(id)` (as `:170-182`); `orphanPendingPayloads(queuedKeys: Set<string>)` (pending days whose `"special_day:" + id` is not queued → payloads); `unsyncedPayloads(data)` (`findUnsyncedLocal(this.specialDays, data.specialDays || [], (data.deleted || {}).specialDays || [], deltaOptions())` → payloads).
- App: `async applySpecialDaysData(data)` — the same shape as `applyDatesData` (`app.js:3404-3416`): return unless `data.isAuth === true` and `this.calendar`; `supported = Array.isArray(data.specialDays)`; save the flag only when it changes; when supported, `this.calendar.mergePulled(data)`, enqueue `unsyncedPayloads` with `enqueueDirect` when `data.since === 0`, and `flush()` once when the flag just became true. It never calls `sendToBackend` (the `syncReady` deadlock noted in the job-1 plan's Out of scope).

**Steps**
- [x] Controller tests: `mergePulled` adds a server day, applies a server tombstone and remembers it, keeps a day whose id is pending in the outbox (`app.pendingIdsFor` stub), ignores a server upsert for an id in `pendingDeleteDayIds`, and works when `data.deleted` is missing; `markSynced` removes `syncState` and saves; `orphanPendingPayloads(new Set(["special_day:day-1"]))` returns only the other pending day's payload; `unsyncedPayloads` returns local days the server does not have; `queueRecord` / `queueDelete` call a stub `app.sendToBackend` with `specialDayPayload(record)` and `{ type: "delete_special_day", id }`.
- [x] App tests (on `Object.create(JourneyAppClass.prototype)`, as `test_journey_app.js:127-144`):
  - `applySpecialDaysData`: an old backend (no key) keeps the flag `false` and merges nothing; the key sets and saves the flag once (`["journey_special_days_backend_v1", true]`), merges once and flushes once; a later pull without the key turns it off; a guest pull changes nothing; with `syncReady: new Promise(() => {})`, unsynced payloads are enqueued directly (no `sendToBackend`).
  - `initSync` with the real gate: `inst.config = { apiUrl: "" }`, `memories: []`, `places: []`, `renderTimeline`/`showToast` no-ops, `dates: null`, `calendar: null`, `postToBackend` replaced by a recorder that resolves `{ status: "success" }`; after `await inst.initSync()`, set `datesBackendReady = true`, `specialDaysBackendReady = false`, enqueue `date_plan:plan-1` and `special_day:day-1`, `await inst.syncEngine.flush()` → only the plan was sent and `special_day:day-1` is still queued; set `specialDaysBackendReady = true`, flush → the day is sent and the queue is empty. (`initSync` uses the memory outbox because the harness `window` has no `indexedDB`, `src/adapters/outbox_store.js:40-41`, and `syncFromBackend` returns at once on an empty `apiUrl`.)
  - `applyPulledData` end to end (the pattern of `test_journey_app.js:248-268`): a gated `special_day:day-1` upsert whose id the server already has survives the first pull that carries `specialDays: [...]` and is then sent.
  - `restoreQueuedState` order: with a dates stub returning a `date_plan` orphan, a calendar stub returning a `special_day` orphan and one pending memory, the calls are `date_plan…`, `special_day…`, then the memory.
  - `handleWriteConfirmed` for `special_day` calls `calendar.markSynced("day-1")`; `delete_special_day` does not.
  - Static: the `initSync(` slice still contains `isDatesOutboxKey` (existing test) and now also `isSpecialDayOutboxKey`; `applyPulledData` calls `applySpecialDaysData` after `applyDatesData`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_journey_app.js` test is unchanged and green.

**Browser check** (not a step, never ticked; BC rule 8)
- BC 5b, then couple mode with `apiUrl = ""` (BC step 4). Add a special day; `journeyApp.syncEngine.keys()` contains `"special_day:<id>"`; `journeyApp.specialDaysBackendReady` is `false`, so nothing is sent; the card shows "Chưa đồng bộ".
- Reload (after BC 5a): the page loads normally, BC 5b holds, the day is still there and is queued again by `restoreQueuedState` (`journeyApp.syncEngine.keys()`); Moments, Places, Bé and Hẹn hò work (EFS). End with BC 5a. No console error.

**Done when:** TEST passes and the Browser check is reported per BC rule 8.

### Task 3.4: README, version 7.8, final checks (covers C7, C8)

**Files**
- Modify: `README.md:10` (add a feature line after Hẹn hò: `**Lịch & ngày đặc biệt** (couple-only, Hẹn hò › Lịch): month calendar of plans, moments and love milestones; special days (birthdays, anniversaries) with yearly repeat, countdown and reminder cards on the Moments page. Special days sync between both phones once the new backend is deployed (see below).`), `:19-24` (architecture: `calendar_month`, `special_days`, `calendar_templates`, `calendar_controller`, `calendar.css`), `:40` (`Dates` also holds special days, Kind `day`), after `:44` (a paragraph **Updating to the Lịch version (manual redeploy required)**: paste the new `google-apps-script.js` and redeploy with Deploy → Manage deployments → Edit → New version, same URL; until then special days stay on each phone with "Chưa đồng bộ", while plans, ideas, Moments, Places and Bé keep syncing; rolling back to the previous version makes the old script ignore the Kind `day` rows, and special days stay on each phone marked "Chưa đồng bộ" until the new version is deployed again), `:62` (special days need the passcode too, like plans)
- Run: `sh scripts/bump_version.sh 7.8`

**Steps**
- [x] Edit the README.
- [x] Run `sh scripts/bump_version.sh 7.8` → `Version set to 7.8`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.
- [x] Run the guards and quote each output in the handoff note:
  - `grep -c "manual redeploy required" README.md` → `2` (the job-1 paragraph and the new one).
  - `git diff 076c98e -- app.js | grep -E '^[-+].*apiUrl: "https'; echo "exit=$?"` → no line, `exit=1` (the default `apiUrl` is untouched).
  - `git diff 076c98e -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` → `0`.
  - `git diff 076c98e -- tests/ | grep -E '^-[^-]'` → exactly these 8 old lines and nothing else: `tests/run_tests.js:46` (`  "src/ui/dates_controller.js"`, which gained a trailing comma in Task 1.3), `test_icons.js:6` (`  "calendar", "star", "shuffle", "x-circle", "coin"];`), `test_static_assets.js:8` (`  "src/styles/moments.css", …, "src/styles/dates.css"];`), `:364` (`    "src/ui/date_templates.js": readText("src/ui/date_templates.js") };`), `:551` (the "three segments" title), `:554` (count `3`), `test_apps_script_dates.js:48` and `:49`.
  - `grep -c 'Xoá\|Huỷ' src/ui/calendar_templates.js src/ui/calendar_controller.js index.html` → `0` for each file.
- [x] In the handoff note, state that the Apps Script must be redeployed by hand for special days to sync (request constraint 6, `docs/room-autopilot/request-original.md:9`).

**Done when:** TEST passes at version 7.8 and every guard prints its expected value.

---

## Final verification
- `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `<n> passed, 0 failed`, `exit=0`, with `<n>` > 392.
- There is no lint or type checker in this project; the static tests in `tests/unit/ui/test_static_assets.js` are the style and CSP gate.
- The Task 3.4 guards print their expected values.
- Browser checks (Tasks 1.5, 2.4, 3.3): their results, or explicit `Not verified` lines, in the coder's handoff notes. Blocks not run are the owner's manual checklist; a later block wins where behaviour changed (for example the Lịch FAB reads "Lên kế hoạch hẹn" in M1 and "Thêm ngày đặc biệt" from M2).

## Assumptions
- A1. There is no design spec for Roadmap item 2. This plan fixes the UI by reusing the Hẹn hò components (segmented control, card box, `date-pill`, tags, `.otd-row`, sheets) and the Kẹo Bông tokens; it adds no colour token and no typeface.
- A2. At a 320 px viewport the 7 calendar columns are about 41 px wide (the card's full width divided by 7; the gutter is 14 px there, `--gutter` in `src/styles/tokens.css`), so cells are 41 × 44 px; from 360 px they are at least 44 × 44. This is below the 44 px house rule only at 320 px and above the WCAG 2.5.8 minimum.
- A3. A Moment that arrives by sync while Lịch is on screen appears at the next render (a day tap, a month change or a segment change).
- A4. A birthday needs a year in the date field; when the year is unknown, the user can pick kind "Khác" to hide the age.
- A5. Two phones editing the same special day: the last write to reach the server wins (same as plans, job-1 plan A3).
- A6. The room's coder has had no browser tool so far (job-1 plan A8), so Browser check blocks are expected to come back as Not verified and the owner runs them by hand.
- A7. Special days are couple data, like plans: the backend returns them only to an authenticated GET and refuses unauthenticated writes.

## Out of scope / out-of-scope observations
- `scripts/test.sh` exits 0 under `jsc` even when tests fail (planner check: `quit(1)` → `exit=0`); this plan works around it with the TEST gate, a separate job could make the script check the summary line.
- The latent `syncReady` deadlock of `queueMemory`/`sendPlaceToBackend` noted in the job-1 plan (Out of scope) is not re-verified here; new paths use `enqueueDirect`.

## Decision log
- D1 (planner, 2026-12-02): Roadmap item 2 is chosen. Item 1 is finished (4/4 milestones, `Rollback (git stash): 0`, `docs/room-archive/2026-12-01-dating-app/summary.md:3-5`), so item 2 is the highest-value unfinished item in the ordered roadmap (`docs/advice/2026-12-01-dating-app.md:81-87`). Three milestones, as the roadmap sizes it.
- D2 (planner): "Lịch" is the 4th segment of Hẹn hò, not a 5th tab and not a header button. A test fixes the tab bar at 4 buttons (`tests/unit/ui/test_static_assets.js:289-293`), 4 tabs are already tight below 390 px (design spec §3.1), and the header must keep exactly 2 icon buttons (`test_static_assets.js:295-300`). Hẹn hò is couple-only, so the calendar's privacy comes for free. The segment is appended so existing segments keep their places (only E1 changes).
- D3 (planner): special days live in the existing `Dates` sheet as Kind `day` with `DataJson` (the job-1 D2 pattern): no new sheet, no new column. The old script skips unknown kinds (`google-apps-script.js:461-462`), so a rollback is harmless.
- D4 (planner): a separate capability flag for special days. A backend deployed for job 1 already returns `datePlans`, so the date flag would be `true`, but it answers `"ignored"` to `special_day` (`google-apps-script.js:377-378`) and the engine then removes the entry (`src/services/sync_engine.js:123-126`).
- D5 (planner): M2 is local only, and `queueRecord`/`queueDelete` are no-ops there. Before Task 3.1, `outboxKey` throws for the new type (`src/services/sync_policy.js:24-27`) and `sendToBackend` would show an error toast (`app.js:3236-3242`). The pending records made in M2 are queued in M3 by the orphan loop and, after a full pull, by `unsyncedPayloads` (the job-1 D10 pattern).
- D6 (planner): Feb 29 special days fall on Feb 28 in common years. Love anniversaries keep the existing `anniversaryDay` rule (JS date overflow, `src/services/milestones.js:32-35`), so the calendar agrees with the counter's milestone line, which this job does not change.
- D7 (planner): love milestones are derived, never stored or synced. They show in the calendar and as the automatic "Kỷ niệm ngày yêu" card, but give no home reminder, because the counter card already shows the countdown (`index.html:82-85`, `app.js:1195-1204`).
- D8 (planner): reminder cards only for user special days, at most 2, no dismiss button, the same "gentle" rule as the date home card (design spec §4.11). Lead options 0/1/3/7/14 days or none, default 7 (time to prepare a gift).
- D9 (planner): the visible month and the selected day are not in the URL, like the budget filter (design spec A5).
- D10 (planner): the TEST gate greps the summary line because the `jsc` exit code is always 0 (see Conventions).
- D11 (planner): no question round. The job runs on autopilot while the owner is away, the request asks the room to choose the highest-value item itself (`docs/room/request.md:7`), and the choices above change no existing data or cost.
- D12 (PR-01, Major, review `docs/reports/2026-12-02-review-dating-app-job2-c1r1.md`, revision 1): the Task 3.4 diff guard now expects 8 old lines, adding `tests/run_tests.js:46` (`  "src/ui/dates_controller.js"`), which must gain a trailing comma when Task 1.3 appends `calendar_controller.js` after the last `SOURCE_FILES` element. The guard command and the other 7 lines are unchanged; Task 1.3 Files and the File map row of `tests/run_tests.js` now say so. Planner re-check: a scratch copy of `tests/run_tests.js` with every registration of this plan applied, `diff -u … | grep -E '^-[^-]'` → only `-  "src/ui/dates_controller.js"`, exit 0; all ten existing files under `tests/` that this plan modifies end with a newline (`tail -c 1`), so appends remove no line.
- D13 (PR-02, Minor, same review): the handler-attribute regex of the template hygiene checks (Tasks 1.2 and 2.2) runs on the output with attribute values stripped, as `tests/unit/ui/test_date_templates.js:135-136` does; the other hygiene checks stay on the raw output. Planner re-check in `jsc`: an escaped `CT_EVIL` inside `aria-label` → raw `true`, stripped `false`; a real `onclick="x()"` → stripped `true`.
- D14 (PR-03, Minor, same review): `isVisible()` (Task 1.3) also requires `app.dates`, so `applyAuthMode` → `calendar.refresh()` cannot throw when `DatesController` failed to start and `currentView` is still `"dates"` (`app.js:2064`). New Task 1.3 test with a truthy stub doc: `app.dates: null` → `false`, dates stub on Lịch → `true`.
- D15 (PR-04, Minor, same review): `specialDayOptionsHtml` (Task 2.2) maps each constant to `{ value: String(id or value), label }` before it calls `selectOptionsHtml` (`src/ui/date_templates.js:132-135`), and compares against `String(selected)`.

## Deviations (filled by coder)
- M1 Task 1.5 (coder): the plan's static test counted "two `catch` blocks" in the `initDates(` slice, but the slice already holds a third `catch (e)` (the `window.localStorage` access). The test counts `console.error(` calls instead (one per controller, expected 2); same intent, no production change.
- M1 Task 1.2 (coder): the `.cal` / `.cal-agenda` box test checks the shared rule `.cal, .cal-agenda { … }` in `calendar.css`; same four declarations as required.
- M1 Task 1.4 (coder): the doc comment of `src/ui/route.js:3` now lists `#dates`, `#dates/past` and `#dates/calendar` (plan: "doc comment").
- M1 BUG-01 fix (coder): `renderTimeline` and the settings save refresh Lịch; a pulled Moment now shows at once (sooner than A3 expects).
- M2 Task 2.3 (coder): the Task 1.3 test "the FAB plans a date on the selected day" changed: `fabAction().label` now `"Thêm ngày đặc biệt"` (was `"Lên kế hoạch hẹn"`), and the `openPlanSheet` assertion now calls `planOnSelectedDay()` directly, because `fabAction().run()` opens the special-day sheet from M2 on (no-op with `doc: null`). Test title renamed accordingly.
- M2 Tasks 2.3/2.4 (coder): `src/ui/calendar_controller.js` is now about 500 lines (plan: all special-day and home-card code in this file; the ~300-line guideline is exceeded). A split needs a new file not in the plan, so it is left for a later job.
- M2 Task 2.3 (coder): `dayOccurrences(fromIso, toIso)` takes an optional range (default: the visible month) and `collect` passes its range, so `agendaEntry` for any day is right.
- M3 Task 3.2 (coder): `test_apps_script_special_days.js` defines its own `GS_DATES_HEADER` (same 8 values as `GD_DATES_HEADER`) and a small `GS_PLAN` builder, because top-level `const` names of `test_apps_script_dates.js` are not visible to other test files under `jsc` (load error "Can't find variable: GD_PLAN"). Same assertions as planned.
- M3 Task 3.3 (coder): the outbox key prefix of special days reuses the controller's existing `DAY_UNDO_KEY_PREFIX` (`"special_day:"`, identical to the outbox key) in `orphanPendingPayloads`; `deltaOptions()` also guards a missing `app.pendingIdsFor` (returns `[]`).
