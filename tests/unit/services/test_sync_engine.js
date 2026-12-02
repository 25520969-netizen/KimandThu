// BUG-03: nothing is lost offline; writes retry and are removed only after confirmation.

function makeEngine(sendImpl, clock) {
  const store = createMemoryOutboxStore();
  const confirmed = [];
  const engine = new SyncEngine({
    store: store, send: sendImpl, now: () => clock.t,
    onConfirmed: (entry) => confirmed.push(entry.key)
  });
  return { engine: engine, store: store, confirmed: confirmed };
}

asyncTest("SyncEngine: offline write survives 10 minutes and is sent when online", async () => {
  const clock = { t: 0 };
  let online = false;
  const sent = [];
  const h = makeEngine(async (payload) => {
    if (!online) throw new TypeError("network down");
    sent.push(payload.id);
    return { status: "success" };
  }, clock);
  await h.engine.enqueue("memory:m1", { type: "memory", id: "m1" });
  await h.engine.flush();
  assertEqual(h.engine.keys(), ["memory:m1"], "kept after failure");
  clock.t = 10 * 60 * 1000;
  await h.engine.flush();
  assertEqual(h.engine.keys(), ["memory:m1"], "still kept while offline");
  online = true;
  clock.t += 10 * 60 * 1000;
  await h.engine.flush();
  assertEqual(h.engine.keys(), []);
  assertEqual(sent, ["m1"]);
  assertEqual(h.confirmed, ["memory:m1"]);
});

asyncTest("SyncEngine: respects backoff between attempts", async () => {
  const clock = { t: 1000 };
  let calls = 0;
  const h = makeEngine(async () => { calls += 1; return { status: "error", retryable: true }; }, clock);
  await h.engine.enqueue("place:p1", { type: "place", id: "p1" });
  await h.engine.flush();
  await h.engine.flush();
  assertEqual(calls, 1, "second flush is before nextAttemptAt");
  clock.t += 2500;
  await h.engine.flush();
  assertEqual(calls, 2);
});

asyncTest("SyncEngine: newer write to the same record replaces the queued one", async () => {
  const clock = { t: 0 };
  const sent = [];
  const h = makeEngine(async (p) => { sent.push(p.visited); return { status: "success" }; }, clock);
  await h.engine.enqueue("place:p1", { type: "place", id: "p1", visited: false });
  await h.engine.enqueue("place:p1", { type: "place", id: "p1", visited: true });
  await h.engine.flush();
  assertEqual(sent, [true], "one POST for two edits (BUG-06)");
});

asyncTest("SyncEngine: unauthorized keeps the entry and notifies", async () => {
  const clock = { t: 0 };
  let notified = 0;
  const store = createMemoryOutboxStore();
  const engine = new SyncEngine({
    store: store, now: () => clock.t, onUnauthorized: () => { notified += 1; },
    send: async () => ({ status: "error", code: "unauthorized" })
  });
  await engine.enqueue("chat:c1", { type: "chat_message", id: "c1" });
  await engine.flush();
  assertEqual(notified, 1);
  assertEqual(engine.keys(), ["chat:c1"]);
});

asyncTest("SyncEngine: reconcile removes entries proven by a pull; load restores from store", async () => {
  const clock = { t: 0 };
  const h = makeEngine(async () => { throw new Error("blocked"); }, clock);
  await h.engine.enqueue("memory:m1", { type: "memory", id: "m1" });
  await h.engine.enqueue("memory:m2", { type: "memory", id: "m2" });
  const removed = await h.engine.reconcile({ memories: [{ id: "m1" }] });
  assertEqual(removed, ["memory:m1"]);
  const reborn = new SyncEngine({ store: h.store, send: async () => ({}) });
  await reborn.load();
  assertEqual(reborn.keys(), ["memory:m2"]);
});

asyncTest("SyncEngine: unsupported 'ignored' responses are dropped, not retried forever", async () => {
  const h = makeEngine(async () => ({ status: "ignored" }), { t: 0 });
  await h.engine.enqueue("note:n1", { type: "note", id: "n1" });
  await h.engine.flush();
  assertEqual(h.engine.keys(), []);
});

asyncTest("SyncEngine: retryNow sends a backed-off entry immediately", async () => {
  const clock = { t: 0 };
  let online = false;
  const sent = [];
  const h = makeEngine(async (payload) => {
    if (!online) throw new TypeError("network down");
    sent.push(payload.id);
    return { status: "success" };
  }, clock);
  await h.engine.enqueue("chat:c1", { type: "chat_message", id: "c1" });
  await h.engine.flush();
  assertTrue(h.engine.getEntry("chat:c1").nextAttemptAt > clock.t, "backed off");
  online = true;
  await h.engine.flush();
  assertEqual(sent, [], "not due yet");
  await h.engine.retryNow("chat:c1");
  assertEqual(sent, ["c1"]);
  assertEqual(h.engine.keys(), []);
});

asyncTest("SyncEngine: a failed attempt calls onRetry once with attempts === 1", async () => {
  const clock = { t: 0 };
  const retries = [];
  const store = createMemoryOutboxStore();
  const engine = new SyncEngine({
    store: store, send: async () => { throw new TypeError("offline"); }, now: () => clock.t,
    onRetry: (entry) => retries.push([entry.key, entry.attempts])
  });
  await engine.enqueue("chat:c1", { type: "chat_message", id: "c1" });
  await engine.flush();
  assertEqual(retries, [["chat:c1", 1]]);
});

