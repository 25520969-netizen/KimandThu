// Static checks that keep the shell consistent: precache list, CSP-safe markup, versions, contrast.

const indexHtml = readText("index.html");
const swSource = readText("sw.js");
const appSource = readText("app.js");

const NEW_CSS = ["src/styles/tokens.css", "src/styles/base.css", "src/styles/components.css", "src/styles/shell.css",
  "src/styles/moments.css", "src/styles/places.css", "src/styles/be.css", "src/styles/dates.css", "src/styles/calendar.css",
  "src/styles/wishes.css", "src/styles/questions.css"];

function localAssets(html) {
  const found = [];
  const re = /(?:src|href)="([^"#]+?)(?:\?v=[\d.]+)?"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (!/^(https?:|data:|mailto:)/.test(m[1])) found.push(m[1]);
  }
  return found;
}

function shellFiles() {
  const block = swSource.match(/SHELL_FILES = \[([\s\S]*?)\];/)[1];
  return block.split(",").map((x) => x.trim().replace(/^"|"$/g, "")).filter(Boolean);
}

test("service worker precaches every local asset referenced by index.html", () => {
  const shell = shellFiles();
  const missing = localAssets(indexHtml).filter((f) => !shell.includes(f));
  assertEqual(missing, []);
});

test("every precached file exists", () => {
  shellFiles().filter((f) => f !== "./").forEach((f) => {
    try { readText(f); } catch (err) { throw new Error(`missing precache file ${f}`); }
  });
});

