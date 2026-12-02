// Special days: normalising, occurrences, countdown, ordinals, sorting, reminders, payload.

const SD_TODAY = "2026-12-19";
const SD_FIX = [
  { id: "y1", title: "Sinh nhật Thư", kind: "birthday", date: "1999-12-22", repeat: "yearly", remindDays: 7, note: "" },
  { id: "y2", title: "Kỷ niệm ba", kind: "anniversary", date: "2025-12-19", repeat: "yearly", remindDays: 7, note: "" },
  { id: "o1", title: "Một lần cuối năm", kind: "other", date: "2026-12-31", repeat: "once", remindDays: 7, note: "" },
  { id: "o2", title: "Đã qua", kind: "other", date: "2026-12-01", repeat: "once", remindDays: 7, note: "" },
  { id: "y3", title: "Bắt đầu năm sau", kind: "other", date: "2027-03-08", repeat: "yearly", remindDays: 7, note: "" },
  { id: "y4", title: "Ngày nhuận", kind: "anniversary", date: "2024-02-29", repeat: "yearly", remindDays: 7, note: "" },
  { id: "y5", title: "Đầu năm", kind: "other", date: "2020-01-05", repeat: "yearly", remindDays: 7, note: "" },
  { id: "bad", title: "Hỏng", kind: "other", date: "", repeat: "yearly", remindDays: 7, note: "" }
];

function sdDay(id, kind, date, remind) {
  return { id: id, title: id, kind: kind, date: date, repeat: "yearly", remindDays: remind, note: "" };
}

test("normalizeSpecialDayFields clamps text and falls back on unknown values", () => {
  assertEqual(normalizeSpecialDayFields({ title: "a".repeat(70), date: "2026-12-19" }).title.length, 60);
  assertEqual(normalizeSpecialDayFields({ title: "x", note: "n".repeat(250) }).note.length, 200);
  assertEqual(normalizeSpecialDayFields({ kind: "evil" }).kind, "other");
  assertEqual(normalizeSpecialDayFields({ repeat: "x" }).repeat, "yearly");
  assertEqual(normalizeSpecialDayFields({ remindDays: "3" }).remindDays, 3);
  assertEqual(normalizeSpecialDayFields({ remindDays: "-1" }).remindDays, -1);
  assertEqual(normalizeSpecialDayFields({ remindDays: 14 }).remindDays, 14);
  assertEqual(normalizeSpecialDayFields({ remindDays: 5 }).remindDays, 7);
  assertEqual(normalizeSpecialDayFields({ remindDays: "" }).remindDays, 7);
  assertEqual(normalizeSpecialDayFields({}).remindDays, 7);
  assertEqual(normalizeSpecialDayFields({ date: "2026-02-30" }).date, "");
  assertEqual(normalizeSpecialDayFields({ date: "19/12/2026" }).date, "");
  assertEqual(normalizeSpecialDayFields({ date: "2028-02-29" }).date, "2028-02-29");
});

test("missingSpecialDayFields and createSpecialDay validate", () => {
  assertEqual(missingSpecialDayFields({ title: " ", date: "" }), ["title", "date"]);
  assertEqual(missingSpecialDayFields({ title: "a", date: "2026-12-19" }), []);
  let threw = false;
  try { createSpecialDay({ title: " ", date: "2026-12-19" }, { id: "day-1", now: 1 }); } catch (e) { threw = /^missing:title/.test(e.message); }
  assertTrue(threw, "create must throw missing:title");
  const made = createSpecialDay({ title: " Hi ", date: "2026-12-19", kind: "birthday" }, { id: "day-1", now: 5 });
  assertEqual([made.id, made.title, made.createdAt, made.updatedAt], ["day-1", "Hi", 5, 5]);
});

test("update and remove keep id and createdAt and never mutate their input", () => {
  const list = [createSpecialDay({ title: "A", date: "2026-12-19" }, { id: "d1", now: 1 })];
  const before = JSON.stringify(list);
  const next = updateSpecialDay(list, "d1", { title: "B", date: "2026-12-20" }, 9);
  assertEqual([next[0].id, next[0].createdAt, next[0].title, next[0].updatedAt], ["d1", 1, "B", 9]);
  const removed = removeSpecialDay(list, "d1");
  assertEqual(removed, []);
  assertEqual(JSON.stringify(list), before);
});

test("specialDayOccurrence moves Feb 29 to Feb 28 in common years", () => {
  const leap = { date: "2024-02-29", repeat: "yearly" };
  assertEqual(specialDayOccurrence(leap, 2027), "2027-02-28");
  assertEqual(specialDayOccurrence(leap, 2028), "2028-02-29");
  assertEqual(specialDayOccurrence({ date: "" }, 2027), "");
});

