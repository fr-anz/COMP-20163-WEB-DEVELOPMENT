# BUILD — Habi Build Plan

Version 3.0 · 2026-12-05. One maintainer since 2026-11-21 (D10); PRD 2.0 comes from Group 1's
proposal. M0–M14 are implemented and released; the milestone logs (checklists, evidence, per-PR
notes) are in git history and the merged pull requests.

## 1. Open work

### M15 — Evaluation, refinement and redeploy

- [ ] Choose the evaluation instrument and respondent groups (PRD §10); seed evaluation accounts (N12).
- [ ] Run the usability, functionality and design evaluation with customers, weavers and admins
  (classmates, instructors, volunteers) on the deployed prototype; record results here.
- [ ] Fix agreed findings; re-verify affected R#/N#; Lighthouse a11y ≥ 90 and the LCP target.
- [ ] Redeploy to <https://habi.theavenir.dev/>.
- **Done when:** PRD §7 metrics are checked and recorded; all PRD 2.0 R#/N# verified.

### Carried over (not yet run)

- [ ] Fluent Filipino review of `lang/fil.json` and content (PRD §10). Required before M15.
- [ ] Owner's truthfulness review of the sample weaver and journal content.
- [ ] Browser review (DSD "Reviewing a screen") at 1440/768/360 px, keyboard-only and reduced
  motion, for the weaver portal and admin screens.
- [ ] Real-device and screen-reader pass; Lighthouse.
- [ ] Task timing (PRD §7) with a real administrator. A scripted run took 28.6 s to add a product
  and 8.4 s to adjust stock; that is a pacing model, not a measurement.

## 2. Definition of done (per change)

CI runs Pint, `tsc`, the Vite build, PHPUnit and a Docker boot test (`.github/workflows/ci.yml`).
What CI cannot check:

1. The cited R#/N# are verified against the PRD by exercising the feature.
2. New behaviour has a test at its boundary; new rules become tests or lints, not prose.
3. `.env.example` lists any new environment variable; no secrets in the repo.
4. Visual changes are checked in a browser (DSD "Reviewing a screen").
5. Self-review (D10): read the whole PR diff; the PR lists the R#/N# verified and the commands
   actually run.

## 3. Git workflow

Single maintainer, convention only (D10), plus one GitHub ruleset ("Protect dev", D14): `dev`
cannot be deleted or force-pushed.

- **Branches.** `main` is production: every push deploys after CI (README Deploy). `dev` is
  integration: CI runs, nothing deploys. Work happens on short-lived branches cut from `dev`, named
  `<type>/<issue>-<slug>` with type `feat`, `fix`, `docs`, `chore` or `test`.
- **Feature → `dev`: squash merge** with the PR title as the commit message, after CI and self-review.
  Closing keywords only act on the default branch, so feature PRs do not close issues.
- **Staging check.** Before a release, run `dev` locally or in Docker and exercise the changed flows;
  there is no hosted staging site.
- **Release `dev` → `main`: merge commit only** (never squash or rebase, so both branches keep the
  same commits). PR titled `Release: <summary>`, listing the included PRs and `Closes #N`. After the
  deploy job passes, check the live site.
- **Hotfix.** `hotfix/<slug>` from `main`, PR into `main` (merge commit), then merge `main` into `dev`.
- **Never** force-push or delete `main`/`dev`.

## 4. Risks

| Risk | Mitigation |
|---|---|
| SQLite write contention under concurrent checkouts | `BEGIN IMMEDIATE` + guarded updates, concurrency tests (SDD invariants) |
| e2-micro limits (1 GB RAM, 1 GB/month free egress, billed IPv4) | Swap, Caddy compression, budget alert; Render as the alternative |
| Unverified transfer orders hold stock | Dashboard "Payments to verify"; admins reject stale orders |
| Sample content mistaken for real weavers | PRD §2/§8 truthfulness rule; illustrated portraits; cited sources |
| Filipino copy quality | Fluent review before M15 |
| Production data loss on reset | `migrate:fresh --seed` only with explicit owner approval and a backup |
