# Plan: Hẹn hò — date-ideas bank and date planner (Roadmap item 1)

- **Status:** APPROVED
- **Source:** `docs/advice/2026-12-01-dating-app.md` (the brief, binding scope R1–R13), `docs/advice/2026-12-01-design-dating-app.md` (the spec, UI-1…UI-28), `docs/room/request.md` (the request).
- **Revision:** 5 (2026-12-02). Resolves triage `docs/reports/2026-12-01-triage-dating-app-m4-t6.md`, row BUG-02 (`replan`, bug report `docs/reports/2026-12-01-bugs-dating-app-m4-r2.md`): a pull no longer confirms a queued date plan or idea upsert; only the send reply does. The work is the new Task 4.5 (logged as T6-BUG-02). Revision 4 resolved triage `docs/reports/2026-12-01-triage-dating-app-m1-t1.md`, row BLOCKED (`replan`): browser checks move out of the checkbox Steps into untickable **Browser check** blocks (logged as T-BLOCKED). Revision 3 resolved review `docs/reports/2026-12-01-review-dating-app-c1r2.md` findings PR-09 and PR-10. Revision 2 resolved review `docs/reports/2026-12-01-review-dating-app-c1r1.md` findings PR-01…PR-08. Each change is logged in the Decision log as R-PR-nn.
- **Goal:** a couple-only "Hẹn hò" tab where Kim and Thư browse and pick date ideas, plan a date (day, time, place, checklist, budget, notes), see Upcoming and Past dates, finish a date into a linked Moment, see a gentle home card for a date in the next 24 h, and sync plans and own ideas between both phones, offline-first.
- **Approach:**
  - M1 builds pure, unit-tested services (seed, ideas, plans, local store) with no visible change.
  - M2 adds the tab, routes and the ideas bank; M3 adds the planner, the done→Moment flow and the home card. Both are local-only and mark new records "Chưa đồng bộ".
  - M4 adds sync: new outbox record types, one lazily created `Dates` sheet in Apps Script, and a capability check, so a client whose backend is not yet redeployed keeps everything queued locally and never breaks Moments/Places/Period sync.
- **Stack:** vanilla JS SPA, no build step (`index.html`, `app.js`, `src/**`), IIFE modules that attach to `window`, plain CSS per feature, dependency-free test runner `tests/run_tests.js` run by `sh scripts/test.sh` (macOS `jsc`; no Node on this machine), Google Apps Script backend `google-apps-script.js` tested with in-memory fakes.
- **Baseline:** `sh scripts/test.sh` → exit 0, `212 passed, 0 failed` (run 2026-12-02 on HEAD `3a70328`; the tree has only untracked docs and `.DS_Store` changes).
- **UI checks:** UI-1 → Task 2.1 · UI-2 → Task 2.1 · UI-3 → Tasks 2.1, 2.3 · UI-4 → Tasks 2.1, 3.2 · UI-5 → Tasks 1.3, 3.3 · UI-6 → Task 3.1 · UI-7 → Tasks 1.3, 3.3 · UI-8 → Tasks 3.1, 3.3 · UI-9 → Tasks 2.3, 3.3 · UI-10 → Tasks 2.2, 2.3 · UI-11 → Task 1.1 · UI-12 → Tasks 2.2, 2.3 · UI-13 → Tasks 1.2, 2.4 · UI-14 → Task 2.4 · UI-15 → Task 3.2 · UI-16 → Tasks 1.3, 3.2 · UI-17 → Task 3.3 · UI-18 → Task 3.4 · UI-19 → Task 3.3 · UI-20 → Tasks 1.3, 3.5 · UI-21 → Tasks 2.4, 3.2, 4.3, 4.5 · UI-22 → Task 2.2 · UI-23 → Tasks 2.2, 3.1 · UI-24 → Tasks 2.2, 3.1 · UI-25 → Tasks 2.1, 2.4, 3.3 · UI-26 → Tasks 2.2, 3.1 · UI-27 → Tasks 2.2, 3.1 · UI-28 → Tasks 2.2, 3.4
- **Global constraints:**
  - No new dependency, no framework, no build step. New JS files use the existing IIFE pattern `(function (root) { "use strict"; … root.Name = Name; })(typeof window !== "undefined" ? window : this);` and export only the names listed in each task's Interfaces (they were checked: none exists in `app.js`, `src/`, `tests/`).
  - Keep the CSP in `index.html:6` unchanged: no inline `<script>`, no `on*=` attribute, no `style=` in new markup. Every user string goes through `escapeHtml` in templates, or `textContent` in the DOM.
  - Never call the real backend to write. Do not change `DEFAULT_CONFIG.apiUrl` (`app.js:14`). Do not read, use or write any secret. All seed and test data is fake.
  - Do not change the stored shape of existing records (memories, places, period) or any existing sheet or column (`google-apps-script.js:25-29`). Backend changes are additive and backward compatible.
  - Do not bring back chat or timed notes. Do not name any element id `notes-modal`, and do not add a method called `confirm(`: `tests/unit/ui/test_static_assets.js:323-326, 443-449` forbid both.
  - New Vietnamese copy is exactly as written in spec §4 and §7. Use "Xóa" and "Hủy" (never "Xoá" or "Huỷ"), and no emoji.
  - Do not use `Intl`, `toLocaleDateString` or `structuredClone` in code that the tests load, because the `jsc` shell lacks ICU (`src/utils/vi_format.js:3`).
  - The only existing assertion whose expected value may change is the tab count in `tests/unit/ui/test_static_assets.js:292` (3 → 4, required by UI-1 and spec A11). The only other allowed edits to existing tests are additions that make them stricter, and only these three: `"src/styles/dates.css"` is appended to `NEW_CSS` (`test_static_assets.js:7-8`, Task 2.2); `src/ui/date_templates.js` is appended to the source list of the emoji-in-button test (`:362-370`, Task 2.2); and `calendar`, `star`, `shuffle`, `x-circle`, `coin` are appended to `REQUIRED_ICONS` (`tests/unit/ui/test_icons.js:3-5`, Task 2.1), which the existing test at `test_icons.js:7` iterates. No existing assertion is removed, weakened or skipped. Everything else is a new test.
  - Revision 5 exception (T6-BUG-02, Task 4.5), the only one: the two assertions at `tests/unit/services/test_sync_policy.js:68-69` change their expected value from `true` to `false`. They are not baseline tests: Task 4.1 wrote them in this job (`git diff` shows them as added lines), and they lock in the Task 4.1 rule that caused BUG-02. No other line of a test written in this job changes, and no baseline test changes.
  - Every milestone ends with the test command at exit 0 and a cache-version bump (`sh scripts/bump_version.sh`). Do not commit, push or deploy.
- **Review focus:**
  1. Backend compatibility and privacy: a guest GET returns exactly the old keys; `Dates` is created only on the first date write; existing sheets are untouched; neither the passcode nor unknown fields are written to the sheet; formula injection is blocked in readable cells; tombstones block resurrection.
  2. New client with the old backend: date entries are never sent and never dropped (`canSend` gate), and Moments/Places/Period sync keeps working. The restore and adopt paths enqueue directly (no `await this.syncReady` deadlock, see Out of scope). The date restore loop runs before the memory loop. BC rule 5 (5a cleanup, 5b after-load check) leaves no pending Moment or Place behind in the preview profile.
  3. Local-date correctness: `todayIso` comes from `formatLocalDate`, buckets use string compares of `YYYY-MM-DD`, a 23:30 plan stays on its day, and the home card uses a 24 h window.
  4. Data safety: seed ids are stable and seed objects are never mutated; unreadable localStorage is backed up before it is overwritten; deletes use the undo window, and Hoàn tác cancels the scheduled commit before it restores (R-PR-09); done/cancel can be undone.
  5. Guest gating: no Hẹn hò content or plan title in the DOM for guests. Every user string is escaped, including `aria-label`, `<option>` and toast text.
  6. Revision 5 (BUG-02): no pull removes a queued date plan or idea upsert (only its send reply does); date deletes are still confirmed by pulled tombstones; Moments, Places and Period confirmation is unchanged.

> Coder: execute tasks in order, tick each checkbox when its Verify passes, log any deviation in §Deviations. **Browser check** blocks are not steps: never tick or edit them; report them in your handoff note per BC rule 8. Line numbers were checked on 2026-12-02 against HEAD `3a70328`; they shift after edits, so always locate code by the symbol or selector named next to the range.

## Conventions used by every task

