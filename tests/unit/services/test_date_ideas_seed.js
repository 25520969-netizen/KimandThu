// Built-in date ideas (seed).

const DS_CATEGORY_IDS = ["an-uong", "ngoai-troi", "o-nha", "sang-tao", "dac-biet"];
const DS_BUDGET_IDS = ["tiet-kiem", "vua-phai", "thoai-mai"];

test("seed: 36 entries with ids seed-001..seed-036 in order, unique", () => {
  assertEqual(DATE_IDEA_SEED.length, 36);
  const ids = DATE_IDEA_SEED.map((s) => s.id);
  assertEqual(ids, Array.from({ length: 36 }, (_, i) => "seed-" + String(i + 1).padStart(3, "0")));
  assertEqual(new Set(ids).size, 36);
});

test("seed: titles are unique", () => {
  assertEqual(new Set(DATE_IDEA_SEED.map((s) => s.title)).size, DATE_IDEA_SEED.length);
});

test("seed: every entry has title, known category and budget, string note", () => {
  DATE_IDEA_SEED.forEach((s) => {
    assertTrue(typeof s.title === "string" && s.title.trim().length > 0, s.id + " title");
    assertTrue(DS_CATEGORY_IDS.indexOf(s.category) !== -1, s.id + " category");
    assertTrue(DS_BUDGET_IDS.indexOf(s.budget) !== -1, s.id + " budget");
    assertTrue(typeof s.note === "string", s.id + " note");
  });
});

test("seed: category counts", () => {
  const counts = {};
  DATE_IDEA_SEED.forEach((s) => { counts[s.category] = (counts[s.category] || 0) + 1; });
  assertEqual(counts, { "an-uong": 8, "ngoai-troi": 8, "o-nha": 7, "sang-tao": 7, "dac-biet": 6 });
});

test("seed: no personal data in titles or notes", () => {
  DATE_IDEA_SEED.forEach((s) => {
    const text = s.title + " " + s.note;
    assertTrue(!/(^|[^\p{L}\p{M}])(Kim|Thư)(?![\p{L}\p{M}])/u.test(text), s.id + " names");
    assertTrue(!/@|https?:/.test(text), s.id + " link");
    assertTrue(!/\d{8,}/.test(text), s.id + " number");
  });
});

test("seed: lists and entries are frozen", () => {
  assertTrue(Object.isFrozen(DATE_IDEA_SEED), "seed");
  assertTrue(Object.isFrozen(DATE_IDEA_SEED[0]), "seed[0]");
  assertTrue(Object.isFrozen(DATE_IDEA_CATEGORIES), "categories");
  assertTrue(Object.isFrozen(DATE_IDEA_BUDGETS), "budgets");
});

test("seed: category and budget lists are exactly as specified", () => {
  assertEqual(DATE_IDEA_CATEGORIES, [
    { id: "an-uong", label: "Ăn uống" },
    { id: "ngoai-troi", label: "Ngoài trời" },
    { id: "o-nha", label: "Ở nhà" },
    { id: "sang-tao", label: "Sáng tạo" },
    { id: "dac-biet", label: "Dịp đặc biệt" }
  ]);
  assertEqual(DATE_IDEA_BUDGETS, [
    { id: "tiet-kiem", label: "Tiết kiệm" },
    { id: "vua-phai", label: "Vừa phải" },
    { id: "thoai-mai", label: "Thoải mái" }
  ]);
});
