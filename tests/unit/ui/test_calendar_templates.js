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
