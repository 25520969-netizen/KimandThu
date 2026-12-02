// Lịch templates: labels, month grid, marks, agenda, escaping, hygiene.

const CT_EVIL = '<img src=x onerror=alert(1)>"&\'';
const CT_TODAY = "2026-12-19";
const CT_PICTO = /\p{Extended_Pictographic}/u;

function ctPlan(extra) {
  return Object.assign({ id: "p1", title: "Cà phê", date: CT_TODAY, time: "17:30", placeName: "Quán Mây", status: "planned", createdAt: 1 }, extra || {});
}

function ctEntry(extra) {
  return Object.assign({ plans: [], memories: [], days: [], milestones: [] }, extra || {});
}

function ctMonth(entries, extra) {
  return calendarMonthHtml(buildMonthGrid("2026-12", CT_TODAY),
    Object.assign({ entries: entries || {}, selectedIso: CT_TODAY, showToday: false }, extra || {}));
}

function ctHygiene(html, label) {
  assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(html.replace(/"[^"]*"/g, '""')), false, label + ": no handler attribute");
  assertEqual(html.indexOf("style="), -1, label + ": no style attribute");
  assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, label + ": no nested buttons");
  assertEqual(/Xoá|Huỷ/.test(html), false, label + ": spelling");
  assertEqual(CT_PICTO.test(html), false, label + ": no emoji");
}

test("calendarDayLabel: counts, today and plain labels", () => {
  const entry = ctEntry({ plans: [ctPlan(), ctPlan({ id: "p2", status: "cancelled" })], memories: [{ id: "m" }], milestones: [{ iso: CT_TODAY }] });
  assertEqual(calendarDayLabel(CT_TODAY, entry, true), "Thứ Bảy, 19/12/2026: 2 buổi hẹn, 1 khoảnh khắc, 1 ngày đặc biệt, hôm nay");
  assertEqual(calendarDayLabel(CT_TODAY, undefined, false), "Thứ Bảy, 19/12/2026");
});

test("calendarMonthHtml: grid, selection, header and navigation", () => {
  const html = ctMonth();
  assertEqual((html.match(/cal-day--blank/g) || []).length, 4);
  assertEqual((html.match(/data-action="cal-select"/g) || []).length, 31);
  assertEqual((html.match(/aria-pressed="true"/g) || []).length, 1);
  assertTrue(/data-iso="2026-12-19"[^>]*aria-pressed="true"[^>]*tabindex="0"/.test(html), "selected cell is the tab stop");
  assertEqual((html.match(/tabindex="-1"/g) || []).length, 30);
  assertEqual((html.match(/aria-current="date"/g) || []).length, 1);
  assertEqual(html.indexOf("cal-today"), -1);
  assertTrue(html.indexOf("Tháng 12, 2026") !== -1, "title");
  assertTrue(html.indexOf('aria-label="Tháng trước"') !== -1 && html.indexOf('aria-label="Tháng sau"') !== -1, "nav labels");
  const weekdays = html.match(/<div class="cal__weekdays"[\s\S]*?<\/div>/)[0].replace(/<[^>]+>/g, " ").trim().split(/\s+/);
  assertEqual(weekdays, ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
  assertEqual((ctMonth({}, { showToday: true }).match(/data-action="cal-today"/g) || []).length, 1);
  ctHygiene(html, "month");
});

test("calendarMonthHtml: marks follow the entry, cancelled plans add none", () => {
  const entry = ctEntry({ plans: [ctPlan()], memories: [{ id: "m", date: CT_TODAY }], milestones: [{ iso: CT_TODAY }] });
  const html = ctMonth({ [CT_TODAY]: entry });
  const marks = (html.match(/cal-mark--[a-z]+/g) || []);
  assertEqual(marks, ["cal-mark--plan", "cal-mark--memory", "cal-mark--day"]);
  const cancelled = ctMonth({ [CT_TODAY]: ctEntry({ plans: [ctPlan({ status: "cancelled" })] }) });
  assertEqual(cancelled.indexOf("cal-mark"), -1);
});

test("calendarAgendaHtml: rows, actions and the today pill", () => {
  const entry = ctEntry({
    plans: [ctPlan({ id: "p9", status: "done" })],
    memories: [{ id: "m1", title: "Đi dạo", date: "2026-12-19T20:15", location: "Quán" }],
    milestones: [{ iso: CT_TODAY, kind: "days", count: 600, label: "Tròn 600 ngày yêu nhau" }]
  });
  const html = calendarAgendaHtml(CT_TODAY, entry, { todayIso: CT_TODAY, canAddDay: false });
  assertTrue(html.indexOf('data-action="cal-open-plan" data-id="p9"') !== -1, "plan row");
  assertTrue(html.indexOf("Đã xong") !== -1, "done status");
  assertTrue(html.indexOf('data-action="cal-open-memory" data-id="m1"') !== -1, "memory row");
  assertTrue(html.indexOf("20:15 · Quán") !== -1, "memory meta");
  assertTrue(html.indexOf("Tròn 600 ngày yêu nhau") !== -1 && html.indexOf("Tự động từ ngày bắt đầu yêu") !== -1, "milestone row");
  assertEqual(/<button[^>]*>(?:(?!<\/button>)[\s\S])*Tròn 600/.test(html), false, "milestone is not a button");
  assertEqual(html.indexOf("Chưa có gì trong ngày này."), -1);
  assertTrue(html.indexOf("Lên kế hoạch hẹn") !== -1 && html.indexOf('data-action="cal-plan-day"') !== -1, "plan button");
  assertEqual(html.indexOf("Thêm ngày đặc biệt"), -1);
  assertTrue(/cal-agenda__title[^>]*>[^<]*Thứ Bảy, 19\/12\/2026\s*<span class="date-pill">Hôm nay<\/span>/.test(html), "today pill");
  ctHygiene(html, "agenda");
});

test("calendarAgendaHtml: empty day, add-day button and no pill for a past day", () => {
  const html = calendarAgendaHtml("2026-12-01", undefined, { todayIso: CT_TODAY, canAddDay: true });
  assertTrue(html.indexOf("Chưa có gì trong ngày này.") !== -1, "empty line");
  assertTrue(html.indexOf("Thêm ngày đặc biệt") !== -1 && html.indexOf('data-action="cal-add-day"') !== -1, "add day");
  assertEqual(html.indexOf("date-pill"), -1);
  ctHygiene(html, "empty agenda");
});

test("calendar templates: user text is escaped everywhere", () => {
  const entry = ctEntry({
    plans: [ctPlan({ title: CT_EVIL, placeName: CT_EVIL })],
    memories: [{ id: "m1", title: CT_EVIL, date: "2026-12-19T20:15", location: CT_EVIL }]
  });
  const outputs = [calendarAgendaHtml(CT_TODAY, entry, { todayIso: CT_TODAY, canAddDay: true }), ctMonth({ [CT_TODAY]: entry })];
  outputs.forEach((html) => {
    assertEqual(html.indexOf("<img"), -1);
    ctHygiene(html, "evil");
  });
  assertTrue(outputs[0].indexOf("&lt;img") !== -1, "escaped text");
  assertEqual(/aria-label="[^"]*<img/.test(outputs[1]), false, "cell label");
});

