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

// ---------- plan templates (Task 3.1) ----------

const DT_TODAY = "2026-12-19";

function dtPlan(extra) {
  return Object.assign({ id: "plan-1", title: "Picnic", date: "2026-12-22", time: "17:30", placeId: "", placeName: "", checklist: [],
    budget: "", notes: "", status: "planned", ideaId: "", ideaTitle: "", memoryId: "", createdAt: 1, updatedAt: 1 }, extra || {});
}

function dtCard(plan, extra) {
  return datePlanCardHtml(plan, Object.assign({ todayIso: DT_TODAY, variant: "upcoming", place: null, memoryId: "" }, extra || {}));
}

test("date plan templates: UI-27 user text is inert in the card, detail, checklist, aria-labels and home card", () => {
  const evil = dtPlan({ title: DT_EVIL, placeName: DT_EVIL, budget: DT_EVIL, notes: DT_EVIL, checklist: [{ text: DT_EVIL, done: false }] });
  const outputs = [
    dtCard(evil, { place: { name: DT_EVIL, deleted: false } }),
    dtCard(evil, { place: { name: DT_EVIL, deleted: true }, variant: "past" }),
    planDetailBodyHtml(evil, { place: { name: DT_EVIL, deleted: false, mapsUrl: "" } }),
    planDetailBodyHtml(evil, { place: { name: DT_EVIL, deleted: true } }),
    checklistEditorRowHtml({ text: DT_EVIL, done: true }, 0),
    homeDatePlanCardHtml(evil, { todayIso: DT_TODAY })
  ];
  outputs.forEach((html) => {
    assertEqual(html.indexOf("<img"), -1);
    assertTrue(html.indexOf("&lt;img") !== -1, "escaped text");
    const withoutValues = html.replace(/"[^"]*"/g, '""');
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(withoutValues), false, "no handler attribute inside a tag");
  });
  assertTrue(dtCard(evil).indexOf('aria-label="&lt;img') !== -1, "aria-label of the open button");
  assertTrue(checklistEditorRowHtml({ text: DT_EVIL, done: false }, 0).indexOf('aria-label="Bỏ: &lt;img') !== -1);
});

test("date plan templates: UI-6 the open button holds one button and the actions sit outside it", () => {
  const html = dtCard(dtPlan());
  const open = html.slice(html.indexOf('<button type="button" class="date-card__open"'), html.indexOf("</button>") + 9);
  assertEqual((open.match(/<button/g) || []).length, 1);
  assertTrue(html.indexOf('<div class="date-card__actions">') > open.length, "actions after the open button");
  assertTrue(html.indexOf('data-action="plan-done"') > open.length && html.indexOf('data-action="plan-menu"') > open.length);
  assertTrue(html.indexOf('aria-label="Picnic, Thứ Ba 22/12/2026 17:30"') !== -1, html);
});

test("date plan templates: UI-6 time, place, pill, checklist and pending appear only when they apply", () => {
  const bare = dtCard(dtPlan({ time: "" }));
  assertEqual(bare.indexOf("date-card__meta"), -1);
  assertEqual(bare.indexOf("đã chuẩn bị"), -1);
  assertEqual(bare.indexOf("Chưa đồng bộ"), -1);
  const full = dtCard(dtPlan({ checklist: [{ text: "a", done: true }, { text: "b", done: false }], syncState: "pending" }),
    { place: { name: "Hồ Tây", deleted: false } });
  assertTrue(full.indexOf("17:30") !== -1 && full.indexOf("Hồ Tây") !== -1);
  assertTrue(full.indexOf("1/2 đã chuẩn bị") !== -1 && full.indexOf("Chưa đồng bộ") !== -1);
  assertEqual(dtCard(dtPlan({ time: "" }), { place: { name: "Hồ Tây", deleted: false } }).indexOf("17:30"), -1);
  assertTrue(dtCard(dtPlan({ date: "2026-12-21" })).indexOf("Còn 2 ngày") !== -1);
  assertTrue(dtCard(dtPlan({ date: "2027-01-18" })).indexOf("Còn 30 ngày") !== -1);
  assertEqual(dtCard(dtPlan({ date: "2027-01-19" })).indexOf("date-pill"), -1);
  assertTrue(dtCard(dtPlan({ date: DT_TODAY })).indexOf("Hôm nay") !== -1);
  assertTrue(dtCard(dtPlan(), { place: { name: "Đã xóa", deleted: true } }).indexOf('class="muted"') !== -1);
});

