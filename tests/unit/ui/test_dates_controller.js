// DatesController: non-DOM behaviour (doc: null). The DOM paths are covered by the browser checks.

function dcApp(extra) {
  return Object.assign({ isAuthenticated: true, places: [], currentView: "dates" }, extra || {});
}

function dcController(opts) {
  const o = opts || {};
  const store = o.store || createDatesStore(null);
  const app = o.app || dcApp();
  const ctrl = new DatesController({ app: app, store: store, now: () => new Date(2026, 11, 19, 10, 0), random: o.random || (() => 0), doc: null });
  ctrl.init();
  return { ctrl: ctrl, store: store, app: app };
}

function dcFailingStore() {
  const base = createDatesStore(null);
  return Object.assign({}, base, { saveIdeas: () => false });
}

test("DatesController: a fresh store shows all 36 seed ideas", () => {
  const { ctrl } = dcController();
  assertEqual(ctrl.ideaView().visible.length, 36);
  assertEqual(ctrl.ideasError, false);
  assertEqual(ctrl.plansError, false);
});

test("DatesController: commitIdeas saves before it queues", () => {
  const { ctrl, store } = dcController();
  const calls = [];
  ctrl.queueRecord = (kind, record) => { calls.push([kind, record.id, store.loadIdeas().items.length]); return Promise.resolve(); };
  const record = { id: "seed-001", source: "seed", favorite: true, hidden: false, updatedAt: 1, syncState: "pending" };
  assertEqual(ctrl.commitIdeas([record], record), true);
  assertEqual(calls, [["idea", "seed-001", 1]]);
});

test("DatesController: a failing store keeps state, queues nothing and returns false", () => {
  const { ctrl } = dcController({ store: dcFailingStore() });
  let queued = 0;
  ctrl.queueRecord = () => { queued += 1; return Promise.resolve(); };
  assertEqual(ctrl.toggleFavorite("seed-002"), false);
  assertEqual(ctrl.ideaRecords, []);
  assertEqual(queued, 0);
});

test("DatesController: toggleFavorite on a seed idea makes one pending state record and queues it", () => {
  const { ctrl, store } = dcController();
  const queued = [];
  ctrl.queueRecord = (kind, record) => { queued.push(record); return Promise.resolve(); };
  ctrl.toggleFavorite("seed-003");
  ctrl.toggleFavorite("seed-003");
  assertEqual(ctrl.ideaRecords.length, 1);
  assertEqual(ctrl.ideaRecords[0].syncState, "pending");
  assertEqual(ctrl.ideaRecords[0].favorite, false);
  assertEqual(queued.length, 2);
  assertEqual(store.loadIdeas().items.length, 1);
});

test("DatesController: hide then unhide a seed idea", () => {
  const { ctrl } = dcController();
  ctrl.hideSeedIdea("seed-004");
  assertEqual(ctrl.ideaView().visible.length, 35);
  assertEqual(ctrl.ideaView().hidden.length, 1);
  ctrl.unhideSeedIdea("seed-004");
  assertEqual(ctrl.ideaRecords[0].hidden, false);
  assertEqual(ctrl.ideaView().visible.length, 36);
});

test("DatesController: unhideAllSeedIdeas saves once and queues once per changed record", () => {
  const { ctrl } = dcController();
  ctrl.hideSeedIdea("seed-001");
  ctrl.hideSeedIdea("seed-002");
  let saves = 0;
  const save = ctrl.store.saveIdeas;
  ctrl.store.saveIdeas = (items) => { saves += 1; return save(items); };
  const queued = [];
  ctrl.queueRecord = (kind, record) => { queued.push(record.id); return Promise.resolve(); };
  ctrl.unhideAllSeedIdeas();
  assertEqual(saves, 1);
  assertEqual(queued.sort(), ["seed-001", "seed-002"]);
  assertEqual(ctrl.ideaView().hidden.length, 0);
});

test("DatesController: route state follows setRoute and the ideas FAB is Thêm ý tưởng", () => {
  const { ctrl } = dcController();
  ctrl.setRoute(parseRoute("#dates/ideas/o-nha"));
  assertEqual(ctrl.routeState(), { datesTab: "ideas", ideaCategory: "o-nha" });
  assertEqual(ctrl.fabAction().label, "Thêm ý tưởng");
  assertEqual(ctrl.ideaView().visible.every((i) => i.category === "o-nha"), true);
});

test("DatesController: selectTab changes the tab without a DOM and ignores a repeat", () => {
  const { ctrl } = dcController();
  ctrl.selectTab("past");
  assertEqual(ctrl.routeState().datesTab, "past");
  ctrl.selectTab("past");
  assertEqual(ctrl.routeState().datesTab, "past");
});

test("DatesController: an unreadable store sets the error flags", () => {
  const storage = { data: { journey_date_ideas_v1: "{bad", journey_date_plans_v1: "{bad" }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } };
  const { ctrl } = dcController({ store: createDatesStore(storage) });
  assertEqual([ctrl.ideasError, ctrl.plansError], [true, true]);
});

