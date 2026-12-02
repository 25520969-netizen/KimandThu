// QuestionsController: non-DOM behaviour (doc: null). The DOM paths are covered by the browser checks.

function qcApp(extra) {
  return Object.assign({ isAuthenticated: true, currentView: "questions", config: { partnerOne: "An", partnerTwo: "Bình" } }, extra || {});
}

function qcNow() {
  return new Date(2026, 11, 19, 10, 0);
}

function qcController(opts) {
  const o = opts || {};
  const store = o.store || createDatesStore(null);
  if (o.answers) store.saveAnswers(o.answers);
  if (o.me) store.saveQuestionMe(o.me);
  const ctrl = new QuestionsController({ app: o.app || qcApp(), store: store, now: qcNow, random: () => 0, doc: null });
  ctrl.init();
  ctrl.queued = [];
  ctrl.queueRecord = (record) => { ctrl.queued.push(JSON.stringify(record)); return Promise.resolve(); };
  return ctrl;
}

function qcAnswer(over) {
  return Object.assign({
    id: "ans-daily-2026-12-19-one", deck: "daily", day: "2026-12-19", questionId: "q-047", who: "one",
    text: "x", choice: "", createdAt: 1000, updatedAt: 1000
  }, over || {});
}

test("QuestionsController: a fresh store is empty, unreadable data sets the error flag", () => {
  const ctrl = qcController();
  assertEqual([ctrl.answers, ctrl.me, ctrl.answersError], [[], "", false]);
  const storage = dtFakeStorage();
  storage.data.journey_answers_v1 = "{bad";
  assertEqual(qcController({ store: createDatesStore(storage) }).answersError, true);
});

test("QuestionsController: names fall back to Người 1 and Người 2", () => {
  assertEqual(qcController().names(), { one: "An", two: "Bình" });
  assertEqual(qcController({ app: qcApp({ config: {} }) }).names(), { one: "Người 1", two: "Người 2" });
});

test("QuestionsController: chooseMe and clearMe persist the choice", () => {
  const ctrl = qcController();
  assertEqual(ctrl.chooseMe("two"), true);
  assertEqual([ctrl.me, ctrl.store.loadQuestionMe()], ["two", "two"]);
  assertEqual(ctrl.chooseMe("x"), false);
  assertEqual(ctrl.clearMe(), true);
  assertEqual([ctrl.me, ctrl.store.loadQuestionMe()], ["", ""]);
});

test("QuestionsController: without a chosen person nothing can be answered", () => {
  const ctrl = qcController();
  assertEqual(ctrl.dayState("daily").state.mode, "choose");
  assertEqual(ctrl.cardView("daily"), null);
  assertEqual(ctrl.submitAnswer("daily", "me", "a"), { record: null, error: "closed" });
});

test("QuestionsController: the card view of today", () => {
  const view = qcController({ me: "one" }).cardView("daily");
  assertEqual([view.mode, view.question.id, view.dayLabel, view.names, view.form], ["ask", "q-047", "T7 19/12", { me: "An", them: "Bình" }, null]);
});

test("QuestionsController: submitAnswer validates, saves, then queues once", () => {
  const ctrl = qcController({ me: "one" });
  assertEqual(ctrl.submitAnswer("daily", "me", "  "), { record: null, error: "missing" });
  assertEqual(ctrl.queued, []);
  let storedWhenQueued = null;
  ctrl.queueRecord = (record) => { ctrl.queued.push(record.id); storedWhenQueued = ctrl.store.loadAnswers().items.length; return Promise.resolve(); };
  const result = ctrl.submitAnswer("daily", "me", "Vì bạn hay cười");
  assertEqual(result.error, "");
  assertEqual([result.record.id, result.record.questionId, result.record.syncState], ["ans-daily-2026-12-19-one", "q-047", "pending"]);
  assertEqual([ctrl.queued, storedWhenQueued], [["ans-daily-2026-12-19-one"], 1]);
  assertEqual([ctrl.dayState("daily").state.mode, ctrl.forms.daily], ["wait", null]);
});

