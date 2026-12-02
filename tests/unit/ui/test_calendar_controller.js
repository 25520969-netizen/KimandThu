// CalendarController: non-DOM behaviour (doc: null). The DOM paths are covered by the browser checks.

function ccDatesStub(extra) {
  const stub = { plans: [], route: { datesTab: "calendar" }, sheetCalls: [], detailCalls: [] };
  stub.routeState = () => ({ datesTab: stub.route.datesTab });
  stub.openPlanSheet = (opts) => { stub.sheetCalls.push(opts); };
  stub.openPlanDetail = (id) => { stub.detailCalls.push(id); };
  return Object.assign(stub, extra || {});
}

function ccApp(extra) {
  return Object.assign({ isAuthenticated: true, currentView: "dates", memories: [], places: [],
    config: { startDate: "2025-04-02T19:00:00" }, dates: ccDatesStub() }, extra || {});
}

function ccController(app, doc) {
  return new CalendarController({ app: app || ccApp(), store: createDatesStore(null), now: () => new Date(2026, 11, 19, 10, 0),
    random: () => 0, doc: doc === undefined ? null : doc });
}

test("CalendarController: starts on today's month and day", () => {
  const ctrl = ccController();
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2026-12", "2026-12-19"]);
});

test("CalendarController: month shifts, selection and today", () => {
  const ctrl = ccController();
  ctrl.shiftMonth(1);
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2027-01", "2027-01-01"]);
  ctrl.shiftMonth(-1);
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2026-12", "2026-12-19"]);
  assertEqual(ctrl.selectDay("2026-11-23"), true);
  assertEqual(ctrl.monthKey, "2026-11");
  assertEqual(ctrl.selectDay("bad"), false);
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2026-11", "2026-11-23"]);
  ctrl.goToday();
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2026-12", "2026-12-19"]);
  ctrl.selectDay("2026-12-31");
  assertEqual(ctrl.moveSelection(1), true);
  assertEqual([ctrl.monthKey, ctrl.selectedIso], ["2027-01", "2027-01-01"]);
});

test("CalendarController: entries combine plans, memories and love milestones", () => {
  const dates = ccDatesStub({ plans: [{ id: "p1", date: "2026-12-19", time: "", status: "planned" }] });
  const ctrl = ccController(ccApp({ dates: dates, memories: [{ id: "m1", date: "2026-12-05" }] }));
  const entries = ctrl.monthEntries();
  assertEqual(entries["2026-12-19"].plans.length, 1);
  assertEqual(entries["2026-12-05"].memories.length, 1);
  ctrl.selectDay("2026-11-23");
  assertEqual(ctrl.monthEntries()["2026-11-23"].milestones.length, 1);
  assertEqual(ccController().agendaEntry("2026-12-02"), { plans: [], memories: [], days: [], milestones: [] });
});

test("CalendarController: planOnSelectedDay plans a date on the selected day", () => {
  const app = ccApp();
  const ctrl = ccController(app);
  assertEqual(ctrl.fabAction().label, "Thêm ngày đặc biệt");
  ctrl.planOnSelectedDay();
  assertEqual(app.dates.sheetCalls, [{ prefill: { date: "2026-12-19" } }]);
  const bare = ccController(ccApp({ dates: null }));
  bare.planOnSelectedDay();
  assertEqual(bare.plansSource(), []);
});

test("CalendarController: DOM methods are no-ops without a document", () => {
  const ctrl = ccController();
  ctrl.render();
  ctrl.refresh();
  ctrl.lock();
  assertEqual(ctrl.isVisible(), false);
});

test("CalendarController: isVisible needs the dates controller on the calendar tab", () => {
  assertEqual(ccController(ccApp({ dates: null }), {}).isVisible(), false);
  assertEqual(ccController(ccApp(), {}).isVisible(), true);
});

// ---------- special days (M2) ----------

function ccDayFields(extra) {
  return Object.assign({ title: "Sinh nhật Thư", kind: "birthday", date: "1999-12-22", repeat: "yearly", remindDays: 7, note: "" }, extra || {});
}

function ccDayController(opts) {
  const o = opts || {};
  const timers = makeUndoTimers();
  const app = ccApp({ undo: new UndoQueue(timers), switchView(view) { app.switched = (app.switched || []).concat([view]); } });
  const store = o.store || createDatesStore(null);
  const ctrl = new CalendarController({ app: app, store: store, now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null });
  ctrl.queued = [];
  ctrl.deleted = [];
  ctrl.queueRecord = (record) => { ctrl.queued.push({ record: record, stored: store.loadSpecialDays().items.slice() }); return Promise.resolve(); };
  ctrl.queueDelete = (id) => { ctrl.deleted.push(id); return Promise.resolve(); };
  ctrl.init();
  return { ctrl: ctrl, app: app, store: store, timers: timers };
}

