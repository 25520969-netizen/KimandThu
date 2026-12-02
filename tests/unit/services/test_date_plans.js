// Date plans service (pure).

const DP_TODAY = "2026-12-19";
const DP_PLAN = (id, date, time, extra) => Object.assign({
  id: id, title: "P " + id, date: date, time: time, placeId: "", placeName: "", checklist: [], budget: "", notes: "",
  status: "planned", ideaId: "", ideaTitle: "", memoryId: "", createdAt: 1000, updatedAt: 1000
}, extra || {});

test("plans: normalizePlanFields validates date and time, clamps text", () => {
  assertEqual(normalizePlanFields({ title: "x", date: "2026-02-30" }).date, "");
  assertEqual(normalizePlanFields({ title: "x", date: "2026-02-28" }).date, "2026-02-28");
  assertEqual(normalizePlanFields({ title: "x", date: "2028-02-29" }).date, "2028-02-29");
  assertEqual(normalizePlanFields({ title: "x", date: "19/12/2026" }).date, "");
  assertEqual(normalizePlanFields({ title: "x", time: "24:00" }).time, "");
  assertEqual(normalizePlanFields({ title: "x", time: "23:59" }).time, "23:59");
  assertEqual(normalizePlanFields({ title: "x", time: "9:00" }).time, "");
  const n = normalizePlanFields({ title: "t".repeat(100), notes: "n".repeat(600), budget: "b".repeat(70), placeName: "p".repeat(130) });
  assertEqual(n.title.length, 80);
  assertEqual(n.notes.length, 500);
  assertEqual(n.budget.length, 60);
  assertEqual(n.placeName.length, 120);
});

test("plans: checklist normalization", () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ text: "item " + i, done: i === 0 }));
  assertEqual(normalizePlanFields({ checklist: many }).checklist.length, 10);
  const n = normalizePlanFields({ checklist: [{ text: "  a ", done: "yes" }, { text: "   ", done: true }, { text: "b".repeat(70), done: true }] });
  assertEqual(n.checklist.length, 2);
  assertEqual(n.checklist[0], { text: "a", done: false });
  assertEqual(n.checklist[1].text.length, 60);
  assertEqual(n.checklist[1].done, true);
  assertEqual(normalizePlanFields({ checklist: "nope" }).checklist, []);
});

test("plans: missingPlanFields", () => {
  assertEqual(missingPlanFields({ title: " ", date: "" }), ["title", "date"]);
  assertEqual(missingPlanFields({ title: "a", date: "2026-12-19" }), []);
  assertEqual(missingPlanFields({ title: "a", date: "2026-13-01" }), ["date"]);
});

test("plans: createDatePlan and updateDatePlan keep the right fields", () => {
  const plan = createDatePlan({ title: " Picnic ", date: "2026-12-19", time: "17:30", ideaId: "seed-009", ideaTitle: "Picnic" }, { id: "plan-1-a", now: 500 });
  assertEqual(plan.status, "planned");
  assertEqual(plan.memoryId, "");
  assertEqual(plan.createdAt, 500);
  assertEqual(plan.updatedAt, 500);
  assertEqual(plan.title, "Picnic");
  assertThrows(() => createDatePlan({ title: "", date: "" }, { id: "x", now: 1 }), "missing");
  try { createDatePlan({ title: "", date: "" }, { id: "x", now: 1 }); } catch (e) { assertEqual(e.message, "missing:title,date"); }
  const done = Object.assign({}, plan, { status: "done", memoryId: "m1" });
  const next = updateDatePlan([done], "plan-1-a", { title: "Mới", date: "2026-12-20", time: "", ideaId: "zzz", status: "planned" }, 900);
  assertEqual(next[0].title, "Mới");
  assertEqual(next[0].date, "2026-12-20");
  assertEqual(next[0].status, "done");
  assertEqual(next[0].memoryId, "m1");
  assertEqual(next[0].ideaId, "seed-009");
  assertEqual(next[0].ideaTitle, "Picnic");
  assertEqual(next[0].createdAt, 500);
  assertEqual(next[0].updatedAt, 900);
  assertEqual(done.title, "Picnic");
  assertThrows(() => updateDatePlan([done], "plan-1-a", { title: "", date: "2026-12-20" }, 1), "update missing");
});

