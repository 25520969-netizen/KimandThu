# Kim & Thư 💕

A single-page PWA for a couple: love counter, Moments timeline, Places wishlist and a gentle care reminder. Static files on GitHub Pages; Google Apps Script + Google Sheets/Drive as the backend.

## Features

- **Moments** feed or 3-column grid, month separators, "Ngày này năm xưa", milestone countdown (every 100 days and each anniversary), photo placeholder for photo-less memories.
- **Places** wishlist with GPS tools (nearest, "have we been here?", add current spot); marking a place visited offers to save a linked moment.
- **Period care** with a recorded history, predictions from the mean of recent cycles shown as a date window, a once-a-day alert, and data synced between both phones (couple-only).
- **Hẹn hò** (couple-only): ý tưởng hẹn hò, bốc ngẫu nhiên, lên kế hoạch, Sắp tới/Đã qua, xong → lưu khoảnh khắc, thẻ buổi hẹn sắp tới. Plans, own ideas and the favourite/hidden state of built-in ideas sync between both phones once the new backend is deployed (see below).
- **Lịch & ngày đặc biệt** (couple-only, Hẹn hò › Lịch): month calendar of plans, moments and love milestones; special days (birthdays, anniversaries) with yearly repeat, countdown and reminder cards on the Moments page. Special days sync between both phones once the new backend is deployed (see below).
- **Ước mơ chung** (couple-only, Hẹn hò › Ước mơ chung): a shared bucket list (Muốn thử, Muốn đi, Muốn có, Khác) with per-wish counters and overall progress; a wish can link a Place, become a planned date and be finished into a Moment. Wishes sync between both phones once the new backend is deployed (see below).
- **Hỏi nhau** (couple-only, Hẹn hò › Hỏi nhau, and the "Câu hỏi hôm nay" card on Moments): one question and one "Bạn chọn gì?" a day, the same on both phones; each person's answer stays hidden from the other until both have answered; past days in "Đã hỏi"; a "Thật lòng hay thử thách" card deck to play together. Answers sync between both phones once the new backend is deployed (see below).
- Bottom tab bar, bottom-sheet forms, pinch-zoom, reduced-motion support, offline viewing through a service worker.

## Architecture

```
index.html + app.js + styles.css          UI (vanilla JS)
src/utils/       safe_url, local_date, vi_format   pure helpers
src/services/    period_cycle, sync_*, geo_policy, spaced_queue   pure logic (unit tested)
src/services/    date_ideas_seed, date_ideas, date_plans   Hẹn hò: built-in ideas, idea and plan logic, sync payloads
src/services/    calendar_month, special_days   Lịch: month grid and day math, special days (repeat, countdown, reminders, payload)
src/services/    wishes   Ước mơ chung: wish logic, counters, links, sync payload
src/services/    question_seed, couple_questions   Hỏi nhau: built-in questions and cards, answer logic, sync payload
src/adapters/    outbox_store              IndexedDB outbox (memory fallback)
src/adapters/    dates_store               Hẹn hò plans/ideas, special days, wishes and answers in localStorage (backup of unreadable data)
src/ui/          app_shell, register_service_worker   tab bar, sticky counter, service worker registration
src/ui/          date_templates, dates_controller   Hẹn hò screens, sheets, home card, sync seam
src/ui/          calendar_templates, calendar_controller   Lịch screen, special-day sheet and list, reminder cards, sync seam
src/ui/          wish_templates, wishes_controller   Ước mơ chung screen, sheets, sync seam
src/ui/          question_templates, questions_controller   Hỏi nhau screen, home card, sync seam
src/styles/      app_shell.css, dates.css, calendar.css, wishes.css, questions.css  mobile shell, feed/grid, bottom sheets, Hẹn hò, Lịch, Ước mơ chung, Hỏi nhau, accessibility overrides
sw.js                                      service worker (precache + stale-while-revalidate)
google-apps-script.js                      backend (deployed separately, see below)
tests/           unit tests                scripts/test.sh
```

**Sync model (local-first).** Every write is saved locally, queued in a durable outbox (IndexedDB) and sent to the backend with retry/backoff. The backend upserts by `id`, so retries are safe, and deletes are tombstones, so other devices learn about them. The client pulls only changes (`?since=`) and never infers a deletion from absence. Items not yet confirmed show a "⏳ chưa đồng bộ" badge. Polling pauses in hidden tabs and slows when idle.

## Deploy the backend (Google Apps Script)

1. Create a Google Sheet, then **Extensions → Apps Script**. Paste the content of `google-apps-script.js`.
2. **Project Settings → Script properties → Add** `APP_PASSCODE` = a random secret of at least 12 characters. Without it every request is refused (fail-closed). Never commit this value.
3. Run `capQuyenTruyCapDrive` once from the editor and grant the Drive/Sheets permissions.
4. **Deploy → New deployment → Web app**: *Execute as* **Me**, *Who has access* **Anyone**. Copy the `/exec` URL.
   - After changing the script, use **Deploy → Manage deployments → Edit → New version**, or create a new deployment if the old URL must stop working.
