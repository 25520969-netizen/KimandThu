// Date ideas service (pure).

const DI_SEED_JSON = JSON.stringify(DATE_IDEA_SEED);
const DI_OWN = (id, extra) => Object.assign({
  id: id, source: "own", title: "T " + id, category: "an-uong", budget: "", note: "", placeId: "",
  favorite: false, createdAt: 1000, updatedAt: 1000
}, extra || {});

test("ideas: isSeedIdeaId", () => {
  assertTrue(isSeedIdeaId("seed-001"), "seed-001");
  assertTrue(!isSeedIdeaId("seed-1"), "seed-1");
  assertTrue(!isSeedIdeaId("idea-1-a"), "own");
});

test("ideas: normalizeIdeaFields trims, clamps, defaults", () => {
  const n = normalizeIdeaFields({ title: "  " + "a".repeat(90) + " ", category: "zzz", budget: "zzz", note: "b".repeat(250), placeId: " p1 " });
  assertEqual(n.title.length, 80);
  assertEqual(n.category, "an-uong");
  assertEqual(n.budget, "");
  assertEqual(n.note.length, 200);
  assertEqual(n.placeId, "p1");
  assertEqual(normalizeIdeaFields({ title: "x", category: "o-nha", budget: "vua-phai" }).category, "o-nha");
  assertEqual(normalizeIdeaFields({ title: "x", category: "o-nha", budget: "vua-phai" }).budget, "vua-phai");
});

test("ideas: createOwnIdea and empty title", () => {
  const idea = createOwnIdea({ title: " Đi dạo " }, { id: "idea-1-a", now: 5000 });
  assertEqual(idea.id, "idea-1-a");
  assertEqual(idea.source, "own");
  assertEqual(idea.title, "Đi dạo");
  assertEqual(idea.favorite, false);
  assertEqual(idea.createdAt, 5000);
  assertEqual(idea.updatedAt, 5000);
  assertThrows(() => createOwnIdea({ title: "   " }, { id: "x", now: 1 }), "empty title");
});

test("ideas: updateOwnIdea keeps favorite/createdAt, ignores seed ids, throws on empty title", () => {
  const records = [DI_OWN("a", { favorite: true, createdAt: 10 })];
  const next = updateOwnIdea(records, "a", { title: "Mới", category: "o-nha" }, 99);
  assertEqual(next[0].title, "Mới");
  assertEqual(next[0].favorite, true);
  assertEqual(next[0].createdAt, 10);
  assertEqual(next[0].updatedAt, 99);
  assertEqual(next[0].source, "own");
  assertEqual(records[0].title, "T a");
  assertEqual(updateOwnIdea(records, "seed-001", { title: "X" }, 99), records);
  assertEqual(updateOwnIdea(records, "nope", { title: "X" }, 99), records);
  assertThrows(() => updateOwnIdea(records, "a", { title: " " }, 99), "empty title");
});

test("ideas: removeOwnIdea ignores seed ids", () => {
  const records = [DI_OWN("a"), { id: "seed-001", source: "seed", favorite: true, hidden: false, updatedAt: 1 }];
  assertEqual(removeOwnIdea(records, "a").length, 1);
  assertEqual(removeOwnIdea(records, "seed-001").length, 2);
});

test("ideas: favourite on own and on seed (one state record)", () => {
  let records = [DI_OWN("a")];
  let r = setIdeaFavorite(records, "a", true, 50);
  assertEqual(r.record.favorite, true);
  assertEqual(r.record.updatedAt, 50);
  assertEqual(records[0].favorite, false);
  r = setIdeaFavorite([], "seed-002", true, 60);
  assertEqual(r.records.length, 1);
  assertEqual(r.record, { id: "seed-002", source: "seed", favorite: true, hidden: false, updatedAt: 60 });
  const again = setIdeaFavorite(r.records, "seed-002", false, 70);
  assertEqual(again.records.length, 1);
  assertEqual(again.record.favorite, false);
  assertEqual(setIdeaFavorite([], "idea-unknown", true, 1).record, null);
});

test("ideas: hide, unhide, unhideAll", () => {
  let r = setSeedIdeaHidden([], "seed-003", true, 10);
  assertEqual(r.record.hidden, true);
  r = setIdeaFavorite(r.records, "seed-003", true, 11);
  assertEqual(r.record.hidden, true);
  const withOther = r.records.concat([{ id: "seed-004", source: "seed", favorite: true, hidden: false, updatedAt: 1 }]);
  const all = unhideAllSeedIdeas(withOther, 20);
  assertEqual(all.changed.length, 1);
  assertEqual(all.changed[0].id, "seed-003");
  assertEqual(all.changed[0].hidden, false);
  assertEqual(all.changed[0].favorite, true);
  assertEqual(all.records.length, 2);
  assertEqual(setSeedIdeaHidden(all.records, "seed-003", true, 30).records.length, 2);
  assertThrows(() => setSeedIdeaHidden([], "idea-1", true, 1), "non-seed");
});

test("ideas: the seed is never mutated; copy fields are independent", () => {
  let records = [DI_OWN("a")];
  records = setIdeaFavorite(records, "seed-001", true, 1).records;
  records = setSeedIdeaHidden(records, "seed-002", true, 2).records;
  records = unhideAllSeedIdeas(records, 3).records;
  buildIdeaList(DATE_IDEA_SEED, records);
  const copy = seedIdeaCopyFields(DATE_IDEA_SEED[0]);
  copy.title = "changed";
  assertEqual(copy.placeId, "");
  assertEqual(JSON.stringify(DATE_IDEA_SEED), DI_SEED_JSON);
});

