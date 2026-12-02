// Hỏi nhau templates: reveal rules, escaping, wording, markup hygiene.

const QT_EVIL = '<img src=x onerror=alert(1)>"&\'';
const QT_NAMES = { one: "An", two: "Bình" };
const QT_PICTO = /\p{Extended_Pictographic}/u;

function qtVm(over) {
  return Object.assign({
    dayLabel: "T7 19/12", question: { id: "q-047", text: "Điều gì làm bạn cười hôm nay?" }, mode: "ask",
    names: { me: "An", them: "Bình" }, mine: null, theirs: null, form: null
  }, over || {});
}

function qtEntry(over) {
  return Object.assign({
    day: "2026-12-18", dayLabel: "T6 18/12/2026",
    daily: { question: { id: "q-046", text: "Câu hỏi hôm qua?" }, one: { text: "Của An" }, two: null }
  }, over || {});
}

function qtHas(html, parts) {
  parts.forEach((part) => assertTrue(html.indexOf(part) !== -1, "missing: " + part));
}

function qtLacks(html, parts) {
  parts.forEach((part) => assertEqual(html.indexOf(part), -1, "unexpected: " + part));
}

test("question templates: choose card and me line", () => {
  const html = questionChooseHtml(QT_NAMES);
  qtHas(html, ["Ai đang dùng điện thoại này?"]);
  assertTrue(html.indexOf('data-who="one"') < html.indexOf('data-who="two"'), "order");
  assertEqual((html.match(/data-action="q-me"/g) || []).length, 2);
  assertTrue(html.indexOf(">An<") < html.indexOf(">Bình<"), "names in order");
  const line = questionMeLineHtml("An");
  qtHas(line, ["Bạn đang trả lời với tên", "<strong>An</strong>", 'data-action="q-me-change"', 'aria-label="Đổi người đang trả lời"', ">Đổi<"]);
  qtLacks(line, ["<p"]);
});

test("question templates: ask shows the form and no answer", () => {
  const html = dailyQuestionCardHtml(qtVm());
  qtHas(html, ['data-deck="daily"', "Câu hỏi hôm nay · T7 19/12", "Điều gì làm bạn cười hôm nay?", 'id="q-daily-title" tabindex="-1"',
    '<form class="q-form" novalidate>', 'id="q-daily-input"', 'maxlength="300"', "Câu trả lời của bạn", "Lưu câu trả lời",
    "Bình chưa trả lời"]);
  assertTrue(/id="q-daily-error"[^>]*\shidden/.test(html), "error hidden");
  qtLacks(html, ['data-action="q-cancel"']);
});

test("question templates: ask with the partner's answer never prints it", () => {
  const html = dailyQuestionCardHtml(qtVm({ theirs: { text: "bí mật của Bình" } }));
  qtHas(html, ["Bình đã trả lời · Trả lời để xem nhé"]);
  qtLacks(html, ["bí mật"]);
});

test("question templates: hand-over form hides one's own answer", () => {
  const html = dailyQuestionCardHtml(qtVm({ mode: "wait", mine: { text: "câu của An" }, form: { for: "them", draft: "" } }));
  qtHas(html, ["Câu trả lời của Bình", "Đưa máy cho Bình trả lời nhé.", 'data-action="q-cancel"']);
  qtLacks(html, ["câu của An"]);
});

test("question templates: editing fills the textarea", () => {
  const html = dailyQuestionCardHtml(qtVm({ mode: "wait", mine: { text: "câu của An" }, form: { for: "me", draft: "câu của An" } }));
  qtHas(html, [">câu của An</textarea>", 'data-action="q-cancel"']);
});

test("question templates: wait shows own answer, edit and hand-over buttons", () => {
  const html = dailyQuestionCardHtml(qtVm({ mode: "wait", mine: { text: "câu của An", syncState: "pending" } }));
  qtHas(html, ["Bạn", 'class="hand q-answer__text"', "câu của An", "Chưa đồng bộ", 'data-action="q-edit"', ">Sửa<",
    'data-action="q-them"', "Bình trả lời trên máy này", "Đang chờ Bình trả lời"]);
  qtLacks(html, ["<form"]);
});