test("plans: status transition table", () => {
  assertTrue(canChangePlanStatus("planned", "done"), "p>d");
  assertTrue(canChangePlanStatus("planned", "cancelled"), "p>c");
  assertTrue(canChangePlanStatus("done", "planned"), "d>p");
  assertTrue(canChangePlanStatus("cancelled", "planned"), "c>p");
  assertTrue(!canChangePlanStatus("done", "cancelled"), "d>c");
  assertTrue(!canChangePlanStatus("cancelled", "done"), "c>d");
  const plans = [DP_PLAN("a", "2026-12-19", "")];
  assertEqual(setDatePlanStatus(plans, "a", "done", 5)[0].status, "done");
  assertEqual(setDatePlanStatus(plans, "a", "done", 5)[0].updatedAt, 5);
  assertEqual(setDatePlanStatus(plans, "a", "planned", 5), plans);
  const done = setDatePlanStatus(plans, "a", "done", 5);
  assertThrows(() => setDatePlanStatus(done, "a", "cancelled", 6), "d>c throws");
  assertEqual(plans[0].status, "planned");
});

test("plans: checklist toggle, memory link, remove", () => {
  const plans = [DP_PLAN("a", "2026-12-19", "", { checklist: [{ text: "x", done: false }, { text: "y", done: true }] })];
  const t = toggleChecklistItem(plans, "a", 0, 7);
  assertEqual(t[0].checklist, [{ text: "x", done: true }, { text: "y", done: true }]);
  assertEqual(plans[0].checklist[0].done, false);
  assertEqual(toggleChecklistItem(plans, "a", 5, 7)[0].checklist.length, 2);
  assertEqual(linkPlanMemory(plans, "a", "mem-1", 8)[0].memoryId, "mem-1");
  assertEqual(removeDatePlan(plans, "a"), []);
  assertEqual(planChecklistProgress(t[0]), { done: 2, total: 2 });
  assertEqual(planChecklistProgress(plans[0]), { done: 1, total: 2 });
});

function dpFixture() {
  return [
    DP_PLAN("overdue", "2026-12-18", "", { createdAt: 1 }),
    DP_PLAN("today-none", "2026-12-19", "", { createdAt: 2 }),
    DP_PLAN("today-9", "2026-12-19", "09:00", { createdAt: 3 }),
    DP_PLAN("today-2330", "2026-12-19", "23:30", { createdAt: 4 }),
    DP_PLAN("tomorrow", "2026-12-20", "", { createdAt: 5 }),
    DP_PLAN("later", "2027-01-02", "", { createdAt: 6 }),
    DP_PLAN("done", "2026-12-10", "", { status: "done", createdAt: 7 }),
    DP_PLAN("cancelled", "2026-12-12", "", { status: "cancelled", createdAt: 8 })
  ];
}

test("plans: buckets and sorting", () => {
  const plans = dpFixture();
  assertEqual(planBucket(plans[0], DP_TODAY), "overdue");
  assertEqual(planBucket(plans[1], DP_TODAY), "upcoming");
  assertEqual(planBucket(plans[6], DP_TODAY), "done");
  assertEqual(planBucket(plans[7], DP_TODAY), "cancelled");
  assertEqual(upcomingDatePlans(plans, DP_TODAY).map((p) => p.id), ["today-none", "today-9", "today-2330", "tomorrow", "later"]);
  assertEqual(pastDatePlans(plans, DP_TODAY).map((p) => p.id), ["overdue", "cancelled", "done"]);
  assertEqual(overduePlanCount(plans, DP_TODAY), 1);
  const groups = groupPlansByMonth(upcomingDatePlans(plans, DP_TODAY));
  assertEqual(groups.map((g) => g.month), ["2026-12", "2027-01"]);
  assertEqual(groups.map((g) => g.plans.length), [4, 1]);
  assertEqual(plans.length, 8);
});

