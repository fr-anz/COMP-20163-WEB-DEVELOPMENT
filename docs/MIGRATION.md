# Laravel + Inertia migration

| | |
|---|---|
| Status | L0–L9 done on branch `feat/laravel-inertia` (2026-12-01); not yet merged or deployed |
| Decision | D11 and D12 in `.context/decisions.md` |
| Stack | Laravel 13 · Inertia 3 · React 19 + TypeScript · SQLite · Vite |
| Rule | Behaviour stays the same. PRD 2.0 (R#/N#) is the spec; this was a port, not a redesign. |

## Why

The professor now allows languages other than PHP. The owner chose to stay in PHP but to move from Slim to Laravel, because Slim
required hand-written plumbing (sessions, CSRF, translations, migrations, admin screens) that is hard to read and maintain.
Inertia lets pages be written as React components while routing, validation, auth and data stay in Laravel.

The Slim app remains in git history (`dev` at adac949) and on the live server until this branch is released.

## Where things are now

| Slim app | Laravel app |
|---|---|
| `migrations/*.sql`, `Initializer`, `HeritageUpgrade` | One migration, `database/migrations/…_create_habi_schema.php`, with every table written out (CHECK constraints need SQL). On a database from before this release it also runs `App\Database\SchemaV2Upgrade`, which rebuilds v1 products/orders in place. |
| `Bootstrap/Seeder.php`, `SampleContent`, `ProductCatalog` | `database/seeders/DatabaseSeeder.php` (DB facade, one transaction, only when there is no administrator) with `SampleContent` and `ProductCatalog` beside it |
| `src/Services/*` | `app/Services/*`: the business rules, querying SQLite through Laravel's PDO handle; session state through Laravel's session; uploads as Laravel `UploadedFile` |
| `src/Controllers/*` + `*Routes.php` | `routes/web.php`, `routes/admin.php`, `routes/weaver.php` + plain Laravel controllers (`Request` in, Inertia page or redirect out). Admin and weaver screens share `App\Http\Controllers\Staff\StaffController`: flash notices, and failed forms via Laravel's error bag and old input. |
| `CsrfMiddleware`, `Session`, `AdminAuthMiddleware`, `WeaverAuthMiddleware` | Laravel's CSRF and sessions; `AdminAuth`, `WeaverAuth` and `NoIndex` middleware |
| `Translator`, `LocaleMiddleware`, `lang/*.php` | Laravel localization: `lang/en.json`, `lang/fil.json` (`:name` placeholders, `.one`/`.other` plurals), `__()`, `App\Support\Locale`, `SetLocale` middleware; the active strings are shared to React and read with `t()`/`tn()` |
| `views/**/*.twig` | `resources/js/Pages/**/*.tsx` + layouts and components |
| `public/assets/js/*.js` | React components and hooks; the 3D viewer is `components/ProductViewer.tsx` around `viewer/viewer3d.js` and `viewer/bagFactory.js` (Three.js 0.160.1 from npm) |
| `public/assets/css/app.css` | `resources/css/app.css` (see "CSS" below) |

## Phases

| Phase | Scope | PRD |
|---|---|---|
| **L0** ✅ | Laravel + Inertia + React/TS skeleton, Habi CSS, fonts and images | — |
| **L1** ✅ | Schema, services, seeders; 197 service/schema/i18n tests | N7 |
| **L2** ✅ | Shell layout, EN \| FIL, server-printed SEO tags, error pages, hard-coded-text check | R26, R33, N1 |
| **L3** ✅ | Storefront: home story, catalog + filters, product page with the 3D viewer, weavers, journal, uploads | R1–R6, R29–R31 |
| **L4** ✅ | Cart (drawer, toasts, one change at a time), checkout (COD, transfer + proof, card simulator), order page, tracking | R7–R16 |
| **L5** ✅ | Admin: sign-in, dashboard, products, inventory, audit, orders and payment transitions, proofs, weavers, categories, customers, journal | R17–R23 |
| **L6** ✅ | Weaver portal: own bags, stock, availability, orders without customer contacts, earnings, profile | R34–R37, N10 |
| **L7** ✅ | Parity pass (table below); Filipino server messages; all 57 screens rendered from a running server | N# |
| **L8** ✅ | Cutover to the repository root; two-stage Dockerfile; `docker/entrypoint.sh`; CI, Render and README | N6 |
| **L9** ✅ | Nothing left from the Slim build: plain Laravel controllers for admin/weaver (the PSR-7 adapter and its two packages removed), Laravel session and uploads in the services, the schema as a Laravel migration + seeder, Laravel localization instead of the custom translator, a typed React 3D-viewer component instead of the old DOM script | — |

## Verification (2026-12-01, after L9)

- 294 PHPUnit tests pass (`php artisan test`, also without a `.env`); Pint, `tsc` and `composer validate --strict` are clean;
  `npm run build` succeeds.
- A running server on a fresh database was driven with curl through all 57 screens and the main flows (add to bag,
  shipping errors, card decline then approval, place order, EN → FIL, tracking, admin and weaver sign-in and every screen).
  No server errors were logged. Each captured page was rendered with React in Node without errors or raw translation keys.
- A copy of a database made by the Slim app migrated in place with its products and administrator kept and nothing reseeded.
- **Not checked:** a real browser (Playwright's browser download could not be fetched here). Client-side behaviour — the 3D
  viewer, story motion, dialog focus, toasts, the 360 px layout — has not been seen running and needs a manual pass.

## Behaviour notes

- Laravel's `TrimStrings` and `ConvertEmptyStringsToNull` middleware are off: the services trim and validate raw strings
  themselves (an empty optional address line is a valid `""`).
- A failed form re-shows its page with status 200 and Laravel's errors (Inertia's way). Tracking keeps 404/422/429 +
  `Retry-After` for plain page loads; Inertia visits always get 200, because Inertia shows non-2xx answers as an error dialog.
- Cart changes answer with a redirect back and a one-time `toast`; the bag is a shared prop, so the badge, drawer and cart
  page always show the server's cart.

## Decisions

- **CSS.** `app.css` is the reference's Tailwind v4 *output*: only the utility classes already in use exist. The React pages
  use those same classes. New UI reuses them or adds rules to `app.css`; turning it back into a Tailwind source is optional.
- **SEO.** Pages pass a `meta` prop and `app.blade.php` prints the title, description and Open Graph tags into the server
  HTML (R26). Inertia SSR (a Node process) is not used; it would strain the e2-micro VM.
- **No-JavaScript fallbacks.** Inertia pages need JavaScript. The PRD does not require a no-JavaScript mode.
- **Production server.** PHP's built-in server with Laravel's router script and four workers (`php artisan serve` is not used:
  it does not pass the container's environment to its child server).

## Test parity with the Slim suite

| Slim test | Now |
|---|---|
| `Services/*`, `Support/PlainTextTest`, `I18n/CatalogParityTest` | same files in `tests/`, on the Laravel database and language files |
| `Bootstrap/*` | `tests/Schema/*`: first install, preservation, refused seed, v1 and pre-M6 upgrades through the Laravel migration |
| `Services/CheckoutFlowTest`, `CheckoutV2FlowTest` | `tests/Http/CheckoutFlowTest` |
| `Http/LanguageSwitchTest`, `Middleware/LocaleMiddlewareTest`, `Middleware/ErrorHandlerTest` | `tests/Http/ShellTest` |
| `Http/HeritagePagesTest`, `Http/FilipinoPagesTest` | `tests/Http/StorefrontPagesTest`, `tests/Http/FilipinoFlowTest` |
| `Http/AdminRoutesTest`, `Middleware/AdminAuthMiddlewareTest` | `tests/Http/AdminRoutesTest` |
| `Http/WeaverRoutesTest`, `Middleware/WeaverAuthMiddlewareTest` | `tests/Http/WeaverRoutesTest` |
| `I18n/HardcodedStringsTest` | same check over the customer `.tsx` files |
| `Support/TranslatorTest` | `tests/Support/LocalizationTest` |
| `Views/ContentMacrosTest`, `Support/EnvTest`, `TranslationExtensionTest`, `Console/ReseedCommandTest`, the cart CSRF test | dropped with the code they tested (React escaping, Laravel env/CSRF, `db:seed`) |

## Releasing (owner steps, not done)

1. Review and merge this branch into `dev` (CI runs the checks and builds and boots the image).
2. Before releasing `dev` → `main`: copy `/srv/habi/data` off the VM. The entrypoint also writes
   `app.sqlite.pre-laravel-<time>` on the first start, but an off-machine copy is the real backup.
3. Release `dev` → `main`; the deploy job runs `deploy/gce/update.sh`, which rebuilds with the new Dockerfile.
4. Check the live site in a browser (see "Not checked" above).
