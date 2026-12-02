// parseRoute / buildHash: hash <-> route.

test("parseRoute: empty and unknown hashes mean moments", () => {
  ["", "#", "#moments", "#nonsense", undefined].forEach((h) => {
    assertEqual(parseRoute(h), { view: "moments", placesFilter: "unvisited" });
  });
});

test("parseRoute: places, visited, be; chat is gone", () => {
  assertEqual(parseRoute("#places"), { view: "places", placesFilter: "unvisited" });
  assertEqual(parseRoute("#places/visited"), { view: "places", placesFilter: "visited" });
  assertEqual(parseRoute("#be").view, "be");
  assertEqual(parseRoute("#chat"), { view: "moments", placesFilter: "unvisited" });
});

test("buildHash: moments is a clean URL, others map to their hash", () => {
  assertEqual(buildHash({ view: "moments" }), "");
  assertEqual(buildHash({ view: "places", placesFilter: "unvisited" }), "#places");
  assertEqual(buildHash({ view: "places", placesFilter: "visited" }), "#places/visited");
  assertEqual(buildHash({ view: "be" }), "#be");
});

test("route: parseRoute(buildHash(r)) round-trips the four views", () => {
  [{ view: "moments", placesFilter: "unvisited" }, { view: "places", placesFilter: "unvisited" },
    { view: "places", placesFilter: "visited" }, { view: "be", placesFilter: "unvisited" }].forEach((r) => {
    const back = parseRoute(buildHash(r));
    assertEqual(back.view, r.view);
    assertEqual(back.placesFilter, r.placesFilter);
  });
});

test("route: #dates segments round-trip", () => {
  assertEqual(parseRoute("#dates"), { view: "dates", placesFilter: "unvisited", datesTab: "upcoming", ideaCategory: "all" });
  assertEqual(parseRoute("#dates/ideas").datesTab, "ideas");
  assertEqual(parseRoute("#dates/past").datesTab, "past");
  assertEqual(buildHash({ view: "dates", datesTab: "upcoming", ideaCategory: "all" }), "#dates");
  assertEqual(buildHash({ view: "dates", datesTab: "ideas", ideaCategory: "all" }), "#dates/ideas");
  assertEqual(buildHash({ view: "dates", datesTab: "past", ideaCategory: "all" }), "#dates/past");
  assertEqual(buildHash({ view: "dates", datesTab: "ideas", ideaCategory: "an-uong" }), "#dates/ideas/an-uong");
  ["#dates", "#dates/ideas", "#dates/past", "#dates/ideas/an-uong"].forEach((h) => {
    assertEqual(buildHash(parseRoute(h)), h);
  });
});

test("route: every idea category slug parses, unknown ones do not", () => {
  DATE_IDEA_CATEGORIES.map((c) => c.id).concat(["yeu-thich"]).forEach((id) => {
    assertEqual(parseRoute("#dates/ideas/" + id).ideaCategory, id);
    assertEqual(parseRoute("#dates/ideas/" + id).datesTab, "ideas");
  });
  assertEqual(parseRoute("#dates/ideas/xyz").ideaCategory, "all");
  assertEqual(parseRoute("#dates/xyz").datesTab, "upcoming");
});

test("route: buildHash ignores the all category and invalid slugs", () => {
  assertEqual(buildHash({ view: "dates", datesTab: "ideas", ideaCategory: "all" }), "#dates/ideas");
  assertEqual(buildHash({ view: "dates", datesTab: "ideas", ideaCategory: "bad" }), "#dates/ideas");
});

test("route: #dates/calendar round-trips and unknown segments still fall back", () => {
  assertEqual(parseRoute("#dates/calendar").datesTab, "calendar");
  assertEqual(parseRoute("#dates/calendar").view, "dates");
  assertEqual(buildHash({ view: "dates", datesTab: "calendar", ideaCategory: "all" }), "#dates/calendar");
  assertEqual(buildHash(parseRoute("#dates/calendar")), "#dates/calendar");
  assertEqual(parseRoute("#dates/xyz").datesTab, "upcoming");
});

test("route: #wishes and #wishes/done parse and round-trip", () => {
  assertEqual(parseRoute("#wishes"), { view: "wishes", placesFilter: "unvisited", wishesTab: "open" });
  assertEqual(parseRoute("#wishes/done").wishesTab, "done");
  assertEqual(parseRoute("#wishes/xyz").wishesTab, "open");
  assertEqual(parseRoute("#wishesx"), { view: "moments", placesFilter: "unvisited" });
  assertEqual(buildHash({ view: "wishes", wishesTab: "done" }), "#wishes/done");
  ["#wishes", "#wishes/done"].forEach((h) => assertEqual(buildHash(parseRoute(h)), h));
});

test("route: #questions and #questions/history parse and round-trip", () => {
  assertEqual(parseRoute("#questions"), { view: "questions", placesFilter: "unvisited", questionsTab: "today" });
  assertEqual(parseRoute("#questions/history").questionsTab, "history");
  assertEqual(parseRoute("#questions/xyz").questionsTab, "today");
  assertEqual(parseRoute("#questionsx"), { view: "moments", placesFilter: "unvisited" });
  assertEqual(buildHash({ view: "questions", questionsTab: "history" }), "#questions/history");
  ["#questions", "#questions/history"].forEach((h) => assertEqual(buildHash(parseRoute(h)), h));
});

test("route: #questions/games parses and round-trips", () => {
  assertEqual(parseRoute("#questions/games").questionsTab, "games");
  assertEqual(buildHash(parseRoute("#questions/games")), "#questions/games");
});
