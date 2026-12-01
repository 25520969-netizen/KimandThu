/**
 * Pure HTML templates for the Hẹn hò area (spec 4.2-4.8). Everything user-supplied goes through escapeHtml.
 * Depends on: escapeHtml, icon, DATE_IDEA_CATEGORIES, DATE_IDEA_BUDGETS.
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
    return '<div class="idea-card__actions"><button type="button" class="icon-btn idea-card__more" data-action="idea-menu" ' +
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
      '<button type="button" class="btn btn--text" data-action="show-ideas">Xem ý tưởng</button>');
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
})(typeof window !== "undefined" ? window : this);