test("nextSpecialDayOccurrence", () => {
  const by = (id) => SD_FIX.find((d) => d.id === id);
  const next = (id) => nextSpecialDayOccurrence(by(id), SD_TODAY);
  assertEqual(next("y1"), "2026-12-22");
  assertEqual(next("y2"), "2026-12-19");
  assertEqual(next("o1"), "2026-12-31");
  assertEqual(next("o2"), null);
  assertEqual(next("y3"), "2027-03-08");
  assertEqual(next("y4"), "2027-02-28");
  assertEqual(next("y5"), "2027-01-05");
  assertEqual(next("bad"), null);
});

test("countdown labels", () => {
  assertEqual(specialDayCountdownLabel(0), "Hôm nay");
  assertEqual(specialDayCountdownLabel(1), "Ngày mai");
  assertEqual(specialDayCountdownLabel(104), "Còn 104 ngày");
});

test("specialDayOrdinalText", () => {
  assertEqual(specialDayOrdinalText(sdDay("b", "birthday", "1999-12-22", 7), "2026-12-22"), "Tròn 27 tuổi");
  assertEqual(specialDayOrdinalText(sdDay("a", "anniversary", "2025-12-19", 7), "2026-12-19"), "Tròn 1 năm");
  assertEqual(specialDayOrdinalText(sdDay("l", "anniversary", "2024-02-29", 7), "2027-02-28"), "Tròn 3 năm");
  assertEqual(specialDayOrdinalText(sdDay("o", "other", "2020-01-05", 7), "2027-01-05"), "");
  const once = Object.assign(sdDay("n", "birthday", "2020-01-05", 7), { repeat: "once" });
  assertEqual(specialDayOrdinalText(once, "2020-01-05"), "");
  assertEqual(specialDayOrdinalText(sdDay("s", "anniversary", "2027-03-08", 7), "2027-03-08"), "");
});

test("specialDaysInRange covers months and year crossings", () => {
  const isos = (from, to) => specialDaysInRange(SD_FIX, from, to).map((x) => x.iso);
  assertEqual(isos("2026-12-01", "2026-12-31"), ["2026-12-01", "2026-12-19", "2026-12-22", "2026-12-31"]);
  assertEqual(isos("2026-12-28", "2027-01-08"), ["2026-12-31", "2027-01-05"]);
  assertEqual(isos("2027-02-01", "2027-02-28"), ["2027-02-28"]);
  assertEqual(specialDaysInRange(SD_FIX, "2026-12-01", "2026-12-31").map((x) => x.day.id), ["o2", "y2", "y1", "o1"]);
});

test("sortSpecialDays: upcoming, then past, then invalid", () => {
  const sorted = sortSpecialDays(SD_FIX, SD_TODAY);
  assertEqual(sorted.map((x) => x.day.id), ["y2", "y1", "o1", "y5", "y4", "y3", "o2", "bad"]);
  assertEqual(sorted.slice(0, 6).map((x) => x.daysLeft), [0, 3, 12, 17, 71, 79]);
  assertEqual([sorted[6].past, sorted[6].iso], [true, "2026-12-01"]);
  assertEqual([sorted[7].iso, sorted[7].daysLeft, sorted[7].past], [null, null, false]);
});

test("dueSpecialDayReminders", () => {
  const a = sdDay("A", "birthday", "1999-12-22", 7);
  const b = sdDay("B", "anniversary", "2025-12-19", 0);
  const c = Object.assign(sdDay("C", "other", "2026-12-31", 7), { repeat: "once" });
  const d = sdDay("D", "other", "2025-12-19", -1);
  const e = sdDay("E", "other", "2020-01-05", 14);
  const list = [a, b, c, d, e];
  assertEqual(dueSpecialDayReminders(list, SD_TODAY, 5).map((x) => x.day.id), ["B", "A"]);
  assertEqual(dueSpecialDayReminders(list, SD_TODAY, 1).map((x) => x.day.id), ["B"]);
  const a1 = Object.assign({}, a, { remindDays: 1 });
  assertEqual(dueSpecialDayReminders([a1], SD_TODAY, 5), []);
});

test("specialDayPayload carries exactly the synced keys", () => {
  const day = Object.assign({}, SD_FIX[0], { createdAt: 1, updatedAt: 2, syncState: "pending" });
  assertEqual(Object.keys(specialDayPayload(day)), ["type", "id", "title", "kind", "date", "repeat", "remindDays", "note", "createdAt"]);
});
