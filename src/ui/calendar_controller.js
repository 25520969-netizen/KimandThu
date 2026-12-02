/**
 * Lịch tab: month calendar of date plans, Moments and love milestones, plus the selected day's agenda.
 * Reads data owned by DatesController (plans) and the app (memories, love start date); stores nothing itself.
 * Depends on: calendar_month.js, calendar_templates.js, formatLocalDate, vi_format.js.
 */
(function (root) {
  "use strict";

  const ARROW_STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  const PLAN_FAB_LABEL = "Lên kế hoạch hẹn";

  class CalendarController {
    /** @param {{app: object, store?: object, now?: () => Date, random?: () => number, doc?: Document|null}} deps */
    constructor(deps) {
      this.app = deps.app;
      this.store = deps.store || null;
      this.now = deps.now || (() => new Date());
      this.random = deps.random || Math.random;
      this.doc = "doc" in deps ? deps.doc : (typeof document !== "undefined" ? document : null);
      this.selectedIso = this.todayIso();
      this.monthKey = root.monthKeyOf(this.selectedIso);
    }

    init() {
      if (this.doc) this.bindDom();
    }

    todayIso() {
      return root.formatLocalDate(this.now());
    }

    // ---------- selection and months ----------

    selectDay(iso) {
      if (!root.parseIsoDate(iso)) return false;
      this.selectedIso = iso;
      this.monthKey = root.monthKeyOf(iso);
      return true;
    }

    moveSelection(deltaDays) {
      return this.selectDay(root.addDaysIso(this.selectedIso, deltaDays));
    }

    shiftMonth(delta) {
      this.monthKey = root.shiftMonthKey(this.monthKey, delta);
      const today = this.todayIso();
      this.selectedIso = root.monthKeyOf(today) === this.monthKey ? today : this.monthKey + "-01";
    }

    goToday() {
      this.selectDay(this.todayIso());
    }

    // ---------- data ----------

    plansSource() {
      return this.app.dates ? this.app.dates.plans : [];
    }

    dayOccurrences() {
      return [];
    }

    collect(fromIso, toIso) {
      return root.collectCalendarEntries({
        plans: this.plansSource(),
        memories: this.app.memories || [],
        dayOccurrences: this.dayOccurrences(),
        loveStart: this.app.config ? this.app.config.startDate : ""
      }, fromIso, toIso);
    }

    monthEntries() {
      const range = root.monthRange(this.monthKey);
      return this.collect(range.from, range.to);
    }

    agendaEntry(iso) {
      return this.collect(iso, iso)[iso] || { plans: [], memories: [], days: [], milestones: [] };
    }

    // ---------- actions ----------

    fabAction() {
      return { label: PLAN_FAB_LABEL, run: () => this.planOnSelectedDay() };
    }

    planOnSelectedDay() {
      if (this.app.dates) this.app.dates.openPlanSheet({ prefill: { date: this.selectedIso } });
    }

    isVisible() {
      return Boolean(this.doc && this.app.dates && this.app.currentView === "dates" &&
        this.app.dates.routeState().datesTab === "calendar");
    }

    // ---------- DOM ----------

    render() {
      if (!this.doc) return;
      if (!this.app.isAuthenticated) { this.lock(); return; }
      const month = this.doc.getElementById("cal-month");
      const agenda = this.doc.getElementById("cal-agenda");
      if (!month || !agenda) return;
      const today = this.todayIso();
      const entries = this.monthEntries();
      const focus = this.focusMemo(month);
      month.innerHTML = root.calendarMonthHtml(root.buildMonthGrid(this.monthKey, today), {
        entries: entries,
        selectedIso: this.selectedIso,
        showToday: this.selectedIso !== today || this.monthKey !== root.monthKeyOf(today)
      });
      agenda.innerHTML = root.calendarAgendaHtml(this.selectedIso, entries[this.selectedIso], { todayIso: today, canAddDay: false });
      this.restoreFocus(month, focus);
    }

    refresh() {
      if (this.isVisible()) this.render();
    }

    lock() {
      if (!this.doc) return;
      ["cal-month", "cal-agenda", "cal-status"].forEach((id) => {
        const el = this.doc.getElementById(id);
        if (el) el.innerHTML = "";
      });
    }

    focusMemo(month) {
      const active = this.doc.activeElement;
      if (!active || !month.contains(active)) return null;
      if (active.classList.contains("cal-day")) return { day: true };
      return { action: active.dataset ? active.dataset.action : "" };
    }

    restoreFocus(month, memo) {
      if (!memo) return;
      let target = null;
      if (memo.day || memo.action === "cal-today") target = month.querySelector('.cal-day[aria-pressed="true"]');
      else if (memo.action) target = month.querySelector('[data-action="' + memo.action + '"]');
      if (target) target.focus();
    }

    announce(text) {
      const status = this.doc.getElementById("cal-status");
      if (status) status.textContent = text;
    }

    announceDay() {
      this.announce(root.formatWeekdayLong(this.selectedIso) + ", " + root.formatDateVi(this.selectedIso));
    }

    bindDom() {
      const panel = this.doc.getElementById("dates-panel-calendar");
      if (panel) panel.addEventListener("click", (event) => this.onClick(event));
      const month = this.doc.getElementById("cal-month");
      if (month) month.addEventListener("keydown", (event) => this.onKeydown(event));
    }

    onClick(event) {
      const el = event.target.closest("[data-action]");
      if (!el) return;
      const id = el.dataset.id || "";
      const handlers = {
        "cal-prev": () => this.changeMonth(-1),
        "cal-next": () => this.changeMonth(1),
        "cal-today": () => { this.goToday(); this.render(); this.announceDay(); },
        "cal-select": () => { if (this.selectDay(el.dataset.iso)) { this.render(); this.announceDay(); } },
        "cal-open-plan": () => { if (this.app.dates) this.app.dates.openPlanDetail(id); },
        "cal-open-memory": () => this.openMemory(id),
        "cal-plan-day": () => this.planOnSelectedDay()
      };
      if (handlers[el.dataset.action]) handlers[el.dataset.action]();
    }

    changeMonth(delta) {
      this.shiftMonth(delta);
      this.render();
      this.announce(root.formatMonthLabel(this.monthKey));
    }

    openMemory(id) {
      const mem = (this.app.memories || []).find((m) => String(m.id) === id);
      if (mem) this.app.openMemoryDetail(mem);
    }

    onKeydown(event) {
      const step = ARROW_STEPS[event.key];
      if (step === undefined || !event.target.classList || !event.target.classList.contains("cal-day")) return;
      event.preventDefault();
      const before = this.monthKey;
      if (!this.moveSelection(step)) return;
      this.render();
      const cell = this.doc.querySelector('#cal-month .cal-day[aria-pressed="true"]');
      if (cell) cell.focus();
      if (before !== this.monthKey) this.announce(root.formatMonthLabel(this.monthKey));
      else this.announceDay();
    }
  }

  root.CalendarController = CalendarController;
})(typeof window !== "undefined" ? window : this);