test("QuestionsController: forms open, keep their owner while typing and cancel", () => {
  const ctrl = qcController({ me: "one" });
  ctrl.submitAnswer("daily", "me", "Vì bạn hay cười");
  assertEqual(ctrl.openForm("daily", "me"), true);
  assertEqual(ctrl.forms.daily, { for: "me", draft: "Vì bạn hay cười" });
  ctrl.setDraft("daily", "Mới");
  assertEqual(ctrl.forms.daily, { for: "me", draft: "Mới" });
  ctrl.cancelForm("daily");
  assertEqual(ctrl.forms.daily, null);
  assertEqual(ctrl.openForm("daily", "them"), true);
  assertEqual(ctrl.forms.daily, { for: "them", draft: "" });
  const result = ctrl.submitAnswer("daily", "them", "Vì bạn chu đáo");
  assertEqual([result.record.who, ctrl.dayState("daily").state.mode], ["two", "reveal"]);
  assertEqual(ctrl.openForm("daily", "me"), false);
  assertEqual(ctrl.submitAnswer("daily", "me", "x").error, "closed");
});

test("QuestionsController: setDraft with no form open starts one for me", () => {
  const ctrl = qcController({ me: "one" });
  ctrl.setDraft("daily", "đang gõ");
  assertEqual(ctrl.forms.daily, { for: "me", draft: "đang gõ" });
});

test("QuestionsController: a failing store reports save and changes nothing", () => {
  const store = createDatesStore(null);
  store.saveQuestionMe("one");
  store.saveAnswers = () => false;
  const ctrl = qcController({ store: store });
  assertEqual(ctrl.submitAnswer("daily", "me", "x"), { record: null, error: "save" });
  assertEqual([ctrl.answers, ctrl.queued], [[], []]);
});

test("QuestionsController: the earliest stored question of the day wins", () => {
  const theirs = qcAnswer({ id: "ans-daily-2026-12-19-two", who: "two", questionId: "q-005" });
  const view = qcController({ me: "one", answers: [theirs] }).cardView("daily");
  assertEqual([view.question.id, view.mode, view.theirs.id], ["q-005", "ask", theirs.id]);
});

test("QuestionsController: historyView lists past days, latest first", () => {
  const answers = [
    qcAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18", questionId: "q-010" }),
    qcAnswer({ id: "ans-daily-2026-12-17-two", day: "2026-12-17", who: "two" }),
    qcAnswer()
  ];
  const history = qcController({ answers: answers }).historyView();
  assertEqual(history.map((h) => h.day), ["2026-12-18", "2026-12-17"]);
  assertEqual([history[0].dayLabel, history[0].daily.question.id, history[0].daily.two], ["T6 18/12/2026", "q-010", null]);
});

test("QuestionsController: route accepts only today and history", () => {
  const ctrl = qcController();
  ctrl.setRoute({ questionsTab: "history" });
  assertEqual(ctrl.routeState(), { questionsTab: "history" });
  ctrl.setRoute({ questionsTab: "x" });
  assertEqual(ctrl.routeState(), { questionsTab: "history" });
});

test("QuestionsController: todayPanelHtml follows the state", () => {
  const choose = qcController().todayPanelHtml();
  assertTrue(choose.indexOf("Ai đang dùng điện thoại này?") !== -1 && choose.indexOf("data-deck") === -1, "choose");
  const storage = dtFakeStorage();
  storage.data.journey_answers_v1 = "{bad";
  assertTrue(qcController({ store: createDatesStore(storage) }).todayPanelHtml().indexOf('data-action="q-retry"') !== -1, "retry");
  const ctrl = qcController({ me: "one" });
  assertEqual(ctrl.todayCards().map((c) => c.deck), ["daily", "pick"]);
  const html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf('data-deck="daily"') !== -1 && html.indexOf("Câu trả lời của bạn") !== -1, "ask card");
});

test("QuestionsController: a hand-over form never shows the first answer", () => {
  const ctrl = qcController({ me: "one" });
  ctrl.submitAnswer("daily", "me", "Vì bạn hay cười");
  ctrl.openForm("daily", "them");
  assertEqual(ctrl.handOverOpen(), true);
  const html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Câu trả lời của Bình") !== -1 && html.indexOf("Đưa máy cho Bình trả lời nhé.") !== -1, "hand-over card");
  assertEqual(html.indexOf("Vì bạn hay cười"), -1);
});

