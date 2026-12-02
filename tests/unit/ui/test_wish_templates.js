// Wish templates: chips, summary, card, empty and error states, escaping and hygiene.

const WT_EVIL = '<img src=x onerror=alert(1)>"&\'';
function wtWish(over) {
  return Object.assign({
    id: "wish-1", title: "Ngắm tuyết", kind: "try", note: "Mặc ấm nhé", placeId: "", placeName: "", target: 3, progress: 1,
    status: "open", doneOn: "", memoryId: "", planId: "", createdAt: 1, updatedAt: 1, syncState: "pending"
  }, over || {});
}
const WT_PLACE = { name: "Quán", deleted: false };

test("wish templates: kind chips list five labels with one pressed", () => {
  const html = wishKindChipsHtml("go");
  const labels = (html.match(/chip__label">([^<]*)</g) || []).map((m) => m.replace(/.*">|</g, ""));
  assertEqual(labels, ["Tất cả", "Muốn thử", "Muốn đi", "Muốn có", "Khác"]);
  assertEqual((html.match(/aria-pressed="true"/g) || []).length, 1);
  assertTrue(/data-wish-kind="go" aria-pressed="true"/.test(html), "go pressed");
});

test("wish templates: summary", () => {
  const html = wishSummaryHtml({ total: 8, done: 3, percent: 38 });
  ["Đã làm được 3/8 ước mơ", 'max="100"', 'value="38"', 'aria-label="Tiến độ ước mơ chung"'].forEach((s) => assertTrue(html.indexOf(s) !== -1, s));
});

test("wish templates: an open card shows kind, note, place, pending, counter and actions", () => {
  const html = wishCardHtml(wtWish(), { place: WT_PLACE });
  ["Muốn thử", "wish-card__note hand", "Quán", "Chưa đồng bộ", "1/3 lần", 'max="3"', 'value="1"', 'data-action="wish-step"',
    'aria-label="Thêm 1 lần: Ngắm tuyết"', 'data-action="wish-done"', "Đã làm được", 'data-action="wish-menu"',
    'aria-label="Thêm thao tác"', 'data-id="wish-1"'].forEach((s) => assertTrue(html.indexOf(s) !== -1, s));
});

test("wish templates: full counter, no counter, no tags", () => {
  const full = wishCardHtml(wtWish({ progress: 3 }), { place: null });
  assertTrue(full.indexOf("Đủ 3/3 lần") !== -1, "full text");
  assertEqual(full.indexOf("wish-step"), -1);
  const none = wishCardHtml(wtWish({ target: 0, progress: 0, syncState: undefined }), { place: null });
  assertEqual(none.indexOf("<progress"), -1);
  assertEqual(none.indexOf(" lần"), -1);
  assertEqual(none.indexOf("wish-card__tags"), -1);
});

test("wish templates: a done card", () => {
  const html = wishCardHtml(wtWish({ status: "done", doneOn: "2026-12-01" }), { place: { name: "Quán cũ", deleted: true } });
  assertTrue(/class="wish-card is-done"/.test(html), "is-done");
  assertTrue(html.indexOf("Đã làm được · 01/12/2026") !== -1, "done day");
  assertEqual(html.indexOf('data-action="wish-done"'), -1);
  assertEqual(html.indexOf("wish-step"), -1);
  assertTrue(html.indexOf("Quán cũ") !== -1, "deleted place name");
});

test("wish templates: empty, error and kind options", () => {
  const open = wishesEmptyHtml("open");
  assertTrue(open.indexOf("Chưa có ước mơ nào") !== -1 && open.indexOf('data-action="wish-add"') !== -1, "open");
  const done = wishesEmptyHtml("done");
  assertTrue(done.indexOf("Chưa có ước mơ nào thành hiện thực") !== -1, "done text");
  assertEqual(done.indexOf("<button"), -1);
  assertTrue(wishesEmptyHtml("filter").indexOf('data-action="wish-reset-kind"') !== -1, "filter");
  assertTrue(wishesErrorHtml().indexOf('data-action="wish-retry"') !== -1, "retry");
  const options = wishKindOptionsHtml("buy");
  assertEqual((options.match(/>([^<]*)<\/option>/g) || []).map((m) => m.slice(1, -9)), ["Muốn thử", "Muốn đi", "Muốn có", "Khác"]);
  assertTrue(/value="buy" selected/.test(options), "buy selected");
});

