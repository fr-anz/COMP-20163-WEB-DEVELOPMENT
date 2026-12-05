# DSD — Habi Design System

> **Implementation note (D11/D12, 2026-12-01):** the app now runs on Laravel + Inertia/React. Design rules here still apply; file and class names that refer to Slim, Twig or `src/` map to their Laravel equivalents as listed in [MIGRATION.md](MIGRATION.md#where-things-are-now).

| | |
|---|---|
| Version | 2.2 · 2026-11-21 (PRD 2.0 planned screens added in §4) |
| Authority | [Published Habi UI and design system](https://fit-igloo-66636772.figma.site/) for tokens, type, components and inner screens; this document for the cinematic discovery story and copy rules (D7) |
| User decision | **D7 (2026-11-10):** cinematic, sequential discovery that tells a story at every scroll until the catalog; no eyebrows, no filler text beside/under headings; no educational/demo/simulated notices — the storefront reads as a real shop. Supersedes the earlier 1:1 rule where they conflict. |
| Implementation | PHP/Twig, canonical `public/assets/css/app.css`, native JavaScript and the real Three.js viewer |
| Requirements | [PRD](PRD.md) owns R#/N# and business rules; [BUILD](BUILD.md) records exercised checks and shipped scope |

## 1. Source of truth

The published system and its **Application Examples** define the storefront's visual
contract. Use the actual rendered components and stylesheet, not just their prose
summaries. Match component anatomy, artwork, type weights, dimensions, spacing,
backgrounds, responsive behavior and interaction states. The surrounding design-system
sidebar, preview frame, viewport selector and “Demo state” control are showcase tools,
not storefront chrome.

The earlier cream footer, wrapped mobile navigation, permanently visible header search
field, custom three-bag hero, two material disclosures and uniform featured-product grid
are superseded. The published mosaic hero, process cards, material tab explorer and
asymmetric featured editorial are in turn superseded by the D7 story (§4 Discovery).

Copy rules (D7): headings stand alone — no uppercase category eyebrows, kicker lines or
explanatory subtitles. Keep only text that carries data or a decision (prices, stock,
field labels/requirements, errors, statuses). No "educational", "demo", "fictional",
"illustrative" or "simulated" wording in customer- or admin-visible UI; the simulation
stays a backend fact (PRD N3).

Adaptation is limited to real application state and PHP integration: existing product
IDs, stock, prices and routes remain data-driven; reference sample cart counts/orders
must not be fabricated. Keep the working procedural Three.js renderer instead of the
showcase's conceptual CSS model. M3 adds real interior cutaways; M4 adds the session
cart; M5 adds simulated checkout and atomic orders; M6 adds the admin panel. Where
sample business values differ, [PRD §9](PRD.md#prototype-vs-requirements) prevails;
that does not permit changing the visual treatment.

## 2. Canonical CSS and tokens

`public/assets/css/app.css` contains the reference foundations, shared native component
classes and the utility rules actually consumed by the Twig/JavaScript implementation.
No Tailwind build, React runtime, CDN stylesheet or second token file is required.
Reference utility names such as `bg-page`, `text-ink`, `border-line` and container-query
variants are deliberate parts of this clean cutover, not a second legacy system.

Raw primitives live once in CSS. Components use the published purpose-named roles;
old `--color-page`, `--color-surface`, `--color-action` and similar aliases are removed.
SVG artwork is a self-contained publication asset and carries its own illustration colors.

| Primitive | Value |
|---|---|
| `--habi-cream-50` / `--habi-cream-100` | `#FFFCF6` / `#F8F4EA` |
| `--habi-fiber-200` / `--habi-fiber-300` / `--habi-fiber-500` | `#EDE1CB` / `#DCCBAB` / `#B08F62` |
| `--habi-brown-900` / `--habi-brown-600` / `--habi-brown-400` | `#352820` / `#6D5A4B` / `#8C7764` |
| `--habi-rust-600` / `--habi-rust-700` | `#A8462C` / `#873620` |
| `--habi-yellow-400` / `--habi-green-700` / `--habi-blue-700` | `#E8B94D` / `#436D51` / `#426A94` |

| Semantic role | Binding / value |
|---|---|
| `--color-bg-page` / `--color-bg-surface` / `--color-bg-inset` | cream-100 / cream-50 / fiber-200 |
| `--color-bg-raised` | White |
| `--color-text-primary` / `--color-text-secondary` / `--color-text-inverse` | brown-900 / brown-600 / cream-50 |
| `--color-border-default` / `--color-border-strong` | `#DCCFB8` / brown-400 |
| `--color-action-primary` / `--color-action-primary-hover` / `--color-action-foreground` | rust-600 / rust-700 / cream-50 |
| `--color-focus-ring` | blue-700 |
| `--color-status-success` / `--color-status-success-bg` | `#3B6346` / `#E5EEE3` |
| `--color-status-warning` / `--color-status-warning-bg` | `#7A4E06` / `#F9EDCF` |
| `--color-status-error` / `--color-status-error-bg` | `#9E2F1D` / `#F8E3DC` |
| `--color-status-info` / `--color-status-info-bg` | `#375A80` / `#E3EBF3` |

Brown blocks, cream/fiber surfaces and bounded colored weave are all intentional.
Do not replace the dark CTA/footer with cream, or turn decorative yellow/blue/green
into competing primary actions. Status uses icon + text, never color alone.

## 3. Type, wordmark and geometry

- **Bricolage Grotesque:** actual reference variable font, weights 400–800 and optical
  sizing; brand, hero, section headings and product title. Wordmark uses optical size 96,
  lowercase `hab` + dotless `ı`, −0.035em tracking and the reference's 2×2 woven tittle.
  Header lockup includes the separate multicolor woven mark; wordmark sizes are 26 px
  in the header and 34 px inverse in the footer.
- **DM Sans:** actual reference variable font, weights 400–700, including real 600;
  body, navigation, controls, product cards, prices, labels and statuses. Do not substitute
  the previous static 500/700 files for semibold. Prices use tabular numerals and retain
  nonzero centavos; whole pesos may omit decimal zeros.
- Display 48 px / 1.08; H1 36 px / 1.15; H2 28 px / 1.15; H3 22 px / 1.2;
  body 16 px / 1.6, small 14 px / 1.5, caption 12 px / 1.4. Use the actual component's
  responsive classes: hero 36→48 px, product/catalog H1 30→36 px, craft titles 28→36 px.
  Balanced headings, exact widths and margins determine wrapping; do not replace them
  with a different fluid clamp.
- Four-pixel spacing rhythm. Container-query thresholds: `@3xl` 768 px, `@4xl` 896 px,
  `@5xl` 1024 px. The outer app is an inline-size container, not the showcase frame.
- Maximum shell width **1280 px including padding**: 16 px sides below 768 px, 32 px
  above it. Header height 64 px. Radius 4 px for small pieces, 6 px for controls, 12 px
  for panels. No pill redesigns.
- Reference flat/bordered surfaces, popover and overlay shadows remain exact CSS tokens.
  Motion uses 120/240/420/700 ms and `cubic-bezier(0.2, 0.7, 0.2, 1)` as defined by the
  source. Respect reduced motion and hover-capable pointers; motion must not gate content.
  Motion rules (UI/UX audit 2026-12-05): pressable controls answer on `:active` with
  `scale(.97)` (icon buttons `.95`) at `--duration-fast`; hover *movement* (lift, zoom)
  sits behind `@media (hover: hover) and (pointer: fine)`; UI motion stays under 300 ms.
  Side panels (bag drawer, menu) are transitions with `@starting-style`: open 360 ms on
  `--ease-drawer` `cubic-bezier(0.32, 0.72, 0, 1)` from their own edge, close 200 ms;
  toasts rise 400 ms `ease` and fade out 200 ms, and every toast has a close button.
  Reduced motion keeps fades and drops travel. No global smooth scrolling (Inertia's
  scroll reset must be instant). Pages are code-split per screen; Blade preloads the
  current page's chunk.

## 4. Screen contract

### Shell

Sticky translucent cream header: mobile menu button, woven mark + wordmark, desktop
Discover / Collection links (no Materials entry), search icon and bag icon. Search navigates to
the actual catalog search, not a permanently expanded header field. The mobile menu is
a real accessible drawer/dialog, not wrapped desktop links. No fake sample bag count.
The footer is **dark brown**: colored checker selvedge, inverse wordmark and one row of
links (The weave / Collection / Your bag). No demo notice, tagline or column captions.

### Discovery (`/`, R1)

One continuous story, one idea per scroll, ending at the catalog (D7). Copy is the
heading only, plus one sentence per material. Scenes (`.story-*` in `app.css`):

1. **Opening** — full-height dark brown stage; "Every bag begins as a single strand."
   in display type (44→128 px); yellow, blue and green strands draw across behind it;
   a "Scroll" cue links to `#craft`.
2. **The weave** (`#craft`) — sticky stage: "One strand." → "Over, then under." →
   "Row by row, a pattern." while one inline loom SVG builds (lead warp strand, plain
   weave, then diagonal accent pattern). Scroll progress sets `data-step`.
3. **Materials** (`#materials`) — "Four materials." then Buri / Tikog / Pandan / Abaca
   as alternating swatch + name scenes (M10: the strip, fiber, yarn and loom swatches);
   each links to the first active product of that fiber (`products.fiber`).
4. **The bag** — "Then, a bag." on fiber inset: first featured product large (name,
   price, View bag), next two as image/name/price links.
5. **Finale** — dark brown "{N} bags. Find yours." with cream Shop the collection action
   and textile pattern, continuing into the footer.

Continuity (motion only): all scenes sit in one `.story` wrapper whose background and
text colour fade to the `data-tone` of the scene at mid-viewport (dark → page → inset →
dark), so there are no hard section edges. One 6 px yellow thread, laid by
`storefront.js` through `[data-thread]` anchors, starts at the Scroll cue, feeds behind
the loom as its yellow lead warp, weaves through each material's and bag's gutter (a
left-edge lane below 768 px) and ends in the finale pattern; it draws to 75% of the
viewport as you scroll. The opening title rises and fades as it leaves (`--exit`).
`[data-reveal]` fades in and `[data-reveal="wipe"]` wipes its image. Without JavaScript
or with reduced motion, every scene keeps its own background, the thread is hidden and
every scene and weave step renders in its final state in reading order.

### Catalog (`/products`, R2)

Reference display heading and quiet divider; search/category/sort grid in a 2:1:1 split
at 768 px, stacked below. Search icon inside the field. Results status and the actual
Hide sold-out bags checkbox share the next row. Native GET values/pagination remain
shareable; JavaScript enhances submission without making no-JS browsing unusable.

Eight rows per page, with 2/3/4 card columns at <768 / ≥768 / ≥1024 px. Cards use
neutral 4:5 reference illustrations, semibold DM Sans name, then price, a stock chip
only when low or sold out, and Add to bag. No category eyebrow, material line, "In
stock" chip, poster illustrations or hover-only actions.

### Product (`/product/{slug}`, R3 inspection, R4–R6/R27)

Breadcrumb chevrons; gallery/viewer on the left and information on the right in a
1.15:1 split at 900 px. Desktop media is square and sticky; narrow media is 4:5 and
3D opens fullscreen. Match the Images / 3D segmented control, gallery frame/thumbnails,
Bricolage title, price + status row and bordered purchase panel. No category eyebrow or
material line under the title.

Materials and dimensions are **open sections**, not the previous accordions: icon
headings, labeled data rows and the measurement diagram. Shipping cards use PRD R12's
values. No provenance notice, "planned estimate" note or viewer-behaviour hint text.

The four showcase bags load their Blender models from `public/assets/models/`. Peek inside frames the opening, folds the tote handles and closures, and loosens the sling drawstring. Other configured products use the procedural viewer.

Keep real loading, failure/retry, WebGL image fallback, rotation/tilt/reset/pause,
reduced-motion behavior and mobile focus containment. No “Demo state” select or CSS model
pretending to be the real viewer. No invented interior images, technique, handle-drop
measurement, maker or geographic provenance (PRD 2.0 shows maker, technique and origin only from
stored R29 product data; see PRD 2.0 screens below). M4 enables stock-bounded quantities and
real Add to bag; sold-out products cannot be added.

M3 uses the published secondary small Peek inside / Back outside button as a sibling
of the persistent orbit toolbar, with its eye/up glyphs and an interior info chip.
Keep wrapping at narrow widths, persistent hint/status text and the same focusable stage.
The actual cutaway shows authored lining/pockets, not invented interior photographs;
an empty pocket configuration stays empty. Keyboard/reduced-motion switches are immediate.

### Bag (`/cart` and drawer, R7–R9/R17/R28)

Use the published cart composition: 1180 px page shell, 30→36 px display heading,
line list and 360 px Summary column above the 896 px container breakpoint. Lines
retain illustration, linked name, material label, line price, bounded quantity
stepper and labeled Remove. Drawer uses the same anatomy in a right-side panel,
full-width on narrow screens, with Close and a full-page alternative.

Summary keeps the region estimate, quantity count, subtotal and estimated total;
PRD R12 rates replace prototype sample values. Persistent stock corrections are
icon+text notices, not disappearing toast-only explanations. Add confirmation and
the header badge reflect real session state. Native `/cart` forms remain available
without JavaScript; dialog enhancement contains focus and returns it on close/Esc.
Proceed to checkout opens the real guest flow; no session-lifetime or pricing-policy notes.

### Checkout and confirmation (R10–R17)

Follow the published Checkout/Confirmation examples: responsive stepper, shipping
form and summary, card form, review and received-order composition. "Secure checkout"
replaces the demo tag; no SIMULATED banners or fictional-order confirmations (D7).
Native forms enforce Shipping → Payment → Review → Place → Confirmation without
JavaScript; enhancement adds processing status rather than a second checkout state.
Use server totals and PRD R12 fees, not the prototype's sample rates.

Show inline field errors with persistent labels and text/icon feedback. Declines
preserve shipping and bag contents. Review includes the already-issued retry key;
stock/price conflicts return to the corrected bag with an explanation. Confirmation
uses session-owned order snapshots, `H-YYYYMMDD-NNNN` and the delivery estimate.
Never fabricate a successful order to match the
reference or retain entered card details in browser storage.

The name-on-card field reflects the already validated shipping name read-only;
Back to Shipping edits it, with no second stored identity. Optional address line 2
comes from the order schema. No “remember on this device” checkbox is offered:
shipping already lasts only for this session, with no persistent-device feature.
These data/privacy adaptations and binding Luhn/CVC rules are not permission
to change the reference's component styling.

Checkout overhaul (2026-12-05, user request; supersedes the reference stepper/summary
styling above): every step and the confirmation use `CheckoutShell`
(`components/checkout/CheckoutParts.tsx`, CSS `.hx*` in habi-v3.css). Enclosed header
(`StorefrontLayout checkout`): brand, Secure checkout, EN/FIL; no store nav, bag, chat or
woven footer. Split surface from 896 px: form column on white (max 560 px), summary on a
cream panel to the screen edge (sticky); below 896 px a summary band under the header
(`<details>`, height-animated where supported). Three-step track (Shipping, Payment,
Review; finished steps link back). Shipping groups Contact then Delivery address.
Payment methods are one connected radio group (Card, Transfer, Cash) whose chosen row
opens its panel in place; card number/expiry format as typed. Review is one recap block
(Contact, Ship to, Delivery, Payment) with Edit links. Actions: primary on the right,
back link on the left; stacked, primary first, on phones. Confirmation: check, title,
reference card, note, recap, Track order; ordered items on the summary panel.

### Admin (`/admin`, R18–R23)

Follow the published Admin application example and Admin components: no storefront
header/footer and no woven textures behind data. A 232 px surface sidebar (woven mark,
22 px wordmark, Admin tag, 40 px items with icon + label, inverted current item, Log out
pinned last) appears from the 896 px container breakpoint; below it the same items form a
horizontally scrolling row and tables scroll inside their bordered frame. No demo-data
notice (D7).

Dashboard: four metric cards (Active products, Units in stock, Low or sold out with the
threshold caption, Orders to fulfil), low-stock alerts with Adjust and the recent-orders
table. Products and Inventory: "Filter by name" + Stock status filters, the published tables
(thumbnail/name/category/price/status/edit; on-hand count + stock bar/status/Adjust stock),
the Edit product dialog and the two-step Adjust stock → Confirm stock change dialog. Orders:
Status filter and table; Stock audit: direction-icon rows with signed change, old → new,
reason · actor and time. Order status chips are icon + label; paid reads "Paid".

Real-data adaptations, not visual changes: Add product (primary small action beside the
heading) and every R20 field in the 520 px product dialog (SKU, threshold, material and
place-of-make labels, dimensions, 3D model, existing illustration); "Archived" filter
and chip; From/To date filters; data-driven captions ("N placed today"); an order detail
page composed from the same panels/table/chips with one-step fulfilment and the destructive
cancel dialog; the sign-in panel composed from the admin lockup, Password field with Show
and checkout's alert. The reference's "Packing" label is shown as the stored status
"Packed". Orders use real `H-YYYYMMDD-NNNN` numbers, never sample data.

### PRD 2.0 screens (BUILD M10–M14)

Status: **M10 storefront, M12 weaver and M13 admin screens implemented** (see the "Implemented in"
blocks below), including the M14 language switch. The published reference has no screens for these
features. Compose them only from existing tokens, `.btn`/`.input`/`.chip`/`.link` roles,
the catalog card, product open sections, checkout panels and the admin shell/tables/dialog
(§5). Add no new color tokens, fonts or decorative textures behind data. D7 copy rules apply:
headings stand alone; no "sample", "demo" or "simulated" wording in the UI, although the
content is sample content (PRD §2). Review every new screen with the review-screen guide
at 1440, 768 and 360 px. Record new APIs in §5 when they ship.

- **Shell (R30, R31, R33):** desktop links become Discover / Collection / Weavers / Journal;
  the mobile drawer lists the same. A compact EN | FIL language control sits beside search
  (native POST form, `aria-pressed` on the active language, visible text labels, no flags).
  The footer link row adds Weavers, Journal and Track order.
- **Product story (R29):** an open section titled with the weaver's name, using the existing
  labeled data rows: Weaver (link to profile), Community, Region, Fiber, Technique; then the
  story as body text (max 68ch). It sits after Materials and before Dimensions. Products
  without story data omit the section, never show placeholders. The rule against inventing maker,
  technique or provenance still holds: show only stored R29 data.
- **Catalog filters (R2):** material (fiber) and region selects join search/category/sort; at
  768 px use a 2:1:1:1:1 grid that wraps to two rows; stacked below. Same GET semantics.
- **Meet the Weavers (`/weavers`, `/weavers/{slug}`, R30):** list uses the catalog grid with a
  4:5 portrait/illustration card (name, community · region). Profile: portrait left, name,
  data rows (Community, Region, Fibers, Techniques) and story right at 900 px; stacked below;
  then "Bags by {name}" with standard product cards. Portraits are illustrations, never photos
  of real people (PRD §8, §6 below).
- **Heritage Journal (`/journal`, `/journal/{slug}`, R31):** list of article cards (cover
  16:9, title, excerpt, date). Article: display title, date, cover, body at 68ch, and a
  "Sources" list of links styled with `.link`.
- **Checkout payment (R13):** a native radio group of three bordered option panels (Cash on
  delivery, E-wallet or bank transfer, Card) using `.check` semantics; the selected panel
  expands its subform: transfer shows the amount, sample account rows with copy buttons,
  sender reference field and file input with the admin upload hint pattern; card keeps the
  v1 card form. Errors stay inline. Works without JavaScript (all subforms visible, method
  chosen by radio).
- **Confirmation and tracking (R16, R32):** confirmation adds payment method/status rows and
  the reference number in a copyable field. `/track` is a narrow panel (reference number,
  email, Track order); results reuse the order summary panel plus a vertical status timeline
  (icon + label + timestamp per event, current step emphasized, text for every state).
- **Status chips (R22):** order statuses Pending, Confirmed, Packed, Shipped, Delivered,
  Rejected, Cancelled and payment statuses Unpaid, For verification, Paid, Rejected each have
  an icon + label using existing success/warning/error roles; never color alone.
- **Weaver module (`/weaver`, R34–R39):** reuse the admin shell with a "Weaver" tag instead of
  "Admin" and items Dashboard, My bags, Stock, Orders, Earnings, Profile, Log out. Tables and
  dialogs are the admin ones; listing status chips add Pending review and Deactivated. Earnings
  uses metric cards (Earned, Pending, Units sold, Your share 100%) above the itemized table.
- **Admin additions (R18, R22, R40–R43):** dashboard adds metric cards for Orders to confirm,
  Payments to verify and Sales (today / month); sidebar adds Weavers, Categories, Customers and
  Journal. Order detail groups items by weaver, shows the event timeline, proof image
  (opens full size in a dialog) and the allowed actions only (Confirm / Reject…, next status,
  Cancel…, Accept payment / Refuse payment…, Mark COD paid); destructive actions use the
  existing destructive dialog with a required reason.
  *Implemented in M13* with only existing classes and macros: a first row of metric cards
  (Orders to confirm and Payments to verify link to the filtered order list; Sales today and
  this month with an "overall" caption) above an orders-by-status chip row, then the v1 cards.
  Order list adds Payment and Method selects and a Payment column (payment chip + method).
  Order detail: weaver group rows (`bg-inset` row header with the thread icon and the group
  subtotal) inside the items table, a History list (UTC time, old → new, actor · note), a
  Payment panel with the proof thumbnail that opens full size in a new tab (not a dialog), and
  Reject/Cancel/Refuse as the destructive dialog with a required reason textarea. Products add a
  Weaver column, Pending review/Deactivated chips, an Approve action, a Heritage fieldset and a
  "Show a 3D model" checkbox in the product dialog. Weavers, Categories, Customers and Journal
  use the admin table; weaver and article forms are page panels composed like the weaver Profile
  (`views/admin/_error-summary.twig` shares the error alert); password, deactivate and category
  dialogs use `_dialog.twig`. Not yet reviewed in a browser (BUILD M13).

**Implemented in M10 (R2–R4, R29–R31)** — composed from the catalog card, product open
sections and breadcrumb; no new tokens or colors. New utilities in the `app.css` M10 block:
`aspect-[16/9]`, `max-w-[68ch]`, `object-cover`, `list-decimal`, `@5xl:grid-cols-3`, the 900 px
2:3 profile split and the 1024 px 2:1:1:1:1 filter grid.

| API / source | Contract |
|---|---|
| `views/macros/content.twig` | `paragraphs(text, class)`: escaped plain text, one `<p>` per blank-line block. `sources(text, class)`: one `<li>` per non-empty line in an `<ol>`; a last token starting with `http://`/`https://` becomes a `.link` with `rel="noopener"`; nothing renders for empty sources. Never renders stored HTML. Reusable by admin previews. |
| `storefront/_weaver-portrait.twig` | 4:5 framed portrait (`weaver`, `fiber_art`, optional `eager`): the stored photo/illustration, else the woven swatch of the weaver's first fiber; decorative (`alt=""`) because the name sits beside it. |
| `storefront/weavers.twig`, `weaver.twig` | List: catalog grid (2/3/4 columns), portrait, name (stretched link), community · region, fibers · techniques. Profile: breadcrumb, portrait left and name, labeled rows and story (68ch) right at 900 px (2:3), stacked below; "Bags by {name}" with `_product-card.twig`, omitted when empty. |
| `storefront/journal.twig`, `article.twig` | List: 1/2/3-column cards with a 16:9 cover (woven band when none), title link, excerpt and `<time>`. Article: 720 px column, breadcrumb, 30→48 px display title, date, optional cover, body at 68ch, "Sources" list (omitted when empty). |
| `product.twig` story and shipping | Story section between Materials and Dimensions, titled with the weaver's name ("Story" without a public weaver): Weaver (link), Community, Region, Fiber (omitted for "other"), Technique, story paragraphs; omitted when there is no data. Shipping cards come from `ShippingService` (`shipping_rates`, `free_shipping_above`). `product.has_3d` false drops the toggle, viewer, 3D dialog and import map; `product.js` then wires the gallery only. |
| Catalog filters | Material and Region selects after Category: 2:1:1 at 768 px (wrapping to a second row), 2:1:1:1:1 from 1024 px, stacked below; same native GET form and auto-submit. |
| Shell | Desktop nav and mobile drawer: Discover / Collection / Weavers / Journal (`active_nav` `weavers`/`journal`); footer adds Weavers and Journal after Track order. The language control is M14. |

**Implemented in M14 (R33, R26, N9)** — no new classes, tokens or colors.

| API / source | Contract |
|---|---|
| `layouts/_language-switch.twig` | EN \| FIL control: native `POST /lang` form (`csrf_token`, `return` = current path and query) with two submit buttons inside the product view-toggle frame (`rounded-control border-[1.5px] border-line-strong bg-raised p-0.5`); buttons are `h-9 px-2.5 text-caption font-semibold`, active `bg-ink text-inverse` with `aria-pressed="true"`, visible text labels (EN/FIL, `lang` set, full name as `title` and sr-only text), no flags. Placed beside search from the 768 px container breakpoint, in the mobile menu, and in the footer (the no-JS fallback on narrow screens, where the header menu needs JavaScript). Not yet reviewed in a browser. |
| Twig translation API | `t(key, params)`, `tn(key, count, params)`, `t_html(key, params)` (catalog text escaped; captured `{% set %}` markup inserted as-is), `locale()`, `local_date(value, format_key, tz)`, `i18n_json()`. `<html lang="{{ locale() }}">`. Every customer-facing word in `views/storefront`, `views/layouts`, `views/macros` and customer JS comes from `lang/{en,fil}.php`; brand and product names, prices and stored content are data. |
| `#i18n` JSON block | Rendered once by `base.twig` before the scripts: `js.*` catalog keys without the prefix. Customer scripts read it through a local `i18n(key, params)` helper; `BagViewer` takes its canvas labels as a third constructor argument. |

## 5. Implemented component APIs and compositions

| API / source | Contract |
|---|---|
| `.btn`, `.btn--primary`, `.btn--secondary`, `.btn--lg` | Reference native action/navigation treatments, states and dimensions. Use links for navigation, buttons for state. Disabled purchase actions explain why. |
| `.icon-btn` | 44 px named icon action; keep the label accessible and glyph decorative. |
| `.input`, `.field-label`, `.field-hint`, `.check` | Reference persistent labels, native field semantics, strong boundaries and focus treatment. |
| `.chip` + status roles | Stock icon + words; success, warning and sold-out/error pairs. No ratings or New badges. |
| `.link`, `.story-link` | Low-emphasis navigation; `.story-link` is the discovery story's underlined arrow link. |
| `icons.icon(name, size = 24, class = '')` in `views/macros/icons.twig` | Shared 1.75 px round-stroke family, with the reference's per-control sizes and optional utility classes. Only names defined in the macro are supported. |
| `_product-card.twig` | Catalog card; escaped ProductService data, exact price formatting, separate product destination and native Add to bag form with no nested controls. |
| `data-*` storefront controls | Progressive mobile navigation, home story motion (`data-reveal`, `data-story-weave`) and catalog GET submission; no framework or fake application state. |
| `product.js` + `BagViewer` | One real renderer, gallery/mode switching, persistent Peek inside / Back outside controls, live status, retry/fallback and native narrow-screen dialog. `setInside(inside, {animate})` emits `viewchange`; reset stays in the current inspection mode. |
| `cart.js` + `_cart-content.twig` | Native cart forms enhanced with authoritative server fragments; synchronized header count, drawer/page lines and totals, persistent stock notices, add feedback, named quantity/remove controls and accessible native dialog. |
| `checkout.js` + `checkout-{shipping,payment,review}.twig` | Native PRG forms, server-owned progress/totals, inline errors, first-error/step focus, visible busy status/spinner, reduced motion and card clearing on pagehide/pageshow. `_checkout-stepper.twig` and `_checkout-summary.twig` share responsive progress and native summary disclosure. |
| `order.twig` | Session-owned order snapshots, status and delivery estimate; no gateway or shipping action is fabricated. |
| `views/admin/layout.twig` + `_macros.twig` | Admin shell (sidebar/scroll nav, flash) and helpers: `money`, `stock_chip`, `status_chip`, `status_label`, `payment_chip`, `payment_label`, `method_label`, `listing_chip`, `active_chip` (M13), `input`, `select`, `field_error`, `pagination`, `flash`. Templates set `dialog_open` to make the shell `inert` behind a dialog. |
| `views/admin/_dialog.twig` (`{% embed %}`) | Published dialog anatomy (brown/45 scrim, surface panel, header with Close, scrolling body, page-coloured footer) as a server-rendered overlay reached by URL; optional wrapping form. Import macros inside each embed body. |
| `.btn--destructive` | Reference destructive action (Archive…, Cancel order) — white on status-error. |
| `admin.js` | Dialog initial focus (first invalid field, first field, else Close), Tab containment, Esc to the close URL; filter auto-submit; password Show/Hide; chosen-file name and early 2 MB warning. Everything works without it. |
| `.touch-target`, `.touch-link`, `.touch-stepper` (M7) | Coarse-pointer only: compact reference controls (`.btn--sm` too), inline text links and 44 px stepper buttons inside a 1.5 px border reach a 44 px touch target. Fine-pointer layouts keep the published sizes. Stretched card links already cover the whole card. |
| `views/layouts/base.twig` head blocks (M7, R26) | `title`, `description` (text only), optional `robots` and `og_type`; base renders the meta description, canonical, Open Graph/Twitter card (absolute `site_url` ~ `canonical_path`, `/assets/img/og-habi.png`) and favicons once. Session pages (bag, checkout, order) set `noindex`. |
| `ErrorHandler::page(status)` | Standalone 404/405/500 page with the storefront lockup, footer links and two recovery actions; no Twig, session or database, so it renders after failed initialization. |

Good navigation:

```html
<a class="btn btn--lg story-finale__action" href="/products">Shop the collection</a>
```

Bad: `href="#"` labeled Add to bag suggests an unavailable mutation; decorative textile
colors on competing buttons discard the reference's action hierarchy. Do not add
undocumented variants or recreate tokens in individual templates.

Checkout templates consume the published composition with real server state; admin
templates consume the published Admin example the same way.

## 6. Assets, fonts and provenance

The implementation ports the **rendered SVG artwork from the user-approved published
application**: `public/assets/img/reference/` contains the brand/tittle, hero panels,
process diagrams, four material swatches, divider, textile band and footer selvedge.
`public/assets/img/products/*.svg` uses that same published illustration family for the
existing fictional catalog. These are stylized illustrations, not photographs or proof
that an actual maker/material/origin exists. The old illustration direction is removed.
Supplied reference photographs remain inspiration only and are not published or traced.

PRD 2.0 (planned): weaver portraits and journal covers are original illustrations in the
same published family (or properly licensed images recorded in a table here with source and
license). They must not depict or name real people (PRD §8). Journal article text cites its
secondary sources on the page; quoted passages stay short and attributed.

Both font families retain their shipped SIL OFL 1.1 licenses in `public/assets/fonts/`.
Exact normal reference variants, downloaded 2026-11-09 from Google Fonts:

| Local file | Source |
|---|---|
| `bricolage-grotesque-latin-variable.woff2` | [Bricolage v9 Latin](https://fonts.gstatic.com/s/bricolagegrotesque/v9/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGIInE.woff2) |
| `bricolage-grotesque-latin-ext-variable.woff2` | [Bricolage v9 Latin-ext](https://fonts.gstatic.com/s/bricolagegrotesque/v9/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGGInHEVA.woff2) |
| `dm-sans-latin-variable.woff2` | [DM Sans v17 Latin](https://fonts.gstatic.com/s/dmsans/v17/rP2Hp2ywxg089UriCZOIHQ.woff2) |
| `dm-sans-latin-ext-variable.woff2` | [DM Sans v17 Latin-ext](https://fonts.gstatic.com/s/dmsans/v17/rP2Hp2ywxg089UriCZ2IHSeH.woff2) |

Latin-ext includes the peso glyph; the Latin subset includes dotless ı. All fonts are
local at runtime. This Make showcase supplies CSS/components, not native Figma variables
or component sets; do not claim those were created.

## 7. Verification and future changes

Follow [the screen review guide](../design-system/skills/review-screen/SKILL.md). Compare
actual native-width app screens at 1440, 768 and 360 px against the published components
for inner screens and against §4 for the discovery story, including reduced motion and
no-JS final states. A successful compile or token match does not establish fidelity.

Maintain keyboard access, visible focus, relevant 44 px icon targets, text/status cues,
reduced motion and WCAG AA contrast. Preserve original data/security requirements. Measure
actual foreground/background pairs and inspect the rendered surfaces; do not certify the
whole application from a palette table. Run directly affected service checks and exercise
the real UI. Current results and any precise differences belong in BUILD, not an invented
pixel-perfect claim.

Later changes must update the canonical source and affected consumers together. Do not
add old-token aliases, alternate mobile navigation, local color guesses, eyebrows, filler
subtitles or demo notices.
