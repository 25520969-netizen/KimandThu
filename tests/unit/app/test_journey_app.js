// Methods of JourneyApp that do not need a DOM: loads the real app.js with stubs.

const journeyAppSource = readText("app.js");
const noop = () => {};
const JourneyAppClass = new Function(
  "document", "window", "localStorage", "safeUrl", "computeCycle", "formatLocalDate", "resizeDriveThumbnail", "normalizeHistory",
  `${journeyAppSource}\n;return JourneyApp;`
)({ addEventListener: noop }, { addEventListener: noop }, {}, safeUrl, computeCycle, formatLocalDate, resizeDriveThumbnail, normalizeHistory);
const app = Object.create(JourneyAppClass.prototype);

test("extractCoordinates: lat/lon query (BUG-05)", () => {
  assertEqual(app.extractCoordinates("https://maps.apple.com/?lat=10.773347&lon=106.706346"), { lat: 10.773347, lng: 106.706346 });
  assertEqual(app.extractCoordinates("https://example.com/?lat=10.5&lng=106"), { lat: 10.5, lng: 106 });
});

test("extractCoordinates: other formats and empty input still work", () => {
  assertEqual(app.extractCoordinates("https://www.google.com/maps?q=10.773347,106.706346"), { lat: 10.773347, lng: 106.706346 });
  assertEqual(app.extractCoordinates("10.776889, 106.695444"), { lat: 10.776889, lng: 106.695444 });
  assertEqual(app.extractCoordinates(""), null);
  assertEqual(app.extractCoordinates(null), null);
  assertEqual(app.extractCoordinates("Hồ Con Rùa"), null);
});

test("formatLocationBadge: attribute-breaking URL becomes inert text (SEC-03)", () => {
  const html = app.formatLocationBadge('x (https://a.b/"onmouseover="alert(1))');
  assertTrue(html.indexOf("<a ") === -1, "no anchor is produced");
  assertTrue(html.indexOf('"onmouseover') === -1, "quote is escaped");
});

test("formatLocationBadge: valid https link keeps the anchor", () => {
  const html = app.formatLocationBadge("Quán (https://maps.google.com/?q=1,2)");
  assertTrue(html.indexOf('href="https://maps.google.com/?q=1,2"') !== -1);
  assertTrue(html.indexOf("Mở bản đồ") !== -1, "link text");
  assertEqual(html.indexOf("locket-"), -1);
});

test("formatLocationBadge: plain text and empty input", () => {
  assertEqual(app.formatLocationBadge(""), "");
  assertTrue(app.formatLocationBadge("<b>x</b>").indexOf("<b>") === -1, "html escaped");
});

test("escapeHTML: escapes all five characters and coerces non-strings", () => {
  assertEqual(app.escapeHTML(`<a href="x" onclick='y'>&`), "&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;");
  assertEqual(app.escapeHTML(12), "12");
  assertEqual(app.escapeHTML(null), "");
});

test("applyApiUrlParam: rejects non Apps Script URLs without asking (SEC-04)", () => {
  const ctx = Object.create(JourneyAppClass.prototype);
  ctx.config = { apiUrl: "https://script.google.com/macros/s/ORIGINAL/exec" };
  ctx.saveData = () => { throw new Error("must not save"); };
  globalThis.confirm = () => { throw new Error("must not prompt"); };
  ["https://evil.example", "http://script.google.com/macros/s/X/exec", "javascript:alert(1)",
   "https://script.google.com.evil.example/macros/s/X/exec"].forEach((bad) => {
    ctx.applyApiUrlParam(encodeURIComponent(bad));
  });
  assertEqual(ctx.config.apiUrl, "https://script.google.com/macros/s/ORIGINAL/exec");
});

test("applyApiUrlParam: valid URL needs confirmation", () => {
  const ctx = Object.create(JourneyAppClass.prototype);
  ctx.config = { apiUrl: "https://script.google.com/macros/s/ORIGINAL/exec" };
  let saved = 0;
  ctx.saveData = () => { saved += 1; };
  const fresh = "https://script.google.com/macros/s/NEW_ID-1/exec";

  globalThis.confirm = () => false;
  ctx.applyApiUrlParam(encodeURIComponent(fresh));
  assertEqual(ctx.config.apiUrl, "https://script.google.com/macros/s/ORIGINAL/exec");

  globalThis.confirm = () => true;
  ctx.applyApiUrlParam(encodeURIComponent(fresh));
  assertEqual(ctx.config.apiUrl, fresh);
  assertEqual(saved, 1);
});

test("applyApiUrlParam: malformed percent-encoding does not throw", () => {
  const ctx = Object.create(JourneyAppClass.prototype);
  ctx.config = { apiUrl: "u" };
  ctx.applyApiUrlParam("%E0%A4%A");
  assertEqual(ctx.config.apiUrl, "u");
});

test("formatMemoryDateShort: compact date and time for the meta row (UI-02)", () => {
  const year = new Date().getFullYear();
  assertEqual(app.formatMemoryDateShort(`${year}-10-25T17:09`), "25/10 · 17:09");
  assertEqual(app.formatMemoryDateShort("2020-01-05"), "5/1/2020");
  assertEqual(app.formatMemoryDateShort(""), "");
});