test("CSP forbids inline scripts and index.html has no inline handlers", () => {
  const csp = indexHtml.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src"));
  assertEqual(scriptSrc, "script-src 'self'");
  assertEqual(/\son[a-z]+\s*=\s*"/i.test(indexHtml), false, "inline handler in index.html");
  assertEqual(/<script(?![^>]*\ssrc=)[^>]*>/i.test(indexHtml), false, "inline <script> in index.html");
});

test("app.js generates no inline event-handler attributes (CSP)", () => {
  assertEqual(/\son(click|error|load|mouseover|dblclick)\s*=\s*["']/i.test(appSource), false);
});

test("pinch zoom is not disabled (UX-01)", () => {
  const viewport = indexHtml.match(/name="viewport" content="([^"]+)"/)[1];
  assertEqual(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/.test(viewport), false);
});

test("one cache version everywhere", () => {
  const versions = Array.from(new Set((indexHtml.match(/\?v=([\d.]+)/g) || []).map((v) => v.slice(3))));
  assertEqual(versions.length, 1, `versions in index.html: ${versions}`);
  assertEqual(swSource.match(/CACHE_VERSION = "([\d.]+)"/)[1], versions[0]);
});

test("manifest is valid and its icons are precached", () => {
  const manifest = JSON.parse(readText("manifest.json"));
  const sizes = manifest.icons.map((i) => i.sizes).sort();
  assertEqual(sizes, ["192x192", "512x512"]);
  manifest.icons.forEach((i) => assertTrue(shellFiles().includes(i.src), `icon ${i.src} precached`));
});

function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("Kẹo Bông: §2.1 text pairs meet 4.5:1 and controls 3:1 (light and dark)", () => {
  const tokens = readText("src/styles/tokens.css");
  const lightBlock = tokens.match(/:root \{([\s\S]*?)\n\}/)[1];
  const darkBlock = tokens.match(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)[1];
  const pick = (block, name) => block.match(new RegExp("--" + name + ":\\s*(#[0-9a-fA-F]{6})"))[1];
  [["light", lightBlock], ["dark", darkBlock]].forEach(([theme, block]) => {
    const c = (name) => pick(block, name);
    const surfaceOnly = theme === "dark" ? "c-surface" : "c-bg";
    ["c-text", "c-muted", "c-primary"].forEach((n) => assertTrue(contrast(c(n), c("c-bg")) >= 4.5, theme + " " + n + " on bg"));
    ["c-danger", "c-success", "c-warn"].forEach((n) => assertTrue(contrast(c(n), c(surfaceOnly)) >= 4.5, theme + " " + n));
    assertTrue(contrast(c("c-muted"), c("c-sunken")) >= 4.5, theme + " muted on sunken");
    assertTrue(contrast(c("c-on-primary"), c("c-primary")) >= 4.5, theme + " on-primary on primary");
    assertTrue(contrast(c("c-primary-strong"), c("c-primary-soft")) >= 4.5, theme + " primary-strong on primary-soft");
    assertTrue(contrast(c("c-primary-strong"), c("c-sunken")) >= 4.5, theme + " primary-strong on sunken");
    assertTrue(contrast(c("c-on-toast"), c("c-toast")) >= 4.5, theme + " on-toast on toast");
    assertTrue(contrast(c("c-toast-action"), c("c-toast")) >= 4.5, theme + " toast-action on toast");
    assertTrue(contrast(c("c-control"), c("c-sunken")) >= 3, theme + " control on sunken");
    assertTrue(contrast(c("c-control"), c("c-bg")) >= 3, theme + " control on bg");
    assertTrue(contrast(c("c-control"), c("c-surface")) >= 3, theme + " control on surface");
    assertTrue(contrast(c("c-focus"), c("c-bg")) >= 3, theme + " focus on bg");
  });
});

test("backdrop-filter only on the header and tab bar", () => {
  let count = 0;
  NEW_CSS.forEach((f) => { count += (readText(f).match(/(^|[^-])backdrop-filter:\s*(?!none)/gm) || []).length; });
  assertTrue(count <= 2, "backdrop-filter declarations: " + count);
});

test("UI-10: no 'transition: all' in the stylesheets", () => {
  NEW_CSS.forEach((f) => {
    assertEqual(/transition:\s*all\b/.test(readText(f)), false, f);
  });
});

test("UI-08: every :hover rule is inside a (hover: hover) media query", () => {
  NEW_CSS.forEach((f) => {
    let depthInHover = 0;
    let bad = 0;
    readText(f).split("\n").forEach((line) => {
      if (/@media\s*\(hover:\s*hover\)/.test(line)) depthInHover = 1;
      if (line.indexOf(":hover") !== -1 && depthInHover === 0) bad += 1;
      if (/^}/.test(line) && depthInHover === 1 && !/^\s/.test(line)) depthInHover = 0;
    });
    assertEqual(bad, 0, `${f} has unguarded :hover rules`);
  });
});

test("UI-09: at most 3 infinite animations in the new stylesheets (skeleton, button and chip spinners)", () => {
  let count = 0;
  NEW_CSS.forEach((f) => { count += (readText(f).match(/infinite/g) || []).length; });
  assertTrue(count <= 3, `infinite animations: ${count}`);
});

test("hearts: 12 or 16, a static frame of 8, and a gated loop", () => {
  const petals = readText("src/ui/petal_canvas.js");
  [/PHONE_COUNT = 12;/, /WIDE_COUNT = 16;/, /STATIC_COUNT = 8;/].forEach((re) => assertTrue(re.test(petals), String(re)));
  ["prefers-reduced-motion", "visibilitychange", "dialog[open]"].forEach((s) => assertTrue(petals.indexOf(s) !== -1, s));
  ["PETAL_COUNT", "spawnHeartBurst", "spawnHeartConfetti"].forEach((s) => assertEqual(appSource.indexOf(s), -1, s));
  const base = readText("src/styles/base.css");
  assertEqual(/#petal-canvas\s*\{\s*display:\s*none/.test(base), false);
  assertTrue(/#burst-canvas\s*\{/.test(base), "burst canvas rule");
  assertTrue(indexHtml.includes('id="burst-canvas"'), "burst canvas element");
});

test("D-02: app shell does not inject a second close button into sheets", () => {
  assertEqual(/sheet-close-btn/.test(readText("src/ui/app_shell.js")), false);
  assertEqual(/sheet-close-btn/.test(readText("src/styles/components.css")), false);
});

test("places: chip row scrolls inside itself", () => {
  const css = readText("src/styles/places.css");
  assertTrue(/\.chips\s*\{[^}]*overflow-x:\s*auto/.test(css), ".chips scrolls horizontally");
});

test("D-04: form fields are 16px so iOS does not zoom on focus", () => {
  const css = readText("src/styles/components.css");
  assertEqual(/\.field (input|textarea|select)[^{]*\{[^}]*font-size:\s*16px/.test(css), true);
  ["input", "textarea", "select"].forEach((tag) => {
    const rule = css.match(/\.field input[^{]*\{[^}]*\}/);
    assertTrue(rule && rule[0].indexOf(".field " + tag) !== -1, ".field " + tag + " is covered");
  });
});

test("D-03: sheets drag by a grabber with touch-action none, not the whole card", () => {
  const css = readText("src/styles/components.css");
  assertEqual(/\.sheet__grabber\s*\{[^}]*touch-action:\s*none/.test(css), true);
  assertEqual(/\.sheet__card\s*\{[^}]*touch-action:\s*pan-y/.test(css), false);
});

test("D-07/D-09: tokens.css defines light and dark themes and loads first", () => {
  const tokens = readText("src/styles/tokens.css");
  assertEqual(/\[data-theme="dark"\]/.test(tokens), true);
  assertEqual(/prefers-color-scheme:\s*dark/.test(tokens), true);
  assertEqual(indexHtml.indexOf("tokens.css") < indexHtml.indexOf('href="src/styles/base.css'), true);
});

test("D-09: dark tokens are a warm plum-black, not pink-brown", () => {
  const tokens = readText("src/styles/tokens.css");
  assertTrue(/--c-bg:\s*#1C1217/.test(tokens), "dark --c-bg");
  assertEqual(tokens.toLowerCase().indexOf("#1f1418"), -1);
});

test("D-10: petal canvas is DPR-aware and pauses under overlays", () => {
  const petals = readText("src/ui/petal_canvas.js");
  assertEqual(/devicePixelRatio/.test(petals), true);
  assertEqual(/dialog\[open\]/.test(petals), true);
});

test("D-08: renderPlaces skips identical renders", () => {
  assertEqual(/placesRenderSignature/.test(appSource), true);
});

test("theme defaults to light; dark/auto only when the user chooses it", () => {
  assertEqual(/getItem\("kimthu_theme"\) \|\| "light"/.test(readText("src/ui/theme_init.js")), true);
});

test("fonts: only Nunito, Be Vietnam Pro and Caveat load", () => {
  const url = indexHtml.match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]+/)[0];
  const families = (url.match(/family=[^:&]+/g) || []).map((f) => f.slice(7)).sort();
  assertEqual(families.join(","), "Be+Vietnam+Pro,Caveat,Nunito");
  assertEqual(/Playfair/.test(indexHtml), false);
  assertEqual(/Outfit/.test(indexHtml), false);
});

test("fonts: Caveat is used only by .hand", () => {
  NEW_CSS.forEach((f) => {
    const css = readText(f);
    const hits = css.split("\n").filter((l) => /Caveat|--font-hand/.test(l));
    hits.forEach((l) => {
      const isTokenDef = f === "src/styles/tokens.css" && /^\s*--font-hand(writing)?:/.test(l);
      const isHandRule = f === "src/styles/base.css" && /font-family:\s*var\(--font-hand\)/.test(l);
      assertTrue(isTokenDef || isHandRule, f + ": " + l.trim());
    });
  });
  assertEqual(/Caveat|--font-hand/.test(appSource), false);
});

test("theme-color: two media metas with the page colours", () => {
  assertTrue(/<meta name="theme-color" content="#FFF4F7" media="\(prefers-color-scheme: light\)">/.test(indexHtml), "light meta");
  assertTrue(/<meta name="theme-color" content="#1C1217" media="\(prefers-color-scheme: dark\)">/.test(indexHtml), "dark meta");
  const theme = readText("src/ui/theme_init.js");
  ["#ff758f", "#1f1418", "#fbf7f2", "#16110f"].forEach((hex) => {
    assertEqual(indexHtml.toLowerCase().indexOf(hex), -1, hex + " in index.html");
    assertEqual(theme.toLowerCase().indexOf(hex), -1, hex + " in theme_init.js");
  });
  const manifest = JSON.parse(readText("manifest.json"));
  assertEqual([manifest.background_color, manifest.theme_color], ["#FFF4F7", "#FFF4F7"]);
});

test("card boxes: edge and shadow tokens in all three theme blocks", () => {
  const css = readText("src/styles/tokens.css");
  const darkAt = css.indexOf(':root[data-theme="dark"]');
  const autoAt = css.indexOf("@media (prefers-color-scheme: dark)");
  const light = css.slice(0, darkAt);
  const dark = css.slice(darkAt, autoAt);
  const auto = css.slice(autoAt);
  assertTrue(light.indexOf("--c-card-edge: #EFB6C8;") !== -1, "light edge");
  assertTrue(light.indexOf("--e-card: 0 1px 2px rgba(216, 27, 96, 0.08), 0 8px 20px rgba(216, 27, 96, 0.12);") !== -1, "light shadow");
  [dark, auto].forEach((block) => {
    assertTrue(block.indexOf("--c-card-edge: #5A3D4A;") !== -1, "dark edge");
    assertTrue(block.indexOf("--e-card: none;") !== -1, "dark shadow");
  });
  assertTrue(light.indexOf("--card-border: transparent;") !== -1, "card-border unchanged");
  assertTrue(light.indexOf("--e-1: 0 1px 2px rgba(216, 27, 96, 0.06), 0 6px 16px rgba(216, 27, 96, 0.08);") !== -1, "e-1 unchanged");
  assertEqual(css.indexOf("--c-photo-scrim"), -1, "scrim token");
  assertEqual(css.indexOf("--c-on-photo"), -1, "on-photo token");
});

test("components: no gradients and no pink box-shadows", () => {
  NEW_CSS.forEach((f) => {
    const css = readText(f);
    css.split("\n").filter((line) => /gradient\(/.test(line)).forEach((line) => {
      assertTrue(false, f + " has a gradient: " + line.trim());
    });
    assertEqual(/box-shadow:[^;]*rgba\((255|201),/.test(css), false, f + " has a pink shadow");
  });
});

test("card boxes: moments use one edge, inset photo, body below and box press", () => {
  const m = readText("src/styles/moments.css");
  const rule = (sel) => {
    const hit = m.match(new RegExp(sel + "\\s*\\{[^}]*\\}"));
    assertTrue(hit !== null, sel + " rule exists");
    return hit[0];
  };
  [".memory", ".memory-skeleton", ".counter-card", ".otd-row"].forEach((sel) => {
    const r = rule("\\" + sel);
    assertTrue(r.indexOf("border: 1.5px solid var(--c-card-edge)") !== -1, sel + " edge");
    assertTrue(r.indexOf("box-shadow: var(--e-card)") !== -1, sel + " shadow");
  });
  const memory = rule("\\.memory");
  ["padding: var(--s-2)", "background: var(--c-surface)", "contain-intrinsic-size: auto 540px"].forEach((d) => assertTrue(memory.indexOf(d) !== -1, ".memory " + d));
  const sk = rule("\\.memory-skeleton");
  assertTrue(sk.indexOf("padding: var(--s-2)") !== -1 && sk.indexOf("background: var(--c-surface)") !== -1, "skeleton box");
  const photo = rule("\\.memory__photo");
  assertTrue(photo.indexOf("border-radius: calc(var(--r-lg) - var(--s-2))") !== -1 && photo.indexOf("max-height: 75svh") !== -1, "inset photo");
  assertTrue(rule("\\.memory__body").indexOf("padding: var(--s-3) var(--s-2) var(--s-2)") !== -1, "body padding");
  assertTrue(m.indexOf("memory__overlay") === -1 && m.indexOf("photo-scrim") === -1, "overlay gone");
  assertTrue(/\.memory__open:active\s*\{[^}]*transform:\s*none/.test(m), "no inner scale");
  assertTrue(/\.memory:has\(\.memory__open:active\)\s*\{[^}]*scale\(0\.98\)/.test(m), "box press");
  const reduced = m.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/);
  assertTrue(reduced !== null && /\.memory:has\(\.memory__open:active\)[^}]*border-color: var\(--c-primary\)/.test(reduced[0]), "reduced motion border");
  assertTrue(/\.memory--failed \.memory__retry\s*\{[^}]*top:\s*calc\(var\(--s-2\) \+ var\(--s-3\)\)/.test(m), "retry offset");
});

test("shell: legacy nav menu and floating chat button are gone", () => {
  ["legacy-nav-menu", "nav-dropdown", "floating-chat-btn", "bottom-fab-btn", "data-proxy"].forEach((s) => {
    assertEqual(indexHtml.indexOf(s), -1, s);
  });
});

test("shell: guest tab bar has no unlock tab", () => {
  const bar = indexHtml.match(/<nav class="tab-bar"[\s\S]*?<\/nav>/)[0];
  assertEqual(/class="tab[^"]*guest-only/.test(bar), false);
  assertEqual((bar.match(/<button/g) || []).length, 4);
});

test("shell: header has at most two icon buttons per mode", () => {
  const header = indexHtml.match(/<header class="app-header"[\s\S]*?<\/header>/)[0];
  const iconButtons = header.match(/<button[^>]*class="icon-btn[^"]*"[^>]*>/g) || [];
  assertEqual(iconButtons.length, 2);
  assertTrue(/id="music-toggle-btn"/.test(header) && /id="edit-profile-btn"/.test(header));
});

test("FAB: one page-aware add button; no inline + buttons", () => {
  assertTrue(indexHtml.indexOf('id="fab"') !== -1, "fab");
  assertEqual(indexHtml.indexOf("open-add-memory-modal-btn"), -1);
  assertEqual(indexHtml.indexOf("open-add-place-modal-btn"), -1);
  const shell = readText("src/ui/app_shell.js");
  assertTrue(shell.indexOf("openMemoryDialog") !== -1 && shell.indexOf("openPlaceDialog") !== -1);
});

test("moments: a failed photo becomes the heart card with a retry button", () => {
  assertEqual(/locket-photo-placeholder/.test(appSource), false);
  assertEqual(/locket-photo-placeholder/.test(readText("src/ui/templates.js")), false);
  const fn = appSource.slice(appSource.indexOf("showMemoryTextFallback("));
  assertTrue(fn.indexOf("memoryFailedCardHtml") !== -1, "failed photos become the heart card");
});

test("settings: no reset-to-defaults button; lock action lives in settings", () => {
  assertEqual(indexHtml.indexOf("reset-default-data-btn"), -1);
  const block = indexHtml.match(/<dialog id="settings-modal"[\s\S]*?<\/dialog>/)[0];
  assertTrue(block.indexOf('id="auth-lock-nav-btn"') !== -1, "lock button inside settings");
});

test("no window.confirm except the API-link prompt", () => {
  assertEqual((appSource.match(/\bconfirm\(/g) || []).length, 1);
  assertTrue(/applyApiUrlParam[\s\S]{0,800}confirm\(/.test(appSource), "the one confirm is in applyApiUrlParam");
});

test("auth: password field with current-password autocomplete", () => {
  assertTrue(/<input[^>]*id="auth-passcode-input"[^>]*type="password"[^>]*autocomplete="current-password"/.test(indexHtml) ||
    /<input[^>]*type="password"[^>]*id="auth-passcode-input"[^>]*autocomplete="current-password"/.test(indexHtml), "password input");
});

test("detail: memories open the detail sheet, not the lightbox", () => {
  const events = appSource.slice(appSource.indexOf("bindTimelineEvents() {"), appSource.indexOf("retryMemoryPhoto(id) {"));
  assertTrue(events.indexOf("openMemoryDetail") !== -1 && events.indexOf("openMemoryLightbox") === -1, "timeline and on-this-day clicks");
  const places = appSource.slice(appSource.indexOf("bindPlaceRowActions() {"), appSource.indexOf("openPlaceMenu(anchor"));
  assertTrue(places.indexOf("openMemoryDetail") !== -1 && places.indexOf("openMemoryLightbox") === -1, "place memory link");
  assertEqual(/locket-/.test(appSource), false);
});

test("add moment: labels above fields, no in-app camera, 10 MB guard", () => {
  const block = indexHtml.match(/<dialog id="memory-modal"[\s\S]*?<\/dialog>/)[0];
  assertTrue(block.indexOf('<label for="memory-title-input"') !== -1, "title label");
  assertEqual(/btn-camera-trigger|inapp-camera/.test(block), false);
  assertTrue(appSource.indexOf("10 * 1024 * 1024") !== -1, "10 MB guard");
  assertEqual(appSource.indexOf("startInAppCamera"), -1);
});

test("places: no visited-date field is sent to the backend", () => {
  const start = appSource.indexOf("  sendPlaceToBackend(place) {");
  const body = appSource.slice(start, appSource.indexOf("\n  }\n", start));
  assertEqual(/updatedAt|visitedAt/.test(body), false);
});

test("no legacy token names remain", () => {
  const legacy = /--pink-|--bg-|--text-main|--text-muted|--text-soft|--shadow-card|--font-handwriting/;
  NEW_CSS.concat(["index.html", "app.js"]).forEach((f) => assertEqual(legacy.test(readText(f)), false, f));
});

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test("acceptance 6: no emoji inside any <button>", () => {
  const sources = { "index.html": indexHtml, "app.js": appSource, "src/ui/templates.js": readText("src/ui/templates.js"),
    "src/ui/date_templates.js": readText("src/ui/date_templates.js"),
    "src/ui/calendar_templates.js": readText("src/ui/calendar_templates.js"),
    "src/ui/wish_templates.js": readText("src/ui/wish_templates.js"),
    "src/ui/question_templates.js": readText("src/ui/question_templates.js") };
  Object.keys(sources).forEach((name) => {
    (sources[name].match(/<button[^>]*>[\s\S]*?<\/button>/g) || []).forEach((markup) => {
      const text = markup.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "");
      assertEqual(EMOJI.test(text), false, name + ": " + markup.slice(0, 80));
    });
  });
});

test("acceptance: every icon-only button has an aria-label", () => {
  (indexHtml.match(/<button[^>]*>[\s\S]*?<\/button>/g) || []).forEach((markup) => {
    const inner = markup.replace(/^<button[^>]*>/, "").replace(/<\/button>$/, "");
    const iconOnly = /^\s*<svg[\s\S]*<\/svg>\s*$/.test(inner) && (inner.match(/<svg/g) || []).length === 1;
    if (iconOnly) assertTrue(/aria-label=/.test(markup), "icon-only button without aria-label: " + markup.slice(0, 80));
  });
});

test("acceptance: sentence case, no all-caps labels", () => {
  assertEqual(indexHtml.indexOf("CHÚNG MÌNH ĐÃ Ở BÊN NHAU ĐƯỢC"), -1);
  NEW_CSS.forEach((f) => assertEqual(/text-transform:\s*uppercase/.test(readText(f)), false, f));
});

test("acceptance 9: dark tokens cover every section 2.1 role", () => {
  const tokens = readText("src/styles/tokens.css");
  const light = tokens.match(/:root \{([\s\S]*?)\n\}/)[1];
  const dark = tokens.match(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)[1];
  (light.match(/--c-[a-z-]+(?=:)/g) || []).forEach((name) => assertTrue(dark.indexOf(name + ":") !== -1, name + " missing in dark"));
});

test("fluid: no 100vh or 100vw in stylesheets", () => {
  NEW_CSS.forEach((f) => assertEqual(/100v[hw]\b/.test(readText(f)), false, f));
});

test("fluid: html clips horizontal overflow", () => {
  assertTrue(/html\s*\{[^}]*overflow-x:\s*clip/.test(readText("src/styles/base.css")), "html overflow-x: clip");
});

test("fluid: no width breakpoints in tokens or moments", () => {
  ["src/styles/tokens.css", "src/styles/moments.css"].forEach((f) =>
    assertEqual(/@media\s*\((max|min)-width:\s*(359|413|414)px\)/.test(readText(f)), false, f));
});

test("fluid: gutter, hero and display sizes use clamp()", () => {
  const tokens = readText("src/styles/tokens.css");
  [/--gutter:\s*clamp\(/, /--t-hero-num-size:\s*clamp\(/, /--t-display-size:\s*clamp\(/].forEach((re) => assertTrue(re.test(tokens), String(re)));
});

test("fluid: section head wraps instead of clipping the title", () => {
  const moments = readText("src/styles/moments.css");
  const head = moments.match(/\.section-head\s*\{[^}]*\}/);
  assertTrue(head && /flex-wrap:\s*wrap/.test(head[0]), "section-head flex-wrap");
  (moments.match(/\.section-head[^{]*\{[^}]*\}/g) || []).forEach((rule) => assertEqual(/text-overflow/.test(rule), false, rule));
});

test("fluid: feed photo height is capped by the viewport", () => {
  const rule = readText("src/styles/moments.css").match(/\.memory__photo\s*\{[^}]*\}/);
  assertTrue(rule && /max-height:\s*75svh/.test(rule[0]), "memory__photo max-height");
});

test("fluid: place actions use container queries, not window width", () => {
  const places = readText("src/styles/places.css");
  [/container-type:\s*inline-size/, /@container\s*\(max-width:\s*439px\)/, /@container\s*\(max-width:\s*319px\)/].forEach((re) => assertTrue(re.test(places), String(re)));
  assertEqual(appSource.indexOf("COMPACT_WIDTH_PX"), -1);
});

test("fluid: FAB and tab bar clear the notch", () => {
  const shell = readText("src/styles/shell.css");
  assertTrue(shell.includes("var(--safe-left)") && shell.includes("max(var(--gutter), var(--safe-right))"), "shell safe areas");
});

test("chat and timed notes are gone from app.js", () => {
  ["chatMessages", "toggleChatDrawer", "mergeChat", "mergeNotes", "promptSenderIfNeeded", "initChat", "initNotes", "NOTES_KEY", "chatOpen"]
    .forEach((name) => assertEqual(appSource.includes(name), false, name));
  ["journey_chat_messages_v1", "journey_notes_v1", "journey_chat_sender_v1", "journey_chat_sender_chosen_v1"]
    .forEach((key) => assertTrue(appSource.includes(key), key));
  assertTrue(appSource.includes("await this.purgeRetiredOutbox()"), "purge is awaited");
  const ctor = appSource.slice(appSource.indexOf("constructor() {"), appSource.indexOf("loadData(key, fallback) {"));
  assertTrue(ctor.includes("this.purgeRetiredLocalData()"), "constructor purges retired local data");
});

test("chat, who-am-i and timed notes are gone from the shell", () => {
  ["chat-drawer", "tab-chat", "who-am-i", "notes-modal", "chat.css", "chat_layout"].forEach((name) => {
    assertEqual(indexHtml.includes(name), false, "index.html " + name);
    assertEqual(swSource.includes(name), false, "sw.js " + name);
  });
  NEW_CSS.concat(["src/ui/app_shell.js", "src/ui/petal_canvas.js"]).forEach((file) => assertEqual(readText(file).includes("chat-open"), false, file));
});

test("tokens: both dark blocks are identical", () => {
  const tokens = readText("src/styles/tokens.css");
  const dark = tokens.match(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)[1];
  const auto = tokens.match(/:root:not\(\[data-theme="light"\]\):not\(\[data-theme="dark"\]\) \{([\s\S]*?)\n  \}/)[1];
  const lines = (block) => block.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  assertEqual(lines(auto), lines(dark));
});

test("components: pill buttons, a filled danger button and 48 px fields", () => {
  const css = readText("src/styles/components.css");
  assertTrue(/\.btn--danger\s*\{/.test(css), ".btn--danger exists");
  assertTrue(/\.btn\s*\{[^}]*border-radius:\s*var\(--r-pill\)/.test(css), ".btn is a pill");
  assertTrue(/\.field input[^{]*\{[^}]*min-height:\s*48px/.test(css), "field controls are 48 px tall");
  assertTrue(/\.field input[^{]*\{[^}]*font-size:\s*16px/.test(css), "field controls stay 16 px");
  const confirm = readText("src/ui/confirm_sheet.js");
  assertTrue(confirm.includes('"btn--danger"'), "confirm sheet uses btn--danger");
  assertEqual(confirm.includes("btn--danger-text"), false);
});

test("shell: floating pill tab bar with a heart tab icon", () => {
  const tokens = readText("src/styles/tokens.css");
  assertTrue(tokens.includes("--tabbar-h: 60px"), "--tabbar-h");
  const shell = readText("src/styles/shell.css");
  const rule = shell.match(/\.tab-bar\s*\{[^}]*\}/)[0];
  assertTrue(rule.includes("border-radius: var(--r-pill)") && rule.includes("var(--safe-left)"), ".tab-bar is a pill and clears the notch");
  assertTrue(shell.includes("max(var(--gutter), var(--safe-right))"), "FAB clears the right notch");
  const bar = indexHtml.match(/<nav class="tab-bar"[\s\S]*?<\/nav>/)[0];
  assertTrue(bar.includes("M12 20s-8-4.9-8-11"), "heart path");
  assertEqual(bar.includes("M3 11l9-8 9 8"), false);
});

test("hero: avatar pair, heart button, counter card and milestone heart", () => {
  assertTrue(/id="hero-heart-btn"[^>]*aria-label="Thả tim"|aria-label="Thả tim"[^>]*id="hero-heart-btn"/.test(indexHtml), "heart button label");
  ["id=\"avatar-one\"", "id=\"avatar-two\"", "class=\"counter-card\"", "milestone__heart", "id=\"hero-days\"", "id=\"count-days\"",
    "id=\"milestone-bar\"", "id=\"milestone-fill\"", "id=\"milestone-line\"", "id=\"partner-one-name\"", "id=\"partner-two-name\"",
    "id=\"hero-custom-quote\""].forEach((needle) => assertTrue(indexHtml.includes(needle), needle));
  const hero = indexHtml.match(/<section class="hero page" id="hero"[\s\S]*?<\/section>/)[0];
  assertTrue(/<h1 class="visually-hidden"/.test(hero), "hero h1 is visually hidden");
});

test("sheets: badges, large detail title, the failed detail photo and the hearts label", () => {
  assertTrue(indexHtml.includes("Trái tim bay") && !indexHtml.includes("Cánh hoa bay"), "settings label");
  ["auth-modal", "period-alert-modal"].forEach((id) => {
    const block = indexHtml.match(new RegExp('<dialog id="' + id + '"[\\s\\S]*?</dialog>'))[0];
    assertTrue(block.includes("sheet__badge"), id + " has a badge");
  });
  assertTrue(/id="memory-detail-title" class="large-title"/.test(indexHtml), "detail title is large");
  const render = appSource.slice(appSource.indexOf("renderDetailPhoto(mem) {"));
  const renderBody = render.slice(0, render.indexOf("\n  }\n"));
  ["detailPhotoHtml", "detailPhotoFailedHtml", "error"].forEach((needle) => assertTrue(renderBody.includes(needle), "renderDetailPhoto " + needle));
  const bind = appSource.slice(appSource.indexOf("bindMemoryDetail() {"), appSource.indexOf("async shareMemory("));
  assertTrue(bind.includes("detail__retry"), "retry is handled");
  const open = appSource.slice(appSource.indexOf("openMemoryDetail(mem) {"), appSource.indexOf("renderMemoryStory("));
  assertTrue(open.includes("renderDetailPhoto") && !open.includes("<img"), "openMemoryDetail delegates the photo");
  const moments = readText("src/styles/moments.css");
  assertTrue(/\.photo-lightbox-modal\s*\{[^}]*background:\s*rgba\(0, 0, 0, 0\.92\)/.test(moments), "lightbox 92 % on the dialog");
  assertTrue(/\.photo-lightbox-modal::backdrop\s*\{[^}]*background:\s*transparent/.test(moments), "backdrop transparent");
});

test("places: white cards, 40 px actions and a label-free row below 280 px", () => {
  const places = readText("src/styles/places.css");
  const place = places.match(/\.place\s*\{[^}]*\}/)[0];
  assertTrue(place.includes("border-radius: var(--r-lg)") && place.includes("background: var(--c-surface)"), ".place is a card");
  [/container-type:\s*inline-size/, /@container\s*\(max-width:\s*439px\)/, /@container\s*\(max-width:\s*319px\)/, /@container\s*\(max-width:\s*279px\)/]
    .forEach((re) => assertTrue(re.test(places), String(re)));
  assertTrue(/\.place__actions \.btn\s*\{[^}]*min-height:\s*40px/.test(places), "action buttons are 40 px tall");
  assertTrue(appSource.includes("PLACES_SKELETON_ROWS = 4"), "four skeleton rows");
  assertTrue(place.includes("border: 1.5px solid var(--c-card-edge)") && place.includes("box-shadow: var(--e-card)"), ".place edge and shadow");
  assertTrue(/\.places\s*\{[^}]*gap:\s*var\(--s-4\)/.test(places), "list gap");
  const sk = places.match(/\.places \.skeleton--row\s*\{[^}]*\}/);
  assertTrue(sk !== null, "skeleton row rule");
  assertTrue(sk[0].includes("border: 1.5px solid var(--c-card-edge)") && sk[0].includes("margin-bottom: 0") && !sk[0].includes("box-shadow"), "skeleton edge, no shadow");
});

test("copy: no emoji in toasts, status text or placeholders", () => {
  appSource.split("\n").filter((line) => /showToast\(|textContent\s*=|placeholder\s*=/.test(line))
    .forEach((line) => assertEqual(EMOJI.test(line), false, line.trim()));
  assertEqual(EMOJI.test(readText("src/services/milestones.js")), false, "milestones.js");
});

test("dates shell: tab bar order, couple-only tabs and the short Places label", () => {
  const bar = indexHtml.match(/<nav class="tab-bar"[\s\S]*?<\/nav>/)[0];
  const views = (bar.match(/data-view="[a-z]+"/g) || []).map((v) => v.slice(11, -1));
  assertEqual(views, ["moments", "places", "dates", "be"]);
  ["dates", "be"].forEach((name) => {
    assertTrue(new RegExp('class="tab couple-only" data-view="' + name + '"').test(bar), name + " is couple-only");
  });
  assertTrue(/data-view="places" aria-label="Nơi muốn đến"/.test(bar), "places aria-label");
  assertTrue(bar.includes("tab__label tab__label--long") && bar.includes("tab__label tab__label--short"), "both label spans");
});

test("dates shell: narrow tab bar shows the short label and never wraps", () => {
  const shell = readText("src/styles/shell.css");
  assertTrue(shell.includes(".tab__label--short { display: none; }"), "short label hidden by default");
  assertTrue(/\.tab__label\s*\{\s*white-space:\s*nowrap;/.test(shell), "nowrap");
  const narrow = shell.match(/@media \(max-width: 389px\) \{[\s\S]*?\n\}/)[0];
  assertTrue(/\.tab__label--short\s*\{\s*display:\s*inline;/.test(narrow), "short label shown below 390 px");
});

test("dates shell: #view-dates has a tablist with four segments", () => {
  const view = indexHtml.match(/<div id="view-dates"[\s\S]*?<footer/)[0];
  assertTrue(view.includes('role="tablist"'), "tablist");
  assertEqual((view.match(/data-dates-tab="/g) || []).length, 4);
});

test("dates shell: VIEW_NAMES in app.js and app_shell.js include dates", () => {
  assertTrue(/const VIEW_NAMES = \[[^\]]*"dates"[^\]]*\]/.test(appSource), "app.js");
  assertTrue(/const VIEW_NAMES = \[[^\]]*"dates"[^\]]*\]/.test(readText("src/ui/app_shell.js")), "app_shell.js");
});

test("UI-22: dates.css uses tokens only for colour", () => {
  const css = readText("src/styles/dates.css");
  (css.match(/\{[^}]*\}/g) || []).forEach((body) => {
    assertEqual(/#[0-9a-fA-F]{3,8}\b/.test(body), false, "hex colour in " + body.slice(0, 60));
    assertEqual(/rgba?\(|hsla?\(/.test(body), false, "rgb/hsl in " + body.slice(0, 60));
    assertEqual(/--c-[a-z-]+\s*:/.test(body), false, "colour token defined in " + body.slice(0, 60));
  });
});

test("UI-23: .idea-card has the same box as .place", () => {
  const rule = readText("src/styles/dates.css").match(/\.idea-card\s*\{[^}]*\}/)[0];
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)"]
    .forEach((decl) => assertTrue(rule.includes(decl), decl));
});

test("UI-26: reduced motion switches the pick reveal off", () => {
  const css = readText("src/styles/dates.css");
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/)[0];
  assertTrue(/\.idea-pick__idea\.is-revealing\s*\{\s*animation:\s*none;/.test(block));
});

test("UI-27: date_templates.js has no inline handler attribute", () => {
  assertEqual(/\son[a-z]+\s*=/.test(readText("src/ui/date_templates.js")), false);
});

test("UI-28: Hẹn hò copy uses the agreed spelling", () => {
  ["src/ui/date_templates.js", "index.html"].forEach((f) => {
    const text = readText(f);
    ["Xoá", "Huỷ", "Hoàn thành", "Thêm kế hoạch"].forEach((bad) => assertEqual(text.indexOf(bad), -1, f + " has " + bad));
  });
});

test("dates: initDates runs before initPlaces in the constructor, which does the first switchView", () => {
  const start = appSource.indexOf("    this.initDOM();");
  const slice = appSource.slice(start, appSource.indexOf("this.syncReady = this.initSync();", start));
  assertTrue(slice.indexOf("this.initDates()") !== -1, "initDates is called");
  assertTrue(slice.indexOf("this.initDates()") < slice.indexOf("this.initPlaces()"), "initDates before initPlaces");
});

test("dates: idea sheets exist with a .sheet__card, a cancel- button and a novalidate form", () => {
  ["idea-modal", "idea-pick-modal"].forEach((id) => {
    const block = indexHtml.match(new RegExp('<dialog id="' + id + '"[\\s\\S]*?</dialog>'))[0];
    assertTrue(block.indexOf('class="sheet__card"') !== -1, id + " has .sheet__card");
  });
  assertTrue(indexHtml.indexOf('id="cancel-idea-pick-btn"') !== -1, "cancel button for appShell.requestClose");
  assertTrue(/<form id="idea-form" novalidate>/.test(indexHtml), "novalidate");
});

test("dates: the pick sheet binds a click handler on cancel-idea-pick-btn (BUG-01)", () => {
  const source = readText("src/ui/dates_controller.js");
  assertTrue(/byId\("cancel-idea-pick-btn"\)\.addEventListener\("click"/.test(source), "Để sau closes the sheet");
});

test("UI-23: .date-card has the same box as .idea-card and .place", () => {
  const rule = readText("src/styles/dates.css").match(/\.date-card\s*\{[^}]*\}/)[0];
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)",
    "content-visibility: auto", "contain-intrinsic-size: auto 160px"].forEach((decl) => assertTrue(rule.includes(decl), decl));
});

test("UI-26: reduced motion switches the date-card press scale off", () => {
  const css = readText("src/styles/dates.css");
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/)[0];
  assertTrue(/\.date-card:has\(\.date-card__open:active\)\s*\{\s*transform:\s*none;\s*border-color:\s*var\(--c-primary\);/.test(block));
  assertTrue(/\.date-card:has\(\.date-card__open:active\)\s*\{\s*transform:\s*scale\(0\.98\)/.test(css), "the press rule exists");
});

test("dates: #date-modal has an empty date input, a time input and a novalidate form", () => {
  const block = indexHtml.match(/<dialog id="date-modal"[\s\S]*?<\/dialog>/)[0];
  const day = block.match(/<input[^>]*id="date-day-input"[^>]*>/)[0];
  assertTrue(/type="date"/.test(day), "type=date");
  assertEqual(/\svalue=/.test(day), false, "no default day");
  assertTrue(/<input[^>]*type="time"[^>]*id="date-time-input"|<input[^>]*id="date-time-input"[^>]*type="time"/.test(block), "type=time");
  assertTrue(/<form id="date-form" novalidate>/.test(block), "novalidate");
  assertTrue(block.indexOf('class="sheet__card"') !== -1, ".sheet__card");
});

test("dates: openPlaceMenu offers Lên kế hoạch hẹn ở đây", () => {
  const start = appSource.indexOf("  openPlaceMenu(");
  const slice = appSource.slice(start, appSource.indexOf("\n  }\n", start));
  assertTrue(slice.indexOf("Lên kế hoạch hẹn ở đây") !== -1);
  assertTrue(slice.indexOf('label: "Sửa"') < slice.indexOf("Lên kế hoạch hẹn ở đây"), "after Sửa");
  assertTrue(slice.indexOf("Lên kế hoạch hẹn ở đây") < slice.indexOf('label: "Xóa"'), "before Xóa");
});

test("dates: the pick sheet's first button is the primary plan button, before Bốc lại", () => {
  const block = indexHtml.match(/<dialog id="idea-pick-modal"[\s\S]*?<\/dialog>/)[0];
  const stack = block.slice(block.indexOf("sheet__actions--stack"));
  const first = stack.match(/<button[^>]*>[^<]*/)[0];
  assertTrue(first.indexOf('id="idea-pick-plan-btn"') !== -1, "first button id");
  assertTrue(first.indexOf("btn--primary") !== -1 && first.indexOf("btn--block") !== -1, "primary block");
  assertTrue(first.indexOf("Lên kế hoạch buổi hẹn") !== -1, "text");
  assertTrue(stack.indexOf("idea-pick-plan-btn") < stack.indexOf("idea-pick-again-btn"), "before Bốc lại");
});

test("dates: the detail and done sheets exist with a .sheet__card and a cancel- button", () => {
  ["date-detail-modal", "date-done-modal"].forEach((id) => {
    const block = indexHtml.match(new RegExp('<dialog id="' + id + '"[\\s\\S]*?</dialog>'))[0];
    assertTrue(block.indexOf('class="sheet__card"') !== -1, id + " has .sheet__card");
  });
  assertTrue(indexHtml.indexOf('id="cancel-date-done-btn"') !== -1);
  assertTrue(/byId\("cancel-date-done-btn"\)\.addEventListener\("click"/.test(readText("src/ui/dates_controller.js")), "Để sau closes the sheet");
});

test("dates: #date-done-modal has exactly the three buttons in order", () => {
  const block = indexHtml.match(/<dialog id="date-done-modal"[\s\S]*?<\/dialog>/)[0];
  const buttons = block.match(/<button[^>]*>[^<]*<\/button>/g);
  assertEqual(buttons.length, 3);
  assertTrue(buttons[0].indexOf('id="date-done-ok"') !== -1 && buttons[0].indexOf(">Đã xong<") !== -1);
  assertTrue(buttons[1].indexOf('id="date-done-memory"') !== -1 && buttons[1].indexOf(">Đã xong và lưu khoảnh khắc<") !== -1);
  assertTrue(buttons[2].indexOf('id="cancel-date-done-btn"') !== -1 && buttons[2].indexOf(">Để sau<") !== -1);
});

test("dates: submitMemoryForm reads the saved-callback before closing and calls it after afterMemorySaved", () => {
  const start = appSource.indexOf("  submitMemoryForm(");
  const slice = appSource.slice(start, appSource.indexOf("\n  saveNewMemory(", start));
  assertTrue(slice.indexOf("this.memorySavedCallback") !== -1);
  assertTrue(slice.indexOf("this.memorySavedCallback") < slice.indexOf("this.memoryModal.close()"), "read before close");
  assertTrue(slice.indexOf("this.afterMemorySaved(") < slice.indexOf("onSaved(saved)"), "called after afterMemorySaved");
});

test("dates: openMemoryDialog handles prefill.date and prefill.story before the snapshot", () => {
  const start = appSource.indexOf("  openMemoryDialog(");
  const slice = appSource.slice(start, appSource.indexOf("\n  fillMemoryFormForEdit(", start));
  assertTrue(slice.indexOf("this.memorySavedCallback = typeof opts.onSaved") !== -1, "onSaved stored");
  const snapshot = slice.indexOf("this.memorySnapshot =");
  assertTrue(slice.indexOf("prefill.date") !== -1 && slice.indexOf("prefill.date") < snapshot, "date before snapshot");
  assertTrue(slice.indexOf("prefill.story") !== -1 && slice.indexOf("prefill.story") < snapshot, "story before snapshot");
});

test("UI-28: every action name of the Hẹn hò spec is present in the templates, controller or markup", () => {
  const all = readText("src/ui/date_templates.js") + readText("src/ui/dates_controller.js") + indexHtml;
  ["Lên kế hoạch", "Lên kế hoạch hẹn", "Bốc ý tưởng", "Bốc lại", "Thêm ý tưởng", "Sửa", "Xóa", "Hủy buổi hẹn", "Mở lại", "Đã xong",
    "Hiện lại", "Ẩn", "Sao chép để sửa", "Hoàn tác", "Thử lại", "Để sau"].forEach((name) => {
    assertTrue(all.indexOf(name) !== -1, "missing action name: " + name);
  });
});

test("dates: the home card slot sits between the counter card and the period chip and is couple-only", () => {
  const counter = indexHtml.indexOf('class="counter-card"');
  const slot = indexHtml.indexOf('id="date-home-card"');
  const chip = indexHtml.indexOf('id="period-chip"');
  assertTrue(counter !== -1 && counter < slot && slot < chip, "order");
  assertTrue(/<div id="date-home-card" class="date-home couple-only" hidden>/.test(indexHtml), "couple-only and hidden");
});

test("dates: applyView re-observes the Moments month labels when returning to Moments", () => {
  const start = appSource.indexOf("  applyView(");
  const slice = appSource.slice(start, appSource.indexOf("window.scrollTo(", start));
  assertTrue(/viewName === "moments"[^\n]*\n?[^\n]*observeMonthLabels\(this\.timelineContainer\)/.test(slice), "moments branch observes");
});

test("dates: renderTimeline does not take the shared month observer while Hẹn hò is shown", () => {
  const start = appSource.indexOf("  renderTimeline(");
  const slice = appSource.slice(start, appSource.indexOf("\n  renderTimelineEmpty(", start));
  assertTrue(/this\.currentView !== "dates"[^\n]*observeMonthLabels\(container\)/.test(slice), "guarded call");
});

test("dates: the action menu moves into an open dialog and back to body on close", () => {
  const source = readText("src/ui/action_menu.js");
  assertTrue(source.indexOf('closest("dialog[open]")') !== -1, "finds the open dialog");
  const closeStart = source.indexOf("function close()");
  const closeSlice = source.slice(closeStart, source.indexOf("function moveFocus(", closeStart));
  assertTrue(/root\.document\.body\.appendChild\(menu\)/.test(closeSlice), "close moves it back to body");
});

test("calendar.css: tokens only, no keyframes, 44 px day cells", () => {
  const css = readText("src/styles/calendar.css");
  (css.match(/\{[^}]*\}/g) || []).forEach((body) => {
    assertEqual(/#[0-9a-fA-F]{3,8}\b/.test(body), false, "hex colour in " + body.slice(0, 60));
    assertEqual(/rgba?\(|hsla?\(/.test(body), false, "rgb/hsl in " + body.slice(0, 60));
    assertEqual(/--c-[a-z-]+\s*:/.test(body), false, "colour token defined in " + body.slice(0, 60));
  });
  assertEqual(css.indexOf("@keyframes"), -1);
  const day = css.match(/\.cal-day\s*\{[^}]*\}/)[0];
  assertTrue(day.includes("min-height: 44px"), "44 px cell");
});

test("calendar.css: .cal and .cal-agenda have the Kẹo Bông card box", () => {
  const css = readText("src/styles/calendar.css");
  const block = css.match(/\.cal,\s*\.cal-agenda\s*\{[^}]*\}/)[0];
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)"]
    .forEach((decl) => assertTrue(block.includes(decl), decl));
});

test("Lịch shell: four Hẹn hò segments in order, with the calendar panel", () => {
  const view = indexHtml.match(/<div id="view-dates"[\s\S]*?<footer/)[0];
  assertTrue(/class="segmented segmented--full dates-tabs"/.test(view), "dates-tabs class");
  assertEqual((view.match(/data-dates-tab="([a-z]+)"/g) || []).map((x) => x.slice(16, -1)), ["upcoming", "ideas", "past", "calendar"]);
  const open = view.match(/<div id="dates-panel-calendar"[^>]*>/)[0];
  assertTrue(open.includes('role="tabpanel"') && open.includes('aria-labelledby="tab-dates-calendar"') && /\shidden>$/.test(open), "panel a11y");
  const panel = view.slice(view.indexOf(open));
  ['id="cal-month"', 'id="cal-agenda"', 'id="cal-status"'].forEach((id) => assertTrue(panel.includes(id), id));
  const status = panel.match(/<p[^>]*id="cal-status"[^>]*>/)[0];
  assertTrue(status.includes('role="status"') && status.includes("visually-hidden"), "status line");
});

test("Lịch shell: dates.css 4-segment rule, script and style order", () => {
  const css = readText("src/styles/dates.css");
  const rule = css.match(/\.dates-tabs \.segmented__option\s*\{[^}]*\}/)[0];
  ["flex: 1 1 auto", "padding-inline: var(--s-2)", "white-space: nowrap"].forEach((decl) => assertTrue(rule.includes(decl), decl));
  const narrow = css.match(/@media \(max-width: 389px\) \{\s*\.dates-tabs \.segmented__option\s*\{[^}]*\}/)[0];
  assertTrue(narrow.includes("font-size: 0.875rem"), "narrow font size");
  assertTrue(indexHtml.indexOf("src/styles/calendar.css") > indexHtml.indexOf("src/styles/dates.css"), "calendar.css after dates.css");
  const order = ["src/services/date_plans.js", "src/services/calendar_month.js", "src/ui/date_templates.js",
    "src/ui/calendar_templates.js", "src/ui/dates_controller.js", "src/ui/calendar_controller.js", "src/ui/app_shell.js"].map((f) => indexHtml.indexOf(f));
  order.forEach((at, i) => { assertTrue(at !== -1, "script " + i); if (i) assertTrue(at > order[i - 1], "script order " + i); });
  assertTrue(indexHtml.indexOf("src/services/milestones.js") < indexHtml.indexOf("src/services/calendar_month.js"), "milestones first");
});

test("Lịch shell: DatesController prefills the date and stays on Lịch after a save", () => {
  const source = readText("src/ui/dates_controller.js");
  assertTrue(/edit \? edit\.date : \(base\.date \|\| ""\)/.test(source), "date prefill");
  const saved = source.slice(source.indexOf("afterPlanSaved(plan, created) {"));
  const stay = saved.indexOf('this.route.datesTab === "calendar"');
  assertTrue(stay !== -1 && stay < saved.indexOf("selectTab(target)"), "calendar check before selectTab");
});

test("Lịch wiring: applyAuthMode locks and refreshes the calendar, initDates builds it after Hẹn hò", () => {
  const auth = appSource.slice(appSource.indexOf("applyAuthMode() {"), appSource.indexOf("autoGrow(textarea)"));
  assertTrue(auth.indexOf("this.calendar.lock()") !== -1, "lock in the guest branch");
  assertTrue(auth.indexOf("this.calendar.refresh()") > auth.indexOf("this.dates.refresh()"), "refresh after dates");
  const init = appSource.slice(appSource.indexOf("initDates() {"), appSource.indexOf("initPlaces() {"));
  assertTrue(init.indexOf("new CalendarController(") > init.indexOf("new DatesController("), "order");
  assertEqual((init.match(/console\.error\(/g) || []).length, 2, "one logged catch per controller");
});

test("Lịch BUG-01: renderTimeline refreshes the calendar", () => {
  const from = appSource.indexOf("renderTimeline() {");
  const timeline = appSource.slice(from, appSource.indexOf("if (this.memories.length === 0)", from));
  assertTrue(timeline.indexOf("this.calendar.refresh()") !== -1, "renderTimeline refreshes Lịch");
});

test("Lịch BUG-01: the settings save refreshes the calendar", () => {
  const from = appSource.indexOf("this.config.startDate = dateVal");
  assertTrue(from !== -1, "settings handler found");
  const settings = appSource.slice(from, appSource.indexOf('this.showToast("Đã lưu cài đặt")', from));
  assertTrue(settings.indexOf("this.calendar.refresh()") !== -1, "settings save refreshes Lịch");
});

test("special-day sheet markup follows the sheet pattern", () => {
  const start = indexHtml.indexOf('<dialog id="special-day-modal"');
  assertTrue(start !== -1, "sheet exists");
  const sheet = indexHtml.slice(start, indexHtml.indexOf("</dialog>", start));
  assertTrue(sheet.indexOf("sheet__card") !== -1, "sheet__card");
  assertTrue(sheet.indexOf('<form id="special-day-form" novalidate>') !== -1, "novalidate form");
  assertTrue(/<input type="date" id="special-day-date-input"(?![^>]*value=)[^>]*>/.test(sheet), "date input without value");
  assertTrue(/id="special-day-title-input" maxlength="60"/.test(sheet), "title maxlength");
  assertTrue(/id="special-day-note-input" rows="2" maxlength="200"/.test(sheet), "note maxlength");
  assertTrue(/id="close-special-day-modal-btn" aria-label="Đóng"/.test(sheet), "close label");
});

test("special-day home slot and Lịch section sit in the right places", () => {
  assertTrue(indexHtml.indexOf('<div id="special-day-home" class="special-home couple-only" hidden></div>') !== -1, "home slot");
  const home = indexHtml.indexOf('id="special-day-home"');
  assertTrue(home > indexHtml.indexOf('id="date-home-card"') && home < indexHtml.indexOf('id="period-chip"'), "home slot order");
  const panel = indexHtml.indexOf('id="dates-panel-calendar"');
  const section = indexHtml.indexOf('id="special-days"');
  assertTrue(section > panel && section < indexHtml.indexOf('id="cal-status"', panel), "section inside the panel");
});

test("special-day CSS and copy hygiene", () => {
  const css = readText("src/styles/calendar.css");
  const rule = css.match(/\.day-card\s*\{[^}]*\}/);
  assertTrue(Boolean(rule), ".day-card rule");
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)"].forEach((decl) => {
    assertTrue(rule[0].indexOf(decl) !== -1, decl);
  });
  assertEqual(/Xoá|Huỷ/.test(readText("src/ui/calendar_templates.js")), false, "templates spelling");
  assertEqual(/Xoá|Huỷ/.test(indexHtml), false, "index spelling");
});

test("special_days.js is registered in the shell, precache and scripts in order", () => {
  assertTrue(swSource.indexOf('"src/services/special_days.js"') !== -1, "precached");
  const month = indexHtml.indexOf("src/services/calendar_month.js");
  const days = indexHtml.indexOf("src/services/special_days.js");
  assertTrue(month !== -1 && days > month, "loaded after calendar_month.js");
});

test("wishes.css: tokens only, no keyframes, Kẹo Bông card box, bar reset", () => {
  const css = readText("src/styles/wishes.css");
  (css.match(/\{[^}]*\}/g) || []).forEach((body) => {
    assertEqual(/#[0-9a-fA-F]{3,8}\b/.test(body), false, "hex colour in " + body.slice(0, 60));
    assertEqual(/rgba?\(|hsla?\(/.test(body), false, "rgb/hsl in " + body.slice(0, 60));
    assertEqual(/--c-[a-z-]+\s*:/.test(body), false, "colour token defined in " + body.slice(0, 60));
  });
  assertEqual(css.indexOf("@keyframes"), -1);
  const card = css.match(/\.wish-card\s*\{[^}]*\}/)[0];
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)",
    "content-visibility: auto", "contain-intrinsic-size: auto 160px"].forEach((d) => assertTrue(card.includes(d), d));
  const bar = css.match(/\.wish-count__bar, \.wish-summary__bar\s*\{[^}]*\}/)[0];
  assertTrue(bar.includes("appearance: none"), "appearance none");
});

