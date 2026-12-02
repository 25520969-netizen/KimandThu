test("outboxKey: one key per record, writes to the same record coalesce", () => {
  assertEqual(outboxKey({ type: "place", id: "p1" }), "place:p1");
  assertEqual(outboxKey({ type: "toggle_place", id: "p1" }), "place:p1");
  assertEqual(outboxKey({ type: "delete_place", id: "p1" }), "place:p1");
  assertEqual(outboxKey({ type: "memory", id: "m1" }), "memory:m1");
  assertEqual(outboxKey({ type: "period" }), "period");
});

test("outboxKey: unsupported type throws", () => {
  assertThrows(() => outboxKey({ type: "nope", id: 1 }));
  assertThrows(() => outboxKey({ type: "chat_message", id: "c1" }));
  assertThrows(() => outboxKey({ type: "note", id: "n1" }));
  assertThrows(() => outboxKey(null));
});

test("backoffMs: exponential with a 5 minute cap", () => {
  assertEqual([0, 1, 2, 3].map(backoffMs), [2000, 4000, 8000, 16000]);
  assertEqual(backoffMs(50), 300000);
  assertEqual(backoffMs(-3), 2000);
  assertEqual(backoffMs("x"), 2000);
});

test("isDue: no schedule or past schedule is due", () => {
  assertTrue(isDue({}, 100));
  assertTrue(isDue({ nextAttemptAt: 50 }, 100));
  assertEqual(isDue({ nextAttemptAt: 150 }, 100), false);
});

test("pollIntervalMs: hidden pauses, guest slow, idle >= 30 s, active faster", () => {
  const base = { visible: true, isAuth: true, lastActivityAt: 0, now: 10 * 60 * 1000 };
  assertEqual(pollIntervalMs(Object.assign({}, base, { visible: false })), null);
  assertEqual(pollIntervalMs(Object.assign({}, base, { isAuth: false })), 60000);
  assertEqual(pollIntervalMs(base), 30000);
  assertEqual(pollIntervalMs(Object.assign({}, base, { lastActivityAt: base.now - 1000 })), 8000);
});

test("isConfirmedByServer: upserts, deletes, period", () => {
  const pulled = { memories: [{ id: "m1" }], places: [{ id: "p1" }],
    deleted: { memories: ["m2"], places: ["p2"] }, period: { updatedAt: 200 } };
  const e = (payload) => ({ payload: payload });
  assertTrue(isConfirmedByServer(e({ type: "memory", id: "m1" }), pulled));
  assertTrue(isConfirmedByServer(e({ type: "place", id: "p1" }), pulled));
  assertTrue(isConfirmedByServer(e({ type: "delete_memory", id: "m2" }), pulled));
  assertTrue(isConfirmedByServer(e({ type: "delete_place", id: "p2" }), pulled));
  assertTrue(isConfirmedByServer(e({ type: "period", updatedAt: 100 }), pulled));
  assertEqual(isConfirmedByServer(e({ type: "period", updatedAt: 300 }), pulled), false);
  assertEqual(isConfirmedByServer(e({ type: "memory", id: "nope" }), pulled), false);
  assertEqual(isConfirmedByServer(e({ type: "place", id: "p1" }), {}), false);
});

test("isRetiredOutboxKey: only chat and note keys", () => {
  assertTrue(isRetiredOutboxKey("chat:c1"));
  assertTrue(isRetiredOutboxKey("note:n1"));
  ["memory:m1", "place:p1", "period"].forEach((k) => assertEqual(isRetiredOutboxKey(k), false));
});

test("outboxKey: date plan and date idea types (M4)", () => {
  assertEqual(outboxKey({ type: "date_plan", id: "plan-1" }), "date_plan:plan-1");
  assertEqual(outboxKey({ type: "delete_date_plan", id: "plan-1" }), "date_plan:plan-1");
  assertEqual(outboxKey({ type: "date_idea", id: "seed-001" }), "date_idea:seed-001");
  assertEqual(outboxKey({ type: "delete_date_idea", id: "idea-1" }), "date_idea:idea-1");
});

