/**
 * Pure HTML templates for Hỏi nhau (who-am-I card, me line, the daily question and either-or cards, history cards, empty and error states).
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

  function pickOptionLabel(question, choice) {
    const label = question ? root.pickChoiceLabel(question, choice) : "";
    return label || String(choice || "").toUpperCase();
  }

  function pickOptionButton(vm, choice, draft) {
    return '<button type="button" class="q-pick__option" data-action="q-pick" data-choice="' + choice + '" aria-pressed="' +
      String(draft === choice) + '">' + esc(vm.question[choice]) + "</button>";
  }

  function pickFormHtml(vm, form) {
    const forThem = form.for === "them";
    const hint = forThem
      ? '<p class="t-meta">Đưa máy cho ' + esc(vm.names.them) + " chọn nhé. Lựa chọn của bạn đang được giấu.</p>"
      : "";
    const cancel = forThem || vm.mine ? '<div class="q-actions"><button type="button" class="btn btn--text" data-action="q-cancel">Hủy</button></div>' : "";
    const status = !forThem && vm.mode === "ask"
      ? (vm.theirs ? successStatus(vm.names.them + " đã chọn · Chọn để xem nhé") : '<p class="t-meta muted">' + esc(vm.names.them) + " chưa chọn</p>")
      : "";
    return hint + '<div class="q-pick" role="group" aria-label="Chọn một">' + pickOptionButton(vm, "a", form.draft) +
      pickOptionButton(vm, "b", form.draft) + "</div>" + cancel + status;
  }

  function pickWaitHtml(vm) {
    return '<p class="t-meta">Bạn chọn: <strong>' + esc(pickOptionLabel(vm.question, vm.mine && vm.mine.choice)) + "</strong></p>" + pendingMark(vm.mine) +
      '<div class="q-actions"><button type="button" class="btn btn--secondary" data-action="q-edit">Đổi lựa chọn</button>' +
      '<button type="button" class="btn btn--soft" data-action="q-them">' + esc(vm.names.them) + " chọn trên máy này</button></div>" +
      '<p class="status t-meta muted">' + root.icon("clock", { size: STATUS_ICON_PX }) + "Đang chờ " + esc(vm.names.them) + " chọn</p>";
  }

  function pickResultHtml(result) {
    return result === "same" ? successStatus("Hai đứa cùng chọn") : '<p class="t-meta muted">Mỗi đứa một ý</p>';
  }

  function pickRevealHtml(vm) {
    const line = (name, answer) => '<p class="t-meta">' + esc(name) + ": <strong>" + esc(pickOptionLabel(vm.question, answer.choice)) + "</strong></p>";
    return line(vm.names.me, vm.mine) + line(vm.names.them, vm.theirs) + pickResultHtml(root.pickResult({ one: vm.mine, two: vm.theirs }));
  }

  function pickBody(vm) {
    if (vm.mode === "reveal") return pickRevealHtml(vm);
    const form = vm.form || (vm.mode === "ask" ? { for: "me", draft: "" } : null);
    return form ? pickFormHtml(vm, form) : pickWaitHtml(vm);
  }

  /**
   * @param {{dayLabel: string, question: {id: string, a: string, b: string}, mode: string, names: {me: string, them: string},
   *   mine: object|null, theirs: object|null, form: ({for: string, draft: string}|null)}} vm
   */
  function pickQuestionCardHtml(vm) {
    return '<section class="q-card" data-deck="pick" aria-labelledby="q-pick-title">' +
      '<p class="t-meta muted">Bạn chọn gì? · ' + esc(vm.dayLabel) + "</p>" +
      '<h3 class="t-title q-card__question" id="q-pick-title" tabindex="-1">' + esc(vm.question.a) + " hay " + esc(vm.question.b) + "?</h3>" +
      pickBody(vm) + "</section>";
  }

  function historyPickHtml(pick, names) {
    const question = pick.question ? '<p class="t-headline">' + esc(pick.question.a) + " hay " + esc(pick.question.b) + "?</p>" : "";
    const line = (name, answer) => '<p class="t-meta">' + esc(name) + ": " +
      (answer ? esc(pickOptionLabel(pick.question, answer.choice)) : "Chưa chọn") + "</p>";
    const result = root.pickResult(pick);
    return '<div class="q-history__pick"><p class="t-meta muted">Bạn chọn gì?</p>' + question + line(names.one, pick.one) + line(names.two, pick.two) +
      (result ? pickResultHtml(result) : "") + "</div>";
  }

  /** @param {{day: string, dayLabel: string, daily: ({question: object|null, one: object|null, two: object|null}|null)}} entry */
  function questionHistoryCardHtml(entry, names) {
    let body = "";
    if (entry.daily) {
      const question = entry.daily.question ? '<h3 class="t-headline">' + esc(entry.daily.question.text) + "</h3>" : "";
      body = question + answerBlock(names.one, entry.daily.one) + answerBlock(names.two, entry.daily.two);
    }
    if (entry.pick) body += historyPickHtml(entry.pick, names);
    return '<article class="q-card q-history" data-day="' + esc(entry.day) + '"><p class="t-meta muted">' + esc(entry.dayLabel) + "</p>" +
      body + "</article>";
  }

  const GAME_KIND_LABEL = { truth: "Thật lòng", dare: "Thử thách" };

  /** @param {{card: ({kind: string, text: string}|null)}} vm */
  function questionGameHtml(vm) {
    const card = vm.card;
    const label = card ? GAME_KIND_LABEL[card.kind] || "" : "";
    const shown = card
      ? '<div class="q-game__card"><p class="t-meta">' + esc(label) + '</p><p class="t-title" id="q-game-text" tabindex="-1">' + esc(card.text) + "</p></div>"
      : '<p class="t-meta muted">Chọn một lá để bắt đầu.</p>';
    return '<section class="q-card q-game" aria-labelledby="q-game-title">' +
      '<h3 class="t-headline" id="q-game-title">Thật lòng hay thử thách</h3>' +
      '<p class="t-meta muted">Hai đứa thay phiên bốc một lá rồi làm theo nhé.</p>' +
      '<div class="q-game__buttons"><button type="button" class="btn btn--secondary" data-action="q-draw" data-kind="truth">Thật lòng</button>' +
      '<button type="button" class="btn btn--primary" data-action="q-draw" data-kind="dare">Thử thách</button></div>' +
      shown + '<p class="visually-hidden" role="status">' + (card ? esc(label + ": " + card.text) : "") + "</p></section>";
  }

  /** @param {{bothDaily: number, bothPick: number, samePick: number}} summary */
  function questionSummaryHtml(summary) {
    if (summary.bothDaily + summary.bothPick === 0) return "";
    const picks = summary.bothPick > 0 ? " · Cùng chọn " + summary.samePick + "/" + summary.bothPick + " lần" : "";
    return '<p class="t-meta muted q-summary">Hai đứa đã cùng trả lời ' + summary.bothDaily + " câu hỏi" + picks + "</p>";
  }

  /** @param {{text: string, line: string}} vm */
  function questionHomeCardHtml(vm) {
    return '<button type="button" class="otd-row question-home-card" aria-label="' + esc("Câu hỏi hôm nay: " + vm.text + ". " + vm.line) + '">' +
      '<span class="question-home-card__badge" aria-hidden="true">' + root.icon("chat") + "</span>" +
      '<span class="otd-row__text"><span class="t-meta muted">Câu hỏi hôm nay</span>' +
      '<span class="t-headline question-home-card__title">' + esc(vm.text) + "</span>" +
      '<span class="t-meta">' + esc(vm.line) + "</span></span>" + root.icon("chevron-right") + "</button>";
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
  root.pickQuestionCardHtml = pickQuestionCardHtml;
  root.questionGameHtml = questionGameHtml;
  root.questionSummaryHtml = questionSummaryHtml;
  root.questionHomeCardHtml = questionHomeCardHtml;
  root.questionHistoryCardHtml = questionHistoryCardHtml;
  root.questionsHistoryEmptyHtml = questionsHistoryEmptyHtml;
  root.questionsErrorHtml = questionsErrorHtml;
})(typeof window !== "undefined" ? window : this);
