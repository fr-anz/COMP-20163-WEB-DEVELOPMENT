# COMP-20163-WEB-DEVELOPMENT

Purpose: **Habi**, a heritage-driven e-commerce prototype (Group 1 proposal; one maintainer, D10) selling
sample native-weaver bags: 3D viewer, weavers, journal, simulated COD/transfer/card checkout, tracking,
EN/FIL, weaver + admin modules. Docker on Google Cloud e2-micro (Render alt).
Completion = live habi.theavenir.dev + PRD 2.0 R#/N# verified + evaluation (M15, open; docs/BUILD.md).
Constraints: Laravel 13 + Inertia 3 + React/TS (D11), PSR-12, no real payments, no secrets in repo;
follow .context/rules.md; PRD owns R# IDs.
Commands: `composer install && npm install`; `.env` per README; `php artisan migrate && php artisan db:seed`;
`composer run dev`; `php artisan test`; `vendor/bin/pint --test`; `npx tsc --noEmit`; `npm run build`;
`docker build -t habi .`. `php artisan migrate:fresh --seed` wipes data. Deploy: README Deploy. Git flow: BUILD §3.

## When to read

- Writing a checkpoint or other context: [protocol](protocol.md)
- Revisiting a consequential choice: [decisions](decisions.md)
- Citing past findings or checks: [knowledge](knowledge.md)
- Requirements, design reasons, design rules, open work: docs/PRD.md, docs/SDD.md, docs/DSD.md, docs/BUILD.md
