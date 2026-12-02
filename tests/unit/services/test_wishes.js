// Wishes (Ước mơ chung): normalising, counter, done/reopen, links, split/filter/summary, prefills, payload.

const WL_TODAY = "2026-12-19";
function wlWish(over) {
  return Object.assign({
    id: "w1", title: "Ngắm tuyết", kind: "go", note: "", placeId: "", placeName: "", target: 3, progress: 0,
    status: "open", doneOn: "", memoryId: "", planId: "", createdAt: 1000, updatedAt: 1000
  }, over || {});
}
const WL_FIX = [
  wlWish({ id: "a", kind: "try", createdAt: 100 }),
  wlWish({ id: "b", kind: "go", createdAt: 300 }),
  wlWish({ id: "c", kind: "buy", createdAt: 300 }),
  wlWish({ id: "d", kind: "go", createdAt: 200, status: "done", doneOn: "2026-12-01", updatedAt: 50 }),
  wlWish({ id: "e", kind: "go", createdAt: 200, status: "done", doneOn: "2026-12-10", updatedAt: 10 }),
  wlWish({ id: "f", kind: "go", createdAt: 200, status: "done", doneOn: "2026-12-10", updatedAt: 90 })
];

test("wishes: fields are clamped and normalised", () => {
  assertEqual(normalizeWishFields({ title: "x".repeat(90) }).title.length, 80);
  assertEqual(normalizeWishFields({ title: "a", note: "n".repeat(250) }).note.length, 200);
  assertEqual(normalizeWishFields({ title: "a", placeName: "p".repeat(130) }).placeName.length, 120);
  assertEqual(normalizeWishFields({ kind: "evil" }).kind, "other");
  assertEqual(normalizeWishFields({ kind: "go" }).kind, "go");
  assertEqual(normalizeWishFields(undefined).title, "");
});

test("wishes: target normalisation", () => {
  assertEqual(["5", 5, "", "1", 1, "abc", 150, "2.7", -3, undefined].map(normalizeWishTarget), [5, 5, 0, 0, 0, 0, 99, 2, 0, 0]);
});

test("wishes: missing title is reported and createWish throws", () => {
  assertEqual(missingWishFields({ title: "  " }), ["title"]);
  assertEqual(missingWishFields({ title: "a" }), []);
  assertThrows(() => createWish({ title: "" }, { id: "x", now: 1 }));
});

test("wishes: createWish returns the data-model shape in order", () => {
  assertEqual(createWish({ title: " Ngắm tuyết ", kind: "go", target: "3" }, { id: "wish-1", now: 1000 }), {
    id: "wish-1", title: "Ngắm tuyết", kind: "go", note: "", placeId: "", placeName: "", target: 3, progress: 0,
    status: "open", doneOn: "", memoryId: "", planId: "", createdAt: 1000, updatedAt: 1000
  });
});

test("wishes: updateWish keeps links and clamps progress to the new target", () => {
  const w = wlWish({ progress: 2, memoryId: "m", planId: "p", doneOn: "", createdAt: 7 });
  const base = { title: "Mới", kind: "buy" };
  assertEqual(updateWish([w], "w1", Object.assign({ target: "" }, base), 9)[0].target, 0);
  assertEqual(updateWish([w], "w1", Object.assign({ target: "" }, base), 9)[0].progress, 0);
  assertEqual(updateWish([w], "w1", Object.assign({ target: 5 }, base), 9)[0].progress, 2);
  const lowered = updateWish([wlWish({ target: 5, progress: 4 })], "w1", Object.assign({ target: 2 }, base), 9)[0];
  assertEqual(lowered.progress, 2);
  const kept = updateWish([w], "w1", Object.assign({ target: 5 }, base), 9)[0];
  assertEqual([kept.id, kept.status, kept.memoryId, kept.planId, kept.createdAt, kept.updatedAt], ["w1", "open", "m", "p", 7, 9]);
  assertEqual(Object.keys(kept), Object.keys(w));
  assertThrows(() => updateWish([w], "w1", { title: "" }, 9));
});

test("wishes: counter steps stay inside 0..target", () => {
  const w = wlWish({ progress: 0 });
  assertEqual(stepWishProgress([w], "w1", 1, 5)[0].progress, 1);
  assertEqual(stepWishProgress([w], "w1", 1, 5)[0].updatedAt, 5);
  const full = wlWish({ progress: 3 });
  assertEqual(stepWishProgress([full], "w1", 1, 5), [full]);
  assertEqual(stepWishProgress([w], "w1", -1, 5), [w]);
  const done = wlWish({ status: "done", progress: 1 });
  assertEqual(stepWishProgress([done], "w1", -1, 5), [done]);
  const none = wlWish({ target: 0 });
  assertEqual(stepWishProgress([none], "w1", 1, 5), [none]);
  assertEqual([canStepWish(w, 1), canStepWish(w, -1), canStepWish(full, 1), canStepWish(full, -1), canStepWish(done, -1), canStepWish(none, 1)],
    [true, false, false, true, false, false]);
});