test("QuestionsController: a form that can no longer be used disappears", () => {
  const ctrl = qcController({ me: "one" });
  ctrl.submitAnswer("daily", "me", "Vì bạn hay cười");
  assertEqual(ctrl.openForm("daily", "me"), true);
  ctrl.answers = saveAnswer(ctrl.answers, { deck: "daily", day: "2026-12-19", questionId: "q-047", who: "two", text: "Vì bạn chu đáo" }, 3000).answers;
  const view = ctrl.cardView("daily");
  assertEqual([view.form, view.mode], [null, "reveal"]);
  assertEqual(ctrl.todayPanelHtml().indexOf("<form"), -1);
  assertEqual(ctrl.submitAnswer("daily", "me", "x"), { record: null, error: "closed" });
  assertEqual(ctrl.forms.daily, null);

  const second = qcController({ me: "one" });
  assertEqual(second.openForm("daily", "them"), true);
  second.answers = saveAnswer(second.answers, { deck: "daily", day: "2026-12-19", questionId: "q-047", who: "two", text: "Vì bạn chu đáo" }, 3000).answers;
  const ask = second.cardView("daily");
  assertEqual([ask.form, ask.mode, second.handOverOpen()], [null, "ask", false]);
  const html = second.todayPanelHtml();
  assertTrue(html.indexOf("Câu trả lời của bạn") !== -1 && html.indexOf("Bình đã trả lời · Trả lời để xem nhé") !== -1, "own form");
  assertEqual(html.indexOf("Vì bạn chu đáo"), -1);
  second.setDraft("daily", "Của An");
  assertEqual(second.forms.daily, { for: "me", draft: "Của An" });
});

test("QuestionsController: DOM methods do nothing without a document", () => {
  const ctrl = qcController();
  ctrl.render();
  ctrl.refresh();
  ctrl.show();
  ctrl.lock();
  assertEqual(ctrl.isVisible(), false);
  const visible = new QuestionsController({ app: qcApp(), store: createDatesStore(null), doc: {} });
  assertEqual(visible.isVisible(), true);
  const other = new QuestionsController({ app: qcApp({ currentView: "dates" }), store: createDatesStore(null), doc: {} });
  assertEqual(other.isVisible(), false);
});

function qcClockController(clock, me) {
  const store = createDatesStore(null);
  store.saveQuestionMe(me);
  const ctrl = new QuestionsController({ app: qcApp(), store: store, now: () => clock.t, random: () => 0, doc: null });
  ctrl.init();
  ctrl.queued = [];
  ctrl.queueRecord = (record) => { ctrl.queued.push(JSON.stringify(record)); return Promise.resolve(); };
  return ctrl;
}

test("QuestionsController: a draft typed before midnight is not saved as the next day's answer (BUG-01)", () => {
  const clock = { t: new Date(2026, 11, 18, 23, 59) };
  const ctrl = qcClockController(clock, "one");
  ctrl.setDraft("daily", "Câu cho hôm qua");
  clock.t = new Date(2026, 11, 19, 0, 1);
  assertEqual(ctrl.submitAnswer("daily", "me", "Câu cho hôm qua"), { record: null, error: "closed" });
  assertEqual([ctrl.store.loadAnswers().items.length, ctrl.queued.length, ctrl.forms.daily], [0, 0, null]);
  const next = ctrl.submitAnswer("daily", "me", "Câu mới");
  assertEqual([next.error, next.record.day, next.record.questionId], ["", "2026-12-19", "q-047"]);
});

test("QuestionsController: a hand-over form opened yesterday is gone the next day (BUG-01)", () => {
  const clock = { t: new Date(2026, 11, 18, 10, 0) };
  const ctrl = qcClockController(clock, "one");
  assertEqual(ctrl.submitAnswer("daily", "me", "An hôm qua").error, "");
  assertEqual(ctrl.openForm("daily", "them"), true);
  clock.t = new Date(2026, 11, 19, 0, 1);
  const view = ctrl.cardView("daily");
  assertEqual([view.form, view.mode, ctrl.handOverOpen()], [null, "ask", false]);
  const html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Câu trả lời của bạn") !== -1 && html.indexOf("Đưa máy cho Bình") === -1, "own form only");
  assertEqual(ctrl.submitAnswer("daily", "them", "x"), { record: null, error: "closed" });
});

