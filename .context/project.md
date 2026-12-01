# COMP-20163-WEB-DEVELOPMENT

Purpose/completion criteria: build **Habi** — heritage-driven Laravel + Inertia/React e-commerce prototype (Group 1 proposal; one maintainer, D10)
selling sample native-weaver bags as museum-style artifacts: 3D viewer, weavers, journal, simulated COD/transfer/card
checkout, tracking, EN/FIL, weaver + admin modules; Docker on Google Cloud e2-micro (Render alt).
Completion = live habi.theavenir.dev + PRD 2.0 R#/N# verified + evaluation (M15). M0–M14 implemented, ported to Laravel
(D11, L0–L8); M15 open; status in state.md and docs/BUILD.md.
Constraints/conventions: PHP 8.3+ Laravel 13 + Inertia 3 + React/TS (D11, docs/MIGRATION.md), Composer/npm allowed, PSR-12, no real
payments, no secrets in repo; follow .context/rules.md; docs pipeline in docs/ (PRD owns R# IDs).
Structure: routes/{web,admin,weaver}.php, app/Http (controllers, middleware), app/Services, app/Database +
database/migrations (schema), database/seeders, resources/js/Pages (React), lang/{en,fil}.json, tests/.
Planning docs in docs/; PRD owns R# IDs, DSD owns visual/asset policy and implemented shell APIs.
Commands: `composer install && npm install`; `.env` per README; `php artisan migrate && php artisan db:seed`;
`composer run dev`; `php artisan test`; `vendor/bin/pint --test`; `npx tsc --noEmit`; `npm run build`; `docker build -t habi .`.
`php artisan migrate:fresh --seed` wipes demo data. Deploy: README Deploy (docker/entrypoint.sh). Git flow: BUILD §4.

## When to read

- Writing a checkpoint or other context: [protocol](protocol.md)
- Revisiting a consequential choice: [decisions](decisions.md)
- Citing past findings or checks: [knowledge](knowledge.md)
- Laravel migration work: docs/MIGRATION.md
- Requirements/design/build details: docs/PRD.md, docs/SDD.md, docs/DSD.md, docs/BUILD.md, docs/USER-JOURNEY.md
