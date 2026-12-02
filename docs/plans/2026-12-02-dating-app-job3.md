# Plan: Ước mơ chung — the couple's bucket list (Roadmap item 3)

- **Status:** APPROVED
- **Source:** `docs/room/request.md` (job 3 request: "Hãy chọn hạng mục giá trị cao nhất trong lộ trình mà chưa làm xong … gói gọn trong 2–4 milestone, mỗi milestone để app ở trạng thái chạy được."), `docs/room-autopilot/request-original.md` (binding constraints 1–8), `docs/advice/2026-12-01-dating-app.md:88` (Roadmap item 3: "**Bucket list của cặp đôi** (2-3 milestones): shared goals (to try, to go, to buy) with progress and completion that can become a Moment or a planned date; link to Places and the planner."), `docs/advice/2026-12-01-design-dating-app.md` (Hẹn hò component vocabulary and copy rules), `docs/room-archive/2026-12-01-dating-app/summary.md` and `docs/room-archive/2026-12-02-dating-app-job2/summary.md` (items 1 and 2 finished).
- **Goal:** Kim and Thư keep a shared list of wishes ("Ước mơ chung": things to try, places to go, things to have) with a per-wish counter and overall progress; a wish can link a Place, become a planned date, and be finished into a Moment; wishes sync between both phones, offline-first and backward compatible.
- **Approach:**
  - M1 adds a pure `wishes.js` service, local storage keys in the existing dates store, templates, styles, a `WishesController` and a new couple-only view `#wishes` reached from a button in the Hẹn hò title row. Add, edit, delete with undo, kind chips, two segments, a counter and "Đã làm được" with undo. Local only; records carry "Chưa đồng bộ".
  - M2 links wishes to the rest of the app: the done sheet with "Đã làm được và lưu khoảnh khắc", "Lên kế hoạch hẹn" from a wish (the plan sheet gets an `onSaved` option), and "Thêm vào ước mơ" in a Place's ⋯ menu.
  - M3 adds sync: outbox types behind their own capability gate, Kind `wish` rows in the existing `Dates` sheet, additive authenticated GET keys, and the README redeploy note.
- **Stack:** vanilla JS SPA, no build step (`index.html`, `app.js`, `src/**`), IIFE modules that attach to `window`, plain CSS per feature, dependency-free runner `tests/run_tests.js` run by `sh scripts/test.sh` (macOS `jsc`; no Node on this machine), Google Apps Script backend `google-apps-script.js` tested with in-memory fakes.
- **Baseline:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `484 passed, 0 failed`, `exit=0` (run 2026-12-02 on HEAD `ea6613c`; the tree has only `.DS_Store` changes).
- **UI checks:** none. There is no design spec for Roadmap item 3; this plan fixes the UI by reusing the Hẹn hò components (A1).
- **Global constraints:**
  - No new dependency, framework or build step. New JS files use the IIFE pattern of `src/services/special_days.js` and export only the names listed in the task Interfaces. Every new name was searched for in `app.js`, `index.html`, `google-apps-script.js`, `sw.js`, `src/`, `tests/` on 2026-12-02 (`grep -rn "wish"` → no hit): none exists yet.
  - Keep the CSP (`index.html:6`) unchanged: no inline `<script>`, no `on*=` attribute, no `style=` in new markup or templates. Every user string goes through `escapeHtml` in templates (including `aria-label` and `<option>`), or `textContent` in the DOM.
  - Never call the real backend to write. Do not change `DEFAULT_CONFIG.apiUrl` (`app.js:14`). Do not read, use or write any secret. All test data is fake.
  - Do not change the stored shape of existing records (memories, places, period, date plans, date ideas, special days), any existing localStorage key, or any existing sheet or column. The `Dates` header (`google-apps-script.js:30`) stays as it is; wishes are a new `Kind` value in it. Links live only on the wish (`placeId`, `memoryId`, `planId`).
  - Do not use `Intl`, `toLocaleDateString` or `structuredClone` in code the tests load (`src/utils/vi_format.js:3`: the `jsc` shell lacks ICU). Never parse an ISO day with `new Date("YYYY-MM-DD")`; days are compared as strings and validated with `parseIsoDate` (`src/services/calendar_month.js`).
  - New Vietnamese copy is exactly as written in §Copy. Use "Xóa" and "Hủy" (never "Xoá"/"Huỷ"), never "Hoàn thành" (banned in `index.html` by `tests/unit/ui/test_static_assets.js:588-593`), no emoji.
  - Existing tests: exactly six existing lines change in this job, all named here and nowhere else.
    - **E1** `tests/unit/ui/test_static_assets.js:8`: `"src/styles/wishes.css"` is appended to `NEW_CSS` (Task 1.2, a stricter addition: every CSS rule test then also runs on `wishes.css`).
    - **E2** `tests/unit/ui/test_static_assets.js:365`: the emoji-in-button sources gain `"src/ui/wish_templates.js": readText("src/ui/wish_templates.js")` (Task 1.2, stricter addition; the line's closing `};` moves to the new entry).
    - **E3** `tests/unit/backend/test_apps_script_dates.js:48-49` and **E4** `tests/unit/backend/test_apps_script_special_days.js:37-38`: both expected key arrays gain `"wishes"` at the end (Task 3.2). The new keys are additive and only in authenticated responses; the guest-shape assertions stay unchanged.
    - Nothing is removed, weakened or skipped. Every other test change is a new test. New files are registered in `tests/run_tests.js` by inserting new lines only (no existing line of that file changes, see Conventions).
  - Every milestone ends with the TEST gate passing and a cache-version bump (`sh scripts/bump_version.sh`). Do not commit, push or deploy (the router commits).
- **Review focus:**
  1. Navigation: `#wishes` is couple-only (guests get the unlock sheet, then Moments), the Hẹn hò tab stays highlighted, the FAB reads "Thêm ước mơ", "‹ Hẹn hò" and the tab bar lead back, and a failed `WishesController` never breaks Hẹn hò.
  2. Data safety: local-first saves, the unreadable-data backup of `dates_store.js:72-93` also covers the new keys, delete uses the cancel-first undo pattern (`calendar_controller.js:177-182`), counters stay inside `0…target`, done/reopen keep every link.
  3. Sync safety (M3): wishes have their own gate (`wishesBackendReady`). A backend deployed for job 2 answers `"ignored"` to an unknown type (`google-apps-script.js:398-399`) and the engine then drops the entry (`src/services/sync_engine.js:123-126`), so a `wish` entry must never be sent before an authenticated GET returns `wishes`. A pull never confirms a `wish` upsert (`src/services/sync_policy.js:82-83`); deletes are confirmed by tombstones.
  4. Backend compatibility and privacy: guest GET shape unchanged; wishes only in an authenticated GET; no new sheet or header change; the passcode and unknown fields never reach a cell; formula injection blocked in `Title`; the `Date` cell of a wish is its `doneOn` (never `undefined`).
  5. UI fit: the Hẹn hò title row and the wishes view fit 320–430 px without horizontal scroll; every tap target ≥ 44 px; status is icon + word.

> Coder: execute tasks in order, tick each checkbox when its step is done and its Verify passes, log any deviation in §Deviations. **Browser check** blocks are not steps: never tick or edit them; report them per BC rule 8. Line numbers were checked on 2026-12-02 against HEAD `ea6613c`; they shift after edits, so always locate code by the symbol or selector named next to the range.

## Conventions used by every task

- **TEST:** `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → prints `<n> passed, 0 failed` and `exit=0`. The exit code of `sh scripts/test.sh` alone is not evidence: under `jsc`, `quit(1)` still exits 0 (planner check in this session: a file containing `print("x"); quit(1);` run with the `jsc` binary of `scripts/test.sh:4` → `exit=0`), so the runner's `quit(code)` (`tests/run_tests.js:142`) has no effect. "Expect FAIL" means: `sh scripts/test.sh | tail -n 15` shows `≥ 1 failed` with `FAIL` lines naming the new tests, or a load error naming the not-yet-created file; the TEST gate then prints nothing and `exit=1`. `<n>` grows with every task and never drops below the previous task's count.
- **Register files by inserting lines only:** `SOURCE_FILES` (`tests/run_tests.js:18-51`): `"src/services/wishes.js",` after `:37` (`special_days.js`), `"src/ui/wish_templates.js",` after `:44` (`calendar_templates.js`), `"src/ui/wishes_controller.js",` after `:49` (`dates_controller.js`, which already ends with a comma; do not append after `:50`, the last element). `TEST_FILES` (`:52-89`): `"tests/unit/services/test_wishes.js",` after `:71`, `"tests/unit/backend/test_apps_script_wishes.js",` after `:75` (M3), `"tests/unit/ui/test_wish_templates.js",` after `:80`, `"tests/unit/ui/test_wishes_controller.js",` after `:82`.
- **Names in test files:** every file is run by an indirect `eval` (`tests/run_tests.js:146-147`). Top-level `function` declarations become shared globals, so reuse `dtFakeStorage` (`tests/unit/adapters/test_dates_store.js:3-9`), `makeUndoTimers` (`tests/unit/services/test_undo_queue.js:3-14`) and `createGasHarness` (`tests/unit/backend/test_apps_script.js:3`) and never copy them. Top-level `const` names are local to their file (job-2 deviation: "Can't find variable: GD_PLAN"), so each new file defines its own constants. Prefixes: `WL_`/`wl…` (service), `WT_`/`wt…` (templates), `WC_`/`wc…` (controller), `GW_`/`gw…` (backend).
- **Static tests** go at the end of `tests/unit/ui/test_static_assets.js` and reuse `indexHtml`, `swSource`, `appSource`, `NEW_CSS`, `readText`; one CSS rule is pulled out with `css.match(/<escaped selector>\s*\{[^}]*\}/)` as the existing tests do; code slices use `appSource.slice(appSource.indexOf("<method>("), …)` as `test_static_assets.js:780-787` does.
- **Controller tests** (`tests/unit/ui/test_wishes_controller.js`) build `new WishesController({ app: wcApp(), store: createDatesStore(null), now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null })` and call `init()`. `wcApp(extra)` returns `{ isAuthenticated: true, currentView: "wishes", places: [], memories: [], dates: null, …extra }`. Non-DOM methods must work with `doc: null`; `render`, `refresh`, `show`, `lock` return at once without a document. Capture queue calls by overriding `ctrl.queueRecord` / `ctrl.queueDelete` (never by asserting that `app.sendToBackend` is unused, because Task 3.3 changes that). Delete tests use `undo: new UndoQueue(timers)` with `const timers = makeUndoTimers();` inside the test. With the fixed `now` and `random: () => 0`, `newId("wish")` returns the same id every time, so a test creates at most one wish through `saveWishFields`; tests that need several wishes write fixture records with distinct `id`, `createdAt` and `updatedAt` into the store (`store.saveWishes([...])`) before `init()`.
- **Fixture dates** (checked with Python in this session): "now" is `new Date(2026, 11, 19, 10, 0)`, a Saturday, so `todayIso` is `2026-12-19`; 2026-12-26 is a Saturday (`T7 26/12`); 2026-12-01 is a Tuesday. `Math.round(3 * 100 / 8)` = 38, `Math.round(100 / 3)` = 33. Build dates with local constructors, never from ISO strings.
- **Browser check (BC):** same procedure as `docs/plans/2026-12-01-dating-app.md:42-75` (steps 1–8, NHS, EFS), used unchanged. Its `app.js` line numbers refer to an older HEAD; the behaviour it relies on is the same on `ea6613c` (`syncFromBackend` returns early on an empty `apiUrl`, `app.js:3314`; `postToBackend` rejects, `app.js:3243`). BC 5a removes every outbox entry; wishes, like plans, stay in localStorage. Blocks are plain bullets, never ticked. With a browser tool, run them and quote the results in the handoff note; without one, list each block under `## Not verified` as `Task N.M Browser check: not run (no browser tool)`. Blocks not run are the owner's manual checklist.

## Requirements of this job

| ID | Requirement | Acceptance (testable) |
|----|-------------|-----------------------|
| W1 | "Ước mơ chung" is a couple-only view (`#wishes`, `#wishes/done`) opened from a button in the Hẹn hò title row; "‹ Hẹn hò" goes back; the Hẹn hò tab stays highlighted; FAB "Thêm ước mơ"; a guest on `#wishes` gets the unlock sheet, then Moments | route, static and app tests; BC |
| W2 | Add, edit, delete (with undo) a wish: title, kind (Muốn thử / Muốn đi / Muốn có / Khác), optional count target, optional Place, note; validation; local-first with "Chưa đồng bộ" | service, store and controller tests; BC |
| W3 | Two segments "Chưa làm" / "Đã làm" with counts, kind chips, overall progress "Đã làm được d/t ước mơ", empty and error states | service, template and controller tests |
| W4 | Per-wish counter: "Thêm 1 lần" and "Bớt 1 lần", a bar and "p/t lần", clamped to `0…target`, only while the wish is open | service, template and controller tests |
| W5 | "Đã làm được" (with undo) and "Mở lại"; the done day is shown. From M2 the done sheet also offers "Đã làm được và lưu khoảnh khắc": the Moment sheet opens prefilled, the saved Moment is linked ("Xem khoảnh khắc ›"); declining loses nothing | service, template, controller and static tests; BC |
| W6 | (M2) "Lên kế hoạch hẹn" from a wish opens the plan sheet prefilled; the saved plan is linked and shows "Buổi hẹn T7 26/12 ›", which opens its detail | service, template, controller and static tests; BC |
| W7 | Places: a Place select in the wish sheet (M1); "Thêm vào ước mơ" in a Place's ⋯ menu prefills "Cùng đến <tên nơi>" (M2); a deleted Place never breaks a card | service, template, controller and static tests; BC |
| W8 | (M3) Wishes sync between both phones: outbox types, own capability gate, Kind `wish` rows in `Dates`, additive authenticated GET keys, tombstones, a pull never confirms an upsert; the README states the manual redeploy | sync-policy, backend and app tests; README grep |
| W9 | No regression: all tests green (only E1–E4 change existing lines), CSP kept, tokens-only CSS, escaping, Kẹo Bông card box, precache and version bump each milestone | TEST; static tests |
| W10 | Won't (now): reminders or due dates for wishes, photos on wishes, reordering, built-in wish suggestions, sharing outside the app | — |

