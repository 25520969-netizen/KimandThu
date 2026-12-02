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

// ---------- plans (Milestone 3) ----------

function dcPlanFields(extra) {
  return Object.assign({ title: "Picnic", date: "2026-12-21", time: "17:30", placeId: "", placeName: "", checklist: [], budget: "", notes: "" }, extra || {});
}

function dcSpyQueue(ctrl, store) {
  const calls = [];
  ctrl.queueRecord = (kind, record) => { calls.push([kind, record.id, store ? store.loadPlans().items.length : -1]); return Promise.resolve(); };
  return calls;
}

test("DatesController: savePlanFields without a title and a date returns both missing and saves nothing", () => {
  const { ctrl, store } = dcController();
  const calls = dcSpyQueue(ctrl, store);
  const result = ctrl.savePlanFields({ title: "  ", date: "" }, "");
  assertEqual(result, { record: null, missing: ["title", "date"] });
  assertEqual(store.loadPlans().items.length, 0);
  assertEqual(calls.length, 0);
});

test("DatesController: a valid plan is saved before it is queued, pending and planned", () => {
  const { ctrl, store } = dcController();
  const calls = dcSpyQueue(ctrl, store);
  const result = ctrl.savePlanFields(dcPlanFields(), "");
  assertEqual(result.record.status, "planned");
  assertEqual(result.record.syncState, "pending");
  assertEqual(calls, [["plan", result.record.id, 1]]);
  assertEqual(store.loadPlans().items.length, 1);
});

test("DatesController: editing a plan keeps status, memoryId and createdAt", () => {
  const { ctrl } = dcController();
  const first = ctrl.savePlanFields(dcPlanFields(), "").record;
  ctrl.completePlan(first.id);
  ctrl.linkMemory(first.id, "mem-1");
  const edited = ctrl.savePlanFields(dcPlanFields({ title: "Đổi tên" }), first.id).record;
  assertEqual(edited.title, "Đổi tên");
  assertEqual([edited.status, edited.memoryId, edited.createdAt], ["done", "mem-1", first.createdAt]);
  assertEqual(ctrl.plans.length, 1);
});

test("DatesController: a plan created from an idea keeps ideaId and ideaTitle", () => {
  const { ctrl } = dcController();
  const idea = ctrl.ideaView().list[0];
  const prefill = planPrefillFromIdea(idea);
  const record = ctrl.savePlanFields(dcPlanFields({ title: prefill.title, ideaId: prefill.ideaId, ideaTitle: prefill.ideaTitle }), "").record;
  assertEqual([record.ideaId, record.ideaTitle], [idea.id, idea.title]);
});

test("DatesController: a failing plan store returns no record and queues nothing", () => {
  const base = createDatesStore(null);
  const { ctrl } = dcController({ store: Object.assign({}, base, { savePlans: () => false }) });
  const calls = dcSpyQueue(ctrl, null);
  assertEqual(ctrl.savePlanFields(dcPlanFields(), ""), { record: null, missing: [] });
  assertEqual(calls.length, 0);
  assertEqual(ctrl.plans, []);
});

test("DatesController: the FAB says Lên kế hoạch hẹn on upcoming and past", () => {
  const { ctrl } = dcController();
  assertEqual(ctrl.fabAction().label, "Lên kế hoạch hẹn");
  ctrl.selectTab("past");
  assertEqual(ctrl.fabAction().label, "Lên kế hoạch hẹn");
});

function dcWithPlan(extra) {
  const timers = makeUndoTimers();
  const app = dcApp(Object.assign({ undo: new UndoQueue(timers), memories: [] }, extra || {}));
  const made = dcController({ app: app });
  const spy = [];
  made.ctrl.queueDelete = (kind, id) => { spy.push([kind, id]); return Promise.resolve(); };
  const queued = dcSpyQueue(made.ctrl, made.store);
  const plan = made.ctrl.savePlanFields(dcPlanFields({ checklist: [{ text: "Đệm", done: false }, { text: "Nước", done: false }] }), "").record;
  queued.length = 0;
  return { ctrl: made.ctrl, store: made.store, app: app, timers: timers, spy: spy, queued: queued, id: plan.id };
}

test("DatesController: toggleChecklist flips one item and queues once", () => {
  const { ctrl, queued, id } = dcWithPlan();
  assertEqual(ctrl.toggleChecklist(id, 1), true);
  assertEqual(ctrl.plans[0].checklist.map((i) => i.done), [false, true]);
  assertEqual(queued.length, 1);
  assertEqual(ctrl.toggleChecklist(id, 5), false);
  assertEqual(queued.length, 1);
});

