/**
 * Pure HTML templates for Ước mơ chung (kind chips, summary, wish card, empty and error states, sheet options).
 * Everything user-supplied goes through escapeHtml.
 * Depends on: escapeHtml, icon, formatDateVi, selectOptionsHtml (date_templates.js), WISH_KINDS, wishKindLabel, wishKindIcon.
 */
(function (root) {
  "use strict";

  const STATUS_ICON_PX = 14;
  const CHIP_ICON_PX = 18;
  const EMPTY_ART_PX = 64;
  const MORE_ICON_PX = 20;
  const KIND_ALL = "all";

  function esc(value) {
    return root.escapeHtml(value);
  }

  function chipHtml(value, label, selected) {
    return '<button type="button" class="chip" data-wish-kind="' + esc(value) + '" aria-pressed="' + (selected === value) + '">' +
      '<span class="chip__label">' + esc(label) + "</span></button>";
  }

  /** Tất cả plus the four kinds; exactly one is pressed. */
  function wishKindChipsHtml(selected) {
    const known = root.WISH_KINDS.some((k) => k.id === selected);
    const current = known ? selected : KIND_ALL;
    return chipHtml(KIND_ALL, "Tất cả", current) + root.WISH_KINDS.map((k) => chipHtml(k.id, k.label, current)).join("");
  }

  /** @param {{total: number, done: number, percent: number}} summary */
  function wishSummaryHtml(summary) {
    return '<p class="t-meta wish-summary__text">Đã làm được ' + Number(summary.done) + "/" + Number(summary.total) + " ước mơ</p>" +
      '<progress class="wish-summary__bar" max="100" value="' + Number(summary.percent) + '" aria-label="Tiến độ ước mơ chung"></progress>';
  }

  function tagsHtml(wish, place) {
    const parts = [];
    if (place && place.name) {
      parts.push('<span class="tag tag--plain">' + root.icon("pin", { size: STATUS_ICON_PX }) + esc(place.name) + "</span>");
    }
    if (wish.syncState === "pending") {
      parts.push('<span class="status status--warn t-meta">' + root.icon("cloud-pending", { size: STATUS_ICON_PX }) + "Chưa đồng bộ</span>");
    }
    return parts.length ? '<div class="wish-card__tags">' + parts.join("") + "</div>" : "";
  }

  function counterHtml(wish) {
    if (wish.status !== "open" || !(wish.target > 0)) return "";
    const target = Number(wish.target);
    const progress = Number(wish.progress || 0);
    const full = progress >= target;
    const text = full ? "Đủ " + target + "/" + target + " lần" : progress + "/" + target + " lần";
    const step = full ? "" : '<button type="button" class="btn btn--soft wish-count__step" data-action="wish-step" aria-label="' +
      esc("Thêm 1 lần: " + wish.title) + '">Thêm 1 lần</button>';
    return '<div class="wish-count"><progress class="wish-count__bar" max="' + target + '" value="' + progress +
      '" aria-label="' + esc("Tiến độ: " + wish.title) + '"></progress><span class="t-meta wish-count__text">' + text + "</span>" + step + "</div>";
  }

  function memoryButtonHtml(memoryId) {
    if (memoryId) return '<button type="button" class="btn btn--text wish-card__memory" data-action="wish-view-memory">Xem khoảnh khắc ›</button>';
    return '<button type="button" class="btn btn--text wish-card__memory" data-action="wish-save-memory">Lưu thành khoảnh khắc</button>';
  }

  function planRowHtml(plan) {
    if (!plan) return "";
    const suffix = plan.status === "done" ? " · Đã xong" : (plan.status === "cancelled" ? " · Đã hủy" : "");
    return '<button type="button" class="btn btn--text wish-card__plan" data-action="wish-open-plan">' +
      root.icon("calendar", { size: STATUS_ICON_PX }) + "Buổi hẹn " + esc(root.formatWeekdayShort(plan.date)) + " " +
      esc(root.formatDayMonth(plan.date)) + suffix + " ›</button>";
  }

  function actionsHtml(wish, memoryId) {
    if (wish.status !== "done") {
      return '<div class="wish-card__actions"><button type="button" class="btn btn--soft" data-action="wish-done">' +
        root.icon("check", { size: STATUS_ICON_PX }) + "Đã làm được</button></div>";
    }
    const day = wish.doneOn ? " · " + root.formatDateVi(wish.doneOn) : "";
    return '<div class="wish-card__actions"><span class="status status--success t-meta">' +
      root.icon("check", { size: STATUS_ICON_PX }) + "Đã làm được" + day + "</span>" + memoryButtonHtml(memoryId) + "</div>";
  }

  /** @param {object} wish @param {{place: ({name: string, deleted: boolean}|null), memoryId?: string, plan?: ({date: string, status: string}|null)}} opts */
  function wishCardHtml(wish, opts) {
    const place = opts ? opts.place : null;
    const note = wish.note ? '<p class="wish-card__note hand clamp-2">“' + esc(wish.note) + "”</p>" : "";
    return '<article class="wish-card' + (wish.status === "done" ? " is-done" : "") + '" data-id="' + esc(wish.id) + '">' +
      '<div class="wish-card__head"><span class="wish-card__icon" aria-hidden="true">' + root.icon(root.wishKindIcon(wish.kind)) + "</span>" +
      '<div class="wish-card__text"><h3 class="wish-card__title t-headline clamp-2">' + esc(wish.title) + "</h3>" +
      '<p class="t-meta muted wish-card__kind">' + esc(root.wishKindLabel(wish.kind)) + "</p></div>" +
      '<button type="button" class="icon-btn wish-card__more" data-action="wish-menu" aria-label="Thêm thao tác">' +
      root.icon("more", { size: MORE_ICON_PX }) + "</button></div>" +
      note + tagsHtml(wish, place) + planRowHtml(opts ? opts.plan : null) + counterHtml(wish) +
      actionsHtml(wish, opts ? opts.memoryId : "") + "</article>";
  }

  function emptyHtml(title, text, button) {
    return '<div class="empty"><span class="empty__art">' + root.icon("star", { size: EMPTY_ART_PX }) + "</span>" +
      '<p class="t-headline">' + title + "</p>" + (text ? '<p class="muted">' + text + "</p>" : "") + button + "</div>";
  }

  /** @param {"open"|"done"|"filter"} kind */
  function wishesEmptyHtml(kind) {
    if (kind === "done") {
      return emptyHtml("Chưa có ước mơ nào thành hiện thực", "Khi hai đứa làm được một điều, nó sẽ nằm ở đây.", "");
    }
    if (kind === "filter") {
      return emptyHtml("Chưa có ước mơ nào ở nhóm này", "",
        '<button type="button" class="btn btn--secondary" data-action="wish-reset-kind">Xem tất cả</button>');
    }
    return emptyHtml("Chưa có ước mơ nào", "Ví dụ: ngắm tuyết, học nấu một món, mua một chiếc máy ảnh film.",
      '<button type="button" class="btn btn--primary" data-action="wish-add">Thêm ước mơ</button>');
  }

  function wishesErrorHtml() {
    return '<div class="empty"><p class="t-headline">Không tải được ước mơ. Thử lại nhé.</p>' +
      '<button type="button" class="btn btn--secondary" data-action="wish-retry">Thử lại</button></div>';
  }

  function wishKindOptionsHtml(selected) {
    return root.selectOptionsHtml(root.WISH_KINDS.map((k) => ({ value: k.id, label: k.label })), selected);
  }

  root.wishKindChipsHtml = wishKindChipsHtml;
  root.wishSummaryHtml = wishSummaryHtml;
  root.wishCardHtml = wishCardHtml;
  root.wishesEmptyHtml = wishesEmptyHtml;
  root.wishesErrorHtml = wishesErrorHtml;
  root.wishKindOptionsHtml = wishKindOptionsHtml;
})(typeof window !== "undefined" ? window : this);