test("isConfirmedByServer: date plans and ideas, with and without the keys (M4)", () => {
  const e = (payload) => ({ payload: payload });
  const pulled = { datePlans: [{ id: "plan-1" }], dateIdeas: [{ id: "idea-1" }],
    deleted: { datePlans: ["plan-2"], dateIdeas: ["idea-2"] } };
  assertEqual(isConfirmedByServer(e({ type: "date_plan", id: "plan-1" }), pulled), false, "BUG-02 date_plan");
  assertEqual(isConfirmedByServer(e({ type: "date_idea", id: "idea-1" }), pulled), false, "BUG-02 date_idea");
  assertTrue(isConfirmedByServer(e({ type: "delete_date_plan", id: "plan-2" }), pulled));
  assertTrue(isConfirmedByServer(e({ type: "delete_date_idea", id: "idea-2" }), pulled));
  assertEqual(isConfirmedByServer(e({ type: "date_plan", id: "plan-2" }), pulled), false);
  assertEqual(isConfirmedByServer(e({ type: "delete_date_idea", id: "idea-1" }), pulled), false);
  const old = { memories: [], places: [], deleted: { memories: [], places: [] } };
  ["date_plan", "delete_date_plan", "date_idea", "delete_date_idea"].forEach((type) => {
    assertEqual(isConfirmedByServer(e({ type: type, id: "x" }), old), false, type + " old backend");
    assertEqual(isConfirmedByServer(e({ type: type, id: "x" }), {}), false, type + " no deleted key");
  });
});

test("isDatesOutboxKey: only date plan and date idea keys (M4)", () => {
  assertTrue(isDatesOutboxKey("date_plan:plan-1"));
  assertTrue(isDatesOutboxKey("date_idea:seed-001"));
  ["memory:m1", "place:p1", "period", "date_planx", "chat:c1", ""].forEach((k) => assertEqual(isDatesOutboxKey(k), false, k));
});

test("isConfirmedByServer: BUG-02 a pull never confirms a date upsert; date deletes, Moments and Places are unchanged", () => {
  const B02_e = (payload) => ({ payload: payload });
  const B02_pulled = {
    datePlans: [{ id: "plan-1", updatedAt: 99999999999999 }],
    dateIdeas: [{ id: "seed-001", source: "seed", favorite: true, hidden: false, updatedAt: 99999999999999 }],
    deleted: { datePlans: ["plan-2"], dateIdeas: ["idea-2"] },
    memories: [{ id: "m1" }], places: [{ id: "p1" }]
  };
  assertEqual(isConfirmedByServer(B02_e({ type: "date_plan", id: "plan-1" }), B02_pulled), false, "date_plan");
  assertEqual(isConfirmedByServer(B02_e({ type: "date_plan", id: "plan-1", updatedAt: 1 }), B02_pulled), false, "date_plan updatedAt");
  assertEqual(isConfirmedByServer(B02_e({ type: "date_idea", id: "seed-001" }), B02_pulled), false, "date_idea seed");
  assertEqual(isConfirmedByServer(B02_e({ type: "delete_date_plan", id: "plan-2" }), B02_pulled), true, "delete_date_plan");
  assertEqual(isConfirmedByServer(B02_e({ type: "delete_date_idea", id: "idea-2" }), B02_pulled), true, "delete_date_idea");
  assertEqual(isConfirmedByServer(B02_e({ type: "memory", id: "m1" }), B02_pulled), true, "memory");
  assertEqual(isConfirmedByServer(B02_e({ type: "place", id: "p1" }), B02_pulled), true, "place");
});

test("outboxKey: special day types share one key (job 2 M3)", () => {
  assertEqual(outboxKey({ type: "special_day", id: "day-1" }), "special_day:day-1");
  assertEqual(outboxKey({ type: "delete_special_day", id: "day-1" }), "special_day:day-1");
});

test("isSpecialDayOutboxKey: only special day keys; isDatesOutboxKey ignores them (job 2 M3)", () => {
  assertTrue(isSpecialDayOutboxKey("special_day:day-1"));
  ["special_dayx:1", "date_plan:p", "memory:m1", "period", ""].forEach((k) => assertEqual(isSpecialDayOutboxKey(k), false, k));
  assertEqual(isDatesOutboxKey("special_day:day-1"), false);
});

