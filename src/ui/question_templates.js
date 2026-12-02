/**
 * Pure HTML templates for Hỏi nhau (who-am-I card, me line, the daily question card, history cards, empty and error states).
 * Everything user-supplied goes through escapeHtml. A card that shows a form never renders an answer text.
 * Depends on: escapeHtml, icon.
 */
(function (root) {
  "use strict";

  const STATUS_ICON_PX = 14;
  const EMPTY_ART_PX = 64;
  const TEXT_MAX = 300;

  function esc(value) {
    return root.escapeHtml(value);
  }

  function pendingMark(answer) {
    if (!answer || answer.syncState !== "pending") return "";
    return '<span class="status status--warn t-meta">' + root.icon("cloud-pending", { size: STATUS_ICON_PX }) + "Chưa đồng bộ</span>";
  }

  /** One person's answer, or "Chưa trả lời". */
  function answerBlock(label, answer) {
    const body = answer
      ? '<p class="hand q-answer__text">“' + esc(answer.text) + "”</p>" + pendingMark(answer)
      : '<p class="t-meta muted">Chưa trả lời</p>';
    return '<div class="q-answer"><p class="t-meta muted q-answer__who">' + esc(label) + "</p>" + body + "</div>";
  }

  function successStatus(text) {
    return '<p class="status status--success t-meta">' + root.icon("check", { size: STATUS_ICON_PX }) + esc(text) + "</p>";
  }

  /** @param {{one: string, two: string}} names */
  function questionChooseHtml(names) {
    return '<section class="q-card q-choose" aria-labelledby="q-choose-title">' +
      '<h3 class="t-headline" id="q-choose-title">Ai đang dùng điện thoại này?</h3>' +
      '<p class="t-meta muted">Mỗi người chọn tên của mình trên máy của mình. Đổi lại được bất cứ lúc nào.</p>' +
      '<div class="q-actions">' +
      '<button type="button" class="btn btn--secondary" data-action="q-me" data-who="one">' + esc(names.one) + "</button>" +
      '<button type="button" class="btn btn--secondary" data-action="q-me" data-who="two">' + esc(names.two) + "</button>" +
      "</div></section>";
  }

  function questionMeLineHtml(name) {
    return "Bạn đang trả lời với tên <strong>" + esc(name) + "</strong> · " +
      '<button type="button" class="btn btn--text q-me__change" data-action="q-me-change" aria-label="Đổi người đang trả lời">Đổi</button>';
  }

  function formHtml(vm, form) {
    const forThem = form.for === "them";
    const label = forThem ? "Câu trả lời của " + vm.names.them : "Câu trả lời của bạn";
    const hint = forThem
      ? '<p class="t-meta">Đưa máy cho ' + esc(vm.names.them) + " trả lời nhé. Câu trả lời của bạn đang được giấu.</p>"
      : "";
    const cancel = forThem || vm.mine
      ? '<button type="button" class="btn btn--text" data-action="q-cancel">Hủy</button>'
      : "";
    return hint + '<form class="q-form" novalidate><div class="field"><label for="q-daily-input">' + esc(label) + "</label>" +
      '<textarea id="q-daily-input" rows="3" maxlength="' + TEXT_MAX + '" enterkeyhint="done" autocomplete="off" ' +
      'placeholder="Viết vài dòng thật lòng nhé" aria-describedby="q-daily-error">' + esc(form.draft) + "</textarea>" +
      '<p class="field-error" id="q-daily-error" role="alert" hidden>' + root.icon("alert", { size: STATUS_ICON_PX }) +
      "Viết vài chữ rồi lưu nhé.</p></div>" +
      '<div class="q-actions"><button type="submit" class="btn btn--primary">Lưu câu trả lời</button>' + cancel + "</div></form>";
  }

  function askStatusHtml(vm) {
    if (vm.theirs) return successStatus(vm.names.them + " đã trả lời · Trả lời để xem nhé");
    return '<p class="t-meta muted">' + esc(vm.names.them) + " chưa trả lời</p>";
  }

  function waitHtml(vm) {
    return answerBlock("Bạn", vm.mine) +
      '<div class="q-actions"><button type="button" class="btn btn--secondary" data-action="q-edit">Sửa</button>' +
      '<button type="button" class="btn btn--soft" data-action="q-them">' + esc(vm.names.them) + " trả lời trên máy này</button></div>" +
      '<p class="status t-meta muted">' + root.icon("clock", { size: STATUS_ICON_PX }) + "Đang chờ " + esc(vm.names.them) + " trả lời</p>";
  }

  function revealHtml(vm) {
    return answerBlock(vm.names.me, vm.mine) + answerBlock(vm.names.them, vm.theirs) + successStatus("Hai đứa đã trả lời");
  }

  function dailyBody(vm) {
    if (vm.mode !== "reveal") {
      const form = vm.form || (vm.mode === "ask" ? { for: "me", draft: "" } : null);
      if (form) {
        const status = form.for === "me" && vm.mode === "ask" ? askStatusHtml(vm) : "";
        return formHtml(vm, form) + status;
      }
      return waitHtml(vm);
    }
    return revealHtml(vm);
  }

  /**
   * @param {{dayLabel: string, question: {id: string, text: string}, mode: string, names: {me: string, them: string},
   *   mine: object|null, theirs: object|null, form: ({for: string, draft: string}|null)}} vm
   */
  function dailyQuestionCardHtml(vm) {
    return '<section class="q-card" data-deck="daily" aria-labelledby="q-daily-title">' +
      '<p class="t-meta muted">Câu hỏi hôm nay · ' + esc(vm.dayLabel) + "</p>" +
      '<h3 class="t-title q-card__question" id="q-daily-title" tabindex="-1">' + esc(vm.question.text) + "</h3>" +
      dailyBody(vm) + "</section>";
  }

  /** @param {{day: string, dayLabel: string, daily: ({question: object|null, one: object|null, two: object|null}|null)}} entry */
  function questionHistoryCardHtml(entry, names) {
    let body = "";
    if (entry.daily) {
      const question = entry.daily.question ? '<h3 class="t-headline">' + esc(entry.daily.question.text) + "</h3>" : "";
      body = question + answerBlock(names.one, entry.daily.one) + answerBlock(names.two, entry.daily.two);
    }
    return '<article class="q-card q-history" data-day="' + esc(entry.day) + '"><p class="t-meta muted">' + esc(entry.dayLabel) + "</p>" +
      body + "</article>";
  }

  function questionsHistoryEmptyHtml() {
    return '<div class="empty"><span class="empty__art" aria-hidden="true">' + root.icon("chat", { size: EMPTY_ART_PX }) + "</span>" +
      '<p class="t-headline">Chưa có câu hỏi nào đã qua</p>' +
      '<p class="muted">Câu trả lời của hai đứa sẽ nằm ở đây từ ngày mai.</p></div>';
  }

  function questionsErrorHtml() {
    return '<div class="empty"><p class="t-headline">Không tải được câu trả lời. Thử lại nhé.</p>' +
      '<button type="button" class="btn btn--secondary" data-action="q-retry">Thử lại</button></div>';
  }

  root.questionChooseHtml = questionChooseHtml;
  root.questionMeLineHtml = questionMeLineHtml;
  root.dailyQuestionCardHtml = dailyQuestionCardHtml;
  root.questionHistoryCardHtml = questionHistoryCardHtml;
  root.questionsHistoryEmptyHtml = questionsHistoryEmptyHtml;
  root.questionsErrorHtml = questionsErrorHtml;
})(typeof window !== "undefined" ? window : this);
