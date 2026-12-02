/**
 * Lịch tab: month calendar of date plans, Moments, love milestones and special days, plus the selected day's agenda
 * and the special-day list/sheet. Reads plans (DatesController), memories and the love start date (app); owns the
 * special days (local-first, saved to the dates store before anything else).
 * Depends on: calendar_month.js, calendar_templates.js, special_days.js, milestones.js, sync_merge.js,
 * formatLocalDate, vi_format.js, confirmSheet, actionMenu.
 */
(function (root) {
  "use strict";

  const ARROW_STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  const DAY_FAB_LABEL = "Thêm ngày đặc biệt";
  const DAY_UNDO_KEY_PREFIX = "special_day:";
  const ID_RANDOM_RANGE = 1e6;
  const LOVE_LOOKAHEAD_DAYS = 366;
  const HOME_REMINDER_LIMIT = 2;
  const HOME_CARD_REFRESH_MS = 60000;
  const TOAST_FAIL = "Chưa lưu được. Thử lại nhé.";
  const TOAST_OFFLINE = "Đã lưu trên máy, sẽ đồng bộ khi có mạng.";
  const DEFAULT_DAY_KIND = "birthday";
  const DEFAULT_DAY_REPEAT = "yearly";
  const DEFAULT_DAY_REMIND = "7";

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
      this.specialDays = [];
      this.daysError = false;
      this.deletedDayIds = [];
      this.pendingDeleteDayIds = new Set();
      this.editingDayId = "";
      this.daySnapshot = "";
    }

    init() {
      this.load();
      if (this.doc) this.bindDom();
    }

    // ---------- special days: storage and the sync seam ----------

    load() {
      if (!this.store) return;
      const loaded = this.store.loadSpecialDays();
      this.specialDays = loaded.items;
      this.daysError = loaded.error;
      this.deletedDayIds = this.store.loadDeletedIds("day");
      this.pendingDeleteDayIds = new Set();
    }

    newId(prefix) {
      return prefix + "-" + this.now().getTime() + "-" + Math.floor(this.random() * ID_RANDOM_RANGE).toString(36);
    }

    /** Queues the day's payload in the app's outbox. Resolves at once when the app has no sync (sendToBackend). */
    queueRecord(record) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend(root.specialDayPayload(record));
    }

    queueDelete(id) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend({ type: "delete_special_day", id: id });
    }

    // ---------- special days: pulled data, confirmations, orphans ----------

    rememberDeletedDayIds(ids) {
      const fresh = ids.map(String).filter((id) => !this.deletedDayIds.includes(id));
      if (!fresh.length) return;
      this.deletedDayIds = this.deletedDayIds.concat(fresh);
      this.store.saveDeletedIds("day", this.deletedDayIds);
    }

    deltaOptions() {
      return {
        pendingIds: typeof this.app.pendingIdsFor === "function" ? this.app.pendingIdsFor("special_day") : [],
        tombstones: this.deletedDayIds.concat(Array.from(this.pendingDeleteDayIds))
      };
    }

    /** Applies the server's special-day upserts and tombstones; pending and locally deleted days win. */
    mergePulled(data) {
      const serverDeleted = (data.deleted || {}).specialDays || [];
      this.rememberDeletedDayIds(serverDeleted);
      const merged = root.applyDelta(this.specialDays, { upserts: data.specialDays || [], deletedIds: serverDeleted }, this.deltaOptions());
      if (!merged.changed || !this.store.saveSpecialDays(merged.items)) return;
      this.specialDays = merged.items;
      this.refresh();
    }

    markSynced(id) {
      const target = this.specialDays.find((d) => d.id === id);
      if (!target || !("syncState" in target)) return;
      const record = Object.assign({}, target);
      delete record.syncState;
      const next = this.specialDays.map((d) => (d === target ? record : d));
      if (!this.store.saveSpecialDays(next)) return;
      this.specialDays = next;
      this.refresh();
    }

    /** Payloads of pending days whose outbox entry was lost (e.g. made before sync existed). */
    orphanPendingPayloads(queuedKeys) {
      return this.specialDays
        .filter((d) => d.syncState === "pending" && !queuedKeys.has(DAY_UNDO_KEY_PREFIX + d.id))
        .map(root.specialDayPayload);
    }

    /** After a full pull: payloads of local days the server has never seen. */
    unsyncedPayloads(data) {
      const serverDeleted = (data.deleted || {}).specialDays || [];
      return root.findUnsyncedLocal(this.specialDays, data.specialDays || [], serverDeleted, this.deltaOptions())
        .map(root.specialDayPayload);
    }

    commitDays(next, changed) {
      if (!this.store.saveSpecialDays(next)) return false;
      this.specialDays = next;
      if (changed) this.queueRecord(changed);
      this.refresh();
      return true;
    }

    saveDayFields(fields, editingId) {
      const missing = root.missingSpecialDayFields(fields);
      if (missing.length) return { record: null, missing: missing };
      const now = this.now().getTime();
      const found = editingId ? this.specialDays.find((d) => d.id === editingId) : null;
      if (editingId && !found) return { record: null, missing: [] };
      const base = found
        ? root.updateSpecialDay(this.specialDays, editingId, fields, now).find((d) => d.id === editingId)
        : root.createSpecialDay(fields, { id: this.newId("day"), now: now });
      const record = Object.assign({}, base, { syncState: "pending" });
      const next = found ? this.specialDays.map((d) => (d.id === editingId ? record : d)) : this.specialDays.concat([record]);
      return { record: this.commitDays(next, record) ? record : null, missing: [] };
    }

    removeDayLocally(id) {
      const kept = this.specialDays.find((d) => d.id === id);
      if (!kept) return null;
      const next = root.removeSpecialDay(this.specialDays, id);
      if (!this.store.saveSpecialDays(next)) return null;
      this.specialDays = next;
      this.pendingDeleteDayIds.add(id);
      this.refresh();
      return kept;
    }

    deleteDayWithUndo(id) {
      const kept = this.removeDayLocally(id);
      if (kept) this.app.undo.schedule(DAY_UNDO_KEY_PREFIX + id, () => this.commitDayDelete(id));
      return kept;
    }

    commitDayDelete(id) {
      this.pendingDeleteDayIds.delete(id);
      if (this.specialDays.some((d) => d.id === id)) {
        const next = root.removeSpecialDay(this.specialDays, id);
        if (this.store.saveSpecialDays(next)) this.specialDays = next;
      }
      if (!this.deletedDayIds.includes(id)) {
        this.deletedDayIds.push(id);
        this.store.saveDeletedIds("day", this.deletedDayIds);
      }
      this.queueDelete(id);
      this.refresh();
    }

    undoDayDelete(id, kept) {
      if (!this.app.undo.cancel(DAY_UNDO_KEY_PREFIX + id)) return false;
      this.pendingDeleteDayIds.delete(id);
      if (!this.specialDays.some((d) => d.id === id)) this.commitDays(this.specialDays.concat([kept]));
      return true;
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

    /** Special-day occurrences inside [fromIso, toIso]; defaults to the visible month. */
    dayOccurrences(fromIso, toIso) {
      const range = root.monthRange(this.monthKey);
      return root.specialDaysInRange(this.specialDays, fromIso || range.from, toIso || range.to);
    }

    loveAnniversary() {
      const today = this.todayIso();
      const start = this.app.config ? this.app.config.startDate : "";
      const next = root.loveMilestonesInRange(start, today, root.addDaysIso(today, LOVE_LOOKAHEAD_DAYS)).find((m) => m.kind === "year");
      if (!next) return null;
      return { iso: next.iso, years: next.count, daysLeft: root.isoDayNumber(next.iso) - root.isoDayNumber(today) };
    }

    dayListView() {
      return { auto: this.loveAnniversary(), items: root.sortSpecialDays(this.specialDays, this.todayIso()) };
    }

    collect(fromIso, toIso) {
      return root.collectCalendarEntries({
        plans: this.plansSource(),
        memories: this.app.memories || [],
        dayOccurrences: this.dayOccurrences(fromIso, toIso),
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
      return { label: DAY_FAB_LABEL, run: () => this.openDaySheet({ date: this.selectedIso }) };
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
      agenda.innerHTML = root.calendarAgendaHtml(this.selectedIso, entries[this.selectedIso], { todayIso: today, canAddDay: true });
      this.renderDays();
      this.restoreFocus(month, focus);
    }

    renderDays() {
      const holder = this.doc.getElementById("special-days");
      if (!holder) return;
      holder.innerHTML = this.daysError ? root.specialDaysErrorHtml() : root.specialDaysSectionHtml(this.dayListView());
      holder.hidden = false;
    }

    refresh() {
      this.renderHomeCards();
      if (this.isVisible()) this.render();
    }

    // ---------- reminder cards on the Moments home page ----------

    homeReminders() {
      return this.app.isAuthenticated ? root.dueSpecialDayReminders(this.specialDays, this.todayIso(), HOME_REMINDER_LIMIT) : [];
    }

    openFromHome(iso) {
      if (!this.app.dates) return;
      this.app.dates.route.datesTab = "calendar";
      this.selectDay(iso);
      this.app.switchView("dates");
    }

    renderHomeCards() {
      if (!this.doc) return;
      const holder = this.byId("special-day-home");
      if (!holder) return;
      const reminders = this.homeReminders();
      holder.innerHTML = reminders.map(root.specialDayHomeCardHtml).join("");
      holder.hidden = reminders.length === 0;
    }

    lock() {
      if (!this.doc) return;
      ["cal-month", "cal-agenda", "cal-status"].forEach((id) => {
        const el = this.doc.getElementById(id);
        if (el) el.innerHTML = "";
      });
      const days = this.doc.getElementById("special-days");
      if (days) { days.innerHTML = ""; days.hidden = true; }
      const home = this.doc.getElementById("special-day-home");
      if (home) { home.innerHTML = ""; home.hidden = true; }
      const modal = this.doc.getElementById("special-day-modal");
      if (modal && modal.open) modal.close();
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
      this.bindDaySheet();
      this.bindHomeCards();
    }

    bindHomeCards() {
      const holder = this.byId("special-day-home");
      if (!holder) return;
      holder.addEventListener("click", (event) => {
        const row = event.target.closest("[data-iso]");
        if (row) this.openFromHome(row.dataset.iso);
      });
      this.doc.defaultView.setInterval(() => this.renderHomeCards(), HOME_CARD_REFRESH_MS);
      this.renderHomeCards();
    }

    onClick(event) {
      const el = event.target.closest("[data-action]");
      if (!el) return;
      const owner = el.closest("[data-id]");
      const id = el.dataset.id || (owner ? owner.dataset.id : "");
      const handlers = {
        "cal-prev": () => this.changeMonth(-1),
        "cal-next": () => this.changeMonth(1),
        "cal-today": () => { this.goToday(); this.render(); this.announceDay(); },
        "cal-select": () => { if (this.selectDay(el.dataset.iso)) { this.render(); this.announceDay(); } },
        "cal-open-plan": () => { if (this.app.dates) this.app.dates.openPlanDetail(id); },
        "cal-open-memory": () => this.openMemory(id),
        "cal-plan-day": () => this.planOnSelectedDay(),
        "cal-add-day": () => this.openDaySheet({ date: this.selectedIso }),
        "day-add": () => this.openDaySheet({ date: this.selectedIso }),
        "day-edit": () => this.openDaySheet({ edit: this.specialDays.find((d) => d.id === id) }),
        "day-menu": () => this.openDayMenu(id, el),
        "day-retry": () => { this.load(); this.render(); }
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

    // ---------- special-day sheet, menu and delete ----------

    byId(id) {
      return this.doc.getElementById(id);
    }

    dayFormFields() {
      return {
        title: this.byId("special-day-title-input").value,
        kind: this.byId("special-day-kind-select").value,
        date: this.byId("special-day-date-input").value,
        repeat: this.byId("special-day-repeat-select").value,
        remindDays: this.byId("special-day-remind-select").value,
        note: this.byId("special-day-note-input").value
      };
    }

    fillDayForm(f) {
      this.byId("special-day-title-input").value = f.title;
      this.byId("special-day-kind-select").innerHTML = root.specialDayOptionsHtml("kind", f.kind);
      this.byId("special-day-date-input").value = f.date;
      this.byId("special-day-repeat-select").innerHTML = root.specialDayOptionsHtml("repeat", f.repeat);
      this.byId("special-day-remind-select").innerHTML = root.specialDayOptionsHtml("remind", String(f.remindDays));
      this.byId("special-day-note-input").value = f.note;
      this.byId("special-day-title-error").hidden = true;
      this.byId("special-day-date-error").hidden = true;
    }

    /** @param {{edit?: object, date?: string}} [opts] */
    openDaySheet(opts) {
      if (!this.doc || !this.app.isAuthenticated) return;
      const options = opts || {};
      const edit = options.edit || null;
      this.editingDayId = edit ? edit.id : "";
      this.byId("special-day-modal-title").textContent = edit ? "Sửa ngày đặc biệt" : "Ngày đặc biệt mới";
      this.fillDayForm(edit
        ? { title: edit.title, kind: edit.kind, date: edit.date, repeat: edit.repeat, remindDays: edit.remindDays, note: edit.note }
        : { title: "", kind: DEFAULT_DAY_KIND, date: options.date || "", repeat: DEFAULT_DAY_REPEAT, remindDays: DEFAULT_DAY_REMIND, note: "" });
      this.daySnapshot = Object.values(this.dayFormFields()).join("\u0001");
      this.byId("special-day-modal").showModal();
      this.byId("special-day-title-input").focus();
    }

    bindDaySheet() {
      const modal = this.byId("special-day-modal");
      if (!modal) return;
      modal.beforeClose = () => this.confirmDiscardDay();
      this.byId("close-special-day-modal-btn").addEventListener("click", () => this.doc.defaultView.appShell.requestClose(modal));
      modal.addEventListener("close", () => { this.editingDayId = ""; });
      this.byId("special-day-form").addEventListener("submit", (event) => {
        event.preventDefault();
        this.submitDayForm();
      });
    }

    async confirmDiscardDay() {
      if (Object.values(this.dayFormFields()).join("\u0001") === this.daySnapshot) return true;
      return root.confirmSheet({ title: "Bỏ nội dung đang nhập?", confirmLabel: "Bỏ", cancelLabel: "Viết tiếp", danger: true });
    }

    setDaySaving(saving) {
      const button = this.byId("save-special-day-btn");
      button.setAttribute("aria-busy", String(saving));
      button.disabled = saving;
      button.textContent = saving ? "Đang lưu…" : "Lưu ngày đặc biệt";
    }

    submitDayForm() {
      const fields = this.dayFormFields();
      const missing = root.missingSpecialDayFields(fields);
      this.byId("special-day-title-error").hidden = !missing.includes("title");
      this.byId("special-day-date-error").hidden = !missing.includes("date");
      if (missing.length) {
        this.byId(missing[0] === "title" ? "special-day-title-input" : "special-day-date-input").focus();
        return;
      }
      this.setDaySaving(true);
      let result;
      try {
        result = this.saveDayFields(fields, this.editingDayId);
      } finally {
        this.setDaySaving(false);
      }
      if (!result.record) {
        this.app.showToast(TOAST_FAIL);
        return;
      }
      this.byId("special-day-modal").close();
      this.app.showToast(this.doc.defaultView.navigator.onLine === false ? TOAST_OFFLINE : "Đã lưu ngày đặc biệt");
      this.selectDay(root.nextSpecialDayOccurrence(result.record, this.todayIso()) || result.record.date);
      this.render();
    }

    openDayMenu(id, anchor) {
      root.actionMenu.open({ anchor: anchor, items: [
        { label: "Xem trên lịch", icon: "calendar", onSelect: () => this.showOnCalendar(id) },
        { label: "Sửa", icon: "edit", onSelect: () => this.openDaySheet({ edit: this.specialDays.find((d) => d.id === id) }) },
        { label: "Xóa", icon: "trash", danger: true, onSelect: () => this.deleteDay(id) }
      ] });
    }

    async deleteDay(id) {
      const confirmed = await root.confirmSheet({
        title: "Xóa ngày đặc biệt này?", body: "Ngày này sẽ bị xóa trên cả hai điện thoại.",
        confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"
      });
      if (!confirmed) return;
      const kept = this.deleteDayWithUndo(id);
      if (kept) this.app.showToast("Đã xóa", null, { label: "Hoàn tác", onClick: () => this.undoDayDelete(id, kept) });
    }

    showOnCalendar(id) {
      const day = this.specialDays.find((d) => d.id === id);
      if (!day) return;
      this.selectDay(root.nextSpecialDayOccurrence(day, this.todayIso()) || day.date);
      this.render();
      const month = this.byId("cal-month");
      if (month && month.scrollIntoView) month.scrollIntoView({ block: "start" });
      const cell = this.doc.querySelector('#cal-month .cal-day[aria-pressed="true"]');
      if (cell) cell.focus();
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
