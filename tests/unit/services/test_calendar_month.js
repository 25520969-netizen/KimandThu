// Calendar month maths: ISO day helpers, Monday-first grid, per-day entries.

function cmSnapshot(value) { return JSON.stringify(value); }

test("buildMonthGrid: December 2026 is Monday-first with today flagged once", () => {
  const grid = buildMonthGrid("2026-12", "2026-12-19");
  assertEqual([grid.leading, grid.days.length, grid.trailing], [1, 31, 3]);
  assertEqual(grid.days[18], { iso: "2026-12-19", day: 19, weekday: 6, isToday: true });
  assertEqual(grid.days.filter((d) => d.isToday).length, 1);
});

test("buildMonthGrid: other months", () => {
  const nov = buildMonthGrid("2026-11", "2026-12-19");
  assertEqual([nov.leading, nov.trailing, nov.days.length], [6, 6, 30]);
  assertEqual(nov.days.filter((d) => d.isToday).length, 0);
  const feb27 = buildMonthGrid("2027-02", "2026-12-19");
  assertEqual([feb27.leading, feb27.trailing, feb27.days.length], [0, 0, 28]);
  const feb28 = buildMonthGrid("2028-02", "2026-12-19");
  assertEqual([feb28.leading, feb28.trailing, feb28.days.length], [1, 5, 29]);
});

test("shiftMonthKey crosses years in both directions", () => {
  assertEqual(shiftMonthKey("2026-12", 1), "2027-01");
  assertEqual(shiftMonthKey("2027-01", -1), "2026-12");
  assertEqual(shiftMonthKey("2026-01", -13), "2024-12");
});

test("addDaysIso, monthRange, monthKeyOf, parseIsoDate and day numbers", () => {
  assertEqual(addDaysIso("2026-12-31", 1), "2027-01-01");
  assertEqual(addDaysIso("2028-02-28", 1), "2028-02-29");
  assertEqual(addDaysIso("2026-03-01", -1), "2026-02-28");
  assertEqual(monthRange("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assertEqual(monthKeyOf("bad"), "");
  assertEqual(monthKeyOf("2026-12-19"), "2026-12");
  assertEqual(parseIsoDate("2026-02-30"), null);
  assertEqual(parseIsoDate("2026-12-19"), { year: 2026, month: 12, day: 19 });
  assertEqual(isoFromDayNumber(isoDayNumber("2026-12-19")), "2026-12-19");
  assertTrue(Number.isNaN(isoDayNumber("bad")), "NaN for an invalid day");
});

function cmSources() {
  return {
    plans: [
      { id: "p1", date: "2026-12-19", time: "17:30", status: "planned" },
      { id: "p2", date: "2026-12-19", time: "09:00", status: "done" },
      { id: "p3", date: "2026-12-20", time: "", status: "cancelled" },
      { id: "p4", date: "2027-01-02", status: "planned" }
    ],
    memories: [
      { id: "m1", date: "2026-12-19T23:30" }, { id: "m2", date: "2026-12-05" },
      { id: "m3", date: "garbage" }, { id: "m4", date: "2026-11-30" }
    ]
  };
}

test("collectCalendarEntries: plans and memories land on their own day", () => {
  const src = cmSources();
  const before = cmSnapshot(src);
  const entries = collectCalendarEntries(src, "2026-12-01", "2026-12-31");
  assertEqual(Object.keys(entries).sort(), ["2026-12-05", "2026-12-19", "2026-12-20"]);
  assertEqual(entries["2026-12-19"].plans.map((p) => p.id), ["p2", "p1"]);
  assertEqual(entries["2026-12-19"].memories.map((m) => m.id), ["m1"]);
  assertEqual(calendarMarkKinds(entries["2026-12-19"]), ["plan", "memory"]);
  assertEqual(entries["2026-12-20"].plans.map((p) => p.id), ["p3"]);
  assertEqual(calendarMarkKinds(entries["2026-12-20"]), []);
  assertEqual(calendarMarkKinds(undefined), []);
  assertEqual(cmSnapshot(src), before);
});

test("collectCalendarEntries: day occurrences and love milestones mark the day", () => {
  const occ = [{ iso: "2026-12-22", day: { id: "d1" } }];
  const before = cmSnapshot(occ);
  const dec = collectCalendarEntries({ dayOccurrences: occ }, "2026-12-01", "2026-12-31");
  assertEqual(dec["2026-12-22"].days.length, 1);
  assertEqual(calendarMarkKinds(dec["2026-12-22"]), ["day"]);
  const nov = collectCalendarEntries({ loveStart: "2025-04-02T19:00:00" }, "2026-11-01", "2026-11-30");
  assertEqual(nov["2026-11-23"].milestones.length, 1);
  assertEqual(calendarMarkKinds(nov["2026-11-23"]), ["day"]);
  assertEqual(cmSnapshot(occ), before);
});

test("collectCalendarEntries: empty sources give no entries", () => {
  assertEqual(collectCalendarEntries({}, "2026-12-01", "2026-12-31"), {});
});
