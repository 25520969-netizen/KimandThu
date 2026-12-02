// Question seed (Hỏi nhau): content rules checked by tests.

const QD_BANNED = ["kinh nguyệt", "người yêu cũ", "chia tay", "rượu", "bia", "tình dục"];

test("question seed: 60 daily questions with stable ids", () => {
  assertEqual(DAILY_QUESTIONS.length, 60);
  DAILY_QUESTIONS.forEach((q, i) => assertEqual(q.id, "q-" + String(i + 1).padStart(3, "0")));
  assertEqual(new Set(DAILY_QUESTIONS.map((q) => q.id)).size, 60);
});

test("question seed: texts are unique, short and end with a question mark", () => {
  assertEqual(new Set(DAILY_QUESTIONS.map((q) => q.text)).size, 60);
  DAILY_QUESTIONS.forEach((q) => {
    assertTrue(typeof q.text === "string" && q.text.length > 0, q.id + " empty");
    assertTrue(q.text.length <= 120, q.id + " length");
    assertTrue(q.text.endsWith("?"), q.id + " question mark");
  });
});

test("question seed: no personal data, emoji or banned subjects", () => {
  DAILY_QUESTIONS.forEach((q) => {
    assertTrue(!/(^|[^\p{L}\p{M}])(Kim|Thư)(?![\p{L}\p{M}])/u.test(q.text), q.id + " names");
    assertTrue(!/@|https?:/.test(q.text), q.id + " link");
    assertTrue(!/\d{8,}/.test(q.text), q.id + " number");
    assertTrue(!/\p{Extended_Pictographic}/u.test(q.text), q.id + " emoji");
    const lower = q.text.toLowerCase();
    QD_BANNED.forEach((word) => assertTrue(!lower.includes(word), q.id + " banned " + word));
  });
});

test("question seed: lists and entries are frozen", () => {
  assertTrue(Object.isFrozen(DAILY_QUESTIONS), "list");
  assertTrue(Object.isFrozen(DAILY_QUESTIONS[0]), "entry");
});

test("question seed: today and yesterday map to fixed questions", () => {
  assertEqual(dailyItemFor(DAILY_QUESTIONS, "2026-12-19").id, "q-047");
  assertEqual(dailyItemFor(DAILY_QUESTIONS, "2026-12-18").id, "q-046");
});

// ---------- Task 2.1: PICK_QUESTIONS ----------

test("question seed: 40 either-or pairs with stable ids", () => {
  assertEqual(PICK_QUESTIONS.length, 40);
  PICK_QUESTIONS.forEach((q, i) => assertEqual(q.id, "p-" + String(i + 1).padStart(3, "0")));
  assertEqual(new Set(PICK_QUESTIONS.map((q) => q.id)).size, 40);
});

test("question seed: pair options are short, different and unique", () => {
  PICK_QUESTIONS.forEach((q) => {
    [q.a, q.b].forEach((option) => {
      assertTrue(typeof option === "string" && option.length > 0, q.id + " empty");
      assertTrue(option.length <= 40, q.id + " length");
      assertTrue(option.indexOf("?") === -1, q.id + " question mark");
    });
    assertTrue(q.a !== q.b, q.id + " same options");
  });
  assertEqual(new Set(PICK_QUESTIONS.map((q) => q.a + "|" + q.b)).size, 40);
});

test("question seed: pairs hold no personal data, emoji or banned subjects", () => {
  PICK_QUESTIONS.forEach((q) => {
    const text = q.a + " " + q.b;
    assertTrue(!/(^|[^\p{L}\p{M}])(Kim|Thư)(?![\p{L}\p{M}])/u.test(text), q.id + " names");
    assertTrue(!/@|https?:/.test(text), q.id + " link");
    assertTrue(!/\d{8,}/.test(text), q.id + " number");
    assertTrue(!/\p{Extended_Pictographic}/u.test(text), q.id + " emoji");
    const lower = text.toLowerCase();
    QD_BANNED.forEach((word) => assertTrue(!lower.includes(word), q.id + " banned " + word));
  });
});

test("question seed: pairs are frozen and today maps to p-007", () => {
  assertTrue(Object.isFrozen(PICK_QUESTIONS), "list");
  assertTrue(Object.isFrozen(PICK_QUESTIONS[0]), "entry");
  assertEqual(dailyItemFor(PICK_QUESTIONS, "2026-12-19").id, "p-007");
});

// ---------- Task 2.2: truth and dare cards ----------

test("question seed: 20 truth and 20 dare cards with stable ids", () => {
  assertEqual(TRUTH_CARDS.length, 20);
  assertEqual(DARE_CARDS.length, 20);
  TRUTH_CARDS.forEach((c, i) => assertEqual(c.id, "t-" + String(i + 1).padStart(3, "0")));
  DARE_CARDS.forEach((c, i) => assertEqual(c.id, "d-" + String(i + 1).padStart(3, "0")));
});

test("question seed: game card texts are unique, short and end correctly", () => {
  const all = TRUTH_CARDS.concat(DARE_CARDS);
  assertEqual(new Set(all.map((c) => c.text)).size, 40);
  all.forEach((c) => assertTrue(c.text.length > 0 && c.text.length <= 140, c.id + " length"));
  TRUTH_CARDS.forEach((c) => assertTrue(c.text.endsWith("?"), c.id + " question mark"));
  DARE_CARDS.forEach((c) => assertTrue(c.text.endsWith("."), c.id + " full stop"));
});

test("question seed: game cards hold no personal data, emoji or banned subjects", () => {
  TRUTH_CARDS.concat(DARE_CARDS).forEach((c) => {
    assertTrue(!/(^|[^\p{L}\p{M}])(Kim|Thư)(?![\p{L}\p{M}])/u.test(c.text), c.id + " names");
    assertTrue(!/@|https?:/.test(c.text), c.id + " link");
    assertTrue(!/\d{8,}/.test(c.text), c.id + " number");
    assertTrue(!/\p{Extended_Pictographic}/u.test(c.text), c.id + " emoji");
    const lower = c.text.toLowerCase();
    QD_BANNED.forEach((word) => assertTrue(!lower.includes(word), c.id + " banned " + word));
  });
  [TRUTH_CARDS, DARE_CARDS].forEach((list) => {
    assertTrue(Object.isFrozen(list), "list");
    assertTrue(Object.isFrozen(list[0]), "entry");
  });
});
