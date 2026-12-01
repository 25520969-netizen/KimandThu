# Brief: KimandThu to a complete couples dating app (job 1: Date ideas + Date planner)

- **Date:** 2026-12-01
- **Project:** /Users/kimvo/Applications/KimandThu
- **Status:** CONFIRMED by user (the request in `docs/room/request.md` already fixes scope, constraints and direction; no questions needed)

## 1. Goal
Grow the Kim & Thư PWA into a complete dating app for a couple, in ordered jobs. This job delivers only Roadmap item 1: a date-ideas bank and a date planner (plan a date, see upcoming and past dates, finish a date into a Moment). Why now: the owner tests at 10:00 on 2/12/2026 and the app must run after every milestone.

## 2. Users & context
Two people (Kim and Thư), each on their own phone (iPhone Safari/home-screen PWA), several times a week, often offline. Data is shared between the two phones through the Apps Script backend; the site and repo are public. UI language is Vietnamese.

## 3. Current state (evidence)
- Vanilla JS SPA, no build step: `index.html`, `app.js`, `sw.js`; serve with `python3 -m http.server`; README lists `scripts/test.sh` and `scripts/bump_version.sh` — `README.md`
- Features today: love-day counter, Moments (feed/grid, "Ngày này năm xưa", milestone countdown), Places (wishlist, GPS, visited offers a linked Moment), period care (`#be` route), bottom tab bar — `README.md`, `src/ui/route.js`
- Routes are hash routes via pure `parseRoute/buildHash` (`#places`, `#places/visited`, `#be`) — `src/ui/route.js:19-22`
- Pure logic lives in `src/services/` (period_cycle, sync_*, milestones, geo_policy, spaced_queue, undo_queue), each with a test under `tests/unit/` — file tree
- Sync is local-first: durable IndexedDB outbox, upsert by `id`, tombstone deletes, `?since=` pull — `README.md`, `src/adapters/outbox_store.js`, `src/services/sync_engine.js`, `src/services/sync_merge.js`
- Backend sheets: Memories, Places, Period, legacy Tasks; "new columns always at the END so old sheets still read"; doPost upserts by id, doGet supports `?since=` — `google-apps-script.js:24-30`, lines 8-11
- Backend tested with in-memory fakes — `tests/unit/backend/test_apps_script.js`
- Service worker precache, `CACHE_VERSION = "7.1"` — `sw.js:6`
- Design system: `src/styles/tokens.css`, "Kẹo Bông" and "card boxes" specs — `docs/advice/2026-11-15-design-keo-bong.md`, `docs/advice/2026-11-19-design-card-boxes.md`; styles per feature in `src/styles/moments.css`, `places.css`, `be.css`
- Templates/escaping/CSP are tested — `src/ui/templates.js`, `tests/unit/ui/test_templates.js`, `tests/unit/ui/test_static_assets.js`
- Chat and timed notes were removed in the last redesign; do not bring them back — git log `88b301b`

## 4. Requirements
Screens and user tasks (visual design is left to the ui-designer): a "Hẹn hò" area reachable from the tab bar or a clear entry point (planner decides placement without crowding the bar), with: (a) Ideas bank list with category filter and a "random idea" action; (b) Add/edit idea sheet; (c) Date planner: create a date plan from an idea or from scratch (title, day and time, place optional link to an existing Place, short checklist of things to prepare, optional budget note, notes); (d) Upcoming and Past dates list; (e) Mark a date done, which offers to save a linked Moment (same pattern as Places visited).

| ID | Priority | Requirement | Acceptance criterion (testable) |
|----|----------|-------------|---------------------------------|
| R1 | Must | Ideas bank with a built-in seed of fake/generic Vietnamese date ideas in categories (e.g. ăn uống, ngoài trời, ở nhà, sáng tạo, tiết kiệm) | Unit test: seed has at least 30 unique ideas, each with id, title, category; no real personal data |
| R2 | Must | User can add, edit, delete own ideas and mark favourite; seed ideas can be hidden or copied, not corrupted | Unit tests on the pure idea service (add/edit/delete/favourite/hide) |
| R3 | Must | "Random idea" picks one by filter (category, budget, indoor/outdoor if modelled), avoiding the last few shown | Unit test with injected random function: deterministic, never repeats within the recent window while others exist |
| R4 | Must | Date plan: create, edit, delete, list Upcoming (soonest first) and Past (latest first); status planned/done/cancelled | Unit tests for sorting, status transitions, and local-date handling (use `src/utils/local_date.js`, no timezone off-by-one) |
| R5 | Must | Finishing a date offers "save as Moment" prefilled from the plan; declining loses nothing | Test of the prefill function; manual: the Moment appears linked and the plan shows done |
| R6 | Must | Ideas and plans work fully offline, are saved locally first, and are queued in the outbox | Unit tests for outbox enqueue/merge of the new record types; manual: add a plan offline, reload, still there |
| R7 | Must | Plans and own ideas sync between the two phones with upsert by id and tombstone deletes; backward compatible | `tests/unit/backend` tests with fakes: new sheet is created lazily, old clients (no new fields or actions) still pass all existing backend tests; GET without new params returns the old shape plus only additive keys; the report states a manual redeploy of Apps Script is needed |
| R8 | Must | Existing features and data untouched: all existing tests stay green, existing sheets/columns unchanged | `sh scripts/test.sh` exit 0 before and after each milestone |
| R9 | Must | New screens use `tokens.css` and the Kẹo Bông / card-box style; CSP kept (no inline script or handler); all user text escaped via existing helpers | Existing static-asset and template tests pass; new template tests cover escaping |
| R10 | Must | Service worker precaches new files; version bumped when assets change | `scripts/bump_version.sh` run; static-asset test lists new files; offline load works |
| R11 | Should | A date plan in the next 24h shows a gentle in-app card on the home screen | Unit test of "next upcoming date" selection |
| R12 | Should | Link a plan to an existing Place and pre-fill from a Place; link idea to a Place | Pure-function test for link resolution when the Place is deleted (no crash) |
| R13 | Won't (now) | Push notifications, calendar export, reminders outside the app | — |