test("wishes shell: #view-wishes sits between #view-be and #view-dates with its parts", () => {
  const be = indexHtml.indexOf('id="view-be"');
  const start = indexHtml.indexOf('<div id="view-wishes" class="app-view" role="region" aria-label="Trang ước mơ chung" hidden>');
  const dates = indexHtml.indexOf('id="view-dates"');
  assertTrue(be !== -1 && start > be && dates > start, "order");
  const view = indexHtml.slice(start, dates);
  ["id=\"wishes-back-btn\"", "id=\"wish-summary\"", "id=\"wish-kind-chips\"", "id=\"wishes-list\""].forEach((s) => assertTrue(view.includes(s), s));
  assertEqual((view.match(/data-wishes-tab="([a-z]+)"/g) || []), ['data-wishes-tab="open"', 'data-wishes-tab="done"']);
});

test("wishes shell: Hẹn hò title row holds the Ước mơ chung button before the segments", () => {
  const view = indexHtml.match(/<div id="view-dates"[\s\S]*?<footer/)[0];
  assertTrue(view.includes('<div class="section-head page dates-head">'), "head");
  assertTrue(view.includes('<h2 class="large-title">Hẹn hò</h2>'), "title");
  const button = view.indexOf('id="open-wishes-btn"');
  assertTrue(button !== -1 && button < view.indexOf("data-dates-tab"), "button before tabs");
  assertEqual(readText("src/styles/dates.css").indexOf(".dates__title"), -1);
});

