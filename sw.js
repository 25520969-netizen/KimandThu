/**
 * Service worker: precaches the app shell so the timeline opens offline, and serves
 * same-origin files stale-while-revalidate. Backend and map APIs are never cached
 * (they are cross-origin and carry private data).
 */
const CACHE_VERSION = "8.2";
const CACHE_NAME = `kimthu-shell-${CACHE_VERSION}`;
const SHELL_FILES = [
  "./",
  "index.html",
  "src/styles/tokens.css",
  "src/styles/base.css",
  "src/styles/components.css",
  "src/styles/shell.css",
  "src/styles/moments.css",
  "src/styles/places.css",
  "src/styles/be.css",
  "src/styles/dates.css",
  "src/styles/calendar.css",
  "src/styles/wishes.css",
  "src/styles/questions.css",
  "app.js",
  "manifest.json",
  "assets/app-icon.jpg",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/images/memory1.jpg",
  "assets/images/memory2.jpg",
  "assets/images/memory3.jpg",
  "src/utils/safe_url.js",
  "src/utils/local_date.js",
  "src/utils/drive_image.js",
  "src/utils/escape_html.js",
  "src/utils/vi_format.js",
  "src/services/period_cycle.js",
  "src/services/sync_merge.js",
  "src/services/sync_policy.js",
  "src/services/sync_engine.js",
  "src/services/spaced_queue.js",
  "src/services/geo_policy.js",
  "src/services/period_history.js",
  "src/services/milestones.js",
  "src/services/undo_queue.js",
  "src/services/date_ideas_seed.js",
  "src/services/date_ideas.js",
  "src/services/date_plans.js",
  "src/services/calendar_month.js",
  "src/services/special_days.js",
  "src/services/wishes.js",
  "src/services/question_seed.js",
  "src/services/couple_questions.js",
  "src/adapters/outbox_store.js",
  "src/adapters/dates_store.js",
  "src/ui/theme_init.js",
  "src/ui/icons.js",
  "src/ui/petal_canvas.js",
  "src/ui/templates.js",
  "src/ui/date_templates.js",
  "src/ui/calendar_templates.js",
  "src/ui/wish_templates.js",
  "src/ui/question_templates.js",
  "src/ui/cycle_ring.js",
  "src/ui/overlay_stack.js",
  "src/ui/route.js",
  "src/ui/dialog_queue.js",
  "src/ui/confirm_sheet.js",
  "src/ui/action_menu.js",
  "src/ui/dates_controller.js",
  "src/ui/calendar_controller.js",
  "src/ui/wishes_controller.js",
  "src/ui/questions_controller.js",
  "src/ui/app_shell.js",
  "src/ui/register_service_worker.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isCacheable(request) {
  const url = new URL(request.url);
  return request.method === "GET" && url.origin === self.location.origin;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (!isCacheable(request)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || cache.match("index.html"));
      return cached || network;
    })
  );
});
