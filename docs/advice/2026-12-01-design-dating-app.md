# Kim & Thư — UI Design Spec: "Hẹn hò" (ideas bank + date planner)

**Status:** design spec only. No source file was changed.
**Input for:** `/planner`, which turns this spec into code tasks.
**Scope (binding, from `docs/advice/2026-12-01-dating-app.md`):** Roadmap item 1 only: a date-ideas bank and a date planner, with the "done → save as Moment" flow and the home card for the next date (R11). Calendar, bucket list, games and recap are later jobs and are not designed here.
**Style source:** `src/styles/tokens.css`, `docs/advice/2026-11-15-design-keo-bong.md` ("Kẹo Bông"), `docs/advice/2026-11-19-design-card-boxes.md` ("Polaroid mềm" card boxes). This spec adds **no new colour token and no new typeface**.

---

## 0. Grounding

**Product.** A private PWA for one couple (Kim and Thư): love counter, Moments, Places, Bé (period care). Guests can read Moments and Places only.

**Audience and device.** Two people, each on their own iPhone (Safari or home-screen PWA), several times a week, often offline. Vietnamese UI, light theme most common, dark designed.

**Primary job of the new area.** Decide what to do together (ideas), put it on a day (plan), do it, and keep the memory (done → Moment).

**Stack as found (reuse, do not replace).** Vanilla JS SPA, plain CSS per feature in `src/styles/` (new file suggested: `dates.css`), HTML strings from `src/ui/templates.js`, native `<dialog class="sheet">` sheets (`src/ui/app_shell.js` handles overlay stack, grabber, `beforeClose` veto), `actionMenu.open({anchor, items:[{label, icon?, danger?, onSelect}]})` (`src/ui/action_menu.js:4`), inline SVG icons from `src/ui/icons.js`, hash routes from `src/ui/route.js`, formatters in `src/utils/vi_format.js` (24 h time, `dd/MM/yyyy`, no ICU).

**Facts I checked that shape this design**

| Fact | Where | Consequence |
|---|---|---|
| Tab bar has 3 tabs; `Bé` carries `couple-only`; a guest opening `be` gets the unlock sheet and falls back to Moments | `index.html:485-488`, `app.js:2024-2027` | "Hẹn hò" becomes a 4th tab with the same couple-only behaviour. |
| The tab bar is max 420 px wide, tabs are `flex: 1`, label 12 px / 600 | `src/styles/shell.css:65-104` | 4 tabs are tight below 390 px; see 3.1. |
| FAB label and action change per view (`Thêm địa điểm` / `Thêm khoảnh khắc`), hidden on Bé | `src/ui/app_shell.js:44-50` | The FAB gets a third and fourth meaning on Hẹn hò. |
| Places "Đã đi" opens `#mark-visited-modal` with 3 buttons (`Đã đến`, `Đã đến và lưu khoảnh khắc`, `Để sau`) | `index.html:255-265` | The "date done" sheet copies that pattern word for word. |
| A sheet's `[id^="cancel-"]` element is clicked when the sheet closes | `src/ui/app_shell.js:130-131` | Name the "Để sau" button `cancel-...` as Places does. |
| Existing delete label is "Xóa" (not "Xoá" as Kẹo Bông wrote) | `app.js:1374,1389-1391,1540-1542,2768`; `src/ui/app_shell.js:274` | New screens use **"Xóa"** and **"Hủy"** (same spelling as the code). |
| A test counts 3 buttons in the tab bar and asserts the heart path | `tests/unit/ui/test_static_assets.js:289-293, 470-480` | The planner must update the count to 4; the heart path assertion stays valid. |
| CSP: `script-src 'self'`, `style-src 'self' 'unsafe-inline' fonts` | `index.html:6` | No inline script or handler; new markup still uses classes, not `style=`, for consistency. |

### Directions considered

The advisor brief states the scope is confirmed and no questions are needed, and the owner is away until 10:00 on 2/12/2026, so no question round was run (see Assumption A1). Both directions below keep the Kẹo Bông / card-box language; they differ in the layout of the new area.