test("plans: ties sort by time then createdAt", () => {
  const plans = [DP_PLAN("b", "2026-12-20", "10:00", { createdAt: 2 }), DP_PLAN("a", "2026-12-20", "10:00", { createdAt: 1 })];
  assertEqual(upcomingDatePlans(plans, DP_TODAY).map((p) => p.id), ["a", "b"]);
  const past = [DP_PLAN("x", "2026-12-01", "08:00", { status: "done", createdAt: 1 }), DP_PLAN("y", "2026-12-01", "20:00", { status: "done", createdAt: 2 })];
  assertEqual(pastDatePlans(past, DP_TODAY).map((p) => p.id), ["y", "x"]);
});

test("plans: a 23:30 plan stays on its local day (UI-5)", () => {
  const plan = DP_PLAN("late", "2026-12-19", "23:30");
  const late = formatLocalDate(new Date(2026, 11, 19, 23, 45));
  assertEqual(late, "2026-12-19");
  assertEqual(planBucket(plan, late), "upcoming");
  assertEqual(relativeDayLabel(plan.date, late), "Hôm nay");
  const after = formatLocalDate(new Date(2026, 11, 20, 0, 5));
  assertEqual(planBucket(plan, after), "overdue");
});

test("plans: relativeDayLabel and daysUntil", () => {
  assertEqual(relativeDayLabel("2026-12-19", DP_TODAY), "Hôm nay");
  assertEqual(relativeDayLabel("2026-12-20", DP_TODAY), "Ngày mai");
  assertEqual(relativeDayLabel("2026-12-21", DP_TODAY), "Còn 2 ngày");
  assertEqual(relativeDayLabel("2027-01-18", DP_TODAY), "Còn 30 ngày");
  assertEqual(relativeDayLabel("2027-01-19", DP_TODAY), "");
  assertEqual(relativeDayLabel("2026-12-18", DP_TODAY), "");
  assertEqual(relativeDayLabel("2027-01-01", "2026-12-31"), "Ngày mai");
  assertEqual(daysUntil("2026-12-18", DP_TODAY), -1);
});

test("plans: nextHomeDatePlan uses a 24 h window", () => {
  const now = new Date(2026, 11, 19, 18, 0);
  assertEqual(nextHomeDatePlan([DP_PLAN("a", "2026-12-19", "09:00")], now).id, "a");
  assertEqual(nextHomeDatePlan([DP_PLAN("a", "2026-12-20", "17:00")], now).id, "a");
  assertEqual(nextHomeDatePlan([DP_PLAN("a", "2026-12-20", "19:00")], now), null);
  assertEqual(nextHomeDatePlan([DP_PLAN("a", "2026-12-20", "")], now).id, "a");
  assertEqual(nextHomeDatePlan([DP_PLAN("a", "2026-12-19", "", { status: "done" }), DP_PLAN("b", "2026-12-19", "", { status: "cancelled" })], now), null);
  assertEqual(nextHomeDatePlan([DP_PLAN("late", "2026-12-20", "10:00"), DP_PLAN("early", "2026-12-19", "20:00")], now).id, "early");
  assertEqual(nextHomeDatePlan([DP_PLAN("old", "2026-12-18", "")], now), null);
  assertEqual(nextHomeDatePlan([], now), null);
});

test("plans: planMenuActions", () => {
  const up = DP_PLAN("u", "2026-12-20", "");
  const over = DP_PLAN("o", "2026-12-18", "");
  const done = DP_PLAN("d", "2026-12-10", "", { status: "done" });
  const canc = DP_PLAN("c", "2026-12-10", "", { status: "cancelled" });
  assertEqual(planMenuActions(up, DP_TODAY, "card"), ["edit", "cancel", "delete"]);
  assertEqual(planMenuActions(over, DP_TODAY, "card"), ["edit", "delete"]);
  assertEqual(planMenuActions(done, DP_TODAY, "card"), ["edit", "reopen", "delete"]);
  assertEqual(planMenuActions(canc, DP_TODAY, "card"), ["edit", "reopen", "delete"]);
  assertEqual(planMenuActions(up, DP_TODAY, "detail"), ["cancel", "delete"]);
  assertEqual(planMenuActions(over, DP_TODAY, "detail"), ["cancel", "delete"]);
  assertEqual(planMenuActions(done, DP_TODAY, "detail"), ["reopen", "delete"]);
  assertEqual(planMenuActions(canc, DP_TODAY, "detail"), ["edit", "delete"]);
});

