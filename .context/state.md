# State

Updated: 2026-12-01.
Objective: D11 Laravel + Inertia migration — done through L9 on branch `feat/laravel-inertia` (not merged, not deployed).
Progress: L0–L8 ported and cut over; L9 removed every Slim-build leftover (D12): plain Laravel admin/weaver controllers (PSR-7 adapter and packages gone), Laravel session/uploads in services, schema as a Laravel migration + seeder, Laravel localization (`lang/*.json`), typed React 3D viewer. docs/MIGRATION.md is the map.
Checks: 294 PHPUnit tests pass (also without `.env`); Pint, `tsc`, `composer validate --strict`, `npm run build` clean; curl drive of all 57 screens + React render of each, no errors; old-database copy migrates with data kept. Not run: real browser (Playwright download blocked), `docker build` (no local daemon).
Blocker/next: owner review → merge to `dev` (CI builds/boots image) → backup `/srv/habi/data` → release; manual browser pass (3D viewer, dialogs, 360 px). Still open: M15, Filipino review.