test("wishes shell: the wish sheet has the expected fields", () => {
  const start = indexHtml.indexOf('<dialog id="wish-modal"');
  const sheet = indexHtml.slice(start, indexHtml.indexOf("</dialog>", start));
  ["sheet__card", '<form id="wish-form" novalidate>', 'id="wish-title-input" maxlength="80"', 'id="wish-note-input" rows="2" maxlength="200"',
    'id="close-wish-modal-btn" aria-label="Đóng"'].forEach((s) => assertTrue(sheet.includes(s), s));
  const target = sheet.match(/<input[^>]*id="wish-target-input"[^>]*>/)[0];
  ['type="number"', 'min="2"', 'max="99"'].forEach((s) => assertTrue(target.includes(s), s));
});

test("wishes shell: app_shell maps wishes to the Hẹn hò tab and the FAB", () => {
  const shell = readText("src/ui/app_shell.js");
  assertTrue(/VIEW_NAMES = \[[^\]]*"wishes"/.test(shell), "VIEW_NAMES");
  assertTrue(shell.includes('view === "wishes" ? "dates" : view'), "tab highlight");
  assertTrue(shell.includes('contains("view-wishes")'), "fab click");
});

test("wishes shell: assets are linked in order and precached", () => {
  const at = (needle) => indexHtml.indexOf(needle);
  assertTrue(at("src/styles/wishes.css") > at("src/styles/calendar.css"), "css after calendar");
  assertTrue(at("src/services/special_days.js") < at("src/services/wishes.js"), "service order");
  assertTrue(at("src/ui/calendar_templates.js") < at("src/ui/wish_templates.js"), "templates order");
  assertTrue(at("src/ui/calendar_controller.js") < at("src/ui/wishes_controller.js"), "controller after calendar");
  assertTrue(at("src/ui/wishes_controller.js") < at("src/ui/app_shell.js"), "controller before shell");
  ["src/styles/wishes.css", "src/services/wishes.js", "src/ui/wish_templates.js", "src/ui/wishes_controller.js"].forEach((f) => {
    assertTrue(swSource.includes('"' + f + '"'), f);
  });
});