test("plans: prefills", () => {
  assertEqual(
    planPrefillFromIdea({ id: "seed-009", title: "Picnic", note: "Mang đệm", placeId: "p1" }),
    { title: "Picnic", notes: "Mang đệm", placeId: "p1", ideaId: "seed-009", ideaTitle: "Picnic" }
  );
  const long = planPrefillFromPlace({ id: "p9", name: "N".repeat(85) });
  assertEqual(long.title.length, 80);
  assertEqual(long.placeId, "p9");
  assertEqual(planPrefillFromPlace({ id: "p1", name: "Hồ" }).title, "Hẹn ở Hồ");
  const places = [{ id: "p1", name: "Công viên" }];
  const withTime = DP_PLAN("a", "2026-12-14", "17:30", { placeId: "p1", placeName: "Cũ", notes: "áo khoác" });
  assertEqual(momentPrefillFromPlan(withTime, places), { title: "P a", date: "2026-12-14T17:30", location: "Công viên", placeId: "p1", story: "áo khoác" });
  const noTime = DP_PLAN("b", "2026-12-14", "");
  assertEqual(momentPrefillFromPlan(noTime, places), { title: "P b", date: "2026-12-14T12:00", location: "", placeId: "", story: "" });
  const gone = DP_PLAN("c", "2026-12-14", "", { placeId: "zz", placeName: "Quán cũ" });
  assertEqual(momentPrefillFromPlan(gone, places), { title: "P c", date: "2026-12-14T12:00", location: "Quán cũ", placeId: "", story: "" });
});

test("plans: resolvePlanPlace and resolvePlanMemory", () => {
  const places = [{ id: "p1", name: "Công viên" }];
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", "", { placeId: "p1" }), places).deleted, false);
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", "", { placeId: "p1" }), places).name, "Công viên");
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", "", { placeId: "p2", placeName: "Đã xóa" }), places), { place: null, deleted: true, name: "Đã xóa" });
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", ""), places), null);
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", "", { placeId: "p1" }), undefined).deleted, true);
  assertEqual(resolvePlanPlace(DP_PLAN("a", "2026-12-14", "", { placeId: "p1" }), null).deleted, true);
  assertEqual(resolvePlanMemory(DP_PLAN("a", "2026-12-14", "", { memoryId: "m1" }), [{ id: "m1" }]).id, "m1");
  assertEqual(resolvePlanMemory(DP_PLAN("a", "2026-12-14", "", { memoryId: "m1" }), undefined), null);
  assertEqual(resolvePlanMemory(DP_PLAN("a", "2026-12-14", ""), [{ id: "m1" }]), null);
});

test("plans: datePlanPayload is a whitelist with a boolean checklist (M4)", () => {
  const plan = DP_PLAN("plan-1", "2026-12-19", "17:30", {
    syncState: "pending", updatedAt: 5000, passcode: "correct-horse-battery", evil: "x",
    checklist: [{ text: "Hoa", done: "yes" }, { text: "Vé", done: true, extra: 1 }]
  });
  const p = datePlanPayload(plan);
  assertEqual(Object.keys(p), ["type", "id", "title", "date", "time", "placeId", "placeName", "checklist",
    "budget", "notes", "status", "ideaId", "ideaTitle", "memoryId", "createdAt"]);
  assertEqual(p.type, "date_plan");
  assertEqual(p.checklist, [{ text: "Hoa", done: false }, { text: "Vé", done: true }]);
  ["syncState", "updatedAt", "passcode", "evil"].forEach((k) => assertTrue(!(k in p), k));
  assertEqual(plan.syncState, "pending", "input not mutated");
});