test("DatesController: cancel then reopen returns to planned; a past-day reopen reports pastDay", () => {
  const { ctrl, id } = dcWithPlan();
  assertEqual(ctrl.cancelPlan(id), true);
  assertEqual(ctrl.plans[0].status, "cancelled");
  assertEqual(ctrl.reopenPlan(id), { ok: true, pastDay: false });
  assertEqual(ctrl.plans[0].status, "planned");
  ctrl.savePlanFields(dcPlanFields({ date: "2026-12-10" }), id);
  ctrl.cancelPlan(id);
  assertEqual(ctrl.reopenPlan(id), { ok: true, pastDay: true });
});

test("DatesController: cancelPlan on a done plan returns false and saves and queues nothing", () => {
  const { ctrl, store, queued, id } = dcWithPlan();
  ctrl.completePlan(id);
  queued.length = 0;
  let saves = 0;
  const save = store.savePlans;
  store.savePlans = (items) => { saves += 1; return save(items); };
  assertEqual(ctrl.cancelPlan(id), false);
  assertEqual(saves, 0);
  assertEqual(queued.length, 0);
  assertEqual(ctrl.plans[0].status, "done");
});

test("DatesController: delete then commit writes a plan tombstone and queues the delete once", () => {
  const { ctrl, store, timers, spy, id } = dcWithPlan();
  assertEqual(ctrl.deletePlanWithUndo(id).id, id);
  assertEqual(ctrl.pendingDeleteIds.plan.has(id), true);
  timers.advance(5000);
  assertEqual(ctrl.deletedIds.plan.includes(id), true);
  assertEqual(store.loadDeletedIds("plan").includes(id), true);
  assertEqual(spy, [["plan", id]]);
  assertEqual(ctrl.pendingDeleteIds.plan.has(id), false);
});

test("DatesController: PR-09 plan undo cancels the commit, so nothing is deleted 6 s later", () => {
  const { ctrl, store, timers, spy, id } = dcWithPlan();
  const kept = ctrl.deletePlanWithUndo(id);
  assertEqual(ctrl.undoPlanDelete(id, kept), true);
  timers.advance(6000);
  assertEqual(ctrl.plans.some((p) => p.id === id), true);
  assertEqual(store.loadPlans().items.some((p) => p.id === id), true);
  assertEqual(ctrl.deletedIds.plan.includes(id), false);
  assertEqual(store.loadDeletedIds("plan").includes(id), false);
  assertEqual(spy.length, 0);
  assertEqual(ctrl.pendingDeleteIds.plan.has(id), false);
});

test("DatesController: a late plan undo does not put the plan back", () => {
  const { ctrl, timers, id } = dcWithPlan();
  const kept = ctrl.deletePlanWithUndo(id);
  timers.advance(5000);
  assertEqual(ctrl.undoPlanDelete(id, kept), false);
  assertEqual(ctrl.plans.some((p) => p.id === id), false);
});

test("DatesController: linkedMemoryId needs the Moment to still exist", () => {
  const { ctrl, app, id } = dcWithPlan({ memories: [{ id: "mem-1" }] });
  ctrl.completePlan(id);
  ctrl.linkMemory(id, "mem-1");
  assertEqual(ctrl.linkedMemoryId(ctrl.plans[0]), "mem-1");
  app.memories = [];
  assertEqual(ctrl.linkedMemoryId(ctrl.plans[0]), "");
  assertEqual(ctrl.linkedMemoryId({ memoryId: "" }), "");
});

test("DatesController: plan actions leave places and memories untouched", () => {
  const places = [{ id: "p1", name: "Công viên" }];
  const memories = [{ id: "mem-1", title: "A" }];
  const before = JSON.stringify([places, memories]);
  const { ctrl, id } = dcWithPlan({ places: places, memories: memories });
  ctrl.toggleChecklist(id, 0);
  ctrl.cancelPlan(id);
  ctrl.reopenPlan(id);
  ctrl.completePlan(id);
  ctrl.deletePlanWithUndo(id);
  assertEqual(JSON.stringify([places, memories]), before);
});

