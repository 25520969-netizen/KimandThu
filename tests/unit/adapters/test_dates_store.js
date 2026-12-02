// Dates local store.

function dtFakeStorage() {
  return {
    data: {},
    getItem(k) { return k in this.data ? this.data[k] : null; },
    setItem(k, v) { this.data[k] = String(v); }
  };
}

test("dates store: missing key gives an empty list without error", () => {
  const store = createDatesStore(dtFakeStorage());
  assertEqual(store.loadPlans(), { items: [], error: false });
  assertEqual(store.loadIdeas(), { items: [], error: false });
  assertEqual(store.loadDeletedIds("plan"), []);
});

test("dates store: round trip keeps syncState", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  const plans = [{ id: "plan-1", title: "A", syncState: "pending" }];
  const ideas = [{ id: "idea-1", source: "own" }, { id: "seed-001", source: "seed", favorite: true }];
  assertTrue(store.savePlans(plans), "save plans");
  assertTrue(store.saveIdeas(ideas), "save ideas");
  assertEqual(store.loadPlans(), { items: plans, error: false });
  assertEqual(store.loadIdeas(), { items: ideas, error: false });
  assertTrue("journey_date_plans_v1" in storage.data, "plans key");
  assertTrue("journey_date_ideas_v1" in storage.data, "ideas key");
});

test("dates store: entries without an id are filtered", () => {
  const storage = dtFakeStorage();
  storage.data.journey_date_plans_v1 = JSON.stringify([{ id: "a" }, { title: "no id" }, null, 5, { id: "" }, [1]]);
  assertEqual(createDatesStore(storage).loadPlans(), { items: [{ id: "a" }], error: false });
});

test("dates store: a non-array gives error true", () => {
  const storage = dtFakeStorage();
  storage.data.journey_date_ideas_v1 = JSON.stringify({ id: "a" });
  assertEqual(createDatesStore(storage).loadIdeas(), { items: [], error: true });
});

test("dates store: corrupt JSON is backed up on the next save, once", () => {
  const storage = dtFakeStorage();
  storage.data.journey_date_plans_v1 = "{not json";
  const store = createDatesStore(storage);
  assertEqual(store.loadPlans(), { items: [], error: true });
  assertTrue(!("journey_date_plans_v1_unreadable" in storage.data), "no backup before save");
  assertTrue(store.savePlans([{ id: "n1" }]), "save");
  assertEqual(storage.data.journey_date_plans_v1_unreadable, "{not json");
  assertEqual(store.loadPlans().items, [{ id: "n1" }]);
  storage.data.journey_date_plans_v1 = "[broken";
  assertEqual(store.loadPlans().error, true);
  assertTrue(store.savePlans([{ id: "n2" }]), "second save");
  assertEqual(storage.data.journey_date_plans_v1_unreadable, "{not json");
});

test("dates store: a throwing setItem returns false", () => {
  const storage = dtFakeStorage();
  storage.setItem = () => { throw new Error("quota"); };
  const store = createDatesStore(storage);
  assertEqual(store.savePlans([{ id: "a" }]), false);
  assertEqual(store.saveIdeas([{ id: "a" }]), false);
  assertEqual(store.saveDeletedIds("plan", ["a"]), false);
});

test("dates store: deleted ids round trip and dedupe", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertTrue(store.saveDeletedIds("plan", ["a", "b", "a"]), "save plan ids");
  assertTrue(store.saveDeletedIds("idea", ["x"]), "save idea ids");
  assertEqual(store.loadDeletedIds("plan"), ["a", "b"]);
  assertEqual(store.loadDeletedIds("idea"), ["x"]);
  assertTrue("journey_deleted_date_plan_ids" in storage.data, "plan key");
  assertTrue("journey_deleted_date_idea_ids" in storage.data, "idea key");
});

test("dates store: corrupt deleted ids are backed up on the next save", () => {
  const storage = dtFakeStorage();
  storage.data.journey_deleted_date_plan_ids = '["plan-1",';
  const store = createDatesStore(storage);
  assertEqual(store.loadDeletedIds("plan"), []);
  assertTrue(!("journey_deleted_date_plan_ids_unreadable" in storage.data), "no backup before save");
  assertTrue(store.saveDeletedIds("plan", ["plan-2"]), "save");
  assertEqual(storage.data.journey_deleted_date_plan_ids_unreadable, '["plan-1",');
  assertEqual(store.loadDeletedIds("plan"), ["plan-2"]);
});

test("dates store: a non-array deleted ids value is backed up on the next save", () => {
  const storage = dtFakeStorage();
  storage.data.journey_deleted_date_idea_ids = '{"a":1}';
  const store = createDatesStore(storage);
  assertEqual(store.loadDeletedIds("idea"), []);
  assertTrue(store.saveDeletedIds("idea", ["x"]), "save");
  assertEqual(storage.data.journey_deleted_date_idea_ids_unreadable, '{"a":1}');
  assertEqual(store.loadDeletedIds("idea"), ["x"]);
});

test("dates store: null storage works in memory", () => {
  const store = createDatesStore(null);
  assertTrue(store.savePlans([{ id: "a" }]), "save");
  assertEqual(store.loadPlans().items, [{ id: "a" }]);
});

