// WishesController: non-DOM behaviour (doc: null). The DOM paths are covered by the browser checks.

function wcApp(extra) {
  return Object.assign({ isAuthenticated: true, currentView: "wishes", places: [], memories: [], dates: null }, extra || {});
}

function wcWish(over) {
  return Object.assign({
    id: "w1", title: "Ngắm tuyết", kind: "go", note: "", placeId: "", placeName: "", target: 3, progress: 0,
    status: "open", doneOn: "", memoryId: "", planId: "", createdAt: 1000, updatedAt: 1000
  }, over || {});
}

function wcController(opts) {
  const o = opts || {};
  const store = o.store || createDatesStore(null);
  if (o.wishes) store.saveWishes(o.wishes);
  const ctrl = new WishesController({ app: o.app || wcApp(), store: store, now: () => new Date(2026, 11, 19, 10, 0), random: () => 0, doc: null });
  ctrl.init();
  ctrl.queued = [];
  ctrl.deleted = [];
  ctrl.queueRecord = (record) => { ctrl.queued.push(JSON.stringify(record)); return Promise.resolve(); };
  ctrl.queueDelete = (id) => { ctrl.deleted.push(id); return Promise.resolve(); };
  return ctrl;
}

test("WishesController: a fresh store is empty, unreadable data sets the error flag", () => {
  const ctrl = wcController();
  assertEqual([ctrl.wishes, ctrl.wishesError], [[], false]);
  const storage = dtFakeStorage();
  storage.data.journey_wishes_v1 = "{bad";
  assertEqual(wcController({ store: createDatesStore(storage) }).wishesError, true);
});

test("WishesController: an empty title saves nothing", () => {
  const ctrl = wcController();
  assertEqual(ctrl.saveWishFields({ title: " " }, ""), { record: null, missing: ["title"] });
  assertEqual([ctrl.wishes.length, ctrl.queued.length], [0, 0]);
});

test("WishesController: create and edit keep id and createdAt and mark pending", () => {
  const ctrl = wcController();
  let stored = null;
  ctrl.queueRecord = (record) => { stored = ctrl.store.loadWishes().items; ctrl.queued.push(record.id); return Promise.resolve(); };
  const made = ctrl.saveWishFields({ title: "Ngắm tuyết", kind: "go", target: "3" }, "").record;
  assertTrue(made.id.indexOf("wish-") === 0, "id prefix");
  assertEqual(made.syncState, "pending");
  assertEqual(stored.length, 1, "stored before queued");
  const edited = ctrl.saveWishFields({ title: "Đổi tên", kind: "go", target: "3" }, made.id).record;
  assertEqual([edited.id, edited.createdAt, edited.title, edited.syncState], [made.id, made.createdAt, "Đổi tên", "pending"]);
});

test("WishesController: a failing store keeps state and queues nothing", () => {
  const store = createDatesStore(null);
  store.saveWishes = () => false;
  const ctrl = wcController({ store: store });
  assertEqual(ctrl.saveWishFields({ title: "A" }, "").record, null);
  assertEqual([ctrl.wishes.length, ctrl.queued.length], [0, 0]);
});

test("WishesController: done and reopen", () => {
  const ctrl = wcController({ wishes: [wcWish()] });
  assertEqual(ctrl.markDone("w1"), true);
  const w = ctrl.wishes[0];
  assertEqual([w.status, w.doneOn, w.syncState, ctrl.queued.length], ["done", "2026-12-19", "pending", 1]);
  assertEqual(ctrl.markDone("w1"), false);
  assertEqual(ctrl.reopen("w1"), true);
  assertEqual([ctrl.wishes[0].status, ctrl.wishes[0].doneOn], ["open", ""]);
  assertEqual(ctrl.reopen("w1"), false);
});

test("WishesController: counter steps stay inside the target", () => {
  const ctrl = wcController({ wishes: [wcWish()] });
  assertEqual(ctrl.stepProgress("w1", 1), true);
  assertEqual([ctrl.wishes[0].progress, ctrl.queued.length], [1, 1]);
  assertEqual(ctrl.stepProgress("w1", -1), true);
  assertEqual(ctrl.stepProgress("w1", -1), false);
  ["1", "2", "3"].forEach(() => ctrl.stepProgress("w1", 1));
  const queued = ctrl.queued.length;
  assertEqual(ctrl.stepProgress("w1", 1), false);
  assertEqual(ctrl.queued.length, queued);
});

test("WishesController: delete commits after the undo window", () => {
  const timers = makeUndoTimers();
  const ctrl = wcController({ wishes: [wcWish()], app: wcApp({ undo: new UndoQueue(timers) }) });
  const kept = ctrl.deleteWishWithUndo("w1");
  assertEqual([ctrl.wishes.length, ctrl.store.loadWishes().items.length, ctrl.pendingDeleteIds.has("w1")], [0, 0, true]);
  timers.advance(5000);
  assertEqual(ctrl.store.loadDeletedIds("wish"), ["w1"]);
  assertEqual(ctrl.deleted, ["w1"]);
  assertEqual(ctrl.undoWishDelete("w1", kept), false);
  assertEqual(ctrl.wishes.length, 0);
});