test("date plan templates: stub variants and the next card class", () => {
  assertTrue(dtCard(dtPlan(), { variant: "next" }).indexOf("date-stub--next") !== -1);
  assertTrue(dtCard(dtPlan(), { variant: "next" }).indexOf("date-card--next") !== -1);
  assertTrue(dtCard(dtPlan()).indexOf("date-stub--soft") !== -1);
  assertTrue(dtCard(dtPlan({ date: "2026-12-10" }), { variant: "past" }).indexOf("date-stub--past") !== -1);
  const stub = dateStubHtml("2026-12-19", "next");
  assertTrue(stub.indexOf(">T7<") !== -1 && stub.indexOf(">19<") !== -1 && stub.indexOf(">Th 12<") !== -1, stub);
  assertTrue(stub.indexOf('aria-hidden="true"') !== -1);
});

test("date plan templates: UI-8 done, cancelled and overdue cards", () => {
  const past = { variant: "past" };
  const done = dtPlan({ status: "done", date: "2026-12-10", memoryId: "mem-1" });
  const withMemory = dtCard(done, { variant: "past", memoryId: "mem-1" });
  assertTrue(withMemory.indexOf("Đã xong") !== -1 && withMemory.indexOf('data-action="view-memory"') !== -1 && withMemory.indexOf('data-memory-id="mem-1"') !== -1);
  assertEqual(withMemory.indexOf("save-memory"), -1);
  const lost = dtCard(done, { variant: "past", memoryId: "" });
  assertTrue(lost.indexOf('data-action="save-memory"') !== -1 && lost.indexOf("Lưu thành khoảnh khắc") !== -1);
  assertEqual(lost.indexOf("view-memory"), -1);
  const cancelled = dtCard(dtPlan({ status: "cancelled", date: "2026-12-12" }), past);
  assertTrue(cancelled.indexOf("Đã hủy") !== -1 && cancelled.indexOf(icon("x-circle", { size: 14 })) !== -1);
  assertEqual(cancelled.indexOf('data-action="plan-done"'), -1);
  assertTrue(cancelled.indexOf('data-action="plan-menu"') !== -1);
  const overdue = dtCard(dtPlan({ date: "2026-12-18" }), past);
  assertTrue(overdue.indexOf("Chưa đánh dấu") !== -1 && overdue.indexOf("Đã xong") !== -1 && overdue.indexOf("Hủy buổi hẹn") !== -1);
});

test("date plan templates: detail body renders only sections that have data", () => {
  const empty = planDetailBodyHtml(dtPlan(), { place: null });
  assertEqual(empty, "");
  const full = planDetailBodyHtml(dtPlan({ budget: "300k", notes: "Áo khoác", checklist: [{ text: "Đệm", done: true }, { text: "Nước", done: false }] }),
    { place: { name: "Hồ Tây", deleted: false, mapsUrl: "https://maps.google.com/?q=x" } });
  assertTrue(full.indexOf('data-action="open-place"') !== -1 && full.indexOf("Chỉ đường") !== -1);
  assertTrue(full.indexOf("Ngân sách: 300k") !== -1 && full.indexOf("Cần chuẩn bị") !== -1 && full.indexOf("1/2") !== -1);
  assertTrue(full.indexOf('data-check-index="0" checked') !== -1 && full.indexOf('data-check-index="1">') !== -1);
  assertTrue(full.indexOf("Ghi chú") !== -1 && full.indexOf("Áo khoác") !== -1);
  const unsafe = planDetailBodyHtml(dtPlan(), { place: { name: "Hồ Tây", deleted: false, mapsUrl: "javascript:alert(1)" } });
  assertEqual(unsafe.indexOf("Chỉ đường"), -1);
  assertEqual(unsafe.indexOf("javascript:"), -1);
  const gone = planDetailBodyHtml(dtPlan(), { place: { name: "Quán cũ", deleted: true } });
  assertTrue(gone.indexOf("Quán cũ") !== -1 && gone.indexOf("open-place") === -1);
  assertTrue(full.indexOf('rel="noopener noreferrer"') !== -1);
});

