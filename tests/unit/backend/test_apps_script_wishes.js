// Backend: wishes as Kind "wish" rows in the Dates sheet (job 3 M3). Uses the global
// createGasHarness from test_apps_script.js. Fake data only.

const GW_PASS = { passcode: "correct-horse-battery" };
const GW_WISH = (id, extra) => Object.assign({
  type: "wish", id: id, title: "Ngắm tuyết", kind: "go", note: "Đi cùng nhau", placeId: "place-1",
  placeName: "Hồ Con Rùa", target: 3, progress: 1, status: "open", doneOn: "", memoryId: "", planId: "",
  createdAt: 1000
}, extra || {});
const GW_DATES_HEADER = ["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"];
const GW_PLAN = (id) => ({ type: "date_plan", id: id, title: "Đi ăn kem", date: "2026-12-19", time: "17:30", status: "planned", createdAt: 1000 });
const GW_IDEA = (id) => ({ type: "date_idea", id: id, source: "own", title: "Nấu lẩu", category: "o-nha" });
const GW_DAY = (id) => ({ type: "special_day", id: id, title: "Sinh nhật Thư", kind: "birthday", date: "2026-12-22", repeat: "yearly", remindDays: 7, createdAt: 1000 });
const GW_WAIT = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };
const GW_FIELDS = ["title", "kind", "note", "placeId", "placeName", "target", "progress", "status", "doneOn", "memoryId", "planId", "createdAt"];

test("wishes backend: upsert twice keeps one Kind wish row; Date cell is doneOn; read back (authenticated)", () => {
  const g = createGasHarness();
  assertEqual(g.post(GW_WISH("wish-1", { title: "Cũ" })).status, "success");
  assertEqual(g.post(GW_WISH("wish-1")).status, "success");
  assertEqual(g.sheets.Dates.rows.length, 2, "header + 1");
  assertEqual(g.sheets.Dates.rows[1][1], "wish");
  assertEqual(g.sheets.Dates.rows[1][3], "", "open wish has an empty Date cell");
  const sent = GW_WISH("wish-1", { status: "done", doneOn: "2026-12-19" });
  assertEqual(g.post(sent).status, "success");
  assertEqual(g.sheets.Dates.rows.length, 2, "still one row");
  assertEqual(g.sheets.Dates.rows[1][3], "2026-12-19");
  const out = g.get(GW_PASS);
  assertEqual(out.wishes.length, 1);
  const w = out.wishes[0];
  assertEqual(w.id, "wish-1");
  GW_FIELDS.forEach((k) => assertEqual(w[k], sent[k], k));
  assertEqual(typeof w.updatedAt, "number");
  assertTrue(w.updatedAt > 0, "updatedAt > 0");
});