test("CalendarController special days: load from a fresh and from a broken store", () => {
  const fresh = ccDayController();
  assertEqual([fresh.ctrl.specialDays, fresh.ctrl.daysError], [[], false]);
  const storage = dtFakeStorage();
  storage.data.journey_special_days_v1 = "{bad";
  const broken = ccDayController({ store: createDatesStore(storage) });
  assertEqual(broken.ctrl.daysError, true);
});

test("CalendarController special days: missing fields save and queue nothing", () => {
  const t = ccDayController();
  assertEqual(t.ctrl.saveDayFields({ title: " ", date: "" }, ""), { record: null, missing: ["title", "date"] });
  assertEqual([t.store.loadSpecialDays().items.length, t.ctrl.queued.length], [0, 0]);
});

test("CalendarController special days: create and edit are saved first, then queued as pending", () => {
  const t = ccDayController();
  const made = t.ctrl.saveDayFields(ccDayFields(), "").record;
  assertTrue(made.id.indexOf("day-") === 0, "id prefix");
  assertEqual(made.syncState, "pending");
  assertEqual(t.ctrl.queued.length, 1);
  assertEqual(t.ctrl.queued[0].stored.map((d) => d.id), [made.id]);
  const edited = t.ctrl.saveDayFields(ccDayFields({ title: "Sinh nhật Kim" }), made.id).record;
  assertEqual([edited.id, edited.createdAt, edited.title, edited.syncState], [made.id, made.createdAt, "Sinh nhật Kim", "pending"]);
  assertEqual(t.ctrl.specialDays.length, 1);
  assertEqual(t.ctrl.saveDayFields(ccDayFields(), "day-missing").record, null);
});

test("CalendarController special days: a failed save keeps state and queues nothing", () => {
  const store = createDatesStore(null);
  store.saveSpecialDays = () => false;
  const t = ccDayController({ store: store });
  assertEqual(t.ctrl.saveDayFields(ccDayFields(), "").record, null);
  assertEqual([t.ctrl.specialDays.length, t.ctrl.queued.length], [0, 0]);
});

test("CalendarController special days: delete commits after the undo window", () => {
  const t = ccDayController();
  const made = t.ctrl.saveDayFields(ccDayFields(), "").record;
  const kept = t.ctrl.deleteDayWithUndo(made.id);
  assertEqual([t.ctrl.specialDays.length, t.store.loadSpecialDays().items.length], [0, 0]);
  assertTrue(t.ctrl.pendingDeleteDayIds.has(made.id), "pending delete");
  assertEqual(kept.id, made.id);
  t.timers.advance(5000);
  assertEqual(t.store.loadDeletedIds("day"), [made.id]);
  assertEqual(t.ctrl.deleted, [made.id]);
  assertEqual(t.ctrl.pendingDeleteDayIds.has(made.id), false);
  assertEqual(t.ctrl.undoDayDelete(made.id, kept), false);
  assertEqual(t.ctrl.specialDays.length, 0);
});

test("CalendarController special days: undo inside the window restores and never tombstones", () => {
  const t = ccDayController();
  const made = t.ctrl.saveDayFields(ccDayFields(), "").record;
  const kept = t.ctrl.deleteDayWithUndo(made.id);
  assertEqual(t.ctrl.undoDayDelete(made.id, kept), true);
  assertEqual([t.ctrl.specialDays.length, t.store.loadSpecialDays().items.length], [1, 1]);
  t.timers.advance(6000);
  assertEqual([t.store.loadDeletedIds("day"), t.ctrl.deleted], [[], []]);
});

test("CalendarController special days: love anniversary and list view", () => {
  const t = ccDayController();
  assertEqual(t.ctrl.loveAnniversary(), { iso: "2027-04-02", years: 2, daysLeft: 104 });
  t.app.config.startDate = "nope";
  assertEqual(t.ctrl.loveAnniversary(), null);
});

test("CalendarController special days: calendar entries, list and FAB", () => {
  const t = ccDayController();
  t.ctrl.saveDayFields(ccDayFields(), "");
  const entry = t.ctrl.monthEntries()["2026-12-22"];
  assertEqual(entry.days.length, 1);
  assertEqual(calendarMarkKinds(entry), ["day"]);
  assertEqual(t.ctrl.dayListView().items[0].iso, "2026-12-22");
  assertEqual(t.ctrl.fabAction().label, "Thêm ngày đặc biệt");
});

// ---------- home reminder cards (M2) ----------