test("updateCounter uses calendar days", () => {
  // Started 19:00, now 08:00 the next calendar day: 1 calendar day, 13 h on the clock.
  const parts = app.counterParts("2025-04-02T19:00:00", new Date(2025, 3, 3, 8, 30, 15));
  assertEqual(parts, { days: 1, hours: 13, minutes: 30, seconds: 15 });
  assertEqual(app.counterParts("2030-01-01T00:00:00", new Date(2025, 0, 1)).days, 0);
});

test("locationLabel: the place name moves out of the badge into the meta row", () => {
  assertEqual(locationLabel("Quán (https://maps.google.com/?q=1,2)"), "Quán");
});

test("commitPeriodChange bumps updatedAt, sets startDate to the latest start, saves and queues", () => {
  [["edit", replacePeriodStart(["2026-08-01", "2026-09-01", "2026-10-01"], "2026-09-01", "2026-09-05")],
    ["delete", removePeriodStart(["2026-08-01", "2026-09-01", "2026-10-01"], "2026-10-01")]].forEach(([label, history]) => {
    const calls = { saved: [], queued: 0 };
    const inst = Object.create(JourneyAppClass.prototype);
    inst.period = { history: ["2026-08-01", "2026-09-01", "2026-10-01"], startDate: "2026-10-01", updatedAt: 1000 };
    inst.saveData = (key) => { calls.saved.push(key); return true; };
    inst.queuePeriod = () => { calls.queued += 1; };
    inst.commitPeriodChange(history);
    assertTrue(inst.period.updatedAt > 1000, label + ": updatedAt bumped");
    assertEqual(inst.period.startDate, history[history.length - 1], label + ": latest start");
    assertEqual(calls.saved, ["journey_period_v1"], label + ": saved");
    assertEqual(calls.queued, 1, label + ": queued once");
  });
});

asyncTest("purgeRetiredOutbox removes only chat and note entries", async () => {
  const removed = [];
  app.syncEngine = { keys: () => ["chat:c1", "memory:m1", "note:n1", "period"], remove: async (k) => { removed.push(k); } };
  await app.purgeRetiredOutbox();
  assertEqual(removed, ["chat:c1", "note:n1"]);
});

// ---------- M4: Hẹn hò sync integration ----------

function jaDatesInst(extra) {
  const inst = Object.create(JourneyAppClass.prototype);
  const log = { saved: [], merged: 0, flushed: 0, enqueued: [], sent: 0 };
  inst.datesBackendReady = false;
  inst.saveData = (key, value) => { log.saved.push([key, value]); return true; };
  inst.syncEngine = {
    keys: () => [],
    flush: () => { log.flushed += 1; return Promise.resolve(); },
    enqueue: async (key) => { log.enqueued.push(key); }
  };
  inst.sendToBackend = () => { log.sent += 1; return Promise.resolve(); };
  inst.dates = {
    mergePulled: () => { log.merged += 1; },
    unsyncedPayloads: () => [],
    orphanPendingPayloads: () => []
  };
  return Object.assign(inst, extra || {}, { jaLog: log });
}

asyncTest("applyDatesData: an old backend without the keys keeps the flag false and merges nothing", async () => {
  const inst = jaDatesInst();
  await inst.applyDatesData({ isAuth: true, since: 0, memories: [], places: [], deleted: { memories: [], places: [] } });
  assertEqual(inst.datesBackendReady, false);
  assertEqual(inst.jaLog.merged, 0);
  assertEqual(inst.jaLog.saved, []);
  assertEqual(inst.jaLog.flushed, 0);
});

asyncTest("applyDatesData: the keys set and save the flag, merge once and flush once", async () => {
  const inst = jaDatesInst();
  await inst.applyDatesData({ isAuth: true, since: 5, datePlans: [], dateIdeas: [], deleted: { datePlans: [], dateIdeas: [] } });
  assertEqual(inst.datesBackendReady, true);
  assertEqual(inst.jaLog.saved, [["journey_dates_backend_v1", true]]);
  assertEqual(inst.jaLog.merged, 1);
  assertEqual(inst.jaLog.flushed, 1);
  await inst.applyDatesData({ isAuth: true, since: 5, datePlans: [], dateIdeas: [] });
  assertEqual(inst.jaLog.flushed, 1, "no extra flush once ready");
  assertEqual(inst.jaLog.saved.length, 1, "flag saved only on change");
});

asyncTest("applyDatesData: a rollback to an old backend turns the flag off again", async () => {
  const inst = jaDatesInst({ datesBackendReady: true });
  await inst.applyDatesData({ isAuth: true, since: 5, memories: [] });
  assertEqual(inst.datesBackendReady, false);
  assertEqual(inst.jaLog.saved, [["journey_dates_backend_v1", false]]);
  assertEqual(inst.jaLog.merged, 0);
});

asyncTest("applyDatesData: a guest response changes nothing", async () => {
  const inst = jaDatesInst();
  await inst.applyDatesData({ isAuth: false, since: 0, datePlans: [], dateIdeas: [] });
  assertEqual(inst.datesBackendReady, false);
  assertEqual(inst.jaLog.merged, 0);
  assertEqual(inst.jaLog.saved, []);
});