// ---------- special days (M2) ----------

function ctDay(extra) {
  return Object.assign({ id: "day-1", title: "Sinh nhật Thư", kind: "birthday", date: "1999-12-22", repeat: "yearly", remindDays: 7, note: "", syncState: "pending" }, extra || {});
}

function ctItem(extra) {
  return Object.assign({ day: ctDay(), iso: "2026-12-22", daysLeft: 3, past: false }, extra || {});
}

test("specialDayCardHtml: tags, countdown and pending state", () => {
  const html = specialDayCardHtml(ctItem());
  ["Sinh nhật", "Hằng năm", "Tròn 27 tuổi", "Nhắc trước 7 ngày", "Chưa đồng bộ", "Còn 3 ngày"].forEach((text) => {
    assertTrue(html.indexOf(text) !== -1, text);
  });
  assertTrue(html.indexOf('data-action="day-edit"') !== -1 && html.indexOf('data-action="day-menu"') !== -1, "actions");
  ctHygiene(html, "day card");
});

test("specialDayCardHtml: reminder variants, past and invalid items", () => {
  assertTrue(specialDayCardHtml(ctItem({ day: ctDay({ remindDays: 0 }) })).indexOf("Nhắc đúng ngày") !== -1, "same day");
  const none = specialDayCardHtml(ctItem({ day: ctDay({ remindDays: -1 }) }));
  assertEqual(none.indexOf("Nhắc"), -1);
  const past = specialDayCardHtml(ctItem({ day: ctDay({ repeat: "once" }), iso: "2026-12-01", daysLeft: -18, past: true }));
  assertTrue(past.indexOf("Đã qua") !== -1 && past.indexOf("date-pill") === -1, "past");
  const invalid = specialDayCardHtml(ctItem({ iso: null, daysLeft: null }));
  assertEqual(invalid.indexOf("Đã qua"), -1);
  assertEqual(invalid.indexOf("date-pill"), -1);
});

