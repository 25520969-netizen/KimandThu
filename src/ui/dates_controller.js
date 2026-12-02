/**
 * Hẹn hò screens: segments, ideas bank, plans, sheets, home card. Local-first: every change is saved to the
 * dates store first, then queued in the app's outbox. Non-DOM methods work with doc: null.
 * Depends on: date_ideas.js, date_ideas_seed.js, date_plans.js, date_templates.js, route.js, sync_merge.js,
 * confirmSheet, actionMenu, icon.
 */
(function (root) {
  "use strict";

  const TOAST_FAIL = "Chưa lưu được. Thử lại nhé.";
  const TOAST_OFFLINE = "Đã lưu trên máy, sẽ đồng bộ khi có mạng.";
  const UNDO_KEY_PREFIX = "date_idea:";
  const PLAN_UNDO_KEY_PREFIX = "date_plan:";
  const HIGHLIGHT_MS = 360;
  const HOME_CARD_REFRESH_MS = 60000;
  const SKELETON_CARDS = 3;
  const MISSING_PLACE_VALUE = "__missing__";
  const ID_RANDOM_RANGE = 1e6;
  const DEFAULT_IDEA_CATEGORY = "an-uong";
  const DATES_TABS = ["upcoming", "ideas", "past", "calendar"];

  class DatesController {
    /** @param {{app: object, store: object, now?: () => Date, random?: () => number, doc?: Document|null}} deps */
    constructor(deps) {
      this.app = deps.app;
      this.store = deps.store;
      this.now = deps.now || (() => new Date());
      this.random = deps.random || Math.random;
      this.doc = "doc" in deps ? deps.doc : (typeof document !== "undefined" ? document : null);
      this.route = { datesTab: "upcoming", ideaCategory: "all" };
      this.ideaBudget = "all";
      this.plans = [];
      this.ideaRecords = [];
      this.plansError = false;
      this.ideasError = false;
      this.deletedIds = { plan: [], idea: [] };
      this.pendingDeleteIds = { plan: new Set(), idea: new Set() };
      this.recentIdeaIds = [];
      this.hiddenExpanded = false;
      this.tabScroll = {};
      this.editingIdeaId = "";
      this.ideaSnapshot = "";
      this.planForm = { editingId: "", ideaId: "", ideaTitle: "", storedPlaceId: "", storedPlaceName: "", checklist: [] };
      this.planSnapshot = "";
      this.detailPlanId = "";
      this.doneId = "";
      this.pickedIdea = null;
    }

    init() {
      this.load();
      if (this.doc) this.bindDom();
    }

    load() {
      const plans = this.store.loadPlans();
      const ideas = this.store.loadIdeas();
      this.plans = plans.items;
      this.plansError = plans.error;
      this.ideaRecords = ideas.items;
      this.ideasError = ideas.error;
      this.deletedIds = { plan: this.store.loadDeletedIds("plan"), idea: this.store.loadDeletedIds("idea") };
    }

    // ---------- routes and segments ----------

    setRoute(route) {
      if (DATES_TABS.includes(route.datesTab)) this.route.datesTab = route.datesTab;
      this.route.ideaCategory = route.ideaCategory || "all";
    }

    applyRoute(route) {
      this.route.ideaCategory = route.ideaCategory || "all";
      this.selectTab(route.datesTab, { push: false, force: true });
    }

    routeState() {
      return { datesTab: this.route.datesTab, ideaCategory: this.route.ideaCategory };
    }

    show() {
      this.syncTabUi();
      this.render();
    }

    selectTab(tab, opts) {
      const options = Object.assign({ push: true, force: false }, opts);
      if (!DATES_TABS.includes(tab)) return;
      if (tab === this.route.datesTab && !options.force) return;
      const win = this.doc ? this.doc.defaultView : null;
      if (win) this.tabScroll[this.route.datesTab] = win.scrollY || 0;
      this.route.datesTab = tab;
      this.syncTabUi();
      this.render();
      if (!win) return;
      win.scrollTo({ top: this.tabScroll[tab] || 0, behavior: "instant" });
      this.doc.dispatchEvent(new win.CustomEvent("journey:datestab", { detail: { tab: tab } }));
      if (options.push) win.history.pushState({ view: "dates" }, "", root.buildHash(Object.assign({ view: "dates" }, this.routeState())));
    }

    syncTabUi() {
      if (!this.doc) return;
      this.doc.querySelectorAll("[data-dates-tab]").forEach((button) => {
        const selected = button.dataset.datesTab === this.route.datesTab;
        button.setAttribute("aria-selected", String(selected));
        button.setAttribute("tabindex", selected ? "0" : "-1");
      });
      DATES_TABS.forEach((tab) => {
        const panel = this.doc.getElementById("dates-panel-" + tab);
        if (panel) panel.hidden = tab !== this.route.datesTab;
      });
    }

    fabAction() {
      if (this.route.datesTab === "calendar" && this.app.calendar) return this.app.calendar.fabAction();
      if (this.route.datesTab === "ideas") return { label: "Thêm ý tưởng", run: () => this.openIdeaSheet() };
      return { label: "Lên kế hoạch hẹn", run: () => this.openPlanSheet() };
    }

    // ---------- persistence and the sync seam ----------

    newId(prefix) {
      return prefix + "-" + this.now().getTime() + "-" + Math.floor(this.random() * ID_RANDOM_RANGE).toString(36);
    }

    /** Queues the record's payload in the app's outbox. Resolves at once when the app has no sync (sendToBackend). */
    queueRecord(kind, record) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend(kind === "plan" ? datePlanPayload(record) : dateIdeaPayload(record));
    }

    queueDelete(kind, id) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend({ type: kind === "plan" ? "delete_date_plan" : "delete_date_idea", id: id });
    }

    // ---------- sync: pulled data, confirmations, orphans ----------

    rememberDeletedIds(kind, ids) {
      const fresh = ids.map(String).filter((id) => !this.deletedIds[kind].includes(id));
      if (!fresh.length) return;
      this.deletedIds[kind] = this.deletedIds[kind].concat(fresh);
      this.store.saveDeletedIds(kind, this.deletedIds[kind]);
    }

    deltaOptions(kind) {
      return {
        pendingIds: this.app.pendingIdsFor(kind === "plan" ? "date_plan" : "date_idea"),
        tombstones: this.deletedIds[kind].concat(Array.from(this.pendingDeleteIds[kind]))
      };
    }

    /** Applies the server's date upserts and tombstones; pending and locally deleted records win. */
    mergePulled(data) {
      const deleted = data.deleted || {};
      const serverDeletedPlans = deleted.datePlans || [];
      const serverDeletedIdeas = deleted.dateIdeas || [];
      this.rememberDeletedIds("plan", serverDeletedPlans);
      this.rememberDeletedIds("idea", serverDeletedIdeas);
      const plans = applyDelta(this.plans, { upserts: data.datePlans || [], deletedIds: serverDeletedPlans }, this.deltaOptions("plan"));
      const ideas = applyDelta(this.ideaRecords, { upserts: data.dateIdeas || [], deletedIds: serverDeletedIdeas }, this.deltaOptions("idea"));
      const plansSaved = plans.changed && this.store.savePlans(plans.items);
      const ideasSaved = ideas.changed && this.store.saveIdeas(ideas.items);
      if (plansSaved) this.plans = plans.items;
      if (ideasSaved) this.ideaRecords = ideas.items;
      if (!plansSaved && !ideasSaved) return;
      this.refresh();
      this.refreshDetail();
    }

    markSynced(kind, id) {
      const list = kind === "plan" ? this.plans : this.ideaRecords;
      const target = list.find((r) => r.id === id);
      if (!target || !("syncState" in target)) return;
      const record = Object.assign({}, target);
      delete record.syncState;
      const next = list.map((r) => (r === target ? record : r));
      const saved = kind === "plan" ? this.store.savePlans(next) : this.store.saveIdeas(next);
      if (!saved) return;
      if (kind === "plan") this.plans = next;
      else this.ideaRecords = next;
      this.refresh();
    }

    /** Payloads of pending records whose outbox entry was lost (e.g. made before sync existed). */
    orphanPendingPayloads(queuedKeys) {
      const orphan = (prefix) => (r) => r.syncState === "pending" && !queuedKeys.has(prefix + r.id);
      return this.plans.filter(orphan("date_plan:")).map(datePlanPayload)
        .concat(this.ideaRecords.filter(orphan("date_idea:")).map(dateIdeaPayload));
    }

    /** After a full pull: payloads of local records the server has never seen. */
    unsyncedPayloads(data) {
      const deleted = data.deleted || {};
      const plans = findUnsyncedLocal(this.plans, data.datePlans || [], deleted.datePlans || [], this.deltaOptions("plan"));
      const ideas = findUnsyncedLocal(this.ideaRecords, data.dateIdeas || [], deleted.dateIdeas || [], this.deltaOptions("idea"));
      return plans.map(datePlanPayload).concat(ideas.map(dateIdeaPayload));
    }

    commitIdeas(nextRecords, changedRecord) {
      if (!this.store.saveIdeas(nextRecords)) return false;
      this.ideaRecords = nextRecords;
      if (changedRecord) this.queueRecord("idea", changedRecord);
      this.refresh();
      return true;
    }

    /** Marks the changed record of a service result as pending, keeping the list in order. */
    pendingResult(result) {
      if (!result.record) return null;
      const record = Object.assign({}, result.record, { syncState: "pending" });
      return { records: result.records.map((r) => (r === result.record ? record : r)), record: record };
    }

    toggleFavorite(id) {
      const current = this.ideaView().list.find((i) => i.id === id);
      if (!current) return false;
      const result = this.pendingResult(setIdeaFavorite(this.ideaRecords, id, !current.favorite, this.now().getTime()));
      return result ? this.commitIdeas(result.records, result.record) : false;
    }

    hideSeedIdea(id) {
      const result = this.pendingResult(setSeedIdeaHidden(this.ideaRecords, id, true, this.now().getTime()));
      return result ? this.commitIdeas(result.records, result.record) : false;
    }

    unhideSeedIdea(id) {
      const result = this.pendingResult(setSeedIdeaHidden(this.ideaRecords, id, false, this.now().getTime()));
      return result ? this.commitIdeas(result.records, result.record) : false;
    }

    unhideAllSeedIdeas() {
      const result = unhideAllSeedIdeas(this.ideaRecords, this.now().getTime());
      if (!result.changed.length) return true;
      const pending = result.changed.map((r) => Object.assign({}, r, { syncState: "pending" }));
      const next = result.records.map((r) => pending.find((p) => p.id === r.id) || r);
      if (!this.commitIdeas(next, null)) return false;
      pending.forEach((record) => this.queueRecord("idea", record));
      return true;
    }

    ideaView() {
      const list = buildIdeaList(root.DATE_IDEA_SEED, this.ideaRecords);
      const visible = filterIdeaList(list, { category: this.route.ideaCategory, budget: this.ideaBudget });
      return { list: list, visible: visible, hidden: hiddenIdeaList(list) };
    }

    // ---------- own ideas: save, delete with undo, random ----------

    saveIdeaFields(fields, editingId) {
      if (!String(fields.title || "").trim()) return null;
      const now = this.now().getTime();
      let next;
      let record;
      if (editingId) {
        const updated = updateOwnIdea(this.ideaRecords, editingId, fields, now);
        const found = updated.find((r) => r.id === editingId && r.source === "own");
        if (!found) return null;
        record = Object.assign({}, found, { syncState: "pending" });
        next = updated.map((r) => (r === found ? record : r));
      } else {
        record = Object.assign(createOwnIdea(fields, { id: this.newId("idea"), now: now }), { syncState: "pending" });
        next = this.ideaRecords.concat([record]);
      }
      return this.commitIdeas(next, record) ? record : null;
    }

    removeIdeaLocally(id) {
      const kept = this.ideaRecords.find((r) => r.id === id && r.source === "own");
      if (!kept) return null;
      const next = removeOwnIdea(this.ideaRecords, id);
      if (!this.store.saveIdeas(next)) return null;
      this.ideaRecords = next;
      this.pendingDeleteIds.idea.add(id);
      this.refresh();
      return kept;
    }

    deleteIdeaWithUndo(id) {
      const kept = this.removeIdeaLocally(id);
      if (kept) this.app.undo.schedule(UNDO_KEY_PREFIX + id, () => this.commitIdeaDelete(id));
      return kept;
    }

    commitIdeaDelete(id) {
      this.pendingDeleteIds.idea.delete(id);
      if (this.ideaRecords.some((r) => r.id === id)) {
        const next = removeOwnIdea(this.ideaRecords, id);
        if (this.store.saveIdeas(next)) this.ideaRecords = next;
      }
      if (!this.deletedIds.idea.includes(id)) {
        this.deletedIds.idea.push(id);
        this.store.saveDeletedIds("idea", this.deletedIds.idea);
      }
      this.queueDelete("idea", id);
      this.refresh();
    }

    undoIdeaDelete(id, kept) {
      if (!this.app.undo.cancel(UNDO_KEY_PREFIX + id)) return false;
      this.pendingDeleteIds.idea.delete(id);
      if (!this.ideaRecords.some((r) => r.id === id)) this.commitIdeas(this.ideaRecords.concat([kept]));
      return true;
    }

    nextPick(candidates) {
      const pick = pickRandomIdea(candidates, this.recentIdeaIds, this.random);
      if (pick) this.recentIdeaIds = rememberShownIdea(this.recentIdeaIds, pick.id);
      return pick;
    }

    // ---------- plans: save, status, checklist, delete with undo ----------

    todayIso() {
      return root.formatLocalDate(this.now());
    }

    commitPlans(nextPlans, changedRecord) {
      if (!this.store.savePlans(nextPlans)) return false;
      this.plans = nextPlans;
      if (changedRecord) this.queueRecord("plan", changedRecord);
      this.refresh();
      this.refreshDetail();
      return true;
    }

    /** Applies change(plan) to one plan, marks it pending, commits and queues it. */
    updatePlan(id, change) {
      const current = this.plans.find((p) => p.id === id);
      if (!current) return false;
      const record = Object.assign({}, change(current), { syncState: "pending" });
      return this.commitPlans(this.plans.map((p) => (p.id === id ? record : p)), record);
    }

    /** @returns {{record: (object|null), missing: string[]}} */
    savePlanFields(fields, editingId) {
      const missing = missingPlanFields(fields);
      if (missing.length) return { record: null, missing: missing };
      const now = this.now().getTime();
      let record;
      let next;
      if (editingId) {
        const updated = updateDatePlan(this.plans, editingId, fields, now);
        const found = updated.find((p) => p.id === editingId);
        if (!found) return { record: null, missing: [] };
        record = Object.assign({}, found, { syncState: "pending" });
        next = updated.map((p) => (p.id === editingId ? record : p));
      } else {
        record = Object.assign(createDatePlan(fields, { id: this.newId("plan"), now: now }), { syncState: "pending" });
        next = this.plans.concat([record]);
      }
      return { record: this.commitPlans(next, record) ? record : null, missing: [] };
    }

    changeStatus(id, status) {
      const current = this.plans.find((p) => p.id === id);
      if (!current || current.status === status || !canChangePlanStatus(current.status, status)) return false;
      const now = this.now().getTime();
      return this.updatePlan(id, (p) => setDatePlanStatus([p], id, status, now)[0]);
    }

    completePlan(id) {
      return this.changeStatus(id, "done");
    }

    cancelPlan(id) {
      return this.changeStatus(id, "cancelled");
    }

    reopenPlan(id) {
      const current = this.plans.find((p) => p.id === id);
      const pastDay = Boolean(current) && current.date < this.todayIso();
      return { ok: this.changeStatus(id, "planned"), pastDay: pastDay };
    }

    toggleChecklist(id, index) {
      const current = this.plans.find((p) => p.id === id);
      if (!current || !current.checklist[index]) return false;
      const now = this.now().getTime();
      return this.updatePlan(id, (p) => toggleChecklistItem([p], id, index, now)[0]);
    }

    linkMemory(planId, memoryId) {
      const now = this.now().getTime();
      return this.updatePlan(planId, (p) => linkPlanMemory([p], planId, memoryId, now)[0]);
    }

    momentPrefill(id) {
      const plan = this.plans.find((p) => p.id === id);
      return plan ? momentPrefillFromPlan(plan, this.app.places) : null;
    }

    /** The id of the plan's Moment when that Moment still exists, otherwise "". */
    linkedMemoryId(plan) {
      const memory = resolvePlanMemory(plan, this.app.memories);
      return memory ? plan.memoryId : "";
    }

    removePlanLocally(id) {
      const kept = this.plans.find((p) => p.id === id);
      if (!kept) return null;
      const next = removeDatePlan(this.plans, id);
      if (!this.store.savePlans(next)) return null;
      this.plans = next;
      this.pendingDeleteIds.plan.add(id);
      this.refresh();
      return kept;
    }

    deletePlanWithUndo(id) {
      const kept = this.removePlanLocally(id);
      if (kept) this.app.undo.schedule(PLAN_UNDO_KEY_PREFIX + id, () => this.commitPlanDelete(id));
      return kept;
    }

    commitPlanDelete(id) {
      this.pendingDeleteIds.plan.delete(id);
      if (this.plans.some((p) => p.id === id)) {
        const next = removeDatePlan(this.plans, id);
        if (this.store.savePlans(next)) this.plans = next;
      }
      if (!this.deletedIds.plan.includes(id)) {
        this.deletedIds.plan.push(id);
        this.store.saveDeletedIds("plan", this.deletedIds.plan);
      }
      this.queueDelete("plan", id);
      this.refresh();
    }

    undoPlanDelete(id, kept) {
      if (!this.app.undo.cancel(PLAN_UNDO_KEY_PREFIX + id)) return false;
      this.pendingDeleteIds.plan.delete(id);
      if (!this.plans.some((p) => p.id === id)) this.commitPlans(this.plans.concat([kept]));
      return true;
    }

    homePlan() {
      return this.app.isAuthenticated ? nextHomeDatePlan(this.plans, this.now()) : null;
    }

    // ---------- rendering ----------

    refresh() {
      if (!this.doc) return;
      this.renderHomeCard();
      if (this.app.currentView === "dates") this.render();
      if (this.app.wishes) this.app.wishes.refresh();
    }

    byId(id) {
      return this.doc.getElementById(id);
    }

    panelsHtml(kind, html) {
      const panel = this.byId("dates-panel-" + kind);
      if (panel) panel.innerHTML = html;
    }

    render() {
      if (!this.doc) return;
      if (!this.app.isAuthenticated) {
        this.lock();
        return;
      }
      this.renderPlans();
      this.renderIdeas();
      if (this.route.datesTab === "calendar" && this.app.calendar) this.app.calendar.render();
    }

    shouldShowPlansSkeleton() {
      const config = this.app.config;
      return Boolean(config && config.apiUrl) && this.app.firstSyncDone !== true && this.plans.length === 0;
    }

    planPlaceInfo(plan) {
      const link = resolvePlanPlace(plan, this.app.places);
      return link ? { name: link.name, deleted: link.deleted } : null;
    }

    planCardHtml(plan, variant, todayIso) {
      return datePlanCardHtml(plan, {
        todayIso: todayIso, variant: variant, place: this.planPlaceInfo(plan), memoryId: this.linkedMemoryId(plan)
      });
    }

    monthGroupsHtml(sorted, variantOf, todayIso) {
      return groupPlansByMonth(sorted).map((group) => root.monthLabelHtml(group.month) + '<div class="dates-list">' +
        group.plans.map((plan) => this.planCardHtml(plan, variantOf(plan), todayIso)).join("") + "</div>").join("");
    }

    renderPlans() {
      const todayIso = this.todayIso();
      const upcoming = upcomingDatePlans(this.plans, todayIso);
      const past = pastDatePlans(this.plans, todayIso);
      this.byId("count-dates-upcoming").textContent = String(upcoming.length);
      this.byId("count-dates-past").textContent = String(past.length);
      if (this.plansError) {
        this.panelsHtml("upcoming", datesErrorHtml("plans"));
        this.panelsHtml("past", datesErrorHtml("plans"));
        return;
      }
      if (this.shouldShowPlansSkeleton()) {
        const skeleton = datePlanSkeletonHtml().repeat(SKELETON_CARDS);
        this.panelsHtml("upcoming", skeleton);
        this.panelsHtml("past", skeleton);
        return;
      }
      const overdue = overduePlanCount(this.plans, todayIso);
      const first = upcoming[0];
      const upcomingBody = upcoming.length
        ? this.monthGroupsHtml(upcoming, (plan) => (plan === first ? "next" : "upcoming"), todayIso) : plansEmptyHtml("upcoming");
      this.panelsHtml("upcoming", (overdue ? overdueNoticeHtml(overdue) : "") + upcomingBody);
      this.panelsHtml("past", past.length ? this.monthGroupsHtml(past, () => "past", todayIso) : plansEmptyHtml("past"));
      const panel = this.byId("dates-panel-" + this.route.datesTab);
      const shell = this.doc.defaultView ? this.doc.defaultView.appShell : null;
      if (panel && shell && this.route.datesTab !== "ideas") shell.observeMonthLabels(panel);
    }

    renderHomeCard() {
      const holder = this.doc ? this.byId("date-home-card") : null;
      if (!holder) return;
      const plan = this.homePlan();
      holder.innerHTML = plan ? homeDatePlanCardHtml(plan, { todayIso: this.todayIso() }) : "";
      holder.hidden = !plan;
    }

    placeNameOf(idea) {
      const place = (this.app.places || []).find((p) => String(p.id) === String(idea.placeId));
      return place && idea.placeId ? place.name : "";
    }

    emptyKind(view) {
      if (view.list.every((i) => i.hidden)) return "all-hidden";
      return this.route.ideaCategory === "yeu-thich" ? "favorites" : "filter";
    }

    renderIdeas() {
      const list = this.byId("ideas-list");
      const count = this.byId("idea-count");
      if (this.ideasError) {
        list.innerHTML = datesErrorHtml("ideas");
        count.textContent = "";
        return;
      }
      const view = this.ideaView();
      this.byId("idea-category-chips").innerHTML = ideaCategoryChipsHtml(this.route.ideaCategory);
      this.byId("idea-budget-chips").innerHTML = ideaBudgetChipsHtml(this.ideaBudget);
      count.textContent = view.visible.length ? view.visible.length + " ý tưởng" : "";
      const cards = view.visible.map((idea) => ideaCardHtml(idea, { placeName: this.placeNameOf(idea) }));
      let html = cards.length ? cards.join("") : ideasEmptyHtml(this.emptyKind(view));
      if (view.hidden.length) {
        html += hiddenIdeasToggleHtml(view.hidden.length, this.hiddenExpanded);
        if (this.hiddenExpanded) {
          html += '<div class="dates-hidden"><h3 class="t-headline dates-hidden__title">Đã ẩn</h3>' +
            view.hidden.map((idea) => ideaCardHtml(idea, {})).join("") + "</div>";
        }
      }
      list.innerHTML = html;
    }

    // ---------- DOM wiring ----------

    bindDom() {
      const view = this.byId("view-dates");
      if (!view) return;
      view.addEventListener("click", (event) => this.onViewClick(event));
      const random = this.byId("idea-random-btn");
      if (random) random.addEventListener("click", () => this.openPick());
      this.bindIdeaSheet();
      this.bindPickSheet();
      this.bindPlanSheet();
      this.bindDetailSheet();
      this.bindDoneSheet();
      this.bindHomeCard();
    }

    onViewClick(event) {
      const target = event.target;
      const tab = target.closest("[data-dates-tab]");
      if (tab) return this.selectTab(tab.dataset.datesTab);
      const category = target.closest("[data-idea-category]");
      if (category) return this.chooseCategory(category.dataset.ideaCategory);
      const budget = target.closest("[data-idea-budget]");
      if (budget) return this.chooseBudget(budget.dataset.ideaBudget);
      const actionEl = target.closest("[data-action]");
      if (!actionEl) return undefined;
      const card = actionEl.closest("[data-id]");
      return this.runAction(actionEl.dataset.action, card ? card.dataset.id : "", actionEl);
    }

    runAction(action, id, anchor) {
      const handlers = {
        "toggle-favorite": () => this.toggleFavorite(id),
        "idea-menu": () => this.openIdeaMenu(id, anchor),
        "restore-idea": () => this.unhideSeedIdea(id),
        "toggle-hidden": () => { this.hiddenExpanded = !this.hiddenExpanded; this.render(); },
        "reset-filters": () => { this.route.ideaCategory = "all"; this.ideaBudget = "all"; this.replaceHash(); this.render(); },
        "add-idea": () => this.openIdeaSheet(),
        "unhide-all": () => this.unhideAllSeedIdeas(),
        "retry-ideas": () => { this.load(); this.render(); },
        "retry-plans": () => { this.load(); this.render(); },
        "show-ideas": () => this.selectTab("ideas"),
        "new-plan": () => this.openPlanSheet(),
        "plan-from-idea": () => this.planFromIdea(id),
        "show-past": () => this.selectTab("past")
      };
      if (handlers[action]) handlers[action]();
      else this.runPlanAction(action, id, anchor, "card");
    }

    planFromIdea(id) {
      const idea = this.ideaView().list.find((i) => i.id === id);
      if (idea) this.openPlanSheet({ prefill: planPrefillFromIdea(idea) });
    }

    /** Actions on one plan, from a card (where "card") or from the detail sheet (where "detail"). */
    runPlanAction(action, id, anchor, where) {
      const plan = this.plans.find((p) => p.id === id);
      if (!plan) return;
      const handlers = {
        "open-plan": () => this.openPlanDetail(id),
        "plan-menu": () => this.openPlanMenu(plan, anchor, where),
        "plan-done": () => this.openDoneSheet(id),
        "plan-cancel": () => this.confirmCancelPlan(id),
        "plan-reopen": () => this.reopenWithToast(id),
        "plan-edit": () => this.editPlan(plan),
        "view-memory": () => this.viewMemory(id),
        "save-memory": () => this.saveMemoryFor(id),
        "open-place": () => this.openPlanPlace(plan)
      };
      if (handlers[action]) handlers[action]();
    }

    hideRandomEmpty() {
      const note = this.byId("idea-random-empty");
      if (note) note.hidden = true;
    }

    replaceHash() {
      const win = this.doc.defaultView;
      win.history.replaceState({ view: "dates" }, "", root.buildHash(Object.assign({ view: "dates" }, this.routeState())));
    }

    chooseCategory(id) {
      this.route.ideaCategory = id;
      this.hideRandomEmpty();
      this.replaceHash();
      this.render();
    }

    chooseBudget(id) {
      this.ideaBudget = id;
      this.hideRandomEmpty();
      this.render();
    }

    openIdeaMenu(id, anchor) {
      const idea = this.ideaView().list.find((i) => i.id === id);
      if (!idea) return;
      const items = idea.source === "own"
        ? [{ label: "Sửa", icon: "edit", onSelect: () => this.openIdeaSheet({ edit: idea }) },
          { label: "Xóa", icon: "trash", danger: true, onSelect: () => this.deleteIdea(id) }]
        : [{ label: "Sao chép để sửa", icon: "edit", onSelect: () => this.openIdeaSheet({ copy: idea }) },
          { label: "Ẩn", icon: "eye-off", onSelect: () => this.hideWithUndo(id) }];
      root.actionMenu.open({ anchor: anchor, items: items });
    }

    hideWithUndo(id) {
      if (!this.hideSeedIdea(id)) return;
      this.app.showToast("Đã ẩn ý tưởng", null, { label: "Hoàn tác", onClick: () => this.unhideSeedIdea(id) });
    }

    async deleteIdea(id) {
      const confirmed = await root.confirmSheet({
        title: "Xóa ý tưởng này?", confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"
      });
      if (!confirmed) return;
      const kept = this.deleteIdeaWithUndo(id);
      if (kept) this.app.showToast("Đã xóa", null, { label: "Hoàn tác", onClick: () => this.undoIdeaDelete(id, kept) });
    }

    // ---------- idea sheet ----------

    ideaFormFields() {
      return {
        title: this.byId("idea-title-input").value,
        category: this.byId("idea-category-select").value,
        budget: this.byId("idea-budget-select").value,
        note: this.byId("idea-note-input").value,
        placeId: this.byId("idea-place-select").value
      };
    }

    ideaFormSnapshot() {
      return Object.values(this.ideaFormFields()).join("\u0001");
    }

    fillIdeaForm(fields) {
      const categories = root.DATE_IDEA_CATEGORIES.map((c) => ({ value: c.id, label: c.label }));
      const budgets = [{ value: "", label: "Chưa ghi" }].concat(root.DATE_IDEA_BUDGETS.map((b) => ({ value: b.id, label: b.label })));
      this.byId("idea-title-input").value = fields.title;
      this.byId("idea-category-select").innerHTML = selectOptionsHtml(categories, fields.category);
      this.byId("idea-budget-select").innerHTML = selectOptionsHtml(budgets, fields.budget);
      this.byId("idea-note-input").value = fields.note;
      this.byId("idea-place-select").innerHTML = placeOptionsHtml(this.app.places || [], fields.placeId, "");
      this.byId("idea-title-error").hidden = true;
    }

    /** @param {{edit?: object, copy?: object}} [opts] */
    openIdeaSheet(opts) {
      if (!this.app.isAuthenticated) return;
      const options = opts || {};
      const source = options.edit || options.copy || null;
      const filterCategory = root.DATE_IDEA_CATEGORIES.some((c) => c.id === this.route.ideaCategory) ? this.route.ideaCategory : DEFAULT_IDEA_CATEGORY;
      this.editingIdeaId = options.edit ? options.edit.id : "";
      this.byId("idea-modal-title").textContent = options.edit ? "Sửa ý tưởng" : "Ý tưởng mới";
      this.fillIdeaForm(source
        ? { title: source.title, category: source.category, budget: source.budget, note: source.note, placeId: options.edit ? source.placeId : "" }
        : { title: "", category: filterCategory, budget: "", note: "", placeId: "" });
      this.ideaSnapshot = this.ideaFormSnapshot();
      this.byId("idea-modal").showModal();
      this.byId("idea-title-input").focus();
    }

    bindIdeaSheet() {
      const modal = this.byId("idea-modal");
      if (!modal) return;
      modal.beforeClose = () => this.confirmDiscardIdea();
      this.byId("close-idea-modal-btn").addEventListener("click", () => this.doc.defaultView.appShell.requestClose(modal));
      modal.addEventListener("close", () => { this.editingIdeaId = ""; });
      this.byId("idea-form").addEventListener("submit", (event) => {
        event.preventDefault();
        this.submitIdeaForm();
      });
    }

    async confirmDiscardIdea() {
      if (this.ideaFormSnapshot() === this.ideaSnapshot) return true;
      return root.confirmSheet({ title: "Bỏ nội dung đang nhập?", confirmLabel: "Bỏ", cancelLabel: "Viết tiếp", danger: true });
    }

    setIdeaSaving(saving) {
      const button = this.byId("save-idea-btn");
      button.setAttribute("aria-busy", String(saving));
      button.disabled = saving;
      button.textContent = saving ? "Đang lưu…" : "Lưu ý tưởng";
    }

    submitIdeaForm() {
      const fields = this.ideaFormFields();
      const error = this.byId("idea-title-error");
      error.hidden = Boolean(fields.title.trim());
      if (!fields.title.trim()) {
        this.byId("idea-title-input").focus();
        return;
      }
      this.setIdeaSaving(true);
      const record = this.saveIdeaFields(fields, this.editingIdeaId);
      this.setIdeaSaving(false);
      if (!record) {
        this.app.showToast(TOAST_FAIL);
        return;
      }
      this.byId("idea-modal").close();
      const offline = this.doc.defaultView.navigator.onLine === false;
      this.app.showToast(offline ? TOAST_OFFLINE : "Đã lưu ý tưởng");
    }

    // ---------- random pick sheet ----------

    bindPickSheet() {
      const modal = this.byId("idea-pick-modal");
      if (!modal) return;
      this.byId("idea-pick-again-btn").addEventListener("click", () => this.pickAgain());
      this.byId("idea-pick-plan-btn").addEventListener("click", () => {
        const idea = this.pickedIdea;
        modal.close();
        if (idea) this.openPlanSheet({ prefill: planPrefillFromIdea(idea) });
      });
      this.byId("cancel-idea-pick-btn").addEventListener("click", () => modal.close());
      modal.addEventListener("close", () => {
        const opener = this.byId("idea-random-btn");
        if (opener && this.app.currentView === "dates") opener.focus({ preventScroll: true });
      });
      this.byId("idea-pick-idea").addEventListener("animationend", (event) => event.currentTarget.classList.remove("is-revealing"));
    }

    openPick() {
      const candidates = this.ideaView().visible;
      const empty = this.byId("idea-random-empty");
      empty.hidden = candidates.length > 0;
      if (!candidates.length) return;
      this.showPick(candidates);
      const modal = this.byId("idea-pick-modal");
      if (!modal.open) modal.showModal();
      this.byId("idea-pick-title").focus();
    }

    pickAgain() {
      const candidates = this.ideaView().visible;
      if (candidates.length < 2) return;
      this.showPick(candidates);
      this.byId("idea-pick-title").focus();
    }

    showPick(candidates) {
      const idea = this.nextPick(candidates);
      this.pickedIdea = idea;
      const holder = this.byId("idea-pick-idea");
      this.byId("idea-pick-title").textContent = idea.title;
      this.byId("idea-pick-meta").textContent = ideaMetaText(idea);
      const note = this.byId("idea-pick-note");
      note.textContent = idea.note ? "“" + idea.note + "”" : "";
      note.hidden = !idea.note;
      this.byId("idea-pick-status").textContent = "Ý tưởng: " + idea.title;
      const single = candidates.length < 2;
      this.byId("idea-pick-again-btn").disabled = single;
      this.byId("idea-pick-single").hidden = !single;
      holder.classList.remove("is-revealing");
      void holder.offsetWidth;
      holder.classList.add("is-revealing");
    }

    // ---------- plan sheet ----------

    planFormFields() {
      const form = this.planForm;
      const select = this.byId("date-place-select").value;
      const place = (this.app.places || []).find((p) => p.id === select);
      let placeId = place ? place.id : "";
      let placeName = place ? place.name : "";
      if (select === MISSING_PLACE_VALUE) {
        placeId = form.storedPlaceId;
        placeName = form.storedPlaceName;
      }
      return {
        title: this.byId("date-title-input").value,
        date: this.byId("date-day-input").value,
        time: this.byId("date-time-input").value,
        placeId: placeId,
        placeName: placeName,
        checklist: form.checklist,
        budget: this.byId("date-budget-input").value,
        notes: this.byId("date-notes-input").value,
        ideaId: form.ideaId,
        ideaTitle: form.ideaTitle
      };
    }

    planFormSnapshot() {
      return JSON.stringify(this.planFormFields());
    }

    renderFormChecklist() {
      const list = this.formChecklist();
      const full = list.length >= PLAN_LIMITS.checklistItems;
      this.byId("date-checklist-list").innerHTML = list.map((item, i) => checklistEditorRowHtml(item, i)).join("");
      this.byId("date-checklist-count").textContent = list.length + "/" + PLAN_LIMITS.checklistItems;
      this.byId("date-checklist-input").disabled = full;
      this.byId("date-checklist-add-btn").disabled = full;
      this.byId("date-checklist-limit").hidden = !full;
    }

    formChecklist() {
      return this.planForm.checklist;
    }

    syncTimeClear() {
      this.byId("date-time-clear-btn").hidden = !this.byId("date-time-input").value;
    }

    /** @param {{edit?: object, prefill?: object}} [opts] */
    openPlanSheet(opts) {
      if (!this.app.isAuthenticated) return;
      const options = opts || {};
      const edit = options.edit || null;
      const base = edit || options.prefill || {};
      const places = this.app.places || [];
      const known = Boolean(base.placeId) && places.some((p) => p.id === base.placeId);
      const missingName = edit && edit.placeId && !known ? edit.placeName : "";
      this.planForm = {
        editingId: edit ? edit.id : "",
        ideaId: base.ideaId || "", ideaTitle: base.ideaTitle || "",
        onSaved: typeof options.onSaved === "function" ? options.onSaved : null,
        storedPlaceId: edit ? edit.placeId : "", storedPlaceName: edit ? edit.placeName : "",
        checklist: edit ? edit.checklist.map((item) => ({ text: item.text, done: item.done })) : []
      };
      this.byId("date-modal-title").textContent = edit ? "Sửa buổi hẹn" : "Lên kế hoạch hẹn";
      this.byId("date-title-input").value = base.title || "";
      this.byId("date-day-input").value = edit ? edit.date : (base.date || "");
      this.byId("date-time-input").value = edit ? edit.time : "";
      this.byId("date-place-select").innerHTML = placeOptionsHtml(places, known ? base.placeId : "", missingName);
      this.byId("date-budget-input").value = edit ? edit.budget : "";
      this.byId("date-notes-input").value = edit ? edit.notes : (base.notes || "");
      this.byId("date-checklist-input").value = "";
      const from = this.byId("date-from-idea");
      from.textContent = base.ideaId && base.ideaTitle ? "Từ ý tưởng: " + base.ideaTitle : "";
      from.hidden = !from.textContent;
      this.byId("date-title-error").hidden = true;
      this.byId("date-day-error").hidden = true;
      this.renderFormChecklist();
      this.syncTimeClear();
      this.planSnapshot = this.planFormSnapshot();
      this.byId("date-modal").showModal();
      this.byId("date-title-input").focus();
    }

    bindPlanSheet() {
      const modal = this.byId("date-modal");
      if (!modal) return;
      modal.beforeClose = () => this.confirmDiscardPlan();
      this.byId("close-date-modal-btn").addEventListener("click", () => this.doc.defaultView.appShell.requestClose(modal));
      this.byId("date-form").addEventListener("submit", (event) => {
        event.preventDefault();
        this.submitPlanForm();
      });
      this.byId("date-time-input").addEventListener("input", () => this.syncTimeClear());
      this.byId("date-time-clear-btn").addEventListener("click", () => {
        this.byId("date-time-input").value = "";
        this.syncTimeClear();
      });
      this.byId("date-checklist-add-btn").addEventListener("click", () => this.addFormChecklistItem());
      this.byId("date-checklist-input").addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        this.addFormChecklistItem();
      });
      const list = this.byId("date-checklist-list");
      list.addEventListener("change", (event) => {
        const box = event.target.closest("[data-check-index]");
        const item = box ? this.planForm.checklist[Number(box.dataset.checkIndex)] : null;
        if (item) item.done = box.checked;
      });
      list.addEventListener("click", (event) => {
        const remove = event.target.closest("[data-remove-index]");
        if (!remove) return;
        this.planForm.checklist.splice(Number(remove.dataset.removeIndex), 1);
        this.renderFormChecklist();
        this.byId("date-checklist-input").focus();
      });
    }

    addFormChecklistItem() {
      const input = this.byId("date-checklist-input");
      const text = input.value.trim().slice(0, PLAN_LIMITS.checklistText);
      if (!text || this.planForm.checklist.length >= PLAN_LIMITS.checklistItems) return;
      this.planForm.checklist.push({ text: text, done: false });
      input.value = "";
      this.renderFormChecklist();
      input.focus();
    }

    async confirmDiscardPlan() {
      if (this.planFormSnapshot() === this.planSnapshot) return true;
      return root.confirmSheet({ title: "Bỏ nội dung đang nhập?", confirmLabel: "Bỏ", cancelLabel: "Viết tiếp", danger: true });
    }

    setPlanSaving(saving) {
      const button = this.byId("save-date-btn");
      button.setAttribute("aria-busy", String(saving));
      button.disabled = saving;
      button.textContent = saving ? "Đang lưu…" : "Lưu buổi hẹn";
    }

    submitPlanForm() {
      const fields = this.planFormFields();
      const missing = missingPlanFields(fields);
      this.byId("date-title-error").hidden = !missing.includes("title");
      this.byId("date-day-error").hidden = !missing.includes("date");
      if (missing.length) {
        this.byId(missing[0] === "title" ? "date-title-input" : "date-day-input").focus();
        return;
      }
      const editingId = this.planForm.editingId;
      let result;
      this.setPlanSaving(true);
      try {
        result = this.savePlanFields(fields, editingId);
      } finally {
        this.setPlanSaving(false);
      }
      if (!result.record) {
        this.app.showToast(TOAST_FAIL);
        return;
      }
      const onSaved = this.planForm.onSaved;
      this.byId("date-modal").close();
      this.afterPlanSaved(result.record, !editingId);
      if (onSaved && !editingId) onSaved(result.record);
    }

    afterPlanSaved(plan, created) {
      const offline = this.doc.defaultView.navigator.onLine === false;
      this.app.showToast(offline ? TOAST_OFFLINE : "Đã lưu buổi hẹn");
      if (this.app.currentView !== "dates") return;
      if (this.route.datesTab === "calendar") return;
      const target = planBucket(plan, this.todayIso()) === "upcoming" ? "upcoming" : "past";
      if (this.route.datesTab !== target) this.selectTab(target);
      const panel = this.byId("dates-panel-" + target);
      const card = panel ? panel.querySelector('.date-card[data-id="' + this.doc.defaultView.CSS.escape(plan.id) + '"]') : null;
      if (!card) return;
      card.scrollIntoView({ block: "center" });
      card.classList.add("is-highlighted");
      this.doc.defaultView.setTimeout(() => card.classList.remove("is-highlighted"), HIGHLIGHT_MS);
      if (created && target === "upcoming") this.app.celebrate({ reason: "save", origin: card });
    }

    // ---------- plan detail sheet ----------

    openPlanDetail(id) {
      if (!this.plans.some((p) => p.id === id)) return;
      this.detailPlanId = id;
      this.renderDetail();
      const modal = this.byId("date-detail-modal");
      if (!modal.open) modal.showModal();
    }

    closeDetail() {
      const modal = this.doc ? this.byId("date-detail-modal") : null;
      if (modal && modal.open) modal.close();
    }

    refreshDetail() {
      const modal = this.doc ? this.byId("date-detail-modal") : null;
      if (modal && modal.open) this.renderDetail();
    }

    renderDetail() {
      const modal = this.byId("date-detail-modal");
      const plan = this.plans.find((p) => p.id === this.detailPlanId);
      if (!plan) {
        if (modal.open) modal.close();
        return;
      }
      const todayIso = this.todayIso();
      const link = resolvePlanPlace(plan, this.app.places);
      const place = link ? { name: link.name, deleted: link.deleted, mapsUrl: link.deleted ? "" : this.app.getDeviceGoogleMapsUrl(link.place) } : null;
      const body = this.byId("date-detail-body");
      const active = this.doc.activeElement;
      const focusIndex = active && body.contains(active) ? active.dataset.checkIndex : undefined;
      this.byId("date-detail-status").innerHTML = planStatusHtml(plan, todayIso);
      this.byId("date-detail-title").textContent = plan.title;
      this.byId("date-detail-when").textContent = root.formatWeekdayLong(plan.date) + ", " + root.formatDateVi(plan.date) + (plan.time ? " · " + plan.time : "");
      body.innerHTML = planDetailBodyHtml(plan, { place: place });
      this.byId("date-detail-actions").innerHTML = planDetailActionsHtml(plan, { todayIso: todayIso, memoryId: this.linkedMemoryId(plan) });
      const again = focusIndex === undefined ? null : body.querySelector('[data-check-index="' + focusIndex + '"]');
      if (again) again.focus({ preventScroll: true });
    }

    bindDetailSheet() {
      const modal = this.byId("date-detail-modal");
      if (!modal) return;
      this.byId("close-date-detail-btn").addEventListener("click", () => modal.close());
      modal.addEventListener("click", (event) => {
        const el = event.target.closest("[data-action]");
        if (el) this.runPlanAction(el.dataset.action, this.detailPlanId, el, "detail");
      });
      modal.addEventListener("change", (event) => {
        const box = event.target.closest("[data-check-index]");
        if (box) this.toggleChecklist(this.detailPlanId, Number(box.dataset.checkIndex));
      });
    }

    openPlanMenu(plan, anchor, where) {
      const id = plan.id;
      const known = {
        edit: { label: "Sửa", icon: "edit", onSelect: () => this.editPlan(plan) },
        cancel: { label: "Hủy buổi hẹn", icon: "x-circle", onSelect: () => this.confirmCancelPlan(id) },
        reopen: { label: "Mở lại", icon: "calendar", onSelect: () => this.reopenWithToast(id) },
        delete: { label: "Xóa", icon: "trash", danger: true, onSelect: () => this.deletePlan(id) }
      };
      const items = planMenuActions(plan, this.todayIso(), where).map((name) => known[name]);
      root.actionMenu.open({ anchor: anchor, items: items });
    }

    editPlan(plan) {
      this.closeDetail();
      this.openPlanSheet({ edit: plan });
    }

    async confirmCancelPlan(id) {
      const confirmed = await root.confirmSheet({
        title: "Hủy buổi hẹn này?", confirmLabel: "Hủy buổi hẹn", cancelLabel: "Giữ lại", danger: true, icon: "x-circle"
      });
      if (!confirmed || !this.cancelPlan(id)) return;
      this.app.showToast("Đã hủy buổi hẹn", null, { label: "Hoàn tác", onClick: () => this.reopenPlan(id) });
    }

    reopenWithToast(id) {
      const result = this.reopenPlan(id);
      if (!result.ok) return;
      this.app.showToast("Đã mở lại buổi hẹn" + (result.pastDay ? " · Đã qua ngày hẹn, nhớ đánh dấu lại nhé" : ""));
    }

    async deletePlan(id) {
      this.closeDetail();
      const confirmed = await root.confirmSheet({
        title: "Xóa buổi hẹn này?", body: "Buổi hẹn sẽ bị xóa trên cả hai điện thoại.",
        confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"
      });
      if (!confirmed) return;
      const kept = this.deletePlanWithUndo(id);
      if (kept) this.app.showToast("Đã xóa", null, { label: "Hoàn tác", onClick: () => this.undoPlanDelete(id, kept) });
    }

    openPlanPlace(plan) {
      const link = resolvePlanPlace(plan, this.app.places);
      if (!link || link.deleted) return;
      const filter = link.place.visited ? "visited" : "unvisited";
      this.closeDetail();
      this.app.switchView("places", true, { placesFilter: filter });
      this.app.highlightPlaceInList(link.place.id, filter);
    }

    // ---------- done flow and Moment link ----------

    bindDoneSheet() {
      const modal = this.byId("date-done-modal");
      if (!modal) return;
      this.byId("date-done-ok").addEventListener("click", () => this.finishDone(false));
      this.byId("date-done-memory").addEventListener("click", () => this.finishDone(true));
      this.byId("cancel-date-done-btn").addEventListener("click", () => modal.close());
    }

    openDoneSheet(id) {
      const plan = this.plans.find((p) => p.id === id);
      if (!plan) return;
      this.closeDetail();
      this.doneId = id;
      this.byId("date-done-name").textContent = plan.title;
      this.byId("date-done-modal").showModal();
    }

    /** A rect snapshot of the card, so the burst still has an origin after the card leaves the list. */
    cardOrigin(id) {
      const card = this.doc.querySelector('#view-dates .date-card[data-id="' + this.doc.defaultView.CSS.escape(id) + '"]');
      if (!card || card.offsetParent === null) return null;
      const rect = card.getBoundingClientRect();
      return { getBoundingClientRect: () => rect };
    }

    finishDone(withMemory) {
      const id = this.doneId;
      this.byId("date-done-modal").close();
      if (!id) return;
      const origin = this.cardOrigin(id);
      if (!this.completePlan(id)) return;
      if (withMemory) {
        this.app.showToast("Đã đánh dấu xong");
        this.saveMemoryFor(id);
        return;
      }
      this.app.showToast("Đã đánh dấu xong", null, { label: "Hoàn tác", onClick: () => this.reopenPlan(id) });
      if (origin) this.app.celebrate({ reason: "save", origin: origin });
    }

    saveMemoryFor(id) {
      const prefill = this.momentPrefill(id);
      if (!prefill) return;
      this.closeDetail();
      this.app.openMemoryDialog({ prefill: prefill, onSaved: (memory) => this.linkMemory(id, memory.id) });
    }

    viewMemory(id) {
      const plan = this.plans.find((p) => p.id === id);
      const memory = plan ? resolvePlanMemory(plan, this.app.memories) : null;
      if (!memory) {
        this.refresh();
        this.refreshDetail();
        return;
      }
      this.closeDetail();
      this.app.openMemoryDetail(memory);
    }

    // ---------- home card ----------

    bindHomeCard() {
      const holder = this.byId("date-home-card");
      if (!holder) return;
      holder.addEventListener("click", (event) => {
        const row = event.target.closest("[data-id]");
        if (!row) return;
        this.route.datesTab = "upcoming";
        this.app.switchView("dates");
        this.openPlanDetail(row.dataset.id);
      });
      this.doc.defaultView.setInterval(() => this.renderHomeCard(), HOME_CARD_REFRESH_MS);
      this.renderHomeCard();
    }

    lock() {
      if (!this.doc) return;
      ["dates-panel-upcoming", "dates-panel-past", "ideas-list", "idea-category-chips", "idea-budget-chips"].forEach((id) => {
        const el = this.byId(id);
        if (el) el.innerHTML = "";
      });
      ["count-dates-upcoming", "count-dates-past"].forEach((id) => { this.byId(id).textContent = "0"; });
      this.byId("idea-count").textContent = "";
      ["idea-modal", "idea-pick-modal", "date-modal", "date-detail-modal", "date-done-modal"].forEach((id) => {
        const dialog = this.byId(id);
        if (dialog && dialog.open) dialog.close();
      });
      this.detailPlanId = "";
      this.doneId = "";
      this.renderHomeCard();
    }
  }

  root.DatesController = DatesController;
})(typeof window !== "undefined" ? window : this);