| ID | Tasks |
|----|-------|
| W1 | 1.3, 1.4, 1.5 |
| W2 | 1.1, 1.2, 1.3 |
| W3 | 1.1, 1.2, 1.3 |
| W4 | 1.1, 1.2, 1.3 |
| W5 | 1.1, 1.3 (done, reopen), 2.1 (sheet, Moment) |
| W6 | 1.1 (prefill, link), 2.2 |
| W7 | 1.1, 1.3 (select), 2.3 (menu) |
| W8 | 1.1 (payload), 3.1, 3.2, 3.3, 3.4 |
| W9 | 1.2, 1.4, and the last step of every milestone |

## Data model (fixed here; every task uses these shapes)

- **Wish** (localStorage `journey_wishes_v1`), keys in exactly this order: `{ id: "wish-<ms>-<base36>", title (≤ 80), kind: "try" | "go" | "buy" | "other", note (≤ 200), placeId (≤ 120, "" = none), placeName (≤ 120, snapshot of the Place name at save time), target: 0 | 2…99 (0 = no counter), progress: 0…target (0 when target is 0), status: "open" | "done", doneOn: "" | "YYYY-MM-DD" (local day it was marked done; "" while open), memoryId (""), planId (""), createdAt: ms, updatedAt: ms, syncState?: "pending" }`.
- **Tombstones:** `journey_deleted_wish_ids` (array of id strings).
- **Outbox (M3):** `{ type: "wish", id, title, kind, note, placeId, placeName, target, progress, status, doneOn, memoryId, planId, createdAt }` and `{ type: "delete_wish", id }`, both with outbox key `wish:<id>`.
- **Backend (M3):** rows in the existing `Dates` sheet with `Kind` = `"wish"`, `Title` = the title (formula-safe), `Date` = `doneOn` ("" while open), `DataJson` = the sanitized record. GET (authenticated only) adds `wishes: []` and `deleted.wishes: []`.

## Copy (exact strings)

- Hẹn hò title row button: `Ước mơ chung` (star icon). Wishes view: region `aria-label="Trang ước mơ chung"`, back button `Hẹn hò` (chevron-left icon), title `Ước mơ chung`.
- Summary: `Đã làm được <d>/<t> ước mơ`; bar `aria-label="Tiến độ ước mơ chung"`.
- Segments: `Chưa làm <n>`, `Đã làm <n>`; tablist `aria-label="Lọc ước mơ"`. Kind chips: `Tất cả`, `Muốn thử`, `Muốn đi`, `Muốn có`, `Khác`; group `aria-label="Nhóm ước mơ"`. FAB: `Thêm ước mơ`.
- Card: kind label line; counter `<p>/<t> lần`, when full `Đủ <t>/<t> lần`; bar `aria-label="Tiến độ: <tên>"`; step button `Thêm 1 lần` with `aria-label="Thêm 1 lần: <tên>"`; done button `Đã làm được`; done status `Đã làm được · dd/MM/yyyy`; `Chưa đồng bộ`; menu button `aria-label="Thêm thao tác"`. M2: `Xem khoảnh khắc ›`, `Lưu thành khoảnh khắc`, plan row `Buổi hẹn <T2…CN> <dd/MM>` + ` · Đã xong` / ` · Đã hủy` + ` ›`.
- Card menu: open wish `Sửa`, (M2) `Lên kế hoạch hẹn`, `Bớt 1 lần` (only when progress > 0), `Xóa`; done wish `Sửa`, `Mở lại`, `Xóa`.
- Empty: open segment `Chưa có ước mơ nào` / `Ví dụ: ngắm tuyết, học nấu một món, mua một chiếc máy ảnh film.` / primary `Thêm ước mơ`; done segment `Chưa có ước mơ nào thành hiện thực` / `Khi hai đứa làm được một điều, nó sẽ nằm ở đây.`; kind filter `Chưa có ước mơ nào ở nhóm này` / secondary `Xem tất cả`. Error `Không tải được ước mơ. Thử lại nhé.` / `Thử lại`.
- Sheet: titles `Ước mơ mới` / `Sửa ước mơ`; labels `Tên ước mơ`, `Nhóm`, `Số lần muốn làm (không bắt buộc)` with helper `Để trống nếu chỉ cần làm một lần.` and placeholder `Ví dụ: 5`, `Địa điểm (không bắt buộc)`, `Ghi chú (không bắt buộc)`; button `Lưu ước mơ`, busy `Đang lưu…`; error `Nhập tên ước mơ để lưu.`; discard confirm `Bỏ nội dung đang nhập?` / `Bỏ` / `Viết tiếp`.
- Toasts: `Đã lưu ước mơ` (M2: with action `Xem` when saved outside the wishes view); offline `Đã lưu trên máy, sẽ đồng bộ khi có mạng.`; failure `Chưa lưu được. Thử lại nhé.`; done `Đã làm được một ước mơ` with action `Hoàn tác`; reopen `Đã mở lại ước mơ`; delete `Đã xóa` with action `Hoàn tác`. Delete confirm: `Xóa ước mơ này?` / `Ước mơ sẽ bị xóa trên cả hai điện thoại.` / `Xóa` (danger, trash icon) / `Giữ lại`.
- Done sheet (M2): title `Đã làm được rồi?`; buttons `Đã làm được`, `Đã làm được và lưu khoảnh khắc`, `Để sau`. Place menu (M2): `Thêm vào ước mơ`; prefill title `Cùng đến <tên nơi>`.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/services/wishes.js` | Create (1.1) | pure wish operations, counter, split/filter/summary, menu names, link resolution, prefills, payload |
| `src/adapters/dates_store.js` | Modify (1.1) | wish keys, load/save, tombstones |
| `src/ui/wish_templates.js` | Create (1.2), Modify (2.1, 2.2) | pure HTML: chips, summary, card, empty, error, kind options |
| `src/styles/wishes.css` | Create (1.2), Modify (2.2) | wishes view, card, counter and bars (tokens only) |
| `src/ui/wishes_controller.js` | Create (1.3), Modify (2.1, 2.2, 2.3, 3.3) | wishes view, sheet, menu, done sheet, links, sync seam |
| `src/ui/route.js` | Modify (1.4) | `#wishes`, `#wishes/done` |
| `src/ui/app_shell.js` | Modify (1.4) | view name, Hẹn hò tab highlight, FAB |
| `index.html` | Modify (1.4, 2.1) | Hẹn hò title row, wishes view, sheets, CSS and scripts |
| `src/styles/dates.css` | Modify (1.4) | drop the unused `.dates__title` rule |
| `sw.js` | Modify (1.4) | precache new files (version through the bump script) |
| `app.js` | Modify (1.5, 2.1, 2.3, 3.3) | view wiring, controller start, guest lock, refresh hooks, Place menu, sync |
| `src/ui/dates_controller.js` | Modify (2.2) | `onSaved` option of the plan sheet; refresh hook |
| `src/services/sync_policy.js` | Modify (3.1) | outbox types, `isWishOutboxKey`, confirmation rules |
| `google-apps-script.js` | Modify (3.2) | Kind `wish`: sanitizer, two POST handlers, authenticated GET keys |
| `README.md` | Modify (3.4) | feature, architecture, sheet, manual redeploy, rollback, privacy |
| `tests/run_tests.js` | Modify | register new files (inserted lines only) |
| `tests/unit/services/test_wishes.js`, `tests/unit/ui/test_wish_templates.js`, `tests/unit/ui/test_wishes_controller.js`, `tests/unit/backend/test_apps_script_wishes.js` | Create | new tests |
| `tests/unit/adapters/test_dates_store.js`, `tests/unit/ui/test_route.js`, `tests/unit/ui/test_static_assets.js`, `tests/unit/app/test_journey_app.js`, `tests/unit/services/test_sync_policy.js`, `tests/unit/backend/test_apps_script_dates.js`, `tests/unit/backend/test_apps_script_special_days.js` | Modify | append tests; E1–E4 are the only edits of existing lines |

---

## Milestone 1: Ước mơ chung — danh sách, thêm, sửa, xóa
Difficulty: routine

Ends with: Hẹn hò has an "Ước mơ chung" button; the couple-only `#wishes` view lists wishes in "Chưa làm" / "Đã làm" with kind chips, overall progress, per-wish counters, "Đã làm được" with undo, and an add/edit sheet with a Place select. Local only, marked "Chưa đồng bộ". Version 7.9.

### Task 1.1: Wish service and local store (covers W2, W3, W4, W5, W6, W7, W8 payload)

**Files**
- Create: `src/services/wishes.js`
- Modify: `src/adapters/dates_store.js:11-18` (`DATES_STORAGE_KEYS` += `wishes: "journey_wishes_v1"`, `deletedWishes: "journey_deleted_wish_ids"`), `:95-98` (`deletedKey`: `"plan"` → plans, `"day"` → special days, `"wish"` → `deletedWishes`, anything else → ideas, as today), `:123-132` (`loadWishes`, `saveWishes`)
- Test: Create `tests/unit/services/test_wishes.js`; append to `tests/unit/adapters/test_dates_store.js`
- Modify: `tests/run_tests.js` (register both new files, Conventions)

**Interfaces** (pure; inputs are never mutated; `wishes.js` loads after `calendar_month.js` and uses its `parseIsoDate`; `clamp(v, max)` = `String(v == null ? "" : v).trim().slice(0, max)`)
- `WISH_KINDS = [{ id: "try", label: "Muốn thử", icon: "sparkle" }, { id: "go", label: "Muốn đi", icon: "pin" }, { id: "buy", label: "Muốn có", icon: "gift" }, { id: "other", label: "Khác", icon: "star" }]`; `WISH_LIMITS = { title: 80, note: 200, placeName: 120, id: 120, targetMin: 2, targetMax: 99 }`.
- `wishKindLabel(kind): string` (`"Khác"` for unknown), `wishKindIcon(kind): string` (`"star"` for unknown).
- `normalizeWishTarget(value): number` — `n = Math.floor(Number(value))`; not finite or `n < 2` → 0; `n > 99` → 99.
- `normalizeWishFields(fields): {title, kind, note, placeId, placeName, target}` — clamp to the limits; unknown kind → `"other"`; `target` through `normalizeWishTarget`.
- `missingWishFields(fields): string[]` — `["title"]` when the normalized title is empty, else `[]`.
- `createWish(fields, ctx: {id, now}): object` — throws `Error("missing:title")` like `createDatePlan` (`src/services/date_plans.js:76-85`); returns the Data-model object with `progress: 0, status: "open", doneOn: "", memoryId: "", planId: "", createdAt: now, updatedAt: now`.
- `updateWish(wishes, id, fields, now): object[]` — throws on a missing title; the matching wish becomes `Object.assign({}, w, normalized, { progress: Math.min(w.progress || 0, normalized.target), updatedAt: now })` (keeps id, status, doneOn, memoryId, planId, createdAt and the key order).
- `removeWish(wishes, id): object[]`.
- `setWishDone(wishes, id, doneOn, now): object[]` — throws `Error("date")` unless `parseIsoDate(doneOn)` accepts it; an open wish gets `status: "done", doneOn, updatedAt: now` (progress unchanged); a done or missing wish → unchanged copy.
- `reopenWish(wishes, id, now): object[]` — a done wish gets `status: "open", doneOn: "", updatedAt: now`; otherwise unchanged copy.
- `canStepWish(wish, delta): boolean` — `delta` is 1 or -1; true only when `status === "open"`, `target > 0` and (`delta > 0` ? `progress < target` : `progress > 0`). `stepWishProgress(wishes, id, delta, now): object[]` — when `canStepWish`, `progress + delta` and `updatedAt: now`; otherwise an unchanged copy (same JSON).
- `linkWishMemory(wishes, id, memoryId, now)`, `linkWishPlan(wishes, id, planId, now): object[]` — set `String(value == null ? "" : value)` and `updatedAt: now`.
- `splitWishes(wishes): {open, done}` — open sorted by `createdAt` descending, then `id` ascending; done sorted by `doneOn` descending (string compare), then `updatedAt` descending, then `id` ascending.
- `filterWishes(list, kind): object[]` — a known kind id filters by `kind`; anything else (`"all"`) returns a copy.
- `wishSummary(wishes): {total, done, percent}` — `percent = total ? Math.round(done * 100 / total) : 0`.
- `wishMenuActions(wish): string[]` — done → `["edit", "reopen", "delete"]`; open → `["edit", "plan"]`, then `"unstep"` when `target > 0 && progress > 0`, then `"delete"`. (`"plan"` gets its menu item in Task 2.2; until then the controller skips unknown names.)
- `resolveWishPlace(wish, places): {place, deleted, name} | null` — `null` without `placeId`; found by `String(p.id) === String(wish.placeId)` → `{ place, deleted: false, name: place.name }`; else `{ place: null, deleted: true, name: wish.placeName || "" }`.
- `resolveWishMemory(wish, memories)`, `resolveWishPlan(wish, plans): object | null` — by `String(x.id) === String(link)`; `null` when the link is empty or not found.
- `momentPrefillFromWish(wish, places, todayIso): {title, date, location, placeId, story}` — `date = (wish.doneOn || todayIso) + "T12:00"`; `location` = the resolved place name or `""`; `placeId` = the live place id or `""`; `story = wish.note || ""` (shape of `momentPrefillFromPlan`, `date_plans.js:255-265`).
- `planPrefillFromWish(wish, places): {title, notes, placeId}` — `title` clamped to 80, `notes` clamped to 500, `placeId` = the live place id or `""`.
- `wishPrefillFromPlace(place): {title, kind, placeId, placeName}` — `{ title: clamp("Cùng đến " + place.name, 80), kind: "go", placeId: String(place.id || ""), placeName: clamp(place.name, 120) }`.
- `wishPayload(wish): object` — exactly the Data-model outbox object (`type: "wish"`), never `syncState` or `updatedAt`.
- Store: `loadWishes(): {items, error}`, `saveWishes(items): boolean` (same `loadList` / `saveValue` as plans, so unreadable data is backed up to `journey_wishes_v1_unreadable` before an overwrite); `loadDeletedIds("wish")` / `saveDeletedIds("wish", ids)` use `journey_deleted_wish_ids`.