test("wish templates: user text is escaped and output is clean", () => {
  const evil = wtWish({ title: WT_EVIL, note: WT_EVIL });
  const evilCard = wishCardHtml(evil, { place: { name: WT_EVIL, deleted: false } });
  assertEqual(evilCard.indexOf("<img"), -1);
  assertTrue(evilCard.indexOf("&lt;img") !== -1, "escaped");
  assertTrue(evilCard.indexOf('aria-label="Thêm 1 lần: &lt;img') !== -1, "step aria-label");
  const outputs = [wishKindChipsHtml("all"), wishSummaryHtml({ total: 1, done: 0, percent: 0 }), evilCard,
    wishCardHtml(wtWish({ status: "done", doneOn: "2026-12-01" }), { place: null }), wishesEmptyHtml("open"), wishesEmptyHtml("done"),
    wishesEmptyHtml("filter"), wishesErrorHtml(), wishKindOptionsHtml("go")];
  outputs.forEach((html) => {
    assertEqual(/<[a-z][^>]*\son[a-z]+\s*=/i.test(html.replace(/"[^"]*"/g, '""')), false, "handler attribute");
    assertEqual(html.indexOf("style="), -1);
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, "nested button");
    assertEqual(/Xoá|Huỷ|Hoàn thành/.test(html), false, "banned copy");
    assertEqual(/\p{Extended_Pictographic}/u.test(html), false, "emoji");
  });
});

test("wish templates: a done card links or offers a Moment, an open card neither", () => {
  const done = wtWish({ status: "done", doneOn: "2026-12-01" });
  const linked = wishCardHtml(done, { place: null, memoryId: "mem-1" });
  assertTrue(linked.indexOf('data-action="wish-view-memory"') !== -1 && linked.indexOf("Xem khoảnh khắc ›") !== -1, "view memory");
  assertEqual(linked.indexOf("wish-save-memory"), -1);
  const unlinked = wishCardHtml(done, { place: null, memoryId: "" });
  assertTrue(unlinked.indexOf('data-action="wish-save-memory"') !== -1 && unlinked.indexOf("Lưu thành khoảnh khắc") !== -1, "save memory");
  const open = wishCardHtml(wtWish(), { place: null, memoryId: "mem-1" });
  assertEqual([open.indexOf("wish-view-memory"), open.indexOf("wish-save-memory")], [-1, -1]);
  [linked, unlinked].forEach((html) => {
    assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, "nested button");
    assertEqual(html.indexOf("style="), -1);
  });
});

test("wish templates: the plan row shows weekday, day, status and opens the plan", () => {
  const row = (plan) => wishCardHtml(wtWish(), { place: null, plan: plan });
  const planned = row({ date: "2026-12-26", status: "planned" });
  assertTrue(planned.indexOf('data-action="wish-open-plan"') !== -1 && planned.indexOf("Buổi hẹn T7 26/12 ›") !== -1, "planned");
  assertTrue(row({ date: "2026-12-26", status: "done" }).indexOf("Buổi hẹn T7 26/12 · Đã xong ›") !== -1, "done");
  assertTrue(row({ date: "2026-12-26", status: "cancelled" }).indexOf("· Đã hủy ›") !== -1, "cancelled");
  assertEqual(row(null).indexOf("wish-open-plan"), -1);
  const html = planned;
  assertEqual(/<button(?:(?!<\/button>)[\s\S])*<button/.test(html), false, "nested button");
  assertEqual(/\p{Extended_Pictographic}/u.test(html), false, "emoji");
});
