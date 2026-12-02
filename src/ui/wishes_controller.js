/**
 * Ước mơ chung: the couple's wish list (#wishes). Owns the wishes (local-first, saved to the dates store before
 * anything else), the list view, the add/edit sheet, the card menu, done/reopen, counter and delete with undo.
 * Depends on: wishes.js, wish_templates.js, date_templates.js (placeOptionsHtml), route.js (buildHash),
 * sync_merge.js (applyDelta, findUnsyncedLocal), formatLocalDate, confirmSheet, actionMenu.
 */
(function (root) {
  "use strict";

  const TABS = ["open", "done"];
  const FAB_LABEL = "Thêm ước mơ";
  const UNDO_KEY_PREFIX = "wish:";
  const ID_RANDOM_RANGE = 1e6;
  const TOAST_FAIL = "Chưa lưu được. Thử lại nhé.";
  const TOAST_OFFLINE = "Đã lưu trên máy, sẽ đồng bộ khi có mạng.";
  const MISSING_PLACE_VALUE = "__missing__";
  const DEFAULT_NEW_KIND = "try";
  const KIND_ALL = "all";

  class WishesController {
    /** @param {{app: object, store?: object, now?: () => Date, random?: () => number, doc?: Document|null}} deps */
    constructor(deps) {
      this.app = deps.app;
      this.store = deps.store || null;
      this.now = deps.now || (() => new Date());
      this.random = deps.random || Math.random;
      this.doc = "doc" in deps ? deps.doc : (typeof document !== "undefined" ? document : null);
      this.route = { wishesTab: "open" };
      this.kind = KIND_ALL;
      this.wishes = [];
      this.wishesError = false;
      this.deletedIds = [];
      this.pendingDeleteIds = new Set();
      this.editingId = "";
      this.form = { storedPlaceId: "", storedPlaceName: "" };
      this.snapshot = "";
    }

    init() {
      this.load();
      if (this.doc) this.bindDom();
    }

    // ---------- storage and the sync seam ----------

    load() {
      if (!this.store) return;
      const loaded = this.store.loadWishes();
      this.wishes = loaded.items;
      this.wishesError = loaded.error;
      this.deletedIds = this.store.loadDeletedIds("wish");
      this.pendingDeleteIds = new Set();
    }

    todayIso() {
      return root.formatLocalDate(this.now());
    }

    newId(prefix) {
      return prefix + "-" + this.now().getTime() + "-" + Math.floor(this.random() * ID_RANDOM_RANGE).toString(36);
    }

    /** Queues the wish's payload in the app's outbox. Resolves at once when the app has no sync (sendToBackend). */
    queueRecord(record) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend(root.wishPayload(record));
    }

    queueDelete(id) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend({ type: "delete_wish", id: id });
    }

    // ---------- pulled data, confirmations, orphans ----------

    rememberDeletedIds(ids) {
      const fresh = ids.map(String).filter((id) => !this.deletedIds.includes(id));
      if (!fresh.length) return;
      this.deletedIds = this.deletedIds.concat(fresh);
      this.store.saveDeletedIds("wish", this.deletedIds);
    }

    deltaOptions() {
      return {
        pendingIds: typeof this.app.pendingIdsFor === "function" ? this.app.pendingIdsFor("wish") : [],
        tombstones: this.deletedIds.concat(Array.from(this.pendingDeleteIds))
      };
    }

    /** Applies the server's wish upserts and tombstones; pending and locally deleted wishes win. */
    mergePulled(data) {
      const serverDeleted = (data.deleted || {}).wishes || [];
      this.rememberDeletedIds(serverDeleted);
      const merged = root.applyDelta(this.wishes, { upserts: data.wishes || [], deletedIds: serverDeleted }, this.deltaOptions());
      if (!merged.changed || !this.store.saveWishes(merged.items)) return;
      this.wishes = merged.items;
      this.refresh();
    }

    markSynced(id) {
      const target = this.wishes.find((w) => w.id === id);
      if (!target || !("syncState" in target)) return;
      const record = Object.assign({}, target);
      delete record.syncState;
      const next = this.wishes.map((w) => (w === target ? record : w));
      if (!this.store.saveWishes(next)) return;
      this.wishes = next;
      this.refresh();
    }

    /** Payloads of pending wishes whose outbox entry was lost (e.g. made before sync existed). */
    orphanPendingPayloads(queuedKeys) {
      return this.wishes
        .filter((w) => w.syncState === "pending" && !queuedKeys.has(UNDO_KEY_PREFIX + w.id))
        .map(root.wishPayload);
    }

    /** After a full pull: payloads of local wishes the server has never seen. */
    unsyncedPayloads(data) {
      const serverDeleted = (data.deleted || {}).wishes || [];
      return root.findUnsyncedLocal(this.wishes, data.wishes || [], serverDeleted, this.deltaOptions())
        .map(root.wishPayload);
    }

    commitWishes(next, changed) {
      if (!this.store.saveWishes(next)) return false;
      this.wishes = next;
      if (changed) this.queueRecord(changed);
      this.refresh();
      return true;
    }

    updateWishRecord(id, change) {
      const before = this.wishes.find((w) => w.id === id);
      if (!before) return false;
      const after = change(this.wishes).find((w) => w.id === id);
      if (!after || JSON.stringify(after) === JSON.stringify(before)) return false;
      const record = Object.assign({}, after, { syncState: "pending" });
      return this.commitWishes(this.wishes.map((w) => (w.id === id ? record : w)), record);
    }

    saveWishFields(fields, editingId) {
      const missing = root.missingWishFields(fields);
      if (missing.length) return { record: null, missing: missing };
      const now = this.now().getTime();
      const found = editingId ? this.wishes.find((w) => w.id === editingId) : null;
      if (editingId && !found) return { record: null, missing: [] };
      const base = found
        ? root.updateWish(this.wishes, editingId, fields, now).find((w) => w.id === editingId)
        : root.createWish(fields, { id: this.newId("wish"), now: now });
      const record = Object.assign({}, base, { syncState: "pending" });
      const next = found ? this.wishes.map((w) => (w.id === editingId ? record : w)) : this.wishes.concat([record]);
      return { record: this.commitWishes(next, record) ? record : null, missing: [] };
    }

    markDone(id) {
      const now = this.now().getTime();
      return this.updateWishRecord(id, (list) => root.setWishDone(list, id, this.todayIso(), now));
    }

    reopen(id) {
      const now = this.now().getTime();
      return this.updateWishRecord(id, (list) => root.reopenWish(list, id, now));
    }

    stepProgress(id, delta) {
      const now = this.now().getTime();
      return this.updateWishRecord(id, (list) => root.stepWishProgress(list, id, delta, now));
    }

    removeWishLocally(id) {
      const kept = this.wishes.find((w) => w.id === id);
      if (!kept) return null;
      const next = root.removeWish(this.wishes, id);
      if (!this.store.saveWishes(next)) return null;
      this.wishes = next;
      this.pendingDeleteIds.add(id);
      this.refresh();
      return kept;
    }

    deleteWishWithUndo(id) {
      const kept = this.removeWishLocally(id);
      if (kept) this.app.undo.schedule(UNDO_KEY_PREFIX + id, () => this.commitWishDelete(id));
      return kept;
    }

    commitWishDelete(id) {
      this.pendingDeleteIds.delete(id);
      if (this.wishes.some((w) => w.id === id)) {
        const next = root.removeWish(this.wishes, id);
        if (this.store.saveWishes(next)) this.wishes = next;
      }
      if (!this.deletedIds.includes(id)) {
        this.deletedIds.push(id);
        this.store.saveDeletedIds("wish", this.deletedIds);
      }
      this.queueDelete(id);
      this.refresh();
    }

    undoWishDelete(id, kept) {
      if (!this.app.undo.cancel(UNDO_KEY_PREFIX + id)) return false;
      this.pendingDeleteIds.delete(id);
      if (!this.wishes.some((w) => w.id === id)) this.commitWishes(this.wishes.concat([kept]));
      return true;
    }

    // ---------- route, filters and view data ----------

    setRoute(route) {
      if (route && TABS.includes(route.wishesTab)) this.route.wishesTab = route.wishesTab;
    }

    routeState() {
      return { wishesTab: this.route.wishesTab };
    }

    isVisible() {
      return Boolean(this.doc && this.app.currentView === "wishes");
    }

    selectTab(tab) {
      if (!TABS.includes(tab)) return;
      this.route.wishesTab = tab;
      this.syncTabUi();
      this.render();
      if (!this.isVisible()) return;
      this.doc.defaultView.history.replaceState({ view: "wishes" }, "", root.buildHash({ view: "wishes", wishesTab: tab }));
    }

    chooseKind(kind) {
      this.kind = root.WISH_KINDS.some((k) => k.id === kind) ? kind : KIND_ALL;
      this.render();
    }

    placeInfo(wish) {
      const link = root.resolveWishPlace(wish, this.app.places || []);
      return link ? { name: link.name, deleted: link.deleted } : null;
    }

    listView() {
      const split = root.splitWishes(this.wishes);
      const segment = this.route.wishesTab === "done" ? split.done : split.open;
      const visible = root.filterWishes(segment, this.kind);
      let emptyKind = "";
      if (!visible.length) emptyKind = segment.length ? "filter" : this.route.wishesTab;
      return { open: split.open, done: split.done, visible: visible, summary: root.wishSummary(this.wishes), emptyKind: emptyKind };
    }

    revealWish(record) {
      this.route.wishesTab = record.status === "done" ? "done" : "open";
      if (this.kind !== KIND_ALL && this.kind !== record.kind) this.kind = KIND_ALL;
    }

    fabAction() {
      return { label: FAB_LABEL, run: () => this.openWishSheet() };
    }

    menuItems(id) {
      const wish = this.wishes.find((w) => w.id === id);
      if (!wish) return [];
      const items = {
        edit: { label: "Sửa", icon: "edit", onSelect: () => this.openWishSheet({ edit: wish }) },
        unstep: { label: "Bớt 1 lần", onSelect: () => this.stepProgress(id, -1) },
        reopen: { label: "Mở lại", icon: "sparkle", onSelect: () => this.reopenWithToast(id) },
        delete: { label: "Xóa", icon: "trash", danger: true, onSelect: () => this.deleteWish(id) }
      };
      if (this.app.dates) items.plan = { label: "Lên kế hoạch hẹn", icon: "calendar", onSelect: () => this.planFromWish(id) };
      return root.wishMenuActions(wish).filter((name) => items[name]).map((name) => items[name]);
    }

    // ---------- links: Moment and plan ----------

    linkMemory(id, memoryId) {
      const now = this.now().getTime();
      return this.updateWishRecord(id, (list) => root.linkWishMemory(list, id, memoryId, now));
    }

    linkedMemoryId(wish) {
      return root.resolveWishMemory(wish, this.app.memories || []) ? wish.memoryId : "";
    }

    memoryPrefill(id) {
      const wish = this.wishes.find((w) => w.id === id);
      return wish ? root.momentPrefillFromWish(wish, this.app.places || [], this.todayIso()) : null;
    }

    saveMemoryFor(id) {
      const prefill = this.memoryPrefill(id);
      if (!prefill) return;
      this.app.openMemoryDialog({ prefill: prefill, onSaved: (memory) => this.linkMemory(id, memory.id) });
    }

    viewMemory(id) {
      const wish = this.wishes.find((w) => w.id === id);
      const memory = wish ? root.resolveWishMemory(wish, this.app.memories || []) : null;
      if (memory) this.app.openMemoryDetail(memory);
      else this.refresh();
    }

    completeWish(id, withMemory) {
      if (!this.markDone(id)) return false;
      if (withMemory) this.saveMemoryFor(id);
      return true;
    }

    linkPlan(id, planId) {
      const now = this.now().getTime();
      return this.updateWishRecord(id, (list) => root.linkWishPlan(list, id, planId, now));
    }

    linkedPlan(wish) {
      return root.resolveWishPlan(wish, this.app.dates ? this.app.dates.plans : []);
    }

    planFromWish(id) {
      const wish = this.wishes.find((w) => w.id === id);
      if (!wish || !this.app.dates) return;
      this.app.dates.openPlanSheet({
        prefill: root.planPrefillFromWish(wish, this.app.places || []),
        onSaved: (plan) => this.linkPlan(id, plan.id)
      });
    }

    openLinkedPlan(id) {
      const wish = this.wishes.find((w) => w.id === id);
      const plan = wish ? this.linkedPlan(wish) : null;
      if (plan) this.app.dates.openPlanDetail(plan.id);
    }

    formDefaults(opts) {
      const options = opts || {};
      const places = this.app.places || [];
      const livePlace = (placeId) => (places.some((p) => String(p.id) === String(placeId)) ? String(placeId) : "");
      const edit = options.edit;
      if (edit) {
        const placeId = livePlace(edit.placeId);
        return { title: edit.title, kind: edit.kind, target: edit.target ? String(edit.target) : "", placeId: placeId,
          placeName: edit.placeName, note: edit.note, missingName: edit.placeId && !placeId ? edit.placeName : "" };
      }
      const prefill = options.prefill;
      if (prefill) {
        return { title: prefill.title, kind: prefill.kind || DEFAULT_NEW_KIND, target: "", placeId: livePlace(prefill.placeId),
          placeName: prefill.placeName || "", note: "", missingName: "" };
      }
      const kind = root.WISH_KINDS.some((k) => k.id === this.kind) ? this.kind : DEFAULT_NEW_KIND;
      return { title: "", kind: kind, target: "", placeId: "", placeName: "", note: "", missingName: "" };
    }

    // ---------- actions with toasts ----------

    markDoneWithToast(id) {
      if (!this.markDone(id)) return;
      this.app.showToast("Đã làm được một ước mơ", null, { label: "Hoàn tác", onClick: () => this.reopen(id) });
    }

    reopenWithToast(id) {
      if (this.reopen(id)) this.app.showToast("Đã mở lại ước mơ");
    }

    async deleteWish(id) {
      const confirmed = await root.confirmSheet({
        title: "Xóa ước mơ này?", body: "Ước mơ sẽ bị xóa trên cả hai điện thoại.",
        confirmLabel: "Xóa", cancelLabel: "Giữ lại", danger: true, icon: "trash"
      });
      if (!confirmed) return;
      const kept = this.deleteWishWithUndo(id);
      if (kept) this.app.showToast("Đã xóa", null, { label: "Hoàn tác", onClick: () => this.undoWishDelete(id, kept) });
    }

    // ---------- DOM ----------

    byId(id) {
      return this.doc.getElementById(id);
    }

    show() {
      this.syncTabUi();
      this.render();
    }

    refresh() {
      if (this.isVisible()) this.render();
    }

    syncTabUi() {
      if (!this.doc) return;
      this.doc.querySelectorAll("[data-wishes-tab]").forEach((tab) => {
        const selected = tab.dataset.wishesTab === this.route.wishesTab;
        tab.setAttribute("aria-selected", String(selected));
        tab.setAttribute("tabindex", selected ? "0" : "-1");
      });
    }

    setText(id, text) {
      const el = this.byId(id);
      if (el) el.textContent = text;
    }

    render() {
      if (!this.doc) return;
      if (!this.app.isAuthenticated) { this.lock(); return; }
      const view = this.listView();
      this.setText("count-wishes-open", String(view.open.length));
      this.setText("count-wishes-done", String(view.done.length));
      const empty = view.summary.total === 0;
      const summary = this.byId("wish-summary");
      if (summary) { summary.innerHTML = root.wishSummaryHtml(view.summary); summary.hidden = empty; }
      const chips = this.byId("wish-kind-chips");
      if (chips) { chips.innerHTML = root.wishKindChipsHtml(this.kind); chips.hidden = empty; }
      const list = this.byId("wishes-list");
      if (list) list.innerHTML = this.listHtml(view);
      this.syncTabUi();
    }

    listHtml(view) {
      if (this.wishesError) return root.wishesErrorHtml();
      if (view.emptyKind) return root.wishesEmptyHtml(view.emptyKind);
      return view.visible.map((w) => root.wishCardHtml(w, this.cardOpts(w))).join("");
    }

    cardOpts(wish) {
      const plan = this.linkedPlan(wish);
      return { place: this.placeInfo(wish), memoryId: this.linkedMemoryId(wish), plan: plan ? { date: plan.date, status: plan.status } : null };
    }

    lock() {
      if (!this.doc) return;
      ["wishes-list", "wish-kind-chips"].forEach((id) => {
        const el = this.byId(id);
        if (el) el.innerHTML = "";
      });
      const summary = this.byId("wish-summary");
      if (summary) { summary.innerHTML = ""; summary.hidden = true; }
      this.setText("count-wishes-open", "0");
      this.setText("count-wishes-done", "0");
      ["wish-modal", "wish-done-modal"].forEach((id) => {
        const modal = this.byId(id);
        if (modal && modal.open) modal.close();
      });
    }

    bindDom() {
      const view = this.byId("view-wishes");
      if (view) view.addEventListener("click", (event) => this.onClick(event));
      const open = this.byId("open-wishes-btn");
      if (open) open.addEventListener("click", () => this.app.switchView("wishes"));
      this.bindWishSheet();
      this.bindDoneSheet();
    }

    onClick(event) {
      const target = event.target;
      const tab = target.closest("[data-wishes-tab]");
      if (tab) return this.selectTab(tab.dataset.wishesTab);
      const kind = target.closest("[data-wish-kind]");
      if (kind) return this.chooseKind(kind.dataset.wishKind);
      if (target.closest("#wishes-back-btn")) return this.app.switchView("dates");
      const el = target.closest("[data-action]");
      if (!el) return undefined;
      const owner = el.closest("[data-id]");
      return this.runAction(el.dataset.action, owner ? owner.dataset.id : "", el);
    }

    runAction(action, id, anchor) {
      const handlers = {
        "wish-add": () => this.openWishSheet(),
        "wish-retry": () => { this.load(); this.render(); },
        "wish-reset-kind": () => this.chooseKind(KIND_ALL),
        "wish-menu": () => root.actionMenu.open({ anchor: anchor, items: this.menuItems(id) }),
        "wish-step": () => this.stepProgress(id, 1),
        "wish-done": () => this.openDoneSheet(id),
        "wish-view-memory": () => this.viewMemory(id),
        "wish-save-memory": () => this.saveMemoryFor(id),
        "wish-open-plan": () => this.openLinkedPlan(id)
      };
      if (handlers[action]) handlers[action]();
      return undefined;
    }

    // ---------- done sheet ----------

    bindDoneSheet() {
      const modal = this.byId("wish-done-modal");
      if (!modal) return;
      this.byId("wish-done-ok").addEventListener("click", () => this.finishDone(false));
      this.byId("wish-done-memory").addEventListener("click", () => this.finishDone(true));
      this.byId("cancel-wish-done-btn").addEventListener("click", () => modal.close());
    }

    openDoneSheet(id) {
      const wish = this.wishes.find((w) => w.id === id);
      if (!wish) return;
      this.doneId = id;
      this.byId("wish-done-name").textContent = wish.title;
      this.byId("wish-done-modal").showModal();
    }

    /** A rect snapshot of the card, so the burst still has an origin after the card leaves the list. */
    cardOrigin(id) {
      const card = this.doc.querySelector('#view-wishes .wish-card[data-id="' + this.doc.defaultView.CSS.escape(id) + '"]');
      if (!card || card.offsetParent === null) return null;
      const rect = card.getBoundingClientRect();
      return { getBoundingClientRect: () => rect };
    }

    finishDone(withMemory) {
      const id = this.doneId;
      this.byId("wish-done-modal").close();
      if (!id) return;
      const origin = this.cardOrigin(id);
      if (withMemory) {
        if (this.completeWish(id, true)) this.app.showToast("Đã làm được một ước mơ");
        return;
      }
      if (!this.markDone(id)) return;
      this.app.showToast("Đã làm được một ước mơ", null, { label: "Hoàn tác", onClick: () => this.reopen(id) });
      if (origin) this.app.celebrate({ reason: "save", origin: origin });
    }

    // ---------- wish sheet ----------

    wishFormFields() {
      const select = this.byId("wish-place-select").value;
      const place = (this.app.places || []).find((p) => String(p.id) === select);
      let placeId = place ? String(place.id) : "";
      let placeName = place ? place.name : "";
      if (select === MISSING_PLACE_VALUE) {
        placeId = this.form.storedPlaceId;
        placeName = this.form.storedPlaceName;
      }
      return {
        title: this.byId("wish-title-input").value,
        kind: this.byId("wish-kind-select").value,
        target: this.byId("wish-target-input").value,
        placeId: placeId,
        placeName: placeName,
        note: this.byId("wish-note-input").value
      };
    }

    fillWishForm(d, edit) {
      this.byId("wish-title-input").value = d.title;
      this.byId("wish-kind-select").innerHTML = root.wishKindOptionsHtml(d.kind);
      this.byId("wish-target-input").value = d.target;
      this.byId("wish-place-select").innerHTML = root.placeOptionsHtml(this.app.places || [], d.placeId, d.missingName);
      this.byId("wish-note-input").value = d.note;
      this.form = { storedPlaceId: edit ? edit.placeId : "", storedPlaceName: edit ? edit.placeName : "" };
      this.byId("wish-title-error").hidden = true;
    }

    /** @param {{edit?: object, prefill?: object}} [opts] */
    openWishSheet(opts) {
      if (!this.doc || !this.app.isAuthenticated) return;
      const options = opts || {};
      const edit = options.edit || null;
      this.editingId = edit ? edit.id : "";
      this.byId("wish-modal-title").textContent = edit ? "Sửa ước mơ" : "Ước mơ mới";
      this.fillWishForm(this.formDefaults(options), edit);
      this.snapshot = JSON.stringify(this.wishFormFields());
      this.byId("wish-modal").showModal();
      this.byId("wish-title-input").focus();
    }

    bindWishSheet() {
      const modal = this.byId("wish-modal");
      if (!modal) return;
      modal.beforeClose = () => this.confirmDiscard();
      this.byId("close-wish-modal-btn").addEventListener("click", () => this.doc.defaultView.appShell.requestClose(modal));
      modal.addEventListener("close", () => { this.editingId = ""; });
      this.byId("wish-form").addEventListener("submit", (event) => {
        event.preventDefault();
        this.submitWishForm();
      });
    }

    async confirmDiscard() {
      if (JSON.stringify(this.wishFormFields()) === this.snapshot) return true;
      return root.confirmSheet({ title: "Bỏ nội dung đang nhập?", confirmLabel: "Bỏ", cancelLabel: "Viết tiếp", danger: true });
    }

    setSaving(saving) {
      const button = this.byId("save-wish-btn");
      button.setAttribute("aria-busy", String(saving));
      button.disabled = saving;
      button.textContent = saving ? "Đang lưu…" : "Lưu ước mơ";
    }

    submitWishForm() {
      const fields = this.wishFormFields();
      const missing = root.missingWishFields(fields);
      this.byId("wish-title-error").hidden = !missing.includes("title");
      if (missing.length) { this.byId("wish-title-input").focus(); return; }
      const isNew = !this.editingId;
      this.setSaving(true);
      let result;
      try {
        result = this.saveWishFields(fields, this.editingId);
      } finally {
        this.setSaving(false);
      }
      if (!result.record) { this.app.showToast(TOAST_FAIL); return; }
      this.byId("wish-modal").close();
      this.showSavedToast();
      if (isNew) this.revealSaved(result.record);
    }

    showSavedToast() {
      if (this.doc.defaultView.navigator.onLine === false) { this.app.showToast(TOAST_OFFLINE); return; }
      const action = this.app.currentView !== "wishes" ? { label: "Xem", onClick: () => this.app.switchView("wishes") } : null;
      this.app.showToast("Đã lưu ước mơ", null, action);
    }

    revealSaved(record) {
      this.revealWish(record);
      if (!this.isVisible()) return;
      this.syncTabUi();
      this.doc.defaultView.history.replaceState({ view: "wishes" }, "", root.buildHash({ view: "wishes", wishesTab: this.route.wishesTab }));
      this.render();
      const card = this.doc.querySelector('#wishes-list [data-id="' + record.id + '"]');
      if (card && card.scrollIntoView) card.scrollIntoView({ block: "center" });
    }
  }

  root.WishesController = WishesController;
})(typeof window !== "undefined" ? window : this);