**Steps**
- [x] Write `test_wishes.js` (today `2026-12-19`; one `const WL_FIX` list of distinct wishes):
  - Normalize: title of 90 chars → 80; note of 250 → 200; placeName of 130 → 120; kind `"evil"` → `"other"`, `"go"` kept; target `"5"` → 5, `5` → 5, `""` → 0, `"1"` → 0, `1` → 0, `"abc"` → 0, `150` → 99, `"2.7"` → 2, `-3` → 0, `undefined` → 0. `missingWishFields({ title: "  " })` → `["title"]`; `createWish({ title: "" }, …)` throws.
  - `createWish({ title: " Ngắm tuyết ", kind: "go", target: "3" }, { id: "wish-1", now: 1000 })` equals `{ id: "wish-1", title: "Ngắm tuyết", kind: "go", note: "", placeId: "", placeName: "", target: 3, progress: 0, status: "open", doneOn: "", memoryId: "", planId: "", createdAt: 1000, updatedAt: 1000 }` (assertEqual compares JSON, so the key order is checked too).
  - `updateWish`: a wish with target 3 and progress 2 edited to target `""` → target 0, progress 0; edited to target 5 → progress 2; target 5 progress 4 edited to target 2 → progress 2; id, status, doneOn, memoryId, planId and createdAt kept, `updatedAt` = now; a missing title throws.
  - Counter: target 3 progress 0 `+1` → 1; progress 3 `+1` → unchanged JSON; progress 0 `-1` → unchanged; a done wish and a target-0 wish → unchanged; `canStepWish` gives the matching booleans.
  - `setWishDone(…, "2026-12-19", 2000)` → done, `doneOn` `"2026-12-19"`, `updatedAt` 2000, progress unchanged; a second call → unchanged; `"2026-02-30"` throws. `reopenWish` → open, `doneOn` `""`; on an open wish → unchanged.
  - `linkWishMemory(…, 5, …)` → `memoryId` `"5"`; `linkWishPlan(…, "plan-9", …)` → `planId` `"plan-9"`.
  - `splitWishes`: open ids in `createdAt` descending order (ties by id); done ids by `doneOn` descending, then `updatedAt` descending. `filterWishes(list, "go")` keeps only `go`; `"all"` and `"bad"` keep all. `wishSummary` of 8 wishes with 3 done → `{ total: 8, done: 3, percent: 38 }`; of `[]` → `{ total: 0, done: 0, percent: 0 }`.
  - `wishMenuActions`: open without progress → `["edit", "plan", "delete"]`; open with target 3 and progress 1 → `["edit", "plan", "unstep", "delete"]`; done → `["edit", "reopen", "delete"]`.
  - Links: `resolveWishPlace` with places `[{ id: "place-1", name: "Hồ Con Rùa" }]` → found; placeId `"gone"` with placeName `"Quán cũ"` → `{ place: null, deleted: true, name: "Quán cũ" }`; no placeId → `null`. `resolveWishMemory` finds `{ id: 7 }` for memoryId `"7"`; a missing id → `null`. `resolveWishPlan` likewise.
  - Prefills: `momentPrefillFromWish` of a done wish with `doneOn: "2026-12-01"` → `date` `"2026-12-01T12:00"`; of an open wish → `"2026-12-19T12:00"`; with a deleted Place → `location` `"Quán cũ"`, `placeId` `""`. `planPrefillFromWish` → `{ title, notes, placeId }` with the live place id. `wishPrefillFromPlace({ id: "place-1", name: "Hồ Con Rùa" })` → `{ title: "Cùng đến Hồ Con Rùa", kind: "go", placeId: "place-1", placeName: "Hồ Con Rùa" }`.
  - `Object.keys(wishPayload(w))` equals `["type", "id", "title", "kind", "note", "placeId", "placeName", "target", "progress", "status", "doneOn", "memoryId", "planId", "createdAt"]` and `type` is `"wish"`.
  - No input is mutated (compare a `JSON.stringify` copy taken before each call).
- [x] Append store tests (reuse `dtFakeStorage`): missing key → `{ items: [], error: false }`; round trip under `journey_wishes_v1` keeps `syncState`; `saveDeletedIds("wish", ["w1", "w1"])` writes `["w1"]` to `journey_deleted_wish_ids` and leaves the plan, idea and special-day tombstone keys absent; a non-array value → `error: true`, and the next save first copies the raw string to `journey_wishes_v1_unreadable`.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the service and the store changes.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`, `<n>` > 484.

**Done when:** TEST passes; the existing store tests (plans, ideas, special days) are unchanged and green.

### Task 1.2: Wish templates and styles (covers W2, W3, W4, W9)

**Files**
- Create: `src/ui/wish_templates.js`, `src/styles/wishes.css`
- Test: Create `tests/unit/ui/test_wish_templates.js`; E1 and E2 in `tests/unit/ui/test_static_assets.js:8` and `:365`; append static tests
- Modify: `tests/run_tests.js` (register)

**Interfaces**
- Consumes: `escapeHtml`, `icon`, `formatDateVi`, `selectOptionsHtml` (`src/ui/date_templates.js:132-135`), Task 1.1 (`WISH_KINDS`, `wishKindLabel`, `wishKindIcon`).
- Produces:
  - `wishKindChipsHtml(selected): string` — `Tất cả` (`data-wish-kind="all"`) then the four kinds, each `<button type="button" class="chip" data-wish-kind="<id>" aria-pressed="true|false"><span class="chip__label">…</span></button>`; exactly one pressed.
  - `wishSummaryHtml(summary: {total, done, percent}): string` — `<p class="t-meta wish-summary__text">Đã làm được <d>/<t> ước mơ</p><progress class="wish-summary__bar" max="100" value="<percent>" aria-label="Tiến độ ước mơ chung"></progress>`.
  - `wishCardHtml(wish, opts: {place: ({name, deleted} | null)}): string` — `<article class="wish-card[ is-done]" data-id="…">` with, in order:
    - head `<div class="wish-card__head">`: `<span class="wish-card__icon" aria-hidden="true">` + `icon(wishKindIcon(kind))` + `</span>`, `<div class="wish-card__text"><h3 class="wish-card__title t-headline clamp-2">title</h3><p class="t-meta muted wish-card__kind">kind label</p></div>`, `<button type="button" class="icon-btn wish-card__more" data-action="wish-menu" aria-label="Thêm thao tác">` + `icon("more")`;
    - the note as `<p class="wish-card__note hand clamp-2">“…”</p>` when non-empty;
    - `<div class="wish-card__tags">` only when there is a place name or a pending mark: `<span class="tag tag--plain">` + pin icon + place name, and `<span class="status status--warn t-meta">` + `cloud-pending` icon + `Chưa đồng bộ` when `syncState === "pending"`;
    - the counter, only when `status === "open"` and `target > 0`: `<div class="wish-count"><progress class="wish-count__bar" max="<target>" value="<progress>" aria-label="Tiến độ: <title>"></progress><span class="t-meta wish-count__text"><p>/<t> lần</span>` (or `Đủ <t>/<t> lần` when full) and, while `progress < target`, `<button type="button" class="btn btn--soft wish-count__step" data-action="wish-step" aria-label="Thêm 1 lần: <title>">Thêm 1 lần</button>`;
    - `<div class="wish-card__actions">`: open → `<button type="button" class="btn btn--soft" data-action="wish-done">` + check icon + `Đã làm được</button>`; done → `<span class="status status--success t-meta">` + check icon + `Đã làm được` + (` · ` + `formatDateVi(doneOn)` when `doneOn` is set) + `</span>`.
  - `wishesEmptyHtml(kind: "open" | "done" | "filter"): string` — `.empty` with `icon("star", { size: 64 })` art and the §Copy texts; `open` has `<button type="button" class="btn btn--primary" data-action="wish-add">Thêm ước mơ</button>`; `filter` has `<button type="button" class="btn btn--secondary" data-action="wish-reset-kind">Xem tất cả</button>`.
  - `wishesErrorHtml(): string` — `.empty` with the error text and `<button type="button" class="btn btn--secondary" data-action="wish-retry">Thử lại</button>`.
  - `wishKindOptionsHtml(selected): string` — `selectOptionsHtml(WISH_KINDS.map((k) => ({ value: k.id, label: k.label })), selected)`.
- `wishes.css` required declarations (tokens only; the Kẹo Bông box of `.idea-card`, `src/styles/dates.css:18-29`):
  - `.wish-card`: `display: flex; flex-direction: column; gap: var(--s-2); padding: var(--s-4); border: 1.5px solid var(--c-card-edge); border-radius: var(--r-lg); background: var(--c-surface); box-shadow: var(--e-card); content-visibility: auto; contain-intrinsic-size: auto 160px;`.
  - `.wish-card__head` (flex, `align-items: flex-start`, `gap: var(--s-3)`); `.wish-card__text { flex: 1; min-width: 0; }`; `.wish-card__title`, `.wish-card__kind`, `.wish-card__note { margin: 0; }`; `.wish-card__more { flex: none; margin: calc(-1 * var(--s-2)) calc(-1 * var(--s-2)) 0 0; }`; `.wish-card__icon`: 40 px circle, `background: var(--c-primary-soft); color: var(--c-primary-strong)`; `.wish-card.is-done .wish-card__icon { background: var(--c-sunken); color: var(--c-muted); }`.
  - `.wish-card__tags` (flex wrap, `gap: var(--s-2)`); `.wish-card__actions` (flex, `align-items: center`, wrap, `gap: var(--s-2)`); `.wish-card__actions .btn, .wish-count__step` as `.idea-card__actions .btn` (`dates.css:38-39`: 40 px tall with a 44 px hit area through `::after`).
  - `.wish-count` (flex, `align-items: center`, `gap: var(--s-3)`); `.wish-count__text { flex: none; font-variant-numeric: tabular-nums; }`.
  - `.wish-count__bar, .wish-summary__bar`: `appearance: none; display: block; flex: 1; min-width: 0; width: 100%; height: 8px; border: 0; border-radius: var(--r-pill); background: var(--c-sunken); overflow: hidden;`, plus `::-webkit-progress-bar { background: var(--c-sunken); }`, `::-webkit-progress-value { background: var(--c-primary); border-radius: var(--r-pill); }`, `::-moz-progress-bar { background: var(--c-primary); }`.
  - `.wishes-head` (flex column, `align-items: flex-start`, `gap: var(--s-1)`, `padding-block: var(--s-2) var(--s-3)`); `.wishes-back { padding-inline: 0; }`; `.wish-summary` (flex column, `gap: var(--s-1)`, `align-self: stretch`, `margin-top: var(--s-2)`); `.wish-summary__text { margin: 0; }`; `.segmented__option [id^="count-wishes"] { margin-inline-start: var(--s-1); color: var(--c-muted); }`; `.dates-head__wishes { flex: none; padding-inline: var(--s-4); }`.
  - No `:hover` rule, no `@keyframes`, no `transition`, no colour literal, no `--c-*` definition.

**Steps**
- [x] Write `test_wish_templates.js` (`const WT_EVIL = '<img src=x onerror=alert(1)>"&\'';`):
  - `wishKindChipsHtml("go")`: labels in order `Tất cả, Muốn thử, Muốn đi, Muốn có, Khác`; one `aria-pressed="true"`, on `data-wish-kind="go"`.
  - `wishSummaryHtml({ total: 8, done: 3, percent: 38 })` contains `Đã làm được 3/8 ước mơ`, `max="100"`, `value="38"`, `aria-label="Tiến độ ước mơ chung"`.
  - An open wish (kind `try`, target 3, progress 1, note, pending) with place `{ name: "Quán", deleted: false }` shows `Muốn thử`, the note inside `hand`, `Quán`, `Chưa đồng bộ`, `1/3 lần`, `max="3"`, `value="1"`, `data-action="wish-step"`, `aria-label="Thêm 1 lần: <title>"`, `data-action="wish-done"`, `Đã làm được`, `data-action="wish-menu"`, `aria-label="Thêm thao tác"` and its `data-id`.
  - Progress 3 of 3 → `Đủ 3/3 lần` and no `wish-step`; target 0 → no `<progress` and no ` lần`; place `null` and not pending → no `wish-card__tags`.
  - A done wish with `doneOn: "2026-12-01"` → class `is-done`, `Đã làm được · 01/12/2026`, no `data-action="wish-done"`, no `wish-step`; a place `{ name: "Quán cũ", deleted: true }` still shows `Quán cũ`.
  - `wishesEmptyHtml("open")` has `Chưa có ước mơ nào` and `data-action="wish-add"`; `"done"` has `Chưa có ước mơ nào thành hiện thực` and no button; `"filter"` has `data-action="wish-reset-kind"`. `wishesErrorHtml()` has `data-action="wish-retry"`. `wishKindOptionsHtml("buy")` lists the four labels in order with `Muốn có` selected.
  - Escaping: `WT_EVIL` as title, note and place name → no `<img`, `&lt;img` present, and the step button's `aria-label` starts with `Thêm 1 lần: &lt;img`.
  - Hygiene for every output, including the `WT_EVIL` outputs: no `/<[a-z][^>]*\son[a-z]+\s*=/i` in the output with attribute values stripped (`html.replace(/"[^"]*"/g, '""')`, as `tests/unit/ui/test_date_templates.js:135-136`); on the raw output: no `style=`, no nested buttons (`/<button(?:(?!<\/button>)[\s\S])*<button/` does not match), no `Xoá`/`Huỷ`/`Hoàn thành`, no emoji (`/\p{Extended_Pictographic}/u`).
