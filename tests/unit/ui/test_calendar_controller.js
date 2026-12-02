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

test("CalendarController: the FAB plans a date on the selected day", () => {
  const app = ccApp();
  const ctrl = ccController(app);
  assertEqual(ctrl.fabAction().label, "Lên kế hoạch hẹn");
  ctrl.fabAction().run();
  assertEqual(app.dates.sheetCalls, [{ prefill: { date: "2026-12-19" } }]);
  const bare = ccController(ccApp({ dates: null }));
  bare.fabAction().run();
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