// ---------- Task 2.1: either-or ----------

test("QuestionsController: the either-or card follows the same answer rules", () => {
  const ctrl = qcController({ me: "one" });
  assertEqual(ctrl.cardView("pick").question.id, "p-007");
  assertEqual(ctrl.submitAnswer("pick", "me", "c"), { record: null, error: "missing" });
  const saved = ctrl.submitAnswer("pick", "me", "a");
  assertEqual([saved.error, saved.record.id, saved.record.choice, saved.record.text, saved.record.syncState],
    ["", "ans-pick-2026-12-19-one", "a", "", "pending"]);
  assertEqual([ctrl.queued.length, ctrl.dayState("pick").state.mode], [1, "wait"]);
  assertEqual(ctrl.openForm("pick", "me"), true);
  assertEqual(ctrl.forms.pick, { for: "me", draft: "a" });
  assertEqual(ctrl.submitAnswer("pick", "me", "b").record.id, "ans-pick-2026-12-19-one");
  assertEqual(ctrl.answers.filter((a) => a.deck === "pick")[0].choice, "b");
  assertEqual(ctrl.openForm("pick", "them"), true);
  ctrl.submitAnswer("pick", "them", "b");
  const state = ctrl.dayState("pick");
  assertEqual([state.state.mode, pickResult(state.pair)], ["reveal", "same"]);
  assertEqual(ctrl.openForm("pick", "me"), false);
});

test("QuestionsController: historyView shows an either-or only day", () => {
  const ctrl = qcController({ me: "one", answers: [qcAnswer({ id: "ans-pick-2026-12-18-one", deck: "pick", day: "2026-12-18", questionId: "p-010", text: "", choice: "a" })] });
  const history = ctrl.historyView();
  assertEqual(history.length, 1);
  assertEqual([history[0].daily, history[0].pick.question.id, history[0].pick.one.choice, history[0].pick.two], [null, "p-010", "a", null]);
});

function qcTwoCards() {
  const ctrl = qcController({ me: "one" });
  ctrl.submitAnswer("daily", "me", "Vì bạn hay cười");
  ctrl.submitAnswer("pick", "me", "a");
  return ctrl;
}

const qcDecks = (ctrl) => ctrl.todayCards().map((c) => c.deck);

test("QuestionsController: two cards show together without a hand-over", () => {
  const ctrl = qcTwoCards();
  assertEqual(qcDecks(ctrl), ["daily", "pick"]);
  const html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Vì bạn hay cười") !== -1 && html.indexOf("Bạn chọn:") !== -1, "both own answers");
});

test("QuestionsController: a hand-over on one card hides the other card (D14)", () => {
  const ctrl = qcTwoCards();
  assertEqual(ctrl.openForm("daily", "them"), true);
  assertEqual(qcDecks(ctrl), ["daily"]);
  let html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Câu trả lời của Bình") !== -1, "daily form");
  ["data-deck=\"pick\"", "Bạn chọn:", "Vì bạn hay cười"].forEach((part) => assertEqual(html.indexOf(part), -1, part));
  ctrl.cancelForm("daily");
  assertEqual(ctrl.openForm("pick", "them"), true);
  assertEqual(qcDecks(ctrl), ["pick"]);
  html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Đưa máy cho Bình chọn nhé.") !== -1, "pick hint");
  ["data-deck=\"daily\"", "Vì bạn hay cười", "Bạn chọn:"].forEach((part) => assertEqual(html.indexOf(part), -1, part));
});