test("DatesController: completePlan makes the plan done, pending and queued", () => {
  const { ctrl, queued, id } = dcWithPlan();
  assertEqual(ctrl.completePlan(id), true);
  assertEqual([ctrl.plans[0].status, ctrl.plans[0].syncState], ["done", "pending"]);
  assertEqual(queued.length, 1);
  assertEqual(ctrl.completePlan(id), false);
});

test("DatesController: linkMemory stores memoryId and queues", () => {
  const { ctrl, queued, id } = dcWithPlan();
  ctrl.completePlan(id);
  queued.length = 0;
  assertEqual(ctrl.linkMemory(id, "mem-9"), true);
  assertEqual(ctrl.plans[0].memoryId, "mem-9");
  assertEqual(queued.length, 1);
});

test("DatesController: momentPrefill without a time ends with T12:00 and carries the notes as the story", () => {
  const { ctrl, id } = dcWithPlan();
  ctrl.savePlanFields(dcPlanFields({ time: "", notes: "Mang áo khoác" }), id);
  const prefill = ctrl.momentPrefill(id);
  assertTrue(/T12:00$/.test(prefill.date), prefill.date);
  assertEqual(prefill.story, "Mang áo khoác");
  assertEqual(ctrl.momentPrefill("plan-missing"), null);
});

test("DatesController: homePlan is null for a guest and picks today's plan for the couple", () => {
  const guest = dcController({ app: dcApp({ isAuthenticated: false }) });
  guest.ctrl.savePlanFields(dcPlanFields({ date: "2026-12-19" }), "");
  assertEqual(guest.ctrl.homePlan(), null);
  const couple = dcController();
  const plan = couple.ctrl.savePlanFields(dcPlanFields({ date: "2026-12-19", time: "17:30" }), "").record;
  assertEqual(couple.ctrl.homePlan().id, plan.id);
  couple.ctrl.completePlan(plan.id);
  assertEqual(couple.ctrl.homePlan(), null);
});

// ---------- M4: sync integration ----------

function dcSyncApp(extra) {
  const sent = [];
  const app = dcApp(Object.assign({
    sent: sent,
    pendingIds: { date_plan: [], date_idea: [] },
    sendToBackend: (payload) => { sent.push(payload); return Promise.resolve(); },
    pendingIdsFor(prefix) { return this.pendingIds[prefix] || []; }
  }, extra || {}));
  return app;
}

const DC_SERVER_PLAN = (id, extra) => Object.assign({
  id: id, title: "Server " + id, date: "2026-12-22", time: "", placeId: "", placeName: "", checklist: [], budget: "",
  notes: "", status: "planned", ideaId: "", ideaTitle: "", memoryId: "", createdAt: 500, updatedAt: 9000
}, extra || {});

test("DatesController: queueRecord and queueDelete send the payloads through app.sendToBackend", () => {
  const app = dcSyncApp();
  const { ctrl } = dcController({ app: app });
  const plan = Object.assign(DC_SERVER_PLAN("plan-1"), { syncState: "pending" });
  ctrl.queueRecord("plan", plan);
  ctrl.queueRecord("idea", { id: "seed-002", source: "seed", favorite: true, hidden: false, updatedAt: 1, syncState: "pending" });
  ctrl.queueDelete("idea", "idea-1");
  ctrl.queueDelete("plan", "plan-1");
  assertEqual(app.sent, [
    datePlanPayload(plan),
    { type: "date_idea", id: "seed-002", source: "seed", favorite: true, hidden: false },
    { type: "delete_date_idea", id: "idea-1" },
    { type: "delete_date_plan", id: "plan-1" }
  ]);
});

test("DatesController: mergePulled applies upserts, keeps pending, honours tombstones", () => {
  const app = dcSyncApp();
  const { ctrl, store } = dcController({ app: app });
  const local = ctrl.savePlanFields(dcPlanFields({ title: "Local" }), "").record;
  app.pendingIds.date_plan = [local.id];
  ctrl.commitPlans(ctrl.plans.concat([DC_SERVER_PLAN("plan-gone")]));
  ctrl.deletedIds.plan.push("plan-old");
  ctrl.mergePulled({
    isAuth: true, since: 5,
    datePlans: [DC_SERVER_PLAN("plan-new"), DC_SERVER_PLAN(local.id, { title: "Server wins?" }), DC_SERVER_PLAN("plan-old")],
    dateIdeas: [],
    deleted: { datePlans: ["plan-gone"], dateIdeas: [] }
  });
  const ids = ctrl.plans.map((p) => p.id);
  assertEqual(ids, [local.id, "plan-new"]);
  assertEqual(ctrl.plans[0].title, "Local", "pending local plan kept");
  assertEqual(store.loadPlans().items.map((p) => p.id), [local.id, "plan-new"], "saved");
  assertTrue(store.loadDeletedIds("plan").includes("plan-gone"), "server tombstone remembered");
});

