/**
 * Hash routes (spec 3.3): parseRoute(hash) -> route, buildHash(route) -> hash. Pure functions.
 *   ""/unknown -> moments, "#places" -> places/unvisited, "#places/visited", "#be", "#dates", "#dates/past", "#dates/calendar", "#wishes", "#wishes/done", "#questions", "#questions/history", "#questions/games"; anything else (including "#chat") -> moments
 */
(function (root) {
  "use strict";

  const DEFAULT_ROUTE = { view: "moments", placesFilter: "unvisited" };
  const IDEA_SLUGS = ["an-uong", "ngoai-troi", "o-nha", "sang-tao", "dac-biet", "yeu-thich"];

  function parseDatesRoute(value) {
    const route = { view: "dates", placesFilter: "unvisited", datesTab: "upcoming", ideaCategory: "all" };
    const parts = value.split("/");
    if (parts[1] === "past") route.datesTab = "past";
    if (parts[1] === "calendar") route.datesTab = "calendar";
    if (parts[1] === "ideas") {
      route.datesTab = "ideas";
      if (IDEA_SLUGS.indexOf(parts[2]) !== -1) route.ideaCategory = parts[2];
    }
    return route;
  }

  function buildDatesHash(route) {
    if (route.datesTab === "past") return "#dates/past";
    if (route.datesTab === "calendar") return "#dates/calendar";
    if (route.datesTab !== "ideas") return "#dates";
    const slug = IDEA_SLUGS.indexOf(route.ideaCategory) !== -1 ? "/" + route.ideaCategory : "";
    return "#dates/ideas" + slug;
  }

  /** @param {string} hash @returns {{view: string, placesFilter: string}} */
  function parseRoute(hash) {
    const value = String(hash || "").replace(/^#/, "");
    if (value === "places") return { view: "places", placesFilter: "unvisited" };
    if (value === "places/visited") return { view: "places", placesFilter: "visited" };
    if (value === "dates" || value.indexOf("dates/") === 0) return parseDatesRoute(value);
    if (value === "wishes" || value.indexOf("wishes/") === 0) {
      return { view: "wishes", placesFilter: "unvisited", wishesTab: value === "wishes/done" ? "done" : "open" };
    }
    if (value === "questions" || value.indexOf("questions/") === 0) {
      return { view: "questions", placesFilter: "unvisited", questionsTab: value === "questions/history" ? "history" : (value === "questions/games" ? "games" : "today") };
    }
    if (value === "be") return { view: "be", placesFilter: "unvisited" };
    return Object.assign({}, DEFAULT_ROUTE);
  }

  /** @param {{view: string, placesFilter?: string}} route @returns {string} */
  function buildHash(route) {
    if (route.view === "places") return route.placesFilter === "visited" ? "#places/visited" : "#places";
    if (route.view === "dates") return buildDatesHash(route);
    if (route.view === "wishes") return route.wishesTab === "done" ? "#wishes/done" : "#wishes";
    if (route.view === "questions") {
      return route.questionsTab === "history" || route.questionsTab === "games" ? "#questions/" + route.questionsTab : "#questions";
    }
    if (route.view === "be") return "#be";
    return "";
  }

  root.parseRoute = parseRoute;
  root.buildHash = buildHash;
})(typeof window !== "undefined" ? window : this);