test("QuestionsController: a hand-over save chains to the next waiting card (D14)", () => {
  const ctrl = qcTwoCards();
  ctrl.openForm("pick", "them");
  assertEqual(ctrl.submitAnswer("pick", "them", "b").error, "");
  assertEqual(ctrl.forms.daily, { for: "them", draft: "" });
  assertEqual([ctrl.handOverOpen(), qcDecks(ctrl)], [true, ["daily"]]);
  const html = ctrl.todayPanelHtml();
  assertTrue(html.indexOf("Câu trả lời của Bình") !== -1, "daily form for Bình");
  ["Vì bạn hay cười", "Bạn chọn:"].forEach((part) => assertEqual(html.indexOf(part), -1, part));
  assertEqual(ctrl.submitAnswer("daily", "them", "Vì bạn chu đáo").error, "");
  assertEqual([ctrl.dayState("daily").state.mode, ctrl.dayState("pick").state.mode], ["reveal", "reveal"]);
  assertEqual(ctrl.forms, { daily: null, pick: null });
  assertEqual([ctrl.handOverOpen(), qcDecks(ctrl)], [false, ["daily", "pick"]]);
});

test("QuestionsController: chaining only follows a hand-over", () => {
  const ctrl = qcTwoCards();
  assertEqual(ctrl.forms, { daily: null, pick: null });
});

// ---------- Task 2.2: games ----------

test("QuestionsController: drawCard never repeats one of the last five cards of a deck", () => {
  const ctrl = qcController({ me: "one" });
  assertEqual(ctrl.drawCard("truth").id, "t-001");
  const ids = [];
  for (let i = 0; i < 5; i += 1) ids.push(ctrl.drawCard("truth").id);
  assertEqual(ids, ["t-002", "t-003", "t-004", "t-005", "t-006"]);
  assertEqual(ctrl.recent.truth.length, 5);
  assertEqual(ctrl.drawCard("dare").id, "d-001");
  assertEqual(ctrl.card.kind, "dare");
  assertEqual(ctrl.drawCard("x"), null);
});

test("QuestionsController: the games tab is a valid route", () => {
  const ctrl = qcController();
  ctrl.setRoute({ questionsTab: "games" });
  assertEqual(ctrl.routeState(), { questionsTab: "games" });
});

// ---------- Task 2.3: home card ----------

test("QuestionsController: homeCardView follows the answer state", () => {
  const text = DAILY_QUESTIONS[46].text;
  const one = (over) => qcAnswer(over);
  const two = (over) => qcAnswer(Object.assign({ id: "ans-daily-2026-12-19-two", who: "two" }, over || {}));
  const line = (opts) => qcController(opts).homeCardView().line;
  const choose = qcController().homeCardView();
  assertEqual([choose.line, choose.text], ["Chọn tên của bạn để trả lời", text]);
  assertEqual(line({ me: "one" }), "Hai đứa chưa ai trả lời");
  assertEqual(line({ me: "one", answers: [two()] }), "Bình đã trả lời · Đến lượt bạn");
  assertEqual(line({ me: "one", answers: [one()] }), "Đang chờ Bình trả lời");
  assertEqual(line({ me: "one", answers: [one(), two()] }), "Hai đứa đã trả lời · Xem nhé");
  assertEqual(qcController({ app: qcApp({ isAuthenticated: false }) }).homeCardView(), null);
});

test("QuestionsController: the home card does nothing without a document and opens today", () => {
  const calls = [];
  const ctrl = qcController({ app: qcApp({ switchView: (view) => calls.push(view) }), me: "one" });
  ctrl.renderHomeCard();
  ctrl.setRoute({ questionsTab: "history" });
  ctrl.openFromHome();
  assertEqual([ctrl.routeState().questionsTab, calls], ["today", ["questions"]]);
});

// ---------- job 4 M3: sync seam ----------

test("QuestionsController: mergePulled adds the partner's answer and the mode turns from wait to reveal", () => {
  const ctrl = qcController({ answers: [qcAnswer({ syncState: "pending" })], me: "one" });
  assertEqual(ctrl.dayState("daily").state.mode, "wait");
  ctrl.mergePulled({ answers: [qcAnswer({ id: "ans-daily-2026-12-19-two", who: "two", text: "của Bình", updatedAt: 5000 })],
    deleted: { answers: [] } });
  assertEqual(ctrl.dayState("daily").state.mode, "reveal");
  assertEqual(ctrl.store.loadAnswers().items.length, 2, "saved");
});

