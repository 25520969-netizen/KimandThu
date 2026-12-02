# Bug Report: dating-app-job4, Milestone 3 (Đồng bộ câu trả lời giữa hai điện thoại)

- **Date:** 2026-12-02
- **Project / commit:** /Users/kimvo/Applications/KimandThu @ a9674bd + uncommitted Milestone 3 working tree
- **Scope:** coder's changed files from `docs/room/out/12-coder.md` (`src/services/sync_policy.js`, `google-apps-script.js`, `src/ui/questions_controller.js` sync seam, `app.js` sync wiring, `README.md`, `index.html`/`sw.js` version) and their direct callers (`src/services/sync_engine.js` flush/attempt, `src/services/sync_merge.js`, `src/services/couple_questions.js` `answerPayload`/`saveAnswer`, `src/adapters/dates_store.js` load/save), checked against plan Tasks 3.1–3.4
- **Summary:** Critical 0 · High 0 · Medium 0 · Low 3

## Method
| Command | Result |
|---------|--------|
| `sh scripts/test.sh` (full output to scratch file) | last line `683 passed, 0 failed`; 0 `FAIL` lines (`grep -c FAIL` → 0); shell exit 0 (not evidence under `jsc`, plan Conventions) |
| `sh scripts/test.sh \| grep -E "^[0-9]+ passed, 0 failed$"; echo "exit=$?"` | `683 passed, 0 failed`, `exit=0` |
| `git diff -- src/services/sync_policy.js google-apps-script.js app.js src/ui/questions_controller.js` | read in full; matches Task 3.1–3.3 Interfaces |
| `git diff e3370a9 -- tests/ \| grep -E '^-[^-]'` | exactly 8 lines (E1, E2, E3–E8) |
| `grep -n "8\.4" sw.js index.html` | `sw.js:6` `CACHE_VERSION = "8.4"`; `index.html` assets `?v=8.4` |
| `grep -n "manual redeploy required\|answers\|Hỏi nhau" README.md` | feature line `:13`, architecture `:25,27,32,33`, Dates note `:49`, redeploy `:63`, rollback `:65`, privacy `:86` |
| not executed: Task 3.3 Browser check | no browser tool |
| not executed: real Apps Script deployment | out of role; backend tested with in-memory fakes only |

Static analysis covered: `src/services/sync_policy.js` (diff), `google-apps-script.js:266-290, 385-460, 544-596`, `app.js:181, 198-211, 1734-1744, 3193-3240, 3313-3380, 3405-3425, 3541-3560`, `src/ui/questions_controller.js:40-123, 270-285`, `src/services/sync_engine.js:75-140`, `src/services/sync_merge.js` (whole), `src/services/couple_questions.js:1-167`, `src/adapters/dates_store.js:59-97`, `src/ui/wishes_controller.js:91-98` (pattern comparison), new tests in `tests/unit/ui/test_questions_controller.js` (diff).

Checked and found correct (no finding):
- Gate: `canSend` adds `isAnswerOutboxKey` (`app.js` initSync); `flushPass` filters by `canSend` per entry, so a gated answer does not block other entries (`src/services/sync_engine.js` `flushPass`).
- A pull never confirms an answer upsert (`sync_policy.js` `isConfirmedByServer`); pending ids are skipped by `applyDelta` for both upserts and server tombstones.
- `isRetiredOutboxKey` matches only `chat:`/`note:`, so `answer:` entries are not purged.
- `initQuestions()` runs before `initSync()` (`app.js:199`, `:211`), so the orphan loop in `restoreQueuedState` sees loaded answers.
- `applyAnswersData` returns for guests and `questions: null`, never calls `sendToBackend`, saves the flag only on change, flushes once on becoming ready.
- Backend: `answers`/`deleted.answers` only inside `if (isAuth)`; `Title` via `sheetText_`; header line untouched; no delete handler, so `delete_answer` gets `ignored`.

## Findings

No Critical, High or Medium findings.

## Low-severity items
| ID | Location | Issue |
|----|----------|-------|
| BUG-L1 | `google-apps-script.js:424`, `src/services/sync_engine.js` `attempt`, `src/ui/questions_controller.js:99-108` | (Confirmed by reading; plan-mandated by Task 3.2 test 3) If the owner marks an answer row deleted by hand, a later upsert of the same deterministic id `ans-<deck>-<day>-<who>` gets `{status:"success", deleted:true}`; the engine treats it as success and `markSynced` clears "Chưa đồng bộ", but the row is not written. A delta pull does not report the tombstone again (the row's `UpdatedAt` is unchanged), so the phone shows a "synced" answer that the partner never receives. Trigger needs a manual sheet edit. |
| BUG-L2 | `app.js:3405-3425` (`applyPulledData`), `app.js` `applyAnswersData` | (Possible, not reproduced) `syncCursor` advances on every pull even when `applyAnswersData` returned early (`this.questions` null in that run, or a rollback to the old script). Answers written to the sheet before that cursor are not pulled again by later delta pulls, because becoming ready on a delta pull (`since > 0`) does not trigger a full pull. Same pattern as `applyWishesData`. |
| BUG-L3 | `google-apps-script.js` `collectDates_` (`Object.assign({}, parsed, { id, updatedAt })`) | Answers pulled from the server and stored locally for the first time have their keys in the order `deck, day, questionId, who, text, choice, createdAt, id, updatedAt`, while the plan's Data model says "keys in exactly this order" with `id` first. No code found that depends on key order (`applyDelta`'s `changed` compare stays stable because `mergeFields` keeps the local order), so there is no functional effect today. |

## Test gaps
- No test covers an `answer` upsert that gets `deleted: true` back on the client side (BUG-L1) — `tests/unit/app/test_journey_app.js`
- No test of `applyAnswersData` becoming ready on a delta pull while older answer rows exist on the server (BUG-L2).

## Not verified
- Task 3.3 Browser check (outbox key in `journeyApp.syncEngine.keys()`, "Chưa đồng bộ", reload re-queue): not run, no browser tool.
- Real Apps Script behaviour (Sheets auto-converting the `Date` cell, quotas): in-memory fakes only.
