// Backend: the Dates sheet (Hẹn hò plans and ideas). Uses the global createGasHarness
// from test_apps_script.js. Fake data only.

const GD_PASS = { passcode: "correct-horse-battery" };
const GD_DATES_HEADER = ["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"];
const GD_PLAN = (id, extra) => Object.assign({
  type: "date_plan", id: id, title: "Đi ăn kem", date: "2026-12-19", time: "17:30", placeId: "p1",
  placeName: "Quán kem", checklist: [{ text: "Mang áo khoác", done: false }], budget: "200k", notes: "n",
  status: "planned", ideaId: "seed-001", ideaTitle: "Ăn kem", memoryId: "", createdAt: 1000
}, extra || {});
const GD_WAIT = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };

test("dates backend: plan upsert twice keeps one row and is read back (authenticated)", () => {
  const g = createGasHarness();
  assertEqual(g.post(GD_PLAN("plan-1")).status, "success");
  assertEqual(g.post(GD_PLAN("plan-1", { title: "Đi ăn kem 2" })).status, "success");
  assertEqual(g.sheets.Dates.rows.length, 2, "header + 1");
  assertEqual(g.sheets.Dates.rows[0], GD_DATES_HEADER);
  assertEqual(g.sheets.Dates.rows[1][1], "plan");
  const out = g.get(GD_PASS);
  assertEqual(out.datePlans.length, 1);
  const p = out.datePlans[0];
  assertEqual([p.id, p.title, p.date, p.time, p.placeId, p.placeName, p.budget, p.notes, p.status, p.ideaId, p.ideaTitle, p.memoryId, p.createdAt],
    ["plan-1", "Đi ăn kem 2", "2026-12-19", "17:30", "p1", "Quán kem", "200k", "n", "planned", "seed-001", "Ăn kem", "", 1000]);
  assertEqual(p.checklist, [{ text: "Mang áo khoác", done: false }]);
  assertEqual(typeof p.updatedAt, "number");
  assertTrue(p.updatedAt > 0, "updatedAt > 0");
});

test("dates backend: the Dates sheet is created only on the first date write", () => {
  const g = createGasHarness();
  g.post({ type: "memory", id: "m1", title: "A", date: "2026-11-04" });
  g.post({ type: "place", id: "p1", name: "A" });
  g.post({ type: "period", startDate: "2026-11-01", updatedAt: 1 });
  g.post({ type: "task", id: "t1", title: "t" });
  g.get({});
  g.get(GD_PASS);
  assertEqual(g.sheets.Dates, undefined);
});