test("DatesController: PR-03 a pull during the undo window does not bring a deleted plan or idea back", () => {
  const timers = makeUndoTimers();
  const app = dcSyncApp({ undo: new UndoQueue(timers) });
  const { ctrl } = dcController({ app: app });
  ctrl.commitPlans([DC_SERVER_PLAN("plan-9")]);
  const idea = ctrl.saveIdeaFields({ title: "Xóa thử", category: "o-nha" }, "");
  assertTrue(ctrl.removePlanLocally("plan-9") !== null, "removed plan");
  assertTrue(ctrl.removeIdeaLocally(idea.id) !== null, "removed idea");
  ctrl.mergePulled({
    isAuth: true, since: 5,
    datePlans: [DC_SERVER_PLAN("plan-9")],
    dateIdeas: [{ id: idea.id, source: "own", title: "Xóa thử", category: "o-nha", budget: "", note: "", placeId: "", favorite: false, hidden: false, createdAt: 1, updatedAt: 2 }],
    deleted: { datePlans: [], dateIdeas: [] }
  });
  assertEqual(ctrl.plans.map((p) => p.id), []);
  assertEqual(ctrl.ideaRecords.map((r) => r.id), []);
});

test("DatesController: PR-06 mergePulled and unsyncedPayloads work without a deleted key", () => {
  const app = dcSyncApp();
  const { ctrl } = dcController({ app: app });
  ctrl.mergePulled({ isAuth: true, since: 5, datePlans: [DC_SERVER_PLAN("plan-1")], dateIdeas: [] });
  assertEqual(ctrl.plans.map((p) => p.id), ["plan-1"]);
  const payloads = ctrl.unsyncedPayloads({ isAuth: true, since: 0, datePlans: [DC_SERVER_PLAN("plan-1")], dateIdeas: [] });
  assertEqual(payloads, []);
});

test("DatesController: unsyncedPayloads lists local records the server never saw", () => {
  const app = dcSyncApp();
  const { ctrl } = dcController({ app: app });
  ctrl.commitPlans([DC_SERVER_PLAN("plan-1"), DC_SERVER_PLAN("plan-2"), DC_SERVER_PLAN("plan-q")]);
  ctrl.commitIdeas([{ id: "seed-004", source: "seed", favorite: true, hidden: false, updatedAt: 3 }]);
  app.pendingIds.date_plan = ["plan-q"];
  const payloads = ctrl.unsyncedPayloads({ isAuth: true, since: 0, datePlans: [DC_SERVER_PLAN("plan-1")], dateIdeas: [],
    deleted: { datePlans: [], dateIdeas: [] } });
  assertEqual(payloads.map((p) => [p.type, p.id]), [["date_plan", "plan-2"], ["date_idea", "seed-004"]]);
  assertEqual("syncState" in payloads[0], false);
});

test("DatesController: markSynced clears syncState and saves", () => {
  const app = dcSyncApp();
  const { ctrl, store } = dcController({ app: app });
  const plan = ctrl.savePlanFields(dcPlanFields(), "").record;
  const idea = ctrl.saveIdeaFields({ title: "Ý", category: "o-nha" }, "");
  assertEqual(plan.syncState, "pending");
  ctrl.markSynced("plan", plan.id);
  ctrl.markSynced("idea", idea.id);
  assertEqual("syncState" in ctrl.plans[0], false);
  assertEqual("syncState" in store.loadPlans().items[0], false);
  assertEqual("syncState" in store.loadIdeas().items[0], false);
});

