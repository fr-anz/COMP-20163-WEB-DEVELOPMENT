# DSD — Habi Design System

Version 3.0 · 2026-12-05. Earlier versions (the Twig-era screen contract and component tables) are
in git history.

## Authority

- **Storefront look:** the Figma "HABI v3" page (file v2-Habi, node 189:4959), implemented in
  `resources/css/habi-v3.css` on top of the older reference tokens in `resources/css/app.css`.
- **Inner screens without a v3 frame** (admin, weaver portal, dialogs) follow the
  [published Habi UI](https://fit-igloo-66636772.figma.site/) and reuse existing classes.
- **Requirements** (what a screen must show) are in [PRD.md](PRD.md); where a design and the PRD
  disagree on data (fees, order numbers, stock rules) the PRD wins.

## Rules checked by tests

`tests/Conventions/StylesTest.php` fixes the `--color-*` token set, bans global smooth scrolling
and browser storage. `tests/Conventions/CopyRulesTest.php` bans demo/sample/simulated wording in
the language catalogs. `tests/I18n/*` keep every customer-facing string in both catalogs.

## Judgment calls (not checkable by code)

- **Copy (D7).** Headings stand alone: no eyebrows, kickers or explanatory subtitles. Keep only
  text that carries data or a decision (prices, stock, labels, errors, statuses).
- **Status is icon + text**, never color alone. Decorative yellow/blue/green never becomes a
  competing primary action.
- **Compose, don't invent.** New screens reuse existing classes and components (`.btn`, `.input`,
  `.chip`, `.link`, `ProductCard`, `StockChip`, `OrderLabels`, `CheckoutParts`, the admin shell).
  No new fonts, color tokens or textures behind data.
- **Motion.** Pressable controls answer on `:active` (`scale(.97)`, icon buttons `.95`). Hover
  movement sits behind `@media (hover: hover) and (pointer: fine)`. UI motion stays under 300 ms,
  except side panels (open 360 ms on `--ease-drawer`, close 200 ms) and toasts (rise 400 ms, fade
  200 ms, always a close button). Reduced motion keeps fades and drops travel. Motion never gates
  content.
- **Checkout** (2026-12-05): every step and the confirmation use `CheckoutShell`
  (`resources/js/components/checkout/CheckoutParts.tsx`, `.hx*` classes): enclosed header (brand,
  Secure checkout, EN/FIL; no store nav, bag, chat or footer); form column plus a cream summary
  panel from 896 px, a collapsible summary band below it; primary action right, back link left.
- **Accessibility.** Keyboard access, visible focus, 44 px touch targets for icon controls, WCAG AA
  contrast measured on the real rendered pairs, no horizontal scroll at 360 px.

## Assets and provenance

- Fonts are local (`public/assets/fonts/`): DM Sans and Bricolage Grotesque (SIL OFL 1.1, from
  Google Fonts), Agile and Blacksword (licenses beside them). Nothing loads from a font CDN.
- Product photos and the four GLB models (`public/assets/models/`, built per
  [BLENDER-3D-HANDOFF.md](BLENDER-3D-HANDOFF.md)) are sample content. Supplied reference
  photographs are inspiration only and are never published or traced.
- Weaver portraits and journal covers must not depict or name real people (PRD §8). Journal
  articles cite their secondary sources on the page.

## Reviewing a screen

Open each changed screen in a browser at 1440, 768 and 390 px, in English and Filipino, and compare it
with its Figma v3 frame. Tests and builds do not show how a screen looks; say which screens you did not check.