test("loveDayCardHtml is automatic and has no button", () => {
  const html = loveDayCardHtml({ iso: "2027-04-02", years: 2, daysLeft: 104 });
  assertEqual(html.indexOf("<button"), -1);
  ["Kỷ niệm ngày yêu", "Tự động", "Tròn 2 năm", "Thứ Sáu, 02/04/2027", "Còn 104 ngày", "Đổi ngày bắt đầu trong Cài đặt."].forEach((text) => {
    assertTrue(html.indexOf(text) !== -1, text);
  });
  ctHygiene(html, "love card");
});

test("specialDaysSectionHtml and error html", () => {
  const empty = specialDaysSectionHtml({ auto: null, items: [] });
  assertTrue(empty.indexOf("Thêm sinh nhật, ngày kỷ niệm để hai đứa không quên nhé.") !== -1, "empty line");
  assertTrue(empty.indexOf('data-action="day-add"') !== -1, "add button");
  const filled = specialDaysSectionHtml({ auto: { iso: "2027-04-02", years: 2, daysLeft: 104 }, items: [ctItem()] });
  assertEqual(filled.indexOf('data-action="day-add"'), -1);
  assertTrue(filled.indexOf("day-card--auto") !== -1 && filled.indexOf('id="special-day-title"') === -1, "cards");
  assertTrue(specialDaysErrorHtml().indexOf('data-action="day-retry"') !== -1, "retry");
  assertTrue(specialDaysErrorHtml().indexOf("Không tải được ngày đặc biệt. Thử lại nhé.") !== -1, "error text");
  ctHygiene(empty, "section");
  ctHygiene(specialDaysErrorHtml(), "error");
});

test("specialDayHomeCardHtml: stub, line and label", () => {
  const html = specialDayHomeCardHtml({ day: ctDay(), iso: "2026-12-22", daysLeft: 3 });
  assertTrue(html.indexOf('data-iso="2026-12-22"') !== -1, "iso");
  assertTrue(html.indexOf('<span class="date-stub__day">22</span>') !== -1, "stub day");
  assertTrue(html.indexOf("Còn 3 ngày · T3 22/12 · Tròn 27 tuổi") !== -1, "line");
  assertTrue(html.indexOf('aria-label="Ngày đặc biệt: Sinh nhật Thư, Còn 3 ngày"') !== -1, "aria");
  const other = specialDayHomeCardHtml({ day: ctDay({ kind: "other" }), iso: "2026-12-22", daysLeft: 0 });
  assertTrue(other.indexOf('muted">Ngày đặc biệt<') !== -1, "other label");
  ctHygiene(html, "home card");
});

test("specialDayOptionsHtml lists labels in order and selects the value", () => {
  const html = specialDayOptionsHtml("remind", "7");
  const labels = ["Không nhắc", "Đúng ngày", "Trước 1 ngày", "Trước 3 ngày", "Trước 7 ngày", "Trước 14 ngày"];
  let at = -1;
  labels.forEach((label) => {
    const found = html.indexOf(label);
    assertTrue(found > at, label + " in order");
    at = found;
  });
  assertTrue(html.indexOf('<option value="7" selected>Trước 7 ngày</option>') !== -1, "selected");
  assertTrue(specialDayOptionsHtml("kind", "other").indexOf('<option value="other" selected>Khác</option>') !== -1, "kind");
  assertTrue(specialDayOptionsHtml("repeat", "once").indexOf('<option value="once" selected>Một lần</option>') !== -1, "repeat");
});

test("special-day templates escape user text", () => {
  const item = ctItem({ day: ctDay({ title: CT_EVIL, note: CT_EVIL }) });
  const card = specialDayCardHtml(item);
  const home = specialDayHomeCardHtml({ day: item.day, iso: "2026-12-22", daysLeft: 3 });
  [card, home].forEach((html) => {
    assertEqual(html.indexOf("<img"), -1);
    assertEqual(/aria-label="[^"]*<img/.test(html), false, "aria-label");
    ctHygiene(html, "evil day");
  });
  assertTrue(card.indexOf("&lt;img") !== -1, "escaped");
});

test("calendarAgendaHtml lists special days before the plan rows", () => {
  const entry = ctEntry({ days: [{ iso: "2026-12-22", day: ctDay() }], plans: [ctPlan({ date: "2026-12-22" })] });
  const html = calendarAgendaHtml("2026-12-22", entry, { todayIso: CT_TODAY, canAddDay: true });
  const dayAt = html.indexOf('data-action="day-edit"');
  assertTrue(dayAt !== -1 && dayAt < html.indexOf('data-action="cal-open-plan"'), "day row first");
  assertTrue(html.indexOf("Sinh nhật · Tròn 27 tuổi") !== -1, "row line");
  ctHygiene(html, "agenda days");
});