test("DatesController: orphanPendingPayloads skips queued keys and synced records", () => {
  const app = dcSyncApp();
  const { ctrl } = dcController({ app: app });
  ctrl.commitPlans([Object.assign(DC_SERVER_PLAN("plan-1"), { syncState: "pending" }),
    Object.assign(DC_SERVER_PLAN("plan-2"), { syncState: "pending" }), DC_SERVER_PLAN("plan-3")]);
  ctrl.commitIdeas([{ id: "seed-001", source: "seed", favorite: true, hidden: false, updatedAt: 1, syncState: "pending" },
    { id: "seed-002", source: "seed", favorite: true, hidden: false, updatedAt: 1, syncState: "pending" }]);
  const out = ctrl.orphanPendingPayloads(new Set(["date_plan:plan-1", "date_idea:seed-002", "memory:m1"]));
  assertEqual(out.map((p) => [p.type, p.id]), [["date_plan", "plan-2"], ["date_idea", "seed-001"]]);
});

// ---------- BUG-01 (M4 triage t5): a tick made while the previous send is in flight ----------

async function dcSettle(cond) {
  for (let i = 0; i < 200 && !cond(); i += 1) await Promise.resolve();
}

asyncTest("DatesController: BUG-01 a second tick during an in-flight send stays pending and survives a pull", async () => {
  const holds = [];
  let hold = false;
  const sent = [];
  let ctrl = null;
  const engine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: (p) => {
      sent.push(p);
      if (hold) return new Promise((resolve) => holds.push(resolve));
      return Promise.resolve({ status: "success" });
    },
    onConfirmed: (entry) => ctrl.markSynced(entry.payload.type === "date_plan" ? "plan" : "idea", entry.payload.id)
  });
  const app = dcApp({
    memories: [],
    sendToBackend: async (payload) => { await engine.enqueue(outboxKey(payload), payload); engine.flush(); },
    pendingIdsFor: (prefix) => engine.keys().filter((k) => k.startsWith(prefix + ":")).map((k) => k.slice(prefix.length + 1))
  });
  ctrl = dcController({ app: app }).ctrl;
  const plan = ctrl.savePlanFields(dcPlanFields({ checklist: [{ text: "Đệm", done: false }, { text: "Nước", done: false }] }), "").record;
  await dcSettle(() => engine.keys().length === 0);
  await engine.flush();
  assertEqual("syncState" in ctrl.plans[0], false, "created plan synced");
  hold = true;
  ctrl.toggleChecklist(plan.id, 0);
  await dcSettle(() => holds.length === 1);
  const serverCopy = Object.assign({}, ctrl.plans[0]);
  delete serverCopy.syncState;
  ctrl.toggleChecklist(plan.id, 1);
  await dcSettle(() => engine.getEntry("date_plan:" + plan.id).payload.checklist[1].done === true);
  holds[0]({ status: "success" });
  await dcSettle(() => holds.length === 2);
  assertEqual(engine.keys(), ["date_plan:" + plan.id], "second tick still queued or in flight");
  assertEqual(ctrl.plans[0].syncState, "pending", "still pending after the first confirm");
  ctrl.mergePulled({
    isAuth: true, since: 5,
    datePlans: [Object.assign(serverCopy, { updatedAt: 99999999999999 })], dateIdeas: [],
    deleted: { datePlans: [], dateIdeas: [] }
  });
  assertEqual(ctrl.plans[0].checklist.map((i) => i.done), [true, true]);
  if (holds.length === 2) holds[1]({ status: "success" });
  await engine.flush();
  assertEqual(engine.keys(), []);
  assertEqual("syncState" in ctrl.plans[0], false, "synced after the second confirm");
  assertEqual(sent[sent.length - 1].checklist.map((i) => i.done), [true, true]);
});

// ---------- BUG-02 (M4 triage t6): a pull never confirms a queued date upsert ----------

async function dcB02Rig() {
  const rig = { clock: { t: 0 }, mode: "ok", sent: [], holds: [], ctrl: null };
  rig.engine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => rig.clock.t,
    send: (p) => {
      rig.sent.push(p);
      if (rig.mode === "fail") return Promise.reject(new TypeError("offline"));
      if (rig.mode === "hold") return new Promise((resolve) => rig.holds.push(resolve));
      return Promise.resolve({ status: "success" });
    },
    onConfirmed: (entry) => rig.ctrl.markSynced(entry.payload.type === "date_plan" ? "plan" : "idea", entry.payload.id)
  });
  const engine = rig.engine;
  const app = dcApp({
    memories: [],
    sendToBackend: async (payload) => { await engine.enqueue(outboxKey(payload), payload); engine.flush(); },
    pendingIdsFor: (prefix) => engine.keys().filter((k) => k.startsWith(prefix + ":")).map((k) => k.slice(prefix.length + 1))
  });
  const made = dcController({ app: app });
  rig.ctrl = made.ctrl;
  rig.store = made.store;
  rig.plan = rig.ctrl.savePlanFields(dcPlanFields({ checklist: [{ text: "Đệm", done: false }, { text: "Nước", done: false }] }), "").record;
  await dcSettle(() => !("syncState" in rig.ctrl.plans[0]));
  await engine.flush();
  assertEqual("syncState" in rig.ctrl.plans[0], false, "created plan synced");
  assertEqual(engine.keys(), [], "outbox empty after create");
  const v1 = Object.assign({}, rig.ctrl.plans[0], { updatedAt: 9000 });
  rig.data = { isAuth: true, since: 5, datePlans: [v1], dateIdeas: [], deleted: { datePlans: [], dateIdeas: [] } };
  rig.key = "date_plan:" + rig.plan.id;
  return rig;
}