## 5. Chosen direction
Ideas bank plus date planner first, because it is the core loop of a dating app (decide, plan, do, remember) and reuses existing patterns: Places for linking, Moments for the memory, outbox for sync. It is the lowest-risk way to add real new value while keeping the app runnable at every step.

### Alternatives considered
- Calendar and important-date reminders first — rejected: valuable but it needs the planner's data model to be meaningful, so it follows as item 2.
- Couple questions/games first — rejected: fun but less central, and it needs a large content set; later.
- Pure UI refresh of existing screens — rejected: the request asks for new features and says the existing core is already kept.

## 6. Constraints
- Vanilla JS, no framework, no build step; run with `python3 -m http.server 8765`; tests via `sh scripts/test.sh` (macOS jsc, no Node); all tests green; new logic gets tests.
- Keep CSP; offline-first via service worker; bump cache version with `scripts/bump_version.sh` when assets change.
- Backend `google-apps-script.js` holds real data: never call the real API to write, never change the default `apiUrl`, never use or write any secret. Changes must be backward compatible (new sheet/columns appended only; old clients unaffected), tested with fakes in `tests/unit/backend`, and the report must say a manual redeploy is required. The client must keep working (local only) if the backend is not yet redeployed (unknown action/new sheet missing must not break sync of Moments/Places/Period).
- No deploy, no push to main, no new accounts or external services. All sample and test data fake.
- Every milestone leaves the app runnable (owner tests at 10:00 on 2/12/2026).
- Do not delete or rewrite existing data or the stored shape of existing records.

## 7. Success criteria
- `sh scripts/test.sh` exits 0 with new tests for ideas, plans, selection, and backend fakes.
- Owner can, on a phone: browse ideas, tap random, plan a date, see it in Upcoming, mark it done, save it as a Moment, with airplane mode on.
- Existing Moments, Places, period care and counter behave exactly as before.
- Both phones converge on the same plans after the backend is redeployed manually.

## 8. Assumptions & open questions
- Assumption: sync of new data types reuses the existing outbox/sync engine with a new record type and one new sheet appended lazily (e.g. "Dates"); the planner must check `src/services/sync_engine.js` and the backend routing to confirm. Impact if wrong: milestone 3 grows; fall back to local-only with sync deferred and say so.
- Assumption: no passcode/guest rule change; planned dates are couple data, so treat like period data (passcode needed to read) unless the planner finds the Moments/Places guest model is simpler. Impact if wrong: privacy of plans; planner should flag it for the plan-reviewer.
- Assumption: navigation entry fits the existing tab bar without removing a tab (planner/ui-designer decide, e.g. entry from home or Places).
- Open (not blocking): exact seed idea list wording; the ui-designer and planner decide.

## 9. Later / not now
- Push notifications, calendar file export, widgets.
- Chat and timed notes (removed deliberately).

## 10. Decision log (Q&A, compact)
- Q: scope and first item? → A: the request fixes the constraints and asks the advisor to choose the first Roadmap item; chosen: ideas bank + date planner.

## Roadmap
Ordered by value; each item is packable into 2-4 milestones. This job does only item 1.

1. **Ideas bank + Date planner** (this job, 3 milestones)
   - M1: pure services (ideas, plans, random picker, date sorting) with unit tests, local storage, seed data; no UI change beyond a hidden/entry stub; app stays green.
   - M2: UI screens (ideas list, add/edit sheet, planner list, plan sheet, done flow offering a Moment), styles in Kẹo Bông, routes, SW precache, version bump, template/CSP tests.
   - M3: sync: outbox record types, additive backend handling and lazily created sheet, fake-based backend tests incl. old-client compatibility, README note on manual redeploy; home card for the next date (R11).
2. **Lịch & nhắc ngày quan trọng** (3 milestones): calendar view of dates, plans and moments; custom important dates (birthdays, anniversaries) with yearly repeat and countdown; in-app reminder cards; builds on item 1's date logic and `milestones.js`.
3. **Bucket list của cặp đôi** (2-3 milestones): shared goals (to try, to go, to buy) with progress and completion that can become a Moment or a planned date; link to Places and the planner.
4. **Câu hỏi và trò chơi cho cặp đôi** (3-4 milestones): daily question with both answers revealed together, "would you rather", truth/dare style cards from a fake seed set; answers synced, history viewable.
5. **Tổng kết và sao lưu** (2-3 milestones): stats (dates done, places visited, moments per month), "year together" recap card, local JSON export/import backup of couple data (no external service).