test("question templates: reveal shows both answers and locks", () => {
  const html = dailyQuestionCardHtml(qtVm({ mode: "reveal", mine: { text: "câu của An" }, theirs: { text: "câu của Bình" } }));
  qtHas(html, ["câu của An", "câu của Bình", "Hai đứa đã trả lời"]);
  assertTrue(html.indexOf("câu của An") < html.indexOf("câu của Bình"), "order");
  qtLacks(html, ["<form", "q-edit", "q-them", "Chưa đồng bộ"]);
});

test("question templates: history card, empty and error states", () => {
  const html = questionHistoryCardHtml(qtEntry(), QT_NAMES);
  qtHas(html, ['data-day="2026-12-18"', "T6 18/12/2026", "Câu hỏi hôm qua?", "Của An", "Chưa trả lời"]);
  const onlyDate = questionHistoryCardHtml(qtEntry({ daily: null }), QT_NAMES);
  qtHas(onlyDate, ["T6 18/12/2026"]);
  qtLacks(onlyDate, ["<h3", "q-answer"]);
  qtLacks(questionHistoryCardHtml(qtEntry({ daily: { question: null, one: null, two: null } }), QT_NAMES), ["<h3"]);
  const empty = questionsHistoryEmptyHtml();
  qtHas(empty, ["Chưa có câu hỏi nào đã qua", "Câu trả lời của hai đứa sẽ nằm ở đây từ ngày mai.", 'width="64"']);
  qtHas(questionsErrorHtml(), ['data-action="q-retry"', "Không tải được câu trả lời. Thử lại nhé.", "Thử lại"]);
});

function qtOutputs() {
  const evilVm = qtVm({ question: { id: "q-1", text: QT_EVIL }, names: { me: QT_EVIL, them: QT_EVIL }, mine: { text: QT_EVIL, syncState: "pending" },
    theirs: { text: QT_EVIL } });
  return [
    questionChooseHtml(QT_NAMES), questionMeLineHtml("An"), dailyQuestionCardHtml(qtVm()),
    dailyQuestionCardHtml(qtVm({ mode: "wait", mine: { text: "x" } })),
    dailyQuestionCardHtml(qtVm({ mode: "reveal", mine: { text: "x" }, theirs: { text: "y" } })),
    questionHistoryCardHtml(qtEntry(), QT_NAMES), questionsHistoryEmptyHtml(), questionsErrorHtml(),
    questionChooseHtml({ one: QT_EVIL, two: QT_EVIL }), questionMeLineHtml(QT_EVIL),
    dailyQuestionCardHtml(Object.assign({}, evilVm, { mode: "ask", mine: null })),
    dailyQuestionCardHtml(Object.assign({}, evilVm, { mode: "wait" })),
    dailyQuestionCardHtml(Object.assign({}, evilVm, { mode: "reveal" })),
    dailyQuestionCardHtml(Object.assign({}, evilVm, { mode: "wait", form: { for: "me", draft: QT_EVIL } })),
    questionHistoryCardHtml({ day: "2026-12-18", dayLabel: QT_EVIL, daily: { question: { id: "q", text: QT_EVIL }, one: { text: QT_EVIL }, two: { text: QT_EVIL } } },
      { one: QT_EVIL, two: QT_EVIL })
  ];
}

test("question templates: user text is escaped everywhere", () => {
  const evil = qtOutputs().slice(8);
  evil.forEach((html) => {
    assertEqual(html.indexOf("<img"), -1);
    assertTrue(html.indexOf("&lt;img") !== -1, "escaped text");
  });
});

test("question templates: markup hygiene", () => {
  qtOutputs().forEach((html) => {
    const withoutValues = html.replace(/"[^"]*"/g, '""');
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(withoutValues), false, "no handler attribute");
    assertEqual(html.indexOf("style="), -1, "no inline style");
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, "nested buttons");
    assertEqual(/Xoá|Huỷ|Hoàn thành/.test(html), false, "banned words");
    assertEqual(QT_PICTO.test(html), false, "emoji");
  });
});