asyncTest("applyDatesData: no deadlock while syncReady never resolves; unsynced payloads are enqueued directly", async () => {
  const inst = jaDatesInst({ syncReady: new Promise(() => {}) });
  inst.dates.unsyncedPayloads = () => [{ type: "date_plan", id: "plan-1" }];
  await inst.applyDatesData({ isAuth: true, since: 0, datePlans: [], dateIdeas: [] });
  assertEqual(inst.jaLog.enqueued, ["date_plan:plan-1"]);
  assertEqual(inst.jaLog.sent, 0);
});

asyncTest("restoreQueuedState: date orphans are enqueued directly, never through sendToBackend", async () => {
  const inst = jaDatesInst({ memories: [], places: [], renderTimeline: noop });
  inst.dates.orphanPendingPayloads = () => [{ type: "date_idea", id: "seed-001" }];
  inst.syncEngine.getEntry = () => null;
  await inst.restoreQueuedState();
  assertEqual(inst.jaLog.enqueued, ["date_idea:seed-001"]);
  assertEqual(inst.jaLog.sent, 0);
});

asyncTest("restoreQueuedState: PR-01 the date loop runs before the memory loop", async () => {
  const calls = [];
  const inst = jaDatesInst({ memories: [{ id: "m1", syncState: "pending" }], places: [], renderTimeline: noop });
  inst.dates.orphanPendingPayloads = () => [{ type: "date_plan", id: "plan-1" }];
  inst.syncEngine.getEntry = () => null;
  inst.syncEngine.enqueue = async (key) => { calls.push("date:" + key); };
  inst.queueMemory = async () => { calls.push("memory"); };
  await inst.restoreQueuedState();
  assertEqual(calls, ["date:date_plan:plan-1", "memory"]);
});

asyncTest("enqueueDirect: logs and survives an enqueue failure; no engine is a no-op", async () => {
  const inst = jaDatesInst();
  inst.syncEngine.enqueue = async () => { throw new Error("quota"); };
  await inst.enqueueDirect({ type: "date_plan", id: "plan-1" });
  inst.syncEngine = null;
  await inst.enqueueDirect({ type: "date_plan", id: "plan-1" });
  assertEqual(inst.jaLog.flushed, 0);
});

test("handleWriteConfirmed: a confirmed date write marks the record synced", () => {
  const marked = [];
  const inst = Object.create(JourneyAppClass.prototype);
  inst.memories = [];
  inst.places = [];
  inst.dates = { markSynced: (kind, id) => marked.push([kind, id]) };
  inst.handleWriteConfirmed({ payload: { type: "date_plan", id: "plan-1" } }, { status: "success" });
  inst.handleWriteConfirmed({ payload: { type: "date_idea", id: "seed-001" } }, { status: "success" });
  inst.handleWriteConfirmed({ payload: { type: "delete_date_plan", id: "plan-2" } }, { status: "success" });
  assertEqual(marked, [["plan", "plan-1"], ["idea", "seed-001"]]);
});

test("initSync: the engine gets a canSend gate built on isDatesOutboxKey", () => {
  const start = journeyAppSource.indexOf("async initSync()");
  const end = journeyAppSource.indexOf("async purgeRetiredOutbox()");
  assertTrue(start > 0 && end > start, "initSync slice found");
  const slice = journeyAppSource.slice(start, end);
  assertTrue(slice.indexOf("canSend:") !== -1, "canSend");
  assertTrue(slice.indexOf("isDatesOutboxKey") !== -1, "isDatesOutboxKey");
});

test("applyPulledData calls applyDatesData after mergePeriod", () => {
  const start = journeyAppSource.indexOf("async applyPulledData(data)");
  const slice = journeyAppSource.slice(start, journeyAppSource.indexOf("rememberTombstones(", start));
  const period = slice.indexOf("this.mergePeriod(data.period);");
  assertTrue(period > 0 && slice.indexOf("await this.applyDatesData(data);") > period, "order");
});

asyncTest("applyPulledData: BUG-L1 a gated date upsert whose id the server has survives the first pull after a redeploy and is sent", async () => {
  const inst = jaDatesInst({ isAuthenticated: true, mergeMemories: noop, mergePlaces: noop, mergePeriod: noop });
  const jaB02Sent = [];
  inst.syncEngine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: (p) => { jaB02Sent.push(p); return Promise.resolve({ status: "success" }); },
    canSend: (e) => !isDatesOutboxKey(e.key) || inst.datesBackendReady === true
  });
  await inst.syncEngine.enqueue("date_plan:plan-1", { type: "date_plan", id: "plan-1", title: "Mới" });
  await inst.syncEngine.flush();
  assertEqual(jaB02Sent, [], "gated");
  await inst.applyPulledData({
    isAuth: true, since: 5, serverTime: 10000, memories: [], places: [],
    datePlans: [{ id: "plan-1", title: "Cũ", updatedAt: 9000 }], dateIdeas: [],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [] }
  });
  await inst.syncEngine.flush();
  assertEqual(inst.datesBackendReady, true);
  assertEqual(jaB02Sent.map((p) => [p.type, p.id, p.title]), [["date_plan", "plan-1", "Mới"]]);
  assertEqual(inst.syncEngine.keys(), []);
});