test("wishes wiring: constructor, VIEW_NAMES, auth mode, applyView, routes and mergePlaces", () => {
  const start = appSource.indexOf("    this.initDOM();");
  const ctor = appSource.slice(start, appSource.indexOf("this.syncReady = this.initSync();", start));
  assertTrue(ctor.indexOf("this.initWishes()") > ctor.indexOf("this.initDates()"), "after initDates");
  assertTrue(ctor.indexOf("this.initWishes()") < ctor.indexOf("this.initPlaces()"), "before initPlaces");
  assertTrue(/const VIEW_NAMES = \[[^\]]*"wishes"/.test(appSource), "VIEW_NAMES");
  const auth = appSource.slice(appSource.indexOf("applyAuthMode() {"), appSource.indexOf("autoGrow(textarea)"));
  assertTrue(auth.indexOf("this.wishes.lock()") !== -1, "lock");
  assertTrue(auth.indexOf('this.currentView === "wishes"') !== -1, "guest leaves wishes");
  assertTrue(auth.indexOf("this.wishes.refresh()") > auth.indexOf("this.calendar.refresh()"), "refresh after calendar");
  const from = appSource.indexOf("applyView(viewName, updateHistory");
  const view = appSource.slice(from, appSource.indexOf("/** Marks the places filter tab", from));
  const guard = view.split("\n").find((line) => line.indexOf("!this.isAuthenticated") !== -1);
  assertTrue(guard.indexOf('viewName === "wishes"') !== -1, "auth guard");
  ["wishes: this.viewWishes", "this.wishes.show()", "this.wishes.routeState()"].forEach((s) => assertTrue(view.indexOf(s) !== -1, s));
  const places = appSource.slice(appSource.indexOf("initPlaces() {"), appSource.indexOf("placeFormSnapshot() {"));
  assertEqual(places.split("this.wishes.setRoute(").length - 1, 2, "setRoute twice");
  const merge = appSource.slice(appSource.indexOf("mergePlaces("), appSource.indexOf("calculateAllDistancesAndRoutes(false);", appSource.indexOf("mergePlaces(")));
  assertTrue(merge.indexOf("this.wishes.refresh()") !== -1, "mergePlaces refreshes wishes");
});

