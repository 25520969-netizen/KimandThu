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

// ---------- Task 2.1: either-or card ----------

function qtPickVm(over) {
  return Object.assign({
    dayLabel: "T7 19/12", question: { id: "p-007", a: "Đi biển", b: "Đi núi" }, mode: "ask",
    names: { me: "An", them: "Bình" }, mine: null, theirs: null, form: null
  }, over || {});
}

test("question templates: either-or ask shows two options and no pick label", () => {
  const html = pickQuestionCardHtml(qtPickVm());
  qtHas(html, ['data-deck="pick"', "Bạn chọn gì? · T7 19/12", "Đi biển hay Đi núi?", 'id="q-pick-title"', 'role="group" aria-label="Chọn một"',
    "Bình chưa chọn"]);
  assertTrue(html.indexOf('data-choice="a"') < html.indexOf('data-choice="b"'), "order");
  assertEqual((html.match(/data-action="q-pick"/g) || []).length, 2);
  assertEqual((html.match(/aria-pressed="false"/g) || []).length, 2);
  const withTheirs = pickQuestionCardHtml(qtPickVm({ theirs: { choice: "b" } }));
  qtHas(withTheirs, ["Bình đã chọn · Chọn để xem nhé"]);
  qtLacks(withTheirs, ["<strong>"]);
});

test("question templates: either-or hand-over and edit forms", () => {
  const them = pickQuestionCardHtml(qtPickVm({ mode: "wait", mine: { choice: "a" }, form: { for: "them", draft: "" } }));
  qtHas(them, ["Đưa máy cho Bình chọn nhé. Lựa chọn của bạn đang được giấu.", 'data-action="q-cancel"']);
  qtLacks(them, ["Bạn chọn:"]);
  const edit = pickQuestionCardHtml(qtPickVm({ mode: "wait", mine: { choice: "a" }, form: { for: "me", draft: "a" } }));
  assertTrue(/data-choice="a" aria-pressed="true"/.test(edit), "a pressed");
  qtHas(edit, ['data-action="q-cancel"']);
});

test("question templates: either-or wait and reveal", () => {
  const wait = pickQuestionCardHtml(qtPickVm({ mode: "wait", mine: { choice: "a", syncState: "pending" } }));
  qtHas(wait, ["Bạn chọn: <strong>Đi biển</strong>", "Chưa đồng bộ", "Đổi lựa chọn", 'data-action="q-edit"', "Bình chọn trên máy này",
    'data-action="q-them"', "Đang chờ Bình chọn"]);
  const same = pickQuestionCardHtml(qtPickVm({ mode: "reveal", mine: { choice: "a" }, theirs: { choice: "a" } }));
  qtHas(same, ["Hai đứa cùng chọn"]);
  const diff = pickQuestionCardHtml(qtPickVm({ mode: "reveal", mine: { choice: "a" }, theirs: { choice: "b" } }));
  qtHas(diff, ["An: <strong>Đi biển</strong>", "Bình: <strong>Đi núi</strong>", "Mỗi đứa một ý"]);
  qtLacks(diff, ["Hai đứa cùng chọn", 'data-action="q-edit"', "<form"]);
});

test("question templates: history card shows the either-or", () => {
  const entry = qtEntry({ pick: { question: { id: "p-007", a: "Đi biển", b: "Đi núi" }, one: { choice: "a" }, two: null } });
  const html = questionHistoryCardHtml(entry, QT_NAMES);
  qtHas(html, ["q-history__pick", "Bạn chọn gì?", "Đi biển hay Đi núi?", "An: Đi biển", "Bình: Chưa chọn"]);
  const both = questionHistoryCardHtml(qtEntry({ pick: { question: null, one: { choice: "b" }, two: { choice: "b" } } }), QT_NAMES);
  qtHas(both, ["Hai đứa cùng chọn"]);
  qtLacks(questionHistoryCardHtml(qtEntry({ pick: null }), QT_NAMES), ["q-history__pick"]);
});

