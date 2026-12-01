# State

Updated: 2026-12-01.
Objective: D11 Laravel + Inertia migration — done through L8 on branch `feat/laravel-inertia` (not merged, not deployed).
Progress: commits L0–L8: schema/services/seed (L1), shell+SEO+EN/FIL (L2), storefront (L3), cart/checkout/track (L4), admin (L5), weaver (L6), parity (L7), cutover to repo root + Docker/CI/Render/README (L8). Slim app removed from the tree; it remains on `dev`/`main`.
Checks: 296 PHPUnit tests pass (also without `.env`); Pint, `tsc`, `composer validate --strict`, `npm run build` clean; curl drive of all 57 screens + React server-render of each, no errors; entrypoint run locally on a Slim DB copy (backup, migrate, no reseed, https canonical). Not run: real browser (Playwright download blocked), `docker build` (no local daemon).
Blocker/next: owner review → merge to `dev` (CI builds/boots image) → backup `/srv/habi/data` → release; manual browser pass (3D viewer, dialogs, 360 px). Still open: M15, Filipino review.
