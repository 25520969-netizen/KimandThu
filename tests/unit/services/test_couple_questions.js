// Hỏi nhau service: daily item, answers, reveal state, history, payload.

const QS_ITEMS = [{ id: "q-001", text: "A?" }, { id: "q-002", text: "B?" }, { id: "q-003", text: "C?" }];
const QS_TODAY = "2026-12-19";

function qsAnswer(over) {
  return Object.assign({
    id: "ans-daily-2026-12-19-one", deck: "daily", day: "2026-12-19", questionId: "q-002", who: "one",
    text: "x", choice: "", createdAt: 1000, updatedAt: 1000
  }, over || {});
}

test("couple questions: normalizeWho, otherWho and answerId", () => {
  assertEqual([normalizeWho("one"), normalizeWho("two")], ["one", "two"]);
  assertEqual([normalizeWho("One"), normalizeWho("x"), normalizeWho(""), normalizeWho(undefined)], ["", "", "", ""]);
  assertEqual([otherWho("one"), otherWho("two"), otherWho("")], ["two", "one", ""]);
  assertEqual(answerId("daily", "2026-12-19", "one"), "ans-daily-2026-12-19-one");
});

test("couple questions: dailyItemFor follows the day number", () => {
  assertEqual(dailyItemFor(QS_ITEMS, "2026-12-19").id, "q-002");
  assertEqual(dailyItemFor(QS_ITEMS, "2026-12-18").id, "q-001");
  assertEqual(dailyItemFor(QS_ITEMS, "2026-12-20").id, "q-003");
  assertEqual(dailyItemFor(QS_ITEMS, "1969-12-31").id, "q-003");
  assertEqual(dailyItemFor(QS_ITEMS, "2026-02-30"), null);
  assertEqual(dailyItemFor([], QS_TODAY), null);
});

test("couple questions: questionForDay lets the earliest stored answer win", () => {
  const early = qsAnswer({ id: "ans-daily-2026-12-19-two", who: "two", questionId: "q-003", createdAt: 5 });
  const late = qsAnswer({ questionId: "q-001", createdAt: 9 });
  assertEqual(questionForDay(QS_ITEMS, [late, early], "daily", QS_TODAY).id, "q-003");
  assertEqual(questionForDay(QS_ITEMS, [qsAnswer({ questionId: "q-999" })], "daily", QS_TODAY).id, "q-002");
  const pick = qsAnswer({ id: "ans-pick-2026-12-19-one", deck: "pick", questionId: "q-003", choice: "a", text: "" });
  assertEqual(questionForDay(QS_ITEMS, [pick], "daily", QS_TODAY).id, "q-002");
});

test("couple questions: saveAnswer creates a record in the stored key order", () => {
  const fields = { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "  Vì bạn hay cười  " };
  const result = saveAnswer([], fields, 1000);
  assertEqual(result.record, {
    id: "ans-daily-2026-12-19-one", deck: "daily", day: "2026-12-19", questionId: "q-002", who: "one",
    text: "Vì bạn hay cười", choice: "", createdAt: 1000, updatedAt: 1000
  });
  assertEqual(result.answers.length, 1);
});

test("couple questions: saveAnswer updates the same record and keeps syncState", () => {
  const first = saveAnswer([], { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "cũ" }, 1000).answers;
  const pending = first.map((a) => Object.assign({}, a, { syncState: "pending" }));
  const second = saveAnswer(pending, { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "mới" }, 2000);
  assertEqual(second.answers.length, 1);
  assertEqual([second.record.id, second.record.createdAt, second.record.updatedAt, second.record.text, second.record.syncState],
    ["ans-daily-2026-12-19-one", 1000, 2000, "mới", "pending"]);
});

test("couple questions: saveAnswer for a pick keeps the choice only, and clamps long text", () => {
  const pick = saveAnswer([], { deck: "pick", day: QS_TODAY, questionId: "p-007", who: "two", choice: "b", text: "x" }, 1).record;
  assertEqual([pick.choice, pick.text], ["b", ""]);
  const long = saveAnswer([], { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "a".repeat(350) }, 1).record;
  assertEqual(long.text.length, 300);
});

test("couple questions: saveAnswer rejects bad input", () => {
  const base = { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "ok" };
  assertThrows(() => saveAnswer([], Object.assign({}, base, { text: "   " }), 1));
  assertThrows(() => saveAnswer([], Object.assign({}, base, { deck: "pick", choice: "c" }), 1));
  assertThrows(() => saveAnswer([], Object.assign({}, base, { deck: "x" }), 1));
  assertThrows(() => saveAnswer([], Object.assign({}, base, { who: "three" }), 1));
  assertThrows(() => saveAnswer([], Object.assign({}, base, { day: "2026-02-30" }), 1));
  assertThrows(() => saveAnswer([], Object.assign({}, base, { questionId: "" }), 1));
});