test("WishesController: undo inside the window restores and never tombstones", () => {
  const timers = makeUndoTimers();
  const ctrl = wcController({ wishes: [wcWish()], app: wcApp({ undo: new UndoQueue(timers) }) });
  const kept = ctrl.deleteWishWithUndo("w1");
  assertEqual(ctrl.undoWishDelete("w1", kept), true);
  assertEqual([ctrl.wishes.length, ctrl.store.loadWishes().items.length], [1, 1]);
  timers.advance(6000);
  assertEqual(ctrl.store.loadDeletedIds("wish"), []);
  assertEqual(ctrl.deleted, []);
});

function wcThree() {
  return [
    wcWish({ id: "a", kind: "try", createdAt: 100 }),
    wcWish({ id: "b", kind: "go", createdAt: 300 }),
    wcWish({ id: "c", kind: "go", createdAt: 200, status: "done", doneOn: "2026-12-01" })
  ];
}

test("WishesController: listView splits, filters and summarises", () => {
  const ctrl = wcController({ wishes: wcThree() });
  assertEqual(ctrl.listView().visible.map((w) => w.id), ["b", "a"]);
  ctrl.chooseKind("go");
  assertEqual(ctrl.listView().visible.map((w) => w.id), ["b"]);
  ctrl.selectTab("done");
  assertEqual(ctrl.listView().visible.map((w) => w.id), ["c"]);
  assertEqual(ctrl.listView().summary, { total: 3, done: 1, percent: 33 });
  ctrl.selectTab("open");
  ctrl.chooseKind("buy");
  assertEqual(ctrl.listView().emptyKind, "filter");
  assertEqual(wcController().listView().emptyKind, "open");
});

test("WishesController: route state and kind validation", () => {
  const ctrl = wcController();
  ctrl.setRoute({ wishesTab: "done" });
  assertEqual(ctrl.routeState(), { wishesTab: "done" });
  ctrl.setRoute({ wishesTab: "x" });
  assertEqual(ctrl.routeState(), { wishesTab: "done" });
  ctrl.chooseKind("bad");
  assertEqual(ctrl.kind, "all");
});

test("WishesController: menu items follow the wish state", () => {
  const ctrl = wcController({ wishes: [wcWish({ id: "o1" }), wcWish({ id: "o2", progress: 1 }), wcWish({ id: "d1", status: "done", doneOn: "2026-12-01" })] });
  const labels = (id) => ctrl.menuItems(id).map((i) => i.label);
  assertEqual(labels("o1"), ["Sửa", "Xóa"]);
  assertEqual(labels("o2"), ["Sửa", "Bớt 1 lần", "Xóa"]);
  assertEqual(labels("d1"), ["Sửa", "Mở lại", "Xóa"]);
  ctrl.menuItems("o2")[1].onSelect();
  assertEqual(ctrl.wishes.find((w) => w.id === "o2").progress, 0);
});

test("WishesController: form defaults", () => {
  const ctrl = wcController();
  ctrl.kind = "go";
  const fresh = ctrl.formDefaults({});
  assertEqual([fresh.kind, fresh.target], ["go", ""]);
  ctrl.kind = "all";
  assertEqual(ctrl.formDefaults({}).kind, "try");
  const gone = ctrl.formDefaults({ edit: wcWish({ placeId: "x", placeName: "Quán cũ" }) });
  assertEqual([gone.placeId, gone.missingName, gone.target], ["", "Quán cũ", "3"]);
  const live = wcController({ app: wcApp({ places: [{ id: "place-1", name: "X" }] }) });
  assertEqual(live.formDefaults({ prefill: { title: "A", kind: "go", placeId: "place-1", placeName: "X" } }).placeId, "place-1");
});

test("WishesController: revealWish picks the segment and clears a hiding filter", () => {
  const ctrl = wcController();
  ctrl.setRoute({ wishesTab: "done" });
  ctrl.chooseKind("buy");
  ctrl.revealWish(wcWish({ kind: "go" }));
  assertEqual([ctrl.route.wishesTab, ctrl.kind], ["open", "all"]);
  ctrl.chooseKind("go");
  ctrl.revealWish(wcWish({ kind: "go" }));
  assertEqual(ctrl.kind, "go");
});

test("WishesController: fab label and DOM methods without a document", () => {
  const ctrl = wcController();
  assertEqual(ctrl.fabAction().label, "Thêm ước mơ");
  ctrl.render();
  ctrl.refresh();
  ctrl.show();
  ctrl.lock();
  assertEqual(ctrl.isVisible(), false);
  const withDoc = (view) => new WishesController({ app: wcApp({ currentView: view }), store: createDatesStore(null), doc: {} });
  assertEqual(withDoc("wishes").isVisible(), true);
  assertEqual(withDoc("dates").isVisible(), false);
});

function wcMemoryApp(extra) {
  const calls = { dialogs: [], details: [] };
  const app = wcApp(Object.assign({
    openMemoryDialog: (opts) => calls.dialogs.push(opts),
    openMemoryDetail: (memory) => calls.details.push(memory)
  }, extra || {}));
  return { app: app, calls: calls };
}