test("CalendarController home cards: due reminders, guests and opening Lịch", () => {
  const t = ccDayController();
  const a = t.ctrl.saveDayFields(ccDayFields({ title: "A", date: "1999-12-22", remindDays: 7 }), "").record;
  const b = t.ctrl.saveDayFields(ccDayFields({ title: "B", kind: "anniversary", date: "2025-12-19", remindDays: 0 }), "").record;
  assertEqual(t.ctrl.homeReminders().map((r) => r.day.id), [b.id, a.id]);
  t.ctrl.openFromHome("2026-12-22");
  assertEqual([t.app.dates.route.datesTab, t.ctrl.selectedIso, t.app.switched], ["calendar", "2026-12-22", ["dates"]]);
  t.ctrl.refresh();
  t.app.isAuthenticated = false;
  assertEqual(t.ctrl.homeReminders(), []);
});

// ---------- sync (M3) ----------

function ccSyncDay(id, extra) {
  return Object.assign({ id: id, title: "Ngày " + id, kind: "other", date: "2026-12-22", repeat: "yearly", remindDays: 7,
    note: "", createdAt: 1000, updatedAt: 1000 }, extra || {});
}

function ccSyncController(days, appExtra) {
  const store = createDatesStore(null);
  store.saveSpecialDays(days || []);
  const sent = [];
  const app = ccApp(Object.assign({ pendingIds: [], sendToBackend(p) { sent.push(p); return Promise.resolve(); } }, appExtra || {}));
  app.pendingIdsFor = (prefix) => (prefix === "special_day" ? app.pendingIds : []);
  const ctrl = new CalendarController({ app: app, store: store, now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null });
  ctrl.init();
  return { ctrl: ctrl, app: app, store: store, sent: sent };
}

test("CalendarController sync: mergePulled adds server days and applies and remembers tombstones", () => {
  const t = ccSyncController([ccSyncDay("day-1"), ccSyncDay("day-2")]);
  t.ctrl.mergePulled({ specialDays: [ccSyncDay("day-3", { title: "Từ máy kia" })], deleted: { specialDays: ["day-2"] } });
  assertEqual(t.ctrl.specialDays.map((d) => d.id), ["day-1", "day-3"]);
  assertEqual(t.store.loadSpecialDays().items.map((d) => d.id), ["day-1", "day-3"]);
  assertEqual(t.store.loadDeletedIds("day"), ["day-2"]);
  assertEqual(t.ctrl.deletedDayIds, ["day-2"]);
});

test("CalendarController sync: mergePulled keeps pending outbox days and ignores upserts of pending deletes", () => {
  const t = ccSyncController([ccSyncDay("day-1", { title: "Local", syncState: "pending" }), ccSyncDay("day-2")]);
  t.app.pendingIds = ["day-1"];
  t.ctrl.pendingDeleteDayIds.add("day-9");
  t.ctrl.mergePulled({ specialDays: [ccSyncDay("day-1", { title: "Server" }), ccSyncDay("day-9")] });
  assertEqual(t.ctrl.specialDays.map((d) => [d.id, d.title]), [["day-1", "Local"], ["day-2", "Ngày day-2"]]);
  t.ctrl.mergePulled({});
  assertEqual(t.ctrl.specialDays.length, 2, "works without deleted or specialDays keys");
});

test("CalendarController sync: markSynced removes syncState and saves", () => {
  const t = ccSyncController([ccSyncDay("day-1", { syncState: "pending" })]);
  t.ctrl.markSynced("day-1");
  assertEqual("syncState" in t.ctrl.specialDays[0], false);
  assertEqual("syncState" in t.store.loadSpecialDays().items[0], false);
  t.ctrl.markSynced("day-unknown");
  assertEqual(t.ctrl.specialDays.length, 1);
});

test("CalendarController sync: orphan and unsynced payloads", () => {
  const t = ccSyncController([ccSyncDay("day-1", { syncState: "pending" }), ccSyncDay("day-2", { syncState: "pending" }), ccSyncDay("day-3")]);
  assertEqual(t.ctrl.orphanPendingPayloads(new Set(["special_day:day-1"])), [specialDayPayload(t.ctrl.specialDays[1])]);
  const unsynced = t.ctrl.unsyncedPayloads({ specialDays: [ccSyncDay("day-1")], deleted: { specialDays: [] } });
  assertEqual(unsynced.map((p) => p.id), ["day-2", "day-3"]);
  assertEqual(unsynced[0].type, "special_day");
  assertEqual(t.ctrl.unsyncedPayloads({}).map((p) => p.id), ["day-1", "day-2", "day-3"]);
});

test("CalendarController sync: queueRecord and queueDelete send through the app", () => {
  const t = ccSyncController([]);
  const day = ccSyncDay("day-1", { syncState: "pending" });
  t.ctrl.queueRecord(day);
  t.ctrl.queueDelete("day-1");
  assertEqual(t.sent, [specialDayPayload(day), { type: "delete_special_day", id: "day-1" }]);
  const quiet = ccSyncController([], { sendToBackend: undefined });
  let threw = false;
  try { quiet.ctrl.queueRecord(day); quiet.ctrl.queueDelete("day-1"); } catch (e) { threw = true; }
  assertEqual(threw, false);
});