- [x] Apply E1 and E2; append static tests: `wishes.css` has no hex/rgb/hsl colour and defines no `--c-*` property (same loop as `test_static_assets.js:728-734`); the `.wish-card` rule has the four box declarations plus `content-visibility: auto` and `contain-intrinsic-size: auto 160px`; `wishes.css` has no `@keyframes`; the `.wish-count__bar, .wish-summary__bar` rule has `appearance: none`.
- [x] Register; run TEST → expect FAIL.
- [x] Implement `wish_templates.js` and `wishes.css`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes; the existing CSS checks (hover guard, no `transition: all`, ≤ 3 `infinite`, no gradient, Caveat only in `.hand`) now also run on `wishes.css` through `NEW_CSS`.

### Task 1.3: WishesController (covers W1, W2, W3, W4, W5, W7)

**Files**
- Create: `src/ui/wishes_controller.js`
- Test: Create `tests/unit/ui/test_wishes_controller.js`
- Modify: `tests/run_tests.js` (register)

**Interfaces**
- Consumes: Tasks 1.1 and 1.2, `formatLocalDate` (`src/utils/local_date.js`), `placeOptionsHtml` (`src/ui/date_templates.js:138-148`; it shows a disabled `__missing__` option for a deleted Place), `buildHash`, `root.confirmSheet({...})` and `root.actionMenu.open({ anchor, items })` (as `calendar_controller.js:507-523`), `app.undo`, `app.showToast(message, duration, action)` (`app.js:820`), `app.switchView`, `app.places`, `app.isAuthenticated`, `app.currentView`, store `loadWishes` / `saveWishes` / `loadDeletedIds("wish")` / `saveDeletedIds("wish", ids)`.
- Produces `class WishesController` (`root.WishesController`):
  - `constructor(deps: {app, store, now?, random?, doc?})` — same defaults as `CalendarController` (`calendar_controller.js:26-31`); state `route = { wishesTab: "open" }`, `kind = "all"`, `wishes = []`, `wishesError = false`, `deletedIds = []`, `pendingDeleteIds = new Set()`, `editingId = ""`, `form = { storedPlaceId: "", storedPlaceName: "" }`, `snapshot = ""`.
  - Non-DOM: `init()` (`load()`, then `if (this.doc) this.bindDom()`), `load()`, `todayIso()`, `newId(prefix)` (as `calendar_controller.js:58-60`), `setRoute(route)` (only `"open"` / `"done"`), `routeState(): {wishesTab}`, `selectTab(tab)` (valid tab → set, `syncTabUi()`, `render()`, and `history.replaceState({ view: "wishes" }, "", buildHash({ view: "wishes", wishesTab }))` only when `isVisible()`), `chooseKind(kind)` (a known kind or `"all"`, then `render()`), `queueRecord(record)` and `queueDelete(id)` (**M1/M2: both return `Promise.resolve()` and do nothing**, D4; Task 3.3 fills them in), `commitWishes(next, changed): boolean` (save first; on failure keep state and return `false`; then `queueRecord(changed)` when given; then `refresh()`), `updateWishRecord(id, change): boolean` (`next = change(this.wishes)` with a service function; `false` when the wish is missing or its JSON is the same before and after; otherwise marks it `syncState: "pending"` and commits), `saveWishFields(fields, editingId): {record | null, missing: string[]}` (records are saved with `syncState: "pending"`), `markDone(id)` (`setWishDone` with `todayIso()`), `reopen(id)`, `stepProgress(id, delta)` (only when `canStepWish`), `removeWishLocally(id)`, `deleteWishWithUndo(id)` (schedules `"wish:" + id`), `commitWishDelete(id)` (tombstone through `store.saveDeletedIds("wish", …)`, then `queueDelete(id)`), `undoWishDelete(id, kept): boolean` (first line `if (!this.app.undo.cancel("wish:" + id)) return false;`), `placeInfo(wish): {name, deleted} | null` (from `resolveWishPlace(wish, app.places)`), `listView(): {open, done, visible, summary, emptyKind}` (`splitWishes`, the current segment filtered by `kind`, `wishSummary(wishes)`; `emptyKind` is `""` when `visible` has items, `"filter"` when the segment has items but the filter hides them, else the segment name), `menuItems(id): Array<{label, icon?, danger?, onSelect}>` (`wishMenuActions(wish)` mapped through `{ edit: Sửa/edit, unstep: Bớt 1 lần (no icon), reopen: Mở lại/sparkle, delete: Xóa/trash/danger }`; names without an item, such as `"plan"` in M1, are skipped), `formDefaults(opts: {edit?, prefill?}): {title, kind, target, placeId, placeName, note, missingName}` (edit → its values with `target: edit.target ? String(edit.target) : ""`; prefill → its values; new → `kind` = the current kind filter when it is a real kind, else `"try"`; `placeId` only when that Place exists in `app.places`; `missingName` = the stored `placeName` when an edited wish's Place no longer exists, else `""`), `revealWish(record)` (sets `route.wishesTab` to the record's segment and resets `kind` to `"all"` when it hides the record), `fabAction(): {label: "Thêm ước mơ", run}` (runs `openWishSheet()`), `isVisible(): boolean` (`Boolean(this.doc && this.app.currentView === "wishes")`).
  - DOM: `show()` (`syncTabUi()`, `render()`); `render()` (no doc → return; guest → `lock()`; fills the counts `#count-wishes-open` / `#count-wishes-done`, `#wish-summary` (`wishSummaryHtml`, `hidden` when `total` is 0), `#wish-kind-chips` (`hidden` when `total` is 0) and `#wishes-list` (cards from `wishCardHtml(w, { place: this.placeInfo(w) })`, or `wishesEmptyHtml(emptyKind)`, or `wishesErrorHtml()` when `wishesError`), then `syncTabUi()`); `refresh()` (`if (this.isVisible()) this.render()`); `syncTabUi()` (`aria-selected` and `tabindex` on `[data-wishes-tab]`); `lock()` (empties `#wishes-list` and `#wish-kind-chips`, empties and hides `#wish-summary`, counts to `"0"`, closes `#wish-modal`); `bindDom()`.
  - `bindDom()`: one click listener on `#view-wishes` for `[data-wishes-tab]` → `selectTab`, `[data-wish-kind]` → `chooseKind`, `#wishes-back-btn` → `app.switchView("dates")`, and `[data-action]` with the card's `data-id`: `wish-add` → `openWishSheet()`, `wish-retry` → `load(); render()`, `wish-reset-kind` → `chooseKind("all")`, `wish-menu` → `root.actionMenu.open({ anchor, items: this.menuItems(id) })`, `wish-step` → `stepProgress(id, 1)`, `wish-done` → `markDoneWithToast(id)`; a click listener on `#open-wishes-btn` → `app.switchView("wishes")`; the sheet binding below.
  - `openWishSheet({edit?, prefill?})`: couple only; title `Ước mơ mới` / `Sửa ước mơ`; fills the form from `formDefaults` (kind options from `wishKindOptionsHtml`, places from `placeOptionsHtml(app.places || [], placeId, missingName)`), keeps `form.storedPlaceId` / `storedPlaceName` for an edit, hides the error, takes a snapshot (`JSON.stringify(wishFormFields())`), `showModal()`, focuses the title. `modal.beforeClose` asks the discard confirm when the snapshot differs (as `confirmDiscardDay`, `calendar_controller.js:469-472`); the close button goes through `appShell.requestClose(modal)`; `close` resets `editingId`.
  - `wishFormFields()`: `{ title, kind, target (raw string), placeId, placeName, note }`; the Place comes from `app.places` by the select value, or the stored pair when the value is `__missing__` (as `dates_controller.js:825-834`).
  - `submitWishForm()`: shows the error from `missingWishFields` and focuses the title; busy state on `#save-wish-btn` (`aria-busy`, `disabled`, `Đang lưu…`, reset in `finally`); on failure the toast `Chưa lưu được. Thử lại nhé.` and the sheet stays open; on success close, toast (offline text when `navigator.onLine === false`, else `Đã lưu ước mơ`), then for a new wish `revealWish(record)` and, when visible, `syncTabUi()`, replace the hash, `render()` and scroll the card into view.
  - `markDoneWithToast(id)`: `markDone`, then the toast `Đã làm được một ước mơ` with `Hoàn tác` → `reopen(id)`. `reopenWithToast(id)`: `reopen`, then `Đã mở lại ước mơ`. `deleteWish(id)`: the delete confirm from §Copy, then `deleteWishWithUndo`, then the toast `Đã xóa` with `Hoàn tác` → `undoWishDelete(id, kept)`.

**Steps**
- [x] Write the tests (doc: null; see Conventions):
  - Fresh store → `wishes` `[]`, `wishesError` `false`; a `dtFakeStorage()` whose `journey_wishes_v1` is `"{bad"` → `wishesError` `true`.
  - `saveWishFields({ title: " " }, "")` → `{ record: null, missing: ["title"] }`, nothing saved, `queueRecord` not called.
  - Create → id starts with `"wish-"`, `syncState` `"pending"`, the store holds it when `queueRecord` is called (read the store inside the override); edit → same id and `createdAt`, new title, pending. A store whose `saveWishes` returns `false` → `record: null`, `wishes` unchanged, nothing queued.
  - `markDone` → status `done`, `doneOn` `"2026-12-19"`, pending, queued once; a second `markDone` → `false`. `reopen` → open, `doneOn` `""`, `true`; on an open wish → `false`.
  - `stepProgress(id, 1)` on target 3 → progress 1 and queued; at the target → `false` and nothing queued; `stepProgress(id, -1)` at 0 → `false`.
  - Delete: `deleteWishWithUndo` removes the wish from memory and store and adds the id to `pendingDeleteIds`; `timers.advance(5000)` → the tombstone is in `store.loadDeletedIds("wish")` and `queueDelete` was called once with the id. Undo inside the window → back in memory and store, no tombstone, no `queueDelete` after `timers.advance(6000)`; undo after the commit → `false`, nothing restored.
  - `listView()` with two open wishes (kinds `try`, `go`, different `createdAt`) and one done: tab open, kind all → `visible` ids newest first; `chooseKind("go")` → one; `selectTab("done")` → the done one; `summary` `{ total: 3, done: 1, percent: 33 }`; tab open with kind `buy` → `emptyKind` `"filter"`; a fresh controller → `emptyKind` `"open"`.
  - `setRoute({ wishesTab: "done" })` → `routeState()` `{ wishesTab: "done" }`; `setRoute({ wishesTab: "x" })` → unchanged; `chooseKind("bad")` → `kind` `"all"`.
  - `menuItems`: an open wish → labels include `Sửa`, end with `Xóa`, no `Bớt 1 lần`; with target 3 and progress 1 → `Bớt 1 lần` present; a done wish → `["Sửa", "Mở lại", "Xóa"]`. Calling the `Bớt 1 lần` item's `onSelect()` lowers the progress by 1.
  - `formDefaults({})` with `kind` `"go"` → kind `"go"`, target `""`; with `kind` `"all"` → kind `"try"`; `formDefaults({ edit })` of a wish whose Place is gone → `placeId` `""`, `missingName` = its stored `placeName`; `formDefaults({ prefill: { title: "A", kind: "go", placeId: "place-1", placeName: "X" } })` with that Place in `app.places` → `placeId` `"place-1"`.
  - `revealWish`: tab done with kind `buy` and a new open wish of kind `go` → tab `"open"`, kind `"all"`; kind `go` and a `go` wish → kind stays `"go"`.
  - `fabAction().label === "Thêm ước mơ"`; `render()`, `refresh()`, `show()`, `lock()` do not throw with `doc: null`; `isVisible()` is `false` with `doc: null`, `true` with `doc: {}` and `currentView: "wishes"`, `false` with `doc: {}` and `currentView: "dates"` (on the two `doc: {}` controllers call only `isVisible()`; build them without `init()`).
