/**
 * Hỏi nhau: the couple's daily question (#questions). Owns the answers (local-first, saved to the dates store),
 * the per-phone "who am I" choice, the answer forms with the hand-over flow, the history and the view.
 * The partner's answer is never rendered before one's own answer for that day is saved on this phone.
 * Depends on: question_seed.js, couple_questions.js, question_templates.js, dates_store.js, sync_merge.js, route.js (buildHash),
 * formatLocalDate, formatWeekdayShort, formatDayMonth, formatDateVi.
 */
(function (root) {
  "use strict";

  const TABS = ["today", "games", "history"];
  const DEFAULT_NAMES = { one: "Người 1", two: "Người 2" };
  const TOAST_FAIL = "Chưa lưu được. Thử lại nhé.";
  const TOAST_OFFLINE = "Đã lưu trên máy, sẽ đồng bộ khi có mạng.";
  const TOAST_SAVED = "Đã lưu câu trả lời";
  const DAILY_INPUT_ID = "q-daily-input";
  const OUTBOX_KEY_PREFIX = "answer:";
  const HOME_CARD_REFRESH_MS = 60000;
  const HOME_LINES = {
    choose: "Chọn tên của bạn để trả lời", none: "Hai đứa chưa ai trả lời", reveal: "Hai đứa đã trả lời · Xem nhé"
  };

  class QuestionsController {
    /** @param {{app: object, store?: object, now?: () => Date, random?: () => number, doc?: Document|null}} deps */
    constructor(deps) {
      this.app = deps.app;
      this.store = deps.store || root.createDatesStore(null);
      this.now = deps.now || (() => new Date());
      this.random = deps.random || Math.random;
      this.doc = "doc" in deps ? deps.doc : (typeof document !== "undefined" ? document : null);
      this.route = { questionsTab: "today" };
      this.me = "";
      this.answers = [];
      this.answersError = false;
      this.forms = { daily: null, pick: null };
      this.formsDay = "";
      this.card = null;
      this.recent = { truth: [], dare: [] };
    }

    init() {
      this.load();
      if (this.doc) this.bindDom();
    }

    // ---------- storage and the sync seam ----------

    load() {
      const loaded = this.store.loadAnswers();
      this.answers = loaded.items;
      this.answersError = loaded.error;
      this.me = this.store.loadQuestionMe();
      this.resetForms();
    }

    todayIso() {
      return root.formatLocalDate(this.now());
    }

    /** Forms, and the today panel on screen, belong to the local day they were made for (BUG-01). */
    resetForms() {
      this.forms = { daily: null, pick: null };
      this.formsDay = "";
    }

    formsStale() {
      return this.formsDay !== "" && this.formsDay !== this.todayIso();
    }

    /** Forgets forms and the on-screen day when the local day has changed since they were made. */
    dropStaleForms() {
      if (this.formsStale()) this.resetForms();
    }

    /** Queues the answer's payload in the app's outbox. Resolves at once when the app has no sync (sendToBackend). */
    queueRecord(record) {
      if (typeof this.app.sendToBackend !== "function") return Promise.resolve();
      return this.app.sendToBackend(root.answerPayload(record));
    }

    // ---------- pulled data, confirmations, orphans ----------

    deltaOptions() {
      return {
        pendingIds: typeof this.app.pendingIdsFor === "function" ? this.app.pendingIdsFor("answer") : [],
        tombstones: []
      };
    }

    /** Applies the server's answer upserts and tombstones; answers pending in the outbox keep the local text. */
    mergePulled(data) {
      const serverDeleted = (data.deleted || {}).answers || [];
      const merged = root.applyDelta(this.answers, { upserts: data.answers || [], deletedIds: serverDeleted }, this.deltaOptions());
      if (!merged.changed || !this.store.saveAnswers(merged.items)) return;
      this.answers = merged.items;
      this.refresh();
    }

    markSynced(id) {
      const target = this.answers.find((a) => a.id === id);
      if (!target || !("syncState" in target)) return;
      const record = Object.assign({}, target);
      delete record.syncState;
      const next = this.answers.map((a) => (a === target ? record : a));
      if (!this.store.saveAnswers(next)) return;
      this.answers = next;
      this.refresh();
    }

    /** Payloads of pending answers whose outbox entry was lost (e.g. made before sync existed). */
    orphanPendingPayloads(queuedKeys) {
      return this.answers
        .filter((a) => a.syncState === "pending" && !queuedKeys.has(OUTBOX_KEY_PREFIX + a.id))
        .map(root.answerPayload);
    }

    /** After a full pull: payloads of local answers the server has never seen. */
    unsyncedPayloads(data) {
      const serverDeleted = (data.deleted || {}).answers || [];
      return root.findUnsyncedLocal(this.answers, data.answers || [], serverDeleted, this.deltaOptions())
        .map(root.answerPayload);
    }

    // ---------- who is on this phone ----------

    names() {
      const clean = (value, fallback) => String(value === undefined || value === null ? "" : value).trim() || fallback;
      const config = this.app.config || {};
      return { one: clean(config.partnerOne, DEFAULT_NAMES.one), two: clean(config.partnerTwo, DEFAULT_NAMES.two) };
    }

    nameOf(who) {
      return this.names()[root.normalizeWho(who)] || "";
    }

    chooseMe(who) {
      const person = root.normalizeWho(who);
      if (person === "" || !this.store.saveQuestionMe(person)) return false;
      this.me = person;
      this.resetForms();
      this.refresh();
      return true;
    }

    clearMe() {
      if (!this.store.saveQuestionMe("")) return false;
      this.me = "";
      this.resetForms();
      this.refresh();
      return true;
    }

    // ---------- today's cards ----------

    itemsFor(deck) {
      if (deck === "daily") return root.DAILY_QUESTIONS;
      return deck === "pick" ? root.PICK_QUESTIONS : [];
    }

    dayState(deck) {
      const day = this.todayIso();
      const question = root.questionForDay(this.itemsFor(deck), this.answers, deck, day);
      const pair = root.answersForDay(this.answers, deck, day);
      return { day: day, question: question, pair: pair, state: root.answerState(pair, this.me, day, day) };
    }

    /** The form of a deck, but only while it can still be used (D15): answers lock once both exist. */
    usableForm(deck, pair, day) {
      const form = this.forms[deck];
      if (!form || this.formsStale() || !root.canAnswer(pair, day, day)) return null;
      if (form.for === "them" && pair[root.otherWho(this.me)]) return null;
      return { for: form.for, draft: form.draft };
    }

    cardView(deck) {
      const info = this.dayState(deck);
      if (info.state.mode === "choose" || !info.question) return null;
      return {
        dayLabel: root.formatWeekdayShort(info.day) + " " + root.formatDayMonth(info.day),
        question: info.question,
        mode: info.state.mode,
        names: { me: this.nameOf(this.me), them: this.nameOf(root.otherWho(this.me)) },
        mine: info.state.mine,
        theirs: info.state.theirs,
        form: this.usableForm(deck, info.pair, info.day)
      };
    }

    /** While a hand-over form is open, only cards with a hand-over form are shown (D14). */
    todayCards() {
      if (this.me === "") return [];
      const cards = root.QUESTION_DECKS
        .map((deck) => ({ deck: deck, vm: this.cardView(deck) }))
        .filter((card) => card.vm !== null);
      const handOver = cards.filter((card) => card.vm.form && card.vm.form.for === "them");
      return handOver.length ? handOver : cards;
    }

    handOverOpen() {
      return this.todayCards().some((card) => Boolean(card.vm.form) && card.vm.form.for === "them");
    }

    todayPanelHtml() {
      if (this.answersError) return root.questionsErrorHtml();
      if (this.me === "") return root.questionChooseHtml(this.names());
      return this.todayCards().map((card) => (card.deck === "pick" ? root.pickQuestionCardHtml(card.vm) : root.dailyQuestionCardHtml(card.vm))).join("");
    }

    // ---------- forms and answers ----------

    openForm(deck, forWhom) {
      if (this.me === "") return false;
      this.dropStaleForms();
      const info = this.dayState(deck);
      if (!info.question || !root.canAnswer(info.pair, info.day, info.day)) return false;
      if (forWhom === "them") {
        if (info.pair[root.otherWho(this.me)]) return false;
        this.forms[deck] = { for: "them", draft: "" };
      } else {
        const own = info.pair[this.me];
        this.forms[deck] = { for: "me", draft: own ? (own.text || own.choice || "") : "" };
      }
      this.formsDay = info.day;
      this.refresh();
      return true;
    }

    cancelForm(deck) {
      this.forms[deck] = null;
      this.refresh();
    }

    setDraft(deck, value) {
      const view = this.cardView(deck);
      const forWhom = view && view.form ? view.form.for : "me";
      this.forms[deck] = { for: forWhom, draft: String(value) };
      if (this.formsDay === "") this.formsDay = this.todayIso();
    }

    answerClosed(info, forWhom) {
      if (this.me === "" || !info.question || !root.canAnswer(info.pair, info.day, info.day)) return true;
      return forWhom === "them" && Boolean(info.pair[root.otherWho(this.me)]);
    }

    /** After a hand-over save, the next deck that still waits for the partner opens its hand-over form (D14). */
    chainHandOver(deck) {
      root.QUESTION_DECKS.filter((other) => other !== deck).forEach((other) => {
        const info = this.dayState(other);
        if (info.question && info.state.mode === "wait") {
          this.forms[other] = { for: "them", draft: "" };
          this.formsDay = info.day;
        }
      });
    }

    /** @returns {{record: object|null, error: "" | "closed" | "missing" | "save"}} */
    submitAnswer(deck, forWhom, value) {
      if (this.formsStale()) {
        this.resetForms();
        return { record: null, error: "closed" };
      }
      const info = this.dayState(deck);
      if (this.answerClosed(info, forWhom)) {
        this.forms[deck] = null;
        return { record: null, error: "closed" };
      }
      const who = forWhom === "them" ? root.otherWho(this.me) : this.me;
      let saved;
      try {
        saved = root.saveAnswer(this.answers, { deck: deck, day: info.day, questionId: info.question.id, who: who, text: value, choice: value },
          this.now().getTime());
      } catch (err) {
        if (String(err.message).indexOf("missing") === 0) return { record: null, error: "missing" };
        throw err;
      }
      const record = Object.assign({}, saved.record, { syncState: "pending" });
      const next = saved.answers.map((a) => (a.id === record.id ? record : a));
      if (!this.store.saveAnswers(next)) return { record: null, error: "save" };
      this.answers = next;
      this.forms[deck] = null;
      if (forWhom === "them") this.chainHandOver(deck);
      this.queueRecord(record);
      this.refresh();
      return { record: record, error: "" };
    }

    // ---------- history and route ----------

    historyView() {
      return root.historyDays(this.answers, this.todayIso()).map((entry) => ({
        day: entry.day,
        dayLabel: root.formatWeekdayShort(entry.day) + " " + root.formatDateVi(entry.day),
        daily: this.historyDeck("daily", entry),
        pick: this.historyDeck("pick", entry)
      }));
    }

    /** One deck of a history day: null when nobody answered it, else the question and both answers. */
    historyDeck(deck, entry) {
      const pair = entry[deck];
      if (!pair.one && !pair.two) return null;
      return { question: root.questionForDay(this.itemsFor(deck), this.answers, deck, entry.day), one: pair.one, two: pair.two };
    }

    /** Deals one game card; a card never repeats one of the last IDEA_RECENT_WINDOW cards of the same kind. */
    drawCard(kind) {
      if (kind !== "truth" && kind !== "dare") return null;
      const deck = kind === "truth" ? root.TRUTH_CARDS : root.DARE_CARDS;
      const picked = root.pickRandomIdea(deck, this.recent[kind], this.random);
      if (!picked) return null;
      this.recent[kind] = root.rememberShownIdea(this.recent[kind], picked.id);
      this.card = { kind: kind, id: picked.id, text: picked.text };
      this.refresh();
      return this.card;
    }

    setRoute(route) {
      if (route && TABS.includes(route.questionsTab)) this.route.questionsTab = route.questionsTab;
    }

    routeState() {
      return { questionsTab: this.route.questionsTab };
    }

    isVisible() {
      return Boolean(this.doc && this.app.currentView === "questions");
    }

    selectTab(tab) {
      if (!TABS.includes(tab)) return;
      this.route.questionsTab = tab;
      this.syncTabUi();
      this.render();
      if (!this.isVisible()) return;
      this.doc.defaultView.history.replaceState({ view: "questions" }, "", root.buildHash({ view: "questions", questionsTab: tab }));
    }

    // ---------- DOM ----------

    byId(id) {
      return this.doc.getElementById(id);
    }

    setText(id, text) {
      const el = this.byId(id);
      if (el) el.textContent = text;
    }

    show() {
      this.syncTabUi();
      this.render();
    }

    refresh() {
      this.renderHomeCard();
      if (this.isVisible()) this.render();
    }

    syncTabUi() {
      if (!this.doc) return;
      this.doc.querySelectorAll("[data-questions-tab]").forEach((tab) => {
        const selected = tab.dataset.questionsTab === this.route.questionsTab;
        tab.setAttribute("aria-selected", String(selected));
        tab.setAttribute("tabindex", selected ? "0" : "-1");
      });
    }

    historyHtml() {
      if (this.answersError) return root.questionsErrorHtml();
      const entries = this.historyView();
      if (!entries.length) return root.questionsHistoryEmptyHtml();
      const summary = root.questionSummaryHtml(root.historySummary(root.historyDays(this.answers, this.todayIso())));
      return summary + entries.map((entry) => root.questionHistoryCardHtml(entry, this.names())).join("");
    }

    renderMeLine() {
      const line = this.byId("questions-me");
      if (!line) return;
      line.innerHTML = this.me ? root.questionMeLineHtml(this.nameOf(this.me)) : "";
      line.hidden = !this.me;
    }

    renderPanels() {
      const today = this.byId("questions-panel-today");
      const history = this.byId("questions-panel-history");
      this.dropStaleForms();
      if (today) {
        today.innerHTML = this.todayPanelHtml();
        if (this.formsDay === "") this.formsDay = this.todayIso();
        today.hidden = this.route.questionsTab !== "today";
      }
      const games = this.byId("questions-panel-games");
      if (games) { games.innerHTML = root.questionGameHtml({ card: this.card }); games.hidden = this.route.questionsTab !== "games"; }
      if (history) { history.innerHTML = this.historyHtml(); history.hidden = this.route.questionsTab !== "history"; }
    }

    render() {
      if (!this.doc) return;
      if (!this.app.isAuthenticated) { this.lock(); return; }
      const active = this.doc.activeElement;
      const hadFocus = Boolean(active && active.id === DAILY_INPUT_ID);
      this.setText("count-questions-history", String(this.historyView().length));
      this.renderMeLine();
      this.renderPanels();
      this.syncTabUi();
      if (hadFocus) this.focusForm("daily");
    }

    /** The line under the question on the Moments home card, from today's daily answer state. */
    homeLine(state) {
      const them = this.nameOf(root.otherWho(this.me));
      if (state.mode === "choose") return HOME_LINES.choose;
      if (state.mode === "reveal") return HOME_LINES.reveal;
      if (state.mode === "wait") return "Đang chờ " + them + " trả lời";
      return state.theirs ? them + " đã trả lời · Đến lượt bạn" : HOME_LINES.none;
    }

    homeCardView() {
      if (!this.app.isAuthenticated) return null;
      const info = this.dayState("daily");
      if (!info.question) return null;
      return { text: info.question.text, line: this.homeLine(info.state) };
    }

    renderHomeCard() {
      if (!this.doc) return;
      const holder = this.byId("question-home");
      if (!holder) return;
      const view = this.homeCardView();
      holder.innerHTML = view ? root.questionHomeCardHtml(view) : "";
      holder.hidden = !view;
    }

    openFromHome() {
      this.route.questionsTab = "today";
      this.app.switchView("questions");
    }

    bindHomeCard() {
      const holder = this.byId("question-home");
      if (!holder) return;
      holder.addEventListener("click", (event) => {
        if (event.target.closest(".question-home-card")) this.openFromHome();
      });
      this.doc.defaultView.setInterval(() => this.renderHomeCard(), HOME_CARD_REFRESH_MS);
      this.renderHomeCard();
    }

    lock() {
      if (!this.doc) return;
      const home = this.byId("question-home");
      if (home) { home.innerHTML = ""; home.hidden = true; }
      ["questions-panel-today", "questions-panel-games", "questions-panel-history"].forEach((id) => {
        const el = this.byId(id);
        if (el) el.innerHTML = "";
      });
      const line = this.byId("questions-me");
      if (line) { line.innerHTML = ""; line.hidden = true; }
      this.setText("count-questions-history", "0");
    }

    focusCard(deck) {
      if (!this.doc) return;
      const target = this.byId("q-" + deck + "-title") || this.doc.querySelector("#questions-panel-today .q-card__question");
      if (target) target.focus();
    }

    focusGameText() {
      const text = this.doc ? this.byId("q-game-text") : null;
      if (text) text.focus();
    }

    focusForm(deck) {
      if (!this.doc) return;
      const input = this.byId(deck === "daily" ? DAILY_INPUT_ID : "q-" + deck + "-title");
      if (!input) return;
      input.focus();
      if (deck === "daily" && typeof input.setSelectionRange === "function") input.setSelectionRange(input.value.length, input.value.length);
    }

    bindDom() {
      const view = this.byId("view-questions");
      if (view) {
        view.addEventListener("click", (event) => this.onClick(event));
        view.addEventListener("input", (event) => {
          if (event.target && event.target.id === DAILY_INPUT_ID) this.setDraft("daily", event.target.value);
        });
        view.addEventListener("submit", (event) => {
          if (!event.target.closest || !event.target.closest("form.q-form")) return;
          event.preventDefault();
          this.submitDailyForm();
        });
      }
      const open = this.byId("open-questions-btn");
      if (open) open.addEventListener("click", () => this.app.switchView("questions"));
      this.bindHomeCard();
    }

    onClick(event) {
      const target = event.target;
      const tab = target.closest("[data-questions-tab]");
      if (tab) return this.selectTab(tab.dataset.questionsTab);
      if (target.closest("#questions-back-btn")) return this.app.switchView("dates");
      const el = target.closest("[data-action]");
      if (!el) return undefined;
      const card = el.closest("[data-deck]");
      this.runAction(el.dataset.action, card ? card.dataset.deck : "", el);
      return undefined;
    }

    runAction(action, deck, el) {
      const handlers = {
        "q-me": () => this.chooseMe(el.dataset.who),
        "q-me-change": () => this.clearMe(),
        "q-edit": () => { if (this.openForm(deck, "me")) this.focusForm(deck); },
        "q-them": () => { if (this.openForm(deck, "them")) this.focusForm(deck); },
        "q-cancel": () => this.cancelForm(deck),
        "q-pick": () => this.submitPickChoice(el.dataset.choice),
        "q-draw": () => { if (this.drawCard(el.dataset.kind)) this.focusGameText(); },
        "q-retry": () => { this.load(); this.render(); }
      };
      if (handlers[action]) handlers[action]();
    }

    submitDailyForm() {
      const view = this.cardView("daily");
      const forWhom = view && view.form ? view.form.for : "me";
      const input = this.byId(DAILY_INPUT_ID);
      const result = this.submitAnswer("daily", forWhom, input ? input.value : "");
      if (result.error === "missing") {
        const error = this.byId("q-daily-error");
        if (error) error.hidden = false;
        if (input) input.focus();
        return;
      }
      if (result.error === "save") { this.app.showToast(TOAST_FAIL); return; }
      if (result.error === "closed") { this.render(); return; }
      const offline = this.doc.defaultView.navigator.onLine === false;
      this.app.showToast(offline ? TOAST_OFFLINE : TOAST_SAVED);
      this.focusCard("daily");
      this.celebrateReveal("daily");
    }

    /** A tap on one of the two options saves the pick at once; the form on screen decides whose pick it is (D15). */
    submitPickChoice(choice) {
      const view = this.cardView("pick");
      const forWhom = view && view.form ? view.form.for : "me";
      const result = this.submitAnswer("pick", forWhom, choice);
      if (result.error === "save") { this.app.showToast(TOAST_FAIL); return; }
      if (result.error !== "") { this.render(); return; }
      this.focusCard("pick");
      this.celebrateReveal("pick");
    }

    /** The heart burst waits for the last save of a hand-over (D14). */
    celebrateReveal(deck) {
      if (this.dayState(deck).state.mode !== "reveal" || this.handOverOpen()) return;
      if (typeof this.app.celebrate !== "function") return;
      this.app.celebrate({ reason: "save", origin: this.doc.querySelector('[data-deck="' + deck + '"]') || undefined });
    }
  }

  root.QuestionsController = QuestionsController;
})(typeof window !== "undefined" ? window : this);