test("ideas: buildIdeaList order and pending flag", () => {
  const records = [
    DI_OWN("old", { createdAt: 100 }),
    DI_OWN("new", { createdAt: 300, syncState: "pending" }),
    DI_OWN("fav", { createdAt: 200, favorite: true }),
    { id: "seed-005", source: "seed", favorite: true, hidden: false, updatedAt: 1, syncState: "pending" }
  ];
  const list = buildIdeaList(DATE_IDEA_SEED, records);
  assertEqual(list.length, 39);
  assertEqual(list.slice(0, 5).map((i) => i.id), ["fav", "seed-005", "new", "old", "seed-001"]);
  assertEqual(list[2].pending, true);
  assertEqual(list[1].pending, false);
  assertEqual(list[1].source, "seed");
  assertEqual(list[3].pending, false);
});

test("ideas: filterIdeaList", () => {
  const records = [
    DI_OWN("o1", { category: "o-nha", budget: "vua-phai", favorite: true }),
    setSeedIdeaHidden([], "seed-001", true, 1).record,
    { id: "seed-009", source: "seed", favorite: true, hidden: false, updatedAt: 1 }
  ];
  const list = buildIdeaList(DATE_IDEA_SEED, records);
  assertEqual(filterIdeaList(list, { category: "all", budget: "all" }).length, 36);
  assertTrue(filterIdeaList(list, { category: "all", budget: "all" }).every((i) => i.id !== "seed-001"), "hidden");
  assertEqual(filterIdeaList(list, { category: "an-uong", budget: "all" }).length, 7);
  assertEqual(filterIdeaList(list, { category: "ngoai-troi", budget: "all" }).length, 8);
  assertEqual(filterIdeaList(list, { category: "sang-tao", budget: "all" }).length, 7);
  assertEqual(filterIdeaList(list, { category: "dac-biet", budget: "all" }).length, 6);
  assertEqual(filterIdeaList(list, { category: "o-nha", budget: "all" }).length, 8);
  assertEqual(filterIdeaList(list, { category: "yeu-thich", budget: "all" }).map((i) => i.id), ["o1", "seed-009"]);
  assertEqual(filterIdeaList(list, { category: "o-nha", budget: "vua-phai" }).map((i) => i.id), ["o1"]);
  assertEqual(filterIdeaList(list, { category: "all", budget: "thoai-mai" }).length, 5);
  assertEqual(hiddenIdeaList(list).map((i) => i.id), ["seed-001"]);
});

test("ideas: pickRandomIdea basics", () => {
  const c = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assertEqual(pickRandomIdea([], [], () => 0), null);
  assertEqual(pickRandomIdea(c, ["a"], () => 0).id, "b");
  assertEqual(pickRandomIdea(c, [], () => 1).id, "c");
  assertEqual(pickRandomIdea([{ id: "a" }], ["a"], () => 0.5).id, "a");
});

test("ideas: pickRandomIdea never repeats within the recent window", () => {
  let s = 42;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = Array.from({ length: 10 }, (_, i) => ({ id: "i" + i }));
  let recent = [];
  const picks = [];
  for (let n = 0; n < 200; n += 1) {
    const p = pickRandomIdea(c, recent, rnd);
    const previous = picks.slice(-5);
    assertTrue(previous.indexOf(p.id) === -1, "repeat at " + n);
    picks.push(p.id);
    recent = rememberShownIdea(recent, p.id);
  }
});

test("ideas: two candidates never repeat twice in a row", () => {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = [{ id: "a" }, { id: "b" }];
  let recent = [];
  let last = "";
  for (let n = 0; n < 50; n += 1) {
    const p = pickRandomIdea(c, recent, rnd);
    assertTrue(p.id !== last, "repeat at " + n);
    last = p.id;
    recent = rememberShownIdea(recent, p.id);
  }
});

test("ideas: rememberShownIdea dedupes and trims", () => {
  assertEqual(rememberShownIdea(["a", "b", "c"], "a"), ["b", "c", "a"]);
  assertEqual(rememberShownIdea(["a", "b", "c", "d", "e"], "f"), ["b", "c", "d", "e", "f"]);
  assertEqual(rememberShownIdea(["a", "b"], "c", 2), ["b", "c"]);
  assertEqual(IDEA_RECENT_WINDOW, 5);
});

test("ideas: dateIdeaPayload for own and seed records (M4)", () => {
  const own = DI_OWN("idea-1", { favorite: true, syncState: "pending", updatedAt: 9, passcode: "correct-horse-battery", hidden: true });
  const p = dateIdeaPayload(own);
  assertEqual(p, { type: "date_idea", id: "idea-1", source: "own", title: "T idea-1", category: "an-uong", budget: "",
    note: "", placeId: "", favorite: true, hidden: false, createdAt: 1000 });
  const seed = { id: "seed-003", source: "seed", favorite: "yes", hidden: true, updatedAt: 7, syncState: "pending", passcode: "x" };
  assertEqual(dateIdeaPayload(seed), { type: "date_idea", id: "seed-003", source: "seed", favorite: false, hidden: true });
});