test("wishes: done and reopen", () => {
  const w = wlWish({ progress: 2 });
  const done = setWishDone([w], "w1", WL_TODAY, 2000);
  assertEqual([done[0].status, done[0].doneOn, done[0].updatedAt, done[0].progress], ["done", WL_TODAY, 2000, 2]);
  assertEqual(setWishDone(done, "w1", "2026-12-20", 3000), done);
  assertThrows(() => setWishDone([w], "w1", "2026-02-30", 1));
  const back = reopenWish(done, "w1", 4000);
  assertEqual([back[0].status, back[0].doneOn], ["open", ""]);
  assertEqual(reopenWish([w], "w1", 4000), [w]);
});

test("wishes: links are stored as strings", () => {
  assertEqual(linkWishMemory([wlWish()], "w1", 5, 9)[0].memoryId, "5");
  assertEqual(linkWishPlan([wlWish()], "w1", "plan-9", 9)[0].planId, "plan-9");
});

test("wishes: split sorts both lists", () => {
  const s = splitWishes(WL_FIX);
  assertEqual(s.open.map((w) => w.id), ["b", "c", "a"]);
  assertEqual(s.done.map((w) => w.id), ["f", "e", "d"]);
});

test("wishes: filter and summary", () => {
  assertEqual(filterWishes(WL_FIX, "go").every((w) => w.kind === "go"), true);
  assertEqual(filterWishes(WL_FIX, "all").length, 6);
  assertEqual(filterWishes(WL_FIX, "bad").length, 6);
  const eight = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => wlWish({ id: "x" + n, status: n <= 3 ? "done" : "open" }));
  assertEqual(wishSummary(eight), { total: 8, done: 3, percent: 38 });
  assertEqual(wishSummary([]), { total: 0, done: 0, percent: 0 });
});

test("wishes: menu actions", () => {
  assertEqual(wishMenuActions(wlWish()), ["edit", "plan", "delete"]);
  assertEqual(wishMenuActions(wlWish({ progress: 1 })), ["edit", "plan", "unstep", "delete"]);
  assertEqual(wishMenuActions(wlWish({ status: "done" })), ["edit", "reopen", "delete"]);
});

test("wishes: place, memory and plan links resolve", () => {
  const places = [{ id: "place-1", name: "Hồ Con Rùa" }];
  assertEqual(resolveWishPlace(wlWish({ placeId: "place-1" }), places).name, "Hồ Con Rùa");
  assertEqual(resolveWishPlace(wlWish({ placeId: "place-1" }), places).deleted, false);
  assertEqual(resolveWishPlace(wlWish({ placeId: "gone", placeName: "Quán cũ" }), places), { place: null, deleted: true, name: "Quán cũ" });
  assertEqual(resolveWishPlace(wlWish(), places), null);
  assertEqual(resolveWishMemory(wlWish({ memoryId: "7" }), [{ id: 7 }]), { id: 7 });
  assertEqual(resolveWishMemory(wlWish({ memoryId: "8" }), [{ id: 7 }]), null);
  assertEqual(resolveWishMemory(wlWish(), [{ id: 7 }]), null);
  assertEqual(resolveWishPlan(wlWish({ planId: "p1" }), [{ id: "p1" }]), { id: "p1" });
  assertEqual(resolveWishPlan(wlWish({ planId: "zz" }), [{ id: "p1" }]), null);
});

test("wishes: prefills", () => {
  const places = [{ id: "place-1", name: "Hồ Con Rùa" }];
  const done = wlWish({ status: "done", doneOn: "2026-12-01", placeId: "gone", placeName: "Quán cũ", note: "ghi chú" });
  const m = momentPrefillFromWish(done, places, WL_TODAY);
  assertEqual([m.date, m.location, m.placeId, m.story], ["2026-12-01T12:00", "Quán cũ", "", "ghi chú"]);
  assertEqual(momentPrefillFromWish(wlWish(), places, WL_TODAY).date, "2026-12-19T12:00");
  assertEqual(planPrefillFromWish(wlWish({ placeId: "place-1", note: "n" }), places), { title: "Ngắm tuyết", notes: "n", placeId: "place-1" });
  assertEqual(wishPrefillFromPlace({ id: "place-1", name: "Hồ Con Rùa" }),
    { title: "Cùng đến Hồ Con Rùa", kind: "go", placeId: "place-1", placeName: "Hồ Con Rùa" });
});

test("wishes: payload has exactly the outbox keys", () => {
  const p = wishPayload(wlWish({ syncState: "pending" }));
  assertEqual(Object.keys(p), ["type", "id", "title", "kind", "note", "placeId", "placeName", "target", "progress", "status", "doneOn", "memoryId", "planId", "createdAt"]);
  assertEqual(p.type, "wish");
});

test("wishes: inputs are never mutated", () => {
  const list = [wlWish(), wlWish({ id: "w2", status: "done", doneOn: WL_TODAY })];
  const before = JSON.stringify(list);
  updateWish(list, "w1", { title: "x" }, 1);
  removeWish(list, "w1");
  setWishDone(list, "w1", WL_TODAY, 1);
  reopenWish(list, "w2", 1);
  stepWishProgress(list, "w1", 1, 1);
  linkWishMemory(list, "w1", 1, 1);
  linkWishPlan(list, "w1", 1, 1);
  splitWishes(list);
  filterWishes(list, "go");
  assertEqual(JSON.stringify(list), before);
});
