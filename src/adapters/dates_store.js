/**
 * Local persistence for Hẹn hò (plans, own ideas and seed-idea state, tombstones).
 * `storage` is any object with getItem/setItem (window.localStorage in the browser).
 * A null storage, or one that throws on access, falls back to an in-memory map.
 * Unreadable data is never silently overwritten: the next save first copies the raw
 * string to "<key>_unreadable" (only when that backup key is still empty).
 */
(function (root) {
  "use strict";

  const DATES_STORAGE_KEYS = {
    plans: "journey_date_plans_v1",
    ideas: "journey_date_ideas_v1",
    deletedPlans: "journey_deleted_date_plan_ids",
    deletedIdeas: "journey_deleted_date_idea_ids",
    specialDays: "journey_special_days_v1",
    deletedSpecialDays: "journey_deleted_special_day_ids",
    wishes: "journey_wishes_v1",
    deletedWishes: "journey_deleted_wish_ids"
  };
  const BACKUP_SUFFIX = "_unreadable";

  function createMemoryStorage() {
    const data = new Map();
    return {
      getItem: (key) => (data.has(key) ? data.get(key) : null),
      setItem: (key, value) => { data.set(key, String(value)); }
    };
  }

  function usableStorage(storage) {
    if (!storage) return createMemoryStorage();
    try {
      storage.getItem(DATES_STORAGE_KEYS.plans);
      return storage;
    } catch (err) {
      return createMemoryStorage();
    }
  }

  function isRecordWithId(value) {
    return !!value && typeof value === "object" && !Array.isArray(value) && typeof value.id === "string" && value.id !== "";
  }

  function createDatesStore(storage) {
    const store = usableStorage(storage);
    const unreadable = new Map();

    function readRaw(key) {
      try {
        return store.getItem(key);
      } catch (err) {
        return null;
      }
    }

    function loadList(key) {
      const raw = readRaw(key);
      if (raw === null || raw === undefined) return { items: [], error: false };
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        parsed = null;
      }
      if (!Array.isArray(parsed)) {
        unreadable.set(key, String(raw));
        return { items: [], error: true };
      }
      unreadable.delete(key);
      return { items: parsed.filter(isRecordWithId), error: false };
    }

    function backupUnreadable(key) {
      if (!unreadable.has(key)) return true;
      const backupKey = key + BACKUP_SUFFIX;
      if (readRaw(backupKey)) return true;
      try {
        store.setItem(backupKey, unreadable.get(key));
        return true;
      } catch (err) {
        return false;
      }
    }

    function saveValue(key, value) {
      if (!backupUnreadable(key)) return false;
      try {
        store.setItem(key, JSON.stringify(value));
      } catch (err) {
        return false;
      }
      unreadable.delete(key);
      return true;
    }

    function deletedKey(kind) {
      if (kind === "plan") return DATES_STORAGE_KEYS.deletedPlans;
      if (kind === "wish") return DATES_STORAGE_KEYS.deletedWishes;
      return kind === "day" ? DATES_STORAGE_KEYS.deletedSpecialDays : DATES_STORAGE_KEYS.deletedIdeas;
    }

    function loadDeletedIds(kind) {
      const key = deletedKey(kind);
      const raw = readRaw(key);
      if (!raw) return [];
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        parsed = null;
      }
      if (!Array.isArray(parsed)) {
        unreadable.set(key, String(raw));
        return [];
      }
      unreadable.delete(key);
      const ids = parsed.filter((x) => typeof x === "string" && x !== "");
      return Array.from(new Set(ids));
    }

    function saveDeletedIds(kind, ids) {
      return saveValue(deletedKey(kind), Array.from(new Set(ids)));
    }

    return {
      loadPlans: () => loadList(DATES_STORAGE_KEYS.plans),
      savePlans: (items) => saveValue(DATES_STORAGE_KEYS.plans, items),
      loadIdeas: () => loadList(DATES_STORAGE_KEYS.ideas),
      saveIdeas: (items) => saveValue(DATES_STORAGE_KEYS.ideas, items),
      loadSpecialDays: () => loadList(DATES_STORAGE_KEYS.specialDays),
      saveSpecialDays: (items) => saveValue(DATES_STORAGE_KEYS.specialDays, items),
      loadWishes: () => loadList(DATES_STORAGE_KEYS.wishes),
      saveWishes: (items) => saveValue(DATES_STORAGE_KEYS.wishes, items),
      loadDeletedIds: loadDeletedIds,
      saveDeletedIds: saveDeletedIds
    };
  }

  root.DATES_STORAGE_KEYS = DATES_STORAGE_KEYS;
  root.createDatesStore = createDatesStore;
})(typeof window !== "undefined" ? window : this);
