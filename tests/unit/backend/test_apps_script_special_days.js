// Backend: special days as Kind "day" rows in the Dates sheet (job 2 M3). Uses the global
// createGasHarness from test_apps_script.js. Fake data only.

const GS_PASS = { passcode: "correct-horse-battery" };
const GS_DAY = (id, extra) => Object.assign({
  type: "special_day", id: id, title: "Sinh nhật Thư", kind: "birthday", date: "2026-12-22",
  repeat: "yearly", remindDays: 7, note: "Mua hoa", createdAt: 1000
}, extra || {});
const GS_DATES_HEADER = ["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"];
const GS_PLAN = (id) => ({ type: "date_plan", id: id, title: "Đi ăn kem", date: "2026-12-19", time: "17:30", status: "planned", createdAt: 1000 });
const GS_WAIT = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };

test("special days backend: upsert twice keeps one Kind day row and is read back (authenticated)", () => {
  const g = createGasHarness();
  assertEqual(g.post(GS_DAY("day-1", { title: "Cũ" })).status, "success");
  assertEqual(g.post(GS_DAY("day-1")).status, "success");
  assertEqual(g.sheets.Dates.rows.length, 2, "header + 1");
  assertEqual(g.sheets.Dates.rows[1][1], "day");
  assertEqual(g.sheets.Dates.rows[1][3], "2026-12-22");
  const out = g.get(GS_PASS);
  assertEqual(out.specialDays.length, 1);
  const d = out.specialDays[0];
  assertEqual([d.id, d.title, d.kind, d.date, d.repeat, d.remindDays, d.note, d.createdAt],
    ["day-1", "Sinh nhật Thư", "birthday", "2026-12-22", "yearly", 7, "Mua hoa", 1000]);
  assertEqual(typeof d.updatedAt, "number");
  assertTrue(d.updatedAt > 0, "updatedAt > 0");
});

test("special days backend: guest GET shape unchanged; authenticated GET adds specialDays keys", () => {
  const g = createGasHarness();
  g.post(GS_DAY("day-1"));
  const guest = g.get({});
  assertEqual(Object.keys(guest), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted"]);
  assertEqual(Object.keys(guest.deleted), ["memories", "places"]);
  assertEqual("specialDays" in guest, false);
  const auth = g.get(GS_PASS);
  assertEqual(Object.keys(auth), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
  assertEqual(Object.keys(auth.deleted), ["memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
});

test("special days backend: delete_special_day is a tombstone that blocks resurrection", () => {
  const g = createGasHarness();
  g.post(GS_DAY("day-1"));
  const res = g.post({ type: "delete_special_day", id: "day-1" });
  assertEqual([res.status, res.deletedId], ["success", "day-1"]);
  let out = g.get(GS_PASS);
  assertEqual(out.deleted.specialDays, ["day-1"]);
  assertEqual(out.specialDays.map((d) => d.id), []);
  assertTrue(g.post(GS_DAY("day-1", { title: "back" })).deleted === true, "late upsert cannot resurrect");
  out = g.get(GS_PASS);
  assertEqual(out.deleted.specialDays, ["day-1"]);
  assertEqual(out.specialDays.length, 0);
  assertEqual(out.deleted.datePlans, []);
  assertEqual(out.deleted.dateIdeas, []);
});

test("special days backend: since returns only special days changed after the mark", () => {
  const g = createGasHarness();
  g.post(GS_DAY("day-1"));
  g.post(GS_DAY("day-3"));
  GS_WAIT(3);
  const mark = Date.now();
  GS_WAIT(3);
  g.post(GS_DAY("day-2"));
  g.post({ type: "delete_special_day", id: "day-3" });
  const out = g.get(Object.assign({ since: String(mark) }, GS_PASS));
  assertEqual(out.specialDays.map((d) => d.id), ["day-2"]);
  assertEqual(out.deleted.specialDays, ["day-3"]);
});

test("special days backend: unauthorized special_day POST is refused and creates no sheet", () => {
  const g = createGasHarness();
  const payload = GS_DAY("day-1");
  assertEqual(g.postRaw(payload).code, "unauthorized");
  assertEqual(g.postRaw(Object.assign({ passcode: "wrong-passcode-xx" }, payload)).code, "unauthorized");
  assertEqual(g.sheets.Dates, undefined);
});

test("special days backend: sanitizing drops the passcode and unknown keys, clamps, blocks formula injection", () => {
  const g = createGasHarness();
  g.post(GS_DAY("day-1", { title: "t".repeat(70), note: "n".repeat(250), kind: "evil", repeat: "weird",
    remindDays: 5, date: "19/12/2026", evil: "<script>", syncState: "pending" }));
  const row = g.sheets.Dates.rows[1];
  const json = String(row[4]);
  assertEqual(json.indexOf("correct-horse-battery"), -1, "no passcode in DataJson");
  assertEqual(row.join("|").indexOf("correct-horse-battery"), -1, "no passcode in any cell");
  const data = JSON.parse(json);
  assertEqual(Object.keys(data).sort(), ["createdAt", "date", "kind", "note", "remindDays", "repeat", "title"]);
  assertEqual(json.indexOf("evil"), -1, "no evil key or value");
  assertEqual([data.title.length, data.note.length], [60, 200]);
  assertEqual([data.kind, data.repeat, data.remindDays, data.date], ["other", "yearly", 7, ""]);
  assertEqual(row[3], "", "Date cell empty for an invalid date");
  g.post(GS_DAY("day-2", { remindDays: "3" }));
  g.post(GS_DAY("day-3", { remindDays: -1, title: "=1+1" }));
  const byId = (id) => g.sheets.Dates.rows.find((r) => r[0] === id);
  assertEqual(JSON.parse(byId("day-2")[4]).remindDays, 7, "string remindDays");
  assertEqual(JSON.parse(byId("day-3")[4]).remindDays, -1);
  assertEqual(byId("day-3")[2], "'=1+1");
  assertEqual(JSON.parse(byId("day-3")[4]).title, "=1+1");
});

test("special days backend: plans, ideas and special days come back only under their own key", () => {
  const g = createGasHarness();
  g.post(GS_PLAN("plan-1"));
  g.post({ type: "date_idea", id: "idea-1", source: "own", title: "Nấu lẩu", category: "o-nha" });
  g.post(GS_DAY("day-1"));
  const out = g.get(GS_PASS);
  assertEqual(out.datePlans.map((p) => p.id), ["plan-1"]);
  assertEqual(out.dateIdeas.map((i) => i.id), ["idea-1"]);
  assertEqual(out.specialDays.map((d) => d.id), ["day-1"]);
  assertEqual(g.sheets.Dates.rows.find((r) => r[0] === "idea-1")[3], "", "idea keeps an empty Date cell");
  assertEqual(g.sheets.Dates.rows.find((r) => r[0] === "plan-1")[3], "2026-12-19");
});

test("special days backend: a day row with corrupt DataJson is skipped; the Dates header is unchanged", () => {
  const g = createGasHarness();
  g.post(GS_DAY("day-1"));
  const now = Date.now();
  g.sheets.Dates.rows.push(["day-bad", "day", "x", "", "{not json", now, now, false]);
  g.sheets.Dates.rows.push(["day-arr", "day", "x", "", "[1,2]", now, now, false]);
  const out = g.get(GS_PASS);
  assertEqual(out.specialDays.map((d) => d.id), ["day-1"]);
  assertEqual(g.sheets.Dates.rows[0], GS_DATES_HEADER);
});
