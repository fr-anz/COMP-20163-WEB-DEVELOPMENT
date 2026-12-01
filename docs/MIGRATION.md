# Laravel + Inertia migration plan

| | |
|---|---|
| Status | L0–L8 done — cutover committed on `feat/laravel-inertia`; not yet merged or deployed on branch `feat/laravel-inertia` (2026-12-01) |
| Decision | D11 in `.context/decisions.md` |
| Target | Laravel 13 · Inertia 3 · React 19 + TypeScript · SQLite · Vite |
| Rule | Behaviour stays the same. PRD 2.0 (R#/N#) is the spec; this is a port, not a redesign. |

## Why

The professor now allows languages other than PHP. The owner chose to stay in PHP but to move from Slim to Laravel, because Slim
required hand-written plumbing (sessions, CSRF, translations, migrations, admin screens) that is hard to read and maintain.
Inertia lets pages be written as React components while routing, validation, auth and data stay in Laravel.

## Layout during the migration

- L0–L7 built the new app in `laravel/` beside the Slim app; L8 moved it to the repository root and removed the Slim app.
- The Slim code remains the reference in git history (`dev` at adac949) and on the live server until this branch is released.

## Mapping

| Slim app | Laravel app |
|---|---|
| `migrations/*.sql`, `Initializer`, `HeritageUpgrade.php` | `database/sql/*.sql` + `app/Schema/*`, run by one Laravel migration (`create_habi_schema`). Same tables and columns; an existing Slim database (v1 or v2) is upgraded in place, never reseeded. |
| `Bootstrap/Seeder.php`, `SampleContent.php`, `ProductCatalog.php` | `app/Seed/*`, called by `DatabaseSeeder` only when there is no administrator yet |
| `src/Services/*` (raw PDO) | `app/Services/*`, moved **unchanged** (namespace only) and given Laravel's SQLite PDO handle. Behaviour and their tests stay identical; queries can move to Eloquent later where that makes them easier to read. |
| `src/Controllers/*` + `*Routes.php` | `routes/web.php` + `app/Http/Controllers/*` + Form Requests for validation |
| `CsrfMiddleware`, `Session`, `AuthService` | Laravel's built-in CSRF, sessions, rate limiting and auth guards (`admin`, `weaver`) |
| `Translator`, `LocaleMiddleware`, `lang/*.php` | `lang/en`, `lang/fil` + a locale middleware; the active catalog is shared to React as an Inertia prop |
| `views/**/*.twig` | `resources/js/Pages/**/*.tsx` + shared layout components |
| `public/assets/js/*.js` | React components; `viewer3d.js` and `bagFactory.js` are wrapped, not rewritten |
| `public/assets/css/app.css` | `resources/css/app.css` (see "CSS" below) |
| `tests/**` (PHPUnit) | `tests/Feature/**` and `tests/Unit/**` (PHPUnit, `RefreshDatabase`) |

## Phases

Each phase ends with its ported tests passing, a `npm run build` and a manual check against the Slim page.

| Phase | Scope | PRD |
|---|---|---|
| **L0** ✅ | Laravel + Inertia + React/TS skeleton, Habi CSS, fonts and images, one test page | — |
| **L1** ✅ | Schema migration, services, translator, seeders; 197 ported service/schema/i18n tests pass; a copied Slim database migrates with its data kept | N7 |
| **L2** ✅ | Shell layout (header, mobile menu, footer, EN \| FIL), server-printed SEO tags, standalone error pages, `t()`/`tn()` for React, hard-coded-text check | R26, R33, N1 |
| **L3** ✅ | Storefront: home story (motion in `lib/storyMotion.ts`), catalog + filters, product page with the 3D viewer (`lib/productViewer.ts` + `viewer/*`, Three.js 0.160.1 from npm), weavers, journal, uploads | R1–R6, R29–R31 |
| **L4** ✅ | Cart (shared to every page, drawer, toasts, one change at a time), checkout v2 (COD, transfer + proof, card simulator), order page, tracking | R7–R16 |
| **L5** ✅ | Admin: sign-in, dashboard, products, inventory, audit, orders and payment transitions, proofs, weavers, categories, customers, journal (controllers run through `PsrAction`) | R17–R23 |
| **L6** ✅ | Weaver portal: sign-in, own bags (pending review), stock, availability, orders without customer contacts, earnings, profile | R34–R37, N10 |
| **L7** ✅ | Parity pass: every Slim test file is ported, replaced or dropped (table below); Filipino server messages tested; all 57 screens captured from a running server and rendered with React without errors | N# |
| **L8** ✅ | Cutover: Laravel app moved to the root, Slim app removed (kept in git history and on `dev`/`main`), two-stage Dockerfile (Node assets, `php:8.5-cli`), `docker/entrypoint.sh` (app key, one-time backup of a Slim database, migrate, seed-if-empty), CI and Render updated, README updated | N6 |

## Admin and weaver controllers

The Slim admin and weaver controllers are kept as they were (PSR-7 `request, response, args` methods; only return types
dropped) and live in `app/Http/Controllers/Admin` and `.../Weaver`. `App\Http\Staff\PsrAction` builds the PSR-7 request
from Laravel's, calls the method and converts the answer; `StaffResponder` renders `Pages/Admin/*` or `Pages/Weaver/*` with
the same flash/feedback session keys. This kept every rule and message identical; rewriting them as plain Laravel
controllers is optional clean-up for later.

## L7 verification (2026-12-01)

- 296 PHPUnit tests pass (`php artisan test`), TypeScript and Pint are clean, `npm run build` succeeds.
- A running server on a fresh seeded database was driven with curl through every screen and the main flows: add to bag,
  shipping errors, card decline then approval, place order, EN → FIL, tracking, admin sign-in and every admin screen,
  weaver sign-in and every weaver screen. No server errors were logged.
- Each of the 57 captured page objects was rendered with React (Inertia server rendering in Node). All render; no raw
  translation keys appear; the weaver order shows no customer name or address.
- **Not checked:** a real browser (the Playwright browser download could not be fetched here), so client-only behaviour
  — the 3D viewer, story motion, dialogs' focus handling, toasts, 360 px layout — has not been seen running. The markup and
  classes are the Slim app's, but this needs a manual browser pass before release.

## Behaviour notes

- Laravel's `TrimStrings` and `ConvertEmptyStringsToNull` middleware are removed: the ported services trim and validate raw strings themselves, as in Slim.
- Checkout feedback, retry and tracking pages keep the Slim status codes (422, 503, 404, 429 + `Retry-After`) for plain page loads; Inertia visits get 200, because Inertia shows non-2xx answers as an error dialog.
- Cart changes answer with a redirect back and a one-time `toast`; the bag itself is a shared prop, so the badge, drawer and cart page always show the server's cart.

## Decisions to make on the way

- **CSS (decided in L2).** `app.css` is a frozen Tailwind v4 *output* file: only the utility classes the Twig views used exist.
  The port copies the Twig markup and classes 1:1, so every class exists and nothing drifts. New UI after the migration
  either reuses existing classes or adds rules to `app.css`; turning it back into a Tailwind source is optional later work.
- **SEO (L2).** Inertia renders pages in the browser. R26 needs title, description and Open Graph tags in the server HTML.
  Plan: pages pass a `meta` prop and `app.blade.php` prints the tags; Inertia SSR (a Node process) is not needed and would
  strain the e2-micro VM.
- **No-JavaScript fallbacks.** The Slim app works without JavaScript; Inertia pages do not. The PRD does not require it, so this
  is accepted unless the owner says otherwise.
- **Server for production (decided in L8).** PHP's built-in server with Laravel's router script and four workers, as the
  Slim app ran (`php artisan serve` is not used: it does not pass the container's environment to its child server).

## Test parity

Ported in L1: `tests/Services/*` (except the two checkout-controller tests), `tests/Bootstrap/*` → `tests/Schema/*`,
`PlainTextTest`, `TranslatorTest`, `CatalogParityTest` (now scans `app/` and `resources/js/`).
Not ported, with where they go:

| Slim test | Replaced by |
|---|---|
| `Services/CheckoutFlowTest`, `CheckoutV2FlowTest` (drive the Slim controller) | `tests/Http/CheckoutFlowTest` (L4) |
| `Http/LanguageSwitchTest`, `Middleware/LocaleMiddlewareTest`, `Middleware/ErrorHandlerTest` | `tests/Http/ShellTest` (L2) |
| `Http/HeritagePagesTest`, storefront half of `FilipinoPagesTest` | `tests/Http/StorefrontPagesTest` (L3) |
| `Views/ContentMacrosTest` | dropped: React escapes text itself; `components/Content.tsx` keeps the same paragraph and source rules |
| `Http/AdminRoutesTest`, `Middleware/AdminAuthMiddlewareTest` | `tests/Http/AdminRoutesTest` (L5) |
| `Http/WeaverRoutesTest`, `Middleware/WeaverAuthMiddlewareTest` | `tests/Http/WeaverRoutesTest` (L6) |
| `I18n/HardcodedStringsTest` (scans Twig and customer JS) | same check over customer `.tsx` files (L2) |
| `CartServiceTest::testCsrfToken…`, `Support/EnvTest`, `TranslationExtensionTest`, `Console/ReseedCommandTest` | dropped: Laravel's CSRF, env, React `t()` and `db:seed` replace that code |

## Releasing (owner steps, not done)

1. Review and merge this branch into `dev` (CI runs the Laravel checks and builds and boots the image).
2. Before releasing `dev` → `main`: take a copy of `/srv/habi/data` on the VM. The entrypoint also writes
   `app.sqlite.pre-laravel-<time>` on the first start, but an off-machine copy is the real backup.
3. Release `dev` → `main`; the deploy job runs `deploy/gce/update.sh`, which rebuilds with the new Dockerfile.
4. Check the live site in a browser (the client-side checks listed under L7 have not been run yet).

## Commands

```sh
composer install && npm install
cp .env.example .env && php artisan key:generate   # first time only
php artisan migrate
composer run dev        # Laravel server + Vite dev server
npm run build           # production assets
php artisan test
npx tsc --noEmit        # TypeScript check
```
