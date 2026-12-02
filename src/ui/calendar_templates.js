/**
 * Pure HTML templates for the Lịch tab (month card and day agenda). Everything user-supplied goes through escapeHtml.
 * Depends on: escapeHtml, icon, formatMonthLabel, formatWeekdayLong, formatDateVi, relativeDayLabel, planStatusHtml,
 * locationLabel, calendarMarkKinds, selectOptionsHtml, special_days.js constants and helpers.
 */
(function (root) {
  "use strict";

  const WEEKDAY_HEADER = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const MEMORY_TIME_START = 11;
  const MEMORY_TIME_END = 16;
  const MEMORY_TIME_PATTERN = /^\d{2}:\d{2}$/;
  const TAG_ICON_PX = 14;
  const KIND_ICONS = { birthday: "gift", anniversary: "sparkle", other: "calendar" };
  const OPTION_SOURCES = { kind: "SPECIAL_DAY_KINDS", repeat: "SPECIAL_DAY_REPEATS", remind: "SPECIAL_DAY_REMINDERS" };
  const HOME_OTHER_LABEL = "Ngày đặc biệt";

  function esc(value) {
    return root.escapeHtml(value);
  }

  function count(entry, key) {
    return entry && entry[key] ? entry[key].length : 0;
  }

  function calendarDayLabel(iso, entry, isToday) {
    let text = root.formatWeekdayLong(iso) + ", " + root.formatDateVi(iso);
    const parts = [];
    const plans = count(entry, "plans");
    const memories = count(entry, "memories");
    const days = count(entry, "days") + count(entry, "milestones");
    if (plans) parts.push(plans + " buổi hẹn");
    if (memories) parts.push(memories + " khoảnh khắc");
    if (days) parts.push(days + " ngày đặc biệt");
    if (parts.length) text += ": " + parts.join(", ");
    return isToday ? text + ", hôm nay" : text;
  }

  function dayCellHtml(day, entry, selectedIso) {
    const selected = day.iso === selectedIso;
    const marks = root.calendarMarkKinds(entry).map((kind) => '<span class="cal-mark cal-mark--' + kind + '"></span>').join("");
    return '<button type="button" class="cal-day' + (day.isToday ? " is-today" : "") + '" data-action="cal-select" data-iso="' +
      esc(day.iso) + '" aria-pressed="' + selected + '" tabindex="' + (selected ? "0" : "-1") + '"' +
      (day.isToday ? ' aria-current="date"' : "") + ' aria-label="' + esc(calendarDayLabel(day.iso, entry, day.isToday)) + '">' +
      '<span class="cal-day__num">' + day.day + '</span><span class="cal-day__marks" aria-hidden="true">' + marks + "</span></button>";
  }

  function monthHeadHtml(key, showToday) {
    return '<div class="cal__head">' +
      '<button type="button" class="icon-btn cal__nav" data-action="cal-prev" aria-label="Tháng trước">' + root.icon("chevron-left") + "</button>" +
      '<h3 class="cal__title t-headline" id="cal-title">' + esc(root.formatMonthLabel(key)) + "</h3>" +
      '<button type="button" class="icon-btn cal__nav" data-action="cal-next" aria-label="Tháng sau">' + root.icon("chevron-right") + "</button>" +
      (showToday ? '<button type="button" class="btn btn--text cal__today" data-action="cal-today">Hôm nay</button>' : "") + "</div>";
  }

  /** @param {{key: string, leading: number, trailing: number, days: object[]}} grid */
  function calendarMonthHtml(grid, opts) {
    const entries = opts.entries || {};
    const blank = '<span class="cal-day cal-day--blank" aria-hidden="true"></span>';
    const weekdays = WEEKDAY_HEADER.map((w) => "<span>" + w + "</span>").join("");
    const cells = blank.repeat(grid.leading) +
      grid.days.map((day) => dayCellHtml(day, entries[day.iso], opts.selectedIso)).join("") + blank.repeat(grid.trailing);
    return monthHeadHtml(grid.key, opts.showToday) + '<div class="cal__weekdays" aria-hidden="true">' + weekdays + "</div>" +
      '<div class="cal__grid" role="group" aria-labelledby="cal-title">' + cells + "</div>";
  }

  function textBlockHtml(title, meta, extra) {
    return '<span class="cal-item__text"><span class="cal-item__title">' + esc(title) + "</span>" +
      (meta ? '<span class="t-meta muted">' + esc(meta) + "</span>" : "") + (extra || "") + "</span>";
  }

  function milestoneRowHtml(ms) {
    return '<li><span class="cal-item cal-item--static">' + root.icon("sparkle") +
      textBlockHtml(ms.label, "Tự động từ ngày bắt đầu yêu") + "</span></li>";
  }

  function planRowHtml(plan, todayIso) {
    const meta = [plan.time, plan.placeName].filter(Boolean).join(" · ");
    return '<li><button type="button" class="cal-item" data-action="cal-open-plan" data-id="' + esc(plan.id) + '">' +
      root.icon("calendar") + textBlockHtml(plan.title, meta, root.planStatusHtml(plan, todayIso)) + "</button></li>";
  }

  function memoryMeta(memory) {
    const time = String(memory.date || "").slice(MEMORY_TIME_START, MEMORY_TIME_END);
    return [MEMORY_TIME_PATTERN.test(time) ? time : "", root.locationLabel(memory.location)].filter(Boolean).join(" · ");
  }

  function memoryRowHtml(memory) {
    return '<li><button type="button" class="cal-item" data-action="cal-open-memory" data-id="' + esc(memory.id) + '">' +
      root.icon("camera") + textBlockHtml(memory.title, memoryMeta(memory)) + "</button></li>";
  }

  function kindLabel(kind) {
    const found = root.SPECIAL_DAY_KINDS.find((k) => k.id === kind);
    return found ? found.label : root.SPECIAL_DAY_KINDS[root.SPECIAL_DAY_KINDS.length - 1].label;
  }

  function specialDayKindIcon(kind) {
    return KIND_ICONS[kind] || KIND_ICONS.other;
  }

  function dayRowHtml(item) {
    const ordinal = root.specialDayOrdinalText(item.day, item.iso);
    const meta = kindLabel(item.day.kind) + (ordinal ? " · " + ordinal : "");
    return '<li><button type="button" class="cal-item" data-action="day-edit" data-id="' + esc(item.day.id) + '">' +
      root.icon(specialDayKindIcon(item.day.kind)) + textBlockHtml(item.day.title, meta) + "</button></li>";
  }

  function agendaTitleHtml(iso, todayIso) {
    const label = root.relativeDayLabel(iso, todayIso);
    return '<h3 class="t-headline cal-agenda__title" id="cal-agenda-title">' +
      esc(root.formatWeekdayLong(iso) + ", " + root.formatDateVi(iso)) +
      (label ? ' <span class="date-pill">' + esc(label) + "</span>" : "") + "</h3>";
  }

  function agendaActionsHtml(canAddDay) {
    return '<div class="cal-agenda__actions"><button type="button" class="btn btn--soft" data-action="cal-plan-day">' +
      root.icon("calendar") + "Lên kế hoạch hẹn</button>" +
      (canAddDay ? '<button type="button" class="btn btn--secondary" data-action="cal-add-day">Thêm ngày đặc biệt</button>' : "") + "</div>";
  }

  function calendarAgendaHtml(iso, entry, opts) {
    const e = entry || {};
    const rows = (e.milestones || []).map(milestoneRowHtml)
      .concat((e.days || []).map(dayRowHtml))
      .concat((e.plans || []).map((p) => planRowHtml(p, opts.todayIso)))
      .concat((e.memories || []).map(memoryRowHtml));
    const body = rows.length
      ? '<ul class="cal-agenda__list">' + rows.join("") + "</ul>"
      : '<p class="muted cal-agenda__empty">Chưa có gì trong ngày này.</p>';
    return agendaTitleHtml(iso, opts.todayIso) + body + agendaActionsHtml(opts.canAddDay);
  }

  // ---------- special days ----------

  function dayNumberText(iso) {
    return String(Number(String(iso).slice(8, 10)));
  }

  function reminderText(remindDays) {
    if (remindDays === 0) return "Nhắc đúng ngày";
    return remindDays > 0 ? "Nhắc trước " + remindDays + " ngày" : "";
  }

  function dayCardLabel(item) {
    const parts = [item.day.title];
    if (item.iso) parts.push(root.formatWeekdayLong(item.iso) + " " + root.formatDateVi(item.iso));
    if (item.iso && !item.past) parts.push(root.specialDayCountdownLabel(item.daysLeft));
    return parts.join(", ");
  }

  function dayCardStatusHtml(item) {
    if (!item.iso) return "";
    if (item.past) return '<span class="status day-status--past">Đã qua</span>';
    return '<span class="date-pill">' + esc(root.specialDayCountdownLabel(item.daysLeft)) + "</span>";
  }

  function dayCardTagsHtml(item) {
    const day = item.day;
    const repeat = root.SPECIAL_DAY_REPEATS.find((r) => r.id === day.repeat);
    const ordinal = item.iso ? root.specialDayOrdinalText(day, item.iso) : "";
    const remind = reminderText(day.remindDays);
    const tags = ['<span class="tag tag--soft">' + esc(kindLabel(day.kind)) + "</span>"];
    if (repeat) tags.push('<span class="tag tag--plain">' + esc(repeat.label) + "</span>");
    if (ordinal) tags.push('<span class="tag tag--soft">' + esc(ordinal) + "</span>");
    if (remind) tags.push('<span class="tag tag--plain">' + root.icon("bell", { size: TAG_ICON_PX }) + esc(remind) + "</span>");
    if (day.syncState === "pending") {
      tags.push('<span class="status status--warn">' + root.icon("cloud-pending", { size: TAG_ICON_PX }) + "Chưa đồng bộ</span>");
    }
    return '<div class="day-card__tags">' + tags.join("") + "</div>";
  }

  /** @param {{day: object, iso: string|null, daysLeft: number|null, past: boolean}} item */
  function specialDayCardHtml(item) {
    const day = item.day;
    const dateLine = item.iso
      ? '<span class="t-meta muted">' + esc(root.formatWeekdayLong(item.iso) + ", " + root.formatDateVi(item.iso)) + "</span>" : "";
    const note = day.note ? '<p class="day-card__note hand clamp-2">“' + esc(day.note) + "”</p>" : "";
    return '<article class="day-card' + (item.past ? " is-past" : "") + '" data-id="' + esc(day.id) + '">' +
      '<div class="day-card__head"><button type="button" class="day-card__open" data-action="day-edit" aria-label="' + esc(dayCardLabel(item)) + '">' +
      '<span class="day-card__icon" aria-hidden="true">' + root.icon(specialDayKindIcon(day.kind)) + "</span>" +
      '<span class="day-card__text"><span class="day-card__title t-headline clamp-2">' + esc(day.title) + "</span>" + dateLine +
      dayCardStatusHtml(item) + "</span></button>" +
      '<button type="button" class="icon-btn day-card__more" data-action="day-menu" aria-label="Thêm thao tác">' + root.icon("more") + "</button></div>" +
      dayCardTagsHtml(item) + note + "</article>";
  }

  /** @param {{iso: string, years: number, daysLeft: number}} info */
  function loveDayCardHtml(info) {
    return '<article class="day-card day-card--auto"><div class="day-card__head"><span class="day-card__open">' +
      '<span class="day-card__icon" aria-hidden="true">' + root.icon("sparkle") + "</span>" +
      '<span class="day-card__text"><span class="day-card__title t-headline">Kỷ niệm ngày yêu</span>' +
      '<span class="t-meta muted">' + esc(root.formatWeekdayLong(info.iso) + ", " + root.formatDateVi(info.iso)) + "</span>" +
      '<span class="date-pill">' + esc(root.specialDayCountdownLabel(info.daysLeft)) + "</span></span></span></div>" +
      '<div class="day-card__tags"><span class="tag tag--soft">Tròn ' + esc(String(info.years)) + ' năm</span><span class="tag tag--plain">Tự động</span></div>' +
      '<p class="t-meta muted">Đổi ngày bắt đầu trong Cài đặt.</p></article>';
  }

  /** @param {{auto: object|null, items: object[]}} view */
  function specialDaysSectionHtml(view) {
    const cards = (view.auto ? [loveDayCardHtml(view.auto)] : []).concat(view.items.map(specialDayCardHtml));
    const empty = view.items.length ? "" : '<div class="empty"><p class="muted">Thêm sinh nhật, ngày kỷ niệm để hai đứa không quên nhé.</p>' +
      '<button type="button" class="btn btn--primary" data-action="day-add">Thêm ngày đặc biệt</button></div>';
    return '<h3 class="t-headline special-days__title" id="special-days-title">Ngày đặc biệt</h3>' +
      '<div class="special-days__list">' + cards.join("") + "</div>" + empty;
  }

  function specialDaysErrorHtml() {
    return '<div class="empty"><p class="t-headline">Không tải được ngày đặc biệt. Thử lại nhé.</p>' +
      '<button type="button" class="btn btn--secondary" data-action="day-retry">Thử lại</button></div>';
  }

  /** @param {{day: object, iso: string, daysLeft: number}} rem */
  function specialDayHomeCardHtml(rem) {
    const countdown = root.specialDayCountdownLabel(rem.daysLeft);
    const ordinal = root.specialDayOrdinalText(rem.day, rem.iso);
    const line = countdown + " · " + root.formatWeekdayShort(rem.iso) + " " + root.formatDayMonth(rem.iso) + (ordinal ? " · " + ordinal : "");
    const label = rem.day.kind === "other" ? HOME_OTHER_LABEL : kindLabel(rem.day.kind);
    return '<button type="button" class="otd-row special-home-card" data-id="' + esc(rem.day.id) + '" data-iso="' + esc(rem.iso) +
      '" aria-label="' + esc("Ngày đặc biệt: " + rem.day.title + ", " + countdown) + '">' +
      '<span class="date-stub date-stub--soft" aria-hidden="true"><span class="date-stub__day">' + esc(dayNumberText(rem.iso)) + "</span></span>" +
      '<span class="otd-row__text"><span class="t-meta muted">' + esc(label) + "</span>" +
      '<span class="t-headline special-home-card__title">' + esc(rem.day.title) + "</span>" +
      '<span class="t-meta">' + esc(line) + "</span></span>" + root.icon("chevron-right") + "</button>";
  }

  /** @param {"kind"|"repeat"|"remind"} field */
  function specialDayOptionsHtml(field, selected) {
    const mapped = root[OPTION_SOURCES[field]].map((item) => ({
      value: String(item.id !== undefined ? item.id : item.value), label: item.label
    }));
    return root.selectOptionsHtml(mapped, String(selected));
  }

  root.calendarDayLabel = calendarDayLabel;
  root.calendarMonthHtml = calendarMonthHtml;
  root.calendarAgendaHtml = calendarAgendaHtml;
  root.specialDayKindIcon = specialDayKindIcon;
  root.specialDayCardHtml = specialDayCardHtml;
  root.loveDayCardHtml = loveDayCardHtml;
  root.specialDaysSectionHtml = specialDaysSectionHtml;
  root.specialDaysErrorHtml = specialDaysErrorHtml;
  root.specialDayHomeCardHtml = specialDayHomeCardHtml;
  root.specialDayOptionsHtml = specialDayOptionsHtml;
})(typeof window !== "undefined" ? window : this);