test("question templates: either-or escaping and hygiene", () => {
  const evil = pickQuestionCardHtml(qtPickVm({ question: { id: "p", a: QT_EVIL, b: QT_EVIL }, names: { me: QT_EVIL, them: QT_EVIL },
    mode: "reveal", mine: { choice: "a" }, theirs: { choice: "b" } }));
  qtLacks(evil, ["<img"]);
  qtHas(evil, ["&lt;img"]);
  [evil, pickQuestionCardHtml(qtPickVm()), pickQuestionCardHtml(qtPickVm({ mode: "wait", mine: { choice: "a" } })),
    questionHistoryCardHtml(qtEntry({ pick: { question: { id: "p", a: QT_EVIL, b: "b" }, one: { choice: "a" }, two: { choice: "b" } } }), QT_NAMES)
  ].forEach((html) => {
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(html.replace(/"[^"]*"/g, '""')), false, "no handler attribute");
    assertEqual(html.indexOf("style="), -1);
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, "nested buttons");
    assertEqual(/Xoá|Huỷ|Hoàn thành/.test(html), false);
    assertEqual(QT_PICTO.test(html), false);
  });
});

// ---------- Task 2.2: games ----------

test("question templates: game panel before the first draw", () => {
  const html = questionGameHtml({ card: null });
  qtHas(html, ["Thật lòng hay thử thách", "Hai đứa thay phiên bốc một lá rồi làm theo nhé.", "Chọn một lá để bắt đầu.", 'role="status"']);
  assertTrue(html.indexOf('data-kind="truth"') < html.indexOf('data-kind="dare"'), "order");
  assertEqual((html.match(/data-action="q-draw"/g) || []).length, 2);
  qtLacks(html, ['id="q-game-text"']);
});

test("question templates: game card, escaping and hygiene", () => {
  const html = questionGameHtml({ card: { kind: "dare", text: "Hát một câu." } });
  qtHas(html, ["Thử thách", 'id="q-game-text"', "Thử thách: Hát một câu."]);
  qtHas(questionGameHtml({ card: { kind: "truth", text: "Ai?" } }), ["Thật lòng: Ai?"]);
  const evil = questionGameHtml({ card: { kind: "truth", text: QT_EVIL } });
  qtLacks(evil, ["<img"]);
  qtHas(evil, ["&lt;img"]);
  [html, evil, questionGameHtml({ card: null })].forEach((out) => {
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(out.replace(/"[^"]*"/g, '""')), false, "no handler attribute");
    assertEqual(out.indexOf("style="), -1);
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(out), false, "nested buttons");
    assertEqual(QT_PICTO.test(out), false);
  });
});

// ---------- Task 2.3: summary and home card ----------

test("question templates: history summary line", () => {
  qtHas(questionSummaryHtml({ days: 3, bothDaily: 2, bothPick: 2, samePick: 1 }), ["Hai đứa đã cùng trả lời 2 câu hỏi · Cùng chọn 1/2 lần", "q-summary"]);
  qtLacks(questionSummaryHtml({ days: 1, bothDaily: 1, bothPick: 0, samePick: 0 }), ["Cùng chọn"]);
  assertEqual(questionSummaryHtml({ days: 0, bothDaily: 0, bothPick: 0, samePick: 0 }), "");
});

test("question templates: home card", () => {
  const html = questionHomeCardHtml({ text: "Điều gì làm bạn cười?", line: "Hai đứa chưa ai trả lời" });
  qtHas(html, ['class="otd-row question-home-card"', "Câu hỏi hôm nay", "Điều gì làm bạn cười?", "Hai đứa chưa ai trả lời", "<svg",
    'aria-label="Câu hỏi hôm nay: Điều gì làm bạn cười?. Hai đứa chưa ai trả lời"']);
  const evil = questionHomeCardHtml({ text: QT_EVIL, line: QT_EVIL });
  qtLacks(evil, ["<img"]);
  qtHas(evil, ["&lt;img"]);
  [html, evil].forEach((out) => {
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(out.replace(/"[^"]*"/g, '""')), false, "no handler attribute");
    assertEqual(out.indexOf("style="), -1);
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(out), false, "nested buttons");
    assertEqual(QT_PICTO.test(out), false);
  });
});