test("initDates: the calendar starts next to Hẹn hò and a failure only empties the calendar", () => {
  const inst = Object.create(JourneyAppClass.prototype);
  inst.initDates();
  assertTrue(inst.dates instanceof DatesController, "dates");
  assertTrue(inst.calendar instanceof CalendarController, "calendar");
  const Real = globalThis.CalendarController;
  const broken = Object.create(JourneyAppClass.prototype);
  globalThis.CalendarController = function () { throw new Error("boom"); };
  try {
    broken.initDates();
  } finally {
    globalThis.CalendarController = Real;
  }
  assertEqual(broken.calendar, null);
  assertTrue(broken.dates instanceof DatesController, "dates survive");
});

// ---------- job 2 M3: special days sync integration ----------

function jaDaysInst(extra) {
  const inst = jaDatesInst();
  inst.specialDaysBackendReady = false;
  inst.calendar = {
    mergePulled: () => { inst.jaLog.dayMerged = (inst.jaLog.dayMerged || 0) + 1; },
    unsyncedPayloads: () => [],
    orphanPendingPayloads: () => [],
    markSynced: () => {}
  };
  return Object.assign(inst, extra || {});
}

asyncTest("applySpecialDaysData: an old backend without the key keeps the flag false and merges nothing", async () => {
  const inst = jaDaysInst();
  await inst.applySpecialDaysData({ isAuth: true, since: 0, datePlans: [], dateIdeas: [], deleted: { datePlans: [], dateIdeas: [] } });
  assertEqual(inst.specialDaysBackendReady, false);
  assertEqual(inst.jaLog.dayMerged || 0, 0);
  assertEqual(inst.jaLog.saved, []);
  assertEqual(inst.jaLog.flushed, 0);
});

asyncTest("applySpecialDaysData: the key sets and saves the flag once, merges once and flushes once", async () => {
  const inst = jaDaysInst();
  await inst.applySpecialDaysData({ isAuth: true, since: 5, specialDays: [], deleted: { specialDays: [] } });
  assertEqual(inst.specialDaysBackendReady, true);
  assertEqual(inst.jaLog.saved, [["journey_special_days_backend_v1", true]]);
  assertEqual(inst.jaLog.dayMerged, 1);
  assertEqual(inst.jaLog.flushed, 1);
  await inst.applySpecialDaysData({ isAuth: true, since: 5, specialDays: [] });
  assertEqual(inst.jaLog.flushed, 1, "no extra flush once ready");
  assertEqual(inst.jaLog.saved.length, 1, "flag saved only on change");
  await inst.applySpecialDaysData({ isAuth: true, since: 5, datePlans: [], dateIdeas: [] });
  assertEqual(inst.specialDaysBackendReady, false, "a pull without the key turns it off");
  assertEqual(inst.jaLog.saved, [["journey_special_days_backend_v1", true], ["journey_special_days_backend_v1", false]]);
  assertEqual(inst.jaLog.dayMerged, 2);
});

asyncTest("applySpecialDaysData: a guest response or a missing calendar changes nothing", async () => {
  const inst = jaDaysInst();
  await inst.applySpecialDaysData({ isAuth: false, since: 0, specialDays: [] });
  assertEqual([inst.specialDaysBackendReady, inst.jaLog.dayMerged || 0, inst.jaLog.saved], [false, 0, []]);
  inst.calendar = null;
  await inst.applySpecialDaysData({ isAuth: true, since: 0, specialDays: [] });
  assertEqual([inst.specialDaysBackendReady, inst.jaLog.saved], [false, []]);
});

asyncTest("applySpecialDaysData: no deadlock while syncReady never resolves; unsynced payloads are enqueued directly", async () => {
  const inst = jaDaysInst({ syncReady: new Promise(() => {}) });
  inst.calendar.unsyncedPayloads = () => [{ type: "special_day", id: "day-1" }];
  await inst.applySpecialDaysData({ isAuth: true, since: 0, specialDays: [] });
  assertEqual(inst.jaLog.enqueued, ["special_day:day-1"]);
  assertEqual(inst.jaLog.sent, 0);
});