- [x] Register; run TEST → expect FAIL.
- [x] Implement `wishes_controller.js`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Done when:** TEST passes with the new controller tests.

### Task 1.4: Shell — route, markup, tab highlight, FAB, precache (covers W1, W9)

**Files**
- Modify: `src/ui/route.js:3` (doc comment adds `"#wishes"`, `"#wishes/done"`), `:32-39` (`parseRoute`: `value === "wishes" || value.indexOf("wishes/") === 0` → `{ view: "wishes", placesFilter: "unvisited", wishesTab: value === "wishes/done" ? "done" : "open" }`), `:42-47` (`buildHash`: `view === "wishes"` → `"#wishes/done"` when `wishesTab === "done"`, else `"#wishes"`)
- Modify: `src/ui/app_shell.js:9` (`VIEW_NAMES` += `"wishes"`), `:41-49` (FAB click: before the final `else`, `else if (this.doc.body.classList.contains("view-wishes")) { const action = app.wishes && app.wishes.fabAction(); if (action) action.run(); }`), `:50-60` (`updateFab`: `if (view === "wishes")` → the same pattern as the `dates` branch with `app.wishes`), `:76-83` (`bindViewState`: `const tabView = view === "wishes" ? "dates" : view;` and `isActive = tab.dataset.view === tabView`)
- Modify: `index.html`:
  - after `:35` add `<link rel="stylesheet" href="src/styles/wishes.css?v=7.8">`;
  - `:148`: replace `<h2 class="large-title page dates__title">Hẹn hò</h2>` with `<div class="section-head page dates-head"><h2 class="large-title">Hẹn hò</h2><button type="button" class="btn btn--soft dates-head__wishes" id="open-wishes-btn">` + the star SVG (the `star` path of `src/ui/icons.js`, 18 px, same attributes as the other inline SVGs) + `Ước mơ chung</button></div>`;
  - after `:144` (end of `#view-be`, so before `#view-dates`; the existing static tests slice `#view-dates` up to `<footer` at `test_static_assets.js:553, 748`) add the view: `<div id="view-wishes" class="app-view" role="region" aria-label="Trang ước mơ chung" hidden><section id="wishes" aria-labelledby="wishes-title">` › `<div class="page wishes-head">` with `<button type="button" class="btn btn--text wishes-back" id="wishes-back-btn">` + chevron-left SVG (`<path d="M15 6l-6 6 6 6"/>`, 20 px) + `Hẹn hò</button>`, `<h2 class="large-title" id="wishes-title">Ước mơ chung</h2>`, `<div class="wish-summary" id="wish-summary" hidden></div>` › `<div class="page"><div class="segmented segmented--full" role="tablist" aria-label="Lọc ước mơ">` with `<button type="button" class="segmented__option" role="tab" id="tab-wishes-open" data-wishes-tab="open" aria-selected="true">Chưa làm <span id="count-wishes-open">0</span></button>` and the same for `done` (`aria-selected="false"`, `Đã làm`) › `<div class="chips page" id="wish-kind-chips" role="group" aria-label="Nhóm ước mơ"></div>` › `<div class="dates-list page" id="wishes-list"></div>`;
  - after `:504` (end of `#special-day-modal`) add the sheet, following `#special-day-modal` (`:458-504`): `<dialog id="wish-modal" class="sheet wish-modal" aria-labelledby="wish-modal-title">` › `.sheet__card` › header with `<h3 id="wish-modal-title" class="t-title">Ước mơ mới</h3>` and `id="close-wish-modal-btn" aria-label="Đóng"` (same SVG as the others) › `<form id="wish-form" novalidate>` with fields `wish-title-input` (`type="text"`, `maxlength="80"`, `enterkeyhint="next"`, `autocapitalize="sentences"`, `autocomplete="off"`, `required`, `aria-describedby="wish-title-error"`) and its error `<p class="field-error" id="wish-title-error" role="alert" hidden>` (alert SVG + `Nhập tên ước mơ để lưu.`); `wish-kind-select` (`Nhóm`); `wish-target-input` (`type="number"`, `inputmode="numeric"`, `min="2"`, `max="99"`, `step="1"`, `placeholder="Ví dụ: 5"`, `aria-describedby="wish-target-help"`, label `Số lần muốn làm (không bắt buộc)`) with `<p class="t-meta muted" id="wish-target-help">Để trống nếu chỉ cần làm một lần.</p>`; `wish-place-select` (`Địa điểm (không bắt buộc)`); `wish-note-input` (textarea `rows="2"`, `maxlength="200"`, `enterkeyhint="done"`, `autocomplete="off"`, `Ghi chú (không bắt buộc)`); `.sheet__actions` with submit `id="save-wish-btn"` `class="btn btn--primary btn--block btn--lg"` `Lưu ước mơ`;
  - scripts: `<script src="src/services/wishes.js?v=7.8"></script>` after `:749` (`special_days.js`), `src/ui/wish_templates.js` after `:756` (`calendar_templates.js`), `src/ui/wishes_controller.js` after `:764` (`calendar_controller.js`, so before `app_shell.js` and `app.js`).
- Modify: `src/styles/dates.css:3` (delete the `.dates__title { … }` rule; the title now sits in `.section-head`, `src/styles/moments.css:100-109`, D10)
- Modify: `sw.js:8-65` (`SHELL_FILES` += `"src/styles/wishes.css"` after `:19`, `"src/services/wishes.js"` after `:46`, `"src/ui/wish_templates.js"` after `:54`, `"src/ui/wishes_controller.js"` after `:62`)
- Test: append to `tests/unit/ui/test_route.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Produces: `parseRoute("#wishes")` → `{ view: "wishes", placesFilter: "unvisited", wishesTab: "open" }`; `parseRoute("#wishes/done").wishesTab === "done"`; `buildHash({ view: "wishes", wishesTab: "done" }) === "#wishes/done"`.

**Steps**
- [x] Route tests: the two parses above; `#wishes/xyz` → `wishesTab` `"open"`; `#wishesx` → `{ view: "moments", placesFilter: "unvisited" }`; `buildHash(parseRoute(h)) === h` for `#wishes` and `#wishes/done`; the existing `#dates…` tests stay unchanged.
- [x] Static tests:
  - `#view-wishes` opens with `class="app-view" role="region" aria-label="Trang ước mơ chung" hidden`, sits after `id="view-be"` and before `id="view-dates"`, and holds `id="wishes-back-btn"`, `id="wish-summary"`, `id="wish-kind-chips"`, `id="wishes-list"` and exactly two `data-wishes-tab` values in the order `open, done`.
  - The `#view-dates` slice has `<div class="section-head page dates-head">`, `<h2 class="large-title">Hẹn hò</h2>` and `id="open-wishes-btn"`, the button before the first `data-dates-tab`; `dates.css` has no `.dates__title`.
  - The wish sheet: `.sheet__card`, `<form id="wish-form" novalidate>`, `maxlength="80"` on the title, `maxlength="200"` on the note, the target input with `type="number"`, `min="2"` and `max="99"`, and `id="close-wish-modal-btn" aria-label="Đóng"`.
  - `app_shell.js`: `VIEW_NAMES` includes `"wishes"`; it contains `view === "wishes" ? "dates" : view` and `contains("view-wishes")`.
  - `wishes.css` is linked after `calendar.css`; the scripts load in the order `special_days.js < wishes.js`, `calendar_templates.js < wish_templates.js`, `calendar_controller.js < wishes_controller.js < app_shell.js`; `sw.js` lists the four new files.
- [x] Run TEST → expect FAIL.
- [x] Implement the route, markup, shell changes, CSS line removal and precache entries.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the existing precache, CSP, icon-only-button and "one cache version" tests pass with the new markup).

**Done when:** TEST passes; no existing test line changed in this task.

### Task 1.5: App wiring and version 7.9 (covers W1, W9)

