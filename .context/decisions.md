# Decision history

## D1 — 2026-11-05 — accepted by user (via Q&A) — E-commerce platform decisions for Habi (then unnamed)
- **Decision:** PHP 8.2+ backend (course-required) with Composer, Slim 4 + Twig 3, PDO **SQLite** (WAL) as DB, server-rendered pages + vanilla JS ES modules, vendored Three.js for procedural 3D bags, Docker deploy to **Railway** (Render documented as alternative), SQLite on a mounted volume.
- **Reason:** PHP is mandated by COMP-20163; SQLite keeps dev zero-setup (`php -S`) while remaining portable to MySQL later; procedural 3D reduces dependence on third-party model files (asset rights still require review); Railway volume solves DB persistence for the "deploy to web" requirement.
- **Alternatives considered:** vanilla PHP without framework (rejected: more boilerplate for routing/CSRF), MySQL from day one (rejected: setup friction), GLB model downloads (rejected: licensing + no real "inside" view), client-side-only cart (rejected: weak inventory story).
- **Consequences:** SDD isolates SQLite-vs-MySQL differences in `OrderService`; the formerly open brand name is resolved by D4.
- **Source:** docs/PRD.md, docs/SDD.md, docs/BUILD.md (all 2026-11-05).

## D2 — 2026-11-05 — accepted by user — Commerce scope
- **Decision:** Guest checkout + admin login (no customer accounts); **simulated** card payment with Luhn test cards (`4242…` approve, `4000…0002` decline, `4000…9995` insufficient funds), card numbers never stored; inventory decrements atomically on simulated success; ~10 seeded products; admin CRUD/stock/orders.
- **Reason:** Covers full checkout experience + inventory system without real-payment/PII scope; atomic decrement prevents oversell.
- **Source:** docs/PRD.md R7–R23, N3–N4; docs/SDD.md §7–§9; docs/USER-JOURNEY.md J1–J3.

## D3 — 2026-11-05 — accepted by user — Design direction & team shape
- **Decision:** **Artisan-luxury Filipino** design direction (terracotta/sand/moss/gold, Fraunces + Inter); 4-person team with tracks A backend / B 3D / C storefront UI / D admin+DevOps; docs live in `docs/` as 5 markdown files; build phased by feature milestones M0–M8, no fixed deadline.
- **Status:** visual direction superseded by D4 on 2026-11-09; team shape superseded by D10 on 2026-11-21. Documentation layout and milestones remain current.
- **Source:** docs/DSD.md, docs/BUILD.md.

## D4 — 2026-11-09 — accepted by user — Habi identity, discovery & reference use
- **Decision:** adopt **Habi**, a contemporary Filipino craft direction. Canonical design and interview choices are in docs/DSD.md §§1–12; this replaces D3's visual direction, not the technical stack or simulated commerce/admin scope.
- **Reason/source:** user approved the direction brief after three interview rounds; wants handmade, contemporary, distinctly Filipino identity rather than generic e-commerce/editorial branding.
- **Asset boundary:** supplied images are inspiration and procedural-3D modeling references for the educational demo, not authorized publication assets or proof of product/maker ownership. DSD §9 governs generated/authorized website assets.
- **Consequences:** reconcile all five planning docs; brand naming is complete. Exact fonts/colors and original publishable assets remain implementation choices. No application implementation was requested or performed.

## D5 — 2026-11-10 — accepted by user (via Q&A) — M8 deployment configuration
- **Decision:** (1) start the built-in server with `public/index.php` as router (`php -S … -t public public/index.php`) in dev and the image; (2) configure Railway through one-time service settings documented in README, committing no `railway.json`; Render via `render.yaml`. **Part (2) superseded by D6.**
- **Reason:** PHP 8.2's server 404s dotted paths (`/uploads/<hex>.png`) without a router (php-src #12604); Railway Config as Code is deprecated, unavailable to new services and unread after 2026-12-01, while IaC would add npm plus a token.
- **Alternatives rejected:** extension-free upload URLs (data/template migration); `.railway/railway.ts` IaC.
- **Source:** issue #9; docs/SDD.md §12; README Deploy.