test("wishes backend: guest GET shape unchanged; authenticated GET adds wishes keys", () => {
  const g = createGasHarness();
  g.post(GW_WISH("wish-1"));
  const guest = g.get({});
  assertEqual(Object.keys(guest), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted"]);
  assertEqual(Object.keys(guest.deleted), ["memories", "places"]);
  assertEqual("wishes" in guest, false);
  const auth = g.get(GW_PASS);
  assertEqual(Object.keys(auth), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
  assertEqual(Object.keys(auth.deleted), ["memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
});

test("wishes backend: delete_wish is a tombstone that blocks resurrection", () => {
  const g = createGasHarness();
  g.post(GW_WISH("wish-1"));
  const res = g.post({ type: "delete_wish", id: "wish-1" });
  assertEqual([res.status, res.deletedId], ["success", "wish-1"]);
  let out = g.get(GW_PASS);
  assertEqual(out.deleted.wishes, ["wish-1"]);
  assertEqual(out.wishes.map((w) => w.id), []);
  assertTrue(g.post(GW_WISH("wish-1", { title: "back" })).deleted === true, "late upsert cannot resurrect");
  out = g.get(GW_PASS);
  assertEqual(out.deleted.wishes, ["wish-1"]);
  assertEqual(out.wishes.length, 0);
  assertEqual(out.deleted.datePlans, []);
  assertEqual(out.deleted.dateIdeas, []);
  assertEqual(out.deleted.specialDays, []);
});

test("wishes backend: since returns only wishes changed after the mark", () => {
  const g = createGasHarness();
  g.post(GW_WISH("wish-1"));
  g.post(GW_WISH("wish-3"));
  GW_WAIT(3);
  const mark = Date.now();
  GW_WAIT(3);
  g.post(GW_WISH("wish-2"));
  g.post({ type: "delete_wish", id: "wish-3" });
  const out = g.get(Object.assign({ since: String(mark) }, GW_PASS));
  assertEqual(out.wishes.map((w) => w.id), ["wish-2"]);
  assertEqual(out.deleted.wishes, ["wish-3"]);
});

test("wishes backend: unauthorized wish POST is refused and creates no sheet", () => {
  const g = createGasHarness();
  const payload = GW_WISH("wish-1");
  assertEqual(g.postRaw(payload).code, "unauthorized");
  assertEqual(g.postRaw(Object.assign({ passcode: "wrong-passcode-xx" }, payload)).code, "unauthorized");
  assertEqual(g.sheets.Dates, undefined);
});

test("wishes backend: sanitizing drops the passcode and unknown keys, clamps, blocks formula injection", () => {
  const g = createGasHarness();
  g.post(GW_WISH("wish-1", { title: "t".repeat(90), note: "n".repeat(250), placeName: "p".repeat(130),
    kind: "evil", status: "weird", target: 150, progress: 7, evil: "<script>", syncState: "pending" }));
  const row = g.sheets.Dates.rows[1];
  const json = String(row[4]);
  assertEqual(json.indexOf("correct-horse-battery"), -1, "no passcode in DataJson");
  assertEqual(row.join("|").indexOf("correct-horse-battery"), -1, "no passcode in any cell");
  const data = JSON.parse(json);
  assertEqual(Object.keys(data), GW_FIELDS);
  assertEqual(json.indexOf("evil"), -1, "no evil key or value");
  assertEqual("type" in data, false, "no type key");
  assertEqual([data.title.length, data.note.length, data.placeName.length], [80, 200, 120]);
  assertEqual([data.kind, data.status, data.target, data.progress], ["other", "open", 0, 0]);
  const byId = (id) => JSON.parse(g.sheets.Dates.rows.find((r) => r[0] === id)[4]);
  g.post(GW_WISH("wish-2", { target: "5" }));
  assertEqual(byId("wish-2").target, 0, "string target");
  g.post(GW_WISH("wish-3", { target: 5, progress: 7 }));
  assertEqual([byId("wish-3").target, byId("wish-3").progress], [5, 5]);
  g.post(GW_WISH("wish-4", { target: 5, progress: -1 }));
  assertEqual(byId("wish-4").progress, 0, "negative progress");
  g.post(GW_WISH("wish-5", { target: 5, progress: "2" }));
  assertEqual(byId("wish-5").progress, 0, "string progress");
  g.post(GW_WISH("wish-6", { status: "done", doneOn: "19/12/2026" }));
  assertEqual(byId("wish-6").doneOn, "");
  assertEqual(g.sheets.Dates.rows.find((r) => r[0] === "wish-6")[3], "", "Date cell empty for a bad doneOn");
  g.post(GW_WISH("wish-7", { status: "open", doneOn: "2026-12-19" }));
  assertEqual(byId("wish-7").doneOn, "", "open wish has no doneOn");
  g.post(GW_WISH("wish-8", { title: "=1+1" }));
  assertEqual(g.sheets.Dates.rows.find((r) => r[0] === "wish-8")[2], "'=1+1");
  assertEqual(byId("wish-8").title, "=1+1");
});

test("wishes backend: plans, ideas, special days and wishes come back only under their own key", () => {
  const g = createGasHarness();
  g.post(GW_PLAN("plan-1"));
  g.post(GW_IDEA("idea-1"));
  g.post(GW_DAY("day-1"));
  g.post(GW_WISH("wish-1"));
  const out = g.get(GW_PASS);
  assertEqual(out.datePlans.map((p) => p.id), ["plan-1"]);
  assertEqual(out.dateIdeas.map((i) => i.id), ["idea-1"]);
  assertEqual(out.specialDays.map((d) => d.id), ["day-1"]);
  assertEqual(out.wishes.map((w) => w.id), ["wish-1"]);
});

test("wishes backend: a wish row with corrupt DataJson is skipped; the Dates header is unchanged", () => {
  const g = createGasHarness();
  g.post(GW_WISH("wish-1"));
  const now = Date.now();
  g.sheets.Dates.rows.push(["wish-bad", "wish", "x", "", "{not json", now, now, false]);
  g.sheets.Dates.rows.push(["wish-arr", "wish", "x", "", "[1,2]", now, now, false]);
  const out = g.get(GW_PASS);
  assertEqual(out.wishes.map((w) => w.id), ["wish-1"]);
  assertEqual(g.sheets.Dates.rows[0], GW_DATES_HEADER);
});