async function dcB02SendAndConfirm(rig) {
  rig.mode = "ok";
  rig.clock.t = rig.engine.getEntry(rig.key).nextAttemptAt;
  await rig.engine.flush();
  assertEqual(rig.sent[rig.sent.length - 1].checklist.map((i) => i.done), [false, true], "last sent checklist");
  assertEqual(rig.engine.keys(), [], "outbox empty after confirm");
  assertEqual("syncState" in rig.ctrl.plans[0], false, "synced after confirm");
}

asyncTest("DatesController: BUG-02 an edit waiting in backoff survives a pull that holds the older server copy", async () => {
  const rig = await dcB02Rig();
  const { ctrl, engine } = rig;
  rig.mode = "fail";
  ctrl.toggleChecklist(rig.plan.id, 1);
  await dcSettle(() => engine.getEntry(rig.key) !== null && engine.getEntry(rig.key).attempts === 1);
  assertEqual(engine.getEntry(rig.key).attempts, 1, "one failed attempt");
  assertTrue(engine.getEntry(rig.key).nextAttemptAt > rig.clock.t, "in backoff");
  await engine.flush();
  const removed = await engine.reconcile(rig.data);
  ctrl.mergePulled(rig.data);
  assertEqual(removed, []);
  assertEqual(engine.keys(), [rig.key]);
  assertEqual(ctrl.plans[0].checklist.map((i) => i.done), [false, true]);
  assertEqual(ctrl.plans[0].syncState, "pending");
  assertEqual(rig.store.loadPlans().items[0].checklist[1].done, true);
  await dcB02SendAndConfirm(rig);
});

asyncTest("DatesController: BUG-02 an edit made during the GET survives the pull, and a failed send keeps it queued", async () => {
  const rig = await dcB02Rig();
  const { ctrl, engine } = rig;
  await engine.flush();
  rig.mode = "hold";
  ctrl.toggleChecklist(rig.plan.id, 1);
  await dcSettle(() => rig.holds.length === 1);
  assertEqual(rig.holds.length, 1, "send in flight");
  const removed = await engine.reconcile(rig.data);
  ctrl.mergePulled(rig.data);
  assertEqual(removed, []);
  assertEqual(engine.keys(), [rig.key]);
  assertEqual(ctrl.plans[0].checklist.map((i) => i.done), [false, true]);
  assertEqual(ctrl.plans[0].syncState, "pending");
  rig.holds[0]({ status: "error", retryable: true });
  await dcSettle(() => engine.getEntry(rig.key) !== null && engine.getEntry(rig.key).attempts === 1);
  assertEqual(engine.getEntry(rig.key).attempts, 1, "one failed attempt");
  assertEqual(engine.keys(), [rig.key], "still queued");
  assertEqual(ctrl.plans[0].syncState, "pending", "still pending");
  await dcB02SendAndConfirm(rig);
});

test("DatesController: the calendar tab routes, selects and delegates the FAB", () => {
  const { ctrl, app } = dcController();
  ctrl.setRoute(parseRoute("#dates/calendar"));
  assertEqual(ctrl.routeState().datesTab, "calendar");
  assertEqual(ctrl.fabAction().label, "Lên kế hoạch hẹn");
  app.calendar = { fabAction: () => ({ label: "X", run() {} }) };
  assertEqual(ctrl.fabAction().label, "X");
  ctrl.selectTab("upcoming");
  assertEqual(ctrl.routeState().datesTab, "upcoming");
  ctrl.selectTab("calendar");
  assertEqual(ctrl.routeState().datesTab, "calendar");
});
