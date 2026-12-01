// Hẹn hò templates: escaping, behaviour, empty/error wording, markup hygiene.

const DT_EVIL = '<img src=x onerror=alert(1)>"&\'';
const DT_PICTO = /\p{Extended_Pictographic}/u;

function dtIdea(extra) {
  return Object.assign({ id: "seed-001", source: "seed", title: "Picnic", category: "ngoai-troi", budget: "tiet-kiem",
    note: "Mang đệm", placeId: "", favorite: false, hidden: false, pending: false, createdAt: 0 }, extra || {});
}

test("date templates: user text in an idea card is escaped everywhere", () => {
  const html = ideaCardHtml(dtIdea({ id: "idea-1", source: "own", title: DT_EVIL, note: DT_EVIL }), { placeName: DT_EVIL });
  assertEqual(html.indexOf("<img"), -1);
  assertTrue(html.indexOf("&lt;img") !== -1, "escaped text");
  assertTrue(html.indexOf("&quot;") !== -1, "quotes escaped");
  assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), false, "no handler attribute inside a tag");
});

test("date templates: placeOptionsHtml escapes names and the missing name", () => {
  const html = placeOptionsHtml([{ id: "p1", name: DT_EVIL, visited: false }], "p1", DT_EVIL);
  assertEqual(html.indexOf("<img"), -1);
  assertTrue(html.indexOf("&lt;img") !== -1);
  assertTrue(html.indexOf("(đã xóa khỏi Nơi muốn đến)") !== -1);
});

test("date templates: placeOptionsHtml orders unvisited before visited", () => {
  const html = placeOptionsHtml([{ id: "a", name: "Đã đi", visited: true }, { id: "b", name: "Chưa đi", visited: false }], "", "");
  assertTrue(html.indexOf("Chưa chọn") < html.indexOf("Chưa đi"));
  assertTrue(html.indexOf("Chưa đi") < html.indexOf("Đã đi"));
  assertEqual(html.indexOf("__missing__"), -1);
  assertEqual(placeOptionsHtml(undefined, "", "").indexOf("Chưa chọn") !== -1, true);
});

test("date templates: star toggle shows pressed state and a filled glyph", () => {
  const off = ideaCardHtml(dtIdea());
  const on = ideaCardHtml(dtIdea({ favorite: true }));
  assertTrue(off.indexOf('aria-pressed="false"') !== -1 && off.indexOf('fill="none"') !== -1);
  assertTrue(on.indexOf('aria-pressed="true"') !== -1 && on.indexOf('fill="currentColor"') !== -1);
  assertTrue(on.indexOf('aria-label="Yêu thích"') !== -1);
});

test("date templates: own tag and pending status only for own ideas", () => {
  const own = ideaCardHtml(dtIdea({ source: "own", id: "idea-1", pending: true }));
  const seed = ideaCardHtml(dtIdea({ pending: true }));
  assertTrue(own.indexOf("Của hai đứa") !== -1 && own.indexOf("Chưa đồng bộ") !== -1);
  assertEqual(seed.indexOf("Của hai đứa"), -1);
  assertEqual(seed.indexOf("Chưa đồng bộ"), -1);
  assertEqual(ideaCardHtml(dtIdea({ source: "own", id: "idea-1" })).indexOf("Chưa đồng bộ"), -1);
});

test("date templates: a hidden card offers Hiện lại and no star or menu", () => {
  const html = ideaCardHtml(dtIdea({ hidden: true }));
  assertTrue(html.indexOf("Hiện lại") !== -1 && html.indexOf('data-action="restore-idea"') !== -1);
  assertEqual(html.indexOf("star-btn"), -1);
  assertEqual(html.indexOf("idea-menu"), -1);
  assertTrue(ideaCardHtml(dtIdea()).indexOf('data-action="idea-menu"') !== -1);
});