test("wishes M2: the done sheet, Moment refresh, plan sheet hook and Place menu", () => {
  const done = indexHtml.match(/<dialog id="wish-done-modal"[\s\S]*?<\/dialog>/)[0];
  assertTrue(done.indexOf('class="sheet__card"') !== -1, "has .sheet__card");
  const buttons = done.match(/<button[^>]*>[^<]*<\/button>/g);
  assertEqual(buttons.length, 3);
  assertTrue(buttons[0].indexOf('id="wish-done-ok"') !== -1 && buttons[0].indexOf(">Đã làm được<") !== -1, "ok");
  assertTrue(buttons[1].indexOf('id="wish-done-memory"') !== -1 && buttons[1].indexOf(">Đã làm được và lưu khoảnh khắc<") !== -1, "memory");
  assertTrue(buttons[2].indexOf('id="cancel-wish-done-btn"') !== -1 && buttons[2].indexOf(">Để sau<") !== -1, "later");
  const wishesSource = readText("src/ui/wishes_controller.js");
  assertTrue(/byId\("cancel-wish-done-btn"\)\.addEventListener\("click"/.test(wishesSource), "Để sau closes the sheet");
  const timeline = appSource.slice(appSource.indexOf("renderTimeline() {"), appSource.indexOf("if (this.memories.length === 0)", appSource.indexOf("renderTimeline() {")));
  assertTrue(timeline.indexOf("this.wishes.refresh()") !== -1, "renderTimeline refreshes wishes");
  const datesSource = readText("src/ui/dates_controller.js");
  const sheet = datesSource.slice(datesSource.indexOf("openPlanSheet(opts) {"), datesSource.indexOf("submitPlanForm() {"));
  assertTrue(sheet.indexOf('onSaved: typeof options.onSaved === "function" ? options.onSaved : null') !== -1, "onSaved option");
  const submit = datesSource.slice(datesSource.indexOf("submitPlanForm() {"), datesSource.indexOf("afterPlanSaved(plan, created) {"));
  assertTrue(submit.indexOf("const onSaved = this.planForm.onSaved") !== -1 &&
    submit.indexOf("const onSaved = this.planForm.onSaved") < submit.indexOf('this.byId("date-modal").close()'), "onSaved read before close");
  assertTrue(submit.indexOf("if (onSaved && !editingId) onSaved(result.record)") > submit.indexOf("this.afterPlanSaved("), "onSaved after afterPlanSaved");
  const refresh = datesSource.slice(datesSource.indexOf("    refresh() {"), datesSource.indexOf("    byId(id) {"));
  assertTrue(refresh.indexOf("this.app.wishes.refresh()") !== -1, "plan refresh updates wishes");
  const menu = appSource.slice(appSource.indexOf("openPlaceMenu("), appSource.indexOf("TRÁI TIM BAY"));
  const wishAt = menu.indexOf("Thêm vào ước mơ");
  assertTrue(wishAt > menu.indexOf("Lên kế hoạch hẹn ở đây") && wishAt < menu.indexOf('label: "Xóa"'), "menu order");
  assertTrue(menu.indexOf("wishPrefillFromPlace(place)") !== -1, "prefill from the Place");
  const submitWish = wishesSource.slice(wishesSource.indexOf("submitWishForm() {"), wishesSource.indexOf("revealSaved(record) {"));
  assertTrue(submitWish.indexOf('label: "Xem"') !== -1 && submitWish.indexOf('switchView("wishes")') !== -1, "Xem action");
});

test("questions.css: tokens only, no keyframes or transitions, Kẹo Bông card box", () => {
  const css = readText("src/styles/questions.css");
  (css.match(/\{[^}]*\}/g) || []).forEach((body) => {
    assertEqual(/#[0-9a-fA-F]{3,8}\b/.test(body), false, "hex colour in " + body.slice(0, 60));
    assertEqual(/rgba?\(|hsla?\(/.test(body), false, "rgb/hsl in " + body.slice(0, 60));
    assertEqual(/--c-[a-z-]+\s*:/.test(body), false, "colour token defined in " + body.slice(0, 60));
  });
  assertEqual(css.indexOf("@keyframes"), -1);
  assertEqual(css.indexOf("transition"), -1);
  const card = css.match(/\.q-card\s*\{[^}]*\}/)[0];
  ["border: 1.5px solid var(--c-card-edge)", "border-radius: var(--r-lg)", "background: var(--c-surface)", "box-shadow: var(--e-card)"]
    .forEach((decl) => assertTrue(card.indexOf(decl) !== -1, decl));
});

test("questions shell: #view-questions sits between #view-be and #view-wishes with its parts", () => {
  const be = indexHtml.indexOf('id="view-be"');
  const start = indexHtml.indexOf('<div id="view-questions" class="app-view" role="region" aria-label="Trang hỏi nhau" hidden>');
  const wishes = indexHtml.indexOf('id="view-wishes"');
  assertTrue(be !== -1 && start > be && wishes > start, "order");
  const view = indexHtml.slice(start, wishes);
  ["id=\"questions-back-btn\"", "id=\"questions-me\"", "id=\"questions-panel-today\"", "id=\"questions-panel-history\""]
    .forEach((s) => assertTrue(view.includes(s), s));
  const tabs = view.match(/data-questions-tab="([a-z]+)"/g) || [];
  assertEqual([tabs[0], tabs[tabs.length - 1]], ['data-questions-tab="today"', 'data-questions-tab="history"']);
});

test("questions shell: Hẹn hò title row holds both buttons before the segments", () => {
  const view = indexHtml.match(/<div id="view-dates"[\s\S]*?<footer/)[0];
  const links = view.indexOf('<div class="dates-head__links">');
  const wishes = view.indexOf('id="open-wishes-btn"');
  const questions = view.indexOf('id="open-questions-btn"');
  const firstTab = view.indexOf("data-dates-tab");
  assertTrue(links !== -1 && wishes > links && questions > wishes && firstTab > questions, "order");
  assertTrue(/id="open-questions-btn"[^>]*>(?:(?!<\/button>)[\s\S])*Hỏi nhau<\/button>/.test(view), "button text");
});

test("questions shell: app_shell keeps the Hẹn hò tab, hides the FAB and knows the view", () => {
  const shell = readText("src/ui/app_shell.js");
  assertTrue(/VIEW_NAMES = \[[^\]]*"questions"/.test(shell), "VIEW_NAMES");
  assertTrue(shell.includes('view === "questions" ? "dates" : tabView'), "tab highlight");
  assertTrue(shell.includes('fab.hidden = view === "be" || view === "questions"'), "no FAB");
});

test("questions shell: stylesheet, scripts and precache are registered in order", () => {
  assertTrue(indexHtml.indexOf("src/styles/questions.css") > indexHtml.indexOf("src/styles/wishes.css"), "css after wishes.css");
  const at = (name) => indexHtml.indexOf(name);
  const chain = [["src/services/wishes.js", "src/services/question_seed.js"], ["src/services/question_seed.js", "src/services/couple_questions.js"],
    ["src/services/calendar_month.js", "src/services/couple_questions.js"], ["src/ui/wish_templates.js", "src/ui/question_templates.js"],
    ["src/ui/wishes_controller.js", "src/ui/questions_controller.js"], ["src/ui/questions_controller.js", "src/ui/app_shell.js"]];
  chain.forEach((pair) => assertTrue(at(pair[0]) !== -1 && at(pair[0]) < at(pair[1]), pair.join(" < ")));
  ["src/styles/questions.css", "src/services/question_seed.js", "src/services/couple_questions.js", "src/ui/question_templates.js",
    "src/ui/questions_controller.js"].forEach((file) => assertTrue(swSource.indexOf('"' + file + '"') !== -1, file + " precached"));
});

test("questions wiring: constructor, VIEW_NAMES, auth mode, applyView, routes and settings", () => {
  const start = appSource.indexOf("    this.initDOM();");
  const ctor = appSource.slice(start, appSource.indexOf("this.syncReady = this.initSync();", start));
  assertTrue(ctor.indexOf("this.initQuestions()") > ctor.indexOf("this.initWishes()"), "after initWishes");
  assertTrue(ctor.indexOf("this.initQuestions()") < ctor.indexOf("this.initPlaces()"), "before initPlaces");
  assertTrue(/const VIEW_NAMES = \[[^\]]*"questions"/.test(appSource), "VIEW_NAMES");
  const auth = appSource.slice(appSource.indexOf("applyAuthMode() {"), appSource.indexOf("autoGrow(textarea)"));
  assertTrue(auth.indexOf("this.questions.lock()") !== -1, "lock");
  assertTrue(auth.indexOf('this.currentView === "questions"') !== -1, "guest leaves questions");
  assertTrue(auth.indexOf("this.questions.refresh()") > auth.indexOf("this.wishes.refresh()"), "refresh after wishes");
  const from = appSource.indexOf("applyView(viewName, updateHistory");
  const view = appSource.slice(from, appSource.indexOf("/** Marks the places filter tab", from));
  const guard = view.split("\n").find((line) => line.indexOf("!this.isAuthenticated") !== -1);
  assertTrue(guard.indexOf('viewName === "questions"') !== -1, "auth guard");
  ["questions: this.viewQuestions", "this.questions.show()", "this.questions.routeState()"].forEach((s) => assertTrue(view.indexOf(s) !== -1, s));
  const places = appSource.slice(appSource.indexOf("initPlaces() {"), appSource.indexOf("placeFormSnapshot() {"));
  assertEqual(places.split("this.questions.setRoute(").length - 1, 2, "setRoute twice");
  const settingsFrom = appSource.indexOf("this.config.startDate = dateVal");
  const settings = appSource.slice(settingsFrom, appSource.indexOf('this.showToast("Đã lưu cài đặt")', settingsFrom));
  assertTrue(settings.indexOf("this.questions.refresh()") !== -1, "settings save refreshes Hỏi nhau");
  assertTrue(appSource.indexOf("initQuestions() {") < appSource.indexOf("initWishes() {"), "initQuestions above initWishes");
});

test("questions.css: the either-or option is a 56px control with the control border", () => {
  const css = readText("src/styles/questions.css");
  const rule = css.match(/\.q-pick__option\s*\{[^}]*\}/);
  assertTrue(rule !== null, ".q-pick__option rule");
  assertTrue(rule[0].includes("min-height: 56px"), "min-height");
  assertTrue(rule[0].includes("border: 1.5px solid var(--c-control)"), "border");
});

test("questions shell: three tabs in order and the games panel sits between the others", () => {
  const start = indexHtml.indexOf('<div id="view-questions"');
  const view = indexHtml.slice(start, indexHtml.indexOf('id="view-wishes"', start));
  const tabs = (view.match(/data-questions-tab="([a-z]+)"/g) || []).map((t) => t.replace(/data-questions-tab="|"/g, ""));
  assertEqual(tabs, ["today", "games", "history"]);
  const today = view.indexOf('id="questions-panel-today"');
  const games = view.indexOf('id="questions-panel-games"');
  const history = view.indexOf('id="questions-panel-history"');
  assertTrue(today !== -1 && games > today && history > games, "panel order");
});

test("questions home slot sits after the special-day slot and before the period chip", () => {
  assertTrue(indexHtml.indexOf('<div id="question-home" class="question-home couple-only" hidden></div>') !== -1, "slot markup");
  const slot = indexHtml.indexOf('id="question-home"');
  assertTrue(slot > indexHtml.indexOf('id="special-day-home"') && slot < indexHtml.indexOf('id="period-chip"'), "slot order");
});