test("DatesController: saveIdeaFields rejects an empty title and saves nothing", () => {
  const { ctrl, store } = dcController();
  let queued = 0;
  ctrl.queueRecord = () => { queued += 1; return Promise.resolve(); };
  assertEqual(ctrl.saveIdeaFields({ title: "   ", category: "an-uong" }, ""), null);
  assertEqual(store.loadIdeas().items.length, 0);
  assertEqual(queued, 0);
});

test("DatesController: saveIdeaFields creates a pending own idea and queues it", () => {
  const { ctrl } = dcController();
  const queued = [];
  ctrl.queueRecord = (kind, record) => { queued.push(record.id); return Promise.resolve(); };
  const record = ctrl.saveIdeaFields({ title: " Đi bộ ", category: "ngoai-troi", budget: "", note: "", placeId: "" }, "");
  assertEqual(record.source, "own");
  assertEqual(record.title, "Đi bộ");
  assertEqual(record.syncState, "pending");
  assertEqual(queued, [record.id]);
  assertEqual(ctrl.ideaView().visible.length, 37);
});

test("DatesController: editing keeps createdAt and favorite", () => {
  const { ctrl } = dcController();
  const first = ctrl.saveIdeaFields({ title: "A", category: "o-nha" }, "");
  ctrl.toggleFavorite(first.id);
  const edited = ctrl.saveIdeaFields({ title: "B", category: "o-nha" }, first.id);
  assertEqual(edited.title, "B");
  assertEqual(edited.createdAt, first.createdAt);
  assertEqual(edited.favorite, true);
  assertEqual(ctrl.ideaRecords.length, 1);
});

function dcWithOwnIdea() {
  const timers = makeUndoTimers();
  const app = dcApp({ undo: new UndoQueue(timers) });
  const made = dcController({ app: app });
  const spy = [];
  made.ctrl.queueDelete = (kind, id) => { spy.push([kind, id]); return Promise.resolve(); };
  const idea = made.ctrl.saveIdeaFields({ title: "Xóa thử", category: "o-nha" }, "");
  return { ctrl: made.ctrl, store: made.store, timers: timers, spy: spy, id: idea.id };
}

test("DatesController: delete then commit writes a tombstone and queues the delete once", () => {
  const { ctrl, store, timers, spy, id } = dcWithOwnIdea();
  const kept = ctrl.deleteIdeaWithUndo(id);
  assertEqual(kept.id, id);
  assertEqual(ctrl.ideaRecords.some((r) => r.id === id), false);
  assertEqual(ctrl.pendingDeleteIds.idea.has(id), true);
  timers.advance(5000);
  assertEqual(ctrl.deletedIds.idea.includes(id), true);
  assertEqual(store.loadDeletedIds("idea").includes(id), true);
  assertEqual(spy, [["idea", id]]);
  assertEqual(ctrl.pendingDeleteIds.idea.has(id), false);
});

test("DatesController: PR-09 undo cancels the commit, so nothing is deleted 6 s later", () => {
  const { ctrl, store, timers, spy, id } = dcWithOwnIdea();
  const kept = ctrl.deleteIdeaWithUndo(id);
  assertEqual(ctrl.undoIdeaDelete(id, kept), true);
  timers.advance(6000);
  assertEqual(ctrl.ideaRecords.some((r) => r.id === id), true);
  assertEqual(store.loadIdeas().items.some((r) => r.id === id), true);
  assertEqual(ctrl.deletedIds.idea.includes(id), false);
  assertEqual(store.loadDeletedIds("idea").includes(id), false);
  assertEqual(spy.length, 0);
  assertEqual(ctrl.pendingDeleteIds.idea.has(id), false);
});

test("DatesController: a late undo does not put the idea back", () => {
  const { ctrl, timers, id } = dcWithOwnIdea();
  const kept = ctrl.deleteIdeaWithUndo(id);
  timers.advance(5000);
  assertEqual(ctrl.undoIdeaDelete(id, kept), false);
  assertEqual(ctrl.ideaRecords.some((r) => r.id === id), false);
});

test("DatesController: deleting an unknown or seed idea schedules nothing", () => {
  const { ctrl, timers } = dcWithOwnIdea();
  assertEqual(ctrl.deleteIdeaWithUndo("seed-001"), null);
  assertEqual(ctrl.deleteIdeaWithUndo("idea-missing"), null);
  assertEqual(ctrl.app.undo.has("date_idea:seed-001"), false);
  timers.advance(6000);
  assertEqual(ctrl.deletedIds.idea, []);
});

test("DatesController: nextPick over two candidates never repeats twice in a row", () => {
  const { ctrl } = dcController({ random: () => 0 });
  const two = ctrl.ideaView().visible.slice(0, 2);
  let last = "";
  for (let i = 0; i < 10; i += 1) {
    const pick = ctrl.nextPick(two);
    assertTrue(pick.id !== last, "repeat at " + i);
    last = pick.id;
  }
  assertEqual(ctrl.nextPick([]), null);
});

test("DatesController: newId uses the prefix, the clock and the random source", () => {
  const { ctrl } = dcController({ random: () => 0.5 });
  assertTrue(/^idea-\d+-[0-9a-z]+$/.test(ctrl.newId("idea")));
});
