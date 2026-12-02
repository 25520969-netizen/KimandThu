/**
 * Calendar maths for the Lịch tab: ISO day helpers, the Monday-first month grid and the per-day entries.
 * Dates are only handled as "YYYY-MM-DD" strings and UTC day numbers (never new Date("YYYY-MM-DD")),
 * so the local calendar day never shifts. Inputs are never mutated.
 */
(function (root) {
  "use strict";

  const MS_PER_DAY = 86400000;
  const DAYS_PER_WEEK = 7;
  const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
  const MONTH_KEY_PATTERN = /^(\d{4})-(\d{2})$/;
  const TIME_START = 11;
  const TIME_END = 16;
  const MARKED_STATUSES = ["planned", "done"];

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function parseIsoDate(iso) {
    const m = ISO_PATTERN.exec(String(iso));
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    const real = d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
    return real ? { year: year, month: month, day: day } : null;
  }

  function isoDayNumber(iso) {
    const p = parseIsoDate(iso);
    return p ? Date.UTC(p.year, p.month - 1, p.day) / MS_PER_DAY : NaN;
  }

  function isoFromDayNumber(n) {
    const d = new Date(n * MS_PER_DAY);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }

  function addDaysIso(iso, n) {
    return isoFromDayNumber(isoDayNumber(iso) + n);
  }

  function monthKeyOf(iso) {
    const p = parseIsoDate(iso);
    return p ? p.year + "-" + pad2(p.month) : "";
  }

  function parseMonthKey(key) {
    const m = MONTH_KEY_PATTERN.exec(String(key));
    return m ? { year: Number(m[1]), month: Number(m[2]) } : null;
  }

  function shiftMonthKey(key, delta) {
    const p = parseMonthKey(key);
    if (!p) return "";
    const index = p.year * 12 + (p.month - 1) + delta;
    return Math.floor(index / 12) + "-" + pad2((index % 12 + 12) % 12 + 1);
  }

  function monthRange(key) {
    const p = parseMonthKey(key);
    if (!p) return { from: "", to: "" };
    const from = p.year + "-" + pad2(p.month) + "-01";
    const nextFirst = shiftMonthKey(key, 1) + "-01";
    return { from: from, to: addDaysIso(nextFirst, -1) };
  }

  function buildMonthGrid(key, todayIso) {
    const range = monthRange(key);
    const first = isoDayNumber(range.from);
    const count = isoDayNumber(range.to) - first + 1;
    const firstWeekday = new Date(first * MS_PER_DAY).getUTCDay();
    const leading = (firstWeekday + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
    const days = [];
    for (let i = 0; i < count; i += 1) {
      const iso = isoFromDayNumber(first + i);
      days.push({ iso: iso, day: i + 1, weekday: new Date((first + i) * MS_PER_DAY).getUTCDay(), isToday: iso === todayIso });
    }
    const trailing = (DAYS_PER_WEEK - ((leading + count) % DAYS_PER_WEEK)) % DAYS_PER_WEEK;
    return { key: key, leading: leading, trailing: trailing, days: days };
  }

  function inRange(iso, fromIso, toIso) {
    return parseIsoDate(iso) !== null && iso >= fromIso && iso <= toIso;
  }

  function slotFor(entries, iso) {
    if (!entries[iso]) entries[iso] = { plans: [], memories: [], days: [], milestones: [] };
    return entries[iso];
  }

  function memoryTime(memory) {
    const text = String(memory.date || "");
    return text.length > TIME_START ? text.slice(TIME_START, TIME_END) : "";
  }

  function byPlanOrder(a, b) {
    const ta = a.time || "";
    const tb = b.time || "";
    if (ta !== tb) return ta < tb ? -1 : 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  }

  function byMemoryTime(a, b) {
    const ta = memoryTime(a);
    const tb = memoryTime(b);
    return ta === tb ? 0 : (ta < tb ? -1 : 1);
  }

  function collectCalendarEntries(sources, fromIso, toIso) {
    const src = sources || {};
    const entries = {};
    (src.plans || []).forEach((plan) => {
      if (inRange(plan.date, fromIso, toIso)) slotFor(entries, plan.date).plans.push(plan);
    });
    (src.memories || []).forEach((memory) => {
      const iso = String(memory.date || "").slice(0, 10);
      if (inRange(iso, fromIso, toIso)) slotFor(entries, iso).memories.push(memory);
    });
    (src.dayOccurrences || []).forEach((occ) => {
      if (inRange(occ.iso, fromIso, toIso)) slotFor(entries, occ.iso).days.push(occ);
    });
    if (src.loveStart && typeof root.loveMilestonesInRange === "function") {
      root.loveMilestonesInRange(src.loveStart, fromIso, toIso).forEach((ms) => slotFor(entries, ms.iso).milestones.push(ms));
    }
    Object.keys(entries).forEach((iso) => {
      entries[iso].plans.sort(byPlanOrder);
      entries[iso].memories.sort(byMemoryTime);
    });
    return entries;
  }

  function calendarMarkKinds(entry) {
    if (!entry) return [];
    const kinds = [];
    if ((entry.plans || []).some((p) => MARKED_STATUSES.indexOf(p.status) !== -1)) kinds.push("plan");
    if ((entry.memories || []).length) kinds.push("memory");
    if ((entry.days || []).length || (entry.milestones || []).length) kinds.push("day");
    return kinds;
  }

  root.parseIsoDate = parseIsoDate;
  root.isoDayNumber = isoDayNumber;
  root.isoFromDayNumber = isoFromDayNumber;
  root.addDaysIso = addDaysIso;
  root.monthKeyOf = monthKeyOf;
  root.shiftMonthKey = shiftMonthKey;
  root.monthRange = monthRange;
  root.buildMonthGrid = buildMonthGrid;
  root.collectCalendarEntries = collectCalendarEntries;
  root.calendarMarkKinds = calendarMarkKinds;
})(typeof window !== "undefined" ? window : this);