## D6 — 2026-11-10 — accepted by user (via Q&A) — Google Cloud e2-micro replaces Railway
- **Decision:** production runs on one Compute Engine `e2-micro` (Debian 13, `pd-standard`, static IPv4) using `deploy/gce/` (Compose: app + Caddy HTTPS for the owner's own domain, data in `/srv/habi/data`). GitHub Actions deploys `main` after CI over SSH; the key's forced command is `update.sh`, accepting only a SHA on `main`. Render stays the alternative.
- **Reason:** user chose the Always Free VM and own domain. External IPv4 is billed (~$3.65/month); the user's $10 credit covers it for about 2.7 months.
- **Alternatives rejected:** IPv6-only + Cloudflare ($0 but fragile, GitHub lacks IPv6); manual-only updates.
- **Source:** issue #9; README Deploy; docs/SDD.md §12.

## D7 — 2026-11-10 — requested by user — Cinematic discovery story; real-store copy
- **Decision:** home becomes a sequential scroll story (opening strands → sticky weave build → four material scenes → featured bag → dark finale into the catalog). Site-wide: no eyebrows or filler text beside/under headings; no educational/demo/fictional/simulated notices (footer, checkout banners, admin notice, seed copy).
- **Reason:** user found the 1:1 reference UI "slop" and wants it to read as a real e-commerce site.
- **Consequences:** supersedes the preferences.md/DSD 1:1 rule where they conflict (reference still governs tokens/components/inner screens); PRD R1/R13/N3 and DSD updated; payment remains simulated server-side, test cards stay in README only. Existing databases keep old seed copy until `php seed/seed.php --force`.
- **Source:** user request 2026-11-10; docs/DSD.md §1, §4.

## D8 — 2026-11-10 — requested by user — One bag per category; detailed 3D models
- **Decision:** seed catalog trimmed to 4 bags, one per category (Sinag Tote, Lupa Satchel, Tala Sling, Maya Clutch); the six other bags and their SVGs removed. PRD N7 changed from 10 to 4. Procedural 3D bags upgraded for detail/quality.
- **Consequences:** pagination tests insert fixture rows instead of relying on seed size. Existing databases keep old rows until `php seed/seed.php --force`.
- **Source:** user request 2026-11-10.

## D9 — 2026-11-21 — accepted by user (via Q&A) — PRD 2.0 from the group proposal
- **Decision:** the submitted group proposal (2026-11-14; PDF not kept in the repo) is the requirements source; PRD becomes 2.0 (R1–R28/N1–N8 kept, R29–R44/N9–N12 added). Choices: payment offers **COD, e-wallet/bank transfer with proof, and the existing mock card**; order status **pending → confirmed → packed → shipped → delivered** plus rejected/cancelled, with separate payment status; **admins create weaver accounts** (no self-registration); tracking needs reference number + checkout email (privacy addition, labeled in PRD R32).
- **Reason:** align docs with the proposal submitted to the instructor while preserving implemented v1 behavior and traceability.
- **Consequences:** SDD §15, DSD §4 "PRD 2.0 screens", USER-JOURNEY J1–J4, BUILD M9–M15 are planned only (docs-only task; no code changed). Team was 5 (track E added); superseded by D10. D7 copy rules still apply; sample content must not use real people.
- **Source:** user request and Q&A 2026-11-21; docs/PRD.md.

## D10 — 2026-11-21 — accepted by user (via Q&A) — Single maintainer; dev → main workflow
- **Decision:** the group no longer works on the project; one maintainer builds and reviews. Branches cut from `dev`, squash-merged into `dev`; releases merge `dev` → `main` with a merge commit; only `main` deploys. `dev` is staging by CI only (no hosted staging). No GitHub branch rules; rebase merge disabled; head branches auto-delete. BUILD §2.5 becomes a self-review checklist.
- **Reason:** keep development standards without other reviewers; squash keeps `dev` one commit per change, merge commits keep `dev` and `main` from diverging.
- **Alternatives rejected:** hosted staging on the e2-micro or Render (cost/RAM); protecting `main`/`dev` (user choice); squash everywhere (branches diverge after each release).
- **Source:** user Q&A 2026-11-21; docs/BUILD.md §2, §4; issue #29.

## D11 — 2026-12-01 — requested by user — Migrate from Slim to Laravel + Inertia
- **Decision:** port Habi to Laravel 13 + Inertia 3 + React 19/TypeScript, keeping SQLite and the same table names; build it in `laravel/` beside the Slim app and switch over at the end (docs/MIGRATION.md). Replaces D1's Slim + Twig + vanilla JS stack; D1's SQLite and simulated-commerce choices stay.
- **Reason:** the professor now allows other languages (user, 2026-12-01). The owner finds the hand-built Slim plumbing hard to read and mostly vibecodes; Laravel provides auth, CSRF, validation, migrations and translations built in, and Inertia lets the UI be written in React.
- **Alternatives considered:** Next.js + TypeScript (full rewrite, loses PHP services and tests); staying on Slim; Symfony (verbose).
- **Consequences:** PRD §8's PHP-only constraint is lifted; DSD's "no React runtime or Tailwind build" rule no longer holds for the new app; M15 waits for or runs on the new app.

## D12 — 2026-12-01 — made during the migration (D11), revised the same day at the owner's request — Laravel cutover details
- **Decision:** nothing from the Slim build remains. Admin and weaver screens use plain Laravel controllers on `StaffController` (flash, error bag, old input); services keep their SQL on Laravel's PDO handle and use Laravel's session and `UploadedFile`; the schema is one Laravel migration (with `SchemaV2Upgrade` for pre-PRD 2.0 databases) plus `DatabaseSeeder`; strings use Laravel localization (`lang/*.json`, `__()`); the 3D viewer glue is a React component. `app.css` stays the reference's Tailwind output; SEO tags are printed by Blade from a `meta` prop (no Inertia SSR); TrimStrings/ConvertEmptyStringsToNull stay off; production runs PHP's built-in server via `docker/entrypoint.sh`, which keeps `APP_KEY` on the volume and backs up a pre-Laravel database once before migrating.
- **Reason:** the owner asked for no leftovers from the previous build (first pass had kept the Slim controllers behind a PSR-7 adapter); avoid a Node process on the e2-micro VM; keep the one-volume deployment.
- **Consequences:** failed staff and checkout forms now re-render with status 200 (Inertia's way) instead of 422/429. Moving service SQL to Eloquent is optional later work.

## D13 — 2026-12-04 — requested by user — Grounded shop chatbot (RAG) on Google Gemini
- **Decision:** add a storefront chatbot (PRD R45) on branch `feat/chatbot`. Grounding = the user's "bayong_chatbot_dataset" Google Sheet (V4, 23 rows) exported to `resources/chatbot/knowledge.csv` + public catalog text read through the storefront services; in-memory BM25 retrieval (top 6) per question; **Gemini** (user's choice) via REST `generateContent` through Laravel's HTTP client (no SDK dependency) behind a `ChatModel` interface. Default `gemini-3.5-flash-lite` (stable, fastest per Google's model list 2026-12-04) with `thinkingLevel` LOW (env `HABI_CHAT_MODEL`, `HABI_CHAT_THINKING`); no retries, hard 20 s timeout; conversation in the session (last 6 messages); `throttle:chat` 6/min per visitor, 30/min site-wide; off without `GEMINI_API_KEY`.
- **Reason:** user asked for a grounded chatbot on a cloud model and chose Gemini; the corpus is a few dozen short texts, so keyword retrieval beats embeddings/vector DB (no extra service on the VM); `php -S` workers are few, so calls are short and capped.
- **Alternatives rejected:** Claude (first build; user chose Gemini); vector database/embeddings (cost, RAM, no gain at this size); streaming replies (holds a worker longer); history kept in the browser (client could forge turns).
- **Consequences:** PRD "live chat" out-of-scope line narrowed to live chat with staff. Per D7 the sheet's "Is this a real online store?" answer was rewritten (intent `about_store`) without the academic-prototype notice; the Google Sheet itself still has the old row, so re-exporting it brings that back until the sheet is edited.

## D14 — 2026-12-05 — requested by user — Protect `dev` with a GitHub ruleset
- **Decision:** ruleset "Protect dev" (id 28797897) blocks deleting and force-pushing `dev`; no required reviews or checks. Amends D10's "no GitHub branch rules".
- **Reason:** merging release PR #44 (dev → main) auto-deleted `dev` (head-branch auto-delete is on); it was restored at 7763d6d.
- **Alternatives rejected:** turning off head-branch auto-delete (feature branches would pile up); restoring `dev` by hand after each release.
- **Consequences:** releases keep `dev`; BUILD §4 updated. `main` stays unprotected.