test("WishesController: saveMemoryFor opens the Moment sheet prefilled and links the saved Moment", () => {
  const made = wcMemoryApp();
  const wish = wcWish({ status: "done", doneOn: "2026-12-01", note: "Mặc ấm" });
  const ctrl = wcController({ app: made.app, wishes: [wish] });
  ctrl.saveMemoryFor("w1");
  assertEqual(made.calls.dialogs.length, 1);
  assertEqual(made.calls.dialogs[0].prefill, momentPrefillFromWish(wish, [], "2026-12-19"));
  made.calls.dialogs[0].onSaved({ id: "mem-9" });
  assertEqual([ctrl.wishes[0].memoryId, ctrl.wishes[0].syncState, ctrl.queued.length], ["mem-9", "pending", 1]);
});

test("WishesController: completeWish marks done and optionally opens the Moment sheet", () => {
  const made = wcMemoryApp();
  const ctrl = wcController({ app: made.app, wishes: [wcWish(), wcWish({ id: "w2", createdAt: 2000 })] });
  assertEqual(ctrl.completeWish("w1", true), true);
  assertEqual([ctrl.wishes[0].status, made.calls.dialogs.length], ["done", 1]);
  assertEqual(ctrl.completeWish("w2", false), true);
  assertEqual([ctrl.wishes[1].status, made.calls.dialogs.length], ["done", 1]);
  assertEqual(ctrl.completeWish("w1", true), false);
  assertEqual(made.calls.dialogs.length, 1);
});

test("WishesController: linkedMemoryId and viewMemory use the live Moments", () => {
  const wish = wcWish({ status: "done", doneOn: "2026-12-01", memoryId: "mem-9" });
  const made = wcMemoryApp({ memories: [{ id: "mem-9" }] });
  const ctrl = wcController({ app: made.app, wishes: [wish] });
  assertEqual(ctrl.linkedMemoryId(wish), "mem-9");
  ctrl.viewMemory("w1");
  assertEqual(made.calls.details, [{ id: "mem-9" }]);
  const gone = wcController({ app: wcMemoryApp({ memories: [] }).app, wishes: [wish] });
  assertEqual(gone.linkedMemoryId(wish), "");
});

function wcDatesStub(plans) {
  return { plans: plans, sheetCalls: [], detailCalls: [],
    openPlanSheet(opts) { this.sheetCalls.push(opts); }, openPlanDetail(id) { this.detailCalls.push(id); } };
}

test("WishesController: planFromWish prefills the plan sheet and links the saved plan", () => {
  const dates = wcDatesStub([]);
  const wish = wcWish({ note: "Mặc ấm" });
  const ctrl = wcController({ app: wcApp({ dates: dates }), wishes: [wish] });
  ctrl.planFromWish("w1");
  assertEqual(dates.sheetCalls.length, 1);
  assertEqual(dates.sheetCalls[0].prefill, planPrefillFromWish(wish, []));
  assertEqual(typeof dates.sheetCalls[0].onSaved, "function");
  dates.sheetCalls[0].onSaved({ id: "plan-9" });
  assertEqual([ctrl.wishes[0].planId, ctrl.wishes[0].syncState, ctrl.queued.length], ["plan-9", "pending", 1]);
});

test("WishesController: without the dates controller there is no plan item", () => {
  const ctrl = wcController({ wishes: [wcWish()] });
  ctrl.planFromWish("w1");
  assertEqual(ctrl.menuItems("w1").map((i) => i.label).indexOf("Lên kế hoạch hẹn"), -1);
  const withDates = wcController({ app: wcApp({ dates: wcDatesStub([]) }), wishes: [wcWish()] });
  assertEqual(withDates.menuItems("w1").map((i) => i.label)[1], "Lên kế hoạch hẹn");
});

test("WishesController: linkedPlan and openLinkedPlan follow the live plans", () => {
  const wish = wcWish({ planId: "plan-9" });
  const dates = wcDatesStub([{ id: "plan-9", date: "2026-12-26", status: "done" }]);
  const ctrl = wcController({ app: wcApp({ dates: dates }), wishes: [wish] });
  assertEqual(ctrl.linkedPlan(wish).id, "plan-9");
  ctrl.openLinkedPlan("w1");
  assertEqual(dates.detailCalls, ["plan-9"]);
  const none = wcDatesStub([]);
  const empty = wcController({ app: wcApp({ dates: none }), wishes: [wish] });
  assertEqual(empty.linkedPlan(wish), null);
  empty.openLinkedPlan("w1");
  assertEqual(none.detailCalls, []);
});

test("WishesController: a Place prefill fills the whole form defaults", () => {
  const app = wcApp({ places: [{ id: "place-1", name: "Hồ Con Rùa" }] });
  const ctrl = wcController({ app: app });
  assertEqual(ctrl.formDefaults({ prefill: wishPrefillFromPlace({ id: "place-1", name: "Hồ Con Rùa" }) }),
    { title: "Cùng đến Hồ Con Rùa", kind: "go", target: "", placeId: "place-1", placeName: "Hồ Con Rùa", note: "", missingName: "" });
});