test("couple questions: answerState and canAnswer", () => {
  const one = qsAnswer();
  const two = qsAnswer({ id: "ans-daily-2026-12-19-two", who: "two" });
  const mode = (pair, me, day) => answerState(pair, me, day || QS_TODAY, QS_TODAY).mode;
  assertEqual(mode({ one: null, two: null }, "one"), "ask");
  assertEqual(answerState({ one: null, two: null }, "one", QS_TODAY, QS_TODAY).theirs, null);
  const askWithTheirs = answerState({ one: null, two: two }, "one", QS_TODAY, QS_TODAY);
  assertEqual([askWithTheirs.mode, askWithTheirs.theirs === two], ["ask", true]);
  assertEqual(mode({ one: one, two: null }, "one"), "wait");
  assertEqual(mode({ one: one, two: two }, "one"), "reveal");
  assertEqual(mode({ one: null, two: null }, ""), "choose");
  assertEqual(mode({ one: null, two: null }, "one", "2026-12-18"), "past");
  assertEqual(canAnswer({ one: one, two: null }, QS_TODAY, QS_TODAY), true);
  assertEqual(canAnswer({ one: one, two: two }, QS_TODAY, QS_TODAY), false);
  assertEqual(canAnswer({ one: null, two: null }, "2026-12-18", QS_TODAY), false);
});

test("couple questions: historyDays lists past days, latest first", () => {
  const answers = [
    qsAnswer(),
    qsAnswer({ id: "ans-daily-2026-12-18-one", day: "2026-12-18" }),
    qsAnswer({ id: "ans-pick-2026-12-18-one", deck: "pick", day: "2026-12-18", choice: "a", text: "" }),
    qsAnswer({ id: "ans-daily-2026-12-17-two", day: "2026-12-17", who: "two" }),
    qsAnswer({ id: "ans-daily-x-one", day: "x" })
  ];
  const days = historyDays(answers, QS_TODAY);
  assertEqual(days.map((d) => d.day), ["2026-12-18", "2026-12-17"]);
  assertTrue(Boolean(days[0].daily.one) && Boolean(days[0].pick.one), "first day answers");
  assertEqual(days[0].daily.two, null);
});

test("couple questions: answerPayload has exactly the outbox keys", () => {
  const payload = answerPayload(qsAnswer({ syncState: "pending" }));
  assertEqual(Object.keys(payload), ["type", "id", "deck", "day", "questionId", "who", "text", "choice", "createdAt"]);
  assertEqual(payload.type, "answer");
});

test("couple questions: inputs are never mutated", () => {
  const answers = [qsAnswer()];
  const before = JSON.stringify(answers);
  saveAnswer(answers, { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "one", text: "mới" }, 5);
  saveAnswer(answers, { deck: "daily", day: QS_TODAY, questionId: "q-002", who: "two", text: "mới" }, 5);
  historyDays(answers, "2026-12-20");
  questionForDay(QS_ITEMS, answers, "daily", QS_TODAY);
  answersForDay(answers, "daily", QS_TODAY);
  answerPayload(answers[0]);
  assertEqual(JSON.stringify(answers), before);
});

test("couple questions: pickChoiceLabel and pickResult", () => {
  const item = { a: "Biển", b: "Núi" };
  assertEqual(pickChoiceLabel(item, "a"), "Biển");
  assertEqual(pickChoiceLabel(item, "b"), "Núi");
  assertEqual(pickChoiceLabel(item, "x"), "");
  assertEqual(pickResult({ one: { choice: "a" }, two: { choice: "a" } }), "same");
  assertEqual(pickResult({ one: { choice: "a" }, two: { choice: "b" } }), "different");
  assertEqual(pickResult({ one: { choice: "a" }, two: null }), "");
  assertEqual(pickResult({ one: null, two: null }), "");
});

test("couple questions: historySummary counts days, both-answered days and picks", () => {
  const day = (daily, pick) => ({ day: "2026-12-1x", daily: daily, pick: pick });
  const both = (a, b) => ({ one: { choice: a }, two: { choice: b } });
  const full = { one: { text: "x" }, two: { text: "y" } };
  const none = { one: null, two: null };
  const summary = historySummary([day(full, both("a", "a")), day(full, both("a", "b")), day({ one: { text: "x" }, two: null }, none)]);
  assertEqual(summary, { days: 3, bothDaily: 2, bothPick: 2, samePick: 1 });
  assertEqual(historySummary([]), { days: 0, bothDaily: 0, bothPick: 0, samePick: 0 });
});
