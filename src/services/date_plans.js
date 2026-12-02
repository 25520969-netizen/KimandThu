/**
 * Pure operations on date plans (Hẹn hò). Inputs are never mutated; every "plans" result is a new array.
 *   plan: { id, title, date: "YYYY-MM-DD", time: "HH:MM" | "", placeId, placeName,
 *           checklist: [{text, done}], budget, notes, status: "planned" | "done" | "cancelled",
 *           ideaId, ideaTitle, memoryId, createdAt, updatedAt, syncState? }
 * "Overdue" is derived (planned and date < todayIso), never stored. All day compares are
 * string compares of YYYY-MM-DD; "today" always comes from formatLocalDate (local calendar).
 */
(function (root) {
  "use strict";

  const PLAN_STATUSES = ["planned", "done", "cancelled"];
  const PLAN_LIMITS = { title: 80, checklistItems: 10, checklistText: 60, budget: 60, notes: 500, placeName: 120 };
  const ID_MAX = 120;
  const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
  const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const MS_PER_DAY = 86400000;
  const HOME_WINDOW_MS = 24 * 3600 * 1000;
  const RELATIVE_MAX_DAYS = 30;
  const DEFAULT_MOMENT_TIME = "12:00";
  const PLACE_TITLE_PREFIX = "Hẹn ở ";
  const ALLOWED_TRANSITIONS = ["planned>done", "planned>cancelled", "done>planned", "cancelled>planned"];

  function clampText(value, max) {
    return String(value == null ? "" : value).trim().slice(0, max);
  }

  function normalizeDate(value) {
    const match = DATE_PATTERN.exec(String(value == null ? "" : value));
    if (!match) return "";
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const check = new Date(Date.UTC(y, m - 1, d));
    const real = check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
    return real ? match[0] : "";
  }

  function normalizeTime(value) {
    const match = TIME_PATTERN.exec(String(value == null ? "" : value));
    return match ? match[0] : "";
  }

  function normalizeChecklist(list) {
    if (!Array.isArray(list)) return [];
    return list
      .map((item) => ({ text: clampText(item && item.text, PLAN_LIMITS.checklistText), done: !!item && item.done === true }))
      .filter((item) => item.text !== "")
      .slice(0, PLAN_LIMITS.checklistItems);
  }

  function normalizePlanFields(fields) {
    const f = fields || {};
    return {
      title: clampText(f.title, PLAN_LIMITS.title),
      date: normalizeDate(f.date),
      time: normalizeTime(f.time),
      placeId: clampText(f.placeId, ID_MAX),
      placeName: clampText(f.placeName, PLAN_LIMITS.placeName),
      checklist: normalizeChecklist(f.checklist),
      budget: clampText(f.budget, PLAN_LIMITS.budget),
      notes: clampText(f.notes, PLAN_LIMITS.notes),
      ideaId: clampText(f.ideaId, ID_MAX),
      ideaTitle: clampText(f.ideaTitle, PLAN_LIMITS.title)
    };
  }

  function missingPlanFields(fields) {
    const n = normalizePlanFields(fields);
    const missing = [];
    if (!n.title) missing.push("title");
    if (!n.date) missing.push("date");
    return missing;
  }

  function requireFields(fields) {
    const missing = missingPlanFields(fields);
    if (missing.length) throw new Error("missing:" + missing.join(","));
  }

  function createDatePlan(fields, ctx) {
    requireFields(fields);
    const n = normalizePlanFields(fields);
    return Object.assign({ id: ctx.id }, n, { status: "planned", memoryId: "", createdAt: ctx.now, updatedAt: ctx.now });
  }

  function mapPlan(plans, id, change) {
    return plans.map((p) => (p.id === id ? change(p) : p));
  }

  function updateDatePlan(plans, id, fields, now) {
    requireFields(fields);
    const n = normalizePlanFields(fields);
    const edit = {
      title: n.title, date: n.date, time: n.time, placeId: n.placeId, placeName: n.placeName,
      checklist: n.checklist, budget: n.budget, notes: n.notes, updatedAt: now
    };
    return mapPlan(plans, id, (p) => Object.assign({}, p, edit));
  }

  function canChangePlanStatus(from, to) {
    return ALLOWED_TRANSITIONS.indexOf(from + ">" + to) !== -1;
  }

  function setDatePlanStatus(plans, id, status, now) {
    const target = plans.find((p) => p.id === id);
    if (!target || target.status === status) return plans.slice();
    if (!canChangePlanStatus(target.status, status)) throw new Error("transition");
    return mapPlan(plans, id, (p) => Object.assign({}, p, { status: status, updatedAt: now }));
  }

  function toggleChecklistItem(plans, id, index, now) {
    return mapPlan(plans, id, (p) => {
      if (!p.checklist[index]) return p;
      const checklist = p.checklist.map((item, i) => (i === index ? { text: item.text, done: !item.done } : item));
      return Object.assign({}, p, { checklist: checklist, updatedAt: now });
    });
  }

  function linkPlanMemory(plans, id, memoryId, now) {
    return mapPlan(plans, id, (p) => Object.assign({}, p, { memoryId: String(memoryId || ""), updatedAt: now }));
  }

  function removeDatePlan(plans, id) {
    return plans.filter((p) => p.id !== id);
  }

  function planBucket(plan, todayIso) {
    if (plan.status === "done") return "done";
    if (plan.status === "cancelled") return "cancelled";
    return plan.date < todayIso ? "overdue" : "upcoming";
  }

  function compareText(a, b) {
    if (a === b) return 0;
    return a < b ? -1 : 1;
  }

  function upcomingDatePlans(plans, todayIso) {
    return plans
      .filter((p) => planBucket(p, todayIso) === "upcoming")
      .sort((a, b) => compareText(a.date, b.date) || compareText(a.time, b.time) || a.createdAt - b.createdAt);
  }

  function pastDatePlans(plans, todayIso) {
    return plans
      .filter((p) => planBucket(p, todayIso) !== "upcoming")
      .sort((a, b) => compareText(b.date, a.date) || compareText(b.time, a.time) || b.createdAt - a.createdAt);
  }

  function overduePlanCount(plans, todayIso) {
    return plans.filter((p) => planBucket(p, todayIso) === "overdue").length;
  }

  function groupPlansByMonth(sortedPlans) {
    const groups = [];
    sortedPlans.forEach((p) => {
      const month = p.date.slice(0, 7);
      const last = groups[groups.length - 1];
      if (last && last.month === month) last.plans.push(p);
      else groups.push({ month: month, plans: [p] });
    });
    return groups;
  }

  function dayNumberOf(iso) {
    const m = DATE_PATTERN.exec(String(iso));
    return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY) : NaN;
  }

  function daysUntil(dateIso, todayIso) {
    return dayNumberOf(dateIso) - dayNumberOf(todayIso);
  }

  function relativeDayLabel(dateIso, todayIso) {
    const n = daysUntil(dateIso, todayIso);
    if (n === 0) return "Hôm nay";
    if (n === 1) return "Ngày mai";
    if (n >= 2 && n <= RELATIVE_MAX_DAYS) return "Còn " + n + " ngày";
    return "";
  }

  function planStartMs(plan) {
    const d = DATE_PATTERN.exec(plan.date);
    const t = TIME_PATTERN.exec(plan.time || "");
    return new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), t ? Number(t[1]) : 0, t ? Number(t[2]) : 0).getTime();
  }

  function nextHomeDatePlan(plans, now) {
    const todayIso = root.formatLocalDate(now);
    const found = upcomingDatePlans(plans, todayIso).find(
      (p) => p.date === todayIso || planStartMs(p) - now.getTime() <= HOME_WINDOW_MS
    );
    return found || null;
  }

  function planChecklistProgress(plan) {
    const list = plan.checklist || [];
    return { done: list.filter((i) => i.done).length, total: list.length };
  }

  function planMenuActions(plan, todayIso, where) {
    const bucket = planBucket(plan, todayIso);
    if (where === "detail") {
      if (bucket === "upcoming" || bucket === "overdue") return ["cancel", "delete"];
      return bucket === "done" ? ["reopen", "delete"] : ["edit", "delete"];
    }
    if (bucket === "upcoming") return ["edit", "cancel", "delete"];
    if (bucket === "overdue") return ["edit", "delete"];
    return ["edit", "reopen", "delete"];
  }

  function planPrefillFromIdea(idea) {
    return {
      title: clampText(idea.title, PLAN_LIMITS.title),
      notes: clampText(idea.note, PLAN_LIMITS.notes),
      placeId: String(idea.placeId || ""),
      ideaId: String(idea.id || ""),
      ideaTitle: clampText(idea.title, PLAN_LIMITS.title)
    };
  }

  function planPrefillFromPlace(place) {
    return {
      title: clampText(PLACE_TITLE_PREFIX + place.name, PLAN_LIMITS.title),
      placeId: String(place.id || ""),
      placeName: clampText(place.name, PLAN_LIMITS.placeName)
    };
  }

  function resolvePlanPlace(plan, places) {
    if (!plan.placeId) return null;
    const place = (places || []).find((p) => p.id === plan.placeId);
    if (place) return { place: place, deleted: false, name: place.name };
    return { place: null, deleted: true, name: plan.placeName || "" };
  }

  function resolvePlanMemory(plan, memories) {
    if (!plan.memoryId) return null;
    return (memories || []).find((m) => m.id === plan.memoryId) || null;
  }

  /** Outbox payload of a plan: a whitelist, never syncState or updatedAt. */
  function datePlanPayload(plan) {
    const checklist = Array.isArray(plan.checklist) ? plan.checklist : [];
    return {
      type: "date_plan", id: plan.id, title: plan.title, date: plan.date, time: plan.time,
      placeId: plan.placeId, placeName: plan.placeName,
      checklist: checklist.map((item) => ({ text: String(item && item.text != null ? item.text : ""), done: !!item && item.done === true })),
      budget: plan.budget, notes: plan.notes, status: plan.status, ideaId: plan.ideaId, ideaTitle: plan.ideaTitle,
      memoryId: plan.memoryId, createdAt: plan.createdAt
    };
  }

  function momentPrefillFromPlan(plan, places) {
    const link = resolvePlanPlace(plan, places);
    const live = link && !link.deleted;
    return {
      title: plan.title,
      date: plan.date + "T" + (plan.time || DEFAULT_MOMENT_TIME),
      location: link ? link.name : "",
      placeId: live ? link.place.id : "",
      story: plan.notes || ""
    };
  }

  root.PLAN_STATUSES = PLAN_STATUSES;
  root.datePlanPayload = datePlanPayload;
  root.PLAN_LIMITS = PLAN_LIMITS;
  root.normalizePlanFields = normalizePlanFields;
  root.missingPlanFields = missingPlanFields;
  root.createDatePlan = createDatePlan;
  root.updateDatePlan = updateDatePlan;
  root.canChangePlanStatus = canChangePlanStatus;
  root.setDatePlanStatus = setDatePlanStatus;
  root.toggleChecklistItem = toggleChecklistItem;
  root.linkPlanMemory = linkPlanMemory;
  root.removeDatePlan = removeDatePlan;
  root.planBucket = planBucket;
  root.upcomingDatePlans = upcomingDatePlans;
  root.pastDatePlans = pastDatePlans;
  root.overduePlanCount = overduePlanCount;
  root.groupPlansByMonth = groupPlansByMonth;
  root.daysUntil = daysUntil;
  root.relativeDayLabel = relativeDayLabel;
  root.nextHomeDatePlan = nextHomeDatePlan;
  root.planChecklistProgress = planChecklistProgress;
  root.planMenuActions = planMenuActions;
  root.planPrefillFromIdea = planPrefillFromIdea;
  root.planPrefillFromPlace = planPrefillFromPlace;
  root.momentPrefillFromPlan = momentPrefillFromPlan;
  root.resolvePlanPlace = resolvePlanPlace;
  root.resolvePlanMemory = resolvePlanMemory;
})(typeof window !== "undefined" ? window : this);