test("isConfirmedByServer: a pull never confirms a special day upsert; deletes by tombstone (job 2 M3)", () => {
  const SP_e = (payload) => ({ payload: payload });
  const SP_pulled = { specialDays: [{ id: "day-1", updatedAt: 99999999999999 }], deleted: { specialDays: ["day-2"] } };
  assertEqual(isConfirmedByServer(SP_e({ type: "special_day", id: "day-1" }), SP_pulled), false, "special_day");
  assertEqual(isConfirmedByServer(SP_e({ type: "delete_special_day", id: "day-2" }), SP_pulled), true, "delete_special_day");
  assertEqual(isConfirmedByServer(SP_e({ type: "delete_special_day", id: "day-1" }), SP_pulled), false, "delete not tombstoned");
  const SP_old = { memories: [], places: [], datePlans: [], dateIdeas: [], deleted: { memories: [], places: [], datePlans: [], dateIdeas: [] } };
  ["special_day", "delete_special_day"].forEach((type) => {
    assertEqual(isConfirmedByServer(SP_e({ type: type, id: "x" }), SP_old), false, type + " old backend");
    assertEqual(isConfirmedByServer(SP_e({ type: type, id: "x" }), {}), false, type + " empty");
  });
});

test("outboxKey: wish types share one key (job 3 M3)", () => {
  assertEqual(outboxKey({ type: "wish", id: "wish-1" }), "wish:wish-1");
  assertEqual(outboxKey({ type: "delete_wish", id: "wish-1" }), "wish:wish-1");
});

test("isWishOutboxKey: only wish keys; isDatesOutboxKey and isSpecialDayOutboxKey ignore them (job 3 M3)", () => {
  assertTrue(isWishOutboxKey("wish:wish-1"));
  ["wishx:1", "special_day:d", "date_plan:p", "memory:m1", "period", ""].forEach((k) => assertEqual(isWishOutboxKey(k), false, k));
  assertEqual(isDatesOutboxKey("wish:wish-1"), false);
  assertEqual(isSpecialDayOutboxKey("wish:wish-1"), false);
});

test("isConfirmedByServer: a pull never confirms a wish upsert; deletes by tombstone (job 3 M3)", () => {
  const WP_e = (payload) => ({ payload: payload });
  const WP_pulled = { wishes: [{ id: "wish-1", updatedAt: 99999999999999 }], deleted: { wishes: ["wish-2"] } };
  assertEqual(isConfirmedByServer(WP_e({ type: "wish", id: "wish-1" }), WP_pulled), false, "wish");
  assertEqual(isConfirmedByServer(WP_e({ type: "delete_wish", id: "wish-2" }), WP_pulled), true, "delete_wish");
  assertEqual(isConfirmedByServer(WP_e({ type: "delete_wish", id: "wish-1" }), WP_pulled), false, "delete not tombstoned");
  const WP_old = { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [] } };
  ["wish", "delete_wish"].forEach((type) => {
    assertEqual(isConfirmedByServer(WP_e({ type: type, id: "x" }), WP_old), false, type + " old backend");
    assertEqual(isConfirmedByServer(WP_e({ type: type, id: "x" }), {}), false, type + " empty");
  });
});

test("outboxKey: answer key; there is no delete type (job 4 M3)", () => {
  assertEqual(outboxKey({ type: "answer", id: "ans-daily-2026-12-19-one" }), "answer:ans-daily-2026-12-19-one");
  assertThrows(() => outboxKey({ type: "delete_answer", id: "x" }));
});

test("isAnswerOutboxKey: only answer keys; the other gate helpers ignore them (job 4 M3)", () => {
  assertTrue(isAnswerOutboxKey("answer:ans-daily-2026-12-19-one"));
  ["answerx:1", "wish:w", "special_day:d", "date_plan:p", "memory:m1", "period", ""].forEach((k) => assertEqual(isAnswerOutboxKey(k), false, k));
  assertEqual(isDatesOutboxKey("answer:ans-1"), false);
  assertEqual(isSpecialDayOutboxKey("answer:ans-1"), false);
  assertEqual(isWishOutboxKey("answer:ans-1"), false);
});

test("isConfirmedByServer: a pull never confirms an answer upsert (job 4 M3)", () => {
  const AP_e = (payload) => ({ payload: payload });
  const AP_pulled = { answers: [{ id: "ans-1", updatedAt: 99999999999999 }], deleted: { answers: [] } };
  assertEqual(isConfirmedByServer(AP_e({ type: "answer", id: "ans-1" }), AP_pulled), false, "answer in pulled.answers");
  const AP_old = { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [], wishes: [],
    deleted: { memories: [], places: [], datePlans: [], dateIdeas: [], specialDays: [], wishes: [] } };
  assertEqual(isConfirmedByServer(AP_e({ type: "answer", id: "ans-1" }), AP_old), false, "old backend");
  assertEqual(isConfirmedByServer(AP_e({ type: "answer", id: "ans-1" }), {}), false, "empty");
});
