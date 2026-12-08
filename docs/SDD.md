# SDD — Habi System Design

Version 3.0 · 2026-12-05. Requirements (R#/N#) live in [PRD.md](PRD.md). The code and its tests
are the description of the system; this file keeps only the reasons and invariants the code cannot
state on its own. Earlier versions (Slim/Twig, schema and endpoint tables) are in git history.

## Stack and why

Laravel 13 + Inertia 3 + React 19/TypeScript, SQLite, Vite, Three.js (D11). Pages are React
components; routing, validation, sessions and data stay in Laravel. One maintainer (D10).

- **SQLite, not MySQL.** Zero-setup locally and on one e2-micro VM; the database is a file on the
  mounted volume (`/srv/habi/data` → `/app/data`). Table names and SQL are MySQL-compatible.
- **Services hold the SQL** (`app/Services`) on Laravel's PDO handle and return plain arrays; there
  is no Eloquent model layer. CHECK constraints need raw SQL, so the schema is one hand-written
  migration (`database/migrations/2026_12_01_000000_create_habi_schema.php`) plus
  `app/Database/SchemaV2Upgrade.php` for databases from before PRD 2.0.
- **No Inertia SSR.** A Node process would strain the e2-micro; Blade prints the `meta` prop (title,
  description, Open Graph, robots) into the server HTML instead (R26).
- **Octane on RoadRunner**, in production (`docker/entrypoint.sh`, four workers, each replaced
  after 500 requests) and in development (`composer run dev`, with file watching), so both run the
  same way (N6). The app boots once per worker: measured in production mode, a page answers in
  about 5–9 ms instead of 10–14 ms on PHP's built-in server. RoadRunner rather than FrankenPHP
  because it runs the same PHP 8.5 build and extensions as CI; Swoole would need an extension.
  Octane resets Laravel's own state between requests, so app code must not keep request data in
  static properties or singletons (none does; services are bound per resolve).
- **Two caches, both keyed on data, not cleared by hand.** Storefront catalog reads go through
  `app/Support/CatalogCache.php`; SQLite triggers bump a catalog version on every write to the
  catalog tables, whatever code path makes it (`database/migrations/2026_12_06_000000_track_catalog_changes.php`).
  The first full HTML load of a public page can come from `spatie/laravel-responsecache`, only for
  a visitor whose page would not differ (empty bag, no notice or errors; see
  `app/Http/ResponseCache/StorefrontCacheProfile.php`), keyed by language, catalog version and
  build.
- **`TrimStrings` and `ConvertEmptyStringsToNull` are off** (`bootstrap/app.php`): services trim and
  validate raw input themselves, and an empty optional field is a valid `""`.

## Invariants

Each line names the tests that hold it. Change the test before changing the rule.

| Invariant | Why | Tests |
|---|---|---|
| Money is integer centavos everywhere | No float rounding in totals | `CartServiceTest`, `ShippingServiceTest` |
| Every stock or order write is one `BEGIN IMMEDIATE` transaction with a guarded `UPDATE … WHERE id = ? AND status = ?` (or stock check) | SQLite has no row locks; a stale or concurrent write must affect zero rows, never oversell | `PlacementV2Test`, `OrderTransitionTest`, `StockServiceTest` |
| Reject and cancel restore stock with one `stock_audit` row per item and an `order_events` row | Stock and history must agree (R18, R44) | `OrderTransitionTest` |
| Order statuses: `pending → confirmed → packed → shipped → delivered`; `pending → rejected`; `confirmed/packed → cancelled`. `delivered`, `rejected`, `cancelled` are terminal. Payment status is separate | PRD R13, R15, R22 | `OrderTransitionTest`, `AdminOrderServiceTest` |
| Order numbers `H-YYYYMMDD-NNNN` are allocated inside the write transaction. They are guessable, so the confirmation page also requires session ownership and tracking also requires the checkout email | R10, R32 | `CheckoutFlowTest`, `TrackingServiceTest` |
| Sign-in and tracking lock a key (email or reference + client IP) for 60 s after 5 failures | Brute-force limit with no accounts (N2, R32) | `AuthServiceTest`, `TrackingServiceTest` |
| Weaver routes filter by owner in SQL and answer 404 for another weaver's resource | Role separation (N10) | `WeaverRoutesTest` |
| Uploads: type detected from bytes (JPEG/PNG/WebP), ≤ 2 MB, random name, stored outside `public/`; payment proofs are served only to signed-in admins | N11 | `ImageUploadServiceTest`, `PaymentProofServiceTest` |
| Card numbers are never stored (last 4 + brand only); no gateway is ever called | N3, N4 | `PaymentSimulatorTest`, `CheckoutFlowTest`, `StylesTest` |
| Customer-facing text comes from `lang/en.json` and `lang/fil.json`, with identical keys | N9 | `HardcodedStringsTest`, `CatalogParityTest` |
| A failed form re-renders with status 200 (Inertia shows non-2xx as an error dialog). Plain `/track` loads keep 404/422/429 + `Retry-After` | Inertia constraint | `CheckoutFlowTest`, `FilipinoFlowTest` |
| The chatbot answers only from `resources/chatbot/guide.md` and public catalog text, is off without the active provider's key (`GROQ_API_KEY` by default), and is throttled 6/min per visitor and 30/min site-wide | D13, R45 | `ChatEndpointTest`, `tests/Services/Chat` |

## Known gaps

- Unverified transfer orders hold stock until an admin rejects them (PRD §8: statuses are manual).
- The MySQL path is untested; it needs the CHECK constraints and `BEGIN IMMEDIATE` replaced.
