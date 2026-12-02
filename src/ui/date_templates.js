/**
 * Pure HTML templates for the Hẹn hò area (spec 4.2-4.8). Everything user-supplied goes through escapeHtml.
 * Depends on: escapeHtml, icon, safeUrl, DATE_IDEA_CATEGORIES, DATE_IDEA_BUDGETS, formatWeekdayShort/Long,
 * formatMonthShort, formatDateVi, relativeDayLabel, planBucket, planChecklistProgress.
 */
(function (root) {
  "use strict";

  const STATUS_ICON_PX = 14;
  const TAG_ICON_PX = 14;
  const CHIP_ICON_PX = 18;
  const EMPTY_ART_PX = 64;
  const MISSING_PLACE_VALUE = "__missing__";

  function esc(value) {
    return root.escapeHtml(value);
  }

  function labelOf(list, id) {
    const found = list.find((item) => item.id === id);
    return found ? found.label : "";
  }

  function chip(attr, value, label, selected, iconName) {
    const glyph = iconName ? root.icon(iconName, { size: CHIP_ICON_PX }) : "";
    return '<button type="button" class="chip" ' + attr + '="' + esc(value) + '" aria-pressed="' + (selected === value) + '">' +
      glyph + '<span class="chip__label">' + esc(label) + "</span></button>";
  }

  /** Category chips: Tất cả, the 5 categories, Yêu thích. One of them is pressed. */
  function ideaCategoryChipsHtml(selected) {
    const parts = [chip("data-idea-category", "all", "Tất cả", selected)];
    root.DATE_IDEA_CATEGORIES.forEach((c) => parts.push(chip("data-idea-category", c.id, c.label, selected)));
    parts.push(chip("data-idea-category", "yeu-thich", "Yêu thích", selected, "star"));
    return parts.join("");
  }

  /** Budget chips with the muted "Chi phí" label first. */
  function ideaBudgetChipsHtml(selected) {
    const parts = ['<span class="t-meta muted dates-budget__label" aria-hidden="true">Chi phí</span>',
      chip("data-idea-budget", "all", "Mọi mức", selected)];
    root.DATE_IDEA_BUDGETS.forEach((b) => parts.push(chip("data-idea-budget", b.id, b.label, selected)));
    return parts.join("");
  }

  /** Plain text such as "Ngoài trời · Tiết kiệm" (the budget only when set). */
  function ideaMetaText(idea) {
    const parts = [labelOf(root.DATE_IDEA_CATEGORIES, idea.category)];
    const budget = labelOf(root.DATE_IDEA_BUDGETS, idea.budget);
    if (budget) parts.push(budget);
    return parts.filter(Boolean).join(" · ");
  }

  function ideaTagsHtml(idea, placeName) {
    const tags = ['<span class="tag tag--soft">' + esc(labelOf(root.DATE_IDEA_CATEGORIES, idea.category)) + "</span>"];
    const budget = labelOf(root.DATE_IDEA_BUDGETS, idea.budget);
    if (budget) tags.push('<span class="tag tag--plain">' + root.icon("coin", { size: TAG_ICON_PX }) + esc(budget) + "</span>");
    if (placeName) tags.push('<span class="tag tag--plain">' + root.icon("pin", { size: TAG_ICON_PX }) + esc(placeName) + "</span>");
    if (idea.source === "own") tags.push('<span class="tag tag--soft">Của hai đứa</span>');
    return '<div class="idea-card__tags">' + tags.join("") + "</div>";
  }

  function ideaActionsHtml(idea) {
    if (idea.hidden) {
      return '<div class="idea-card__actions"><button type="button" class="btn btn--secondary" data-action="restore-idea">Hiện lại</button></div>';
    }
    return '<div class="idea-card__actions"><button type="button" class="btn btn--soft" data-action="plan-from-idea">' +
      root.icon("calendar", { size: CHIP_ICON_PX }) + 'Lên kế hoạch</button>' +
      '<button type="button" class="icon-btn idea-card__more" data-action="idea-menu" ' +
      'aria-label="Thêm thao tác">' + root.icon("more") + "</button></div>";
  }

  /**
   * @param {object} idea IdeaView
   * @param {{placeName?: string}} [opts]
   */
  function ideaCardHtml(idea, opts) {
    const options = opts || {};
    const star = idea.hidden ? "" :
      '<button type="button" class="icon-btn star-btn" data-action="toggle-favorite" aria-pressed="' + Boolean(idea.favorite) +
      '" aria-label="Yêu thích">' + root.icon("star", { filled: Boolean(idea.favorite) }) + "</button>";
    const note = idea.note ? '<p class="idea-card__note hand clamp-2">“' + esc(idea.note) + "”</p>" : "";
    const pending = idea.source === "own" && idea.pending
      ? '<p class="t-meta status status--warn">' + root.icon("cloud-pending", { size: STATUS_ICON_PX }) + "Chưa đồng bộ</p>" : "";
    return '<article class="idea-card' + (idea.hidden ? " is-hidden-idea" : "") + '" data-id="' + esc(idea.id) + '">' +
      '<div class="idea-card__head"><h3 class="idea-card__title t-headline clamp-2">' + esc(idea.title) + "</h3>" + star + "</div>" +
      note + ideaTagsHtml(idea, options.placeName) + pending + ideaActionsHtml(idea) + "</article>";
  }

  function emptyHtml(art, title, text, buttons) {
    return '<div class="empty"><span class="empty__art">' + root.icon(art, { size: EMPTY_ART_PX }) + "</span>" +
      '<p class="t-headline">' + title + "</p>" + (text ? '<p class="muted">' + text + "</p>" : "") + buttons + "</div>";
  }

  /** @param {"filter"|"favorites"|"all-hidden"} kind */
  function ideasEmptyHtml(kind) {
    if (kind === "favorites") {
      return emptyHtml("calendar", "Chưa có ý tưởng yêu thích", "Bấm ngôi sao trên một ý tưởng để giữ nó ở đây.", "");
    }
    if (kind === "all-hidden") {
      return emptyHtml("calendar", "Hai đứa đã ẩn hết ý tưởng có sẵn", "",
        '<button type="button" class="btn btn--primary" data-action="unhide-all">Hiện lại tất cả</button>');
    }
    return emptyHtml("calendar", "Chưa có ý tưởng nào ở đây", "Đổi nhóm hoặc chi phí, hoặc thêm ý tưởng của hai đứa.",
      '<div class="empty__actions"><button type="button" class="btn btn--secondary" data-action="reset-filters">Xem tất cả</button>' +
      '<button type="button" class="btn btn--primary" data-action="add-idea">Thêm ý tưởng</button></div>');
  }

  function hiddenIdeasToggleHtml(count, expanded) {
    return '<button type="button" class="btn btn--text dates-hidden__toggle" data-action="toggle-hidden" aria-expanded="' +
      Boolean(expanded) + '">Đã ẩn ' + Number(count) + " ý tưởng · " + (expanded ? "Đóng" : "Xem") + "</button>";
  }

  /** @param {"upcoming"|"past"} kind */
  function plansEmptyHtml(kind) {
    if (kind === "past") {
      return emptyHtml("calendar", "Chưa có buổi hẹn nào đã qua", "Khi hai đứa đánh dấu xong một buổi hẹn, nó sẽ nằm ở đây.", "");
    }
    return emptyHtml("calendar", "Chưa có buổi hẹn nào", "Chọn một ý tưởng rồi lên kế hoạch cho buổi hẹn tới của hai đứa.",
      '<div class="empty__actions"><button type="button" class="btn btn--primary" data-action="new-plan">Lên kế hoạch</button>' +
      '<button type="button" class="btn btn--text" data-action="show-ideas">Xem ý tưởng</button></div>');
  }

  /** @param {"plans"|"ideas"} kind */
  function datesErrorHtml(kind) {
    const text = kind === "plans" ? "Không tải được buổi hẹn. Thử lại nhé." : "Không tải được ý tưởng. Thử lại nhé.";
    return '<div class="empty"><p class="t-headline">' + text + "</p>" +
      '<button type="button" class="btn btn--secondary" data-action="retry-' + (kind === "plans" ? "plans" : "ideas") + '">Thử lại</button></div>';
  }

  /** @param {Array<{value: string, label: string}>} items */
  function selectOptionsHtml(items, selected) {
    return items.map((item) => '<option value="' + esc(item.value) + '"' + (item.value === selected ? " selected" : "") + ">" +
      esc(item.label) + "</option>").join("");
  }

  /** "Chưa chọn", an optional disabled missing-place option, unvisited places, then visited places. */
  function placeOptionsHtml(places, selectedId, missingName) {
    const list = Array.isArray(places) ? places : [];
    const option = (p) => '<option value="' + esc(p.id) + '"' + (p.id === selectedId ? " selected" : "") + ">" + esc(p.name) + "</option>";
    const parts = ['<option value="">Chưa chọn</option>'];
    if (missingName) {
      parts.push('<option value="' + MISSING_PLACE_VALUE + '" disabled selected>' + esc(missingName) + " (đã xóa khỏi Nơi muốn đến)</option>");
    }
    list.filter((p) => !p.visited).forEach((p) => parts.push(option(p)));
    list.filter((p) => p.visited).forEach((p) => parts.push(option(p)));
    return parts.join("");
  }

  // ---------- plans (spec 4.2, 4.4, 4.8, 4.11) ----------

  const STUB_VARIANTS = ["next", "soft", "past"];
  const MENU_BUTTON = '<button type="button" class="icon-btn date-card__more" data-action="plan-menu" aria-label="Thêm thao tác">';

  function dayNumber(dateIso) {
    return String(Number(String(dateIso).slice(8, 10)));
  }

  /** "Thứ Bảy 19/12/2026 17:30" for aria-labels. */
  function plannedWhen(plan) {
    return root.formatWeekdayLong(plan.date) + " " + root.formatDateVi(plan.date) + (plan.time ? " " + plan.time : "");
  }

  /** @param {"next"|"soft"|"past"} variant */
  function dateStubHtml(dateIso, variant) {
    const kind = STUB_VARIANTS.includes(variant) ? variant : "soft";
    return '<span class="date-stub date-stub--' + kind + '" aria-hidden="true">' +
      '<span class="date-stub__wd">' + esc(root.formatWeekdayShort(dateIso)) + "</span>" +
      '<span class="date-stub__day">' + esc(dayNumber(dateIso)) + "</span>" +
      '<span class="date-stub__month">' + esc(root.formatMonthShort(dateIso)) + "</span></span>";
  }

  function pendingStatusHtml(plan) {
    if (plan.syncState !== "pending") return "";
    return '<span class="status status--warn">' + root.icon("cloud-pending", { size: STATUS_ICON_PX }) + "Chưa đồng bộ</span>";
  }

  /** The relative-day pill while upcoming; otherwise the done / cancelled / overdue status. */
  function planStatusHtml(plan, todayIso) {
    const bucket = root.planBucket(plan, todayIso);
    if (bucket === "upcoming") {
      const label = root.relativeDayLabel(plan.date, todayIso);
      return label ? '<span class="date-pill">' + esc(label) + "</span>" : "";
    }
    if (bucket === "done") return '<span class="status status--success">' + root.icon("check", { size: STATUS_ICON_PX }) + "Đã xong</span>";
    if (bucket === "cancelled") return '<span class="status date-status--cancelled">' + root.icon("x-circle", { size: STATUS_ICON_PX }) + "Đã hủy</span>";
    return '<span class="status status--warn">' + root.icon("alert", { size: STATUS_ICON_PX }) + "Chưa đánh dấu</span>";
  }

  function checklistProgressHtml(plan) {
    const progress = root.planChecklistProgress(plan);
    if (!progress.total) return "";
    return '<span class="date-card__progress">' + root.icon("check", { size: STATUS_ICON_PX }) +
      progress.done + "/" + progress.total + " đã chuẩn bị</span>";
  }

  function planMetaHtml(plan, place) {
    const parts = [];
    if (plan.time) parts.push("<span>" + root.icon("clock", { size: STATUS_ICON_PX }) + esc(plan.time) + "</span>");
    if (place && place.name) {
      parts.push('<span class="' + (place.deleted ? "muted" : "") + '">' + root.icon("pin", { size: STATUS_ICON_PX }) + esc(place.name) + "</span>");
    }
    return parts.length ? '<span class="date-card__meta t-meta">' + parts.join(" · ") + "</span>" : "";
  }

  function memoryButtonHtml(plan, memoryId, cls) {
    if (memoryId) {
      return '<button type="button" class="btn btn--text ' + cls + '" data-action="view-memory" data-memory-id="' + esc(memoryId) + '">Xem khoảnh khắc ›</button>';
    }
    return '<button type="button" class="btn btn--text ' + cls + '" data-action="save-memory">Lưu thành khoảnh khắc</button>';
  }

  function doneButtonHtml(cls) {
    return '<button type="button" class="btn ' + cls + '" data-action="plan-done">' + root.icon("check", { size: CHIP_ICON_PX }) + "Đã xong</button>";
  }

  function planCardActionsHtml(plan, bucket, memoryId) {
    const menu = MENU_BUTTON + root.icon("more") + "</button>";
    let buttons = "";
    if (bucket === "upcoming") buttons = doneButtonHtml("btn--soft");
    else if (bucket === "overdue") {
      buttons = doneButtonHtml("btn--soft") + '<button type="button" class="btn btn--text" data-action="plan-cancel">Hủy buổi hẹn</button>';
    } else if (bucket === "done") buttons = memoryButtonHtml(plan, memoryId, "date-card__memory");
    return '<div class="date-card__actions">' + buttons + menu + "</div>";
  }

  /**
   * @param {object} plan
   * @param {{todayIso: string, variant: "next"|"upcoming"|"past", place: ({name: string, deleted: boolean}|null), memoryId: string}} opts
   */
  function datePlanCardHtml(plan, opts) {
    const bucket = root.planBucket(plan, opts.todayIso);
    const stub = opts.variant === "next" ? "next" : (opts.variant === "past" ? "past" : "soft");
    const status = [planStatusHtml(plan, opts.todayIso), checklistProgressHtml(plan), pendingStatusHtml(plan)].filter(Boolean).join("");
    const label = plan.title + ", " + plannedWhen(plan);
    return '<article class="date-card' + (opts.variant === "next" ? " date-card--next" : "") + (opts.variant === "past" ? " date-card--past" : "") +
      '" data-id="' + esc(plan.id) + '">' +
      '<button type="button" class="date-card__open" data-action="open-plan" aria-label="' + esc(label) + '">' +
      dateStubHtml(plan.date, stub) + '<span class="date-card__text">' +
      '<span class="date-card__title t-headline clamp-2">' + esc(plan.title) + "</span>" + planMetaHtml(plan, opts.place) +
      '<span class="date-card__status t-meta">' + status + "</span></span></button>" +
      planCardActionsHtml(plan, bucket, opts.memoryId) + "</article>";
  }

  function datePlanSkeletonHtml() {
    return '<div class="date-skeleton" aria-hidden="true"><span class="date-skeleton__stub skeleton"></span>' +
      '<span class="date-skeleton__bars"><span class="skeleton skeleton--line"></span><span class="skeleton skeleton--line"></span></span></div>';
  }

  function overdueNoticeHtml(count) {
    return '<button type="button" class="date-overdue" data-action="show-past">' + root.icon("alert", { size: CHIP_ICON_PX }) +
      "<span>" + Number(count) + " buổi hẹn chưa đánh dấu · Xem ›</span></button>";
  }

  function detailPlaceHtml(place) {
    if (!place || !place.name) return "";
    if (place.deleted) return '<p class="date-detail__place date-detail__place--gone muted">' + root.icon("pin", { size: CHIP_ICON_PX }) + esc(place.name) + "</p>";
    const maps = root.safeUrl(place.mapsUrl);
    const directions = maps
      ? '<a class="btn btn--soft date-detail__directions" href="' + esc(maps) + '" target="_blank" rel="noopener noreferrer">' +
        root.icon("navigation", { size: CHIP_ICON_PX }) + "Chỉ đường</a>" : "";
    return '<button type="button" class="date-detail__place" data-action="open-place">' + root.icon("pin", { size: CHIP_ICON_PX }) +
      '<span class="date-detail__place-name">' + esc(place.name) + "</span>" + root.icon("chevron-right", { size: CHIP_ICON_PX }) + "</button>" + directions;
  }

  function detailChecklistHtml(plan) {
    const progress = root.planChecklistProgress(plan);
    if (!progress.total) return "";
    const rows = plan.checklist.map((item, i) => '<label class="checklist__row"><input type="checkbox" data-check-index="' + i + '"' +
      (item.done ? " checked" : "") + "><span>" + esc(item.text) + "</span></label>").join("");
    return '<section class="date-detail__section"><h4 class="t-headline date-detail__heading"><span>Cần chuẩn bị</span><span class="t-meta muted">' +
      progress.done + "/" + progress.total + "</span></h4>" + rows + "</section>";
  }

  /** @param {{place: ({name: string, deleted: boolean, mapsUrl?: string}|null)}} opts */
  function planDetailBodyHtml(plan, opts) {
    const parts = [detailPlaceHtml(opts.place)];
    if (plan.budget) parts.push('<p class="date-detail__budget">' + root.icon("coin", { size: CHIP_ICON_PX }) + "<span>Ngân sách: " + esc(plan.budget) + "</span></p>");
    parts.push(detailChecklistHtml(plan));
    if (plan.notes) {
      parts.push('<section class="date-detail__section"><h4 class="t-headline date-detail__heading">Ghi chú</h4><p class="date-detail__notes">' + esc(plan.notes) + "</p></section>");
    }
    return parts.filter(Boolean).join("");
  }

  /** @param {{todayIso: string, memoryId: string}} opts */
  function planDetailActionsHtml(plan, opts) {
    const menu = MENU_BUTTON + root.icon("more") + "</button>";
    const edit = '<button type="button" class="btn btn--secondary" data-action="plan-edit">Sửa</button>';
    const bucket = root.planBucket(plan, opts.todayIso);
    if (bucket === "cancelled") return '<button type="button" class="btn btn--secondary" data-action="plan-reopen">Mở lại</button>' + menu;
    if (bucket === "done") return memoryButtonHtml(plan, opts.memoryId, "date-detail__memory") + edit + menu;
    return '<button type="button" class="btn btn--primary" data-action="plan-done">Đã xong</button>' + edit + menu;
  }

  function checklistEditorRowHtml(item, index) {
    return '<li class="checklist__row"><label class="checklist__item"><input type="checkbox" data-check-index="' + index + '"' +
      (item.done ? " checked" : "") + "><span>" + esc(item.text) + "</span></label>" +
      '<button type="button" class="icon-btn checklist__remove" data-remove-index="' + index + '" aria-label="Bỏ: ' + esc(item.text) + '">' +
      root.icon("close") + "</button></li>";
  }

  /** @param {{todayIso: string}} opts */
  function homeDatePlanCardHtml(plan, opts) {
    const label = root.relativeDayLabel(plan.date, opts.todayIso) || root.formatDateVi(plan.date);
    const sub = label + (plan.time ? " · " + plan.time : "");
    const aria = "Buổi hẹn sắp tới: " + plan.title + ", " + label + (plan.time ? " " + plan.time : "");
    return '<button type="button" class="otd-row date-home-card" data-id="' + esc(plan.id) + '" aria-label="' + esc(aria) + '">' +
      '<span class="date-stub date-stub--soft" aria-hidden="true"><span class="date-stub__day">' + esc(dayNumber(plan.date)) + "</span></span>" +
      '<span class="otd-row__text"><span class="t-meta muted">Buổi hẹn sắp tới</span>' +
      '<span class="t-headline date-home-card__title">' + esc(plan.title) + "</span>" +
      '<span class="t-meta">' + esc(sub) + "</span></span>" + root.icon("chevron-right") + "</button>";
  }

  root.ideaCategoryChipsHtml = ideaCategoryChipsHtml;
  root.ideaBudgetChipsHtml = ideaBudgetChipsHtml;
  root.ideaCardHtml = ideaCardHtml;
  root.ideasEmptyHtml = ideasEmptyHtml;
  root.hiddenIdeasToggleHtml = hiddenIdeasToggleHtml;
  root.plansEmptyHtml = plansEmptyHtml;
  root.datesErrorHtml = datesErrorHtml;
  root.selectOptionsHtml = selectOptionsHtml;
  root.placeOptionsHtml = placeOptionsHtml;
  root.ideaMetaText = ideaMetaText;
  root.dateStubHtml = dateStubHtml;
  root.datePlanCardHtml = datePlanCardHtml;
  root.datePlanSkeletonHtml = datePlanSkeletonHtml;
  root.overdueNoticeHtml = overdueNoticeHtml;
  root.planStatusHtml = planStatusHtml;
  root.planDetailBodyHtml = planDetailBodyHtml;
  root.planDetailActionsHtml = planDetailActionsHtml;
  root.checklistEditorRowHtml = checklistEditorRowHtml;
  root.homeDatePlanCardHtml = homeDatePlanCardHtml;
})(typeof window !== "undefined" ? window : this);
