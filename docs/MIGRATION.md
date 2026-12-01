# Laravel + Inertia migration plan

| | |
|---|---|
| Status | L0 skeleton done on branch `feat/laravel-inertia` (2026-12-01) |
| Decision | D11 in `.context/decisions.md` |
| Target | Laravel 13 · Inertia 3 · React 19 + TypeScript · SQLite · Vite |
| Rule | Behaviour stays the same. PRD 2.0 (R#/N#) is the spec; this is a port, not a redesign. |

## Why

The professor now allows languages other than PHP. The owner chose to stay in PHP but to move from Slim to Laravel, because Slim
required hand-written plumbing (sessions, CSRF, translations, migrations, admin screens) that is hard to read and maintain.
Inertia lets pages be written as React components while routing, validation, auth and data stay in Laravel.

## Layout during the migration

- The new app lives in `laravel/`. The Slim app at the repository root stays untouched, keeps passing CI and stays deployed.
- The Slim code is the reference: each phase ports one area, with its tests, and checks it against the Slim behaviour.
- Cutover (L8): move `laravel/` to the root, delete the Slim app, and update Docker, CI and docs in one change.

## Mapping

| Slim app | Laravel app |
|---|---|
| `migrations/*.sql`, `HeritageUpgrade.php` | `database/migrations/*` with the **same table and column names**, so the production SQLite file can be copied over at cutover |
| `seed/`, `Bootstrap/Seeder.php`, `SampleContent.php` | `database/seeders/*` |
| `src/Services/*` (raw PDO) | `app/Models/*` (Eloquent) + `app/Services/*` for the business rules (stock, orders, transitions, earnings) |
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
| **L1** | Schema as Laravel migrations, Eloquent models, seeders (4 products, weavers, journal); data-copy check against a Slim SQLite file | N7 |
| **L2** | Shell layout (header, footer, cart drawer, language switch), SEO meta, error pages, EN/FIL | R26, R33, N1 |
| **L3** | Storefront: home story, catalog + filters, product page with the 3D viewer, weavers, journal | R1–R6, R29–R31 |
| **L4** | Cart and checkout v2 (COD, transfer, card simulator), order page, tracking | R7–R16 |
| **L5** | Admin: login, dashboard, products, orders and payment transitions, proofs, weavers, categories, customers, journal | R17–R23 |
| **L6** | Weaver portal: login, listings, stock, orders, earnings, profile | weaver R# |
| **L7** | Parity pass: every Slim test has a Laravel counterpart; 360 px and keyboard checks | N# |
| **L8** | Cutover: move to root, Dockerfile (PHP 8.3+, Node build stage), CI, deploy, production data copy with backup | N6 |

## Decisions to make on the way

- **CSS (before L2).** `app.css` is a frozen Tailwind v4 *output* file: only the utility classes already used by the Twig views
  exist. React pages may only use those classes until the file is turned back into a Tailwind v4 source (`@theme` tokens from
  the `theme` layer, components kept, utilities generated). Recommended: do that conversion at the start of L2.
- **SEO (L2).** Inertia renders pages in the browser. R26 needs title, description and Open Graph tags in the server HTML.
  Plan: pages pass a `meta` prop and `app.blade.php` prints the tags; Inertia SSR (a Node process) is not needed and would
  strain the e2-micro VM.
- **No-JavaScript fallbacks.** The Slim app works without JavaScript; Inertia pages do not. The PRD does not require it, so this
  is accepted unless the owner says otherwise.
- **Server for production (L8).** Laravel 13 needs PHP 8.3+. Options: `php artisan serve` with `PHP_CLI_SERVER_WORKERS` (closest
  to today) or FrankenPHP. Choose at L8.

## Commands (in `laravel/`)

```sh
composer install && npm install
cp .env.example .env && php artisan key:generate   # first time only
php artisan migrate
composer run dev        # Laravel server + Vite dev server
npm run build           # production assets
php artisan test
npx tsc --noEmit        # TypeScript check
```
