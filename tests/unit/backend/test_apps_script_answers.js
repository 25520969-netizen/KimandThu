// Backend: Hỏi nhau answers as Kind "answer" rows in the Dates sheet (job 4 M3). Uses the global
// createGasHarness from test_apps_script.js. Fake data only.

const GA_PASS = { passcode: "correct-horse-battery" };
const GA_ANSWER = (id, extra) => Object.assign({
  type: "answer", id: id, deck: "daily", day: "2026-12-19", questionId: "q-047", who: "one",
  text: "Vì bạn hay cười", choice: "", createdAt: 1000
}, extra || {});
const GA_DATES_HEADER = ["ID", "Kind", "Title", "Date", "DataJson", "CreatedAt", "UpdatedAt", "Deleted"];
const GA_PLAN = (id) => ({ type: "date_plan", id: id, title: "Đi ăn kem", date: "2026-12-19", time: "17:30", status: "planned", createdAt: 1000 });
const GA_IDEA = (id) => ({ type: "date_idea", id: id, source: "own", title: "Nấu lẩu", category: "o-nha" });
const GA_DAY = (id) => ({ type: "special_day", id: id, title: "Sinh nhật An", kind: "birthday", date: "2026-12-22", repeat: "yearly", remindDays: 7, createdAt: 1000 });
const GA_WISH = (id) => ({ type: "wish", id: id, title: "Ngắm tuyết", kind: "go", target: 0, progress: 0, status: "open", createdAt: 1000 });
const GA_WAIT = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };
const GA_FIELDS = ["deck", "day", "questionId", "who", "text", "choice", "createdAt"];

test("answers backend: upsert twice keeps one Kind answer row; Title is questionId, Date is day; read back", () => {
  const g = createGasHarness();
  assertEqual(g.post(GA_ANSWER("ans-daily-2026-12-19-one", { text: "Cũ" })).status, "success");
  const sent = GA_ANSWER("ans-daily-2026-12-19-one");
  assertEqual(g.post(sent).status, "success");
  assertEqual(g.sheets.Dates.rows.length, 2, "header + 1");
  const row = g.sheets.Dates.rows[1];
  assertEqual([row[1], row[2], row[3]], ["answer", "q-047", "2026-12-19"]);
  const out = g.get(GA_PASS);
  assertEqual(out.answers.length, 1);
  const a = out.answers[0];
  assertEqual(a.id, "ans-daily-2026-12-19-one");
  GA_FIELDS.forEach((k) => assertEqual(a[k], sent[k], k));
  assertEqual(typeof a.updatedAt, "number");
  assertTrue(a.updatedAt > 0, "updatedAt > 0");
});

