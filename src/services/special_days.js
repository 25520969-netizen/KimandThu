/**
 * Pure special-day (ngày đặc biệt) logic: normalising, create/update/remove, yearly occurrences, countdown,
 * ordinal text, sorting, reminder selection and the sync payload. Dates are ISO strings and UTC day numbers only.
 * Depends on: calendar_month.js (parseIsoDate, isoDayNumber). Inputs are never mutated.
 */
(function (root) {
  "use strict";

  const SPECIAL_DAY_KINDS = [
    { id: "birthday", label: "Sinh nhật" },
    { id: "anniversary", label: "Kỷ niệm" },
    { id: "other", label: "Khác" }
  ];
  const SPECIAL_DAY_REPEATS = [
    { id: "yearly", label: "Hằng năm" },
    { id: "once", label: "Một lần" }
  ];
  const SPECIAL_DAY_REMINDERS = [
    { value: -1, label: "Không nhắc" },
    { value: 0, label: "Đúng ngày" },
    { value: 1, label: "Trước 1 ngày" },
    { value: 3, label: "Trước 3 ngày" },
    { value: 7, label: "Trước 7 ngày" },
    { value: 14, label: "Trước 14 ngày" }
  ];
  const SPECIAL_DAY_LIMITS = { title: 60, note: 200 };
  const DEFAULT_REMIND_DAYS = 7;
  const DEFAULT_KIND = "other";
  const DEFAULT_REPEAT = "yearly";
  const FEB = 2;
  const FEB_LAST_COMMON = 28;
  const LEAP_DAY = 29;
  const YEAR_DIGITS = 4;

  function clampText(value, max) {
    return String(value === undefined || value === null ? "" : value).trim().slice(0, max);
  }

  function pickId(list, id, fallback) {
    return list.some((item) => item.id === id) ? id : fallback;
  }

  function normalizeRemind(value) {
    if (value === "" || value === null || value === undefined) return DEFAULT_REMIND_DAYS;
    const n = Number(value);
    return SPECIAL_DAY_REMINDERS.some((r) => r.value === n) ? n : DEFAULT_REMIND_DAYS;
  }

  function normalizeSpecialDayFields(fields) {
    const f = fields || {};
    const date = clampText(f.date, 10);
    return {
      title: clampText(f.title, SPECIAL_DAY_LIMITS.title),
      kind: pickId(SPECIAL_DAY_KINDS, f.kind, DEFAULT_KIND),
      date: root.parseIsoDate(date) ? date : "",
      repeat: pickId(SPECIAL_DAY_REPEATS, f.repeat, DEFAULT_REPEAT),
      remindDays: normalizeRemind(f.remindDays),
      note: clampText(f.note, SPECIAL_DAY_LIMITS.note)
    };
  }

  function missingSpecialDayFields(fields) {
    const n = normalizeSpecialDayFields(fields);
    const missing = [];
    if (!n.title) missing.push("title");
    if (!n.date) missing.push("date");
    return missing;
  }

  function requireFields(fields) {
    const missing = missingSpecialDayFields(fields);
    if (missing.length) throw new Error("missing:" + missing.join(","));
  }

  function createSpecialDay(fields, ctx) {
    requireFields(fields);
    return Object.assign({ id: ctx.id }, normalizeSpecialDayFields(fields), { createdAt: ctx.now, updatedAt: ctx.now });
  }

  function updateSpecialDay(days, id, fields, now) {
    requireFields(fields);
    const n = normalizeSpecialDayFields(fields);
    return days.map((d) => (d.id === id ? Object.assign({}, d, n, { updatedAt: now }) : d));
  }

  function removeSpecialDay(days, id) {
    return days.filter((d) => d.id !== id);
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function isoOf(year, month, day) {
    return String(year).padStart(YEAR_DIGITS, "0") + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  }

  function specialDayOccurrence(day, year) {
    const p = root.parseIsoDate(day.date);
    if (!p) return "";
    const feb29 = p.month === FEB && p.day === LEAP_DAY && !isLeapYear(year);
    return isoOf(year, p.month, feb29 ? FEB_LAST_COMMON : p.day);
  }

  function yearOf(iso) {
    return Number(String(iso).slice(0, YEAR_DIGITS));
  }

  function nextSpecialDayOccurrence(day, todayIso) {
    if (!root.parseIsoDate(day.date)) return null;
    if (day.repeat === "once") return day.date >= todayIso ? day.date : null;
    if (day.date >= todayIso) return day.date;
    const thisYear = specialDayOccurrence(day, yearOf(todayIso));
    return thisYear >= todayIso ? thisYear : specialDayOccurrence(day, yearOf(todayIso) + 1);
  }

  function occurrencesOf(day, fromIso, toIso) {
    if (!root.parseIsoDate(day.date)) return [];
    if (day.repeat === "once") return day.date >= fromIso && day.date <= toIso ? [day.date] : [];
    const found = [];
    for (let year = yearOf(fromIso); year <= yearOf(toIso); year += 1) {
      const iso = specialDayOccurrence(day, year);
      if (iso >= fromIso && iso <= toIso && iso >= day.date) found.push(iso);
    }
    return found;
  }

  function compareTitle(a, b) {
    if (a < b) return -1;
    return a > b ? 1 : 0;
  }

  function specialDaysInRange(days, fromIso, toIso) {
    const out = [];
    days.forEach((day) => occurrencesOf(day, fromIso, toIso).forEach((iso) => out.push({ iso: iso, day: day })));
    return out.sort((a, b) => compareTitle(a.iso, b.iso) || compareTitle(a.day.title, b.day.title));
  }

  function specialDayCountdownLabel(daysLeft) {
    if (daysLeft === 0) return "Hôm nay";
    return daysLeft === 1 ? "Ngày mai" : "Còn " + daysLeft + " ngày";
  }

  function specialDayOrdinalText(day, iso) {
    if (day.repeat !== "yearly") return "";
    const n = yearOf(iso) - yearOf(day.date);
    if (n < 1) return "";
    if (day.kind === "anniversary") return "Tròn " + n + " năm";
    return day.kind === "birthday" ? "Tròn " + n + " tuổi" : "";
  }

  function daysUntil(iso, todayIso) {
    return root.isoDayNumber(iso) - root.isoDayNumber(todayIso);
  }

  function sortSpecialDays(days, todayIso) {
    const upcoming = [];
    const past = [];
    const invalid = [];
    days.forEach((day) => {
      if (!root.parseIsoDate(day.date)) { invalid.push({ day: day, iso: null, daysLeft: null, past: false }); return; }
      const iso = nextSpecialDayOccurrence(day, todayIso);
      if (iso) upcoming.push({ day: day, iso: iso, daysLeft: daysUntil(iso, todayIso), past: false });
      else past.push({ day: day, iso: day.date, daysLeft: daysUntil(day.date, todayIso), past: true });
    });
    upcoming.sort((a, b) => a.daysLeft - b.daysLeft || compareTitle(a.day.title, b.day.title) || compareTitle(a.day.id, b.day.id));
    past.sort((a, b) => compareTitle(b.iso, a.iso));
    return upcoming.concat(past, invalid);
  }

  function dueSpecialDayReminders(days, todayIso, limit) {
    const due = [];
    days.forEach((day) => {
      if (!(day.remindDays >= 0)) return;
      const iso = nextSpecialDayOccurrence(day, todayIso);
      if (!iso) return;
      const daysLeft = daysUntil(iso, todayIso);
      if (daysLeft >= 0 && daysLeft <= day.remindDays) due.push({ day: day, iso: iso, daysLeft: daysLeft });
    });
    due.sort((a, b) => a.daysLeft - b.daysLeft || compareTitle(a.day.title, b.day.title));
    return due.slice(0, limit);
  }

  function specialDayPayload(day) {
    return {
      type: "special_day", id: day.id, title: day.title, kind: day.kind, date: day.date,
      repeat: day.repeat, remindDays: day.remindDays, note: day.note, createdAt: day.createdAt
    };
  }

  root.SPECIAL_DAY_KINDS = SPECIAL_DAY_KINDS;
  root.SPECIAL_DAY_REPEATS = SPECIAL_DAY_REPEATS;
  root.SPECIAL_DAY_REMINDERS = SPECIAL_DAY_REMINDERS;
  root.SPECIAL_DAY_LIMITS = SPECIAL_DAY_LIMITS;
  root.normalizeSpecialDayFields = normalizeSpecialDayFields;
  root.missingSpecialDayFields = missingSpecialDayFields;
  root.createSpecialDay = createSpecialDay;
  root.updateSpecialDay = updateSpecialDay;
  root.removeSpecialDay = removeSpecialDay;
  root.specialDayOccurrence = specialDayOccurrence;
  root.nextSpecialDayOccurrence = nextSpecialDayOccurrence;
  root.specialDaysInRange = specialDaysInRange;
  root.specialDayCountdownLabel = specialDayCountdownLabel;
  root.specialDayOrdinalText = specialDayOrdinalText;
  root.sortSpecialDays = sortSpecialDays;
  root.dueSpecialDayReminders = dueSpecialDayReminders;
  root.specialDayPayload = specialDayPayload;
})(typeof window !== "undefined" ? window : this);
