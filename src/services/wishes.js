/**
 * Pure wish (Ước mơ chung) logic: normalising, create/update/remove, counter, done/reopen, links,
 * splitting, filtering, summary, menu names, prefills and the sync payload. Days are ISO strings.
 * Depends on: calendar_month.js (parseIsoDate). Inputs are never mutated.
 */
(function (root) {
  "use strict";

  const WISH_KINDS = [
    { id: "try", label: "Muốn thử", icon: "sparkle" },
    { id: "go", label: "Muốn đi", icon: "pin" },
    { id: "buy", label: "Muốn có", icon: "gift" },
    { id: "other", label: "Khác", icon: "star" }
  ];
  const WISH_LIMITS = { title: 80, note: 200, placeName: 120, id: 120, targetMin: 2, targetMax: 99 };
  const PLAN_NOTES_MAX = 500;
  const DEFAULT_KIND = "other";
  const DEFAULT_ICON = "star";
  const DEFAULT_LABEL = "Khác";
  const MOMENT_TIME = "T12:00";
  const PERCENT = 100;

  function clamp(value, max) {
    return String(value === undefined || value === null ? "" : value).trim().slice(0, max);
  }

  function findKind(kind) {
    return WISH_KINDS.find((k) => k.id === kind) || null;
  }

  function wishKindLabel(kind) {
    const found = findKind(kind);
    return found ? found.label : DEFAULT_LABEL;
  }

  function wishKindIcon(kind) {
    const found = findKind(kind);
    return found ? found.icon : DEFAULT_ICON;
  }

  function normalizeWishTarget(value) {
    const n = Math.floor(Number(value));
    if (!isFinite(n) || n < WISH_LIMITS.targetMin) return 0;
    return n > WISH_LIMITS.targetMax ? WISH_LIMITS.targetMax : n;
  }

  function normalizeWishFields(fields) {
    const f = fields || {};
    return {
      title: clamp(f.title, WISH_LIMITS.title),
      kind: findKind(f.kind) ? f.kind : DEFAULT_KIND,
      note: clamp(f.note, WISH_LIMITS.note),
      placeId: clamp(f.placeId, WISH_LIMITS.id),
      placeName: clamp(f.placeName, WISH_LIMITS.placeName),
      target: normalizeWishTarget(f.target)
    };
  }

  function missingWishFields(fields) {
    return normalizeWishFields(fields).title ? [] : ["title"];
  }

  function requireFields(fields) {
    const missing = missingWishFields(fields);
    if (missing.length) throw new Error("missing:" + missing.join(","));
  }

  function createWish(fields, ctx) {
    requireFields(fields);
    return Object.assign({ id: ctx.id }, normalizeWishFields(fields), {
      progress: 0, status: "open", doneOn: "", memoryId: "", planId: "", createdAt: ctx.now, updatedAt: ctx.now
    });
  }

  function updateWish(wishes, id, fields, now) {
    requireFields(fields);
    const n = normalizeWishFields(fields);
    return wishes.map((w) => (w.id === id
      ? Object.assign({}, w, n, { progress: Math.min(w.progress || 0, n.target), updatedAt: now })
      : w));
  }

  function removeWish(wishes, id) {
    return wishes.filter((w) => w.id !== id);
  }

  function setWishDone(wishes, id, doneOn, now) {
    if (!root.parseIsoDate(doneOn)) throw new Error("date");
    return wishes.map((w) => (w.id === id && w.status === "open"
      ? Object.assign({}, w, { status: "done", doneOn: doneOn, updatedAt: now })
      : w));
  }

  function reopenWish(wishes, id, now) {
    return wishes.map((w) => (w.id === id && w.status === "done"
      ? Object.assign({}, w, { status: "open", doneOn: "", updatedAt: now })
      : w));
  }

  function canStepWish(wish, delta) {
    if (!wish || wish.status !== "open" || !(wish.target > 0)) return false;
    const progress = wish.progress || 0;
    return delta > 0 ? progress < wish.target : progress > 0;
  }

  function stepWishProgress(wishes, id, delta, now) {
    return wishes.map((w) => (w.id === id && canStepWish(w, delta)
      ? Object.assign({}, w, { progress: (w.progress || 0) + delta, updatedAt: now })
      : w));
  }

  function linkValue(value) {
    return String(value === undefined || value === null ? "" : value);
  }

  function linkWishMemory(wishes, id, memoryId, now) {
    return wishes.map((w) => (w.id === id ? Object.assign({}, w, { memoryId: linkValue(memoryId), updatedAt: now }) : w));
  }

  function linkWishPlan(wishes, id, planId, now) {
    return wishes.map((w) => (w.id === id ? Object.assign({}, w, { planId: linkValue(planId), updatedAt: now }) : w));
  }

  function compareText(a, b) {
    const x = String(a);
    const y = String(b);
    if (x < y) return -1;
    return x > y ? 1 : 0;
  }

  function splitWishes(wishes) {
    const open = wishes.filter((w) => w.status !== "done");
    const done = wishes.filter((w) => w.status === "done");
    open.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || compareText(a.id, b.id));
    done.sort((a, b) => compareText(b.doneOn || "", a.doneOn || "") || (b.updatedAt || 0) - (a.updatedAt || 0) || compareText(a.id, b.id));
    return { open: open, done: done };
  }

  function filterWishes(list, kind) {
    return findKind(kind) ? list.filter((w) => w.kind === kind) : list.slice();
  }

  function wishSummary(wishes) {
    const total = wishes.length;
    const done = wishes.filter((w) => w.status === "done").length;
    return { total: total, done: done, percent: total ? Math.round(done * PERCENT / total) : 0 };
  }

  function wishMenuActions(wish) {
    if (wish.status === "done") return ["edit", "reopen", "delete"];
    const actions = ["edit", "plan"];
    if (wish.target > 0 && wish.progress > 0) actions.push("unstep");
    actions.push("delete");
    return actions;
  }

  function resolveWishPlace(wish, places) {
    if (!wish.placeId) return null;
    const found = (places || []).find((p) => String(p.id) === String(wish.placeId));
    if (found) return { place: found, deleted: false, name: found.name };
    return { place: null, deleted: true, name: wish.placeName || "" };
  }

  function resolveLink(link, list) {
    if (!link) return null;
    return (list || []).find((x) => String(x.id) === String(link)) || null;
  }

  function resolveWishMemory(wish, memories) {
    return resolveLink(wish.memoryId, memories);
  }

  function resolveWishPlan(wish, plans) {
    return resolveLink(wish.planId, plans);
  }

  function livePlaceId(wish, places) {
    const link = resolveWishPlace(wish, places);
    return link && !link.deleted ? String(link.place.id) : "";
  }

  function momentPrefillFromWish(wish, places, todayIso) {
    const link = resolveWishPlace(wish, places);
    return {
      title: wish.title,
      date: (wish.doneOn || todayIso) + MOMENT_TIME,
      location: link ? link.name : "",
      placeId: livePlaceId(wish, places),
      story: wish.note || ""
    };
  }

  function planPrefillFromWish(wish, places) {
    return {
      title: clamp(wish.title, WISH_LIMITS.title),
      notes: clamp(wish.note, PLAN_NOTES_MAX),
      placeId: livePlaceId(wish, places)
    };
  }

  function wishPrefillFromPlace(place) {
    return {
      title: clamp("Cùng đến " + place.name, WISH_LIMITS.title),
      kind: "go",
      placeId: String(place.id || ""),
      placeName: clamp(place.name, WISH_LIMITS.placeName)
    };
  }

  function wishPayload(wish) {
    return {
      type: "wish", id: wish.id, title: wish.title, kind: wish.kind, note: wish.note,
      placeId: wish.placeId, placeName: wish.placeName, target: wish.target, progress: wish.progress,
      status: wish.status, doneOn: wish.doneOn, memoryId: wish.memoryId, planId: wish.planId, createdAt: wish.createdAt
    };
  }

  root.WISH_KINDS = WISH_KINDS;
  root.WISH_LIMITS = WISH_LIMITS;
  root.wishKindLabel = wishKindLabel;
  root.wishKindIcon = wishKindIcon;
  root.normalizeWishTarget = normalizeWishTarget;
  root.normalizeWishFields = normalizeWishFields;
  root.missingWishFields = missingWishFields;
  root.createWish = createWish;
  root.updateWish = updateWish;
  root.removeWish = removeWish;
  root.setWishDone = setWishDone;
  root.reopenWish = reopenWish;
  root.canStepWish = canStepWish;
  root.stepWishProgress = stepWishProgress;
  root.linkWishMemory = linkWishMemory;
  root.linkWishPlan = linkWishPlan;
  root.splitWishes = splitWishes;
  root.filterWishes = filterWishes;
  root.wishSummary = wishSummary;
  root.wishMenuActions = wishMenuActions;
  root.resolveWishPlace = resolveWishPlace;
  root.resolveWishMemory = resolveWishMemory;
  root.resolveWishPlan = resolveWishPlan;
  root.momentPrefillFromWish = momentPrefillFromWish;
  root.planPrefillFromWish = planPrefillFromWish;
  root.wishPrefillFromPlace = wishPrefillFromPlace;
  root.wishPayload = wishPayload;
})(typeof window !== "undefined" ? window : this);