5. In the app, **Cài đặt → Link Google Apps Script Backend**: paste the `/exec` URL. Both phones must enter the passcode once.
6. Sheets are created automatically (`Memories`, `Places`, `Period`, and `Dates` on the first Hẹn hò write; `Dates` also holds special days as rows with Kind `day`, wishes as rows with Kind `wish` and Hỏi nhau answers as rows with Kind `answer`). The old `Tasks` sheet is only kept for legacy clients.

**Updating to the Hẹn hò version (manual redeploy required).** After updating to this version, the owner must paste the new `google-apps-script.js` and redeploy manually (**Deploy → Manage deployments → Edit → New version**, keeping the same URL). Until then, plans and ideas stay on each phone with "Chưa đồng bộ", while Moments, Places and Bé keep syncing. Before redeploying, check that the spreadsheet has no unrelated sheet named `Dates`.

To roll back, redeploy the previous Apps Script version (**Deploy → Manage deployments → Edit →** pick the previous version). The old script ignores the leftover `Dates` sheet. Plans and ideas stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again.

**Updating to the Lịch version (manual redeploy required).** Special days need the newest `google-apps-script.js`. The owner must paste it and redeploy manually (**Deploy → Manage deployments → Edit → New version**, keeping the same URL). Until then, special days stay on each phone with "Chưa đồng bộ", while plans, ideas, Moments, Places and Bé keep syncing. No new sheet or column is added: special days are rows with Kind `day` in the existing `Dates` sheet.

To roll back, redeploy the previous Apps Script version. The old script ignores the Kind `day` rows, and special days stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again.

**Updating to the Ước mơ version (manual redeploy required).** Wishes (Ước mơ chung) need the newest `google-apps-script.js`. The owner must paste it and redeploy manually (**Deploy → Manage deployments → Edit → New version**, keeping the same URL). Until then, wishes stay on each phone with "Chưa đồng bộ", while plans, ideas, special days, Moments, Places and Bé keep syncing. No new sheet or column is added: wishes are rows with Kind `wish` in the existing `Dates` sheet.

To roll back, redeploy the previous Apps Script version. The old script ignores the Kind `wish` rows, and wishes stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again.

**Updating to the Hỏi nhau version (manual redeploy required).** Answers (Hỏi nhau) need the newest `google-apps-script.js`. The owner must paste it and redeploy manually (**Deploy → Manage deployments → Edit → New version**, keeping the same URL). Until then, answers stay on each phone with "Chưa đồng bộ" and each phone sees only its own answers, while plans, ideas, special days, wishes, Moments, Places and Bé keep syncing. No new sheet or column is added: answers are rows with Kind `answer` in the existing `Dates` sheet.

To roll back, redeploy the previous Apps Script version. The old script ignores the Kind `answer` rows, and answers stay on each phone, marked "Chưa đồng bộ", until the new version is deployed again.

To rotate the passcode: change `APP_PASSCODE`. Phones notice on the next sync, return to guest mode and ask for the new one.

## Develop & test

```bash
scripts/test.sh                 # Node if installed, otherwise macOS jsc
python3 -m http.server 8000     # then open http://localhost:8000
scripts/bump_version.sh 4.7     # bump the cache-busting version everywhere
```

The Apps Script is tested against in-memory fakes of Sheets/Drive/Lock (`tests/unit/backend`). Real-deployment behaviour (CORS readability of POST responses, quotas) must still be checked manually: add a memory while offline, reload, go online and watch the badge disappear.

## Security notes

- The site and repo are public. Secrets live only in Script properties and in each user's head/device.
- Guests can read the Moments timeline and Places; period data needs the passcode.
- Hẹn hò plans and ideas need the passcode too, like period data: the backend returns them only to an authenticated request and refuses unauthenticated writes.
- Special days (Lịch) need the passcode too, like plans: only an authenticated request gets them, and unauthenticated writes are refused.
- Wishes (Ước mơ chung) need the passcode too, like plans: only an authenticated request gets them, and unauthenticated writes are refused.
- Answers (Hỏi nhau) need the passcode too, like plans: only an authenticated request gets them, and unauthenticated writes are refused. Hiding the partner's answer until both have answered is a screen rule between two people who share the passcode, not a secret: tapping "Đổi" and choosing the other name shows that person's saved answers on this phone.
- All URLs rendered into HTML pass an `https`-only allow-list and are escaped; a Content-Security-Policy restricts scripts to this origin (no inline scripts or handlers; keep it that way — `tests/unit/ui` checks it).

## Known limitations

- A shared passcode is not per-user authentication. For stronger privacy use a backend with real accounts.
- Public Nominatim/OSRM servers are rate-limited by the client (≥ 1 s apart, cached) but remain best-effort.
- Period predictions are reminders, not medical advice or contraception.