test("answers backend: guest GET shape unchanged; authenticated GET adds answers keys", () => {
  const g = createGasHarness();
  g.post(GA_ANSWER("ans-1"));
  const guest = g.get({});
  assertEqual(Object.keys(guest), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted"]);
  assertEqual(Object.keys(guest.deleted), ["memories", "places"]);
  assertEqual("answers" in guest, false);
  const auth = g.get(GA_PASS);
  assertEqual(Object.keys(auth), ["serverTime", "isAuth", "since", "memories", "places", "period", "tasks", "deleted", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
  assertEqual(Object.keys(auth.deleted), ["memories", "places", "datePlans", "dateIdeas", "specialDays", "wishes", "answers"]);
});

test("answers backend: a row marked deleted by hand is listed in deleted.answers and stays deleted", () => {
  const g = createGasHarness();
  g.post(GA_ANSWER("ans-1"));
  g.sheets.Dates.rows[1][7] = true;
  let out = g.get(GA_PASS);
  assertEqual(out.deleted.answers, ["ans-1"]);
  assertEqual(out.answers.map((a) => a.id), []);
  assertTrue(g.post(GA_ANSWER("ans-1", { text: "lại" })).deleted === true, "late upsert cannot resurrect");
  out = g.get(GA_PASS);
  assertEqual(out.deleted.answers, ["ans-1"]);
  assertEqual(out.answers.length, 0);
});

test("answers backend: since returns only answers changed after the mark", () => {
  const g = createGasHarness();
  g.post(GA_ANSWER("ans-1"));
  GA_WAIT(3);
  const mark = Date.now();
  GA_WAIT(3);
  g.post(GA_ANSWER("ans-2", { who: "two" }));
  const out = g.get(Object.assign({ since: String(mark) }, GA_PASS));
  assertEqual(out.answers.map((a) => a.id), ["ans-2"]);
  assertEqual(out.deleted.answers, []);
});

test("answers backend: unauthorized answer POST is refused; delete_answer is ignored", () => {
  const g = createGasHarness();
  const payload = GA_ANSWER("ans-1");
  assertEqual(g.postRaw(payload).code, "unauthorized");
  assertEqual(g.postRaw(Object.assign({ passcode: "wrong-passcode-xx" }, payload)).code, "unauthorized");
  assertEqual(g.sheets.Dates, undefined);
  assertEqual(g.post({ type: "delete_answer", id: "ans-1" }).status, "ignored");
});

test("answers backend: sanitizing drops the passcode and unknown keys, clamps, blocks formula injection", () => {
  const g = createGasHarness();
  g.post(GA_ANSWER("ans-1", { text: "t".repeat(350), questionId: "q".repeat(50), evil: "<script>", syncState: "pending" }));
  const row = g.sheets.Dates.rows[1];
  const json = String(row[4]);
  assertEqual(json.indexOf("correct-horse-battery"), -1, "no passcode in DataJson");
  assertEqual(row.join("|").indexOf("correct-horse-battery"), -1, "no passcode in any cell");
  const data = JSON.parse(json);
  assertEqual(Object.keys(data), GA_FIELDS);
  assertEqual(json.indexOf("evil"), -1, "no evil key or value");
  assertEqual("type" in data, false, "no type key");
  assertEqual([data.text.length, data.questionId.length], [300, 40]);
  const byId = (id) => JSON.parse(g.sheets.Dates.rows.find((r) => r[0] === id)[4]);
  g.post(GA_ANSWER("ans-2", { deck: "evil", who: "three", day: "19/12/2026" }));
  assertEqual([byId("ans-2").deck, byId("ans-2").who, byId("ans-2").day], ["daily", "one", ""]);
  g.post(GA_ANSWER("ans-3", { deck: "pick", text: "x", choice: "b" }));
  assertEqual([byId("ans-3").text, byId("ans-3").choice], ["", "b"]);
  g.post(GA_ANSWER("ans-4", { deck: "pick", choice: "c" }));
  assertEqual(byId("ans-4").choice, "");
  g.post(GA_ANSWER("ans-5", { deck: "daily", choice: "a" }));
  assertEqual(byId("ans-5").choice, "");
  g.post(GA_ANSWER("ans-6", { questionId: "=1+1" }));
  assertEqual(g.sheets.Dates.rows.find((r) => r[0] === "ans-6")[2], "'=1+1");
  assertEqual(byId("ans-6").questionId, "=1+1");
});

test("answers backend: plans, ideas, special days, wishes and answers come back only under their own key", () => {
  const g = createGasHarness();
  g.post(GA_PLAN("plan-1"));
  g.post(GA_IDEA("idea-1"));
  g.post(GA_DAY("day-1"));
  g.post(GA_WISH("wish-1"));
  g.post(GA_ANSWER("ans-1"));
  const out = g.get(GA_PASS);
  assertEqual(out.datePlans.map((p) => p.id), ["plan-1"]);
  assertEqual(out.dateIdeas.map((i) => i.id), ["idea-1"]);
  assertEqual(out.specialDays.map((d) => d.id), ["day-1"]);
  assertEqual(out.wishes.map((w) => w.id), ["wish-1"]);
  assertEqual(out.answers.map((a) => a.id), ["ans-1"]);
});

test("answers backend: an answer row with corrupt DataJson is skipped; the Dates header is unchanged", () => {
  const g = createGasHarness();
  g.post(GA_ANSWER("ans-1"));
  const now = Date.now();
  g.sheets.Dates.rows.push(["ans-bad", "answer", "q-001", "2026-12-19", "{not json", now, now, false]);
  const out = g.get(GA_PASS);
  assertEqual(out.answers.map((a) => a.id), ["ans-1"]);
  assertEqual(g.sheets.Dates.rows[0], GA_DATES_HEADER);
});