asyncTest("SyncEngine: canSend holds date entries queued with no attempt (M4)", async () => {
  const clock = { t: 0 };
  const sent = [];
  const store = createMemoryOutboxStore();
  const engine = new SyncEngine({
    store: store, now: () => clock.t,
    send: async (p) => { sent.push(p.id); return { status: "success" }; },
    canSend: (e) => !e.key.startsWith("date_plan:")
  });
  await engine.enqueue("memory:m1", { type: "memory", id: "m1" });
  await engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1" });
  await engine.flush();
  assertEqual(sent, ["m1"]);
  assertEqual(engine.keys(), ["date_plan:p1"]);
  assertEqual(engine.getEntry("date_plan:p1").attempts, 0);
  assertEqual(engine.getEntry("date_plan:p1").nextAttemptAt, 0);
});

asyncTest("SyncEngine: without canSend every due entry is sent (M4)", async () => {
  const clock = { t: 0 };
  const sent = [];
  const h = makeEngine(async (p) => { sent.push(p.id); return { status: "success" }; }, clock);
  await h.engine.enqueue("memory:m1", { type: "memory", id: "m1" });
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1" });
  await h.engine.flush();
  assertEqual(sent, ["m1", "p1"]);
  assertEqual(h.engine.keys(), []);
});

// ---------- BUG-01 (M4 triage t5): a write replaced while its send is in flight ----------

function seHeldEngine(replyFor) {
  const clock = { t: 0 };
  const sent = [];
  const holds = [];
  const confirmed = [];
  const store = createMemoryOutboxStore();
  const engine = new SyncEngine({
    store: store, now: () => clock.t,
    send: (p) => {
      sent.push(p.v);
      if (sent.length === 1) return new Promise((resolve) => holds.push(resolve));
      return Promise.resolve(replyFor(p));
    },
    onConfirmed: (entry) => confirmed.push([entry.key, entry.payload.v])
  });
  return { engine: engine, store: store, sent: sent, holds: holds, confirmed: confirmed };
}

asyncTest("SyncEngine: BUG-01 success for a replaced entry keeps the newer write, which the extra pass sends", async () => {
  const h = seHeldEngine(() => ({ status: "success" }));
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 1 });
  const first = h.engine.flush();
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 2 });
  const second = h.engine.flush();
  assertEqual(h.holds.length, 1, "v1 is in flight");
  h.holds[0]({ status: "success" });
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assertEqual(h.confirmed.some((c) => c[1] === 1), false, "v1 not confirmed");
  await first;
  await second;
  assertEqual(h.sent, [1, 2]);
  assertEqual(h.confirmed, [["date_plan:p1", 2]]);
  assertEqual(h.engine.keys(), []);
});

asyncTest("SyncEngine: BUG-01 success for a replaced entry leaves the newer one queued with payload v2", async () => {
  let release = null;
  const confirmed = [];
  const engine = new SyncEngine({
    store: createMemoryOutboxStore(), now: () => 0,
    send: () => new Promise((resolve) => { release = resolve; }),
    onConfirmed: (entry) => confirmed.push(entry.payload.v)
  });
  await engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 1 });
  const first = engine.flush();
  await engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 2 });
  release({ status: "success" });
  await first;
  assertEqual(engine.keys(), ["date_plan:p1"]);
  assertEqual(engine.getEntry("date_plan:p1").payload.v, 2);
  assertEqual(confirmed, []);
});

asyncTest("SyncEngine: BUG-01 an ignored reply for a replaced entry does not remove the newer one", async () => {
  const h = seHeldEngine(() => ({ status: "success" }));
  await h.engine.enqueue("date_idea:i1", { type: "date_idea", id: "i1", v: 1 });
  const first = h.engine.flush();
  await h.engine.enqueue("date_idea:i1", { type: "date_idea", id: "i1", v: 2 });
  h.holds[0]({ status: "ignored" });
  await first;
  assertEqual(h.engine.keys(), ["date_idea:i1"]);
  assertEqual(h.engine.getEntry("date_idea:i1").payload.v, 2);
  assertEqual(h.engine.getEntry("date_idea:i1").attempts, 0);
});

asyncTest("SyncEngine: BUG-01 a flush called mid-pass resolves only after v1 and the queued v2 were attempted", async () => {
  const h = seHeldEngine(() => ({ status: "success" }));
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 1 });
  h.engine.flush();
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1", v: 2 });
  let done = false;
  const second = h.engine.flush().then(() => { done = true; });
  await Promise.resolve();
  await Promise.resolve();
  assertEqual(done, false, "still waiting for v1");
  h.holds[0]({ status: "success" });
  await second;
  assertEqual(h.sent, [1, 2]);
  assertEqual(h.engine.keys(), []);
});

asyncTest("SyncEngine: BUG-02 reconcile keeps queued date upserts the pull holds and removes a date delete the pull confirms", async () => {
  const B02_clock = { t: 0 };
  const h = makeEngine(async () => { throw new TypeError("offline"); }, B02_clock);
  await h.engine.enqueue("date_plan:p1", { type: "date_plan", id: "p1" });
  await h.engine.enqueue("date_idea:i1", { type: "date_idea", id: "i1" });
  await h.engine.enqueue("date_plan:p2", { type: "delete_date_plan", id: "p2" });
  await h.engine.enqueue("memory:m1", { type: "memory", id: "m1" });
  const removed = await h.engine.reconcile({
    datePlans: [{ id: "p1" }], dateIdeas: [{ id: "i1" }], memories: [{ id: "m1" }],
    deleted: { datePlans: ["p2"], dateIdeas: [] }
  });
  assertEqual(removed, ["date_plan:p2", "memory:m1"]);
  assertEqual(h.engine.keys(), ["date_plan:p1", "date_idea:i1"]);
  ["date_plan:p1", "date_idea:i1"].forEach((k) => {
    assertEqual(h.engine.getEntry(k).attempts, 0, k + " attempts");
    assertEqual(h.engine.getEntry(k).nextAttemptAt, 0, k + " nextAttemptAt");
  });
});