test("date plan templates: detail actions by state", () => {
  const opts = { todayIso: DT_TODAY, memoryId: "" };
  const planned = planDetailActionsHtml(dtPlan(), opts);
  assertTrue(planned.indexOf('btn--primary" data-action="plan-done"') !== -1 && planned.indexOf('data-action="plan-edit"') !== -1);
  const overdue = planDetailActionsHtml(dtPlan({ date: "2026-12-18" }), opts);
  assertTrue(overdue.indexOf('data-action="plan-done"') !== -1);
  const done = dtPlan({ status: "done" });
  assertTrue(planDetailActionsHtml(done, opts).indexOf("Lưu thành khoảnh khắc") !== -1);
  assertTrue(planDetailActionsHtml(done, { todayIso: DT_TODAY, memoryId: "mem-9" }).indexOf("Xem khoảnh khắc ›") !== -1);
  const cancelled = planDetailActionsHtml(dtPlan({ status: "cancelled" }), opts);
  assertTrue(cancelled.indexOf('data-action="plan-reopen"') !== -1 && cancelled.indexOf("plan-done") === -1);
});

test("date plan templates: home card label, overdue notice, skeleton and checklist row", () => {
  const home = homeDatePlanCardHtml(dtPlan({ date: DT_TODAY }), { todayIso: DT_TODAY });
  assertTrue(home.indexOf('aria-label="Buổi hẹn sắp tới: Picnic, Hôm nay 17:30"') !== -1, home);
  assertTrue(home.indexOf("otd-row date-home-card") !== -1 && home.indexOf("Hôm nay · 17:30") !== -1 && home.indexOf('data-id="plan-1"') !== -1);
  assertTrue(homeDatePlanCardHtml(dtPlan({ date: "2026-12-20", time: "" }), { todayIso: DT_TODAY }).indexOf("Ngày mai") !== -1);
  assertTrue(overdueNoticeHtml(2).indexOf("2 buổi hẹn chưa đánh dấu · Xem ›") !== -1 && overdueNoticeHtml(2).indexOf('data-action="show-past"') !== -1);
  assertTrue(datePlanSkeletonHtml().indexOf('aria-hidden="true"') !== -1);
  const row = checklistEditorRowHtml({ text: "Đệm", done: true }, 3);
  assertTrue(row.indexOf('data-remove-index="3"') !== -1 && row.indexOf('data-check-index="3" checked') !== -1 && row.indexOf('aria-label="Bỏ: Đệm"') !== -1);
});

test("date plan templates: the idea card and the empty upcoming state offer a plan button", () => {
  assertTrue(ideaCardHtml(dtIdea()).indexOf('data-action="plan-from-idea"') !== -1);
  assertEqual(ideaCardHtml(dtIdea({ hidden: true })).indexOf("plan-from-idea"), -1);
  assertTrue(plansEmptyHtml("upcoming").indexOf('data-action="new-plan"') !== -1);
  assertTrue(plansEmptyHtml("upcoming").indexOf("Lên kế hoạch") < plansEmptyHtml("upcoming").indexOf("Xem ý tưởng"));
});

test("date plan templates: no handler attribute and no emoji in any plan output", () => {
  const plan = dtPlan({ checklist: [{ text: "a", done: false }], budget: "b", notes: "n" });
  const outputs = [dtCard(plan), dtCard(dtPlan({ status: "done" }), { variant: "past" }), dtCard(dtPlan({ status: "cancelled" }), { variant: "past" }),
    datePlanSkeletonHtml(), overdueNoticeHtml(1), planDetailBodyHtml(plan, { place: { name: "x", deleted: false, mapsUrl: "https://a.b/c" } }),
    planDetailActionsHtml(plan, { todayIso: DT_TODAY, memoryId: "" }), checklistEditorRowHtml(plan.checklist[0], 0), homeDatePlanCardHtml(plan, { todayIso: DT_TODAY })];
  outputs.forEach((html) => {
    assertEqual(/\son[a-z]+\s*=/.test(html), false);
    assertEqual(DT_PICTO.test(html), false);
  });
});
