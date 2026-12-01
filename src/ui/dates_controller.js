/**
 * Hẹn hò screens: segments, ideas bank, idea sheet, random pick. Local-first: every change is saved to the
 * dates store first, then queued (the sync seam, implemented later). Non-DOM methods work with doc: null.
 * Depends on: date_ideas.js, date_ideas_seed.js, date_templates.js, route.js, confirmSheet, actionMenu, icon.
 */
(function (root) {
  "use strict";

  const TOAST_FAIL = "Chưa lưu được. Thử lại nhé.";
  const TOAST_OFFLINE = "Đã lưu trên máy, sẽ đồng bộ khi có mạng.";
  const UNDO_KEY_PREFIX = "date_idea:";
  const ID_RANDOM_RANGE = 1e6;
  const DEFAULT_IDEA_CATEGORY = "an-uong";
  const DATES_TABS = ["upcoming", "ideas", "past"];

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
      if (this.route.datesTab === "ideas") return { label: "Thêm ý tưởng", run: () => this.openIdeaSheet() };
      return null;
    }

    // ---------- persistence and the sync seam ----------

    newId(prefix) {
      return prefix + "-" + this.now().getTime() + "-" + Math.floor(this.random() * ID_RANDOM_RANGE).toString(36);
    }

    /** Sync seam: filled in by the sync milestone. Resolves at once until then. */
    queueRecord(kind, record) {
      return Promise.resolve();
    }

    queueDelete(kind, id) {
      return Promise.resolve();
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

    // ---------- rendering ----------

    refresh() {
      if (!this.doc) return;
      if (this.app.currentView === "dates") this.render();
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
      const error = this.plansError ? datesErrorHtml("plans") : null;
      this.panelsHtml("upcoming", error || plansEmptyHtml("upcoming"));
      this.panelsHtml("past", error || plansEmptyHtml("past"));
      this.byId("count-dates-upcoming").textContent = "0";
      this.byId("count-dates-past").textContent = "0";
      this.renderIdeas();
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
        "show-ideas": () => this.selectTab("ideas")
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

    lock() {
      if (!this.doc) return;
      ["dates-panel-upcoming", "dates-panel-past", "ideas-list", "idea-category-chips", "idea-budget-chips"].forEach((id) => {
        const el = this.byId(id);
        if (el) el.innerHTML = "";
      });
      ["count-dates-upcoming", "count-dates-past"].forEach((id) => { this.byId(id).textContent = "0"; });
      this.byId("idea-count").textContent = "";
      ["idea-modal", "idea-pick-modal"].forEach((id) => {
        const dialog = this.byId(id);
        if (dialog && dialog.open) dialog.close();
      });
    }
  }

  root.DatesController = DatesController;
})(typeof window !== "undefined" ? window : this);
