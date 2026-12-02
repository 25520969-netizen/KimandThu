/**
 * Pure HTML templates for the Lịch tab (month card and day agenda). Everything user-supplied goes through escapeHtml.
 * Depends on: escapeHtml, icon, formatMonthLabel, formatWeekdayLong, formatDateVi, relativeDayLabel, planStatusHtml,
 * locationLabel, calendarMarkKinds.
 */
(function (root) {
  "use strict";

  const WEEKDAY_HEADER = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const MEMORY_TIME_START = 11;
  const MEMORY_TIME_END = 16;
  const MEMORY_TIME_PATTERN = /^\d{2}:\d{2}$/;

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
      .concat((e.plans || []).map((p) => planRowHtml(p, opts.todayIso)))
      .concat((e.memories || []).map(memoryRowHtml));
    const body = rows.length
      ? '<ul class="cal-agenda__list">' + rows.join("") + "</ul>"
      : '<p class="muted cal-agenda__empty">Chưa có gì trong ngày này.</p>';
    return agendaTitleHtml(iso, opts.todayIso) + body + agendaActionsHtml(opts.canAddDay);
  }

  root.calendarDayLabel = calendarDayLabel;
  root.calendarMonthHtml = calendarMonthHtml;
  root.calendarAgendaHtml = calendarAgendaHtml;
})(typeof window !== "undefined" ? window : this);
