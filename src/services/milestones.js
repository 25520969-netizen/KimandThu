/**
 * Anniversary helpers: milestone countdown and "this day in previous years" (§4.2-D, L1).
 * All maths use whole local calendar days.
 */
(function (root) {
  "use strict";

  const MS_PER_DAY = 86400000;
  const MILESTONE_STEP_DAYS = 100;
  const MAX_MILESTONE_YEARS = 200;

  function dayNumber(date) {
    return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
  }

  function parseLocal(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  /** Whole calendar days from `start` to `now`; null for an invalid start. */
  function daysTogether(start, now) {
    const s = parseLocal(start);
    return s ? dayNumber(now) - dayNumber(s) : null;
  }

  function nextDayMilestone(days) {
    const target = days % MILESTONE_STEP_DAYS === 0 && days > 0 ? days : (Math.floor(days / MILESTONE_STEP_DAYS) + 1) * MILESTONE_STEP_DAYS;
    const fromDays = target - MILESTONE_STEP_DAYS;
    return { kind: "days", label: `${target} ngày`, daysLeft: target - days, fromDays: fromDays, targetDays: target };
  }

  function anniversaryDay(startDate, year) {
    if (year <= 0) return dayNumber(startDate);
    return dayNumber(new Date(startDate.getFullYear() + year, startDate.getMonth(), startDate.getDate()));
  }

  function nextYearMilestone(startDate, now) {
    const today = dayNumber(now);
    const startDay = dayNumber(startDate);
    for (let year = 1; year <= 200; year += 1) {
      const left = anniversaryDay(startDate, year) - today;
      if (left >= 0) {
        return {
          kind: "year", label: `${year} năm`, daysLeft: left,
          fromDays: anniversaryDay(startDate, year - 1) - startDay,
          targetDays: anniversaryDay(startDate, year) - startDay
        };
      }
    }
    return null;
  }

  /**
   * @returns {{kind: string, label: string, daysLeft: number, fromDays: number, targetDays: number} | null} the nearest of the next
   *   100-day multiple and the next yearly anniversary (ties prefer the anniversary).
   */
  function nextMilestone(start, now) {
    const s = parseLocal(start);
    if (!s) return null;
    const days = daysTogether(start, now);
    if (days === null || days < 0) return null;
    const byDays = nextDayMilestone(days);
    const byYear = nextYearMilestone(s, now);
    return byYear && byYear.daysLeft <= byDays.daysLeft ? byYear : byDays;
  }

  function milestoneText(milestone) {
    if (!milestone) return "";
    if (milestone.daysLeft === 0) return `Hôm nay tròn ${milestone.label}`;
    return `Còn ${milestone.daysLeft} ngày nữa là tròn ${milestone.label}`;
  }

  /** Progress of the milestone bar in [0, 1]; 1 on the milestone day. */
  function milestoneProgress(milestone, days) {
    if (!milestone || milestone.daysLeft === 0) return milestone ? 1 : 0;
    const span = milestone.targetDays - milestone.fromDays;
    if (span <= 0) return 0;
    return Math.min(1, Math.max(0, (days - milestone.fromDays) / span));
  }

  /** Memories from the same month/day in earlier years, newest year first. */
  function memoriesOnThisDay(memories, now) {
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const year = now.getFullYear();
    return (memories || [])
      .map((m) => ({ memory: m, parts: String(m.date || "").slice(0, 10).split("-").map(Number) }))
      .filter((x) => x.parts.length === 3 && x.parts[1] === month && x.parts[2] === day && x.parts[0] < year)
      .map((x) => ({ memory: x.memory, yearsAgo: year - x.parts[0] }))
      .sort((a, b) => a.yearsAgo - b.yearsAgo);
  }

  function isoToDayNumber(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY) : NaN;
  }

  function dayNumberToIso(n) {
    const d = new Date(n * MS_PER_DAY);
    const pad = (v) => String(v).padStart(2, "0");
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function yearMilestonesInRange(s, startDay, fromDay, toDay) {
    const out = [];
    for (let year = 1; year <= MAX_MILESTONE_YEARS; year += 1) {
      const day = anniversaryDay(s, year);
      if (day > toDay) break;
      if (day >= fromDay && day > startDay) {
        out.push({ iso: dayNumberToIso(day), kind: "year", count: year, label: "Kỷ niệm " + year + " năm yêu nhau" });
      }
    }
    return out;
  }

  function dayMilestonesInRange(startDay, fromDay, toDay) {
    const out = [];
    const first = Math.max(1, Math.ceil((fromDay - startDay) / MILESTONE_STEP_DAYS));
    const last = Math.floor((toDay - startDay) / MILESTONE_STEP_DAYS);
    for (let k = first; k <= last; k += 1) {
      const count = k * MILESTONE_STEP_DAYS;
      out.push({ iso: dayNumberToIso(startDay + count), kind: "days", count: count, label: "Tròn " + count + " ngày yêu nhau" });
    }
    return out;
  }

  /**
   * Yearly anniversaries and 100-day multiples whose local day is inside [fromIso, toIso].
   * @returns {Array<{iso: string, kind: string, count: number, label: string}>} sorted by day, "year" before "days".
   */
  function loveMilestonesInRange(start, fromIso, toIso) {
    const s = parseLocal(start);
    const fromDay = isoToDayNumber(fromIso);
    const toDay = isoToDayNumber(toIso);
    if (!s || Number.isNaN(fromDay) || Number.isNaN(toDay) || toDay < fromDay) return [];
    const startDay = dayNumber(s);
    return yearMilestonesInRange(s, startDay, fromDay, toDay)
      .concat(dayMilestonesInRange(startDay, fromDay, toDay))
      .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : (a.kind === b.kind ? 0 : a.kind === "year" ? -1 : 1)));
  }

  root.daysTogether = daysTogether;
  root.nextMilestone = nextMilestone;
  root.milestoneText = milestoneText;
  root.milestoneProgress = milestoneProgress;
  root.memoriesOnThisDay = memoriesOnThisDay;
  root.loveMilestonesInRange = loveMilestonesInRange;
})(typeof window !== "undefined" ? window : this);