| | **A. "Vé hẹn"** (recommended, built in this spec) | **B. "Sổ tay hẹn"** |
|---|---|---|
| Mood | sweet, tidy, tactile | calm, handwritten, editorial |
| Palette | blush page, white card boxes, one pink; the next date gets a solid pink date-stub | same palette; pink only on buttons |
| Type | Nunito 800 for the big day number and titles, Be Vietnam Pro body, Caveat only for idea notes (the couple's voice) | Caveat more widely, for titles |
| Layout | New tab "Hẹn hò" with three segments (Sắp tới / Ý tưởng / Đã qua). Plans are box cards with a date stub on the left (like a ticket). Ideas are box cards with tags. | One long page: next date on top, ideas as horizontal carousels below |
| Why / why not | Reuses Places' segmented + chips + box pattern, so little new CSS and every screen already feels familiar. The stub is the one bold element. | Carousels need horizontal-scroll handling and hide content; Caveat on titles breaks the Kẹo Bông rule that Caveat is only the couple's voice. |

**Recommendation: A.**

---

## 1. Design principles for this area

1. **The date is the hero.** On Sắp tới the bold element is the **date stub**: weekday, a big day number, month. The next upcoming date's stub is solid pink; every other stub is quiet.
2. **Same box everywhere.** Every plan and every idea is one white card box: 1.5 px `--c-card-edge`, `--e-card`, `--r-lg`, as `.place` in `src/styles/places.css:19-29`. Nothing of the item sits outside its box.
3. **One motion moment.** The existing heart burst, fired when a plan is saved and when a date is marked done. The random-idea reveal is a plain 220 ms fade/scale, not a second show.
4. **Words, not colour.** Status is always icon + word (Đã xong ✓, Đã hủy ⊗, Chưa đánh dấu ⚠).
5. **Hearts stay rare.** The heart icon is not reused for "favourite" (Kẹo Bông limits hearts to four places); favourites use a **star**.
6. **Works with no network, says so honestly.** Everything saves locally first; unsynced items carry the existing "Chưa đồng bộ" mark.

Avoid: emoji as icons, all-caps labels, gradients on surfaces, identical filler cards (the next date is visibly different), centred text except in empty states and the random-result sheet.

---

## 2. Tokens

**No new tokens.** Use `src/styles/tokens.css` as it is, light and dark. The table says which role each existing token plays in this area. Contrast figures are those already computed in the Kẹo Bông and card-box specs for the same pairs.

| Use | Token | Pair and contrast (light / dark) |
|---|---|---|
| Page, cards | `--c-bg`, `--c-surface`, `--c-card-edge`, `--e-card` | as `.place` |
| Next-date stub fill, text | `--c-primary` / `--c-on-primary` | 5.0 / 7.6 |
| Other upcoming stub | `--c-primary-soft` / `--c-primary-strong` | 5.6 / 7.9 |
| Past stub (done, cancelled) | `--c-sunken` / `--c-muted` | 5.1 / 6.9 |
| Relative-day pill, tags, category tag | `--c-primary-soft` / `--c-primary-strong` | 5.6 / 7.9 |
| Own-idea tag "Của hai đứa" | `--c-primary-soft` / `--c-primary-strong` | 5.6 / 7.9 |
| Budget and neutral tags | `--c-sunken` / `--c-muted` | 5.1 / 6.9 |
| Done status | `--c-success` | 5.0 on surface / 8.6 |
| Not-marked-yet status, offline, unsynced | `--c-warn` | 5.2 on surface / 9.0 |
| Cancelled status | `--c-muted` with ⊗ icon and the word | 5.9 / 7.7 |
| Delete, field error | `--c-danger` | 6.6 / 7.2 |
| Floating hearts, empty-state art | `--c-accent` (decoration only) | n/a |

**Type** (existing scale): page and sheet titles `--t-display` / `--t-title`; card titles `--t-headline` (Nunito 700, clamp 2); meta lines `--t-meta` (Be Vietnam 500); idea notes `.hand` (Caveat, clamp 2, `--c-text`); date-stub day number Nunito 800 at `1.75rem` (28 px)/1, tabular numbers; stub weekday and month `--t-meta` 600. Sentence case everywhere.

**Spacing, radius, motion:** the existing 4/8 scale. Plan card padding `--s-3`; idea card padding `--s-4`; gap between cards `--s-4` (as Places); gap between month label and card `--s-3`. Stub width 64 px, radius `calc(var(--r-lg) - var(--s-3))`. Motion tokens `--m-fast`, `--m-base`, `--ease-out` only.

---

## 3. Layout and navigation

### 3.1 Tab bar: "Hẹn hò" as the 4th tab

- Order (couple): **Khoảnh khắc · Nơi muốn đến · Hẹn hò · Bé**. Guests: Khoảnh khắc · Nơi muốn đến (the new tab has `couple-only`, like Bé; advisor assumption "planned dates are couple data").
- Icon `calendar` (new glyph, see 6). Label **"Hẹn hò"**. The active tab keeps the existing pill + filled icon rule. A filled calendar would hide its inner strokes, so the inner strokes (header line, rings) use the pill colour `--c-primary-soft` when active.
- **Width problem and decision.** At 320 px the four tabs get ≈ 68 px each; "Nơi muốn đến" at 12 px is ≈ 76 px and would clip. Rules:
  - width ≥ 390 px: labels as today (12 px / 600).
  - width < 390 px: tab bar padding `--s-1`, gap 2 px, label 11 px / 600, `white-space: nowrap`, and the Places tab shows the short visible label **"Nơi đến"** (second `<span class="tab__label--short">`; the button keeps `aria-label="Nơi muốn đến"`, so its accessible name never changes). The page title on the Places screen stays "Nơi muốn đến".
  - Labels are always shown (state is never icon-only), never truncated with an ellipsis (Acceptance check UI-2).
- `--bottom-nav-height` and all bottom padding stay as they are; the bar height does not change.

### 3.2 Routes

Extend `parseRoute/buildHash` (pure; tests exist) with a `dates` view and a `datesTab` field.

| Hash | Screen |
|---|---|
| `#dates` | Hẹn hò, segment **Sắp tới** (default) |
| `#dates/ideas` | segment **Ý tưởng** |
| `#dates/ideas/<category>` | Ý tưởng filtered; `<category>` is one of `an-uong`, `ngoai-troi`, `o-nha`, `sang-tao`, `dac-biet`, `yeu-thich` (Should-have; an unknown value means all) |
| `#dates/past` | segment **Đã qua** |
| anything else under `#dates/` | Sắp tới |

- Budget filter and the open plan detail are not in the URL (assumption A5).
- A guest on any `#dates…` hash sees the unlock sheet and then Moments (same as `#be`, `app.js:2024-2027`).
- Back closes the top sheet first (existing overlay stack), then steps through segments (each segment change pushes history, as Places filter does).

### 3.3 Grid and header

Same single column as Places (`.page`, max 560 px, `--gutter`). The header does not change. At ≥ 768 px nothing is rearranged; the column stays 560 px wide and centred (content is lists, not a grid).

### 3.4 FAB (couple only)

| Segment | `aria-label` | Action |
|---|---|---|
| Sắp tới, Đã qua | "Lên kế hoạch hẹn" | open the plan sheet (blank) |
| Ý tưởng | "Thêm ý tưởng" | open the idea sheet (blank) |

Position, size and compact-on-scroll behaviour unchanged. Hidden on Bé only. Views with the FAB keep the extra 68 px bottom padding (`src/styles/shell.css:144`).

### 3.5 Other entry points

1. **Home card** "Buổi hẹn sắp tới" on Moments (4.11).
2. **Place card `⋯` menu** gets a third item **"Lên kế hoạch hẹn ở đây"** (couple only, icon `calendar`), after Sửa and before Xóa. It opens the plan sheet with that place selected and the title prefilled "Hẹn ở <tên nơi>". No new button on the crowded place card.
3. **Ideas → plan** from the card button and from the random-result sheet.

---

## 4. Screens

### 4.1 Hẹn hò shell (all three segments)

**Purpose:** one home for deciding, planning and remembering dates. **Primary action:** depends on the segment (see each). The title and segmented control are shared.

```
┌─────────────────────────────────────┐
│ Hẹn hò                              │  large-title
│ [ Sắp tới 2 | Ý tưởng | Đã qua 5 ]  │  segmented--full (role=tablist)
│  …segment content…                  │
│                               (+)   │  FAB
│  ╭───────────────────────────────╮  │
│  │ ♥ Kh.khắc  ⌖ Nơi  ▦ Hẹn hò  ◌ Bé│ │  4 tabs
│  ╰───────────────────────────────╯  │
└─────────────────────────────────────┘
```

- The segmented control reuses `.segmented--full` and its roving-tabindex arrow-key behaviour (`app_shell.js:184-209`). Counts after "Sắp tới" and "Đã qua" (tabular, `--c-muted`, as Places); no count after "Ý tưởng" (the number is large and constant).
- View container: `<div id="view-dates" class="app-view" role="region" aria-label="Trang hẹn hò" hidden>`. Body class `view-dates` (add to `VIEW_NAMES`).
- Switching segment keeps the scroll position per segment and does not re-run the page entry animation.

### 4.2 Sắp tới (upcoming plans)

**Purpose:** see what is coming and get ready. **Primary action:** open a plan; mark it done; plan a new one (FAB).

```
┌─────────────────────────────────────┐
│ Hẹn hò                              │
│ [ Sắp tới 2 | Ý tưởng | Đã qua 5 ]  │
│ ⚠ 1 buổi hẹn chưa đánh dấu · Xem ›  │  only when overdue plans exist
│ Tháng 12, 2026                      │  month label (sticky, existing)
│ ╭─────────────────────────────────╮ │  NEXT date: solid pink stub
│ │ ╭──────╮ Picnic hoàng hôn       │ │
│ │ │  T7  │ ◷ 17:30 · ⌖ Công viên…  │ │
│ │ │  14  │ [Ngày mai]  ✓ 2/4 đã     │ │
│ │ │ Th 12│            chuẩn bị     │ │
│ │ ╰──────╯                          │ │
│ │ (✓ Đã xong)                    ⋯ │ │
│ ╰─────────────────────────────────╯ │
│              16px gap               │
│ ╭─────────────────────────────────╮ │  later date: soft stub
│ │ ╭──────╮ Xem phim ở nhà          │ │
│ │ │  CN  │ ◷ 20:00                 │ │
│ │ │  22  │ [Còn 20 ngày]           │ │
│ │ │ Th 12│                          │ │
│ │ ╰──────╯                          │ │
│ │ (✓ Đã xong)                    ⋯ │ │
│ ╰─────────────────────────────────╯ │
└─────────────────────────────────────┘
```

**Plan card (`.date-card`)** — anatomy:

- Box: `--c-surface`, 1.5 px `--c-card-edge`, `--e-card`, `--r-lg`, padding `--s-3`. Structure: `<article class="date-card" data-id>` containing one `<button class="date-card__open">` (stub + text) and, below it, an actions row. The actions are **outside** the open button (no nested buttons).
- **Stub** (left, 64 px wide, stretches to the text height, min 80 px): weekday short (`T2`…`T7`, `CN`) in `--t-meta` 600; day number Nunito 800 28 px; month `Th 12` in `--t-meta` 600. Fill: solid `--c-primary` with `--c-on-primary` text for the **first** upcoming plan only; `--c-primary-soft` with `--c-primary-strong` for the rest.
- **Text block** (right): title `--t-headline` clamp 2 · meta line 1 (one line, ellipsis): `◷ 17:30` (icon `clock`) then ` · ⌖ <place name>` (icon `pin`) when a place is linked; if there is no time, the clock part is omitted (no "Chưa chọn giờ") · status line: relative-day pill, then the checklist progress `✓ 2/4 đã chuẩn bị` (icon `check`, `--t-meta`, only when the checklist has items), then "Chưa đồng bộ" with the cloud icon when pending. The status line wraps on narrow cards.
- **Relative-day pill:** "Hôm nay", "Ngày mai", "Còn N ngày" for 2 ≤ N ≤ 30; none beyond 30 days (the stub already shows the date). Computed from local dates (`src/utils/local_date.js`), never from UTC.
- **Actions row** (couple only; all of Hẹn hò is couple only): soft button **"Đã xong"** (icon `check`, 40 px tall with a 44 px hit area, like `.place__actions .btn`) and `⋯` icon button on the right (`aria-label="Thêm thao tác"`) opening the action menu: **Sửa · Hủy buổi hẹn · Xóa** (Xóa is danger, trash icon).
- Pressed: whole box scales to `.98` for `--m-fast` (same rule as the Moments box; `.date-card:has(.date-card__open:active)`); the inner button does not scale on its own. Reduced motion: no scale, the border turns `--c-primary`. Focus: 2 px `--c-focus` ring with 2 px offset on the box (`:has(:focus-visible)`) and on each button.

**Grouping and order.** Month labels (`.month-label`, sticky, existing) group plans by month; soonest first. Only plans with `status = planned` and a day that is today or later appear here.

**Overdue notice.** If any plan has `status = planned` and a day before today, a single line sits above the first month label: `⚠ N buổi hẹn chưa đánh dấu · Xem ›` (icon `alert` in `--c-warn`, text `--c-text`, the whole row is a 44 px button that switches to **Đã qua**).

| State | Design |
|---|---|
| Loading | 3 skeleton boxes, same box, 104 px tall, a 64 px stub block and two bars, `--c-sunken` pulse |
| Empty | outline `calendar` art (64 px, `--c-accent`, `aria-hidden`), `t-headline` "Chưa có buổi hẹn nào", text "Chọn một ý tưởng rồi lên kế hoạch cho buổi hẹn tới của hai đứa.", primary button "Lên kế hoạch" and text button "Xem ý tưởng" (goes to Ý tưởng) |
| Error (local storage unreadable) | "Không tải được buổi hẹn. Thử lại nhé." + secondary "Thử lại" |
| Offline | the existing banner; nothing is disabled, everything is local |
| Not synced | status line "Chưa đồng bộ" with the cloud icon on the card |
| Linked place deleted | the place part shows the stored place name in `--c-muted` (if the plan kept one); nothing breaks; if no name, the place part is omitted |
| Many items | no pagination; cards use `content-visibility: auto` with `contain-intrinsic-size: auto 160px` |

### 4.3 Ý tưởng (ideas bank)

**Purpose:** find something to do. **Primary action:** "Bốc ý tưởng" (random) and "Lên kế hoạch" on a card.

```
┌─────────────────────────────────────┐
│ Hẹn hò                              │
│ [ Sắp tới 2 | Ý tưởng | Đã qua 5 ]  │
│ (Tất cả)(Ăn uống)(Ngoài trời)(Ở…→   │  chips, scroll sideways
│ Chi phí (Mọi mức)(Tiết kiệm)(Vừa…→  │  chips, scroll sideways
│ ┌─────────────────────────────────┐ │
│ │    ⇄  Bốc ý tưởng               │ │  primary, lg, block
│ └─────────────────────────────────┘ │
│ 36 ý tưởng                          │  t-meta muted, aria-live=polite
│ ╭─────────────────────────────────╮ │
│ │ Picnic hoàng hôn ở công viên  ☆ │ │  title + star toggle
│ │ “Mang đệm, trái cây và nước,    │ │  hand, clamp 2
│ │  ngồi đến khi lên đèn.”         │ │
│ │ (Ngoài trời) (¢ Tiết kiệm)      │ │  tags
│ │ (▦ Lên kế hoạch)            ⋯   │ │
│ ╰─────────────────────────────────╯ │
└─────────────────────────────────────┘
```

**Filters**

- Category chips (single choice, `aria-pressed`): **Tất cả · Ăn uống · Ngoài trời · Ở nhà · Sáng tạo · Dịp đặc biệt · Yêu thích** (star icon on the last). Chip style as Places chips.
- Budget chips (single choice) in a second row with the visible muted label "Chi phí" at its start: **Mọi mức · Tiết kiệm · Vừa phải · Thoải mái**. The group has `role="group" aria-label="Chi phí"`.
- Meanings (shown as helper text in the idea sheet): Tiết kiệm = dưới 200 nghìn cho hai đứa; Vừa phải = 200–600 nghìn; Thoải mái = trên 600 nghìn.
- The category filter is also the filter for the random picker (so is the budget filter). Hidden seed ideas are never picked.
- Count line: "<n> ý tưởng" (n = matches). When 0 matches it is replaced by the empty state.

**Idea card (`.idea-card`)**

- Box as in 4.2, padding `--s-4`, `--s-2` gap between lines.
- Head: title `--t-headline` clamp 2 on the left; **star toggle** on the right: `icon-btn` 44 px, `aria-pressed`, `aria-label` "Yêu thích" (the pressed state is announced), icon `star` outline when off and filled `--c-primary` when on (shape change, not colour alone).
- Note (optional): `.hand`, `--c-text`, clamp 2, wrapped in “ ”. Hidden when empty.
- Tags row (wraps): category tag (`--c-primary-soft`), budget tag with `coin` icon (`--c-sunken`) when set, place tag with `pin` icon and the place name when linked (omitted if the place was deleted), and **"Của hai đứa"** (`--c-primary-soft`) on ideas the couple created. Tags are 24 px tall text, not buttons.
- Actions: soft button **"Lên kế hoạch"** (icon `calendar`) and `⋯` (`aria-label="Thêm thao tác"`). The `⋯` menu:
  - own idea: **Sửa · Xóa** (Xóa danger, with undo toast)
  - built-in idea: **Sao chép để sửa · Ẩn**
- Status line "Chưa đồng bộ" (cloud icon, `--c-warn`) on own ideas that are pending. Built-in ideas are never pending.
- Order: favourites first, then own ideas (newest first), then built-in ideas in seed order. Stable between renders.
- **Hidden built-in ideas:** at the end of the list a text button "Đã ẩn N ý tưởng · Xem" (shown only when N > 0) expands a section "Đã ẩn" in which each card shows a secondary button **"Hiện lại"** instead of "Lên kế hoạch". Hiding shows the toast "Đã ẩn ý tưởng · Hoàn tác".

| State | Design |
|---|---|
| Loading | 4 skeleton boxes, 128 px tall |
| Empty filter | art `calendar`, "Chưa có ý tưởng nào ở đây", text "Đổi nhóm hoặc chi phí, hoặc thêm ý tưởng của hai đứa.", buttons "Xem tất cả" (resets filters) and "Thêm ý tưởng" |
| Empty "Yêu thích" | "Chưa có ý tưởng yêu thích", text "Bấm ngôi sao trên một ý tưởng để giữ nó ở đây." |
| All built-in ideas hidden and no own ideas | "Hai đứa đã ẩn hết ý tưởng có sẵn", button "Hiện lại tất cả" (restores every hidden idea) |
| Error | "Không tải được ý tưởng. Thử lại nhé." + "Thử lại" |
| Random: nothing matches | no sheet opens; the count line area shows `role="status"` text "Không có ý tưởng nào hợp bộ lọc. Đổi nhóm hoặc chi phí nhé." |

### 4.4 Đã qua (past plans)

**Purpose:** look back; finish what was left open. **Primary action:** open a plan; "Xem khoảnh khắc" on a done plan.

- Same card as 4.2, grouped by month, **latest first**. Stub: `--c-sunken` with `--c-muted` text (never the pink stub).
- Contents: plans with `status = done`, `status = cancelled`, and plans with `status = planned` whose day is before today ("overdue").
- Status line by state:
  - done: `✓ Đã xong` (`--c-success`, icon `check`) and, when a Moment is linked, a text button `Xem khoảnh khắc ›` (same as Places `place__memory`). When done without a linked Moment, a text button **"Lưu thành khoảnh khắc"** (same prefill as 4.9).
  - cancelled: `⊗ Đã hủy` (`--c-muted`, icon `x-circle`).
  - overdue: `⚠ Chưa đánh dấu` (`--c-warn`, icon `alert`) and an actions row with soft **"Đã xong"** and text **"Hủy buổi hẹn"** and `⋯`. Overdue cards appear at the top of the first month group they belong to by date order (no special section), so order is always "latest first".
- `⋯` menu: done → **Sửa · Mở lại · Xóa**; cancelled → **Sửa · Mở lại · Xóa**; overdue → **Sửa · Xóa**. "Mở lại" sets the plan back to planned (if its day is in the past it stays overdue; the toast says so, see 7).

| State | Design |
|---|---|
| Loading | 3 skeleton boxes |
| Empty | art `calendar`, "Chưa có buổi hẹn nào đã qua", text "Khi hai đứa đánh dấu xong một buổi hẹn, nó sẽ nằm ở đây." |
| Error | as 4.2 |

### 4.5 Idea sheet (`#idea-modal`, add / edit)

Regular `.sheet` (like `#place-modal`). Title "Ý tưởng mới" / "Sửa ý tưởng". Primary button "Lưu ý tưởng".

```
┌─────────────────────────────────────┐
│              ▁▁▁                    │
│ Ý tưởng mới                     ✕   │
│ Tên ý tưởng                         │
│ [                                 ] │
│ Nhóm                                │
│ [ Ăn uống                       ▾ ] │  select
│ Chi phí                             │
│ [ Chưa ghi                      ▾ ] │  select: Chưa ghi / Tiết kiệm / Vừa phải / Thoải mái
│ dưới 200 nghìn · 200–600 nghìn · …  │  helper, t-meta muted
│ Ghi chú (không bắt buộc)            │
│ [                                 ] │  textarea, 3 rows
│ Địa điểm (không bắt buộc)           │
│ [ Chưa chọn                     ▾ ] │  select of Places
│ (        Lưu ý tưởng              ) │
└─────────────────────────────────────┘
```

- Fields: `Tên ý tưởng` text, `enterkeyhint="next"`, `autocapitalize="sentences"`, `maxlength="80"`, required. `Nhóm` select, required, default is the current category filter or Ăn uống. `Chi phí` select, default "Chưa ghi". `Ghi chú` textarea `maxlength="200"`, `enterkeyhint="done"`. `Địa điểm` select listing Places (unvisited first, then visited) with "Chưa chọn" first.
- Validation: empty name → under the field, `--c-danger`, alert icon: "Nhập tên ý tưởng để lưu." Input is never cleared on error.
- Save: spinner and "Đang lưu…" while saving; toast "Đã lưu ý tưởng"; offline toast "Đã lưu trên máy, sẽ đồng bộ khi có mạng." Closing with edited fields asks "Bỏ nội dung đang nhập?" / "Bỏ" / "Viết tiếp".
- "Sao chép để sửa" on a built-in idea opens this sheet in add mode, fields prefilled from the built-in idea, title "Ý tưởng mới"; saving creates an own idea and leaves the built-in one untouched.

### 4.6 Random pick sheet (`#idea-pick-modal`)

`.sheet.sheet--confirm`, centred content (one of the allowed centred places).

```
┌─────────────────────────────────────┐
│              ▁▁▁                    │
│              (⇄)                    │  56px primary-soft circle, icon shuffle
│     Hôm nay hai đứa thử nhé         │  t-meta muted
│   Picnic hoàng hôn ở công viên      │  t-title
│     Ngoài trời · Tiết kiệm          │  t-meta muted
│  “Mang đệm, trái cây và nước, …”    │  hand
│ ┌─────────────────────────────────┐ │
│ │      Lên kế hoạch buổi hẹn      │ │  primary, block
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │        ⇄  Bốc lại               │ │  secondary, block
│ └─────────────────────────────────┘ │
│              Để sau                 │  text button, id cancel-idea-pick
└─────────────────────────────────────┘
```

- Opens with a 220 ms fade and scale from `.96` on the idea block only (`--ease-out`). Reduced motion: no animation, the text just appears.
- Focus moves to the title (`tabindex="-1"`) when the sheet opens and each time "Bốc lại" changes the idea; the result is also announced through a visually hidden `role="status"` line ("Ý tưởng: <tên>"). Focus returns to the "Bốc ý tưởng" button on close.
- "Bốc lại" respects the same filters and avoids the last ideas shown (logic is in the service). If only one idea matches, "Bốc lại" is disabled and the line "Chỉ có một ý tưởng hợp bộ lọc." appears under the buttons (a disabled button always has this stated reason).
- "Lên kế hoạch buổi hẹn" closes this sheet and opens the plan sheet (4.7) prefilled from the idea.

### 4.7 Plan sheet (`#date-modal`, create / edit)

`.sheet.sheet--full` (like `#memory-modal`) because it is long and the keyboard is open. Title "Lên kế hoạch hẹn" (create) / "Sửa buổi hẹn" (edit). Primary button "Lưu buổi hẹn", sticky at the bottom of the sheet.

```
┌─────────────────────────────────────┐
│              ▁▁▁                    │
│ Lên kế hoạch hẹn                ✕   │
│ Từ ý tưởng: Picnic hoàng hôn…       │  only when created from an idea
│ Tên buổi hẹn                        │
│ [                                 ] │
│ Ngày                    Giờ         │
│ [ 14/12/2026   ]  [ 17:30       ]   │  date + time (time optional)
│ Địa điểm (không bắt buộc)           │
│ [ Chưa chọn                     ▾ ] │
│ Cần chuẩn bị                  2/10  │  label + counter
│ [☐] Mang đệm                    ✕   │
│ [☐] Đồ ăn nhẹ                   ✕   │
│ [ Thêm việc cần chuẩn bị  ][ Thêm ] │
│ Ngân sách (không bắt buộc)          │
│ [ Khoảng 300 nghìn                ] │
│ Ghi chú (không bắt buộc)            │
│ [                                 ] │
│ (        Lưu buổi hẹn             ) │  sticky
└─────────────────────────────────────┘
```

- Fields and types:
  - `Tên buổi hẹn`: text, required, `maxlength="80"`, `enterkeyhint="next"`, `autocapitalize="sentences"`.
  - `Ngày`: `type="date"`, required. **No default** (a silent wrong default would plan the wrong day). Past days are allowed (logging a date after the fact); no error.
  - `Giờ`: `type="time"`, optional; a small clear text button "Bỏ giờ" shows while a time is set. Label "Giờ" with helper "không bắt buộc".
  - `Địa điểm`: `<select>` with "Chưa chọn" first, then Places (unvisited first). Editing a plan whose Place was deleted shows its stored name as a disabled first option "<tên> (đã xóa khỏi Nơi muốn đến)" that is replaced as soon as the user picks another.
  - `Cần chuẩn bị` (checklist editor): rows of `[checkbox][text][✕]`. In the form the checkbox shows prepared state and is editable. Add row: text input `enterkeyhint="done"` (Enter adds the item) plus a secondary button "Thêm". Max 10 items, each `maxlength="60"`; empty rows are dropped on save. At 10 items the add row is disabled with the visible line "Tối đa 10 việc." Remove button `aria-label="Bỏ: <việc>"`, 44 px hit area.
  - `Ngân sách`: text, `maxlength="60"`, `inputmode="text"`, placeholder "Ví dụ: khoảng 300 nghìn" (a hint, not the label).
  - `Ghi chú`: textarea `rows="3"`, `maxlength="500"`, `enterkeyhint="done"`.
- Validation (shown at save, under the field, `--c-danger`, alert icon): empty name "Nhập tên buổi hẹn để lưu."; empty date "Chọn ngày hẹn để lưu." Focus goes to the first invalid field. The button stays enabled until saving starts.
- **Prefill sources:**
  - from an idea: title ← idea title; ghi chú ← idea note; địa điểm ← idea place; the line "Từ ý tưởng: <tên>" in `--t-meta` `--c-muted`.
  - from a Place (`⋯` menu): địa điểm ← that place; title "Hẹn ở <tên nơi>".
  - from the FAB: all empty.
- Closing with edited fields asks the existing "Bỏ nội dung đang nhập?" confirm. On save: sheet closes, heart burst from the new card (when the Sắp tới list is visible), toast "Đã lưu buổi hẹn". If the saved plan belongs to another segment (for example a past day), the app switches to that segment, scrolls the card into view and highlights it (existing highlight pulse).

### 4.8 Plan detail sheet (`#date-detail-modal`)

`.sheet.sheet--full`. **Purpose:** read the plan and tick off preparation. **Primary action:** "Đã xong" (planned plans) / "Xem khoảnh khắc" (done).

```
┌─────────────────────────────────────┐
│              ▁▁▁                    │
│ [Ngày mai]                      ✕   │  status pill / relative pill
│ Picnic hoàng hôn                    │  large-title
│ Thứ Bảy, 14/12/2026 · 17:30         │  t-meta muted
│ ⌖ Công viên Tao Đàn          ›      │  button row: opens Places, highlights it
│ (➤ Chỉ đường)                       │  soft, only when the place has a map link
│ ¢ Ngân sách: khoảng 300 nghìn       │
│ Cần chuẩn bị                  2/4   │
│ [☑] Mang đệm                        │  native checkbox, 44 px row
│ [☐] Đồ ăn nhẹ                       │
│ Ghi chú                             │
│ Mang theo áo khoác mỏng.            │
│ (  Đã xong  )  ( Sửa )          ⋯   │
└─────────────────────────────────────┘
```

- Header status: relative pill for upcoming; `✓ Đã xong` (success), `⊗ Đã hủy` (muted), `⚠ Chưa đánh dấu` (warn) as in 4.4. Weekday names are written in full: Thứ Hai, Thứ Ba, Thứ Tư, Thứ Năm, Thứ Sáu, Thứ Bảy, Chủ nhật. `vi_format.js` has no weekday helper and the jsc test shell has no ICU, so the planner adds a small hand-written helper with a test.
- **Checklist ticks save at once** (toggle writes the plan, queues the sync, no "Lưu" needed; toast not needed, the checkbox is the feedback). They work on done and cancelled plans too.
- Place row: if the place still exists, tapping it closes the sheet, switches to Places on the right filter and highlights the card (existing `place-highlight`); if it was deleted, plain muted text with its stored name and no button.
- Buttons by state:
  - planned: primary **"Đã xong"**, secondary **"Sửa"**, `⋯` (Hủy buổi hẹn · Xóa).
  - done: text button `Xem khoảnh khắc ›` (or **"Lưu thành khoảnh khắc"** when none), secondary "Sửa", `⋯` (Mở lại · Xóa).
  - cancelled: secondary **"Mở lại"**, `⋯` (Sửa · Xóa).
- Sections with no data (budget, notes, checklist, place) are not rendered at all (no empty headings).

### 4.9 "Đã xong" flow (`#date-done-modal`)

Copy of `#mark-visited-modal` (`index.html:255-265`): `.sheet.sheet--confirm`, buttons stacked.

```
┌─────────────────────────────────────┐
│ Buổi hẹn đã xong?                   │  t-title
│ Picnic hoàng hôn                    │  muted
│ ┌─────────────────────────────────┐ │
│ │           Đã xong               │ │  primary, block
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ Đã xong và lưu khoảnh khắc      │ │  secondary, block
│ └─────────────────────────────────┘ │
│              Để sau                 │  text, id cancel-date-done
└─────────────────────────────────────┘
```

| Choice | Result |
|---|---|
| Đã xong | plan → done; toast "Đã đánh dấu xong · Hoàn tác" (5 s); heart burst; the card moves to Đã qua |
| Đã xong và lưu khoảnh khắc | plan → done at once (same toast without the undo), then the Moment sheet (`#memory-modal`) opens **prefilled from the plan**: title ← plan title; date and time ← the plan's day and time (if no time, 12:00 local, editable); địa điểm ← the linked place's name (empty if none); câu chuyện ← plan notes. No photo. When the Moment is saved, the plan stores the link and shows "Xem khoảnh khắc ›". If the user closes the Moment sheet without saving, **nothing is lost**: the plan stays done, no Moment is created, and "Lưu thành khoảnh khắc" remains on the card and detail sheet. |
| Để sau | the sheet closes; nothing changes |

### 4.10 Hủy buổi hẹn and Xóa

- **Hủy buổi hẹn** (menu item, planned plans): confirm sheet "Hủy buổi hẹn này?" / confirm button "Hủy buổi hẹn" (danger fill, with the trash-free `x-circle` icon) / "Giữ lại". Result: status cancelled; toast "Đã hủy buổi hẹn · Hoàn tác" (5 s).
- **Xóa** (plan or own idea): existing confirm pattern: "Xóa buổi hẹn này?" / "Xóa ý tưởng này?", confirm "Xóa" (danger fill, trash icon) / "Giữ lại"; then toast "Đã xóa · Hoàn tác" (existing undo queue). Deleting syncs as a tombstone (backend detail belongs to the plan).
- **Mở lại** (menu item or button): no confirm; toast "Đã mở lại buổi hẹn" (plus " · Đã qua ngày hẹn, nhớ đánh dấu lại nhé" when its day is in the past).

### 4.11 Home card "Buổi hẹn sắp tới" (R11)

On Moments, directly under the counter card, above the period chip. Couple only (guests never see it). Rendered only when there is a plan with `status = planned` whose start (day + time, or the whole day when there is no time) is within the next 24 hours **or already today**. Disappears when the plan is marked done, cancelled, or the day has passed.

```
╭─────────────────────────────────────╮
│ ╭────╮ Buổi hẹn sắp tới             │  t-meta muted
│ │ 14 │ Picnic hoàng hôn          ›  │  t-headline, clamp 1
│ ╰────╯ Hôm nay · 17:30              │  t-meta
╰─────────────────────────────────────╯
```

- A single `<button class="otd-row date-home-card">` reusing the "Ngày này năm xưa" row (`src/ui/templates.js:114-125`: box, edge, `--e-card`, chevron) with a 48 px soft stub (`--c-primary-soft`, day number Nunito 800 in `--c-primary-strong`) instead of a photo thumb.
- Tap → switches to `#dates` and opens that plan's detail sheet. Pressed and focus as other cards.
- If two plans fall inside the window, show the earliest; the other is reachable through Hẹn hò. Gentle means: no badge on the tab, no sound, no animation, no dismiss button.
- Hidden while the data is loading; no skeleton (so the hero never shifts for people with no plan).
- `aria-label`: "Buổi hẹn sắp tới: <tên>, <hôm nay/ngày mai> <giờ>".

---

## 5. Built-in ideas (seed content)

All text below is generic and fake; no personal data. 36 ideas, 5 categories. Budget codes: TK = Tiết kiệm, VP = Vừa phải, TM = Thoải mái. Stable ids (for example `seed-001`…`seed-036`) must never change after release so that "hidden" and "favourite" state keep pointing at the same idea. The note is shown as the idea's hand-written line. Wording may be refined by the planner but must stay generic and keep category counts of at least 5 each.

**Ăn uống** (8)
1. Ăn sáng muộn ở một quán mới — "Chọn quán chưa ghé bao giờ, gọi mỗi đứa một món để chia nhau." — TK
2. Đi ăn vặt hết một con phố — "Mỗi quán chỉ gọi một món nhỏ, ăn đến khi no thì dừng." — TK
3. Thử một món lạ — "Chọn món cả hai chưa từng ăn rồi cùng chấm điểm." — TK
4. Cà phê và đọc sách — "Mỗi đứa mang một cuốn, ngồi cạnh nhau đến chiều." — TK
5. Đi chợ đêm — "Tìm món ngon và một thứ nhỏ xinh để mang về." — TK
6. Buffet lẩu cuối tuần — "Đi vào giờ vắng để ngồi lâu và nói chuyện thoải mái." — VP
7. Trà chiều ở quán có view đẹp — "Chọn chỗ ngồi cạnh cửa sổ, tắt thông báo điện thoại." — VP
8. Bữa tối nhà hàng yên tĩnh — "Đặt bàn trước và mặc đẹp một chút." — TM

**Ngoài trời** (8)
9. Picnic hoàng hôn ở công viên — "Mang đệm, trái cây và nước, ngồi đến khi lên đèn." — TK
10. Đạp xe quanh hồ — "Thuê hai chiếc xe, đạp thong thả và dừng lại chụp ảnh." — TK
11. Đi dạo phố không cần bản đồ — "Rẽ theo cảm hứng, thấy gì hay thì dừng lại." — TK
12. Ngắm bình minh — "Dậy sớm, mang áo khoác và một bình nước nóng." — TK
13. Một ngày ở thảo cầm viên — "Đi sớm cho mát, mang đồ ăn nhẹ." — VP
14. Chuyến đi trong ngày ra ngoại ô — "Chọn một thị trấn gần, đi sáng về tối." — VP
15. Chụp ảnh film ở một khu phố — "Mỗi đứa chụp cho đứa kia hai mươi tấm." — VP
16. Cắm trại một đêm — "Chọn chỗ có người quen đường và chuẩn bị đèn pin." — TM

**Ở nhà** (7)
17. Nấu bữa tối cùng nhau — "Mỗi đứa chọn một món, cùng đi chợ rồi cùng nấu." — TK
18. Đêm phim ở nhà — "Chọn phim luân phiên, thêm bỏng ngô và chăn." — TK
19. Chơi board game cả buổi tối — "Ai thua rửa bát." — TK
20. Spa tại nhà — "Đắp mặt nạ, bóp vai cho nhau, bật nhạc nhẹ." — TK
21. Làm bánh cùng nhau — "Chọn công thức đơn giản và cùng trang trí." — TK
22. Sắp xếp lại một góc nhỏ — "Đổi chỗ vài món đồ và thêm một chậu cây." — TK
23. Đêm chơi game đôi — "Chọn một trò hợp tác và cùng phá đảo." — TK

**Sáng tạo** (7)
24. Vẽ chân dung cho nhau — "Không cần đẹp, chỉ cần vui." — TK
25. Làm album ảnh giấy — "In ảnh cũ và dán thành một cuốn nhỏ." — VP
26. Học một điệu nhảy theo video — "Tập đến khi cả hai cười được thì thôi." — TK
27. Viết thư cho hai đứa của năm sau — "Cất vào hộp và hẹn năm sau mở ra." — TK
28. Học làm gốm — "Mỗi đứa nặn một chiếc cốc cho đứa kia." — VP
29. Quay một video ngắn về hôm nay — "Quay vài giây mỗi giờ rồi ghép lại." — TK
30. Tự làm thiệp hoặc quà nhỏ — "Làm bằng tay, viết vài dòng bên trong." — TK

**Dịp đặc biệt** (6)
31. Bữa tối bất ngờ — "Một đứa lên kế hoạch, đứa kia chỉ cần xuất hiện." — TM
32. Kỷ niệm cột mốc ngày yêu — "Xem lại ảnh cũ và viết ra điều biết ơn nhau." — TK
33. Đi xem hòa nhạc hoặc kịch — "Đặt vé sớm và mặc đẹp." — TM
34. Nghỉ cuối tuần ở một nơi mới — "Chọn chỗ gần, đi chậm và không lên lịch dày." — TM
35. Hộp kỷ niệm của hai đứa — "Gom vé, ảnh và vật nhỏ rồi niêm phong lại." — TK
36. Một ngày làm theo ý của người kia — "Hôm nay Kim chọn, hôm sau Thư chọn." — VP

---

## 6. Component inventory

| Component | Reuse / new | Variants and changes |
|---|---|---|
| Tab bar `.tab-bar`, `.tab` | reuse, changed | 4 tabs; short label span for Places below 390 px; label 11 px below 390 px; `calendar` icon with an active-state that keeps its inner strokes visible |
| FAB `.fab` | reuse, changed | label and action per segment (3.4) |
| Segmented `.segmented--full` | reuse | three options, as Places |
| Chip `.chip` / `.chips` | reuse | category chips, budget chips (single choice, `aria-pressed`) |
| Month label `.month-label` | reuse | Sắp tới and Đã qua grouping |
| Card box | reuse | same edge, shadow, radius as `.place` |
| Date card `.date-card` | **new** | upcoming-next (solid stub), upcoming (soft stub), past-done, past-cancelled, overdue, pending, skeleton |
| Date stub `.date-stub` | **new** | `--next`, `--soft`, `--past` fills |
| Idea card `.idea-card` | **new** | built-in, own, favourite, hidden, pending, skeleton |
| Tag `.tag` | **new** | `--soft` (category, own), `--plain` (budget, place); 24 px tall, `--r-pill`, not interactive |
| Star toggle `.star-btn` | **new** (an `icon-btn`) | off, on (`aria-pressed`) |
| Relative-day pill | **new** (same look as `.place__distance`) | Hôm nay, Ngày mai, Còn N ngày |
| Checklist editor `.checklist` | **new** | form (checkbox + text + remove + add row), detail (checkbox rows) |
| Sheets `#idea-modal`, `#idea-pick-modal`, `#date-modal`, `#date-detail-modal`, `#date-done-modal` | **new**, built on `.sheet` | see 4.5–4.9; all have a `.sheet__card` (required by `app_shell.js:104-108`) |
| Home card `.date-home-card` | **new** (built on `.otd-row`) | — |
| Empty state `.empty` | reuse | new `calendar` art |
| Skeleton `.skeleton` | reuse | card-shaped variants |
| Action menu, confirm sheet, toast with undo, offline banner | reuse | no changes |
| Heart burst | reuse | triggers: plan saved, date done |
| Icons (`icons.js`) | reuse + **new glyphs** | add `calendar`, `star`, `shuffle`, `x-circle`, `coin`. Suggested paths on the existing 24 px grid, 1.75 stroke (the coder may redraw): `calendar` `<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>`; `star` `<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.9L12 3.5z"/>`; `x-circle` `<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>`; `coin` `<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.500-1.500-2.500-1.500-1.400 0-2.500.8-2.500 2s1 1.700 2.500 2 2.500.8 2.500 2-1.100 2-2.500 2c-1.100 0-2-.5-2.500-1.500M12 6.500V8M12 16v1.500"/>`; `shuffle` two crossing arrows with arrowheads at the right |

---

## 7. Interaction and copy

**Action names (one name per action, everywhere):** Lên kế hoạch · Lên kế hoạch hẹn (FAB and sheet title) · Bốc ý tưởng · Bốc lại · Thêm ý tưởng · Sửa · Xóa · Hủy buổi hẹn · Mở lại · Đã xong · Hiện lại · Ẩn · Sao chép để sửa · Lưu · Hoàn tác · Thử lại · Đóng · Để sau. States: Sắp tới · Đã xong · Đã hủy · Chưa đánh dấu · Chưa đồng bộ. The word for the event is **"buổi hẹn"**; the area is **"Hẹn hò"**.

**Feedback for every action**

| Action | Feedback |
|---|---|
| Tap a card, chip, tab, segment | pressed state within 100 ms; segment and tab change cross-fade as today |
| Save a plan | button spinner "Đang lưu…" → sheet closes → heart burst → toast "Đã lưu buổi hẹn" |
| Save an idea | spinner → sheet closes → toast "Đã lưu ý tưởng" |
| Save while offline | item shows at once with "Chưa đồng bộ"; toast "Đã lưu trên máy, sẽ đồng bộ khi có mạng." (existing) |
| Sync fails | badge stays; toast "Chưa đồng bộ được. Sẽ thử lại sau." (existing); nothing removed |
| Star an idea | star fills at once; no toast |
| Tick a checklist item | checkbox changes at once; progress "n/m" updates |
| Bốc ý tưởng | sheet opens with the idea (220 ms fade) |
| Mark done | sheet → toast "Đã đánh dấu xong · Hoàn tác" (5 s) → heart burst |
| Hủy buổi hẹn | confirm → toast "Đã hủy buổi hẹn · Hoàn tác" |
| Xóa | confirm → toast "Đã xóa · Hoàn tác" (existing undo queue) |
| Ẩn a built-in idea | toast "Đã ẩn ý tưởng · Hoàn tác" |
| Sao chép để sửa | idea sheet opens prefilled; toast not needed |
| Mở lại | toast "Đã mở lại buổi hẹn" |
| Save fails (storage error) | button returns to its label, toast "Chưa lưu được. Thử lại nhé."; input kept |

**Voice and formats.** Warm, short, "hai đứa", "nhé"; no exclamation marks in errors; errors say what happened and what to do. Dates `dd/MM/yyyy`; time 24 h `17:30`; month label "Tháng 12, 2026"; weekday short `T2…T7`, `CN` in stubs, full in the detail sheet; money is free text (no currency formatting is enforced).

**Error and validation strings:** "Nhập tên buổi hẹn để lưu." · "Chọn ngày hẹn để lưu." · "Nhập tên ý tưởng để lưu." · "Tối đa 10 việc." · "Không tải được buổi hẹn. Thử lại nhé." · "Không tải được ý tưởng. Thử lại nhé." · "Không có ý tưởng nào hợp bộ lọc. Đổi nhóm hoặc chi phí nhé." · "Chỉ có một ý tưởng hợp bộ lọc."

**Emoji:** none in controls, tags or status lines.

---

## 8. Accessibility

- **Contrast:** every text and icon pair in section 2 is ≥ 4.5:1 (text) or ≥ 3:1 (icons, borders of controls) in both themes, taken from the Kẹo Bông computation for the same token pairs. The date-stub text on `--c-primary` is large bold text (28 px) and also passes 4.5:1 (5.0 / 7.6). The card edge is decorative, as in the card-box spec.
- **Focus:** every new control shows the 2 px `--c-focus` ring with a 2 px offset on `:focus-visible`; on `--c-primary` fills the offset ring is `--c-surface`.
- **Keyboard:** tab order follows the page: segmented control (arrow keys, Home/End), chips, "Bốc ý tưởng", cards (open button, then each action button), FAB, tab bar. Sheets trap focus and return it to the trigger on close (existing). Esc and Back close the top sheet; a sheet with unsaved edits asks first. Checklist: Enter in the add field adds the item and keeps focus in it; the remove buttons are reachable by Tab.
- **Names:** star toggle `aria-label="Yêu thích"` + `aria-pressed`; `⋯` is "Thêm thao tác"; remove item "Bỏ: <việc>"; home card and open buttons have an `aria-label` that names the plan; the calendar tab icon is `aria-hidden` and the tab has its text label; the shuffle icon is decorative. Count line and "no match" line are `aria-live="polite"` / `role="status"`.
- **Not by colour alone:** status = icon + word; favourite = shape change + `aria-pressed`; next date = bigger/filled stub **and** the word "Ngày mai" / "Hôm nay" / "Còn N ngày"; unsynced = cloud icon + "Chưa đồng bộ".
- **Hit targets:** ≥ 44 × 44 px for every tappable thing on touch (buttons 40 px tall carry a 44 px hit area as in `.place__actions`; chips as Places; checklist rows 44 px; remove buttons 44 px).
- **Reduced motion:** no random-reveal animation, no heart burst, no press scale (border turns `--c-primary` instead), no tab-pill slide, skeleton flat `--c-sunken` (existing global rule).
- **Text zoom:** at 200 % the cards grow; titles clamp at 2 lines and meta at 1, but the **full text is always in the detail sheet**. Tags wrap.
- **Dark mode:** designed through the existing dark tokens; stubs and tags use the dark values in section 2; shadows are replaced by the edge.
- **Language:** all new strings are Vietnamese; the `lang` of the page is unchanged.
- **Forms:** visible labels above every field (placeholders are hints only); correct types: `date`, `time`, text with `enterkeyhint`, `autocapitalize="sentences"`; no `autocomplete` needed (none of these are personal-data fields; set `autocomplete="off"` on the name and note fields to stop the keyboard suggesting private text).

---

## 9. Acceptance checks

Each check is testable by looking at the running app (`python3 -m http.server 8765`), a unit/template test, or a static-asset test. "Couple mode" means unlocked; "guest" means locked.

**Navigation and shell**

- **UI-1** In couple mode the tab bar has four tabs in this order: Khoảnh khắc, Nơi muốn đến, Hẹn hò, Bé. In guest mode the Hẹn hò and Bé tabs are not visible. Opening `#dates`, `#dates/ideas` or `#dates/past` as a guest shows the unlock sheet and then the Moments view; no Hẹn hò content is rendered.
- **UI-2** At viewport widths 320, 360, 375, 390 and 430 px every tab label fits on one line without ellipsis or clipping (label `scrollWidth ≤ clientWidth`), every tab is at least 44 × 44 px, and below 390 px the Places tab shows "Nơi đến" while its accessible name is still "Nơi muốn đến".
- **UI-3** `parseRoute`/`buildHash` round-trip `#dates`, `#dates/ideas`, `#dates/past` (unit test); `#dates/ideas/an-uong` filters to Ăn uống (Should); an unknown `#dates/xyz` shows Sắp tới. Reloading keeps the segment; Back returns to the previous segment or tab; the active tab has `aria-current="page"`.
- **UI-4** The FAB label is "Lên kế hoạch hẹn" on Sắp tới and Đã qua and "Thêm ý tưởng" on Ý tưởng, and it opens the plan sheet and the idea sheet respectively. It does not cover the last card at any width (bottom padding as on Places).

**Sắp tới and Đã qua**

- **UI-5** Sắp tới lists only planned plans from today onward, soonest first, grouped by month labels; the first card has a solid pink stub (`--c-primary`), all others a soft stub. A plan dated today still appears after its time has passed until the day ends. The test uses `local_date.js` and checks a plan at 23:30 local time does not move to another day.
- **UI-6** Each plan card shows: stub (weekday short, day, month), title (2 lines max), time with clock icon only when a time is set, place name only when linked, the relative pill ("Hôm nay", "Ngày mai", "Còn N ngày" for 2–30, none above 30), checklist progress only when items exist, and "Chưa đồng bộ" when pending. The "Đã xong" and `⋯` controls are outside the open button (no nested buttons in the markup).
- **UI-7** A planned plan whose day is before today does not appear in Sắp tới; it appears in Đã qua with "Chưa đánh dấu" and the buttons "Đã xong" and "Hủy buổi hẹn", and Sắp tới shows the line "N buổi hẹn chưa đánh dấu · Xem" that switches to Đã qua.
- **UI-8** Đã qua shows done, cancelled and overdue plans latest first; done shows "Đã xong" with a check icon and either "Xem khoảnh khắc" (when linked) or "Lưu thành khoảnh khắc"; cancelled shows "Đã hủy" with the x-circle icon. Status is never conveyed by colour alone.
- **UI-9** Empty, loading and error states exist for Sắp tới, Ý tưởng and Đã qua with the wording in 4.2–4.4; skeleton cards have the same height (± 8 px) as a real card with a one-line title, so the list does not jump when data arrives.

**Ideas**

- **UI-10** Ý tưởng shows the chips Tất cả, Ăn uống, Ngoài trời, Ở nhà, Sáng tạo, Dịp đặc biệt, Yêu thích and the budget chips Mọi mức, Tiết kiệm, Vừa phải, Thoải mái; each group is single choice with `aria-pressed`; the count line updates and is announced politely.
- **UI-11** The built-in list has 36 ideas in five categories (8/8/7/7/6) with the wording in section 5; every idea has id, title and category; ids are stable.
- **UI-12** An idea card shows title (2 lines max), optional note in handwriting (2 lines max), tags, the star toggle (`aria-pressed`, shape changes), "Lên kế hoạch" and `⋯`. Built-in ideas offer "Sao chép để sửa" and "Ẩn"; own ideas offer "Sửa" and "Xóa"; hiding shows an undo toast and the idea can be restored from "Đã ẩn N ý tưởng · Xem" → "Hiện lại".
- **UI-13** "Bốc ý tưởng" opens the pick sheet with one idea matching the current filters; "Bốc lại" changes it (never the same twice in a row while another idea matches); with exactly one match "Bốc lại" is disabled and the reason line is visible; with zero matches no sheet opens and the "Không có ý tưởng nào hợp bộ lọc…" status line appears. Focus moves to the idea title on open and returns to the "Bốc ý tưởng" button on close.
- **UI-14** The idea sheet validates an empty name ("Nhập tên ý tưởng để lưu."), keeps typed input on error, saves an own idea that then shows "Của hai đứa", and asks "Bỏ nội dung đang nhập?" when closed with unsaved edits.

**Plans**

- **UI-15** The plan sheet has the fields Tên buổi hẹn, Ngày (`type="date"`, empty by default), Giờ (`type="time"`, optional), Địa điểm (select, "Chưa chọn" first), Cần chuẩn bị (max 10 items, 60 chars each, Enter adds, remove buttons 44 px), Ngân sách, Ghi chú. Saving with an empty name or date shows the matching message under the field, moves focus to it and loses nothing.
- **UI-16** A plan created from an idea is prefilled (title, notes, place) and shows "Từ ý tưởng: <tên>"; from a Place's `⋯` menu item "Lên kế hoạch hẹn ở đây" the place is preselected and the title is "Hẹn ở <tên nơi>". A prefill function test covers both (R12).
- **UI-17** The plan detail sheet shows weekday and date in full ("Thứ Bảy, 14/12/2026 · 17:30"), the place row (tapping it opens Places and highlights the card; a deleted place shows muted text and no crash), budget, checklist and notes; empty sections are not rendered. Ticking a checklist item saves immediately and the "n/m" count on the card updates.
- **UI-18** "Đã xong" opens the sheet with exactly the buttons "Đã xong", "Đã xong và lưu khoảnh khắc", "Để sau". "Đã xong" marks the plan done with an undo toast. "Đã xong và lưu khoảnh khắc" marks it done and opens the Moment sheet prefilled (title, date/time, place name, story from notes); saving links the Moment ("Xem khoảnh khắc" opens it); closing the Moment sheet without saving leaves the plan done with "Lưu thành khoảnh khắc" available and no Moment created. "Để sau" changes nothing.
- **UI-19** "Hủy buổi hẹn" confirms, then sets Đã hủy with an undo toast; "Mở lại" returns the plan to planned; "Xóa" confirms, removes the plan and offers undo. None of these changes any Moment or Place.

**Home card**

- **UI-20** The home card "Buổi hẹn sắp tới" shows on Moments only in couple mode and only for a planned plan that starts within 24 hours or is today; it disappears when the plan is done, cancelled or its day has passed; it never shows for guests; tapping it opens `#dates` with that plan's detail. A pure-function test covers the selection (R11).

**Offline and sync marks**

- **UI-21** With the network off, a plan and an idea can be added; each appears at once with "Chưa đồng bộ" and the toast "Đã lưu trên máy, sẽ đồng bộ khi có mạng."; after a reload they are still there.

**Visual system**

- **UI-22** New CSS contains no hard-coded colour value (every colour is a `var(--c-…)` token) and no new custom property for colour; light and dark themes both render stubs, tags and cards with the contrast listed in section 2. A static-asset test greps `dates.css` for `#[0-9a-fA-F]{3,8}` and `rgb(`.
- **UI-23** Plan cards and idea cards have the same border (1.5 px `--c-card-edge`), shadow (`--e-card`), radius (`--r-lg`) as `.place`; in dark theme the shadow is none and the edge remains.
- **UI-24** At 320 px width none of the new views or sheets has horizontal page scroll (chip rows scroll inside their own container); at 200 % text zoom the last line of every card and sheet is reachable and not clipped.

**Accessibility and safety**

- **UI-25** Every new interactive element is keyboard reachable with a visible focus ring; segmented arrow keys work; sheets trap focus and return it; `Esc` closes the top sheet; tap targets are ≥ 44 × 44 px on touch (measured).
- **UI-26** With `prefers-reduced-motion: reduce` the pick-sheet reveal, heart burst and press-scale do not run.
- **UI-27** Template tests prove that a title, note, place name, budget and checklist item containing `<img src=x onerror=alert(1)>` and `"&'` render as visible text everywhere (cards, detail, select options, `aria-label`s, toasts), using the existing `escapeHtml`; the markup has no `onclick`/`on*=` attribute and no inline `<script>`; the CSP in `index.html` is unchanged.
- **UI-28** Copy: the action names in section 7 appear exactly as written, one name per action (a test or grep finds no "Xoá", "Hoàn thành", "Thêm kế hoạch" or other variant in the new templates).

---

## 10. Assumptions and open points

- **A1. No question round was run.** The skill's "Two directions" step is normally a question round. The advisor brief says scope and constraints are confirmed and no questions are needed, and the owner is away until 10:00 on 2/12/2026, so asking would stall the job. Direction A is recommended and built; if the owner prefers B, only the Sắp tới and Ý tưởng layouts change, not the data or the sheets.
- **A2. Categories differ slightly from the advisor's example.** The advisor listed "ăn uống, ngoài trời, ở nhà, sáng tạo, tiết kiệm" as examples ("e.g."). "Tiết kiệm" is a budget, not a kind of activity, and R3 asks for a budget filter, so "Tiết kiệm" became a budget level and "Dịp đặc biệt" the fifth category.
- **A3. Guests do not see Hẹn hò.** Follows the advisor's assumption that plans are couple data (like Bé). If the planner finds Moments/Places guest handling simpler, flag it to the plan-reviewer; the screens do not change.
- **A4. Overdue plans live in Đã qua.** Upcoming means today or later. A plan nobody marked is not lost: it is in Đã qua with a prompt, and Sắp tới points to it. Whether "overdue" is derived or stored is the planner's call; the UI only needs the derived rule.
- **A5. Budget filter, open sheets and the checklist state are not in the URL.** Only segment and category are. This is a deliberate gap against the checklist item "URL reflects meaningful state".
- **A6. Date format of the Moment prefill.** A plan with no time prefills the Moment at 12:00 local, editable.
- **A7. The Place is not auto-marked visited** when a plan linked to it is done; this would be a natural follow-up (a checkbox in the done sheet) but is out of scope.
- **A8. Checklist items cannot be reordered** and have no per-item notes (later).
- **A9. Not met from `ui-checklist.md`:** (a) "Tables: sortable headers…" does not apply (no tables); (b) "images have alt text" does not apply (no images in this area); (c) the checklist line "URL reflects … filter, selected item" is only partly met (A5); (d) real-device behaviour (iOS date/time pickers, floating tab bar with 4 tabs and the safe area) was **not verified**: this spec is based on reading the code, not on a device or emulator run.
- **A10. Contrast values** are reused from the Kẹo Bông and card-box specs for identical token pairs; I did not recompute them in this session. The only new pair is "white on `--c-primary` at 28 px", which is the existing primary-button pair (5.0 / 7.6).
- **A11. Existing tests that encode the 3-tab bar** (`tests/unit/ui/test_static_assets.js:289-293`) must be updated by the planner to 4 buttons; the heart-path assertion at `:477-479` stays valid.
- **A12. Without a redeployed backend** the plans and own ideas stay on one phone and keep showing "Chưa đồng bộ". This is truthful, and the advisor's constraint says the client must keep working; the report for the job must say a manual redeploy of Apps Script is needed.