test("date templates: tags show category, budget and place only when present", () => {
  const html = ideaCardHtml(dtIdea({ budget: "" }), { placeName: "" });
  assertTrue(html.indexOf("Ngoài trời") !== -1);
  assertEqual(html.indexOf("tag--plain"), -1);
  assertTrue(ideaCardHtml(dtIdea(), { placeName: "Hồ Tây" }).indexOf("Hồ Tây") !== -1);
  assertEqual(ideaCardHtml(dtIdea({ note: "" })).indexOf("idea-card__note"), -1);
});

test("date templates: chips are single choice with one pressed", () => {
  [ideaCategoryChipsHtml("o-nha"), ideaBudgetChipsHtml("vua-phai"), ideaCategoryChipsHtml("yeu-thich")].forEach((html) => {
    assertEqual((html.match(/aria-pressed="true"/g) || []).length, 1);
  });
  assertEqual((ideaCategoryChipsHtml("all").match(/data-idea-category=/g) || []).length, 7);
  assertEqual((ideaBudgetChipsHtml("all").match(/data-idea-budget=/g) || []).length, 4);
  assertTrue(ideaBudgetChipsHtml("all").indexOf("Chi phí") !== -1);
});

test("date templates: empty and error wording follows the spec", () => {
  assertTrue(ideasEmptyHtml("filter").indexOf("Chưa có ý tưởng nào ở đây") !== -1);
  assertTrue(ideasEmptyHtml("filter").indexOf('data-action="reset-filters"') !== -1);
  assertTrue(ideasEmptyHtml("filter").indexOf('data-action="add-idea"') !== -1);
  assertTrue(ideasEmptyHtml("favorites").indexOf("Chưa có ý tưởng yêu thích") !== -1);
  assertTrue(ideasEmptyHtml("all-hidden").indexOf("Hiện lại tất cả") !== -1);
  assertTrue(plansEmptyHtml("upcoming").indexOf("Chưa có buổi hẹn nào") !== -1);
  assertTrue(plansEmptyHtml("upcoming").indexOf('data-action="show-ideas"') !== -1);
  assertTrue(plansEmptyHtml("past").indexOf("Chưa có buổi hẹn nào đã qua") !== -1);
  assertTrue(datesErrorHtml("plans").indexOf("Không tải được buổi hẹn. Thử lại nhé.") !== -1);
  assertTrue(datesErrorHtml("ideas").indexOf("Không tải được ý tưởng. Thử lại nhé.") !== -1);
  assertTrue(datesErrorHtml("ideas").indexOf('data-action="retry-ideas"') !== -1);
});

test("date templates: hidden toggle and meta text", () => {
  assertTrue(hiddenIdeasToggleHtml(3, false).indexOf("Đã ẩn 3 ý tưởng · Xem") !== -1);
  assertTrue(hiddenIdeasToggleHtml(3, true).indexOf("Đóng") !== -1);
  assertEqual(ideaMetaText(dtIdea()), "Ngoài trời · Tiết kiệm");
  assertEqual(ideaMetaText(dtIdea({ budget: "" })), "Ngoài trời");
  assertTrue(selectOptionsHtml([{ value: "a", label: DT_EVIL }], "a").indexOf("&lt;img") !== -1);
});

test("date templates: no handler attribute and no emoji in any output", () => {
  const outputs = [ideaCardHtml(dtIdea()), ideaCardHtml(dtIdea({ hidden: true })), ideaCategoryChipsHtml("all"),
    ideaBudgetChipsHtml("all"), ideasEmptyHtml("filter"), ideasEmptyHtml("favorites"), ideasEmptyHtml("all-hidden"),
    plansEmptyHtml("upcoming"), plansEmptyHtml("past"), datesErrorHtml("plans"), datesErrorHtml("ideas"),
    hiddenIdeasToggleHtml(2, true), placeOptionsHtml([], "", "x")];
  outputs.forEach((html) => {
    assertEqual(/\son[a-z]+\s*=/.test(html), false);
    assertEqual(DT_PICTO.test(html), false);
  });
});