asyncTest("initSync: the real gate holds special days back until specialDaysBackendReady", async () => {
  const inst = Object.create(JourneyAppClass.prototype);
  const jaSdSent = [];
  Object.assign(inst, { config: { apiUrl: "" }, memories: [], places: [], renderTimeline: noop, showToast: noop,
    dates: null, calendar: null, isAuthenticated: true,
    postToBackend: (p) => { jaSdSent.push(p); return Promise.resolve({ status: "success" }); } });
  await inst.initSync();
  inst.datesBackendReady = true;
  inst.specialDaysBackendReady = false;
  await inst.syncEngine.enqueue("date_plan:plan-1", { type: "date_plan", id: "plan-1" });
  await inst.syncEngine.enqueue("special_day:day-1", { type: "special_day", id: "day-1" });
  await inst.syncEngine.flush();
  assertEqual(jaSdSent.map((p) => p.id), ["plan-1"]);
  assertEqual(inst.syncEngine.keys(), ["special_day:day-1"]);
  inst.specialDaysBackendReady = true;
  await inst.syncEngine.flush();
  assertEqual(jaSdSent.map((p) => p.id), ["plan-1", "day-1"]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("applyPulledData: a gated special_day upsert whose id the server has survives the first pull with specialDays and is sent", async () => {
  const inst = jaDaysInst({ isAuthenticated: true, mergeMemories: noop, mergePlaces: noop, mergePeriod: noop });
  const jaSdSent = [];
  inst.syncEngine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: (p) => { jaSdSent.push(p); return Promise.resolve({ status: "success" }); },
    canSend: (e) => !isSpecialDayOutboxKey(e.key) || inst.specialDaysBackendReady === true
  });
  await inst.syncEngine.enqueue("special_day:day-1", { type: "special_day", id: "day-1", title: "Mới" });
  await inst.syncEngine.flush();
  assertEqual(jaSdSent, [], "gated");
  await inst.applyPulledData({
    isAuth: true, since: 5, serverTime: 10000, memories: [], places: [], datePlans: [], dateIdeas: [],
    specialDays: [{ id: "day-1", title: "Cũ", updatedAt: 9000 }],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [] }
  });
  await inst.syncEngine.flush();
  assertEqual(inst.specialDaysBackendReady, true);
  assertEqual(jaSdSent.map((p) => [p.type, p.id, p.title]), [["special_day", "day-1", "Mới"]]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("restoreQueuedState: date orphans, then special-day orphans, then memories", async () => {
  const calls = [];
  const inst = jaDaysInst({ memories: [{ id: "m1", syncState: "pending" }], places: [], renderTimeline: noop });
  inst.dates.orphanPendingPayloads = () => [{ type: "date_plan", id: "plan-1" }];
  inst.calendar.orphanPendingPayloads = () => [{ type: "special_day", id: "day-1" }];
  inst.syncEngine.getEntry = () => null;
  inst.syncEngine.enqueue = async (key) => { calls.push(key); };
  inst.queueMemory = async () => { calls.push("memory"); };
  await inst.restoreQueuedState();
  assertEqual(calls, ["date_plan:plan-1", "special_day:day-1", "memory"]);
});

test("handleWriteConfirmed: a confirmed special_day marks the day synced; a delete does not", () => {
  const marked = [];
  const inst = Object.create(JourneyAppClass.prototype);
  inst.memories = [];
  inst.places = [];
  inst.dates = null;
  inst.calendar = { markSynced: (id) => marked.push(id) };
  inst.handleWriteConfirmed({ payload: { type: "special_day", id: "day-1" } }, { status: "success" });
  inst.handleWriteConfirmed({ payload: { type: "delete_special_day", id: "day-2" } }, { status: "success" });
  assertEqual(marked, ["day-1"]);
});

test("initSync gate also uses isSpecialDayOutboxKey; applyPulledData calls applySpecialDaysData after applyDatesData", () => {
  const start = journeyAppSource.indexOf("async initSync()");
  const slice = journeyAppSource.slice(start, journeyAppSource.indexOf("async purgeRetiredOutbox()"));
  assertTrue(slice.indexOf("isDatesOutboxKey") !== -1, "isDatesOutboxKey");
  assertTrue(slice.indexOf("isSpecialDayOutboxKey") !== -1, "isSpecialDayOutboxKey");
  const pStart = journeyAppSource.indexOf("async applyPulledData(data)");
  const pSlice = journeyAppSource.slice(pStart, journeyAppSource.indexOf("rememberTombstones(", pStart));
  const dates = pSlice.indexOf("await this.applyDatesData(data);");
  assertTrue(dates > 0 && pSlice.indexOf("await this.applySpecialDaysData(data);") > dates, "order");
});

test("initWishes: builds the controller and a failure only leaves wishes null", () => {
  const inst = Object.create(JourneyAppClass.prototype);
  inst.initWishes();
  assertTrue(inst.wishes instanceof WishesController, "wishes");
  const Real = globalThis.WishesController;
  const broken = Object.create(JourneyAppClass.prototype);
  globalThis.WishesController = function () { throw new Error("boom"); };
  try {
    broken.initWishes();
  } finally {
    globalThis.WishesController = Real;
  }
  assertEqual(broken.wishes, null);
});

// ---------- job 3 M3: wishes sync integration ----------

function jaWishesInst(extra) {
  const inst = jaDaysInst();
  inst.wishesBackendReady = false;
  inst.wishes = {
    mergePulled: () => { inst.jaLog.wishMerged = (inst.jaLog.wishMerged || 0) + 1; },
    unsyncedPayloads: () => [],
    orphanPendingPayloads: () => [],
    markSynced: () => {}
  };
  return Object.assign(inst, extra || {});
}

asyncTest("applyWishesData: an old backend without the key keeps the flag false and merges nothing", async () => {
  const inst = jaWishesInst();
  await inst.applyWishesData({ isAuth: true, since: 0, datePlans: [], dateIdeas: [], specialDays: [], deleted: { specialDays: [] } });
  assertEqual(inst.wishesBackendReady, false);
  assertEqual(inst.jaLog.wishMerged || 0, 0);
  assertEqual(inst.jaLog.saved, []);
  assertEqual(inst.jaLog.flushed, 0);
});

asyncTest("applyWishesData: the key sets and saves the flag once, merges once and flushes once; a pull without it turns it off", async () => {
  const inst = jaWishesInst();
  await inst.applyWishesData({ isAuth: true, since: 5, wishes: [], deleted: { wishes: [] } });
  assertEqual(inst.wishesBackendReady, true);
  assertEqual(inst.jaLog.saved, [["journey_wishes_backend_v1", true]]);
  assertEqual(inst.jaLog.wishMerged, 1);
  assertEqual(inst.jaLog.flushed, 1);
  await inst.applyWishesData({ isAuth: true, since: 5, wishes: [] });
  assertEqual(inst.jaLog.flushed, 1, "no extra flush once ready");
  assertEqual(inst.jaLog.saved.length, 1, "flag saved only on change");
  await inst.applyWishesData({ isAuth: true, since: 5, specialDays: [] });
  assertEqual(inst.wishesBackendReady, false, "a pull without the key turns it off");
  assertEqual(inst.jaLog.saved, [["journey_wishes_backend_v1", true], ["journey_wishes_backend_v1", false]]);
  assertEqual(inst.jaLog.wishMerged, 2);
});

asyncTest("applyWishesData: a guest response or a missing wishes controller changes nothing", async () => {
  const inst = jaWishesInst();
  await inst.applyWishesData({ isAuth: false, since: 0, wishes: [] });
  assertEqual([inst.wishesBackendReady, inst.jaLog.wishMerged || 0, inst.jaLog.saved], [false, 0, []]);
  inst.wishes = null;
  await inst.applyWishesData({ isAuth: true, since: 0, wishes: [] });
  assertEqual([inst.wishesBackendReady, inst.jaLog.saved], [false, []]);
});

asyncTest("applyWishesData: no deadlock while syncReady never resolves; unsynced payloads are enqueued directly", async () => {
  const inst = jaWishesInst({ syncReady: new Promise(() => {}) });
  inst.wishes.unsyncedPayloads = () => [{ type: "wish", id: "wish-1" }];
  await inst.applyWishesData({ isAuth: true, since: 0, wishes: [] });
  assertEqual(inst.jaLog.enqueued, ["wish:wish-1"]);
  assertEqual(inst.jaLog.sent, 0);
});

asyncTest("initSync: the real gate holds wishes back until wishesBackendReady", async () => {
  const inst = Object.create(JourneyAppClass.prototype);
  const jaWiSent = [];
  Object.assign(inst, { config: { apiUrl: "" }, memories: [], places: [], renderTimeline: noop, showToast: noop,
    dates: null, calendar: null, wishes: null, isAuthenticated: true,
    postToBackend: (p) => { jaWiSent.push(p); return Promise.resolve({ status: "success" }); } });
  await inst.initSync();
  inst.datesBackendReady = true;
  inst.specialDaysBackendReady = true;
  inst.wishesBackendReady = false;
  await inst.syncEngine.enqueue("date_plan:plan-1", { type: "date_plan", id: "plan-1" });
  await inst.syncEngine.enqueue("special_day:day-1", { type: "special_day", id: "day-1" });
  await inst.syncEngine.enqueue("wish:wish-1", { type: "wish", id: "wish-1" });
  await inst.syncEngine.flush();
  assertEqual(jaWiSent.map((p) => p.id), ["plan-1", "day-1"]);
  assertEqual(inst.syncEngine.keys(), ["wish:wish-1"]);
  inst.wishesBackendReady = true;
  await inst.syncEngine.flush();
  assertEqual(jaWiSent.map((p) => p.id), ["plan-1", "day-1", "wish-1"]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("applyPulledData: a gated wish upsert whose id the server has survives the first pull with wishes and is sent", async () => {
  const inst = jaWishesInst({ isAuthenticated: true, mergeMemories: noop, mergePlaces: noop, mergePeriod: noop });
  const jaWiSent = [];
  inst.syncEngine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: (p) => { jaWiSent.push(p); return Promise.resolve({ status: "success" }); },
    canSend: (e) => !isWishOutboxKey(e.key) || inst.wishesBackendReady === true
  });
  await inst.syncEngine.enqueue("wish:wish-1", { type: "wish", id: "wish-1", title: "Mới" });
  await inst.syncEngine.flush();
  assertEqual(jaWiSent, [], "gated");
  await inst.applyPulledData({
    isAuth: true, since: 5, serverTime: 10000, memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [],
    wishes: [{ id: "wish-1", title: "Cũ", updatedAt: 9000 }],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [], wishes: [] }
  });
  await inst.syncEngine.flush();
  assertEqual(inst.wishesBackendReady, true);
  assertEqual(jaWiSent.map((p) => [p.type, p.id, p.title]), [["wish", "wish-1", "Mới"]]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("restoreQueuedState: date orphans, then special-day orphans, then wish orphans, then memories", async () => {
  const calls = [];
  const inst = jaWishesInst({ memories: [{ id: "m1", syncState: "pending" }], places: [], renderTimeline: noop });
  inst.dates.orphanPendingPayloads = () => [{ type: "date_plan", id: "plan-1" }];
  inst.calendar.orphanPendingPayloads = () => [{ type: "special_day", id: "day-1" }];
  inst.wishes.orphanPendingPayloads = () => [{ type: "wish", id: "wish-1" }];
  inst.syncEngine.getEntry = () => null;
  inst.syncEngine.enqueue = async (key) => { calls.push(key); };
  inst.queueMemory = async () => { calls.push("memory"); };
  await inst.restoreQueuedState();
  assertEqual(calls, ["date_plan:plan-1", "special_day:day-1", "wish:wish-1", "memory"]);
});

test("handleWriteConfirmed: a confirmed wish marks the wish synced; a delete does not", () => {
  const marked = [];
  const inst = Object.create(JourneyAppClass.prototype);
  inst.memories = [];
  inst.places = [];
  inst.dates = null;
  inst.calendar = null;
  inst.wishes = { markSynced: (id) => marked.push(id) };
  inst.handleWriteConfirmed({ payload: { type: "wish", id: "wish-1" } }, { status: "success" });
  inst.handleWriteConfirmed({ payload: { type: "delete_wish", id: "wish-2" } }, { status: "success" });
  assertEqual(marked, ["wish-1"]);
});

test("initSync gate also uses isWishOutboxKey; applyPulledData calls applyWishesData after applySpecialDaysData", () => {
  const start = journeyAppSource.indexOf("async initSync()");
  const slice = journeyAppSource.slice(start, journeyAppSource.indexOf("async purgeRetiredOutbox()"));
  assertTrue(slice.indexOf("isWishOutboxKey") !== -1, "isWishOutboxKey");
  const pStart = journeyAppSource.indexOf("async applyPulledData(data)");
  const pSlice = journeyAppSource.slice(pStart, journeyAppSource.indexOf("rememberTombstones(", pStart));
  const days = pSlice.indexOf("await this.applySpecialDaysData(data);");
  assertTrue(days > 0 && pSlice.indexOf("await this.applyWishesData(data);") > days, "order");
});

test("initQuestions builds the controller and survives a failing constructor", () => {
  const inst = Object.create(JourneyAppClass.prototype);
  inst.config = { partnerOne: "An", partnerTwo: "Bình" };
  inst.initQuestions();
  assertTrue(inst.questions instanceof QuestionsController, "controller built");
  const original = globalThis.QuestionsController;
  globalThis.QuestionsController = function BrokenQuestions() { throw new Error("boom"); };
  try {
    inst.initQuestions();
    assertEqual(inst.questions, null);
  } finally {
    globalThis.QuestionsController = original;
  }
});

// ---------- job 4 M3: answers sync integration ----------

function jaAnswersInst(extra) {
  const inst = jaWishesInst();
  inst.answersBackendReady = false;
  inst.questions = {
    mergePulled: () => { inst.jaLog.answerMerged = (inst.jaLog.answerMerged || 0) + 1; },
    unsyncedPayloads: () => [],
    orphanPendingPayloads: () => [],
    markSynced: () => {}
  };
  return Object.assign(inst, extra || {});
}

asyncTest("applyAnswersData: an old backend without the key keeps the flag false and merges nothing", async () => {
  const inst = jaAnswersInst();
  await inst.applyAnswersData({ isAuth: true, since: 0, datePlans: [], dateIdeas: [], specialDays: [], wishes: [], deleted: { wishes: [] } });
  assertEqual(inst.answersBackendReady, false);
  assertEqual(inst.jaLog.answerMerged || 0, 0);
  assertEqual(inst.jaLog.saved, []);
  assertEqual(inst.jaLog.flushed, 0);
});

asyncTest("applyAnswersData: the key sets and saves the flag once, merges once and flushes once; a pull without it turns it off", async () => {
  const inst = jaAnswersInst();
  await inst.applyAnswersData({ isAuth: true, since: 5, answers: [], deleted: { answers: [] } });
  assertEqual(inst.answersBackendReady, true);
  assertEqual(inst.jaLog.saved, [["journey_answers_backend_v1", true]]);
  assertEqual(inst.jaLog.answerMerged, 1);
  assertEqual(inst.jaLog.flushed, 1);
  await inst.applyAnswersData({ isAuth: true, since: 5, answers: [] });
  assertEqual(inst.jaLog.flushed, 1, "no extra flush once ready");
  assertEqual(inst.jaLog.saved.length, 1, "flag saved only on change");
  await inst.applyAnswersData({ isAuth: true, since: 5, wishes: [] });
  assertEqual(inst.answersBackendReady, false, "a pull without the key turns it off");
  assertEqual(inst.jaLog.saved, [["journey_answers_backend_v1", true], ["journey_answers_backend_v1", false]]);
  assertEqual(inst.jaLog.answerMerged, 2);
});

asyncTest("applyAnswersData: a guest response or a missing questions controller changes nothing", async () => {
  const inst = jaAnswersInst();
  await inst.applyAnswersData({ isAuth: false, since: 0, answers: [] });
  assertEqual([inst.answersBackendReady, inst.jaLog.answerMerged || 0, inst.jaLog.saved], [false, 0, []]);
  inst.questions = null;
  await inst.applyAnswersData({ isAuth: true, since: 0, answers: [] });
  assertEqual([inst.answersBackendReady, inst.jaLog.saved], [false, []]);
});

asyncTest("applyAnswersData: no deadlock while syncReady never resolves; unsynced payloads are enqueued directly", async () => {
  const inst = jaAnswersInst({ syncReady: new Promise(() => {}) });
  inst.questions.unsyncedPayloads = () => [{ type: "answer", id: "ans-1" }];
  await inst.applyAnswersData({ isAuth: true, since: 0, answers: [] });
  assertEqual(inst.jaLog.enqueued, ["answer:ans-1"]);
  assertEqual(inst.jaLog.sent, 0);
});

asyncTest("initSync: the real gate holds answers back until answersBackendReady", async () => {
  const inst = Object.create(JourneyAppClass.prototype);
  const jaAnSent = [];
  Object.assign(inst, { config: { apiUrl: "" }, memories: [], places: [], renderTimeline: noop, showToast: noop,
    dates: null, calendar: null, wishes: null, questions: null, isAuthenticated: true,
    postToBackend: (p) => { jaAnSent.push(p); return Promise.resolve({ status: "success" }); } });
  await inst.initSync();
  inst.datesBackendReady = true;
  inst.specialDaysBackendReady = true;
  inst.wishesBackendReady = true;
  inst.answersBackendReady = false;
  await inst.syncEngine.enqueue("wish:wish-1", { type: "wish", id: "wish-1" });
  await inst.syncEngine.enqueue("answer:ans-1", { type: "answer", id: "ans-1" });
  await inst.syncEngine.flush();
  assertEqual(jaAnSent.map((p) => p.id), ["wish-1"]);
  assertEqual(inst.syncEngine.keys(), ["answer:ans-1"]);
  inst.answersBackendReady = true;
  await inst.syncEngine.flush();
  assertEqual(jaAnSent.map((p) => p.id), ["wish-1", "ans-1"]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("applyPulledData: a gated answer upsert whose id the server has survives the first pull with answers and is sent", async () => {
  const inst = jaAnswersInst({ isAuthenticated: true, mergeMemories: noop, mergePlaces: noop, mergePeriod: noop });
  const jaAnSent = [];
  inst.syncEngine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: (p) => { jaAnSent.push(p); return Promise.resolve({ status: "success" }); },
    canSend: (e) => !isAnswerOutboxKey(e.key) || inst.answersBackendReady === true
  });
  await inst.syncEngine.enqueue("answer:ans-1", { type: "answer", id: "ans-1", text: "Mới" });
  await inst.syncEngine.flush();
  assertEqual(jaAnSent, [], "gated");
  await inst.applyPulledData({
    isAuth: true, since: 5, serverTime: 10000, memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [], wishes: [],
    answers: [{ id: "ans-1", text: "Cũ", updatedAt: 9000 }],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [], wishes: [], answers: [] }
  });
  await inst.syncEngine.flush();
  assertEqual(inst.answersBackendReady, true);
  assertEqual(jaAnSent.map((p) => [p.type, p.id, p.text]), [["answer", "ans-1", "Mới"]]);
  assertEqual(inst.syncEngine.keys(), []);
});

asyncTest("restoreQueuedState: date, special-day, wish, then answer orphans, then memories", async () => {
  const calls = [];
  const inst = jaAnswersInst({ memories: [{ id: "m1", syncState: "pending" }], places: [], renderTimeline: noop });
  inst.dates.orphanPendingPayloads = () => [{ type: "date_plan", id: "plan-1" }];
  inst.calendar.orphanPendingPayloads = () => [{ type: "special_day", id: "day-1" }];
  inst.wishes.orphanPendingPayloads = () => [{ type: "wish", id: "wish-1" }];
  inst.questions.orphanPendingPayloads = () => [{ type: "answer", id: "ans-1" }];
  inst.syncEngine.getEntry = () => null;
  inst.syncEngine.enqueue = async (key) => { calls.push(key); };
  inst.queueMemory = async () => { calls.push("memory"); };
  await inst.restoreQueuedState();
  assertEqual(calls, ["date_plan:plan-1", "special_day:day-1", "wish:wish-1", "answer:ans-1", "memory"]);
});

test("handleWriteConfirmed: a confirmed answer marks the answer synced", () => {
  const marked = [];
  const inst = Object.create(JourneyAppClass.prototype);
  inst.memories = [];
  inst.places = [];
  inst.dates = null;
  inst.calendar = null;
  inst.wishes = null;
  inst.questions = { markSynced: (id) => marked.push(id) };
  inst.handleWriteConfirmed({ payload: { type: "answer", id: "ans-1" } }, { status: "success" });
  assertEqual(marked, ["ans-1"]);
});

test("initSync gate also uses isAnswerOutboxKey; applyPulledData calls applyAnswersData after applyWishesData", () => {
  const start = journeyAppSource.indexOf("async initSync()");
  const slice = journeyAppSource.slice(start, journeyAppSource.indexOf("async purgeRetiredOutbox()"));
  assertTrue(slice.indexOf("isAnswerOutboxKey") !== -1, "isAnswerOutboxKey");
  const pStart = journeyAppSource.indexOf("async applyPulledData(data)");
  const pSlice = journeyAppSource.slice(pStart, journeyAppSource.indexOf("rememberTombstones(", pStart));
  const wishes = pSlice.indexOf("await this.applyWishesData(data);");
  assertTrue(wishes > 0 && pSlice.indexOf("await this.applyAnswersData(data);") > wishes, "order");
});
