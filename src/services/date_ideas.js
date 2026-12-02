/**
 * Pure operations on the date-ideas bank (Hẹn hò). Inputs are never mutated and every
 * "records" result is a new array. Seed content comes from DATE_IDEA_SEED and is never stored.
 *   own idea  : { id, source: "own", title, category, budget, note, placeId, favorite, createdAt, updatedAt, syncState? }
 *   seed state: { id: "seed-NNN", source: "seed", favorite, hidden, updatedAt, syncState? }
 */
(function (root) {
  "use strict";

  const IDEA_RECENT_WINDOW = 5;
  const IDEA_TITLE_MAX = 80;
  const IDEA_NOTE_MAX = 200;
  const DEFAULT_CATEGORY = "an-uong";
  const SEED_ID_PATTERN = /^seed-\d{3}$/;
  const FAVORITE_FILTER = "yeu-thich";

  function isSeedIdeaId(id) {
    return SEED_ID_PATTERN.test(String(id));
  }

  function clampText(value, max) {
    return String(value == null ? "" : value).trim().slice(0, max);
  }

  function normalizeIdeaFields(fields) {
    const f = fields || {};
    const category = String(f.category || "");
    const budget = String(f.budget || "");
    return {
      title: clampText(f.title, IDEA_TITLE_MAX),
      category: root.DATE_IDEA_CATEGORIES.some((c) => c.id === category) ? category : DEFAULT_CATEGORY,
      budget: root.DATE_IDEA_BUDGETS.some((b) => b.id === budget) ? budget : "",
      note: clampText(f.note, IDEA_NOTE_MAX),
      placeId: clampText(f.placeId, 120)
    };
  }

  function requireTitle(normalized) {
    if (!normalized.title) throw new Error("title");
  }

  function createOwnIdea(fields, ctx) {
    const n = normalizeIdeaFields(fields);
    requireTitle(n);
    return Object.assign({ id: ctx.id, source: "own" }, n, { favorite: false, createdAt: ctx.now, updatedAt: ctx.now });
  }

  function isOwnRecord(record, id) {
    return record.id === id && record.source === "own";
  }

  function updateOwnIdea(records, id, fields, now) {
    if (isSeedIdeaId(id) || !records.some((r) => isOwnRecord(r, id))) return records.slice();
    const n = normalizeIdeaFields(fields);
    requireTitle(n);
    return records.map((r) => (isOwnRecord(r, id) ? Object.assign({}, r, n, { updatedAt: now }) : r));
  }

  function removeOwnIdea(records, id) {
    if (isSeedIdeaId(id)) return records.slice();
    return records.filter((r) => !isOwnRecord(r, id));
  }

  /** Inserts or updates the single state record of a seed idea. */
  function upsertSeedState(records, seedId, patch, now) {
    const existing = records.find((r) => r.id === seedId && r.source === "seed");
    const record = Object.assign(
      { id: seedId, source: "seed", favorite: false, hidden: false },
      existing || {},
      patch,
      { updatedAt: now }
    );
    const next = existing ? records.map((r) => (r === existing ? record : r)) : records.concat([record]);
    return { records: next, record: record };
  }

  function setIdeaFavorite(records, id, favorite, now) {
    const value = favorite === true;
    if (isSeedIdeaId(id)) return upsertSeedState(records, id, { favorite: value }, now);
    const target = records.find((r) => isOwnRecord(r, id));
    if (!target) return { records: records.slice(), record: null };
    const record = Object.assign({}, target, { favorite: value, updatedAt: now });
    return { records: records.map((r) => (r === target ? record : r)), record: record };
  }

  function setSeedIdeaHidden(records, seedId, hidden, now) {
    if (!isSeedIdeaId(seedId)) throw new Error("not seed");
    return upsertSeedState(records, seedId, { hidden: hidden === true }, now);
  }

  function unhideAllSeedIdeas(records, now) {
    const changed = [];
    const next = records.map((r) => {
      if (r.source !== "seed" || r.hidden !== true) return r;
      const record = Object.assign({}, r, { hidden: false, updatedAt: now });
      changed.push(record);
      return record;
    });
    return { records: next, changed: changed };
  }

  function seedIdeaCopyFields(seedIdea) {
    return {
      title: seedIdea.title,
      category: seedIdea.category,
      budget: seedIdea.budget,
      note: seedIdea.note,
      placeId: ""
    };
  }

  function ownIdeaView(r) {
    return {
      id: r.id, source: "own", title: r.title, category: r.category, budget: r.budget, note: r.note,
      placeId: r.placeId || "", favorite: r.favorite === true, hidden: false,
      pending: r.syncState === "pending", createdAt: r.createdAt || 0
    };
  }

  function seedIdeaView(seedIdea, state) {
    return {
      id: seedIdea.id, source: "seed", title: seedIdea.title, category: seedIdea.category,
      budget: seedIdea.budget, note: seedIdea.note, placeId: "",
      favorite: !!state && state.favorite === true, hidden: !!state && state.hidden === true,
      pending: false, createdAt: 0
    };
  }

  function buildIdeaList(seed, records) {
    const own = records.filter((r) => r.source === "own").map(ownIdeaView)
      .sort((a, b) => b.createdAt - a.createdAt);
    const states = new Map();
    records.forEach((r) => { if (r.source === "seed") states.set(r.id, r); });
    const seeds = seed.map((s) => seedIdeaView(s, states.get(s.id)));
    const all = own.concat(seeds);
    return all.filter((i) => i.favorite).concat(all.filter((i) => !i.favorite));
  }

  function filterIdeaList(list, filter) {
    const category = (filter && filter.category) || "all";
    const budget = (filter && filter.budget) || "all";
    return list.filter((i) => {
      if (i.hidden) return false;
      if (category === FAVORITE_FILTER && !i.favorite) return false;
      if (category !== "all" && category !== FAVORITE_FILTER && i.category !== category) return false;
      return budget === "all" || i.budget === budget;
    });
  }

  function hiddenIdeaList(list) {
    return list.filter((i) => i.source === "seed" && i.hidden);
  }

  /** Outbox payload of an idea record (own idea or seed state): a whitelist, never syncState or updatedAt. */
  function dateIdeaPayload(record) {
    if (record.source === "seed") {
      return { type: "date_idea", id: record.id, source: "seed", favorite: record.favorite === true, hidden: record.hidden === true };
    }
    return {
      type: "date_idea", id: record.id, source: "own", title: record.title, category: record.category,
      budget: record.budget, note: record.note, placeId: record.placeId, favorite: record.favorite === true,
      hidden: false, createdAt: record.createdAt
    };
  }

  function pickRandomIdea(candidates, recentIds, random) {
    if (!candidates.length) return null;
    const recent = new Set(recentIds);
    let pool = candidates.filter((c) => !recent.has(c.id));
    if (!pool.length) {
      const last = recentIds[recentIds.length - 1];
      pool = candidates.length > 1 ? candidates.filter((c) => c.id !== last) : candidates.slice();
    }
    const i = Math.max(0, Math.min(pool.length - 1, Math.floor(random() * pool.length)));
    return pool[i];
  }

  function rememberShownIdea(recentIds, id, size) {
    const keep = size === undefined ? IDEA_RECENT_WINDOW : size;
    return recentIds.filter((x) => x !== id).concat([id]).slice(-keep);
  }

  root.IDEA_RECENT_WINDOW = IDEA_RECENT_WINDOW;
  root.dateIdeaPayload = dateIdeaPayload;
  root.isSeedIdeaId = isSeedIdeaId;
  root.normalizeIdeaFields = normalizeIdeaFields;
  root.createOwnIdea = createOwnIdea;
  root.updateOwnIdea = updateOwnIdea;
  root.removeOwnIdea = removeOwnIdea;
  root.setIdeaFavorite = setIdeaFavorite;
  root.setSeedIdeaHidden = setSeedIdeaHidden;
  root.unhideAllSeedIdeas = unhideAllSeedIdeas;
  root.seedIdeaCopyFields = seedIdeaCopyFields;
  root.buildIdeaList = buildIdeaList;
  root.filterIdeaList = filterIdeaList;
  root.hiddenIdeaList = hiddenIdeaList;
  root.pickRandomIdea = pickRandomIdea;
  root.rememberShownIdea = rememberShownIdea;
})(typeof window !== "undefined" ? window : this);