- **TEST:** `sh scripts/test.sh; echo "exit=$?"` → the summary line `<n> passed, 0 failed` and `exit=0`. "Expect FAIL" means the summary shows `≥ 1 failed` and the `FAIL` lines name the new tests. `<n>` grows with every task and never drops below the previous task's count.
- **Register files:** new source files go into `SOURCE_FILES` (`tests/run_tests.js:18-41`) and new test files into `TEST_FILES` (`:42-67`). Put them in dependency order: utils → services → adapters → ui. Source files are evaluated in one global scope, and so are test files, so top-level `const` names in a new test file must be unique (prefix them, e.g. `DI_`, `DP_`, `DS_`, `DT_`, `DC_`, `GD_`).
- **Static tests:** go into `tests/unit/ui/test_static_assets.js`. They reuse `indexHtml`, `swSource`, `appSource`, `NEW_CSS`, `readText`, and pull out one CSS rule with `css.match(/<escaped selector>\s*\{[^}]*\}/)`, as the existing tests do.
- **Controller tests:** `tests/unit/ui/test_dates_controller.js` builds `new DatesController({ app: stubApp, store: createDatesStore(null), now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null })`. Methods listed under "non-DOM" in the Interfaces must work with `doc: null`: they change data, persist, queue, then call `this.refresh()`, which returns at once when `this.doc` is null. Tests that delete give the stub app `undo: new UndoQueue(timers)`, with `const timers = makeUndoTimers();` created inside the test. `makeUndoTimers` is the existing fake at `tests/unit/services/test_undo_queue.js:3-14` (`setTimeout`, `clearTimeout`, `advance(ms)`). It is a global, because every test file is evaluated with an indirect `eval` in one scope (`tests/run_tests.js:125`), and `test_undo_queue.js` is registered before every UI test. Do not copy it into the new test file.
- **Fixture dates:** 2026-12-14 is a Monday, 2026-12-19 a Saturday, 2026-12-20 a Sunday (checked with Python). Build "now" with local constructors (`new Date(2026, 11, 19, 23, 45)`), never from ISO strings with `Z`.
- **Browser check (BC):** checks that need a real browser sit in a **Browser check** block after a task's Steps. A block is not a step: its items are plain bullets with no checkbox, nobody ticks them, and they do not count toward finishing a task or a milestone, so a milestone can be finished without a browser (triage BLOCKED, see T-BLOCKED). Run a block with the same procedure as `docs/plans/2026-11-15-keo-bong-redesign.md:33-43`:
  1. `preview_start {name: "kimthu-static"}` (`.claude/launch.json`, port 8765). By hand (the owner's manual run, rule 8): `python3 -m http.server 8765` in the project folder (`docs/room/request.md:8`), then open `http://localhost:8765` in Chrome; use the DevTools device toolbar for step 3 and the DevTools Console for steps 2, 4, 5 and 6.
  2. Clear the service worker and its caches, then reload: `(await navigator.serviceWorker.getRegistrations()).forEach((r) => r.unregister()); (await caches.keys()).forEach((k) => caches.delete(k));`.
  3. `resize_window {preset: "mobile"}` (375 × 812) unless the item names a size.
  4. Client-only couple mode: `journeyApp.config.apiUrl = ""; journeyApp.isAuthenticated = true; journeyApp.applyAuthMode();`. With an empty `apiUrl`, `syncFromBackend` returns early (`app.js:3247`) and `postToBackend` rejects (`app.js:3180`), so nothing is sent. Never type a passcode and never click "Lưu" in Settings. Guest mode is a plain reload.
  5. Leave no pending test records behind. This rule has two parts.
     - **5a. BC cleanup**: run it at the end of every BC, and before any reload made after couple-mode actions. Run this in the console; it must print `true`:
       ```js
       await (async () => {
         const keep = (x) => x.syncState !== "pending";
         journeyApp.memories = journeyApp.memories.filter(keep);
         journeyApp.persistMemories();
         journeyApp.places = journeyApp.places.filter(keep);
         journeyApp.saveData("journey_places_v2", journeyApp.places);
         for (const k of journeyApp.syncEngine.keys()) await journeyApp.syncEngine.remove(k);
         return journeyApp.syncEngine.keys().length === 0 && journeyApp.memories.concat(journeyApp.places).every(keep);
       })()
       ```
       There are two reasons for this cleanup:
       - A reload brings back the default `apiUrl` from localStorage. Without the cleanup, a queued memory would be POSTed to the real backend (and refused, since there is no passcode).
       - A pending Moment or Place left in localStorage blocks the next load. On that load, `restoreQueuedState` calls `queueMemory` / `sendPlaceToBackend` (`app.js:3113-3114`). They reach `sendToBackend`, which awaits `this.syncReady` (`app.js:3187`). But `syncReady` is the `initSync` promise (`app.js:196`), and `initSync` is itself still waiting on `restoreQueuedState` (`app.js:3087`). So `initSync` never finishes, and from then on every `sendToBackend` in that profile hangs (review PR-01; this is the deadlock described in Out of scope).

       The cleanup changes only the preview browser's local copy, and nothing is sent. The only pending records in the preview profile are BC test records, and Places that `autoResolveMissingPlaceCoordinates` marked pending in couple mode (`app.js:2235`). Hẹn hò plans and ideas are kept, because some checks need them after a reload. Cards that were removed can stay on screen until the next reload.
     - **5b. After-load check**: run it on every load after a couple-mode action in this preview profile, right after the page loads and before step 4. `journeyApp.memories.concat(journeyApp.places).filter((x) => x.syncState === "pending").length === 0` must be `true`.
       - If it is `false`, an earlier BC left pending records and this load has already stalled. Run 5a, reload, and check again.
       - If it is still `false`, run 5a again, because its outbox loop works even if the database delete below is blocked by the open connection. Then reset the preview storage with `localStorage.clear(); indexedDB.deleteDatabase("kimthu-outbox");` (the DB name is at `src/adapters/outbox_store.js:9`). Then reload, redo step 4, and recreate the test data the step needs. This reset also drops the Hẹn hò data; say so in the handoff.
  6. `read_console_messages {onlyErrors: true}` → no error from this app.
  7. Service-worker and offline checks need hostname `localhost` (`src/ui/register_service_worker.js:7`). If the preview serves `127.0.0.1` and cannot open `http://localhost:8765`, report the offline check under Not verified.
  8. **Reporting.** Browser check results go in the coder's handoff note, never into the plan.
     - With a browser tool (the `preview_*` tools, or another browser tool the user has allowed), run every item of the block and quote what was observed under `## Evidence`. A failing item is a failing check: fix it within the task, or report Status `blocked`.
     - Without a browser tool, list each block under `## Not verified` as `Task N.M Browser check: not run (no browser tool)`. If the permission system refuses a browser command, do not retry it or work around it; that counts as no browser tool.
     - Never write that an item passed unless it was run in this session after the last change. Blocks that were not run are the owner's manual checklist (Final verification).
- **NHS (no horizontal scroll):** `document.documentElement.scrollWidth <= document.documentElement.clientWidth` → `true`.
- **Existing-features smoke (EFS):** in BC, Moments feed/grid switch, a memory detail opens, the Places filter switches, Bé opens in couple mode, and the counter ticks. No console error.

## Requirement map

| ID | Tasks |
|----|-------|
| R1 seed ideas | 1.1 |
| R2 own ideas CRUD, favourite, hide/copy seed | 1.2, 2.3, 2.4 |
| R3 random idea | 1.2, 2.4 |
| R4 date plans, sorting, status, local dates | 1.3, 3.2, 3.3 |
| R5 done → Moment | 1.3, 3.4 |
| R6 offline, local-first, outbox | 1.4, 2.4, 3.2, 4.1, 4.3, 4.5 |
| R7 sync, backward compatible, redeploy note | 4.1, 4.2, 4.3, 4.4, 4.5 |
| R8 existing tests and data untouched | last step of every milestone |
| R9 tokens, Kẹo Bông, CSP, escaping | 2.1, 2.2, 3.1 |
| R10 precache and version bump | 1.4, 2.4, 3.5, 4.4 |
| R11 home card | 1.3, 3.5 |
| R12 Place links | 1.3, 3.2, 3.3 |
| R13 (Won't) | — |

## Data model (fixed here; every task uses these shapes)

- **Own idea** (localStorage `journey_date_ideas_v1`): `{ id: "idea-<ms>-<base36>", source: "own", title, category, budget, note, placeId, favorite: boolean, createdAt: ms, updatedAt: ms, syncState?: "pending" }`.
- **Seed idea state** (the same list): `{ id: "seed-NNN", source: "seed", favorite: boolean, hidden: boolean, updatedAt: ms, syncState?: "pending" }`. Seed content itself lives only in code (`DATE_IDEA_SEED`) and is never stored or mutated.
- **Date plan** (localStorage `journey_date_plans_v1`): `{ id: "plan-<ms>-<base36>", title, date: "YYYY-MM-DD", time: "HH:MM" | "", placeId, placeName, checklist: [{ text, done: boolean }], budget, notes, status: "planned" | "done" | "cancelled", ideaId, ideaTitle, memoryId, createdAt: ms, updatedAt: ms, syncState?: "pending" }`. "Overdue" is derived (planned and `date < todayIso`), never stored. `placeName` is a snapshot taken at save time, so a deleted Place still shows its name.
- **Tombstones:** `journey_deleted_date_plan_ids`, `journey_deleted_date_idea_ids` (arrays of id strings).
- **Category ids** (also route slugs): `an-uong` Ăn uống, `ngoai-troi` Ngoài trời, `o-nha` Ở nhà, `sang-tao` Sáng tạo, `dac-biet` Dịp đặc biệt. Filter-only values: `all`, `yeu-thich`. **Budget ids:** `tiet-kiem` Tiết kiệm, `vua-phai` Vừa phải, `thoai-mai` Thoải mái; `""` = Chưa ghi; filter-only `all`.
- **Outbox payloads (M4):** `{ type: "date_plan", …plan fields without syncState/updatedAt }`, `{ type: "delete_date_plan", id }`, `{ type: "date_idea", …idea fields without syncState/updatedAt }`, `{ type: "delete_date_idea", id }`. Outbox keys: `date_plan:<id>`, `date_idea:<id>`.
- **Backend sheet (M4):** `Dates` with header `["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"]`. `Kind` is `"plan"` or `"idea"`. `DataJson` is the sanitized record and the only column the app reads back; `Title` and `Date` are for people looking at the sheet.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/services/date_ideas_seed.js` | Create (1.1) | 36 built-in ideas, category and budget lists |
| `src/services/date_ideas.js` | Create (1.2), Modify (4.1) | pure idea operations, list/sort/filter, random pick; payload builder |
| `src/services/date_plans.js` | Create (1.3), Modify (4.1) | pure plan operations, buckets, sorting, relative day, home selection, prefills, link resolution, menu rules; payload builder |
| `src/utils/vi_format.js` | Modify (1.3) | weekday (short/long) and short-month formatters |
| `src/adapters/dates_store.js` | Create (1.4) | localStorage persistence with an unreadable-data backup and a memory fallback |
| `src/ui/icons.js` | Modify (2.1) | glyphs `calendar`, `star`, `shuffle`, `x-circle`, `coin` |
| `src/ui/route.js` | Modify (2.1) | `#dates`, `#dates/ideas[/<category>]`, `#dates/past` |
| `src/ui/app_shell.js` | Modify (2.1) | `VIEW_NAMES`, FAB action per Hẹn hò segment |
| `src/styles/shell.css` | Modify (2.1) | 4-tab bar below 390 px, short Places label, calendar active state |
| `src/ui/date_templates.js` | Create (2.2), Modify (3.1) | pure HTML strings: chips, idea cards, plan cards, stub, detail, checklist rows, empty/error, home card |
| `src/styles/dates.css` | Create (2.2), Modify (3.1, 3.5) | styles of the Hẹn hò area (tokens only) |
| `src/ui/dates_controller.js` | Create (2.3), Modify (2.4, 3.2–3.5, 4.3) | Hẹn hò screens and sheets, persistence, sync seam |
| `index.html` | Modify (1.4, 2.1–2.4, 3.2–3.5) | scripts and CSS, 4th tab, `#view-dates`, 5 dialogs, home-card slot |
| `app.js` | Modify (2.1, 2.3, 3.2–3.4, 4.3) | view wiring, guest gating, place-menu entry, Moment prefill/onSaved, sync integration |
| `sw.js` | Modify (1.4, 2.2, 2.3) | precache new files (version through the bump script) |
| `src/services/sync_policy.js` | Modify (4.1, 4.5) | outbox keys, server confirmation, `isDatesOutboxKey` |
| `src/services/sync_engine.js` | Modify (4.1) | optional `canSend` gate |
| `google-apps-script.js` | Modify (4.2) | `Dates` sheet, 4 POST handlers, additive authenticated GET keys |
| `README.md` | Modify (4.4) | feature, sheet, manual redeploy |
| `tests/run_tests.js` | Modify | register new files |
| `tests/unit/services/test_date_ideas_seed.js`, `test_date_ideas.js`, `test_date_plans.js` | Create | service tests |
| `tests/unit/adapters/test_dates_store.js` | Create (new folder) | store tests |
| `tests/unit/ui/test_date_templates.js`, `test_dates_controller.js` | Create | template and controller tests |
| `tests/unit/backend/test_apps_script_dates.js` | Create (4.2) | backend tests reusing `createGasHarness` (`tests/unit/backend/test_apps_script.js:3-77`) |
| `tests/unit/ui/test_static_assets.js`, `test_icons.js`, `test_route.js`, `tests/unit/utils/test_vi_format.js`, `tests/unit/services/test_sync_policy.js`, `test_sync_engine.js`, `tests/unit/app/test_journey_app.js` | Modify | append tests (tab count 3 → 4 is the only changed baseline assertion; Task 4.5 also changes the two M4 assertions at `test_sync_policy.js:68-69`, see Global constraints) |

---

## Milestone 1: Pure date services and local storage
Difficulty: routine

Ends with: all services unit-tested, scripts loaded and precached, no visible change in the app.

### Task 1.1: Built-in idea seed (covers R1, UI-11)

**Files**
- Create: `src/services/date_ideas_seed.js`
- Test: `tests/unit/services/test_date_ideas_seed.js`
- Modify: `tests/run_tests.js:18-41` (`SOURCE_FILES`: add after `src/services/undo_queue.js`), `:42-67` (`TEST_FILES`: add after `test_undo_queue.js`)

**Interfaces**
- Produces (frozen, deep): `DATE_IDEA_CATEGORIES: Array<{id, label}>` in the order of the Data model; `DATE_IDEA_BUDGETS: Array<{id, label}>` in the order of the Data model; `DATE_IDEA_SEED: Array<{id, title, category, budget, note}>`.

**Steps**
- [x] Create `date_ideas_seed.js` exporting the two lists and an empty `DATE_IDEA_SEED` (frozen), and register both files.
- [x] Write the tests: (a) 36 entries with ids `seed-001`…`seed-036` in order, all unique; (b) titles unique; (c) every entry has a non-empty title, a `category` among the category ids, a `budget` among the budget ids, and a string `note`; (d) counts `{ "an-uong": 8, "ngoai-troi": 8, "o-nha": 7, "sang-tao": 7, "dac-biet": 6 }`; (e) no personal data: no title or note matches `/(^|[^\p{L}\p{M}])(Kim|Thư)(?![\p{L}\p{M}])/u`, `/@|https?:/` or `/\d{8,}/`; (f) `Object.isFrozen` is true for the arrays and for `DATE_IDEA_SEED[0]`; (g) category and budget ids/labels are exactly as in the Data model.
- [x] TEST → expect FAIL for (a)–(d).
- [x] Fill `DATE_IDEA_SEED` with spec §5 items 1–36, word for word (title, note, budget TK → `tiet-kiem`, VP → `vua-phai`, TM → `thoai-mai`; items 1–8 `an-uong`, 9–16 `ngoai-troi`, 17–23 `o-nha`, 24–30 `sang-tao`, 31–36 `dac-biet`), with one change: item 36's note becomes "Hôm nay một đứa chọn, lần sau đổi lại." (the spec's note names the partners; spec §5 allows the planner to reword, see D8).
- [x] TEST → `0 failed`.

**Done when:** TEST passes, and `grep -c "seed-0" src/services/date_ideas_seed.js` prints `36`.

### Task 1.2: Ideas service (covers R2, R3, UI-13 logic)

**Files**
- Create: `src/services/date_ideas.js`
- Test: `tests/unit/services/test_date_ideas.js`
- Modify: `tests/run_tests.js` (register after the seed file and its test)

**Interfaces** (all pure; inputs are never mutated; every "records" result is a new array)
- `IDEA_RECENT_WINDOW = 5`
- `isSeedIdeaId(id) -> boolean` (`/^seed-\d{3}$/`)
- `normalizeIdeaFields(fields) -> {title, category, budget, note, placeId}`: trims; title ≤ 80 and note ≤ 200 characters; an unknown category becomes `"an-uong"`, an unknown budget becomes `""`.
- `createOwnIdea(fields, ctx: {id, now}) -> OwnIdea`: `favorite: false`, `createdAt = updatedAt = now`; throws `Error("title")` when the trimmed title is empty.
- `updateOwnIdea(records, id, fields, now) -> records`: keeps `id`, `source`, `favorite`, `createdAt`; sets `updatedAt`; throws `Error("title")` on an empty title; a seed or unknown id returns a copy of `records` unchanged.
- `removeOwnIdea(records, id) -> records`: a seed id is ignored.
- `setIdeaFavorite(records, id, favorite, now) -> {records, record}`: an own idea updates its field; a seed id upserts one state record `{id, source: "seed", favorite, hidden (kept or false), updatedAt}` (never two); an unknown own id gives `record: null`.
- `setSeedIdeaHidden(records, seedId, hidden, now) -> {records, record}`: throws `Error("not seed")` for a non-seed id.
- `unhideAllSeedIdeas(records, now) -> {records, changed: SeedIdeaState[]}`: `changed` lists only records that were hidden.
- `seedIdeaCopyFields(seedIdea) -> {title, category, budget, note, placeId: ""}` (a new object).
- `buildIdeaList(seed, records) -> IdeaView[]`, where `IdeaView = {id, source, title, category, budget, note, placeId, favorite, hidden, pending, createdAt}`. Order: favourites first; inside each group, own ideas newest `createdAt` first, then seed ideas in seed order. Only own ideas get `pending` (true when `syncState === "pending"`); seed ideas are never pending.
- `filterIdeaList(list, {category, budget}) -> IdeaView[]`: excludes hidden ideas. `category` is `"all"`, a category id, or `"yeu-thich"` (favourites only); `budget` is `"all"` or a budget id.
- `hiddenIdeaList(list) -> IdeaView[]`: hidden seed ideas, in seed order.
- `pickRandomIdea(candidates, recentIds, random) -> IdeaView | null`, exactly:
  ```js
  if (!candidates.length) return null;
  const recent = new Set(recentIds);
  let pool = candidates.filter((c) => !recent.has(c.id));
  if (!pool.length) {
    const last = recentIds[recentIds.length - 1];
    pool = candidates.length > 1 ? candidates.filter((c) => c.id !== last) : candidates.slice();
  }
  const i = Math.max(0, Math.min(pool.length - 1, Math.floor(random() * pool.length)));
  return pool[i];
  ```
- `rememberShownIdea(recentIds, id, size = IDEA_RECENT_WINDOW) -> string[]`: appends `id` (moving it to the end if already present) and keeps the last `size`.

**Steps**
- [x] Write the tests: normalization and limits; empty title throws (create and update); update keeps `favorite`/`createdAt` and ignores seed ids; remove ignores seed ids; favourite on own and on seed (a second call updates the same state record; the record count does not grow); hide/unhide; `unhideAllSeedIdeas` returns only changed records; a non-seed hide throws; `JSON.stringify(DATE_IDEA_SEED)` is identical before and after a run of every operation; `seedIdeaCopyFields` result can be mutated without changing the seed; `buildIdeaList` order with a fixture (one favourite seed, one favourite own, two own with different `createdAt`, the rest seed) and the `pending` flag; `filterIdeaList` for each category, `yeu-thich`, a budget, a combination, and hidden excluded; `pickRandomIdea` → `null` for an empty list; `random = () => 0` returns the first non-recent; with Park–Miller `let s = 42; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;` over 10 candidates, 200 picks fed through `rememberShownIdea` never repeat an id of the previous 5 picks; 2 candidates never repeat twice in a row over 50 picks; 1 candidate always returns it; `random = () => 1` does not overflow; `rememberShownIdea` dedupes and trims.
- [x] TEST → expect FAIL.
- [x] Implement `date_ideas.js` (it depends on `DATE_IDEA_CATEGORIES`, `DATE_IDEA_BUDGETS` read at call time).
- [x] TEST → `0 failed`.

**Done when:** TEST passes with the new idea tests.

### Task 1.3: Plans service and weekday formatters (covers R4, R5 prefill, R11, R12, UI-5, UI-7, UI-16, UI-20 logic)

**Files**
- Create: `src/services/date_plans.js`
- Modify: `src/utils/vi_format.js` (add three functions before the exports at `:71-76` and export them)
- Test: `tests/unit/services/test_date_plans.js`, `tests/unit/utils/test_vi_format.js` (append)
- Modify: `tests/run_tests.js` (register after `date_ideas.js`)

**Interfaces**
- `vi_format.js`: `formatWeekdayShort(value) -> "CN" | "T2" … "T7"`; `formatWeekdayLong(value) -> "Chủ nhật" | "Thứ Hai" | "Thứ Ba" | "Thứ Tư" | "Thứ Năm" | "Thứ Sáu" | "Thứ Bảy"`; `formatMonthShort(value) -> "Th 12"`. They use the file's existing `toDate`, so `"YYYY-MM-DD"` is read as a local date.
- `date_plans.js` (pure; consumes `formatLocalDate` from `src/utils/local_date.js`):
  - `PLAN_STATUSES = ["planned", "done", "cancelled"]`, `PLAN_LIMITS = { title: 80, checklistItems: 10, checklistText: 60, budget: 60, notes: 500, placeName: 120 }`
  - `normalizePlanFields(fields) -> {title, date, time, placeId, placeName, checklist, budget, notes, ideaId, ideaTitle}`: trims and clamps to `PLAN_LIMITS`. `date` must match `^\d{4}-\d{2}-\d{2}$` and be a real calendar day, otherwise `""`; `time` must match `^([01]\d|2[0-3]):[0-5]\d$`, otherwise `""`. Checklist items are trimmed; empty ones are dropped; at most 10; `done` is a strict boolean.
  - `missingPlanFields(fields) -> Array<"title" | "date">` (after normalizing).
  - `createDatePlan(fields, ctx: {id, now}) -> plan`: `status: "planned"`, `memoryId: ""`, `createdAt = updatedAt = now`; throws `Error("missing:" + list.join(","))`.
  - `updateDatePlan(plans, id, fields, now) -> plans`: replaces `title, date, time, placeId, placeName, checklist, budget, notes`; keeps `id, status, ideaId, ideaTitle, memoryId, createdAt`; throws like create.
  - `canChangePlanStatus(from, to) -> boolean`: only planned→done, planned→cancelled, done→planned, cancelled→planned.
  - `setDatePlanStatus(plans, id, status, now) -> plans`: the same status returns an unchanged copy; a disallowed change throws `Error("transition")`.
  - `toggleChecklistItem(plans, id, index, now)`, `linkPlanMemory(plans, id, memoryId, now)`, `removeDatePlan(plans, id)` → plans.
  - `planBucket(plan, todayIso) -> "upcoming" | "overdue" | "done" | "cancelled"`.
  - `upcomingDatePlans(plans, todayIso)`: planned with `date >= todayIso`; sorted by date ascending, then time ascending with `""` first, then `createdAt` ascending.
  - `pastDatePlans(plans, todayIso)`: done, cancelled and overdue; sorted by date descending, then time descending, then `createdAt` descending.
  - `overduePlanCount(plans, todayIso) -> number`; `groupPlansByMonth(sortedPlans) -> [{month: "YYYY-MM", plans}]`, keeping order.
  - `daysUntil(dateIso, todayIso) -> integer`: from `Date.UTC(y, m - 1, d)` day numbers of the two Y-M-D strings (no `new Date(iso)` parsing).
  - `relativeDayLabel(dateIso, todayIso) -> "Hôm nay" | "Ngày mai" | "Còn N ngày" (2 ≤ N ≤ 30) | ""`.
  - `nextHomeDatePlan(plans, now: Date) -> plan | null`: `todayIso = formatLocalDate(now)`. Candidates are planned plans with `date >= todayIso` AND (`date === todayIso` OR `start - now.getTime() <= 24 * 3600 * 1000`), where `start = new Date(y, m - 1, d, hh || 0, mm || 0).getTime()`. Returns the first candidate in `upcomingDatePlans` order.
  - `planChecklistProgress(plan) -> {done, total}`.
  - `planMenuActions(plan, todayIso, where: "card" | "detail") -> string[]` of `"edit" | "cancel" | "reopen" | "delete"`. Card: upcoming → `edit, cancel, delete`; overdue → `edit, delete`; done or cancelled → `edit, reopen, delete`. Detail: upcoming or overdue → `cancel, delete`; done → `reopen, delete`; cancelled → `edit, delete` (spec §4.2, §4.4, §4.8).
  - `planPrefillFromIdea(idea) -> {title, notes, placeId, ideaId, ideaTitle}` (`notes ← idea.note`).
  - `planPrefillFromPlace(place) -> {title: ("Hẹn ở " + name) clamped to 80, placeId, placeName}`.
  - `momentPrefillFromPlan(plan, places) -> {title, date: plan.date + "T" + (plan.time || "12:00"), location, placeId, story}`. If the place exists, `location` is its name and `placeId` its id; if it was deleted, `location` is the stored `placeName` and `placeId` is `""`; with no place, both are `""`. `story` comes from `notes`.
  - `resolvePlanPlace(plan, places) -> null | {place, deleted: false, name} | {place: null, deleted: true, name: plan.placeName}`. Never throws for `places` that is `undefined` or `null`.
  - `resolvePlanMemory(plan, memories) -> memory | null`.

**Steps**
- [x] Write the `vi_format` tests: `formatWeekdayShort("2026-12-14") === "T2"`, `("2026-12-19") === "T7"`, `("2026-12-20") === "CN"`; `formatWeekdayLong("2026-12-19") === "Thứ Bảy"`, `("2026-12-20") === "Chủ nhật"`; `formatMonthShort("2026-12-19") === "Th 12"`, `("2027-01-01") === "Th 1"`.
- [x] Write the plan tests:
  - normalization (invalid date `2026-02-30` → `""`, time `24:00` → `""`, 12 checklist items → 10, empty items dropped, long text clamped) and `missingPlanFields`;
  - create and update keep the right fields;
  - the status transition table (4 allowed; done→cancelled and cancelled→done throw; same status is a no-op);
  - checklist toggle, memory link, remove;
  - buckets and sorting with `todayIso = "2026-12-19"` and plans on 12-18 planned, 12-19 no time, 12-19 09:00, 12-19 23:30, 12-20, 2027-01-02, 12-10 done, 12-12 cancelled. Upcoming order is 12-19 "", 09:00, 23:30, 12-20, 2027-01-02; past order is 12-18, 12-12, 12-10; `overduePlanCount` is 1; `groupPlansByMonth` gives months `["2026-12", "2027-01"]` with 4 and 1 plans;
  - UI-5 local day: with `now = new Date(2026, 11, 19, 23, 45)`, the 12-19 23:30 plan is `upcoming` and its label is "Hôm nay"; with `now = new Date(2026, 11, 20, 0, 5)` it is `overdue`;
  - `relativeDayLabel` for 0, 1, 2, 30, 31 and -1 days, and across a year (`"2027-01-01"` from `"2026-12-31"` → "Ngày mai");
  - `nextHomeDatePlan` with `now = new Date(2026, 11, 19, 18, 0)`: a plan today at 09:00 is shown; tomorrow 17:00 alone is shown; tomorrow 19:00 alone → `null`; tomorrow with no time → shown; done and cancelled are ignored; two candidates → the earliest;
  - `planMenuActions` for each bucket and both places;
  - prefills (idea; a place with an 85-character name is clamped to 80; Moment with and without time, existing, deleted and no place);
  - `resolvePlanPlace` and `resolvePlanMemory` with `undefined` lists and deleted targets.
- [x] TEST → expect FAIL.
- [x] Implement the three formatters and `date_plans.js`.
- [x] TEST → `0 failed`.

**Done when:** TEST passes, including the 23:30 local-day test.

### Task 1.4: Local store, load scripts, precache, version 7.2 (covers R6 local part, R8, R10)

**Files**
- Create: `src/adapters/dates_store.js`
- Test: `tests/unit/adapters/test_dates_store.js`
- Modify: `tests/run_tests.js` (store after `src/adapters/outbox_store.js`; test after the plan tests)
- Modify: `index.html:503-505` (add `<script src="src/services/date_ideas_seed.js?v=7.1">`, `date_ideas.js`, `date_plans.js` after `undo_queue.js`, and `src/adapters/dates_store.js` after `outbox_store.js`)
- Modify: `sw.js:8-53` (`SHELL_FILES`: the same four paths)

**Interfaces**
- `DATES_STORAGE_KEYS = { plans: "journey_date_plans_v1", ideas: "journey_date_ideas_v1", deletedPlans: "journey_deleted_date_plan_ids", deletedIdeas: "journey_deleted_date_idea_ids" }`
- `createDatesStore(storage) -> { loadPlans(): {items, error}, savePlans(items): boolean, loadIdeas(): {items, error}, saveIdeas(items): boolean, loadDeletedIds(kind: "plan" | "idea"): string[], saveDeletedIds(kind, ids): boolean }`
  - `storage` is any object with `getItem`/`setItem` (the browser passes `window.localStorage`). `null` (or a storage that throws on access) falls back to an in-memory map.
  - A missing key gives `{items: [], error: false}`. A JSON array keeps only plain objects with a non-empty `id` (`syncState` is kept). Invalid JSON or a non-array gives `{items: [], error: true}` and remembers the raw string. The next save of that key first writes the raw string to `<key>_unreadable`, but only if that backup key is empty.
  - A save that throws (quota) returns `false`.

**Steps**
- [x] Write the tests with a fake storage `{ data: {}, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } }` and a variant whose `setItem` throws. Cover: missing key; round trip of plans and ideas with `syncState`; entries without an id are filtered; a non-array gives `error: true`; corrupt JSON → backup on the next save, and a second corrupt cycle does not overwrite the first backup; a throwing `setItem` → `false`; deleted ids round trip and dedupe; `createDatesStore(null)` works in memory.
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.
- [x] Add the four `<script>` tags (with `?v=7.1`) and the four `SHELL_FILES` entries; then run `sh scripts/bump_version.sh 7.2`.
- [x] TEST → `0 failed` (the existing precache and single-version tests at `tests/unit/ui/test_static_assets.js:25-35, 54-58` cover the new tags).

**Browser check** (not a step, never ticked; BC rule 8):
- No console error at load; `DATE_IDEA_SEED.length === 36` and `typeof createDatesStore === "function"` in the console; EFS.

**Done when:** TEST passes, `grep -c '?v=7.2' index.html` equals the number of versioned tags, and `grep -c 'CACHE_VERSION = "7.2"' sw.js` prints `1`. The Browser check is reported per BC rule 8 (its results, or Not verified).

---

## Milestone 2: Hẹn hò tab and ideas bank
Difficulty: routine

Ends with: the couple sees a 4th tab "Hẹn hò". Ý tưởng works fully (filters, star, hide/restore, copy, add/edit/delete, random pick). Sắp tới and Đã qua show their empty states, without plan buttons; those arrive in M3. Guests see no Hẹn hò.

### Task 2.1: Navigation shell — icons, routes, 4th tab, view markup, FAB hook, guest gating (covers UI-1, UI-2, UI-3 routes, UI-4 hook, UI-25 tabs, R9)

**Files**
- Modify: `src/ui/icons.js:11-37` (`GLYPHS`); Test: `tests/unit/ui/test_icons.js:3-5` (`REQUIRED_ICONS` += `calendar`, `star`, `shuffle`, `x-circle`, `coin`)
- Modify: `src/ui/route.js:8-24` (`parseRoute`, `buildHash`); Test: `tests/unit/ui/test_route.js` (append)
- Modify: `index.html:485-489` (tab bar), `index.html:123-140` (insert `#view-dates` after `#view-be`)
- Modify: `src/styles/shell.css:85-106` (`.tab`, `.tab__label`, add rules)
- Modify: `app.js:55` (`VIEW_NAMES`), `app.js:358-363` (`initDOM` views), `app.js:2023-2053` (`applyView`), `app.js:1881-1891` (popstate and initial route in `initPlaces`), `app.js:581-600` (`applyAuthMode`)
- Modify: `src/ui/app_shell.js:9` (`VIEW_NAMES`), `:38-59` (`bindFab`)
- Test: `tests/unit/ui/test_static_assets.js:289-293` (count 3 → 4) and new static tests

**Interfaces**
- Glyphs (24 px grid, 1.75 stroke; the paths come from spec §6; `shuffle` = two crossing arrows with arrowheads on the right, e.g. `<path d="M4 7h3c4 0 6 10 10 10h3M4 17h3c1.6 0 2.8-1.6 4-3.5M14 9.5C15.2 8 16.4 7 17 7h3M17 4l3 3-3 3M17 14l3 3-3 3"/>`).
- `parseRoute(hash)`: the existing results stay byte-identical (the existing tests compare whole objects). New: `#dates` → `{view: "dates", placesFilter: "unvisited", datesTab: "upcoming", ideaCategory: "all"}`; `#dates/ideas` → `datesTab: "ideas"`; `#dates/ideas/<slug>` → `ideaCategory: slug` when slug is one of `an-uong, ngoai-troi, o-nha, sang-tao, dac-biet, yeu-thich`, otherwise `"all"`; `#dates/past` → `datesTab: "past"`; any other `#dates/…` → upcoming.
- `buildHash({view: "dates", datesTab, ideaCategory})` → `#dates` | `#dates/ideas` | `#dates/ideas/<slug>` (only when the slug is valid and not `"all"`) | `#dates/past`.
- Controller hooks consumed by `app.js` and `app_shell.js` (the controller arrives in Task 2.3; every call is guarded with `if (this.dates)` or `app.dates &&`): `setRoute(route)` (state only, no render), `applyRoute(route)` (sets the category, then `selectTab(route.datesTab, {push: false, force: true})`), `routeState() -> {datesTab, ideaCategory}`, `show()`, `selectTab(tab, {push = true, force = false})`, `lock()`, `refresh()`, `fabAction() -> {label, run} | null`. Event `journey:datestab` (`detail: {tab}`) is dispatched on `document` when the segment changes.

**Steps**
- [x] Add the 5 glyphs and extend `REQUIRED_ICONS`; TEST → `0 failed`.
- [x] Write the route tests: round-trip `#dates`, `#dates/ideas`, `#dates/past`, `#dates/ideas/an-uong`; for each `DATE_IDEA_CATEGORIES` id plus `yeu-thich`, `parseRoute("#dates/ideas/" + id).ideaCategory === id`; `#dates/ideas/xyz` → `"all"`; `#dates/xyz` → upcoming; `buildHash` with `ideaCategory: "all"` → `#dates/ideas`. TEST → expect FAIL; implement; TEST → `0 failed`.
- [x] Tab bar (`index.html:485-489`), order Khoảnh khắc · Nơi muốn đến · Hẹn hò · Bé:
  - The Places button gets `aria-label="Nơi muốn đến"`, and its label becomes `<span class="tab__label tab__label--long">Nơi muốn đến</span><span class="tab__label tab__label--short" aria-hidden="true">Nơi đến</span>`.
  - Insert `<button type="button" class="tab couple-only" data-view="dates">` with the inline calendar SVG (same attributes as the other tab icons): `<rect x="4" y="5" width="16" height="15" rx="3"/><path class="tab__icon-detail" d="M4 10h16M9 3v4M15 3v4"/>`, then `<span class="tab__label">Hẹn hò</span>`.
- [x] Insert `#view-dates` after `#view-be` (`index.html:140`), with this structure and these ids:
  ```html
  <div id="view-dates" class="app-view" role="region" aria-label="Trang hẹn hò" hidden>
    <section id="dates" aria-label="Hẹn hò">
      <h2 class="large-title page dates__title">Hẹn hò</h2>
      <div class="page">
        <div class="segmented segmented--full" role="tablist" aria-label="Phần hẹn hò">
          <button type="button" class="segmented__option" role="tab" id="tab-dates-upcoming" data-dates-tab="upcoming" aria-controls="dates-panel-upcoming" aria-selected="true">Sắp tới <span id="count-dates-upcoming">0</span></button>
          <button type="button" class="segmented__option" role="tab" id="tab-dates-ideas" data-dates-tab="ideas" aria-controls="dates-panel-ideas" aria-selected="false">Ý tưởng</button>
          <button type="button" class="segmented__option" role="tab" id="tab-dates-past" data-dates-tab="past" aria-controls="dates-panel-past" aria-selected="false">Đã qua <span id="count-dates-past">0</span></button>
        </div>
      </div>
      <div id="dates-panel-upcoming" class="dates-panel page" role="tabpanel" aria-labelledby="tab-dates-upcoming"></div>
      <div id="dates-panel-ideas" class="dates-panel" role="tabpanel" aria-labelledby="tab-dates-ideas" hidden>
        <div class="chips page" id="idea-category-chips" role="group" aria-label="Nhóm ý tưởng"></div>
        <div class="chips page dates-budget" id="idea-budget-chips" role="group" aria-label="Chi phí"></div>
        <div class="page dates-random">
          <button type="button" class="btn btn--primary btn--lg btn--block" id="idea-random-btn"><!-- shuffle svg, aria-hidden -->Bốc ý tưởng</button>
          <p class="t-meta muted" id="idea-count" aria-live="polite"></p>
          <p class="t-meta" id="idea-random-empty" role="status" hidden>Không có ý tưởng nào hợp bộ lọc. Đổi nhóm hoặc chi phí nhé.</p>
        </div>
        <div class="dates-list page" id="ideas-list"></div>
      </div>
      <div id="dates-panel-past" class="dates-panel page" role="tabpanel" aria-labelledby="tab-dates-past" hidden></div>
    </section>
  </div>
  ```
- [x] In `shell.css`, add: `.tab__label { white-space: nowrap; }`; `.tab__label--short { display: none; }`; `.tab[aria-current="page"] .tab__icon-detail { stroke: var(--c-primary-soft); }`; and `@media (max-width: 389px) { .tab-bar { padding: var(--s-1); gap: 2px; } .tab__label { font-size: 0.6875rem; } .tab__label--long { display: none; } .tab__label--short { display: inline; } }`. Do not change `--tabbar-h` or `--bottom-nav-height`.
- [x] `app.js`:
  - `VIEW_NAMES` gets `"dates"`.
  - `initDOM` gets `this.viewDates = document.getElementById("view-dates")`.
  - `applyView`:
    - The guest gate becomes `if ((viewName === "be" || viewName === "dates") && !this.isAuthenticated) { this.openAuthModal(); viewName = "moments"; }`.
    - The `views` map gets `dates: this.viewDates`.
    - When `viewName === "dates" && this.dates`, call `this.dates.show()` next to the places/be render calls.
    - The `journey:viewchange` detail gets `datesTab: this.dates ? this.dates.routeState().datesTab : "upcoming"`.
    - The pushed hash uses `buildHash(Object.assign({ view: viewName, placesFilter: this.placesFilter }, viewName === "dates" && this.dates ? this.dates.routeState() : {}))`.
  - On popstate (after `consumeBack`): if `route.view === "dates" && this.dates && this.currentView === "dates"`, call `this.dates.applyRoute(route)` and return. Otherwise, when `route.view === "dates" && this.dates`, call `this.dates.setRoute(route)` before `switchView`. The initial route does the same before its `switchView`.
  - `applyAuthMode` guest branch: `if (this.dates) this.dates.lock(); if (this.currentView === "dates") this.switchView("moments");`. When `hasInitialRender` is set: `if (this.dates) this.dates.refresh();`.
- [x] `app_shell.js`: `VIEW_NAMES` gets `"dates"`. In `bindFab`:
  - The click handler gets a dates branch: `else if (this.doc.body.classList.contains("view-dates")) { const action = app.dates && app.dates.fabAction(); if (action) action.run(); }`.
  - A helper `updateFab(view)`: for `"dates"` it reads `fabAction()`, sets `fab.hidden = !action`, and sets `aria-label` from `action.label`; other views keep today's rule (`app_shell.js:49-50`).
  - Call it on `journey:viewchange` and on `journey:datestab` (the latter only while the body has `view-dates`).
- [x] Static tests:
  - Change the count at `test_static_assets.js:292` from 3 to 4.
  - New: the tab bar's `data-view` order is `moments, places, dates, be`; the `dates` and `be` buttons carry `couple-only`; the places button has `aria-label="Nơi muốn đến"` and both label spans.
  - New: `shell.css` contains `.tab__label--short { display: none; }`, a `max-width: 389px` block that shows `.tab__label--short`, and `white-space: nowrap` on `.tab__label`.
  - New: `index.html` has `id="view-dates"` with `role="tablist"` and three `data-dates-tab` buttons.
  - New: `app_shell.js` `VIEW_NAMES` includes `"dates"`, and `app.js` `VIEW_NAMES` includes `"dates"`.
- [x] TEST → `0 failed`.

**Browser check** (not a step, never ticked; BC rule 8):
- Guest: 2 tabs visible; `location.hash = "#dates/ideas"` then reload → the unlock sheet opens, Moments is shown, and `#view-dates` is `hidden`.
- Couple: 4 tabs in order; tapping Hẹn hò shows the title and the segmented control, and the tab has `aria-current="page"`.
- At 320, 360, 375, 390 and 430 px wide: for every `.tab__label` that is displayed, `scrollWidth <= clientWidth`; every `.tab` rect is ≥ 44 × 44; below 390 px the Places tab shows "Nơi đến" and `tab.getAttribute("aria-label") === "Nơi muốn đến"`; NHS. If a label clips at 320 px, log a Deviation; do not add an ellipsis or invent a label.
- EFS.

**Done when:** TEST passes. The Browser check is reported per BC rule 8.

### Task 2.2: Hẹn hò styles and idea templates (covers UI-10, UI-12 markup, UI-22, UI-23, UI-24 CSS, UI-26, UI-27 ideas, UI-28, R9)

**Files**
- Create: `src/styles/dates.css`, `src/ui/date_templates.js`
- Test: `tests/unit/ui/test_date_templates.js`
- Modify: `index.html:33` (add `<link rel="stylesheet" href="src/styles/dates.css?v=7.2">` after `be.css`) and the script list (add `src/ui/date_templates.js?v=7.2` after `templates.js`), `sw.js` `SHELL_FILES` (both paths), `tests/run_tests.js` (template after `src/ui/templates.js`)
- Modify: `tests/unit/ui/test_static_assets.js:7-8` (`NEW_CSS` += `"src/styles/dates.css"`, so every existing stylesheet rule also checks it) and add static tests

**Interfaces** (pure; depend on `escapeHtml`, `icon`, `DATE_IDEA_CATEGORIES`, `DATE_IDEA_BUDGETS`)
- `ideaCategoryChipsHtml(selected) -> string`: chips Tất cả (`all`), the 5 categories, then Yêu thích (`yeu-thich`, star icon); each is `<button type="button" class="chip" data-idea-category="…" aria-pressed="true|false">`.
- `ideaBudgetChipsHtml(selected) -> string`: `<span class="t-meta muted dates-budget__label" aria-hidden="true">Chi phí</span>`, then chips Mọi mức (`all`) and the 3 budgets, with `data-idea-budget` and `aria-pressed`.
- `ideaCardHtml(idea: IdeaView, opts: {placeName?: string}) -> string`:
  ```
  <article class="idea-card" data-id>
    head: title (t-headline clamp-2) + star toggle (not on hidden cards)
    note: “…” (hand clamp-2), only when present
    tags (wrap): category, budget, place, "Của hai đứa" (own only)
    status: "Chưa đồng bộ", own + pending only
    actions
  ```
  - Star toggle: `<button type="button" class="icon-btn star-btn" data-action="toggle-favorite" aria-pressed="…" aria-label="Yêu thích">` with `icon("star", {filled: idea.favorite})`.
  - Tags: category `<span class="tag tag--soft">`; budget `<span class="tag tag--plain">` with the coin icon, when set; place with the pin icon, when `opts.placeName` is given; "Của hai đứa" as `tag--soft`, own ideas only.
  - Status: `<p class="t-meta status status--warn">` with `icon("cloud-pending", {size: 14})` + "Chưa đồng bộ", only for own ideas that are pending. There is no glyph named `cloud`; unknown names throw (`src/ui/icons.js:3, 21`); Places uses the same call (`src/ui/templates.js:187`).
  - Actions `<div class="idea-card__actions">`: normal cards have `<button type="button" class="icon-btn idea-card__more" data-action="idea-menu" aria-label="Thêm thao tác">`. Hidden cards (`idea.hidden`) have only `<button type="button" class="btn btn--secondary" data-action="restore-idea">Hiện lại</button>` (A5). M3 adds "Lên kế hoạch".
- `ideasEmptyHtml(kind: "filter" | "favorites" | "all-hidden") -> string`: wording from spec §4.3. Buttons `data-action="reset-filters"` "Xem tất cả" and `data-action="add-idea"` "Thêm ý tưởng" for `filter`; `data-action="unhide-all"` "Hiện lại tất cả" for `all-hidden`. The calendar art is 64 px, `aria-hidden`.
- `hiddenIdeasToggleHtml(count, expanded) -> string`: `<button type="button" class="btn btn--text dates-hidden__toggle" data-action="toggle-hidden" aria-expanded="…">Đã ẩn N ý tưởng · Xem</button>` (expanded: "· Đóng").
- `plansEmptyHtml(kind: "upcoming" | "past") -> string`: spec §4.2/§4.4 wording. `upcoming` has a text button `data-action="show-ideas"` "Xem ý tưởng" (M3 adds the primary "Lên kế hoạch").
- `datesErrorHtml(kind: "plans" | "ideas") -> string`: "Không tải được buổi hẹn. Thử lại nhé." / "Không tải được ý tưởng. Thử lại nhé." + `<button type="button" class="btn btn--secondary" data-action="retry-<kind>">Thử lại</button>`.
- `selectOptionsHtml(items: Array<{value, label}>, selected) -> string` (escaped `<option>`s).
- `placeOptionsHtml(places, selectedId, missingName) -> string`: `<option value="">Chưa chọn</option>`; then, when `missingName` is given, `<option value="__missing__" disabled selected>NAME (đã xóa khỏi Nơi muốn đến)</option>`; then unvisited places, then visited places.
- `ideaMetaText(idea) -> string` (plain text, e.g. "Ngoài trời · Tiết kiệm"; the budget part only when set).

**Steps**
- [x] Write the template tests:
  - Escaping: an idea whose title, note and place name are `<img src=x onerror=alert(1)>` and `"&'` renders no `<img`, contains `&lt;img`, and `&quot;` appears in the attributes; `placeOptionsHtml` escapes place names and the missing name.
  - Behaviour: the star has `aria-pressed` and a filled path when it is a favourite; "Của hai đứa" appears only on own ideas; pending appears only on own ideas; a hidden card has "Hiện lại" and no star or `idea-menu`.
  - Chips: chips are single-choice markup with exactly one `aria-pressed="true"`.
  - Empty and error: empty and error wording matches spec §4.3; `datesErrorHtml("plans")` text.
  - Markup hygiene: no `on[a-z]+=` and no emoji (`/\p{Extended_Pictographic}/u`) in any output.
- [x] TEST → expect FAIL; implement `date_templates.js`; TEST → `0 failed`.
- [x] Write `dates.css` (tokens only):
  - `.dates__title` same padding as `.places__title`; `.segmented__option [id^="count-dates"]` like `places.css:6`.
  - `.dates-budget` with its muted label.
  - `.dates-random` gap; `.dates-list { display: flex; flex-direction: column; gap: var(--s-4); padding-block: var(--s-3) var(--s-8); }`.
  - `.idea-card` with the same box as `.place` (`places.css:19-29`): `border: 1.5px solid var(--c-card-edge)`, `border-radius: var(--r-lg)`, `background: var(--c-surface)`, `box-shadow: var(--e-card)`, padding `--s-4`, gap `--s-2`, `content-visibility: auto; contain-intrinsic-size: auto 160px`.
  - `.star-btn[aria-pressed="true"] { color: var(--c-primary); }`.
  - `.tag` (24 px tall, `--r-pill`, `--t-meta`), `.tag--soft` (`--c-primary-soft` / `--c-primary-strong`), `.tag--plain` (`--c-sunken` / `--c-muted`).
  - `.idea-card__actions .btn` 40 px tall with a 44 px hit area as at `places.css:53-54`; `.idea-card__more { margin-inline-start: auto; }`.
  - `.dates-hidden` section heading.
  - `.idea-pick__idea.is-revealing { animation: idea-reveal var(--m-base) var(--ease-out); }` with `@keyframes idea-reveal { from { opacity: 0; transform: scale(0.96); } }`, and a `@media (prefers-reduced-motion: reduce)` block that sets `animation: none` on it.
  - All `:hover` rules inside `@media (hover: hover)`. No `infinite`, no `backdrop-filter`, no gradient, no colour literal.
- [x] Static tests:
  - UI-22: for each declaration block body (text between `{` and `}`) in `dates.css`, no `/#[0-9a-fA-F]{3,8}\b/`, no `/rgba?\(|hsla?\(/`, and no `/--c-[a-z-]+\s*:/` definition.
  - UI-23: the `.idea-card` rule has the four box declarations above.
  - UI-26: a reduced-motion block in `dates.css` sets `animation: none` for `.idea-pick__idea`.
  - UI-27: `date_templates.js` has no `/\son[a-z]+\s*=/`.
  - UI-28: `date_templates.js` and `index.html` contain none of `Xoá`, `Huỷ`, `Hoàn thành`, `Thêm kế hoạch`.
  - Extend the emoji-in-button test sources (`test_static_assets.js:362-370`) with `src/ui/date_templates.js`.
- [x] Add the CSS link, script tag and `SHELL_FILES` entries; TEST → `0 failed`.

**Done when:** TEST passes; `NEW_CSS` contains `dates.css` and every existing stylesheet test passes on it.

### Task 2.3: DatesController — data, segments, ideas list (covers R2, UI-3 segments, UI-9 ideas, UI-10, UI-11 shown, UI-12)

**Files**
- Create: `src/ui/dates_controller.js`
- Test: `tests/unit/ui/test_dates_controller.js`
- Modify: `app.js:184-185` (constructor: call `this.initDates()` between `this.initPhotoUpload()` and `this.initPlaces()`, because `initPlaces` performs the initial `switchView` at `app.js:1889-1891`), and add the method `initDates()` next to `initPlaces`
- Modify: `index.html` (script `src/ui/dates_controller.js?v=7.2` after `src/ui/action_menu.js`), `sw.js` `SHELL_FILES`, `tests/run_tests.js` (controller last in `SOURCE_FILES`; its test after `test_date_templates.js`)

**Interfaces**
- `new DatesController({app, store, now?, random?, doc?})`. The constructor touches no DOM. `this.doc = "doc" in deps ? deps.doc : (typeof document !== "undefined" ? document : null)`, so an explicit `doc: null` stays `null`. Its fields: `app` and `store` (the constructor arguments, as given), `route = {datesTab: "upcoming", ideaCategory: "all"}`, `ideaBudget = "all"`, `plans`, `ideaRecords`, `plansError`, `ideasError`, `deletedIds = {plan: [], idea: []}`, `pendingDeleteIds = {plan: new Set(), idea: new Set()}`, `recentIdeaIds = []`, `hiddenExpanded = false`, `tabScroll = {}`.
- `init()`: `load()`, then `bindDom()` when `doc` is set. `load()` reads the store (`loadPlans`, `loadIdeas`, `loadDeletedIds`) and sets the `…Error` flags.
- Hooks for app and shell: `setRoute(route)`, `applyRoute(route)`, `routeState()`, `show()` (syncs the tab UI and calls `render()`), `selectTab(tab, {push = true, force = false})`, `render()`, `refresh()`, `lock()`, `fabAction()`.
  - `refresh()` returns at once when `doc` is null, and re-renders the current segment when `app.currentView === "dates"` (M3 adds the home card).
  - `lock()` empties the three panels and `#ideas-list`, sets both counts to `0`, and closes the Hẹn hò dialogs that exist (added in later tasks).
  - `fabAction()` returns `{label: "Thêm ý tưởng", run: () => this.openIdeaSheet()}` on ideas, and `null` on upcoming and past in this milestone (Task 3.2 changes this).
  - `selectTab`: returns when `tab` is already current and `force` is false. Otherwise it saves `scrollY` into `tabScroll[current]`; sets `route.datesTab = tab`; updates `aria-selected`, `tabindex` and the panels' `hidden`; renders; restores `tabScroll[tab]` with `behavior: "instant"`; dispatches `journey:datestab`; and with `push` calls `history.pushState({ view: "dates" }, "", buildHash({ view: "dates", ...routeState() }))`. Segments push history so Back returns to the previous segment (UI-3; see D7).
  - Category chip → `route.ideaCategory`, then `history.replaceState` with the new hash. Budget chip → `ideaBudget` (not in the URL; spec A5).
- Non-DOM methods:
  - `newId(prefix) -> prefix + "-" + now().getTime() + "-" + Math.floor(random() * 1e6).toString(36)`.
  - `commitIdeas(nextRecords, changedRecord) -> boolean`: `store.saveIdeas(next)`; on `false`, return `false` and leave `ideaRecords` unchanged. Otherwise assign, call `queueRecord("idea", changedRecord)` when it is given, call `refresh()`, return `true`.
  - `queueRecord(kind, record) -> Promise` and `queueDelete(kind, id) -> Promise`: resolve and do nothing in M2–M3 (the sync seam; implemented in Task 4.3).
  - `toggleFavorite(id)`, `hideSeedIdea(id)`, `unhideSeedIdea(id)`, `unhideAllSeedIdeas()`: use the service, set `syncState: "pending"` on each changed record, and commit. `unhideAllSeedIdeas` saves once and queues each changed record.
  - `ideaView() -> {list, visible, hidden}` from `buildIdeaList(DATE_IDEA_SEED, ideaRecords)`, `filterIdeaList(list, {category: route.ideaCategory, budget: ideaBudget})` and `hiddenIdeaList(list)`.
- Rendering (`renderIdeas`), following spec §4.3:
  - When `!app.isAuthenticated`, empty the panels and return.
  - On `ideasError`, render `datesErrorHtml("ideas")`.
  - Otherwise render the chips; the count line `"<n> ý tưởng"` (hidden when 0); the cards (`placeName` only when the idea's Place still exists in `app.places`); and the empty state: `all-hidden` when every list item is a hidden seed idea, `favorites` for `yeu-thich`, `filter` otherwise.
  - When there are hidden ideas, render the hidden toggle and, if expanded, the "Đã ẩn" section.
  - The Sắp tới and Đã qua panels render `plansEmptyHtml` (or `datesErrorHtml("plans")`), and the counts show `0` in this milestone.
- Delegated clicks on `#view-dates`: `toggle-favorite`, `idea-menu` (`actionMenu.open`: own → Sửa `edit`, Xóa `trash` danger; seed → Sao chép để sửa `edit`, Ẩn `eye-off`), `restore-idea`, `toggle-hidden`, `reset-filters` (category and budget → `all`), `add-idea`, `unhide-all`, `retry-ideas` / `retry-plans` (`load()` + render), `show-ideas` (`selectTab("ideas")`). Hiding shows `app.showToast("Đã ẩn ý tưởng", null, {label: "Hoàn tác", onClick: () => this.unhideSeedIdea(id)})`.
- `app.js` `initDates()`: `let storage = null; try { storage = window.localStorage; } catch (e) { storage = null; }`, then inside `try { this.dates = new DatesController({ app: this, store: createDatesStore(storage) }); this.dates.init(); } catch (e) { console.error("Không khởi tạo được Hẹn hò:", e); this.dates = null; }`, so the rest of the app always runs.

**Steps**
- [x] Write the controller tests (non-DOM):
  - `commitIdeas` saves before it queues, and a failing store returns `false`, does not queue, and keeps state.
  - `toggleFavorite` on a seed id creates one pending state record and queues it.
  - `hideSeedIdea` followed by `unhideSeedIdea` gives `hidden: false`.
  - `unhideAllSeedIdeas` queues once per changed record.
  - `setRoute(parseRoute("#dates/ideas/o-nha"))` gives `routeState()` `{datesTab: "ideas", ideaCategory: "o-nha"}`.
  - `fabAction()` on ideas is labelled "Thêm ý tưởng" (do not assert the upcoming value; it changes in Task 3.2).
  - `ideaView().visible.length === 36` on a fresh store.
- [x] TEST → expect FAIL; implement; wire `initDates`.
- [x] Static test: in the constructor slice of `app.js`, `this.initDates()` appears before `this.initPlaces()`.
- [x] TEST → `0 failed`.

**Browser check** (couple; not a step, never ticked; BC rule 8):
- Hẹn hò → Sắp tới shows "Chưa có buổi hẹn nào" and the FAB is hidden.
- Ý tưởng shows 36 cards and "36 ý tưởng"; the chips filter (Ăn uống → 8, then budget Tiết kiệm → 5).
- The star fills, and the idea moves to the top and appears under Yêu thích.
- ⋯ → Ẩn → the toast with Hoàn tác appears; "Đã ẩn 1 ý tưởng · Xem" → "Hiện lại" restores it.
- `location.hash = "#dates/ideas/an-uong"` + reload (then BC step 4 again) → Ý tưởng is selected with Ăn uống pressed.
- Tap Sắp tới then Back → Ý tưởng; Back again → the previous tab.
- Arrow keys move between the segments; NHS at 320 px; EFS.
- BC cleanup.

**Done when:** TEST passes. The Browser check is reported per BC rule 8.

### Task 2.4: Idea sheet, delete with undo, random pick sheet; version 7.3 (covers R2, R3, UI-13, UI-14, UI-21 ideas local, UI-25 sheets)

**Files**
- Modify: `index.html` (add `#idea-modal` and `#idea-pick-modal` after `#mark-visited-modal`, `index.html:255-265`)
- Modify: `src/ui/dates_controller.js`, `tests/unit/ui/test_dates_controller.js`, `src/styles/dates.css` (pick sheet centring)

**Interfaces**
- `#idea-modal` (`.sheet`): the header holds `#idea-modal-title` and the close button `#close-idea-modal-btn` (`aria-label="Đóng"`). The form `#idea-form` has `novalidate` (custom messages, like spec §4.5):
  - `#idea-title-input` (`maxlength="80" enterkeyhint="next" autocapitalize="sentences" autocomplete="off"`), with `#idea-title-error` (`.field-error`, `role="alert"`, hidden, alert icon + "Nhập tên ý tưởng để lưu.");
  - `#idea-category-select`;
  - `#idea-budget-select` with `aria-describedby="idea-budget-help"`, and `#idea-budget-help` "Tiết kiệm: dưới 200 nghìn · Vừa phải: 200–600 nghìn · Thoải mái: trên 600 nghìn (cho hai đứa)";
  - `#idea-note-input` (textarea, `rows="3" maxlength="200" enterkeyhint="done" autocomplete="off"`);
  - `#idea-place-select`;
  - submit `#save-idea-btn` "Lưu ý tưởng".
  - Labels: Tên ý tưởng, Nhóm, Chi phí, Ghi chú (không bắt buộc), Địa điểm (không bắt buộc). The controller fills the selects from the constants and `placeOptionsHtml` when the sheet opens.
- `#idea-pick-modal` (`.sheet.sheet--confirm.idea-pick`):
  - badge `.sheet__badge` with the shuffle icon;
  - `#idea-pick-idea` containing "Hôm nay hai đứa thử nhé", `#idea-pick-title` (h3 `.t-title`, `tabindex="-1"`), `#idea-pick-meta`, and `#idea-pick-note` (`.hand.clamp-2`, hidden when empty);
  - `#idea-pick-status` (`.visually-hidden`, `role="status"`);
  - a stack holding `#idea-pick-again-btn` (secondary, shuffle icon, "Bốc lại"), `#idea-pick-single` (hidden, "Chỉ có một ý tưởng hợp bộ lọc.") and `#cancel-idea-pick-btn` (text, "Để sau").
- Non-DOM methods:
  - `saveIdeaFields(fields, editingId) -> record | null`: `null` when the trimmed title is empty (nothing saved); otherwise create (`newId("idea")`) or update, mark it pending, `commitIdeas`; returns the record, or `null` when the commit failed.
  - `removeIdeaLocally(id) -> kept | null`: removes the own idea from `ideaRecords`, saves, adds the id to `pendingDeleteIds.idea`, and returns the removed record (`null` when absent).
  - `deleteIdeaWithUndo(id) -> kept | null`: calls `removeIdeaLocally(id)`. When it returns a record, it calls `this.app.undo.schedule("date_idea:" + id, () => this.commitIdeaDelete(id))` and returns that record. When it returns `null`, nothing is scheduled. The DOM delete flow and the tests both go through this method, so the tests schedule the commit exactly as the app does.
  - `commitIdeaDelete(id)`: deletes the id from `pendingDeleteIds.idea`; removes the record if it is still present; adds the id to `deletedIds.idea` (`store.saveDeletedIds`); calls `queueDelete("idea", id)`.
  - `undoIdeaDelete(id, kept) -> boolean`, in this order (review PR-09):
    1. `if (!this.app.undo.cancel("date_idea:" + id)) return false;`. This is the first line of `undoMemoryDelete` (`app.js:1572`) and `undoPlaceDelete` (`app.js:2801`). `UndoQueue.cancel` is the only call that stops the scheduled commit (`src/services/undo_queue.js:31-38`). Without it, the commit still runs 5 s after the undo: it removes the restored idea again, writes a tombstone and, in M4, queues a delete for the other phone. When `cancel` returns `false` (the commit already ran, or nothing was scheduled), nothing is restored.
    2. Delete the id from `pendingDeleteIds.idea`.
    3. When no record with that id is present, add `kept` back and save it with `commitIdeas(next)` (no `changedRecord`, so nothing is queued; `kept` keeps its own `syncState`). `undoMemoryDelete` also persists (`app.js:1576`).
    4. Return `true`.
  - This is the `deleteMemory` / `commitMemoryDelete` / `undoMemoryDelete` pattern (`app.js:1548-1578`). The set keeps a pull during the 5 s undo window from bringing the record back (Task 4.3 `mergePulled` passes it as tombstones).
  - `nextPick(candidates) -> IdeaView | null`: uses `pickRandomIdea(candidates, recentIdeaIds, random)` and then `rememberShownIdea`.
- DOM behaviour:
  - Idea sheet: open in add mode (title "Ý tưởng mới"; category defaults to the current category filter, or `an-uong` when the filter is `all`/`yeu-thich`), in edit mode ("Sửa ý tưởng"), or as a copy (add mode prefilled with `seedIdeaCopyFields`).
  - Validation: shows the error, focuses the field, and keeps the input.
  - Save: the button gets `aria-busy="true"` and "Đang lưu…"; on success the sheet closes and the toast "Đã lưu ý tưởng" shows; a failed save resets the button, shows "Chưa lưu được. Thử lại nhé." and keeps the sheet open.
  - `dialog.beforeClose` compares a snapshot of the form and asks `confirmSheet({title: "Bỏ nội dung đang nhập?", confirmLabel: "Bỏ", cancelLabel: "Viết tiếp", danger: true})`. The close button goes through `window.appShell.requestClose`.
  - Delete own idea: `confirmSheet({title: "Xóa ý tưởng này?", confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"})`, then `const kept = this.deleteIdeaWithUndo(id)`, and when `kept` is not `null`, the toast "Đã xóa" with Hoàn tác → `this.undoIdeaDelete(id, kept)` (the `deleteMemory` pattern, `app.js:1530-1578`).
  - Random:
    - "Bốc ý tưởng" takes the visible candidates. Zero → show `#idea-random-empty` and open no sheet.
    - Otherwise fill the sheet; add `is-revealing` to `#idea-pick-idea` (remove it on `animationend`); set the status text "Ý tưởng: <tên>"; with one candidate, disable "Bốc lại" and show `#idea-pick-single`; `showModal()` if the sheet is not open; focus `#idea-pick-title`.
    - "Bốc lại" repeats the pick.
    - Any input change hides `#idea-random-empty`.
  - `lock()` closes both dialogs.

**Steps**
- [x] Write the tests:
  - `saveIdeaFields` with an empty title returns `null` and calls no save; a create returns a pending own idea that is queued; an edit keeps `createdAt`.
  - The delete tests use the stub `undo: new UndoQueue(timers)` (Conventions › Controller tests), a stored own idea, and a spy that replaces `queueDelete` on the instance and records its calls.
  - Delete then commit: `deleteIdeaWithUndo(id)` returns the idea, removes it from `ideaRecords`, and `pendingDeleteIds.idea` has the id. After `timers.advance(5000)`, the id is in `deletedIds.idea` and in `store.loadDeletedIds("idea")`, the spy was called once with `("idea", id)`, and `pendingDeleteIds.idea` no longer has the id.
  - PR-09, undo then wait: in a fresh controller, `deleteIdeaWithUndo(id)`, then `undoIdeaDelete(id, kept) === true`, then `timers.advance(6000)`. Assert three things:
    - the idea is in `ideaRecords` and in `store.loadIdeas().items`;
    - there is no tombstone: the id is in neither `deletedIds.idea` nor `store.loadDeletedIds("idea")`;
    - the `queueDelete` spy was never called.
    Also assert that `pendingDeleteIds.idea` no longer has the id.
  - Late undo: `deleteIdeaWithUndo(id)`, then `timers.advance(5000)`, then `undoIdeaDelete(id, kept) === false`, and the idea is not put back.
  - `nextPick` over 2 candidates never returns the same id twice in a row (`random: () => 0`).
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.
- [x] Static test: `#idea-modal` and `#idea-pick-modal` exist with a `.sheet__card`; `#cancel-idea-pick-btn` exists (`app_shell.js:130-131` clicks `[id^="cancel-"]` on close); the form has `novalidate`.
- [x] Run `sh scripts/bump_version.sh 7.3`; TEST → `0 failed`.

**Browser check** (couple; not a step, never ticked; BC rule 8):
- FAB on Ý tưởng ("Thêm ý tưởng") → saving with an empty name shows the message, focus stays and the input is kept → type a name → save → the card shows "Của hai đứa" and "Chưa đồng bộ".
- Edit it. Read its id from `journeyApp.dates.ideaRecords`. Delete it → tap Hoàn tác in the toast → it is back.
- PR-09: wait 6 s after Hoàn tác → the idea is still there with "Chưa đồng bộ", and `journeyApp.dates.deletedIds.idea.includes(id) === false`.
- Delete it again and wait 6 s → it is gone, and `journeyApp.dates.deletedIds.idea.includes(id) === true`.
- Open the sheet, type, swipe or Esc → "Bỏ nội dung đang nhập?".
- "Sao chép để sửa" on a seed idea opens a prefilled "Ý tưởng mới", and saving leaves the seed card unchanged.
- Random: "Bốc ý tưởng" opens the pick sheet with focus on the title; "Bốc lại" changes the idea; filter to a single match → "Bốc lại" is disabled with the reason; a filter with zero matches shows the status line and no sheet; closing returns focus to "Bốc ý tưởng".
- With `prefers-reduced-motion` emulated, there is no reveal animation (`getComputedStyle(el).animationName === "none"`).
- Reload (BC cleanup first) → step 4 → the own idea is still there.
- EFS.

**Done when:** TEST passes and the version is 7.3 in `index.html` and `sw.js`. The Browser check is reported per BC rule 8.

---

## Milestone 3: Date planner, done → Moment, home card
Difficulty: routine

Ends with: plans can be created (FAB, idea card, pick sheet, Place menu), listed in Sắp tới and Đã qua, read in a detail sheet, ticked, cancelled, reopened, deleted with undo, and finished into a linked Moment. The home card shows a date in the next 24 h. Everything is local, with the "Chưa đồng bộ" mark.

### Task 3.1: Plan templates and styles (covers UI-6, UI-8 markup, UI-23, UI-24, UI-26, UI-27 plans)

**Files**
- Modify: `src/ui/date_templates.js`, `src/styles/dates.css`, `tests/unit/ui/test_date_templates.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces** (pure; also depend on `formatWeekdayShort/Long`, `formatMonthShort`, `formatDateVi`, `relativeDayLabel`, `planBucket`, `planChecklistProgress`)
- `dateStubHtml(dateIso, variant: "next" | "soft" | "past") -> <span class="date-stub date-stub--<variant>" aria-hidden="true"><span class="date-stub__wd">T7</span><span class="date-stub__day">19</span><span class="date-stub__month">Th 12</span></span>`
- `datePlanCardHtml(plan, opts: {todayIso, variant: "next" | "upcoming" | "past", place: {name, deleted} | null, memoryId: string}) -> string`. `opts.memoryId` is the id of a Moment that still exists, or `""`. The template trusts it and never reads `plan.memoryId`; the controller computes it with `linkedMemoryId(plan)` (Task 3.3). The same holds for `planDetailActionsHtml`. Structure:
  ```
  <article class="date-card [date-card--next|date-card--past]" data-id>
    <button type="button" class="date-card__open" data-action="open-plan" aria-label="<title>, <weekday long> <dd/MM/yyyy>[ <HH:MM>]">
      stub (next → "next", upcoming → "soft", past → "past")
      <span class="date-card__text">
        title (span, t-headline clamp-2)
        meta: clock + time, " · ", pin + place name (place-deleted → class "muted"); whole line omitted when neither
        status line
      </span>
    </button>
    actions row (outside the open button)
  </article>
  ```
  - Status line, upcoming: relative pill `<span class="date-pill">`, checklist "✓ n/m đã chuẩn bị" with the check icon (only when there are items), pending "Chưa đồng bộ" with `icon("cloud-pending", {size: 14})` (not `cloud`, which does not exist). Past: done → `status status--success` check "Đã xong"; cancelled → `status date-status--cancelled` x-circle "Đã hủy"; overdue → `status status--warn` alert "Chưa đánh dấu"; plus pending.
  - Actions row `<div class="date-card__actions">`:
    - upcoming: `btn btn--soft` `data-action="plan-done"` (check icon, "Đã xong") + `icon-btn` `data-action="plan-menu"` `aria-label="Thêm thao tác"`;
    - overdue: "Đã xong" (soft), `btn btn--text` `data-action="plan-cancel"` "Hủy buổi hẹn", plan-menu;
    - done: `btn btn--text` `data-action="view-memory"` `data-memory-id` "Xem khoảnh khắc ›" when `opts.memoryId`, else `data-action="save-memory"` "Lưu thành khoảnh khắc"; plus plan-menu;
    - cancelled: plan-menu only.
- `datePlanSkeletonHtml()` (a box with a 64 px stub block and two bars, `aria-hidden`), `overdueNoticeHtml(count) -> <button type="button" class="date-overdue" data-action="show-past">` with the alert icon and "N buổi hẹn chưa đánh dấu · Xem ›".
- `planStatusHtml(plan, todayIso)`: the relative pill for upcoming (nothing when the label is `""`), otherwise the past status as above.
- `planDetailBodyHtml(plan, opts: {place: {name, deleted, mapsUrl} | null}) -> string`, sections in order, each rendered only when it has data:
  - place row: an existing place is `<button type="button" class="date-detail__place" data-action="open-place">` with the pin, name and chevron, followed by `<a class="btn btn--soft" href=… target="_blank" rel="noopener noreferrer">` with the navigation icon and "Chỉ đường" when `safeUrl(mapsUrl)`; a deleted place is muted plain text;
  - budget: coin + "Ngân sách: …";
  - checklist: "Cần chuẩn bị" + "n/m", then rows `<label class="checklist__row"><input type="checkbox" data-check-index="i" [checked]><span>text</span></label>`;
  - notes: "Ghi chú" + text with `white-space: pre-line`.
- `planDetailActionsHtml(plan, opts: {todayIso, memoryId}) -> string`: planned (upcoming or overdue) → primary `plan-done` "Đã xong", secondary `data-action="plan-edit"` "Sửa", plan-menu. Done → `view-memory` "Xem khoảnh khắc ›" or `save-memory` "Lưu thành khoảnh khắc", secondary "Sửa", plan-menu. Cancelled → secondary `data-action="plan-reopen"` "Mở lại", plan-menu.
- `checklistEditorRowHtml(item, index) -> <li class="checklist__row"><label class="checklist__item"><input type="checkbox" data-check-index="i" [checked]><span>text</span></label><button type="button" class="icon-btn checklist__remove" data-remove-index="i" aria-label="Bỏ: <text>">close icon</button></li>`
- `homeDatePlanCardHtml(plan, opts: {todayIso}) -> <button type="button" class="otd-row date-home-card" data-id aria-label="Buổi hẹn sắp tới: <title>, <Hôm nay|Ngày mai>[ <HH:MM>]">`, containing a soft 48 px stub with the day number only, the text block ("Buổi hẹn sắp tới" muted, the title, "Hôm nay · 17:30") and the chevron (spec §4.11).
- Changes to M2 templates: `plansEmptyHtml("upcoming")` gets a primary `data-action="new-plan"` "Lên kế hoạch" before "Xem ý tưởng". `ideaCardHtml` normal cards get `<button type="button" class="btn btn--soft" data-action="plan-from-idea">` with the calendar icon and "Lên kế hoạch", before the ⋯ button.

**Steps**
- [x] Write the template tests:
  - Escaping (UI-27): a plan whose title, place name, budget, notes and checklist item are `<img src=x onerror=alert(1)>` and `"&'` renders inert text in the card, detail body, checklist rows, `aria-label`s and the home card.
  - Card contents (UI-6): no nested buttons (the `date-card__open` slice contains one `<button`); the time and clock appear only when `time` is set; the place only when linked; the pill appears for 2–30 days and not for 31; the checklist only when it has items; pending.
  - Variants: `--next` gives the stub class `date-stub--next`.
  - Past (UI-8): done with and without `opts.memoryId`; a done plan whose `plan.memoryId` is set but whose `opts.memoryId` is `""` renders `save-memory` "Lưu thành khoảnh khắc" and no `view-memory`; cancelled has the x-circle path and "Đã hủy"; overdue has "Chưa đánh dấu", "Đã xong" and "Hủy buổi hẹn".
  - Detail: empty sections are absent; "Chỉ đường" only with a safe URL (`javascript:` → none).
  - Home card label; `ideaCardHtml` has `plan-from-idea`; `plansEmptyHtml("upcoming")` has `new-plan`; no emoji and no `on*=`.
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.
- [x] Add to `dates.css`:
  - `.date-card`: same box as `.idea-card`, padding `--s-3`, `content-visibility: auto; contain-intrinsic-size: auto 160px`.
  - `.date-card__open`: flex, stub left, text right, reset button styles, full width.
  - Press: `.date-card:has(.date-card__open:active) { transform: scale(0.98); transition: transform var(--m-fast) var(--ease-out); }` and `.date-card__open:active { transform: none; }`. In the reduced-motion block, the `:has(...)` rule gets `transform: none; border-color: var(--c-primary);`.
  - Focus: `.date-card:has(:focus-visible)` gets a 2 px `--c-focus` outline with a 2 px offset.
  - `.date-stub`: 64 px wide, `min-height: 80px`, radius `calc(var(--r-lg) - var(--s-3))`, day number Nunito 800 `1.75rem/1` with `tabular-nums`. Fills: `--next` `--c-primary`/`--c-on-primary`; `--soft` `--c-primary-soft`/`--c-primary-strong`; `--past` `--c-sunken`/`--c-muted`.
  - `.date-pill` like `.place__distance` (`places.css:40-48`); `.date-status--cancelled { color: var(--c-muted); }`.
  - `.date-overdue`: a 44 px row; the icon `--c-warn`.
  - `.date-card__actions` like `.idea-card__actions`; `.date-card.is-highlighted { animation: date-highlight 360ms var(--ease-out); }` with keyframes like `places.css:69-70`.
  - `.date-skeleton`: 104 px tall, edge, no shadow.
  - Checklist rows and `.checklist__remove`: 44 px; `.date-detail__place`: 44 px row.
  - `.date-home-card .date-stub`: 48 px, `--c-primary-soft`/`--c-primary-strong`; the home-card title is one line with an ellipsis.
  - The sticky save area `.date-modal__save`: `position: sticky; bottom: 0; background: var(--c-surface)`.
- [x] Static tests:
  - UI-23: `.date-card` has `border: 1.5px solid var(--c-card-edge)`, `box-shadow: var(--e-card)` and `border-radius: var(--r-lg)`.
  - UI-26: the reduced-motion block covers `.date-card:has(.date-card__open:active)`.
  - (The UI-28 presence test is added in Task 3.4, once every action name exists; the forbidden-variant test from Task 2.2 already covers the new templates.)
- [x] TEST → `0 failed`.

**Done when:** TEST passes with the new plan-template tests.

### Task 3.2: Plan sheet — create/edit and entry points (covers R4, R12, UI-4 plans, UI-15, UI-16, UI-21 plans local)

**Files**
- Modify: `index.html` (add `#date-modal` after `#idea-pick-modal`; add `<button type="button" class="btn btn--primary btn--block" id="idea-pick-plan-btn">Lên kế hoạch buổi hẹn</button>` as the first button in the pick sheet's stack, before `#idea-pick-again-btn`; spec §4.6 lists it as "primary, block"), `src/ui/dates_controller.js`, `app.js:2920-2927` (`openPlaceMenu`), `tests/unit/ui/test_dates_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- `#date-modal` (`.sheet.sheet--full.date-modal`, `aria-labelledby="date-modal-title"`):
  - header: `#date-modal-title`, close button `#close-date-modal-btn` (`aria-label="Đóng"`);
  - `#date-from-idea` (`.t-meta.muted`, hidden);
  - form `#date-form` with `novalidate`:
    - `#date-title-input` (`maxlength="80" enterkeyhint="next" autocapitalize="sentences" autocomplete="off"`) + `#date-title-error` ("Nhập tên buổi hẹn để lưu.");
    - a row holding `#date-day-input` (`type="date"`, no default value) + `#date-day-error` ("Chọn ngày hẹn để lưu."), and `#date-time-input` (`type="time"`, label "Giờ" with a muted "không bắt buộc") + `#date-time-clear-btn` (text button "Bỏ giờ", hidden while empty);
    - `#date-place-select` (label "Địa điểm (không bắt buộc)");
    - checklist: `#date-checklist-label` "Cần chuẩn bị" + `#date-checklist-count` "n/10", `ul#date-checklist-list.checklist`, `#date-checklist-input` (`maxlength="60" enterkeyhint="done" aria-label="Thêm việc cần chuẩn bị" placeholder="Thêm việc cần chuẩn bị"`) + `#date-checklist-add-btn` (secondary "Thêm"), and `#date-checklist-limit` "Tối đa 10 việc." (hidden);
    - `#date-budget-input` (`maxlength="60" inputmode="text" placeholder="Ví dụ: khoảng 300 nghìn"`, label "Ngân sách (không bắt buộc)");
    - `#date-notes-input` (textarea, `rows="3" maxlength="500" enterkeyhint="done" autocomplete="off"`, label "Ghi chú (không bắt buộc)");
    - `.sheet__actions.date-modal__save` with submit `#save-date-btn` "Lưu buổi hẹn".
- `openPlanSheet({edit?: plan, prefill?: object})`: the title is "Lên kế hoạch hẹn" or "Sửa buổi hẹn"; the place select comes from `placeOptionsHtml(app.places, placeId, missingName)`, where `missingName` = the stored `placeName` when editing a plan whose Place no longer exists; `#date-from-idea` shows "Từ ý tưởng: <ideaTitle>" when the prefill has `ideaId`. A snapshot is taken after filling, for `beforeClose` ("Bỏ nội dung đang nhập?" / "Bỏ" / "Viết tiếp").
- Checklist editor (form state `this.formChecklist`): Enter in the input or "Thêm" adds a trimmed non-empty item (≤ 60) and keeps focus in the input; at 10 items the input and button are disabled and the limit line shows; remove buttons and checkboxes act through `data-remove-index` / `data-check-index`.
- Non-DOM method `savePlanFields(fields, editingId) -> {record, missing}`:
  - `missing` is `missingPlanFields(fields)`; when it is non-empty, nothing is saved and `record` is `null`.
  - Otherwise create (`newId("plan")`, `ideaId`/`ideaTitle` from the prefill) or update, mark it pending, `commitPlans`.
  - `commitPlans(next, changed) -> boolean` mirrors `commitIdeas`.
- Submit:
  - Read the fields. A place select value of `""` gives no place; `"__missing__"` keeps the plan's stored `placeId`/`placeName`; otherwise use that Place's id and name from `app.places`.
  - Missing fields show their errors and focus the first invalid one (the button stays enabled).
  - Busy state (spec §7 "Save a plan: button spinner 'Đang lưu…'"), the same as the idea sheet in Task 2.4: while saving, `#save-date-btn` gets `aria-busy="true"`, is disabled, and reads "Đang lưu…". On success and on failure it goes back to "Lưu buổi hẹn", without `aria-busy`, and enabled. The reset runs in a `finally`, so a thrown error cannot leave the button stuck.
  - On success, close the sheet and run `afterPlanSaved(plan, created)`. If the current view is Hẹn hò, the target segment is `upcoming` for an upcoming plan and `past` otherwise; when the current segment differs (this includes Ý tưởng), call `selectTab` to the target. Then render; `scrollIntoView({block: "center"})` the card; add `is-highlighted` and remove it after 360 ms (a local constant `HIGHLIGHT_MS = 360`, because `app.js` constants are not visible to the controller in tests); call `app.celebrate({reason: "save", origin: card})` when the plan was created and is shown in Sắp tới; and show the toast "Đã lưu buổi hẹn". Outside Hẹn hò (e.g. from Places), show only the toast.
  - A failed save shows "Chưa lưu được. Thử lại nhé." and keeps the sheet open.
- Entry points:
  - `fabAction()` on upcoming and past → `{label: "Lên kế hoạch hẹn", run: () => this.openPlanSheet()}`.
  - `data-action="new-plan"` → `openPlanSheet()`.
  - `plan-from-idea` → `openPlanSheet({prefill: planPrefillFromIdea(idea)})`.
  - `#idea-pick-plan-btn` closes the pick sheet, then opens it the same way.
  - `app.js` `openPlaceMenu`: after the "Sửa" item, insert `{ label: "Lên kế hoạch hẹn ở đây", icon: "calendar", onSelect: () => { if (this.dates) this.dates.openPlanSheet({ prefill: planPrefillFromPlace(place) }); } }`.
- `lock()` also closes `#date-modal`.

**Steps**
- [x] Write the tests:
  - `savePlanFields` with no title and no date returns `missing: ["title", "date"]` and does not save.
  - A valid create returns a pending planned plan, queued once; it is saved before it is queued.
  - An edit keeps `status`, `memoryId` and `createdAt`.
  - A create from `planPrefillFromIdea(...)` stores `ideaId`/`ideaTitle`.
  - `fabAction()` on upcoming and on past → "Lên kế hoạch hẹn".
- [x] TEST → expect FAIL; implement.
- [x] Static tests: `#date-modal` exists with `type="date"` and no `value=` on `#date-day-input`; `type="time"`; `novalidate`; `app.js` `openPlaceMenu` contains "Lên kế hoạch hẹn ở đây"; in `#idea-pick-modal`, the first `<button` of the stack is `id="idea-pick-plan-btn"` with `btn--primary`, `btn--block` and the text "Lên kế hoạch buổi hẹn", and it comes before `id="idea-pick-again-btn"`.
- [x] TEST → `0 failed`.

**Browser check** (couple; not a step, never ticked; BC rule 8):
- FAB on Sắp tới ("Lên kế hoạch hẹn") → saving empty shows both messages with focus on the name, and nothing is lost.
- Fill the name, a day 3 days ahead, a time, a Place, 2 checklist items (Enter adds and focus stays; the remove button is ≥ 44 × 44), a budget and notes → save → the card appears in Sắp tới with a solid stub, "Còn 3 ngày", "0/2 đã chuẩn bị", "Chưa đồng bộ", the toast and the heart burst.
- A plan dated yesterday → the app switches to Đã qua and highlights it.
- From an idea card "Lên kế hoạch" → prefilled, with "Từ ý tưởng: …".
- From the pick sheet ("Lên kế hoạch buổi hẹn", the first and primary button) → the same.
- PR-04 busy reset: open the plan sheet and fill the required fields. Keep the store's `savePlans` (the constructor's `store`, kept as `journeyApp.dates.store`) in a variable, then set it to `() => false`, and save.
  - Expect "Chưa lưu được. Thử lại nhé.", the sheet stays open, and `#save-date-btn` reads "Lưu buổi hẹn", is enabled and has no `aria-busy`.
  - Put the original `savePlans` back, then save → it succeeds. Reopen the sheet → the button again reads "Lưu buổi hẹn".
- From a Place's ⋯ "Lên kế hoạch hẹn ở đây" → the place is selected and the title is "Hẹn ở <tên>".
- At 10 checklist items the limit line shows.
- Esc with edits → "Bỏ nội dung đang nhập?".
- UI-4: with 4+ plans, scroll to the end at 320 and 430 px → the last card's bottom is above the FAB's top.
- NHS at 320 px with the sheet open; EFS; BC cleanup.

**Done when:** TEST passes. The Browser check is reported per BC rule 8.

### Task 3.3: Plan lists, detail sheet, tick, cancel, reopen, delete (covers R4, R12, UI-5, UI-7, UI-8, UI-9 plans, UI-17, UI-19)

**Files**
- Modify: `index.html` (add `#date-detail-modal`), `src/ui/dates_controller.js`, `app.js:3258-3265` (`syncFromBackend` finally: inside the `firstSyncDone` block add `if (this.dates) this.dates.refresh();`), `tests/unit/ui/test_dates_controller.js`

**Interfaces**
- `#date-detail-modal` (`.sheet.sheet--full.date-detail`, `aria-labelledby="date-detail-title"`): `.sheet__header` holds `#date-detail-status` and the close button `#close-date-detail-btn` (`aria-label="Đóng"`), followed by `h2#date-detail-title.large-title`, `p#date-detail-when.t-meta.muted` ("Thứ Bảy, 19/12/2026 · 17:30"), `div#date-detail-body` and `div#date-detail-actions.sheet__actions`.
- `renderUpcoming()` / `renderPast()`:
  - Use `todayIso = formatLocalDate(now())`.
  - The counts `#count-dates-upcoming` and `#count-dates-past` come from `upcomingDatePlans` and `pastDatePlans`.
  - Upcoming: `overdueNoticeHtml(n)` when `overduePlanCount > 0`; month groups via `monthLabelHtml` (existing, `src/ui/templates.js:109-111`); the first card has the `next` variant and the others `upcoming`. Past: `past` variant, grouped and latest first.
  - Empty states come from `plansEmptyHtml`; `plansError` gives the error state.
  - Skeleton: 3 × `datePlanSkeletonHtml()` while `shouldShowPlansSkeleton()`, which is `!!app.config.apiUrl && app.firstSyncDone !== true && plans.length === 0`. This is the same rule as Places (`app.js:2861-2864`, see A4).
  - After rendering, call `window.appShell.observeMonthLabels(panel)`.
- `openPlanDetail(id)`: fills the status (`planStatusHtml`), title (`textContent`), when (`formatWeekdayLong` + ", " + `formatDateVi` + `" · " + time` when set), body and actions; then `showModal()`. The sheet re-renders when the plan changes while it is open.
- Non-DOM methods (each sets pending on the changed plan, commits, and refreshes the detail if it is open):
  - `toggleChecklist(id, index) -> boolean` (no toast);
  - `cancelPlan(id) -> boolean` (status → cancelled). The controller catches the service's `Error("transition")`: a disallowed change returns `false` and saves and queues nothing. The same rule applies to `reopenPlan` and `completePlan`;
  - `reopenPlan(id) -> {ok: boolean, pastDay: boolean}`;
  - `removePlanLocally(id) -> kept | null` (also adds the id to `pendingDeleteIds.plan`) and `commitPlanDelete(id)` (deletes it from `pendingDeleteIds.plan`, then tombstone + `queueDelete("plan", id)`).
  - `deletePlanWithUndo(id) -> kept | null`: `removePlanLocally(id)`, then, when it returned a plan, `this.app.undo.schedule("date_plan:" + id, () => this.commitPlanDelete(id))`; returns the plan or `null`.
  - `undoPlanDelete(id, kept) -> boolean`: first `if (!this.app.undo.cancel("date_plan:" + id)) return false;` (review PR-09; same reason as `undoIdeaDelete` in Task 2.4). Then delete the id from `pendingDeleteIds.plan`; when no plan with that id is present, add `kept` back and save with `commitPlans(next)` (no changed record, so nothing is queued); refresh the detail if it is open; return `true`.
  - These delete methods set no pending flag: a restored plan keeps its own `syncState`, because nothing was sent while the undo window was open. This is the same pattern as Task 2.4.
  - `linkedMemoryId(plan) -> string`: `plan.memoryId` when `resolvePlanMemory(plan, app.memories)` finds the Moment, otherwise `""`. Every `datePlanCardHtml` and `planDetailActionsHtml` call passes `memoryId: this.linkedMemoryId(plan)`, so a plan whose Moment was deleted shows "Lưu thành khoảnh khắc" instead of a "Xem khoảnh khắc ›" button that does nothing (review PR-05).
- DOM actions:
  - `open-plan` → detail.
  - `plan-menu`: `actionMenu.open` with `planMenuActions(plan, todayIso, where)` mapped to Sửa `edit` / Hủy buổi hẹn `x-circle` / Mở lại `calendar` / Xóa `trash` danger.
  - `plan-cancel` and the menu "Hủy buổi hẹn": `confirmSheet({title: "Hủy buổi hẹn này?", confirmLabel: "Hủy buổi hẹn", cancelLabel: "Giữ lại", danger: true, icon: "x-circle"})`, then `cancelPlan`, then the toast "Đã hủy buổi hẹn" with Hoàn tác (→ `reopenPlan`, silent).
  - "Mở lại" (`plan-reopen` / menu): the toast "Đã mở lại buổi hẹn", plus " · Đã qua ngày hẹn, nhớ đánh dấu lại nhé" when `pastDay`.
  - "Xóa": close the detail first, then `confirmSheet({title: "Xóa buổi hẹn này?", body: "Buổi hẹn sẽ bị xóa trên cả hai điện thoại.", confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"})`, then `const kept = this.deletePlanWithUndo(id)`, and when `kept` is not `null`, the toast "Đã xóa" with Hoàn tác → `this.undoPlanDelete(id, kept)`.
  - `plan-edit` (or menu "Sửa"): close the detail, then `openPlanSheet({edit})`.
  - `show-past` → `selectTab("past")`.
  - `open-place`: close the detail; `app.switchView("places", true, {placesFilter: place.visited ? "visited" : "unvisited"})`; `app.highlightPlaceInList(place.id, filter)` (`app.js:2673-2690`). The "Chỉ đường" href comes from `app.getDeviceGoogleMapsUrl(place)` (`app.js:2305-2319`) through `safeUrl`.
  - Checkbox `change` in the detail → `toggleChecklist`.
  - `plan-done`, `view-memory` and `save-memory` are wired in Task 3.4. Until then they do nothing.
- None of these actions changes a Moment or a Place (UI-19).
- `lock()` also closes `#date-detail-modal`.

**Steps**
- [x] Write the tests:
  - `toggleChecklist` flips one item and queues once.
  - `cancelPlan` then `reopenPlan` → planned; `reopenPlan` on a past-day plan returns `{ok: true, pastDay: true}`.
  - Delete tests, set up as in Task 2.4 (stub `undo: new UndoQueue(timers)`, a stored plan, a `queueDelete` spy):
    - `deletePlanWithUndo(id)` + `timers.advance(5000)` → the id is in `deletedIds.plan` and in `store.loadDeletedIds("plan")`, and the spy was called once with `("plan", id)`.
    - PR-09: in a fresh controller, `deletePlanWithUndo(id)`, then `undoPlanDelete(id, kept) === true`, then `timers.advance(6000)`. The plan is in `plans` and in `store.loadPlans().items`; the id is in neither `deletedIds.plan` nor `store.loadDeletedIds("plan")`; the spy was never called.
    - Late undo: after `timers.advance(5000)`, `undoPlanDelete(id, kept) === false` and the plan is not put back.
    - `pendingDeleteIds.plan` holds the id only between the delete and the commit or the undo.
  - `linkedMemoryId`: a done plan whose `memoryId` is in the stub `app.memories` returns that id; after that memory is removed from `app.memories`, it returns `""`; a plan with `memoryId: ""` returns `""`.
  - `cancelPlan` on a done plan returns `false`, the store's save count does not change, and nothing is queued.
  - `app.places` and `app.memories` are untouched by all of these (deep-equal before/after).
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.

**Browser check** (couple; not a step, never ticked; BC rule 8), with fake plans created through the sheet (yesterday planned, today 09:00, today 23:30, in 3 days, next month, one done, one cancelled):
- Sắp tới shows today's two plans first (the earlier time first; the first one with the solid stub), then 3 days, then next month under its own month label, plus the line "1 buổi hẹn chưa đánh dấu · Xem" → it opens Đã qua.
- Đã qua is latest first: yesterday overdue with "Chưa đánh dấu", "Đã xong" and "Hủy buổi hẹn"; then cancelled with "Đã hủy" and the x-circle; then done with "Lưu thành khoảnh khắc".
- The detail of the 3-day plan shows "Thứ …, dd/MM/yyyy · HH:MM", the place row, "Chỉ đường", budget, checklist and notes. Ticking an item updates the card's "1/2" without a toast. A plan without budget or notes shows no empty heading.
- Tapping the place row → Places with the card highlighted.
- Delete the linked Place, then open the plan → the stored name is muted, with no crash.
- Hủy → confirm → "Đã hủy" + Hoàn tác; Mở lại → the toast; Xóa → confirm → gone + Hoàn tác restores it.
- PR-09: wait 6 s after that Hoàn tác → the plan is still in its list, and `journeyApp.dates.deletedIds.plan.includes(id) === false` (read the id from `journeyApp.dates.plans` before deleting).
- Keyboard: Tab reaches the open button, "Đã xong" and ⋯ on each card; Esc closes the top sheet.
- UI-9 skeleton height: `panel.insertAdjacentHTML("afterbegin", datePlanSkeletonHtml())` → its height is within ± 8 px of a card whose title fits one line; remove it.
- UI-24 text zoom: `document.documentElement.style.fontSize = "32px"` → titles clamp, the status lines wrap, and the detail sheet scrolls to its last line; NHS; reset to `""`.
- NHS at 320 px; EFS; BC cleanup.

**Done when:** TEST passes. The Browser check is reported per BC rule 8.

### Task 3.4: "Đã xong" flow and Moment link (covers R5, UI-18, UI-28 presence)

**Files**
- Modify: `index.html` (add `#date-done-modal` after `#date-detail-modal`), `src/ui/dates_controller.js`, `app.js:628-659` (`openMemoryDialog`), `app.js:676-702` (`submitMemoryForm`), `tests/unit/ui/test_dates_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- `#date-done-modal` (`.sheet.sheet--confirm`, a copy of `index.html:255-265`): `#date-done-title` "Buổi hẹn đã xong?", `#date-done-name`, and a `.sheet__actions--stack` with `#date-done-ok` (primary "Đã xong"), `#date-done-memory` (secondary "Đã xong và lưu khoảnh khắc") and `#cancel-date-done-btn` (text "Để sau").
- `app.js` `openMemoryDialog(opts)`:
  - `opts.prefill` may also carry `date` (a `datetime-local` value) and `story`. In the prefill block (`app.js:649-652`), set `this.memoryDateInput.value = prefill.date` when given and `#memory-story-input.value = prefill.story` when given; the snapshot at `:657` stays after the prefill.
  - New `opts.onSaved(memory)`: store `this.memorySavedCallback = typeof opts.onSaved === "function" ? opts.onSaved : null` at the start (an open without it clears any old callback).
- `submitMemoryForm`: before `this.memoryModal.close()` (`app.js:700`), capture `const onSaved = editing ? null : this.memorySavedCallback; this.memorySavedCallback = null;`; after `this.afterMemorySaved(...)`, call `if (onSaved) onSaved(saved);`. Closing the Moment sheet without saving never calls it.
- Non-DOM methods:
  - `completePlan(id) -> boolean` (status → done, pending, commit; `false` for a disallowed change, as in Task 3.3);
  - `linkMemory(planId, memoryId)` (`linkPlanMemory`, pending, commit);
  - `momentPrefill(id) -> momentPrefillFromPlan(plan, app.places)`.
- DOM:
  - `plan-done` (card or detail; close the detail first) → fill `#date-done-name` and `showModal()`.
  - "Đã xong" → find the card element first (it leaves Sắp tới on re-render), then `completePlan`, the toast "Đã đánh dấu xong" with Hoàn tác (→ `reopenPlan`, silent), and `app.celebrate({reason: "save", origin: card})` when the card was visible.
  - "Đã xong và lưu khoảnh khắc" → `completePlan`, the toast "Đã đánh dấu xong" (no action), close the sheet, then `app.openMemoryDialog({ prefill: this.momentPrefill(id), onSaved: (mem) => this.linkMemory(id, mem.id) })`.
  - "Để sau" → the sheet closes and nothing changes.
  - `save-memory` → the same Moment opening, without the status change.
  - `view-memory` → close the detail; `app.openMemoryDetail(mem)` with `mem = resolvePlanMemory(plan, app.memories)`. The button exists only when `linkedMemoryId(plan)` is non-empty (Task 3.3). If the Moment disappears between render and tap (a pull), call `refresh()` instead, so the card switches to "Lưu thành khoảnh khắc".
- `lock()` also closes `#date-done-modal`.

**Steps**
- [x] Write the tests:
  - `completePlan` → done, pending, queued.
  - `linkMemory` stores `memoryId` and queues.
  - `momentPrefill` for a plan with no time → `date` ends with `T12:00`, `story` = notes.
  - Static: in the `submitMemoryForm(` slice of `appSource`, `memorySavedCallback` is read before `this.memoryModal.close()`, and `onSaved(saved)` comes after `afterMemorySaved`.
  - Static: the `openMemoryDialog(` slice handles `prefill.date` and `prefill.story` before `this.memorySnapshot =`.
  - Static: `#date-done-modal` has exactly the three buttons in order.
  - Static UI-28 presence: the concatenation of `date_templates.js`, `dates_controller.js` and `index.html` contains every action name of spec §7: Lên kế hoạch, Lên kế hoạch hẹn, Bốc ý tưởng, Bốc lại, Thêm ý tưởng, Sửa, Xóa, Hủy buổi hẹn, Mở lại, Đã xong, Hiện lại, Ẩn, Sao chép để sửa, Hoàn tác, Thử lại, Để sau.
- [x] TEST → expect FAIL; implement.
- [x] TEST → `0 failed`.

**Browser check** (couple; not a step, never ticked; BC rule 8):
- "Đã xong" on an upcoming card → the sheet has exactly the three buttons; "Để sau" changes nothing.
- "Đã xong" → the card moves to Đã qua with "Đã xong"; the toast's Hoàn tác brings it back to Sắp tới.
- "Đã xong và lưu khoảnh khắc" → the Moment sheet is prefilled (title, the plan's day and time or 12:00, location = place name, story = notes) → save → the plan shows "Xem khoảnh khắc ›", which opens that Moment; the Moment shows in the feed; the Place (if linked) shows "Xem khoảnh khắc".
- Repeat on another plan, but close the Moment sheet without saving → the plan is done, "Lưu thành khoảnh khắc" is on the card and in the detail, and the memory count did not change.
- PR-05: delete the Moment linked to the first plan (memory detail → Xóa → confirm, then wait 6 s for the undo window). Then that plan's card and detail show "Lưu thành khoảnh khắc", and no "Xem khoảnh khắc ›".
- EFS: adding a normal moment from the FAB still works and does not touch any plan.
- BC cleanup (rule 5a) is mandatory here: this BC creates pending Moments. Its `true` result must be seen before any reload. If a later load fails the after-load check (rule 5b), follow 5b.

**Done when:** TEST passes with `0 failed`. The Browser check is reported per BC rule 8.

### Task 3.5: Home card "Buổi hẹn sắp tới"; version 7.4 (covers R11, UI-20)

**Files**
- Modify: `index.html:85-86` (insert `<div id="date-home-card" class="date-home couple-only" hidden></div>` after the `.counter-card` block and before `#period-chip`), `src/ui/dates_controller.js`, `src/styles/dates.css`, `tests/unit/ui/test_dates_controller.js`, `tests/unit/ui/test_static_assets.js`

**Interfaces**
- Non-DOM `homePlan() -> plan | null` = `app.isAuthenticated ? nextHomeDatePlan(plans, now()) : null`.
- `renderHomeCard()`: when there is no container, return. When `homePlan()` is `null`, set `hidden = true` and empty `innerHTML` (guests never get plan text in the DOM). Otherwise render `homeDatePlanCardHtml` and set `hidden = false`.
  - Called from `init()`, `refresh()` (every view, not only Hẹn hò), `lock()`, and `setInterval(() => this.renderHomeCard(), 60000)` started in `bindDom()`.
  - Click → `this.route.datesTab = "upcoming"; app.switchView("dates"); this.openPlanDetail(id)`.
- No badge on the tab, no sound, no animation, no dismiss button, no skeleton (spec §4.11).

**Steps**
- [x] Write the tests: `homePlan()` is `null` for a guest stub (`isAuthenticated: false`) even with a plan today; with the couple stub and `now = new Date(2026, 11, 19, 18, 0)` it returns today's plan; a done plan → `null`. Static: `#date-home-card` sits between `class="counter-card"` and `id="period-chip"` in `index.html` and carries `couple-only`.
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.
- [x] Run `sh scripts/bump_version.sh 7.4`; TEST → `0 failed`.

**Browser check** (not a step, never ticked; BC rule 8):
- Couple, with a plan today at a later time: the card shows under the counter and above the period chip, reading "Hôm nay · HH:MM"; tapping it opens Hẹn hò → Sắp tới with that plan's detail.
- Mark it done → the card disappears.
- A plan tomorrow with no time → the card shows "Ngày mai".
- Guest (reload without step 4): `document.getElementById("date-home-card").innerHTML === ""` and it is hidden.
- EFS; BC cleanup.

**Done when:** TEST passes and the version is 7.4. The Browser check is reported per BC rule 8.

---

## Milestone 4: Sync of plans and ideas between the two phones
Difficulty: hard

Ends with: with a redeployed backend, plans, own ideas and seed favourite/hidden states sync with upsert by id and tombstone deletes. Without a redeploy, everything keeps working locally, stays queued and shows "Chưa đồng bộ", and Moments/Places/Period sync is unaffected. The README and the report state that a manual redeploy is required. A queued plan or idea edit leaves the outbox only when the send of that exact entry is answered; a pull never removes it (Task 4.5, BUG-02).

### Task 4.1: Client sync policy, engine gate, payload builders (covers R6, R7 client)

**Files**
- Modify: `src/services/sync_policy.js:15-19` (`KEY_PREFIX_BY_TYPE`), `:55-67` (`isConfirmedByServer`), `:69-74` (exports)
- Modify: `src/services/sync_engine.js:16-26` (constructor), `:66-79` (`flush`)
- Modify: `src/services/date_plans.js` (add `datePlanPayload`), `src/services/date_ideas.js` (add `dateIdeaPayload`)
- Test: `tests/unit/services/test_sync_policy.js`, `tests/unit/services/test_sync_engine.js`, `test_date_plans.js`, `test_date_ideas.js` (append only)

**Interfaces**
- `KEY_PREFIX_BY_TYPE` += `date_plan: "date_plan", delete_date_plan: "date_plan", date_idea: "date_idea", delete_date_idea: "date_idea"`, so `outboxKey` → `date_plan:<id>` / `date_idea:<id>`.
- `isConfirmedByServer` += `delete_date_plan` → `(deleted.datePlans || []).map(String)` includes the id, using the function's existing `const deleted = pulled.deleted || {};` (`sync_policy.js:61`), never `pulled.deleted.datePlans` directly; `delete_date_idea` → `(deleted.dateIdeas || [])`; `date_plan` and `date_idea` → always `false`: a pull never confirms a date upsert, only its send reply does (Revision 5, BUG-02; the Revision 4 rule "`date_plan` → `idList(pulled.datePlans)` includes the id; `date_idea` → `idList(pulled.dateIdeas)`" caused it). Task 4.5 makes and tests this change; until Task 4.5 is ticked, the code still has the Revision 4 rule. Missing keys → `false`.
- `isDatesOutboxKey(key) -> boolean` (`key` starts with `date_plan:` or `date_idea:`).
- `new SyncEngine({…, canSend?: (entry) => boolean})`: the default is `() => true`. `flush` sends only due entries for which `canSend(entry)` is true; the others stay queued and untouched (no attempt, no backoff change).
- `datePlanPayload(plan) -> {type: "date_plan", id, title, date, time, placeId, placeName, checklist: [{text, done}], budget, notes, status, ideaId, ideaTitle, memoryId, createdAt}` (a whitelist; never `syncState` or `updatedAt`).
- `dateIdeaPayload(record) -> own: {type: "date_idea", id, source: "own", title, category, budget, note, placeId, favorite, hidden: false, createdAt} | seed: {type: "date_idea", id, source: "seed", favorite, hidden}`.

**Steps**
- [x] Write the tests:
  - `outboxKey` for the 4 types; `isConfirmedByServer` for the 4 types, with and without the keys (including a pulled object with no `deleted` key → `false`, no throw); `isDatesOutboxKey`.
  - SyncEngine: with `canSend: (e) => !e.key.startsWith("date_plan:")`, a flush sends `memory:m1` and keeps `date_plan:p1` with `attempts === 0`; without `canSend` everything is sent (the existing tests stay unchanged).
  - Payloads: no `syncState`/`updatedAt`/`passcode` keys even when the input has them; checklist `done` is strictly boolean.
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.

**Done when:** TEST passes, and every pre-existing sync test passes unchanged.

### Task 4.2: Backend — `Dates` sheet, handlers, additive GET (covers R7)

**Files**
- Modify: `google-apps-script.js:25-30` (`SHEET_DEFS`: add `dates` after `tasks`), `:255-272` (new handlers before `POST_HANDLERS`, and 4 entries in it), `:300-373` (`collectDates_`; `doGet` additive keys)
- Create: `tests/unit/backend/test_apps_script_dates.js` (uses the global `createGasHarness` from `tests/unit/backend/test_apps_script.js`; register it in `TEST_FILES` right after that file)

**Interfaces** (ES5 style like the rest of the file)
- `SHEET_DEFS.dates = { name: "Dates", header: ["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"] }`.
- Helpers:
  - `clip_(value, max)`: `String(value == null ? "" : value).slice(0, max)`.
  - `sheetText_(value)`: prefixes `'` when the text starts with `=`, `+`, `-` or `@`; used for the readable `Title` cell only.
  - `sanitizePlan_(data)`: whitelist with `PLAN_LIMITS`-equal clamps (title 80, placeName 120, budget 60, notes 500, ideaTitle 80, ids 64); `date`/`time` pattern-checked or `""`; checklist array ≤ 10 of `{text ≤ 60, done === true}` with empty text dropped; `status` in planned/done/cancelled, otherwise `"planned"`; `createdAt = Number(data.createdAt) || 0`.
  - `sanitizeIdea_(data)`: `source === "seed"` → `{source: "seed", favorite: data.favorite === true, hidden: data.hidden === true}`; otherwise `{source: "own", title 80, category 20, budget 20, note 200, placeId 64, favorite, hidden: false, createdAt}`.
- `handleDateRecord_(ss, data, kind)`:
  - `id = requireId_(data)`; `getSheet_(ss, SHEET_DEFS.dates)` (lazy creation); `findRow_`; `old = readRow_(sheet, row, 8)`.
  - When `old` exists and `isTrue_(old[7])`, return `{status: "success", deleted: true, id}`.
  - `record = kind === "plan" ? sanitizePlan_(data) : sanitizeIdea_(data)`.
  - `writeRow_(sheet, row, [id, kind, sheetText_(record.title || ""), kind === "plan" ? record.date : "", JSON.stringify(record), old ? old[5] : (record.createdAt || Date.now()), Date.now(), false])`; return `{status: "success", id}`.
- `handleDeleteDateRecord_(ss, data, kind)`: writes the tombstone `[id, kind, "", "", "", old ? old[5] : Date.now(), Date.now(), true]` and returns `{status: "success", id, deletedId: id}`.
- `POST_HANDLERS` += `date_plan`, `delete_date_plan`, `date_idea`, `delete_date_idea`, each as `function (ss, d) { return handle…_(ss, d, "plan" | "idea"); }`.
- `collectDates_(ss, since, out)`:
  - `readRows_(ss, SHEET_DEFS.dates, 8)` (a missing sheet gives `[]`).
  - Skip rows with `toMillis_(r[6]) <= since`.
  - Deleted rows push `String(r[0])` to `out.deleted.datePlans` or `out.deleted.dateIdeas` by `Kind`.
  - Otherwise `JSON.parse(String(r[4] || ""))` inside `try/catch`; skip bad or non-object JSON; push `Object.assign({}, parsed, {id: String(r[0]), updatedAt})` to `out.datePlans` or `out.dateIdeas`. Rows with an unknown `Kind` are skipped.
- `doGet`: only inside `if (isAuth)` add `out.datePlans = []; out.dateIdeas = []; out.deleted.datePlans = []; out.deleted.dateIdeas = []; collectDates_(ss, since, out);`. The guest response is unchanged.

**Steps**
- [x] Write `test_apps_script_dates.js` (fake data only):
  1. `date_plan` upsert twice → `g.sheets.Dates.rows.length === 2` (header + 1); the header equals the def; `Kind` is `"plan"`; an authenticated GET returns one plan with the posted fields and a numeric `updatedAt`.
  2. Lazy creation: after posting a memory, a place, a period and a task, and after GETs with and without the passcode, `g.sheets.Dates === undefined`.
  3. A guest GET's `Object.keys(out)` is exactly `["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted"]` and `Object.keys(out.deleted)` is exactly `["memories", "places"]`. An authenticated GET has the same keys plus `datePlans` and `dateIdeas`, and `deleted` plus `datePlans` and `dateIdeas`.
  4. `delete_date_plan` → the id is in `deleted.datePlans` and not in `datePlans`; a later upsert returns `deleted: true` and stays deleted; deleting an unknown id records a tombstone.
  5. `since` returns only date records changed after the mark (busy-wait as at `test_apps_script.js:150-155`).
  6. An unauthorized `date_plan` POST (`postRaw` without the passcode) → `code: "unauthorized"`, and no `Dates` sheet.
  7. Sanitizing: the stored `DataJson` does not contain the passcode string `correct-horse-battery`, has no unknown key (`evil`), clamps the checklist to 10 and text to 60, turns `status: "hacked"` into `"planned"`; the title `=1+1` is stored as `'=1+1` in the `Title` cell while `DataJson.title` is `=1+1`.
  8. `date_idea` own and seed records: a seed record's DataJson has only `source`, `favorite` and `hidden`; `delete_date_idea` → `deleted.dateIdeas`.
  9. Busy lock → `retryable: true` and no `Dates` sheet.
  10. A `Dates` row with corrupt `DataJson` pushed straight into `g.sheets.Dates.rows` is skipped without an error.
  11. Existing sheets are unchanged: after one write each, the header rows of `Memories`, `Places`, `Period` and `Tasks` equal the arrays at `google-apps-script.js:26-29`, copied into the test.
- [x] TEST → expect FAIL; implement; TEST → `0 failed` (every test in `tests/unit/backend/test_apps_script.js` passes unchanged).

**Done when:** TEST passes, and `git diff --stat -- tests/unit/backend/test_apps_script.js` shows no change.

### Task 4.3: App and controller integration (covers R6, R7, UI-21)

**Files**
- Modify: `src/ui/dates_controller.js` (`queueRecord`, `queueDelete`, new methods, offline toast)
- Modify: `app.js`:
  - constants block `:55-67` (add `DATES_BACKEND_KEY`);
  - constructor `:171-175` (flag);
  - `initSync` `:3077-3084` (`canSend`);
  - `restoreQueuedState` `:3102-3116`;
  - `handleWriteConfirmed` `:3223-3239`;
  - `applyPulledData` `:3269-3284`;
  - new `applyDatesData`, `enqueueDirect` next to `adoptUnsyncedLocal` `:3350-3365`.
- Test: `tests/unit/ui/test_dates_controller.js`, `tests/unit/app/test_journey_app.js` (append)

**Interfaces**
- Controller:
  - `queueRecord(kind, record) -> app.sendToBackend(kind === "plan" ? datePlanPayload(record) : dateIdeaPayload(record))`.
  - `queueDelete(kind, id) -> app.sendToBackend({type: kind === "plan" ? "delete_date_plan" : "delete_date_idea", id})`.
  - `mergePulled(data)`:
    - Start with `const deleted = data.deleted || {}; const serverDeletedPlans = deleted.datePlans || []; const serverDeletedIdeas = deleted.dateIdeas || [];`. `applyDatesData` checks only `data.datePlans` / `data.dateIdeas`, so `data.deleted` and its date keys may be missing (review PR-06).
    - Remember the server tombstones in `deletedIds` (via `store.saveDeletedIds`).
    - `applyDelta(this.plans, {upserts: data.datePlans, deletedIds: serverDeletedPlans}, {pendingIds: app.pendingIdsFor("date_plan"), tombstones: deletedIds.plan.concat([...pendingDeleteIds.plan])})`; do the same for ideas with `data.dateIdeas`, `serverDeletedIdeas`, `date_idea` and `pendingDeleteIds.idea`.
    - Save and assign only the lists that changed; `refresh()` when either changed.
  - `markSynced(kind, id)`: deletes `syncState`, saves, refreshes.
  - `orphanPendingPayloads(queuedKeys: Set<string>) -> payload[]`: pending plans and idea records whose `date_plan:<id>` / `date_idea:<id>` key is not queued.
  - `unsyncedPayloads(data) -> payload[]`: `findUnsyncedLocal` (`src/services/sync_merge.js:73-79`) for plans against `data.datePlans` and `(data.deleted || {}).datePlans || []`, and for idea records against `data.dateIdeas` and `(data.deleted || {}).dateIdeas || []`, with the pending ids and tombstones; mapped through the payload builders.
  - Offline save toast: after a successful plan or idea save, when `navigator.onLine === false`, show "Đã lưu trên máy, sẽ đồng bộ khi có mạng." instead of the normal toast.
- `app.js`:
  - `const DATES_BACKEND_KEY = "journey_dates_backend_v1";`.
  - In the constructor, `this.datesBackendReady = this.loadData(DATES_BACKEND_KEY, false) === true;`.
  - `initSync`: `canSend: (entry) => !isDatesOutboxKey(entry.key) || this.datesBackendReady === true`.
  - `async enqueueDirect(payload)`: `if (!this.syncEngine) return; try { await this.syncEngine.enqueue(outboxKey(payload), payload); } catch (e) { console.warn("Không đưa được vào hàng đợi:", e); }`. It never awaits `this.syncReady` and never flushes.
  - `restoreQueuedState`: insert `if (this.dates) for (const p of this.dates.orphanPendingPayloads(new Set(this.syncEngine.keys()))) await this.enqueueDirect(p);` after the `orphanPlaces` line and **before** the existing loop `for (const m of orphanMemories) await this.queueMemory(m);` (`app.js:3113`). Then a pending Moment that stalls the memory loop (Out of scope) cannot keep date records out of the queue (review PR-01, optional part). Leave the memory and place loops unchanged.
  - `handleWriteConfirmed`: `else if ((p.type === "date_plan" || p.type === "date_idea") && this.dates) this.dates.markSynced(p.type === "date_plan" ? "plan" : "idea", p.id);`.
  - `applyPulledData`: after `this.mergePeriod(data.period);` add `await this.applyDatesData(data);`.
  - `async applyDatesData(data)`:
    ```js
    if (data.isAuth !== true || !this.dates) return;
    const supported = Array.isArray(data.datePlans) && Array.isArray(data.dateIdeas);
    const becameReady = supported && this.datesBackendReady !== true;
    if (supported !== (this.datesBackendReady === true)) {
      this.datesBackendReady = supported;
      this.saveData(DATES_BACKEND_KEY, supported);
    }
    if (!supported) return;
    this.dates.mergePulled(data);
    if (data.since === 0) for (const p of this.dates.unsyncedPayloads(data)) await this.enqueueDirect(p);
    if (becameReady && this.syncEngine) this.syncEngine.flush();
    ```

**Steps**
- [x] Write the controller tests:
  - `queueRecord("plan", plan)` calls the stub `app.sendToBackend` with `datePlanPayload(plan)`; `queueDelete("idea", "idea-1")` sends the delete payload.
  - `mergePulled` applies a server upsert, keeps a pending local plan (its id is in the stub `pendingIdsFor`), removes a tombstoned plan, and does not resurrect a locally tombstoned id.
  - PR-03: after `removePlanLocally("plan-9")` (the undo window is still open), `mergePulled` with a server upsert of `plan-9` does not bring it back; the same holds for an own idea after `removeIdeaLocally`.
  - PR-06: `mergePulled({isAuth: true, since: 5, datePlans: [plan], dateIdeas: []})`, with no `deleted` key at all, does not throw and applies the upsert; `unsyncedPayloads` on the same object (with `since: 0`) does not throw.
  - `markSynced` clears `syncState`.
  - `orphanPendingPayloads` skips queued keys.
- [x] Write the app tests (in `test_journey_app.js`, using `Object.create(JourneyAppClass.prototype)` with stubs, as at `:102-116`):
  - Missing keys → `datesBackendReady` stays `false` and `dates.mergePulled` is not called.
  - Keys present → the flag is `true`, it is saved, `mergePulled` is called once, and `syncEngine.flush` is called once.
  - `isAuth: false` → nothing changes.
  - No deadlock: with `inst.syncReady = new Promise(() => {})`, `data.since === 0` and a stub returning one unsynced payload, `await inst.applyDatesData(data)` resolves and `syncEngine.enqueue` received `"date_plan:plan-1"`. A hang fails the runner (`tests/run_tests.js:130-135`).
  - `restoreQueuedState` with a stub controller returning one orphan payload calls `syncEngine.enqueue` and never `sendToBackend`.
  - Order (PR-01): with one pending orphan memory as well, and a shared call log (the stub `syncEngine.enqueue` pushes `"date:" + key`, and a stub `queueMemory` pushes `"memory"` and resolves), the log is `["date:date_plan:plan-1", "memory"]`.
  - The `canSend` closure: a stub engine created through `initSync` is hard to reach, so add a static check that the `initSync` slice of `appSource` contains `canSend:` and `isDatesOutboxKey`.
- [x] TEST → expect FAIL; implement; TEST → `0 failed`.

**Browser check** (couple, `apiUrl` empty as usual; not a step, never ticked; BC rule 8):
- Precondition (PR-01): right after the first load, before step 4, the after-load check (BC rule 5b) is `true`, that is, `journeyApp.memories.concat(journeyApp.places).filter((x) => x.syncState === "pending").length === 0`. If it is not, follow rule 5b before going on. Do not start this BC on a profile that fails it. On such a profile `initSync` never finishes, `sendToBackend` hangs, and the queue checks below fail for reasons unrelated to this task.
- Add a plan and an idea → both show "Chưa đồng bộ"; `journeyApp.syncEngine.keys()` contains `date_plan:…` and `date_idea:…`; `journeyApp.datesBackendReady === false`.
- `await journeyApp.syncEngine.flush()` leaves both keys queued with `journeyApp.syncEngine.getEntry(key).attempts === 0` (the gate stopped them before any attempt).
- With DevTools offline on `http://localhost:8765` (BC rule 7): add a plan → the toast "Đã lưu trên máy, sẽ đồng bộ khi có mạng."
- BC cleanup (rule 5a, prints `true`), reload, after-load check (rule 5b) `true`, step 4 → the plan and idea are still there and pending, and `restoreQueuedState` queued them again (`keys()` contains them).
- EFS; BC cleanup.
- The end-to-end sync between two phones against a redeployed backend is NOT checked here (it needs the real backend): list it under Not verified.

**Done when:** TEST passes. The Browser check is reported per BC rule 8. The handoff lists the two-phone sync as Not verified, pending the owner's manual redeploy.

### Task 4.4: README, version 7.5, final verification (covers R7 report, R8, R10)

**Files**
- Modify: `README.md:5-10` (Features), `:12-24` (Architecture), `:28-38` (Deploy), `:50-54` (Security notes)
- Modify (via script): `index.html`, `sw.js`

**Steps**
- [x] README:
  - Features: "Hẹn hò (couple-only): ý tưởng hẹn hò, bốc ngẫu nhiên, lên kế hoạch, Sắp tới/Đã qua, xong → lưu khoảnh khắc, thẻ buổi hẹn sắp tới".
  - Architecture: the new files.
  - Deploy: step 6 lists `Dates` among the auto-created sheets. A new paragraph says: **after updating to this version, the owner must paste the new `google-apps-script.js` and redeploy manually (Deploy → Manage deployments → Edit → New version, keeping the same URL)**. Until then, plans and ideas stay on each phone with "Chưa đồng bộ", while Moments, Places and Bé keep syncing. Check that the spreadsheet has no unrelated sheet named `Dates` before redeploying. One more line gives the rollback (review PR-07): **to roll back, redeploy the previous Apps Script version (Deploy → Manage deployments → Edit → pick the previous version). The old script ignores the leftover `Dates` sheet. Plans and ideas stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again.** Planner's basis for this line:
  - The old script's `doGet` returns no `datePlans`/`dateIdeas`. So the next authenticated GET sets `datesBackendReady` back to `false` (Task 4.3 `applyDatesData`), and the `canSend` gate holds the date entries again.
  - An entry sent in the short gap before that GET gets `ignored` (`google-apps-script.js:281`). The engine then drops only the queue entry (`sync_engine.js:93-96`). The local record keeps `syncState: "pending"`, and `restoreQueuedState` queues it again on the next load (D10).
  - Write the README line in plain words. Do not promise "queued".
  - Security notes: plans and ideas need the passcode, like period data.
- [x] Run `sh scripts/bump_version.sh 7.5`.
- [x] TEST → `0 failed`, with the passed count well above the baseline 212.
- [x] Guard checks (each prints the expected value):
  - `grep -c 'apiUrl: "https://script.google.com/macros/s/AKfycbxDI9aaD94CTOU8rYk-NRc8Hb3Uajv24LgnPdrTrLXGZGsR7sykPBBUwC7ttesFfxl3PA/exec"' app.js` → `1`
  - `grep -c "script-src 'self';" index.html` → `1`
  - `grep -c 'memories: { name: "Memories", header: \["ID", "Title", "Date", "Location", "ImageUrl", "Story", "CreatedAt", "UpdatedAt", "Deleted", "PlaceId"\] }' google-apps-script.js` → `1`
  - `grep -c 'CACHE_VERSION = "7.5"' sw.js` → `1`

**Browser check** (not a step, never ticked; BC rule 8), the end-to-end journey (brief §7):
- Precondition (PR-01): the after-load check (BC rule 5b) is `true` right after load, before step 4; otherwise follow rule 5b first. Run BC cleanup (rule 5a) before the guest reload below, because this journey saves a Moment.
- couple mode → Ý tưởng → Bốc ý tưởng → Lên kế hoạch buổi hẹn → set today, a later time and a Place → it appears in Sắp tới with the home card on Moments → Đã xong và lưu khoảnh khắc → save the Moment → the plan shows "Xem khoảnh khắc", and the Moment is in the feed;
- repeat with DevTools offline on `localhost` (or Not verified per BC rule 7);
- guest reload → no Hẹn hò tab, no home card;
- EFS; BC cleanup.

**Done when:** TEST passes, the guard checks print the expected values, and the README contains the redeploy paragraph and the rollback line (`grep -c "roll back" README.md` → at least `1`). The Browser check is reported per BC rule 8. The coder's handoff note says in plain words that **a manual redeploy of the Apps Script is required for sync**, and that it was not done (no deploy is allowed).

### Task 4.5: A pull never confirms a queued date upsert (covers BUG-02, BUG-L1; R6, R7, UI-21 pending mark)

Revision 5, triage `docs/reports/2026-12-01-triage-dating-app-m4-t6.md` (BUG-02, `replan`). Execute it after Task 4.4; its last step re-runs the Task 4.4 final checks. Line numbers below were checked on 2026-12-02 against the working tree (HEAD `6fc2424` plus the uncommitted Milestone 4 changes).

**Files**
- Modify: `src/services/sync_policy.js:61-78` (`isConfirmedByServer`: the doc comment at `:61` and the two date-upsert lines at `:75-76`)
- Test, change two lines: `tests/unit/services/test_sync_policy.js:68-69`, inside the M4 test "isConfirmedByServer: date plans and ideas, with and without the keys (M4)" (`:64-79`). This is the Revision 5 exception in Global constraints.
- Test, append: `tests/unit/services/test_sync_policy.js`, `tests/unit/services/test_sync_engine.js`, `tests/unit/ui/test_dates_controller.js`, `tests/unit/app/test_journey_app.js`
- Not changed: `src/services/sync_engine.js` (`reconcile`, `:141-150`, keeps calling `isConfirmedByServer`), `app.js` (the `reconcile` call at `:3324` stays before `applyDatesData` at `:3329`), `src/ui/dates_controller.js`, `src/services/sync_merge.js`, the payload builders, `google-apps-script.js`, `README.md`, `index.html`, `sw.js` (no version bump, see Decision log T6-BUG-02).

**Interfaces**
- `isConfirmedByServer(entry, pulled)`: for a `date_plan` or `date_idea` payload it returns `false`, whatever `pulled` holds. Replace `sync_policy.js:75-76` with exactly:
  ```js
  // BUG-02: a pulled row may be older than the queued write (the date payload has no version), so only a send reply confirms a date upsert.
  if (p.type === "date_plan" || p.type === "date_idea") return false;
  ```
  - The doc comment at `:61` becomes: "True when the pulled data proves the queued write is stored on the server. A date plan or idea upsert is never confirmed by a pull, only by its send reply (BUG-02)."
  - Every other branch stays as it is. `delete_date_plan` / `delete_date_idea` are still confirmed by the pulled tombstones (`:73-74`); a tombstone is final, because the backend answers any later upsert of that id with `deleted: true` (`google-apps-script.js:339`). Memory, place and period confirmation does not change (Decision log T6-BUG-02).
- Resulting behaviour, with no other code change: a queued `date_plan:<id>` / `date_idea:<id>` upsert leaves the outbox only in `SyncEngine.attempt`, on a `success` or `ignored` reply for that exact entry (`sync_engine.js:116-126`). While it is queued, `pendingIdsFor` lists its id (`app.js:3290-3293`), so `mergePulled` keeps the local copy and its `syncState: "pending"` (`applyDelta` skips pending ids, `sync_merge.js:52`), and the card keeps "Chưa đồng bộ" (spec §7 "Sync fails": "badge stays; … nothing removed").

**Steps**
- [x] In `tests/unit/services/test_sync_policy.js`, replace exactly lines 68-69 (`assertTrue(isConfirmedByServer(e({ type: "date_plan", id: "plan-1" }), pulled));` and the same line for `date_idea` / `idea-1`) with:
  ```js
  assertEqual(isConfirmedByServer(e({ type: "date_plan", id: "plan-1" }), pulled), false, "BUG-02 date_plan");
  assertEqual(isConfirmedByServer(e({ type: "date_idea", id: "idea-1" }), pulled), false, "BUG-02 date_idea");
  ```
  No other existing line in any test file changes.
- [x] Append five tests. Top-level names must be unique across the test files (Conventions › Register files); use the prefixes `B02_` (policy and engine), `dcB02` (controller) and `jaB02` (app).
  1. `test_sync_policy.js`, "isConfirmedByServer: BUG-02 a pull never confirms a date upsert; date deletes, Moments and Places are unchanged". With `pulled = { datePlans: [{ id: "plan-1", updatedAt: 99999999999999 }], dateIdeas: [{ id: "seed-001", source: "seed", favorite: true, hidden: false, updatedAt: 99999999999999 }], deleted: { datePlans: ["plan-2"], dateIdeas: ["idea-2"] }, memories: [{ id: "m1" }], places: [{ id: "p1" }] }`: `false` for `{ type: "date_plan", id: "plan-1" }`, for `{ type: "date_plan", id: "plan-1", updatedAt: 1 }` (no version comparison) and for `{ type: "date_idea", id: "seed-001" }`; `true` for `delete_date_plan` `plan-2`, `delete_date_idea` `idea-2`, `memory` `m1` and `place` `p1`.
  2. `test_sync_engine.js`, "SyncEngine: BUG-02 reconcile keeps queued date upserts the pull holds and removes a date delete the pull confirms". Use the existing `makeEngine` (`test_sync_engine.js:3-11`) with a send that throws. Enqueue, in this order, `date_plan:p1` `{ type: "date_plan", id: "p1" }`, `date_idea:i1` `{ type: "date_idea", id: "i1" }`, `date_plan:p2` `{ type: "delete_date_plan", id: "p2" }` and `memory:m1` `{ type: "memory", id: "m1" }`. Then `await h.engine.reconcile({ datePlans: [{ id: "p1" }], dateIdeas: [{ id: "i1" }], memories: [{ id: "m1" }], deleted: { datePlans: ["p2"], dateIdeas: [] } })` returns `["date_plan:p2", "memory:m1"]`; `h.engine.keys()` is `["date_plan:p1", "date_idea:i1"]`, and both entries keep `attempts === 0` and `nextAttemptAt === 0`.
  3. `test_dates_controller.js`, "DatesController: BUG-02 an edit waiting in backoff survives a pull that holds the older server copy" (report scenario B).
     - Rig (a top-level helper, e.g. `dcB02Rig()`, shared by tests 3 and 4): a real `SyncEngine` on `createMemoryOutboxStore()` with `now: () => clock.t` (`clock = { t: 0 }`) and a `send` that records every payload and, by a `mode` variable, resolves `{ status: "success" }` (`"ok"`), rejects with `new TypeError("offline")` (`"fail"`), or returns a promise whose resolver is pushed to `holds` (`"hold"`). `onConfirmed` calls `ctrl.markSynced(...)`, and the stub app's `sendToBackend` and `pendingIdsFor` are those of the BUG-01 test (`test_dates_controller.js:546-552`). Create a plan with `dcPlanFields({ checklist: [{ text: "Đệm", done: false }, { text: "Nước", done: false }] })` in mode `"ok"`, wait with `dcSettle(() => !("syncState" in ctrl.plans[0]))` (the keys are empty before the first `enqueue` lands, so they are not a safe wait condition), then `await engine.flush()`, and assert the plan has no `syncState` and `engine.keys()` is `[]`. The server copy is `v1 = Object.assign({}, ctrl.plans[0], { updatedAt: 9000 })`, and `data = { isAuth: true, since: 5, datePlans: [v1], dateIdeas: [], deleted: { datePlans: [], dateIdeas: [] } }`.
     - Mode `"fail"`, `ctrl.toggleChecklist(plan.id, 1)`, then `dcSettle` until the entry `date_plan:<id>` has `attempts === 1`; assert its `nextAttemptAt > clock.t`.
     - The pull, in the order of `syncFromBackend` → `applyPulledData` (`app.js:3299, 3324, 3413`): `await engine.flush()`, then `const removed = await engine.reconcile(data)`, then `ctrl.mergePulled(data)`.
     - Assert: `removed` is `[]`; `engine.keys()` is `["date_plan:" + plan.id]`; `ctrl.plans[0].checklist.map((i) => i.done)` is `[false, true]`; `ctrl.plans[0].syncState === "pending"`; `store.loadPlans().items[0].checklist[1].done === true`.
     - Mode `"ok"`, `clock.t = engine.getEntry("date_plan:" + plan.id).nextAttemptAt`, `await engine.flush()`. Assert the last sent payload's checklist is `[false, true]`, `engine.keys()` is `[]`, and the plan has no `syncState`.
  4. `test_dates_controller.js`, "DatesController: BUG-02 an edit made during the GET survives the pull, and a failed send keeps it queued" (report scenario C). Same rig and synced plan.
     - `await engine.flush()` (the pull's flush; nothing is due). Then mode `"hold"`, `ctrl.toggleChecklist(plan.id, 1)`, and `dcSettle(() => holds.length === 1)`, so the new send is in flight while the GET is out.
     - `const removed = await engine.reconcile(data)`, then `ctrl.mergePulled(data)`. Assert: `removed` is `[]`; `engine.keys()` is `["date_plan:" + plan.id]`; the local checklist is `[false, true]` and `syncState === "pending"`.
     - Fail the held send with `holds[0]({ status: "error", retryable: true })`, then `dcSettle` until the entry has `attempts === 1`. Assert the key is still queued and the plan is still pending.
     - Mode `"ok"`, `clock.t = engine.getEntry("date_plan:" + plan.id).nextAttemptAt`, `await engine.flush()`. Assert the last sent checklist is `[false, true]`, `engine.keys()` is `[]`, and the plan has no `syncState`.
  5. `test_journey_app.js`, "applyPulledData: BUG-L1 a gated date upsert whose id the server has survives the first pull after a redeploy and is sent".
     - `const inst = jaDatesInst({ isAuthenticated: true, mergeMemories: noop, mergePlaces: noop, mergePeriod: noop })` (`test_journey_app.js:127-144`). Then replace `inst.syncEngine` with a real `SyncEngine` on `createMemoryOutboxStore()`, `now: () => 0`, a `send` that records payloads and resolves `{ status: "success" }`, and the `initSync` gate `canSend: (e) => !isDatesOutboxKey(e.key) || inst.datesBackendReady === true` (`app.js:3129`).
     - `await inst.syncEngine.enqueue("date_plan:plan-1", { type: "date_plan", id: "plan-1", title: "Mới" })`, then `await inst.syncEngine.flush()`; assert nothing was sent (gated).
     - `await inst.applyPulledData({ isAuth: true, since: 5, serverTime: 10000, memories: [], places: [], datePlans: [{ id: "plan-1", title: "Cũ", updatedAt: 9000 }], dateIdeas: [], deleted: { memories: [], places: [], datePlans: [], dateIdeas: [] } })`, then `await inst.syncEngine.flush()`.
     - Assert: `inst.datesBackendReady === true`; the sent payloads, mapped to `[type, id, title]`, are `[["date_plan", "plan-1", "Mới"]]`; `inst.syncEngine.keys()` is `[]`.
- [x] TEST → expect FAIL: the summary shows `≥ 1 failed`, and the `FAIL` lines name the M4 test at `test_sync_policy.js:64` and the five new tests. The `jsc` runner exits 0 even when tests fail (§Deviations, M3), so the summary line is the evidence.
- [x] Implement the Interfaces change in `src/services/sync_policy.js` (the two lines and the doc comment), and nothing else in `src/` or `app.js`.
- [x] TEST → `<n> passed, 0 failed` and `exit=0`, with `n ≥ 392` (387 on 2026-12-02 before this task, plus the five new tests).
- [x] Re-run the Milestone 4 final checks, because Task 4.4 ran them before this change. Each must print the expected value:
  - the four Task 4.4 guard greps (expected `1` each);
  - `grep -c "roll back" README.md` → at least `1`;
  - `git diff --stat -- tests/unit/backend/test_apps_script.js | wc -l` → `0`;
  - `git diff -- tests/ | grep -cE '^-[^-]'` → `0` (no baseline test line removed or changed). This check cannot see the Revision 5 exception, because lines 68-69 are uncommitted additions; the next two greps cover it:
  - `grep -c 'assertTrue(isConfirmedByServer(e({ type: "date_' tests/unit/services/test_sync_policy.js` → `0` (it prints `2` before this task);
  - `grep -c 'assertTrue(isConfirmedByServer(e({ type: "delete_date_' tests/unit/services/test_sync_policy.js` → `2` (the delete assertions at `:70-71` stay as they are).

No Browser check: these paths need two phones and a redeployed backend. The unit tests above use fakes in the order of `app.js`.

**Done when:** TEST passes with `n ≥ 392` and `0 failed`, every check in the last step prints its expected value, and the coder's handoff note again lists two-phone sync against a redeployed backend as Not verified (manual redeploy required, not done).

---

## Final verification
- `sh scripts/test.sh; echo "exit=$?"` → `<n> passed, 0 failed`, `exit=0`, `<n>` > 212 (the baseline plus all new tests).
- There is no lint or type checker in this project. The static tests in `tests/unit/ui/test_static_assets.js` act as the style and CSP gate.
- The Task 4.4 guard greps print their expected values.
- Browser checks (BC rule 8): for each Browser check block (Tasks 1.4, 2.1, 2.3, 2.4, 3.2, 3.3, 3.4, 3.5, 4.3, 4.4), its results, or an explicit `Not verified` entry in the coder's handoff note. They are not checkboxes and never block a milestone.
- Owner's manual checklist: the blocks that were not run. The owner runs the blocks of the finished milestones by hand with the BC procedure (step 1 "By hand"; `docs/room/request.md:11` says the owner tests the app at 10:00 on 2/12/2026). Each block describes the app at the end of its own task; where a later task changes the behaviour, the later block wins (for example, the Sắp tới FAB is hidden in Task 2.3 and reads "Lên kế hoạch hẹn" from Task 3.2 on).

## Assumptions
- A1. No question round was run. The owner is away until 10:00 on 2/12/2026 (`docs/room/request.md:11`), and the brief and spec settle scope and style. The planner's choices are logged below as D1–D10.
- A2. The owner's spreadsheet has no unrelated sheet named `Dates` (unknown; the README tells the owner to check before redeploying).
- A3. Concurrent edits of the same plan on both phones: the last write to reach the server wins (same as Places). Two checklist ticks made at the same moment on two phones can lose one. Since Revision 5 (T6-BUG-02), a date upsert is resent until its own send is answered. So when a send reached the server but its reply was lost, the resend can overwrite a newer edit that the other phone made in between. That is the same rule.
- A4. Ideas load synchronously (seed in code plus localStorage), so the Ý tưởng segment has no visible loading state and no idea skeleton is built. Plans show a skeleton only while the first sync of the session is pending and no plan is stored (the Places rule). The reviewer may judge that this reading of UI-9 is too narrow.
- A5. Hidden built-in ideas in "Đã ẩn" show only the title, note, tags and "Hiện lại" (no star, no ⋯), because "Ẩn" and the star make no sense there.
- A6. Google Sheets turns strings like `2026-12-19` and `17:30` into date values (the existing workarounds are at `google-apps-script.js:306-312, 352`). That is why plan data round-trips through `DataJson`, and the `Title`/`Date` cells are only for reading.
- A7. "… · Hoàn tác" toasts use the existing message plus action button (`app.js:801-830`, as `deleteMemory` does at `app.js:1553`).
- A8. The room's coder has no browser tool (`docs/room/out/09-coder.md:12`), and the permission system refused a headless Chrome substitute (`docs/room/out/09-coder.md:9`). So every Browser check block is expected to come back as Not verified, and the owner runs it by hand (Final verification). If a browser tool becomes available (the `preview_*` tools, or another tool the user allows), the blocks run as written. Offline checks need hostname `localhost`. Some acceptance checks are covered only by Browser check items, so they stay unverified until a browser run: the measured part of UI-2, the FAB overlap part of UI-4, the offline part of UI-21, UI-24, and the keyboard, focus and tap-target parts of UI-25. This was already the case under the Revision 3 BC rule 8; Revision 4 does not change what is tested.
- A9. A Place is not marked visited when its plan is done (spec A7). Checklist items cannot be reordered (spec A8). Past days are allowed in the plan sheet (spec §4.7).

## Out of scope / out-of-scope observations
- Likely latent deadlock, from code reading only, not run: `restoreQueuedState` and `adoptUnsyncedLocal` call `queueMemory`/`sendToBackend`, which awaits `this.syncReady` while `initSync` is still running (`app.js:3093, 3113-3114, 3187, 3358`). The new date paths avoid it through `enqueueDirect`, and the date restore loop runs before the memory loop (R-PR-01). BC rule 5 keeps browser checks from triggering it. Fixing the memory/place paths is a separate job.
- Spec §7 calls "Đã lưu trên máy, sẽ đồng bộ khi có mạng." "existing", but `app.js` has no such string; the only sync-failure toast is "Chưa đồng bộ được. Sẽ thử lại tự động." (`app.js:3124`). The plan adds the first string for date saves only and leaves the second unchanged.
- Spec §4.8 shows "Thứ Bảy, 14/12/2026", but 14/12/2026 is a Monday. The tests use 19/12/2026 (a Saturday).

## Decision log
- D1 (planner, 2026-12-02): 4 milestones instead of the brief's 3 (Roadmap item 1). The UI (5 sheets, 3 segments, home card, tab) does not fit one milestone of ≤ 5 tasks that still ends runnable. The request allows 2–4 milestones per item (`docs/room/request.md:7`). Brief M2 becomes M2 (ideas) + M3 (planner); brief M3 (sync) becomes M4; R11 moves into M3 because it needs only local plans.
- D2 (planner): one `Dates` sheet with `Kind` + `DataJson` (see A6). New fields need no new columns. Existing sheets are untouched, and the sheet is created lazily by `getSheet_` on the first date write.
- D3 (planner): favourite/hidden states of built-in ideas sync too, as `date_idea` records with `source: "seed"`. This is slightly beyond R7 ("own ideas"); the cost is small and the couple shares one list.
- D4 (planner): Hẹn hò and its data are couple-only. Dates keys are returned only for a valid passcode (brief §8 assumption 2; spec A3).
- D5 (planner): capability detection. The client sends date entries only after an authenticated GET has returned the `datePlans`/`dateIdeas` arrays. Until then the entries stay queued, so an old backend never answers "ignored", which would drop them (`src/services/sync_engine.js:93-96`).
- D6 (planner): "Đã xong" and "Hủy buổi hẹn" take effect at once and their Hoàn tác applies the reverse change. Deletes use the existing delayed-commit `UndoQueue` (`app.js:1552`).
- D7 (planner): segment changes call `pushState` so Back returns to the previous segment (UI-3). The spec's "as Places filter does" does not match the code, where Places uses `replaceState` (`app.js:1703`). Category chips use `replaceState`.
- D8 (planner): seed item 36's note is reworded to "Hôm nay một đứa chọn, lần sau đổi lại." so no partner name sits in the seed (R1 "no real personal data"; spec §5 allows rewording).
- D9 (planner): "overdue" is derived from status and date, never stored (spec A4).
- D10 (planner): records created in M2/M3 carry `syncState: "pending"` from creation. In M4, `restoreQueuedState` queues every pending record that has no outbox entry, so nothing made before sync existed is left behind.

Revision 2 (2026-12-02). Source: `docs/reports/2026-12-01-review-dating-app-c1r1.md`, verdict NEEDS REVISION, 0 Blockers, 1 Major, 7 Minor. All eight findings are addressed.
- R-PR-01 (review PR-01, Major).
  - Conventions › BC rule 5 is rewritten. **5a BC cleanup** now also removes pending Moments and Places from the preview profile's localStorage, not only the outbox keys. It prints `true` only when no outbox key and no pending Moment or Place remain. **5b After-load check** is new: `journeyApp.memories.concat(journeyApp.places).filter((x) => x.syncState === "pending").length === 0` right after load. If it fails: cleanup + reload, then the full reset that the review proposed (`localStorage.clear()` + `indexedDB.deleteDatabase("kimthu-outbox")`) + step 4 again.
  - The Task 3.4 BC now makes the cleanup mandatory. The Task 4.3 and 4.4 BCs start with the 5b precondition.
  - The review's optional part is adopted. In Task 4.3, the date orphan loop in `restoreQueuedState` runs before the memory loop (`app.js:3113`), and a new ordering test checks this.
  - Code facts re-checked by the planner on 2026-12-02 at `3a70328`: `app.js:196` (`this.syncReady = this.initSync()`), `:3087` (`await this.restoreQueuedState()`), `:3113-3114` (orphan loops), `:3187` (`if (this.syncReady) await this.syncReady;`), `:2235` (geocoding marks Places pending in couple mode).
- R-PR-02 (review PR-02, Minor): Tasks 2.2 and 3.1 now name the glyph `icon("cloud-pending", {size: 14})`. `cloud` does not exist (`src/ui/icons.js:3, 21`).
- R-PR-03 (review PR-03, Minor).
  - Task 2.4: `removeIdeaLocally` adds the id to `pendingDeleteIds.idea`, and `commitIdeaDelete` / `undoIdeaDelete` delete it. Task 3.3 does the same for plans. This is the pattern at `app.js:1548, 1556, 1572`.
  - New controller tests: in Tasks 2.4 and 3.3, and a pull during the undo window in Task 4.3.
- R-PR-04 (review PR-04, Minor).
  - Task 3.2: `#save-date-btn` gets the Task 2.4 busy state (`aria-busy`, disabled, "Đang lưu…", reset in `finally`), with a BC that forces a failed save.
  - `#idea-pick-plan-btn` is now specified as `btn btn--primary btn--block` "Lên kế hoạch buổi hẹn", first in the stack (spec §4.6). A static test covers it.
- R-PR-05 (review PR-05, Minor).
  - New `linkedMemoryId(plan)` in Task 3.3. The templates get `opts.memoryId` only when the Moment still exists (Task 3.1 note), so a deleted Moment gives "Lưu thành khoảnh khắc".
  - Tests are added in Tasks 3.1 and 3.3, and a BC step in Task 3.4. `view-memory` refreshes if the Moment vanished.
- R-PR-06 (review PR-06, Minor): Task 4.3 `mergePulled` and `unsyncedPayloads` read `(data.deleted || {}).datePlans || []` (and the same for ideas), with a test where `deleted` is missing. Task 4.1 `isConfirmedByServer` now also uses the existing `const deleted = pulled.deleted || {}` (`sync_policy.js:61`). This is the same defect class; the planner extended the fix there on its own initiative.
- R-PR-07 (review PR-07, Minor): Task 4.4 README gets a rollback line, and its Done-when greps for it. The wording avoids "queued", because an entry sent just before the rollback is detected is dropped from the queue (`sync_engine.js:93-96`). Its local record stays pending and is queued again on the next load.
- R-PR-08 (review PR-08, Minor): the Global constraint on existing tests is reworded. The tab count is still the only changed expected value. Two named additions that make existing tests stricter are allowed (`NEW_CSS` += `dates.css`; emoji-test sources += `date_templates.js`). Nothing may be removed, weakened or skipped.

Revision 3 (2026-12-02). Source: `docs/reports/2026-12-01-review-dating-app-c1r2.md`, verdict NEEDS REVISION, 0 Blockers, 1 Major, 1 Minor. Both findings are addressed. Apart from the edits listed here, only the header (`Status`, `Revision`), Review focus item 4 (one clause on undo) and Conventions › Controller tests (the stub `undo`) changed, all for R-PR-09.
- R-PR-09 (review PR-09, Major).
  - Task 2.4 `undoIdeaDelete` and Task 3.3 `undoPlanDelete` now start with `if (!this.app.undo.cancel("date_idea:" + id)) return false;` / `… "date_plan:" + id …`, and restore nothing when `cancel` returns `false`. This is the first line of `undoMemoryDelete` (`app.js:1572`) and `undoPlaceDelete` (`app.js:2801`); `UndoQueue.cancel` is the only call that clears the timer (`src/services/undo_queue.js:31-38`). Both now return a boolean so the tests can check the late-undo case. Note: the review cites `app.js:1573` for the cancel line; on HEAD `3a70328` it is line 1572 (`:1573` deletes from `pendingDeleteIds`). It is the same code, one line off.
  - New non-DOM methods `deleteIdeaWithUndo(id)` (Task 2.4) and `deletePlanWithUndo(id)` (Task 3.3) now hold the `app.undo.schedule(...)` call that the DOM flow used to make inline. The tests "schedule the commit as the DOM flow does" (review's words) by calling the same method. Then a schedule key that differs from the cancel key fails the PR-09 test. This method is the planner's addition, beyond the review's literal text.
  - The restore now saves through `commitIdeas(next)` / `commitPlans(next)` without a changed record, so nothing is queued. The cited pattern also persists (`undoMemoryDelete`, `app.js:1576`). Revision 2 only said "puts `kept` back"; the PR-09 tests now also assert that the record is back in the store. This is a planner's clarification of the text that PR-09 asked to change.
  - Tests: the controller-test convention gets the stub `undo: new UndoQueue(timers)` built on the existing global fake `makeUndoTimers` (`tests/unit/services/test_undo_queue.js:3-14`). Tasks 2.4 and 3.3 get the review's check: delete, undo, `timers.advance(6000)`, then the record is present (in memory and in the store), there is no tombstone, and `queueDelete` was never called. A late-undo test (`false`, no restore) is added too. The Revision 2 assertions "`undoIdeaDelete` restores it" / "`undoPlanDelete` restores", which called undo with nothing scheduled, are replaced: under the cancel-first rule they would no longer restore, and they never waited past 5 s.
  - BC: after Hoàn tác, wait 6 s and the item is still there with no tombstone, in Task 2.4 (idea) and Task 3.3 (plan). The review asked for one BC; the planner added it to both, because both undo paths had the defect.
- R-PR-10 (review PR-10, Minor): the Global constraint on existing tests now allows three named stricter additions instead of two. The third is `REQUIRED_ICONS` += `calendar`, `star`, `shuffle`, `x-circle`, `coin` (`tests/unit/ui/test_icons.js:3-5`, Task 2.1), which the existing test at `test_icons.js:7` iterates. Task 2.1 itself is unchanged.

Revision 4 (2026-12-02). Source: `docs/reports/2026-12-01-triage-dating-app-m1-t1.md`, row BLOCKED, decision `replan`. Triage's reason, quoted: "The plan contradicts itself. It writes every browser check as a checkbox step … The router accepts `done` only when every step of the milestone is ticked (protocol §6) … So no fix inside the plan unblocks the coder, and every later milestone will block the same way." The triage has no `fix` rows, so nothing is folded in.
- T-BLOCKED (triage BLOCKED, replan).
  - Chosen: the triage's options (a) and (b) together. (a) The ten `- [ ] BC` steps (Tasks 1.4, 2.1, 2.3, 2.4, 3.2, 3.3, 3.4, 3.5, 4.3, 4.4) become **Browser check** blocks after each task's Steps: a bold heading "(not a step, never ticked; BC rule 8)" and plain bullets with no checkbox. The item text is unchanged, only de-indented by one level. (b) Blocks that were not run are the owner's manual checklist (Final verification), with a "By hand" line in BC step 1 (`python3 -m http.server 8765`, `http://localhost:8765`, DevTools).
  - Basis for (b): the brief itself gives "manual:" acceptance criteria for R5 and R6 (`docs/advice/2026-12-01-dating-app.md:35-36`), and its success criteria are checked by the owner on a phone (`:63`).
  - Option (c) stays open without a question: a coder that has a browser tool runs the blocks as written and quotes the results (BC rule 8).
  - Router basis: it counts only lines that match `^[ \t]*[-*][ \t]+\[ \]` as unticked steps (`/Users/kimvo/agent-skills/dev-room/room.py:226-229`, used at `:969-971`), so the plain bullets of a block do not hold a milestone open. After this revision, `grep -c "^- \[ \] BC" docs/plans/2026-12-01-dating-app.md` prints `0`, and the router's own `parse_plan` reports no format error, Milestone 1 at 18 of 18 steps ticked, and no unticked Milestone 1 step.
  - Also changed for this decision: Conventions › BC intro, BC step 3 ("the step" → "the item"), BC rule 8 (rewritten: where results go, what to do with and without a tool, a refused browser command counts as no tool); the coder note above the Conventions; the Done-when lines of the ten tasks, whose BC clause ("BC matches", "BC is clean (or …)") becomes "The Browser check is reported per BC rule 8" (Task 4.4 had no BC clause and gets the sentence added); Final verification; Assumption A8.
  - Unticked: nothing. Every other Milestone 1 step is ticked and verified (triage: "`sh scripts/test.sh` → exit 0, `258 passed, 0 failed`"), no M1 code has to be redone, and only the Task 1.4 BC checkbox was open; it is now a block. The coder's line in §Deviations ("the Task 1.4 BC step is not ticked") is the coder's record and is left as written; that step is now the Task 1.4 Browser check block.
  - No question to the user: the choice changes no scope, data or cost, because the approved Revision 3 already reported browser checks as Not verified when no tool was available (old BC rule 8, old A8, old Task 1.4 Done-when). The owner is away until 10:00 on 2/12/2026 (`docs/room/request.md:11`).
  - Not changed: every task's Files and Interfaces, every checkbox Step other than the ten former BC steps, the Requirement map, the UI checks map, and Milestones 2–4 apart from their BC blocks and Done-when lines. The header changed only in `Status` (→ DRAFT) and `Revision` (→ 4).

Revision 5 (2026-12-02). Source: `docs/reports/2026-12-01-triage-dating-app-m4-t6.md`, row BUG-02, decision `replan`, on `docs/reports/2026-12-01-bugs-dating-app-m4-r2.md`. Triage's words, quoted: "The plan causes this bug, so no fix inside it can close it." and "The fix is a design decision for the planner." The triage has no `fix` rows, so nothing is folded in. (The BUG-01 `fix` of the earlier triage `docs/reports/2026-12-01-triage-dating-app-m4-t5.md` is already in the code and in §Deviations. Task 4.5 does not depend on it, and its tests must keep passing.)
- T6-BUG-02 (triage BUG-02, replan).
  - **Chosen:** the triage's option (a), "a pull never confirms a date upsert, only a send reply does." In Task 4.1 Interfaces, the clause "`date_plan` → `idList(pulled.datePlans)` includes the id; `date_idea` → `idList(pulled.dateIdeas)`" is replaced by "`date_plan` and `date_idea` → always `false`". The new Task 4.5 makes the change (`src/services/sync_policy.js:75-76`) and adds the tests.
  - **Why (a):**
    - It closes both repro paths of the report: (B) an entry in backoff, and (C) an edit made during the GET. It also closes BUG-L1, a gated entry dropped by the first pull after a redeploy. After the change, no pull can remove a queued upsert, whatever the order of `reconcile` (`app.js:3324`) and `applyDatesData` (`app.js:3329`). So `app.js` does not change.
    - A resend is harmless. The backend upserts by id (`handleDateRecord_`, `google-apps-script.js:334-346`), and it answers an upsert onto a tombstone with `deleted: true` (`:339`). A date payload is a small JSON object with no photo (`datePlanPayload`, `src/services/date_plans.js:244-253`).
    - It changes two lines of code, with no change to the payload, the backend, a stored shape or `app.js`.
    - Its cost: when a send reached the server but its reply was lost, the entry is sent once more instead of being removed by the next pull. The resulting trade-off is recorded in A3.
  - **Why not (b)** (confirm only when the pulled row is at least as new): it needs a version in the payload. Task 4.1 keeps `updatedAt` out of the payload (Task 4.1 Interfaces, `datePlanPayload`: "never `syncState` or `updatedAt`"), a Task 4.1 test asserts that, and the backend sets `UpdatedAt` from its own clock (Task 4.2). So a client version would either be compared across two clocks, or need a new field in the backend sanitizers. A GET-start mark alone does not cover case B, where the entry was queued before the GET started.
  - **Why not (c)** (confirm only entries sent and not replaced since the GET started): in case B the entry was sent (and failed) before the GET, and was not replaced since. So (c) would still confirm it by id and drop it, unless "sent" meant "answered with success", which is (a).
  - **Deletes keep the tombstone confirmation.** A tombstone is final (Task 4.2 test 4: "a later upsert returns `deleted: true` and stays deleted"), so a pulled tombstone proves the delete for good.
  - **Moments/Places** (triage: "The planner decides whether the same id-only pattern for Moments/Places (`sync_policy.js:71-72`, existing before M4) is in scope"): not in scope for this job, for the three reasons below; the fourth bullet is the risk this leaves open.
    - The job is Roadmap item 1, and R8 keeps existing features and tests as they are.
    - The same change for them would flip baseline assertions (`tests/unit/services/test_sync_policy.js:41-42`, and `tests/unit/services/test_sync_engine.js:73-79`, which expects `reconcile` to remove `memory:m1`). The Global constraint on existing tests forbids that.
    - The pattern predates this job: the memory and place lines are the same at `3a70328`.
    - It is a pre-existing data-loss risk: an edit of a Moment or Place made while its earlier send is in backoff, or during a GET, can be dropped the same way. The owner can open a separate job for it. Task 4.5 test 1 asserts that their behaviour is unchanged.
  - **Test exception.** Lines `tests/unit/services/test_sync_policy.js:68-69` change from `assertTrue(…)` to `assertEqual(…, false, …)`. The triage noted that the append-only rule "forbids changing that test", and also: "Each option changes the Task 4.1 Interfaces and its test list." Those two lines were written in this job by Task 4.1 (they are uncommitted additions, not baseline tests), and they encode the rule that caused the bug. Keeping them would mean keeping that rule, or adding a second confirmation function and leaving `isConfirmedByServer` with a wrong doc and dead branches. The planner prefers to correct the interface openly. The Global constraints now name this as the only exception. Task 4.5 adds greps for it, because `git diff -- tests/ | grep -cE '^-[^-]'` cannot see a change to uncommitted lines.
  - **Unticked: nothing in Tasks 4.1–4.4.** Their recorded work stays valid (outbox keys, delete confirmation, the `canSend` gate, payloads, backend, integration, README, version 7.5), except the two `isConfirmedByServer` lines and the two test lines. Task 4.5 changes those under its own unticked steps. Unticking the compound Task 4.1 steps would ask the coder to redo work that does not change. Task 4.1's Interfaces say that the code keeps the Revision 4 rule until Task 4.5 is ticked. Task 4.5's last step re-runs the Task 4.4 final checks, so Milestone 4 ends with the fix verified.
  - **No version bump.** Version 7.5 has not been released: Milestone 4 is uncommitted, and nothing is deployed. `sw.js` serves same-origin files stale-while-revalidate (`sw.js:83-91`: it returns the cached copy and stores the network copy). So a browser that loaded the working tree gets the new `sync_policy.js` on its next load.
  - **Not covered:** BUG-L3 (Low, a pull between a local edit and its `enqueue`) is not part of this triage, so the plan leaves it as it is.
  - **Also changed for this decision:** the header (`Status` → DRAFT, `Revision` → 5); UI checks (UI-21 += 4.5); Global constraints (the exception); Review focus item 6; the Requirement map (R6, R7 += 4.5); the File map (`sync_policy.js` row, test row); the Milestone 4 "Ends with" line; Task 4.1 Interfaces; A3. Milestones 1–3 are unchanged.
  - **No question to the user:** the triage gave the choice to the planner, and the choice changes no scope, stored data or cost.

## Deviations (filled by coder)
- M1: none to the code design. Process note: for Tasks 1.2, 1.3 (plans) and 1.4 the failing-test run was done after the implementation, by temporarily moving the new source file away (the runner then stops at load; for `vi_format.js` it showed `256 passed, 2 failed`).
- M1: the Task 1.4 BC step is not ticked: no `preview_*` tool was available (BC rule 8).
- M3 (Tasks 3.2-3.5): process note: the controller tests and static tests were written after the implementation. The failing run was then done by temporarily restoring the HEAD versions of `src/ui/dates_controller.js`, `app.js` and `index.html` (the files were restored afterwards): `315 passed, 28 failed`. Note that the `jsc` runner exits 0 even when tests fail, so the summary line is the evidence, not the exit code.
- M3, Task 3.4: `finishDone` passes `app.celebrate` a rect snapshot of the card (`{ getBoundingClientRect: () => rect }`) taken before `completePlan`, instead of the card element itself. The card leaves the Sắp tới list on re-render, and a detached element gives a 0,0 rect, so the heart burst would start in the top-left corner. Same intent as the plan ("find the card element first").
- M3, Task 3.2: `#date-modal` and the `#idea-pick-plan-btn` button were already in `index.html` when this run started (left by an earlier partial run, with their steps unticked); they match the plan's ids and markup, so they were kept.
- M3: the Browser check blocks of Tasks 3.2-3.5 were not run: no `preview_*` tool was available (BC rule 8). They are not ticked and not edited.
- M4, Task 4.3: `queueRecord` / `queueDelete` resolve at once when `app.sendToBackend` is not a function. The existing controller tests build their stub app with `dcApp()`, which has no `sendToBackend`, and many of them do not override `queueRecord`; existing tests may not be edited, so the guard keeps them passing unchanged. In the real app `sendToBackend` always exists, so the plan's behaviour is unchanged there.
- M4, Task 4.3: the offline save toast ("Đã lưu trên máy, sẽ đồng bộ khi có mạng.") was already in `src/ui/dates_controller.js` from M2/M3 (`TOAST_OFFLINE`, used in `submitIdeaForm` and `afterPlanSaved`), so no change was needed for it.
- M4, Task 4.3: `mergePulled` assigns a list only when its save succeeded, and also calls `refreshDetail()` (as `commitPlans` does) so an open plan detail shows the server change. Small helpers `rememberDeletedIds` and `deltaOptions` were added to keep the methods short.
- M4: the Browser check blocks of Tasks 4.3 and 4.4 were not run: no `preview_*` or other browser tool was available (BC rule 8). They are not ticked and not edited.
- M4, BUG-01 fix (triage `docs/reports/2026-12-01-triage-dating-app-m4-t5.md`): `flush()` is no longer declared `async` but still returns a `Promise<void>` (the running pass's promise, shared by concurrent callers); the pass loop moved into two new private helpers, `runPasses` and `flushPass`, and the constructor sets `flushPromise`/`flushAgain`. Test (a) is split in two: one where `flush()` is called again after the v2 enqueue (the extra pass sends and confirms v2), and one with no second `flush()` (v2 stays queued, payload v2, no `onConfirmed`).