test("QuestionsController: mergePulled removes a server tombstone and works without data.deleted", () => {
  const ctrl = qcController({ answers: [qcAnswer(), qcAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18" })], me: "one" });
  ctrl.mergePulled({ answers: [], deleted: { answers: ["ans-daily-2026-12-18-one"] } });
  assertEqual(ctrl.answers.map((a) => a.id), ["ans-daily-2026-12-19-one"]);
  ctrl.mergePulled({ answers: [qcAnswer({ id: "ans-daily-2026-12-19-two", who: "two", updatedAt: 5000 })] });
  assertEqual(ctrl.answers.map((a) => a.id), ["ans-daily-2026-12-19-one", "ans-daily-2026-12-19-two"]);
});

test("QuestionsController: a pending answer in the outbox keeps its local text on a pull", () => {
  const app = qcApp({ pendingIdsFor: (type) => (type === "answer" ? ["ans-daily-2026-12-19-one"] : []) });
  const ctrl = qcController({ answers: [qcAnswer({ text: "mới", syncState: "pending" })], me: "one", app: app });
  ctrl.mergePulled({ answers: [qcAnswer({ text: "cũ", updatedAt: 9000 })], deleted: { answers: [] } });
  assertEqual([ctrl.answers[0].text, ctrl.answers[0].syncState], ["mới", "pending"]);
  assertEqual(ctrl.deltaOptions(), { pendingIds: ["ans-daily-2026-12-19-one"], tombstones: [] });
  assertEqual(qcController().deltaOptions(), { pendingIds: [], tombstones: [] });
});

test("QuestionsController: markSynced removes syncState and saves", () => {
  const ctrl = qcController({ answers: [qcAnswer({ syncState: "pending" })], me: "one" });
  ctrl.markSynced("ans-daily-2026-12-19-one");
  assertEqual("syncState" in ctrl.answers[0], false);
  assertEqual("syncState" in ctrl.store.loadAnswers().items[0], false, "saved");
  ctrl.markSynced("nope");
  assertEqual(ctrl.answers.length, 1);
});

test("QuestionsController: orphanPendingPayloads returns pending answers that are not queued", () => {
  const ctrl = qcController({ answers: [
    qcAnswer({ syncState: "pending" }),
    qcAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18", syncState: "pending" }),
    qcAnswer({ id: "ans-daily-2026-12-17-one", day: "2026-12-17" })
  ], me: "one" });
  const out = ctrl.orphanPendingPayloads(new Set(["answer:ans-daily-2026-12-19-one"]));
  assertEqual(out, [answerPayload(qcAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18" }))]);
});

test("QuestionsController: unsyncedPayloads returns answers the server lacks and skips server tombstones", () => {
  const ctrl = qcController({ answers: [
    qcAnswer(),
    qcAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18" }),
    qcAnswer({ id: "ans-daily-2026-12-17-one", day: "2026-12-17" })
  ], me: "one" });
  const out = ctrl.unsyncedPayloads({ answers: [{ id: "ans-daily-2026-12-19-one" }], deleted: { answers: ["ans-daily-2026-12-17-one"] } });
  assertEqual(out.map((p) => [p.type, p.id]), [["answer", "ans-daily-2026-12-18-one"]]);
  assertEqual(ctrl.unsyncedPayloads({}).length, 3, "no answers key");
});

asyncTest("QuestionsController: queueRecord sends answerPayload(record); resolves without sendToBackend", async () => {
  const sent = [];
  const app = qcApp({ sendToBackend: (p) => { sent.push(p); return Promise.resolve("ok"); } });
  const ctrl = new QuestionsController({ app: app, store: createDatesStore(null), now: qcNow, random: () => 0, doc: null });
  const record = qcAnswer({ syncState: "pending" });
  assertEqual(await ctrl.queueRecord(record), "ok");
  assertEqual(sent, [answerPayload(record)]);
  const bare = new QuestionsController({ app: qcApp(), store: createDatesStore(null), now: qcNow, random: () => 0, doc: null });
  assertEqual(await bare.queueRecord(record), undefined);
});