test("dates backend: guest GET keys are unchanged; authenticated GET adds the date keys", () => {
  const g = createGasHarness();
  g.post(GD_PLAN("plan-1"));
  const guest = g.get({});
  assertEqual(Object.keys(guest), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted"]);
  assertEqual(Object.keys(guest.deleted), ["memories", "places"]);
  const auth = g.get(GD_PASS);
  assertEqual(Object.keys(auth), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
  assertEqual(Object.keys(auth.deleted), ["memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
});

test("dates backend: delete_date_plan is a tombstone that blocks resurrection", () => {
  const g = createGasHarness();
  g.post(GD_PLAN("plan-1"));
  const res = g.post({ type: "delete_date_plan", id: "plan-1" });
  assertEqual([res.status, res.id, res.deletedId], ["success", "plan-1", "plan-1"]);
  let out = g.get(GD_PASS);
  assertEqual(out.deleted.datePlans, ["plan-1"]);
  assertEqual(out.datePlans.map((p) => p.id), []);
  assertTrue(g.post(GD_PLAN("plan-1", { title: "back" })).deleted === true, "late upsert cannot resurrect");
  out = g.get(GD_PASS);
  assertEqual(out.deleted.datePlans, ["plan-1"]);
  assertEqual(out.datePlans.length, 0);
  g.post({ type: "delete_date_plan", id: "plan-unknown" });
  assertEqual(g.get(GD_PASS).deleted.datePlans, ["plan-1", "plan-unknown"]);
});

test("dates backend: since returns only date records changed after the mark", () => {
  const g = createGasHarness();
  g.post(GD_PLAN("plan-1"));
  g.post({ type: "date_idea", id: "idea-1", source: "own", title: "Cũ", category: "o-nha" });
  GD_WAIT(3);
  const mark = Date.now();
  GD_WAIT(3);
  g.post(GD_PLAN("plan-2"));
  g.post({ type: "delete_date_idea", id: "idea-1" });
  const out = g.get(Object.assign({ since: String(mark) }, GD_PASS));
  assertEqual(out.datePlans.map((p) => p.id), ["plan-2"]);
  assertEqual(out.dateIdeas.length, 0);
  assertEqual(out.deleted.dateIdeas, ["idea-1"]);
  assertEqual(out.deleted.datePlans, []);
});

test("dates backend: unauthorized date_plan POST is refused and creates no sheet", () => {
  const g = createGasHarness();
  const payload = GD_PLAN("plan-1");
  assertEqual(g.postRaw(payload).code, "unauthorized");
  assertEqual(g.postRaw(Object.assign({ passcode: "wrong-passcode-xx" }, payload)).code, "unauthorized");
  assertEqual(g.sheets.Dates, undefined);
});

test("dates backend: sanitizing drops the passcode and unknown keys, clamps, blocks formula injection", () => {
  const g = createGasHarness();
  const checklist = [];
  for (let i = 0; i < 12; i += 1) checklist.push({ text: "x".repeat(70), done: i === 0 ? true : "yes" });
  checklist.splice(1, 0, { text: "", done: true });
  g.post(GD_PLAN("plan-1", { title: "=1+1", evil: "<script>", status: "hacked", checklist: checklist,
    date: "19/12/2026", time: "25:00", notes: "n".repeat(600) }));
  const row = g.sheets.Dates.rows[1];
  const json = String(row[4]);
  assertEqual(json.indexOf("correct-horse-battery"), -1, "no passcode in DataJson");
  const data = JSON.parse(json);
  assertEqual("evil" in data, false);
  assertEqual("passcode" in data, false);
  assertEqual("type" in data, false);
  assertEqual(data.checklist.length, 10);
  assertEqual(data.checklist[0], { text: "x".repeat(60), done: true });
  assertEqual(data.checklist[1].done, false, "done must be strictly true");
  assertEqual(data.status, "planned");
  assertEqual([data.date, data.time], ["", ""]);
  assertEqual(data.notes.length, 500);
  assertEqual(row[2], "'=1+1");
  assertEqual(data.title, "=1+1");
  ["+1", "-1", "@x"].forEach((t, i) => {
    g.post(GD_PLAN("plan-f" + i, { title: t }));
    assertEqual(g.sheets.Dates.rows[2 + i][2], "'" + t, t);
  });
  assertEqual(row.join("|").indexOf("correct-horse-battery"), -1, "no passcode in any cell");
});

test("dates backend: own and seed idea records; delete_date_idea is a tombstone", () => {
  const g = createGasHarness();
  g.post({ type: "date_idea", id: "idea-1", source: "own", title: "Nấu lẩu", category: "o-nha", budget: "tiet-kiem",
    note: "Tối thứ Bảy", placeId: "", favorite: true, hidden: true, createdAt: 1000, evil: 1 });
  g.post({ type: "date_idea", id: "seed-003", source: "seed", favorite: true, hidden: "yes", title: "nope", evil: 1 });
  const seedRow = g.sheets.Dates.rows.find((r) => r[0] === "seed-003");
  assertEqual(seedRow[1], "idea");
  assertEqual(Object.keys(JSON.parse(seedRow[4])).sort(), ["favorite", "hidden", "source"]);
  assertEqual(JSON.parse(seedRow[4]), { source: "seed", favorite: true, hidden: false });
  const out = g.get(GD_PASS);
  const own = out.dateIdeas.find((i) => i.id === "idea-1");
  assertEqual([own.source, own.title, own.category, own.budget, own.note, own.favorite, own.hidden, own.createdAt],
    ["own", "Nấu lẩu", "o-nha", "tiet-kiem", "Tối thứ Bảy", true, false, 1000]);
  assertEqual("evil" in own, false);
  g.post({ type: "delete_date_idea", id: "idea-1" });
  const after = g.get(GD_PASS);
  assertEqual(after.deleted.dateIdeas, ["idea-1"]);
  assertEqual(after.dateIdeas.map((i) => i.id), ["seed-003"]);
  assertEqual(after.deleted.datePlans, []);
});

test("dates backend: busy lock is retryable and creates no Dates sheet", () => {
  const g = createGasHarness();
  g.setLock(false);
  assertEqual(g.post(GD_PLAN("plan-1")).retryable, true);
  assertEqual(g.sheets.Dates, undefined);
});

test("dates backend: a row with corrupt DataJson is skipped without an error", () => {
  const g = createGasHarness();
  g.post(GD_PLAN("plan-1"));
  const now = Date.now();
  g.sheets.Dates.rows.push(["plan-bad", "plan", "x", "", "{not json", now, now, false]);
  g.sheets.Dates.rows.push(["plan-arr", "plan", "x", "", "[1,2]", now, now, false]);
  g.sheets.Dates.rows.push(["idea-str", "idea", "x", "", "\"text\"", now, now, false]);
  g.sheets.Dates.rows.push(["what-1", "other", "x", "", "{}", now, now, false]);
  const out = g.get(GD_PASS);
  assertEqual(out.datePlans.map((p) => p.id), ["plan-1"]);
  assertEqual(out.dateIdeas, []);
});

test("dates backend: existing sheet headers are unchanged", () => {
  const g = createGasHarness();
  g.post({ type: "memory", id: "m1", title: "A", date: "2026-11-04" });
  g.post({ type: "place", id: "p1", name: "A" });
  g.post({ type: "period", startDate: "2026-11-01", updatedAt: 1 });
  g.post({ type: "task", id: "t1", title: "t" });
  g.post(GD_PLAN("plan-1"));
  assertEqual(g.sheets.Memories.rows[0], ["ID", "Title", "Date", "Location", "ImageUrl", "Story", "CreatedAt", "UpdatedAt", "Deleted", "PlaceId"]);
  assertEqual(g.sheets.Places.rows[0], ["ID", "Name", "MapUrl", "TiktokUrl", "Lat", "Lng", "Notes", "Visited", "CreatedAt", "UpdatedAt", "Deleted"]);
  assertEqual(g.sheets.Period.rows[0], ["ID", "StartDate", "CycleLength", "DurationDays", "HistoryJson", "UpdatedAt"]);
  assertEqual(g.sheets.Tasks.rows[0], ["ID", "Title", "Category", "TargetDate", "Notes", "Completed", "CreatedAt"]);
});
