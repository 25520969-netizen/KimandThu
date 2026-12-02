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
