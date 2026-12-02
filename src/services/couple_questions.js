/**
 * Pure logic for Hỏi nhau: the daily item, answer upsert, reveal state, history and the sync payload.
 * Days are ISO strings ("YYYY-MM-DD"), compared as strings. Inputs are never mutated.
 * Depends on: calendar_month.js (parseIsoDate, isoDayNumber).
 */
(function (root) {
  "use strict";

  const QUESTION_DECKS = ["daily", "pick"];
  const QUESTION_PEOPLE = ["one", "two"];
  const PICK_CHOICES = ["a", "b"];
  const QUESTION_LIMITS = { text: 300, questionId: 40 };
  const ANSWER_ID_PREFIX = "ans-";

  function clamp(value, max) {
    return String(value === undefined || value === null ? "" : value).trim().slice(0, max);
  }

  function normalizeWho(value) {
    return QUESTION_PEOPLE.includes(value) ? value : "";
  }

  function otherWho(who) {
    if (who === "one") return "two";
    return who === "two" ? "one" : "";
  }

  function answerId(deck, day, who) {
    return ANSWER_ID_PREFIX + deck + "-" + day + "-" + who;
  }

  function dailyItemFor(items, day) {
    const n = items ? items.length : 0;
    if (!n || !root.parseIsoDate(day)) return null;
    return items[((root.isoDayNumber(day) % n) + n) % n];
  }

  function compareAnswers(a, b) {
    if (a.createdAt !== b.createdAt) return Number(a.createdAt) - Number(b.createdAt);
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  }

  function questionForDay(items, answers, deck, day) {
    const same = answers.filter((a) => a.deck === deck && a.day === day).sort(compareAnswers);
    for (let i = 0; i < same.length; i += 1) {
      const found = items.find((item) => item.id === same[i].questionId);
      if (found) return found;
    }
    return dailyItemFor(items, day);
  }

  function answersForDay(answers, deck, day) {
    const find = (who) => answers.find((a) => a.deck === deck && a.day === day && a.who === who) || null;
    return { one: find("one"), two: find("two") };
  }

  function canAnswer(pair, day, todayIso) {
    return day === todayIso && !(pair.one && pair.two);
  }

  function answerState(pair, me, day, todayIso) {
    if (day !== todayIso) return { mode: "past", mine: pair.one || null, theirs: pair.two || null };
    const who = normalizeWho(me);
    if (who === "") return { mode: "choose", mine: null, theirs: null };
    const mine = pair[who] || null;
    const theirs = pair[otherWho(who)] || null;
    if (mine && theirs) return { mode: "reveal", mine: mine, theirs: theirs };
    return { mode: mine ? "wait" : "ask", mine: mine, theirs: theirs };
  }

  function checkAnswerFields(fields) {
    if (!QUESTION_DECKS.includes(fields.deck)) throw new Error("deck");
    if (!QUESTION_PEOPLE.includes(fields.who)) throw new Error("who");
    if (!root.parseIsoDate(fields.day)) throw new Error("date");
    if (!clamp(fields.questionId, QUESTION_LIMITS.questionId)) throw new Error("question");
  }

  function answerContent(fields) {
    if (fields.deck === "daily") {
      const text = clamp(fields.text, QUESTION_LIMITS.text);
      if (!text) throw new Error("missing:text");
      return { text: text, choice: "" };
    }
    const choice = PICK_CHOICES.includes(fields.choice) ? fields.choice : "";
    if (!choice) throw new Error("missing:choice");
    return { text: "", choice: choice };
  }

  function saveAnswer(answers, fields, now) {
    checkAnswerFields(fields);
    const content = answerContent(fields);
    const questionId = clamp(fields.questionId, QUESTION_LIMITS.questionId);
    const id = answerId(fields.deck, fields.day, fields.who);
    const existing = answers.find((a) => a.id === id);
    if (existing) {
      const record = Object.assign({}, existing, { questionId: questionId, text: content.text, choice: content.choice, updatedAt: now });
      return { answers: answers.map((a) => (a === existing ? record : a)), record: record };
    }
    const record = {
      id: id, deck: fields.deck, day: fields.day, questionId: questionId, who: fields.who,
      text: content.text, choice: content.choice, createdAt: now, updatedAt: now
    };
    return { answers: answers.concat([record]), record: record };
  }

  function historyDays(answers, todayIso) {
    const days = Array.from(new Set(answers.map((a) => a.day)))
      .filter((day) => root.parseIsoDate(day) && day < todayIso)
      .sort()
      .reverse();
    return days.map((day) => ({ day: day, daily: answersForDay(answers, "daily", day), pick: answersForDay(answers, "pick", day) }));
  }

  /** The text of the chosen option of an either-or item ("a" or "b"), or "". */
  function pickChoiceLabel(item, choice) {
    if (!item) return "";
    if (choice === "a") return item.a;
    return choice === "b" ? item.b : "";
  }

  /** "same" or "different" once both people picked, otherwise "". */
  function pickResult(pair) {
    const one = pair.one && pair.one.choice;
    const two = pair.two && pair.two.choice;
    if (!one || !two) return "";
    return one === two ? "same" : "different";
  }

  /** Counts over historyDays output: days, days with both daily answers, with both picks, and with the same pick. */
  function historySummary(days) {
    const summary = { days: days.length, bothDaily: 0, bothPick: 0, samePick: 0 };
    days.forEach((entry) => {
      if (entry.daily.one && entry.daily.two) summary.bothDaily += 1;
      const result = pickResult(entry.pick);
      if (result) summary.bothPick += 1;
      if (result === "same") summary.samePick += 1;
    });
    return summary;
  }

  function answerPayload(record) {
    return {
      type: "answer", id: record.id, deck: record.deck, day: record.day, questionId: record.questionId,
      who: record.who, text: record.text, choice: record.choice, createdAt: record.createdAt
    };
  }

  root.QUESTION_DECKS = QUESTION_DECKS;
  root.QUESTION_PEOPLE = QUESTION_PEOPLE;
  root.PICK_CHOICES = PICK_CHOICES;
  root.QUESTION_LIMITS = QUESTION_LIMITS;
  root.normalizeWho = normalizeWho;
  root.otherWho = otherWho;
  root.answerId = answerId;
  root.dailyItemFor = dailyItemFor;
  root.questionForDay = questionForDay;
  root.answersForDay = answersForDay;
  root.canAnswer = canAnswer;
  root.answerState = answerState;
  root.saveAnswer = saveAnswer;
  root.historyDays = historyDays;
  root.pickChoiceLabel = pickChoiceLabel;
  root.pickResult = pickResult;
  root.historySummary = historySummary;
  root.answerPayload = answerPayload;
})(typeof window !== "undefined" ? window : this);