test("dates store: a storage that throws on access falls back to memory", () => {
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  const store = createDatesStore(broken);
  assertTrue(store.saveIdeas([{ id: "a" }]), "save");
  assertEqual(store.loadIdeas().items, [{ id: "a" }]);
});

test("dates store: special days load, save and round trip", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertEqual(store.loadSpecialDays(), { items: [], error: false });
  assertTrue(store.saveSpecialDays([{ id: "day-1", title: "A" }]), "save");
  assertEqual(JSON.parse(storage.data.journey_special_days_v1), [{ id: "day-1", title: "A" }]);
  assertEqual(store.loadSpecialDays().items, [{ id: "day-1", title: "A" }]);
});

test("dates store: special-day tombstones use their own key", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertTrue(store.saveDeletedIds("day", ["d1", "d1"]), "save");
  assertEqual(JSON.parse(storage.data.journey_deleted_special_day_ids), ["d1"]);
  assertEqual("journey_deleted_date_plan_ids" in storage.data, false);
  assertEqual("journey_deleted_date_idea_ids" in storage.data, false);
  assertEqual(store.loadDeletedIds("day"), ["d1"]);
});

test("dates store: unreadable special days are backed up before an overwrite", () => {
  const storage = dtFakeStorage();
  storage.data.journey_special_days_v1 = '{"a":1}';
  const store = createDatesStore(storage);
  assertEqual(store.loadSpecialDays().error, true);
  assertTrue(store.saveSpecialDays([{ id: "d" }]), "save");
  assertEqual(storage.data.journey_special_days_v1_unreadable, '{"a":1}');
});

test("dates store: wishes missing key gives an empty list", () => {
  assertEqual(createDatesStore(dtFakeStorage()).loadWishes(), { items: [], error: false });
});

test("dates store: wishes round trip keeps syncState", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  const wishes = [{ id: "wish-1", title: "A", syncState: "pending" }];
  assertTrue(store.saveWishes(wishes), "save wishes");
  assertEqual(store.loadWishes(), { items: wishes, error: false });
  assertTrue("journey_wishes_v1" in storage.data, "wishes key");
});

test("dates store: wish tombstones use their own key", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertTrue(store.saveDeletedIds("wish", ["w1", "w1"]), "save");
  assertEqual(storage.data.journey_deleted_wish_ids, '["w1"]');
  assertEqual(store.loadDeletedIds("wish"), ["w1"]);
  ["journey_deleted_date_plan_ids", "journey_deleted_date_idea_ids", "journey_deleted_special_day_ids"].forEach((k) => {
    assertTrue(!(k in storage.data), k);
  });
});

test("dates store: unreadable wishes are backed up before the next save", () => {
  const storage = dtFakeStorage();
  storage.data.journey_wishes_v1 = JSON.stringify("not an array");
  const store = createDatesStore(storage);
  assertEqual(store.loadWishes(), { items: [], error: true });
  assertTrue(store.saveWishes([{ id: "n1" }]), "save");
  assertEqual(storage.data.journey_wishes_v1_unreadable, JSON.stringify("not an array"));
});

test("dates store: answers round trip keeps syncState", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertEqual(store.loadAnswers(), { items: [], error: false });
  const answer = { id: "ans-daily-2026-12-19-one", deck: "daily", day: "2026-12-19", questionId: "q-002", who: "one", text: "x", choice: "", createdAt: 1, updatedAt: 1, syncState: "pending" };
  assertEqual(store.saveAnswers([answer]), true);
  assertEqual(createDatesStore(storage).loadAnswers(), { items: [answer], error: false });
  assertTrue("journey_answers_v1" in storage.data, "key");
  ["journey_date_plans_v1", "journey_date_ideas_v1", "journey_special_days_v1", "journey_wishes_v1"].forEach((key) => {
    assertTrue(!(key in storage.data), key + " stays absent");
  });
});

test("dates store: unreadable answers are backed up before an overwrite", () => {
  const storage = dtFakeStorage();
  storage.data.journey_answers_v1 = '{"not":"a list"}';
  const store = createDatesStore(storage);
  assertEqual(store.loadAnswers(), { items: [], error: true });
  assertEqual(store.saveAnswers([]), true);
  assertEqual(storage.data.journey_answers_v1_unreadable, '{"not":"a list"}');
});

test("dates store: the person on this phone is stored as a JSON string", () => {
  const storage = dtFakeStorage();
  const store = createDatesStore(storage);
  assertEqual(store.loadQuestionMe(), "");
  assertEqual(store.saveQuestionMe("two"), true);
  assertEqual(storage.data.journey_question_me_v1, '"two"');
  assertEqual(store.loadQuestionMe(), "two");
  storage.data.journey_question_me_v1 = '"three"';
  assertEqual(store.loadQuestionMe(), "");
  storage.data.journey_question_me_v1 = "{bad";
  assertEqual(store.loadQuestionMe(), "");
  store.saveQuestionMe("one");
  store.saveQuestionMe("x");
  assertEqual(store.loadQuestionMe(), "");
});