**Files**
- Modify: `app.js:55` (`VIEW_NAMES` += `"wishes"`); after `:369` add `this.viewWishes = document.getElementById("view-wishes");`; after `:191` (`this.initDates();`) add `this.initWishes();` (still before `this.initPlaces();`, which does the first `switchView`, `app.js:1935-1938`); add the method `initWishes()` **directly above the `initDates` doc comment** (`app.js:1717`, `/** Hẹn hò: a failure here must never stop the rest of the app, …`), that is after the section comment `:1714-1716`, with its own one-line doc comment (`/** Ước mơ chung: a failure here must never stop the rest of the app, so it is caught and the view falls back to Hẹn hò. */`): the same `storage` lookup as `initDates`, then `try { this.wishes = new WishesController({ app: this, store: createDatesStore(storage) }); this.wishes.init(); } catch (e) { console.error("Không khởi tạo được Ước mơ chung:", e); this.wishes = null; }`. Never put it between `initDates() {` (`:1718`) and `initPlaces() {` (`:1737`): the existing test `test_static_assets.js:780-787` slices exactly that range and asserts exactly 2 `console.error(` calls (D11). `initDates` itself is not changed.
- Modify: `app.js:589-613` (`applyAuthMode`): guest branch, after `if (this.calendar) this.calendar.lock();` add `if (this.wishes) this.wishes.lock();`, and `:603` becomes `if (this.currentView === "dates" || this.currentView === "wishes") this.switchView("moments");`; in the `hasInitialRender` block, after `if (this.calendar) this.calendar.refresh();` add `if (this.wishes) this.wishes.refresh();`.
- Modify: `app.js:1922-1932` (popstate: after `if (route.view === "dates" && this.dates) this.dates.setRoute(route);` add `if (route.view === "wishes" && this.wishes) this.wishes.setRoute(route);`) and `:1935-1938` (the same line for `initialRoute`).
- Modify: `app.js:2070-2106` (`applyView`): `:2071` guard becomes `(viewName === "be" || viewName === "dates" || viewName === "wishes") && !this.isAuthenticated`; after `:2075` add `if (viewName === "wishes" && !this.wishes) viewName = "dates";`; `:2083` `views` adds `wishes: this.viewWishes`; after the `dates` branch (`:2090-2091`) add `else if (viewName === "wishes" && this.wishes) { this.wishes.show(); }`; `:2101-2102` the `buildHash` argument also merges `viewName === "wishes" && this.wishes ? this.wishes.routeState() : {}`.
- Modify: `app.js:3395-3407` (`mergePlaces`: after `this.renderPlaces();` add `if (this.wishes) this.wishes.refresh();`, so a Place renamed or deleted by sync updates visible cards).
- Run: `sh scripts/bump_version.sh 7.9`
- Test: append to `tests/unit/app/test_journey_app.js` and `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Produces: `journeyApp.wishes` (a `WishesController` or `null`); `journeyApp.switchView("wishes")`.

**Steps**
- [x] Tests:
  - `test_journey_app.js`: on `Object.create(JourneyAppClass.prototype)`, `inst.initWishes()` sets `inst.wishes instanceof WishesController` (the harness `window` has no `localStorage`, so the store uses memory). With `globalThis.WishesController` temporarily replaced by a constructor that throws (restore it in `finally`), `inst.wishes === null` and nothing throws.
  - Static: the constructor slice (`this.initDOM();` … `this.syncReady = this.initSync();`) has `this.initWishes()` after `this.initDates()` and before `this.initPlaces()`; `VIEW_NAMES` in `app.js` includes `"wishes"`; in the `applyAuthMode(` slice, `this.wishes.lock()` and `this.currentView === "wishes"` appear and `this.wishes.refresh()` comes after `this.calendar.refresh()`; the `applyView(` slice has `viewName === "wishes"` in the auth guard line, `wishes: this.viewWishes`, `this.wishes.show()` and `this.wishes.routeState()`; the `initPlaces() {` slice (up to `placeFormSnapshot() {`), which holds both the popstate handler and the initial route, contains `this.wishes.setRoute(` exactly twice; the `mergePlaces(` slice calls `this.wishes.refresh()`.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 7.9` → `Version set to 7.9`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0` (the "one cache version everywhere" test passes at 7.9).

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode (BC step 4). Hẹn hò shows "Ước mơ chung" right of the title; at 320, 375 and 430 px the title is not clipped and NHS holds.
- Tap it: URL `#wishes`, title "Ước mơ chung", the Hẹn hò tab has `aria-current="page"`, the FAB reads "Thêm ước mơ", the empty state "Chưa có ước mơ nào" shows, summary and chips are hidden.
- Save with an empty name: the error shows and focus goes to the name. Add "Ngắm tuyết" (Muốn đi, 3 lần, a Place): toast, the card shows "Muốn đi", the Place, "0/3 lần", "Chưa đồng bộ"; the summary reads "Đã làm được 0/1 ước mơ".
- "Thêm 1 lần" twice → "2/3 lần"; ⋯ → "Bớt 1 lần" → "1/3 lần". "Đã làm được" → toast "Đã làm được một ước mơ" with "Hoàn tác"; "Đã làm 1" lists it with "Đã làm được · <hôm nay>"; "Hoàn tác" brings it back to "Chưa làm".
- Kind chips filter the list; a kind with no wish shows "Chưa có ước mơ nào ở nhóm này" and "Xem tất cả" resets. ⋯ → Sửa: closing with edits asks "Bỏ nội dung đang nhập?". ⋯ → Xóa confirms, removes, "Hoàn tác" restores; after 6 s it is gone for good when not undone.
- "‹ Hẹn hò" opens Hẹn hò; browser Back returns to the wishes view; reload on `#wishes/done` keeps "Đã làm".
- Offline (DevTools offline): adding a wish shows "Đã lưu trên máy, sẽ đồng bộ khi có mạng."; after a reload it is still there.
- Guest (plain reload, not unlocked): opening `#wishes` shows the unlock sheet, then Moments; `#wishes-list` is empty.
- NHS at 320 px on the wishes view and in the sheet; EFS (Hẹn hò segments still switch); BC 5a cleanup; no console error.

**Done when:** TEST passes at version 7.9; the existing test "Lịch wiring" (`tests/unit/ui/test_static_assets.js:780-787`) is unchanged and green (its `initDates() {` … `initPlaces() {` slice still holds exactly 2 `console.error(` calls); and the Browser check is reported per BC rule 8.

---

## Milestone 2: Làm được ước mơ — khoảnh khắc, buổi hẹn, nơi chốn
Difficulty: routine

Ends with: "Đã làm được" opens a done sheet that can save a linked Moment; a wish can become a planned date and shows its plan; a Place's ⋯ menu adds it as a wish. Still local only. Version 8.0.

### Task 2.1: Done sheet and Moment link (covers W5)

**Files**
- Modify: `src/ui/wish_templates.js` (`wishCardHtml` accepts `opts.memoryId: string`; a done wish's actions row adds, after the status, `<button type="button" class="btn btn--text wish-card__memory" data-action="wish-view-memory">Xem khoảnh khắc ›</button>` when `opts.memoryId` is non-empty, else `<button type="button" class="btn btn--text wish-card__memory" data-action="wish-save-memory">Lưu thành khoảnh khắc</button>`; open wishes get neither)
- Modify: `src/ui/wishes_controller.js`
- Modify: `index.html` (after the `#wish-modal` dialog add `<dialog id="wish-done-modal" class="sheet sheet--confirm" aria-labelledby="wish-done-title">`, a copy of `#date-done-modal` (`:445-455`) with `<h3 class="t-title" id="wish-done-title">Đã làm được rồi?</h3>`, `<p class="muted" id="wish-done-name"></p>` and the stacked buttons `id="wish-done-ok"` (primary, `Đã làm được`), `id="wish-done-memory"` (secondary, `Đã làm được và lưu khoảnh khắc`), `id="cancel-wish-done-btn"` (text, `Để sau`))
- Modify: `app.js:1474` (`renderTimeline`: after `if (this.calendar) this.calendar.refresh();` add `if (this.wishes) this.wishes.refresh();`, so a Moment deleted or synced while the wishes view is open updates its button; job-2 BUG-01 lesson)
- Test: append to `tests/unit/ui/test_wish_templates.js`, `tests/unit/ui/test_wishes_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Consumes: `app.openMemoryDialog({ prefill, onSaved })` (`app.js:637-675`; `onSaved(memory)` runs after a new Moment is saved, `app.js:716-720`), `app.openMemoryDetail(mem)` (`app.js:1609`), `app.celebrate({ reason: "save", origin })` (`app.js:3007`), `momentPrefillFromWish`, `linkWishMemory`, `resolveWishMemory`.
- Produces (non-DOM): `linkMemory(id, memoryId): boolean` (through `updateWishRecord`), `linkedMemoryId(wish): string` (`wish.memoryId` when `resolveWishMemory(wish, app.memories)` finds it, else `""`), `memoryPrefill(id)` (`momentPrefillFromWish(wish, app.places, todayIso())` or `null`), `saveMemoryFor(id)` (`app.openMemoryDialog({ prefill, onSaved: (memory) => this.linkMemory(id, memory.id) })` when the prefill exists), `viewMemory(id)` (`app.openMemoryDetail(memory)` when it exists, else `refresh()`), `completeWish(id, withMemory): boolean` (`markDone(id)`; when it succeeds and `withMemory`, `saveMemoryFor(id)`).
- Produces (DOM): `render()` passes `memoryId: this.linkedMemoryId(w)` to `wishCardHtml`; `wish-done` now runs `openDoneSheet(id)` (fills `#wish-done-name` with the title, `showModal()`); `wish-view-memory` → `viewMemory(id)`; `wish-save-memory` → `saveMemoryFor(id)`; `bindDoneSheet()` (`wish-done-ok` → `finishDone(false)`, `wish-done-memory` → `finishDone(true)`, `cancel-wish-done-btn` → close); `finishDone(withMemory)` (closes the sheet; takes a rect snapshot of the card as `dates_controller.js:1131-1136`; with memory: `completeWish(id, true)` and the toast `Đã làm được một ước mơ` without undo; without: `markDoneWithToast(id)` and `app.celebrate({ reason: "save", origin })` when the snapshot exists); `lock()` also closes `#wish-done-modal`.

**Steps**
- [x] Template tests: a done wish with `memoryId: "mem-1"` → `data-action="wish-view-memory"` and `Xem khoảnh khắc ›`; with `memoryId: ""` → `data-action="wish-save-memory"` and `Lưu thành khoảnh khắc`; an open wish → neither; the Task 1.2 hygiene checks hold for the new outputs.
- [x] Controller tests (`app.openMemoryDialog` and `app.openMemoryDetail` are recording stubs): `saveMemoryFor(id)` calls `openMemoryDialog` once with `prefill` equal to `momentPrefillFromWish(wish, app.places, "2026-12-19")`; calling the captured `onSaved({ id: "mem-9" })` sets `memoryId` `"mem-9"`, pending, queued once. `completeWish(id, true)` → done and `openMemoryDialog` called once; `completeWish(id, false)` on another wish → done, no dialog; a second `completeWish` on a done wish → `false`. `linkedMemoryId` → `"mem-9"` with `app.memories: [{ id: "mem-9" }]`, `""` with `[]`. `viewMemory(id)` calls `openMemoryDetail` with that memory.
- [x] Static tests: `#wish-done-modal` has a `.sheet__card` and exactly three buttons in the order and text above (the pattern of `test_static_assets.js:666-673`); `wishes_controller.js` matches `/byId\("cancel-wish-done-btn"\)\.addEventListener\("click"/`; the `renderTimeline(` slice (up to `if (this.memories.length === 0)`) calls `this.wishes.refresh()`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; the M1 controller tests are unchanged (they call `markDone` directly).

**Done when:** TEST passes.

### Task 2.2: Plan a date from a wish (covers W6)

**Files**
- Modify: `src/ui/dates_controller.js:880-885` (`openPlanSheet`: the `this.planForm` literal gains `onSaved: typeof options.onSaved === "function" ? options.onSaved : null`), `:984-985` (`submitPlanForm`: right before `this.byId("date-modal").close();` add `const onSaved = this.planForm.onSaved;`, and right after `this.afterPlanSaved(result.record, !editingId);` add `if (onSaved && !editingId) onSaved(result.record);`), `:443-447` (`refresh`: after `this.renderHomeCard();` add `if (this.app.wishes) this.app.wishes.refresh();`, so plan changes made in the plan detail update the plan row of a visible wish)
- Modify: `src/ui/wish_templates.js` (`wishCardHtml` accepts `opts.plan: ({date, status} | null)`; when set, after the tags and before the counter: `<button type="button" class="btn btn--text wish-card__plan" data-action="wish-open-plan">` + `icon("calendar")` + `Buổi hẹn ` + `formatWeekdayShort(date)` + ` ` + `formatDayMonth(date)` + (` · Đã xong` when done, ` · Đã hủy` when cancelled) + ` ›</button>`), `src/styles/wishes.css` (`.wish-card__plan { align-self: flex-start; padding-inline: 0; }`)
- Modify: `src/ui/wishes_controller.js`
- Test: append to `tests/unit/ui/test_wish_templates.js`, `tests/unit/ui/test_wishes_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Consumes: `app.dates.openPlanSheet(opts)` (`dates_controller.js:872`; `opts.prefill` uses `title`, `notes`, `placeId`), `app.dates.openPlanDetail(id)` (`:1006`), `app.dates.plans`, `planPrefillFromWish`, `linkWishPlan`, `resolveWishPlan`, `formatWeekdayShort`, `formatDayMonth`.
- Produces: `DatesController#openPlanSheet(opts)` accepts `opts.onSaved(plan)`, called once after a new plan is saved through the sheet (never after an edit); existing callers pass no `onSaved` and behave as before. `WishesController`: `linkPlan(id, planId): boolean`, `linkedPlan(wish): object | null` (`resolveWishPlan(wish, app.dates ? app.dates.plans : [])`), `planFromWish(id)` (when `app.dates` and the wish exist: `app.dates.openPlanSheet({ prefill: planPrefillFromWish(wish, app.places), onSaved: (plan) => this.linkPlan(id, plan.id) })`), `openLinkedPlan(id)` (`app.dates.openPlanDetail(plan.id)` when the linked plan exists); `menuItems` maps `"plan"` to `{ label: "Lên kế hoạch hẹn", icon: "calendar", onSelect: () => this.planFromWish(id) }` only when `app.dates` exists; `render()` passes `plan: linkedPlan ? { date, status } : null`; click `wish-open-plan` → `openLinkedPlan(id)`.

**Steps**
- [x] Template tests: `opts.plan = { date: "2026-12-26", status: "planned" }` → `data-action="wish-open-plan"` and `Buổi hẹn T7 26/12 ›`; status `done` → `Buổi hẹn T7 26/12 · Đã xong ›`; `cancelled` → `· Đã hủy`; `plan: null` → no `wish-open-plan`; hygiene holds.
- [x] Controller tests (dates stub `{ plans: [], sheetCalls: [], detailCalls: [], openPlanSheet(opts) { this.sheetCalls.push(opts); }, openPlanDetail(id) { this.detailCalls.push(id); } }`): `planFromWish(id)` records one call whose `prefill` equals `planPrefillFromWish(wish, app.places)` and whose `onSaved` is a function; calling `onSaved({ id: "plan-9" })` sets `planId` `"plan-9"`, pending, queued once. With `app.dates: null`, `planFromWish` does not throw and `menuItems` of an open wish has no `Lên kế hoạch hẹn`; with the stub, it is the second label. With `dates.plans = [{ id: "plan-9", date: "2026-12-26", status: "done" }]`, `linkedPlan(wish)` returns it and `openLinkedPlan(id)` records `"plan-9"`; with `plans: []` → `null` and no call.
- [x] Static tests (the `onSaved` path of `submitPlanForm` is DOM-only): in the `openPlanSheet(opts) {` slice, `onSaved: typeof options.onSaved === "function" ? options.onSaved : null`; in the `submitPlanForm() {` slice, `const onSaved = this.planForm.onSaved` comes before `this.byId("date-modal").close()`, and `if (onSaved && !editingId) onSaved(result.record)` comes after `this.afterPlanSaved(`; the `refresh() {` slice of `dates_controller.js` (up to `byId(id) {`) calls `this.app.wishes.refresh()`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_dates_controller.js` test is unchanged and green.

**Done when:** TEST passes.

### Task 2.3: "Thêm vào ước mơ" from a Place and version 8.0 (covers W7)

**Files**
- Modify: `app.js:2973-2986` (`openPlaceMenu`: after the `if (this.dates) { … }` block (`:2977-2982`) add `if (this.wishes) items.push({ label: "Thêm vào ước mơ", icon: "star", onSelect: () => this.wishes.openWishSheet({ prefill: wishPrefillFromPlace(place) }) });`)
- Modify: `src/ui/wishes_controller.js` (`submitWishForm`: the success toast `Đã lưu ước mơ` gets the action `{ label: "Xem", onClick: () => this.app.switchView("wishes") }` when `app.currentView !== "wishes"`; the offline toast stays without action)
- Run: `sh scripts/bump_version.sh 8.0`
- Test: append to `tests/unit/ui/test_wishes_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Consumes: `wishPrefillFromPlace` (Task 1.1), `formDefaults` (Task 1.3).

**Steps**
- [x] Tests: `formDefaults({ prefill: wishPrefillFromPlace({ id: "place-1", name: "Hồ Con Rùa" }) })` with that Place in `app.places` → `{ title: "Cùng đến Hồ Con Rùa", kind: "go", target: "", placeId: "place-1", placeName: "Hồ Con Rùa", note: "", missingName: "" }`. Static: the `openPlaceMenu(` slice has `Thêm vào ước mơ` after `Lên kế hoạch hẹn ở đây` and before `label: "Xóa"`, and calls `wishPrefillFromPlace(place)`; the existing test at `test_static_assets.js:639-645` stays unchanged and green; the `submitWishForm(` slice of `wishes_controller.js` has `label: "Xem"` and `switchView("wishes")`.
- [x] Run TEST → expect FAIL.
- [x] Implement; run `sh scripts/bump_version.sh 8.0` → `Version set to 8.0`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.

**Browser check** (not a step, never ticked; BC rule 8)
- Couple mode. On an open wish, "Đã làm được" opens "Đã làm được rồi?" with exactly "Đã làm được", "Đã làm được và lưu khoảnh khắc", "Để sau"; "Để sau" changes nothing.
- "Đã làm được và lưu khoảnh khắc": the wish is done and the Moment sheet opens with the wish title, today 12:00, the Place name and the note. Saving → the card shows "Xem khoảnh khắc ›", which opens the Moment detail. On another wish, closing the Moment sheet without saving leaves it done with "Lưu thành khoảnh khắc".
- "Đã làm được" alone: heart burst (not with reduced motion), toast with "Hoàn tác".
- ⋯ → "Lên kế hoạch hẹn": the plan sheet opens with the title, notes and Place; saving keeps the wishes view and the card shows "Buổi hẹn <T…> <dd/MM> ›"; tapping it opens the plan detail; marking the plan done there updates the row to "· Đã xong" at once; deleting the plan removes the row.
- Places: ⋯ on a place → "Thêm vào ước mơ" → the sheet shows "Cùng đến <tên nơi>", Muốn đi and the Place; saving shows "Đã lưu ước mơ" with "Xem", which opens the wishes view with the new card.
- Delete that Place: the wish card keeps the stored Place name; no error.
- NHS at 320 px on the wishes view and in the done sheet; EFS; BC 5a cleanup (it also removes the pending test Moment, so that wish shows "Lưu thành khoảnh khắc" after a reload); no console error.

**Done when:** TEST passes at version 8.0 and the Browser check is reported per BC rule 8.

---

## Milestone 3: Đồng bộ ước mơ giữa hai điện thoại
Difficulty: hard

Ends with: wishes queue in the outbox and sync through the `Dates` sheet (Kind `wish`) once the owner redeploys the Apps Script by hand; until then, and with a backend deployed for job 1 or job 2, they stay queued and pending without breaking any other sync. Version 8.1.

### Task 3.1: Client sync policy for wishes (covers W8)

**Files**
- Modify: `src/services/sync_policy.js:15-22` (`KEY_PREFIX_BY_TYPE` += `wish: "wish", delete_wish: "wish"`), after `:41-44` add `isWishOutboxKey`, `:67-85` (`isConfirmedByServer`), `:87-94` (export)
- Test: append to `tests/unit/services/test_sync_policy.js`

**Interfaces**
- `outboxKey({ type: "wish" | "delete_wish", id })` → `"wish:<id>"`.
- `isWishOutboxKey(key: string): boolean` — `String(key).startsWith("wish:")`. `isDatesOutboxKey` and `isSpecialDayOutboxKey` stay as they are and are `false` for these keys.
- `isConfirmedByServer`: `delete_wish` → `(deleted.wishes || []).map(String).includes(id)`; `wish` → always `false` (only the send reply confirms an upsert; add `"wish"` to the BUG-02 line `:83`).

**Steps**
- [x] Tests: both outbox keys; `isWishOutboxKey` true for `"wish:wish-1"`, false for `"wishx:1"`, `"special_day:d"`, `"date_plan:p"`, `"memory:m1"`, `"period"`, `""`; `isDatesOutboxKey("wish:wish-1")` and `isSpecialDayOutboxKey("wish:wish-1")` are `false`; `isConfirmedByServer` is `false` for a `wish` whose id is in `pulled.wishes`, `true` for a `delete_wish` whose id is in `deleted.wishes`, and `false` for both types with an old-backend pull (no `wishes` keys) and with `{}`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_sync_policy.js` test is unchanged.

**Done when:** TEST passes.

### Task 3.2: Backend — Kind `wish` in the Dates sheet (covers W8)

**Files**
- Modify: `google-apps-script.js:265-268` (section comment: the sheet also holds wishes, Kind `"wish"`), after `:278` add `WISH_KINDS_ = ["try", "go", "buy", "other"]`, `WISH_STATUSES_ = ["open", "done"]`, `WISH_CLAMP_ = { title: 80, note: 200, placeName: 120, id: 64, targetMax: 99 }`, after `sanitizeSpecialDay_` (`:338-351`) add `sanitizeWish_`, `:359-361` (`handleDateRecord_`: the record is `sanitizeWish_(data)` for kind `"wish"` (plan, day and idea unchanged), and the `Date` cell is `kind === "idea" ? "" : (kind === "wish" ? record.doneOn : record.date)`), `:376-390` (`POST_HANDLERS` += `wish: function (ss, d) { return handleDateRecord_(ss, d, "wish"); }`, `delete_wish: function (ss, d) { return handleDeleteDateRecord_(ss, d, "wish"); }`), `:475` (`DATES_OUT_KEYS_` += `wish: "wishes"`), `:512-521` (inside `if (isAuth)`: `out.wishes = [];` after `out.specialDays = [];` and `out.deleted.wishes = [];` after `out.deleted.specialDays = [];`)
- Test: Create `tests/unit/backend/test_apps_script_wishes.js`; E3 in `tests/unit/backend/test_apps_script_dates.js:48-49`; E4 in `tests/unit/backend/test_apps_script_special_days.js:37-38`
- Modify: `tests/run_tests.js` (register after `test_apps_script_special_days.js`)

**Interfaces**
- `sanitizeWish_(data)` → `{ title: clip_(data.title, 80), kind: (one of WISH_KINDS_) || "other", note: clip_(data.note, 200), placeId: clip_(data.placeId, 64), placeName: clip_(data.placeName, 120), target, progress, status: (one of WISH_STATUSES_) || "open", doneOn, memoryId: clip_(data.memoryId, 64), planId: clip_(data.planId, 64), createdAt: Number(data.createdAt) || 0 }` where `target` = `data.target` when it is a number, an integer and `2 ≤ target ≤ 99`, else 0; `progress` = `Math.min(data.progress, target)` when `data.progress` is a number, an integer and ≥ 0, else 0; `doneOn` = `data.doneOn` only when `status === "done"` and `DATE_PATTERN_` matches, else `""`. Only these keys reach `DataJson`; the `Title` cell goes through `sheetText_` (`:284-288`).
- GET (authenticated) keys in this order: `…, "deleted", "datePlans", "dateIdeas", "specialDays", "wishes"`; `deleted`: `"memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes"`. Guest GET is unchanged.

**Steps**
- [x] Write `test_apps_script_wishes.js` (fake data; `const GW_PASS = { passcode: "correct-horse-battery" }`; a `GW_WISH(id, extra)` payload builder; own copies of the header, plan, idea and day builders, see Conventions):
  1. Upsert twice → one row with Kind `"wish"` and `Date` `""`; a third upsert with `status: "done", doneOn: "2026-12-19"` → `Date` `"2026-12-19"`; an authenticated GET returns one `wishes` item with all payload fields as sent and a numeric `updatedAt > 0`.
  2. After a `wish` write, the guest GET keys still equal the 8 keys of `test_apps_script_dates.js:45` and `deleted` the 2 keys of `:46`; the authenticated keys and `deleted` keys are as in Interfaces.
  3. `delete_wish` → `success`, `deletedId`; GET lists it in `deleted.wishes` and not in `wishes`; a later upsert returns `deleted: true` and stays deleted; `deleted.datePlans`, `deleted.dateIdeas` and `deleted.specialDays` stay `[]`.
  4. `since` returns only wishes changed after the mark (busy-wait helper as `test_apps_script_special_days.js:11`).
  5. An unauthorized `wish` POST (`postRaw` without or with a wrong passcode) → `code: "unauthorized"` and no `Dates` sheet.
  6. Sanitizing: `DataJson` has no passcode string, no `evil`, no `type`; title of 90 chars → 80; note of 250 → 200; placeName of 130 → 120; kind `"evil"` → `"other"`; status `"weird"` → `"open"`; target `150` → 0, `"5"` → 0, `5` → 5; progress `7` with target 5 → 5, `-1` → 0, `"2"` → 0; `doneOn: "19/12/2026"` with status done → `""`; status open with `doneOn: "2026-12-19"` → `""`; title `"=1+1"` → `Title` cell `"'=1+1"`, `DataJson.title` `"=1+1"`.
  7. A plan, an idea, a special day and a wish posted together → each comes back only under its own key.
  8. A `wish` row with corrupt `DataJson` is skipped without an error; the `Dates` header is still exactly the 8 columns of `google-apps-script.js:30`.
- [x] Apply E3 and E4.
- [x] Register; run TEST → expect FAIL.
- [x] Implement the backend changes.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every other existing backend test is unchanged and green.

**Done when:** TEST passes; `git diff -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` prints `0` (the `Dates` header line is untouched).

### Task 3.3: Controller and app sync integration (covers W8)

**Files**
- Modify: `src/ui/wishes_controller.js` (sync methods)
- Modify: `app.js` — after `:67` add `const WISHES_BACKEND_KEY = "journey_wishes_backend_v1";` with a Vietnamese comment like `:66`; after `:178` add `this.wishesBackendReady = this.loadData(WISHES_BACKEND_KEY, false) === true;`; `:3143-3144` (`canSend` gains `&& (!isWishOutboxKey(entry.key) || this.wishesBackendReady === true)`); after `:3175` (the calendar orphan loop, before the memory loop) add `if (this.wishes) for (const p of this.wishes.orphanPendingPayloads(new Set(this.syncEngine.keys()))) await this.enqueueDirect(p);`; `:3303-3305` (`handleWriteConfirmed`: `else if (p.type === "wish" && this.wishes) this.wishes.markSynced(p.id);`); after `:3348` (`await this.applySpecialDaysData(data);`) add `await this.applyWishesData(data);`; after `applySpecialDaysData` (`:3441-3453`) add `applyWishesData`.
- Test: append to `tests/unit/ui/test_wishes_controller.js` and `tests/unit/app/test_journey_app.js`

**Interfaces**
- Controller (as `calendar_controller.js:62-122`): `queueRecord(record)` → `app.sendToBackend(wishPayload(record))` (resolves at once when `app.sendToBackend` is not a function); `queueDelete(id)` → `app.sendToBackend({ type: "delete_wish", id })`; `deltaOptions()` → `{ pendingIds: typeof app.pendingIdsFor === "function" ? app.pendingIdsFor("wish") : [], tombstones: deletedIds ∪ pendingDeleteIds }`; `rememberDeletedIds(ids)`; `mergePulled(data)` (server tombstones `(data.deleted || {}).wishes || []` are remembered, then `applyDelta(this.wishes, { upserts: data.wishes || [], deletedIds }, deltaOptions())`; assign and `refresh()` only when the save succeeded); `markSynced(id)`; `orphanPendingPayloads(queuedKeys: Set<string>)` (pending wishes whose `"wish:" + id` is not queued → payloads); `unsyncedPayloads(data)` (`findUnsyncedLocal(this.wishes, data.wishes || [], (data.deleted || {}).wishes || [], deltaOptions())` → payloads).
- App: `async applyWishesData(data)` — the same shape as `applySpecialDaysData`: return unless `data.isAuth === true` and `this.wishes`; `supported = Array.isArray(data.wishes)`; save the flag only when it changes; when supported, `this.wishes.mergePulled(data)`, enqueue `unsyncedPayloads` with `enqueueDirect` when `data.since === 0`, and `flush()` once when the flag just became true. It never calls `sendToBackend` (the `syncReady` deadlock noted in the job-1 plan's Out of scope).

**Steps**
- [x] Controller tests: `mergePulled` adds a server wish, applies a server tombstone and remembers it, keeps a wish whose id is pending in the outbox (`app.pendingIdsFor` stub), ignores a server upsert for an id in `pendingDeleteIds`, and works when `data.deleted` is missing; `markSynced` removes `syncState` and saves; `orphanPendingPayloads(new Set(["wish:wish-1"]))` returns only the other pending wish's payload; `unsyncedPayloads` returns local wishes the server does not have; `queueRecord` / `queueDelete` call a stub `app.sendToBackend` with `wishPayload(record)` and `{ type: "delete_wish", id }`.
- [x] App tests (on `Object.create(JourneyAppClass.prototype)`, with a `jaWishesInst` helper built like `jaDaysInst`, `test_journey_app.js:289-299`):
  - `applyWishesData`: an old backend (no key) keeps the flag `false` and merges nothing; the key sets and saves the flag once (`["journey_wishes_backend_v1", true]`), merges once and flushes once; a later pull without the key turns it off; a guest pull and `wishes: null` on the app change nothing; with `syncReady: new Promise(() => {})`, unsynced payloads are enqueued directly (no `sendToBackend`).
  - `initSync` with the real gate (the pattern of `test_journey_app.js:343-361`, with `wishes: null` added): `datesBackendReady = true`, `specialDaysBackendReady = true`, `wishesBackendReady = false`, enqueue `date_plan:plan-1`, `special_day:day-1` and `wish:wish-1`, flush → the plan and the day were sent and `wish:wish-1` is still queued; set `wishesBackendReady = true`, flush → the wish is sent and the queue is empty.
  - `applyPulledData` end to end (the pattern of `test_journey_app.js:363-383`): a gated `wish:wish-1` upsert whose id the server already has survives the first pull that carries `wishes: [...]` and is then sent.
  - `restoreQueuedState` order: with a dates stub returning a `date_plan` orphan, a calendar stub returning a `special_day` orphan, a wishes stub returning a `wish` orphan and one pending memory, the calls are `date_plan…`, `special_day…`, `wish…`, then the memory.
  - `handleWriteConfirmed` for `wish` calls `wishes.markSynced("wish-1")`; `delete_wish` does not.
  - Static: the `initSync(` slice also contains `isWishOutboxKey`; `applyPulledData` calls `applyWishesData` after `applySpecialDaysData`.
- [x] Run TEST → expect FAIL.
- [x] Implement.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`; every existing `test_journey_app.js` test is unchanged and green.

**Browser check** (not a step, never ticked; BC rule 8)
- BC 5b, then couple mode with `apiUrl = ""` (BC step 4). Add a wish; `journeyApp.syncEngine.keys()` contains `"wish:<id>"`; `journeyApp.wishesBackendReady` is `false`, so nothing is sent; the card shows "Chưa đồng bộ".
- Reload (after BC 5a): the page loads normally, BC 5b holds, the wish is still there and is queued again by `restoreQueuedState` (`journeyApp.syncEngine.keys()`); Moments, Places, Bé, Hẹn hò and Lịch work (EFS). End with BC 5a. No console error.

**Done when:** TEST passes and the Browser check is reported per BC rule 8.

### Task 3.4: README, version 8.1, final checks (covers W8, W9)

**Files**
- Modify: `README.md` — after `:11` add the feature line `- **Ước mơ chung** (couple-only, Hẹn hò › Ước mơ chung): a shared bucket list (Muốn thử, Muốn đi, Muốn có, Khác) with per-wish counters and overall progress; a wish can link a Place, become a planned date and be finished into a Moment. Wishes sync between both phones once the new backend is deployed (see below).`; architecture (`:20-27`): add `src/services/    wishes   Ước mơ chung: wish logic, counters, links, sync payload`, `src/ui/          wish_templates, wishes_controller   Ước mơ chung screen, sheets, sync seam`, `wishes.css` in the styles line, and "and wishes" in the `dates_store` line; `:43`: `Dates` also holds wishes as rows with Kind `wish`; after `:51` add **Updating to the Ước mơ version (manual redeploy required).** (paste the newest `google-apps-script.js` and redeploy with Deploy → Manage deployments → Edit → New version, same URL; until then wishes stay on each phone with "Chưa đồng bộ", while plans, ideas, special days, Moments, Places and Bé keep syncing; no new sheet or column) and the rollback paragraph (the old script ignores the Kind `wish` rows; wishes stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again); after `:70` add `- Wishes (Ước mơ chung) need the passcode too, like plans: only an authenticated request gets them, and unauthenticated writes are refused.`
- Run: `sh scripts/bump_version.sh 8.1`

**Steps**
- [x] Edit the README.
- [x] Run `sh scripts/bump_version.sh 8.1` → `Version set to 8.1`.
- [x] Run TEST → `<n> passed, 0 failed`, `exit=0`.
- [x] Run the guards and quote each output in the handoff note:
  - `grep -c "manual redeploy required" README.md` → `3` (Hẹn hò, Lịch and the new paragraph).
  - `git diff ea6613c -- app.js | grep -E '^[-+].*apiUrl: "https'; echo "exit=$?"` → no line, `exit=1` (the default `apiUrl` is untouched).
  - `git diff ea6613c -- google-apps-script.js | grep -c 'header: \["ID", "Kind"'` → `0`.
  - `git diff ea6613c -- tests/ | grep -E '^-[^-]'` → exactly these 6 old lines and nothing else: `test_static_assets.js:8` (`  "src/styles/moments.css", …, "src/styles/calendar.css"];`), `:365` (`    "src/ui/calendar_templates.js": readText("src/ui/calendar_templates.js") };`), `test_apps_script_dates.js:48` and `:49`, `test_apps_script_special_days.js:37` and `:38`.
  - `grep -c 'Xoá\|Huỷ\|Hoàn thành' src/ui/wish_templates.js src/ui/wishes_controller.js index.html` → `0` for each file.
- [x] In the handoff note, state that the Apps Script must be redeployed by hand for wishes to sync (request constraint 6, `docs/room-autopilot/request-original.md:9`).

**Done when:** TEST passes at version 8.1 and every guard prints its expected value.

---

## Final verification
- `sh scripts/test.sh | grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` → `<n> passed, 0 failed`, `exit=0`, with `<n>` > 484.
- There is no lint or type checker in this project; the static tests in `tests/unit/ui/test_static_assets.js` are the style and CSP gate.
- The Task 3.4 guards print their expected values.
- Browser checks (Tasks 1.5, 2.3, 3.3): their results, or explicit `Not verified` lines, in the coder's handoff notes. Blocks not run are the owner's manual checklist; a later block wins where behaviour changed ("Đã làm được" acts at once in M1 and opens the done sheet from M2).

## Assumptions
- A1. There is no design spec for Roadmap item 3. This plan fixes the UI by reusing the Hẹn hò components (segmented control, chips, the Kẹo Bông card box, tags, `.status`, `.empty`, sheets, the done-sheet pattern) and the tokens; it adds no colour token, no typeface and no icon glyph.
- A2. The wishes view is reached from Hẹn hò only (title-row button), plus "Thêm vào ước mơ" in a Place's menu; there is no home card for wishes, to keep the hero calm.
- A3. Wishes are couple data, like plans and special days: couple-only view, and in M3 the backend returns them only to an authenticated GET and refuses unauthenticated writes.
- A4. Two phones editing the same wish (for example both tapping "Thêm 1 lần" offline): the last write to reach the server wins (same as plans, job-1 plan A3).
- A5. Links are one-way ids on the wish. Deleting a linked plan or Moment only hides its row or button; the wish keeps the id, which is harmless. A plan made from a wish does not complete the wish by itself.
- A6. The room's coder has had no browser tool so far (job-2 plan A6), so Browser check blocks are expected to come back as Not verified and the owner runs them by hand.
- A7. Reaching the counter target does not mark the wish done; the couple decides with "Đã làm được" (D6).

## Out of scope / out-of-scope observations
- `scripts/test.sh` exits 0 under `jsc` even when tests fail (planner check in this session); this plan works around it with the TEST gate, a separate job could make the script check the summary line.
- `src/ui/calendar_controller.js` is 551 lines (job-2 deviation: over the ~300-line guideline); a split is left for a later job.

## Decision log
- D1 (planner, 2026-12-02): Roadmap item 3 is chosen. Items 1 and 2 are finished (`docs/room-archive/2026-12-01-dating-app/summary.md:3-5`: rollback 0, 4/4 milestones; `docs/room-archive/2026-12-02-dating-app-job2/summary.md:3-5`: rollback 0, 3/3 milestones), so item 3 is the highest-value unfinished item of the ordered roadmap (`docs/advice/2026-12-01-dating-app.md:81-91`). Three milestones, inside the roadmap's "2-3".
- D2 (planner): wishes get their own couple-only view `#wishes`, not a 5th tab and not a 5th Hẹn hò segment. A test fixes the tab bar at 4 buttons (`tests/unit/ui/test_static_assets.js:289-293`); the 4 Hẹn hò segments already need the narrow-font rule below 390 px (`src/styles/dates.css:221-222`) and a 5th would not fit 320 px. The entry is a soft button in the Hẹn hò title row (a `.section-head` row, which wraps instead of clipping, `test_static_assets.js:412-417`), and the Hẹn hò tab stays highlighted on the wishes view, which reads as a sub-page of Hẹn hò.
- D3 (planner): wishes are stored through the dates store (same backup of unreadable data) and synced as Kind `wish` rows in the existing `Dates` sheet (the job-1 D2 / job-2 D3 pattern): no new sheet, no new column. The old script skips unknown kinds (`google-apps-script.js:482-483`), so a rollback is harmless. Wishes have their own capability flag because a job-2 backend returns `specialDays` but answers `"ignored"` to `wish` (`google-apps-script.js:398-399`), and the engine then drops the entry (`src/services/sync_engine.js:123-126`).
- D4 (planner): M1 and M2 are local only; `queueRecord` / `queueDelete` are no-ops there. Before Task 3.1, `outboxKey` throws for the new type (`src/services/sync_policy.js:25-28`). The pending wishes made in M1/M2 are queued in M3 by the orphan loop and, after a full pull, by `unsyncedPayloads` (the job-2 D5 pattern).
- D5 (planner): links are stored on the wish only (`placeId` + `placeName` snapshot, `planId`, `memoryId`); plans and Moments keep their shape. The plan sheet gets an optional `onSaved` callback (additive; the existing callers in `dates_controller.js`, `calendar_controller.js` and `app.js:2980` pass none), the same idea as `openMemoryDialog`'s `onSaved` (`app.js:648`).
- D6 (planner): the counter target is 2–99 or none; progress stays inside `0…target`; reaching the target does not complete the wish.
- D7 (planner): changing the wishes segment uses `replaceState`, like the Places filter (`app.js:1744`), so Back leaves the wishes view in one step; the kind filter is not in the URL (as the Hẹn hò budget filter, design spec A5).
- D8 (planner): no question round. The job runs on autopilot while the owner is away, the request asks the room to choose the item itself (`docs/room/request.md:7`), and the choices above change no existing data or cost.
- D9 (planner): the TEST gate greps the summary line because the `jsc` exit code is always 0 (see Conventions).
- D10 (planner): the Hẹn hò title moves into a `.section-head` row with the "Ước mơ chung" button, so the now unused `.dates__title` rule (`src/styles/dates.css:3`) is deleted; no test references it (`grep -rn "dates__title" tests/` → no hit).
- D11 (planner, revision 1, source: review PR-01, `docs/reports/2026-12-02-review-dating-app-job3-c1r1.md:7`): Task 1.5 now places the `initWishes()` method directly above the `initDates` doc comment (`app.js:1717`) instead of "after `initDates` (`:1718-1735`)". Reason (confirmed in this session on HEAD `ea6613c`): `initDates() {` is at `app.js:1718`, it ends at `:1735`, and `initPlaces() {` is at `:1737`; the test at `tests/unit/ui/test_static_assets.js:784-786` slices that range and asserts exactly 2 `console.error(` calls, so a third catch there would fail an existing test that the plan does not allow to change (only E1–E4). The new place is outside every existing slice of `app.js` in the static tests (the nearest, `bindTimelineEvents() {` … `retryMemoryPhoto(id) {` at `test_static_assets.js:334`, ends at `app.js:1539`). The constructor order is unchanged (`this.initWishes();` after `this.initDates();`, before `this.initPlaces();`), and Task 1.5's Done when now names the "Lịch wiring" test.
- D12 (planner, revision 1, source: review PR-02, Minor): no plan change, as the review states ("No plan change needed. Coder: if the file grows well past ~300 lines, note it in §Deviations, for example as a follow-up to split the sheet code out.").

## Deviations (filled by coder)
- M1, Tasks 1.2 to 1.5: the "run TEST, expect FAIL" step was done after the implementation, not before it. The tests were written first but the failing run was reproduced afterwards by emptying the new files or restoring the original `route.js`, `app_shell.js`, `index.html`, `sw.js`, `dates.css`, `app.js` from git; each run showed FAIL lines naming the new tests, and everything was then restored (533 passed, 0 failed). Task 1.1 had its failing run (exit=1) before the service was restored.
- M2, Tasks 2.1 to 2.3: tests were written before the implementation but the "expect FAIL" run was seen only for the controller and static tests (6 controller tests and 1 static test failed with "is not a function" / "Để sau closes the sheet" before `wishes_controller.js` was changed); the template, `index.html`, `app.js` and `dates_controller.js` edits already existed in the tree when this run started, so no separate failing run was made for them. `src/ui/wishes_controller.js` is now 574 lines (above the ~300 guideline, see D12); a follow-up could split the sheet code out.
- M3, Task 3.2: `google-apps-script.js` also gained `WISH_TARGET_MIN_ = 2` (named constant for the lower target bound instead of a magic number), a small `isWholeNumber_` helper, and `sanitizeDateRecord_(data, kind)` that replaces the nested ternary in `handleDateRecord_` with one branch per kind (plan, day, wish, idea unchanged). Behaviour is as the plan's Interfaces describe; the `Dates` header line is untouched.
- M3, Task 3.3: the controller sync methods in `wishes_controller.js` were written before their tests, so the "expect FAIL" run for the 5 new controller tests was made afterwards by temporarily restoring `src/ui/wishes_controller.js` from HEAD (5 FAIL lines naming them), then putting the new file back (568 passed, 0 failed). The app tests failed first (9 FAIL) before `app.js` was changed. `wishes_controller.js` is now 627 lines (see D12).
