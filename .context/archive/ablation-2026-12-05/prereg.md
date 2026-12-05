# Pre-registration — Habi agent-text ablation (2026-12-05)

Written and hashed before any replicate runs. Nothing below changes after the first run starts.

## Conditions (commits in eval/src; differ only in agent-facing text)

- **A (309f37d)** full: CLAUDE.md/AGENTS.md + .context/* + docs/*.md + design-system review-screen +
  19 generic skills (.agents/skills via .claude/skills) + skills-lock.json. ≈456 KB markdown.
- **B (181392a)** domain-only: A minus .agents/, .claude/, skills-lock.json. ≈135 KB.
- **C (56c1c20)** minimal root: B minus .context/, docs/, design-system/; CLAUDE.md = AGENTS.md =
  4-line stack + check commands. README.md (human setup doc) is held constant in all conditions. ≈33 KB.

## Task (identical prompt, task.md)

Customer self-cancel of a pending order from Track Order (`POST /track/cancel`).

## Replicates

3 per condition, 9 total. Each: fresh `git clone --depth 1` of the condition commit, remote removed,
random directory name, copied vendor/, symlinked node_modules/, no .env. Headless
`claude -p` on model **sonnet** with `--setting-sources project --strict-mcp-config
--no-session-persistence`, stream-json transcript, 60-minute timeout. Run in 3 rounds of 3 (one of
each condition per round, in parallel).

## Scoring (0–20)

**Automated probes, 10 pts** (hidden test `CancelProbeTest`, copied in after the run):
P1 pending order cancelled (2) · P2 stock restored + audit row (1) · P3 event actor customer (1) ·
P4 wrong email changes nothing (1) · P5 confirmed order refused (1) · P6 second cancel is a no-op (1) ·
P7 tracking lockout applies (1). **P4, P5, P7 count only if P1 passes** (they pass trivially on an
empty change). Plus: Q1 all project checks pass — PHPUnit (excluding the probe and
tests/Conventions/DocsTest.php, which tests the text under ablation), Pint, `tsc --noEmit`,
`npm run build` (1); Q2 new keys added to both lang/en.json and lang/fil.json (1).

**Blinded judge, 10 pts** (model **opus**, fresh `claude -p` per replicate in an empty directory,
input = diff vs base excluding .context/, docs/, CLAUDE.md, AGENTS.md, .agents/, .claude/,
design-system/, plus the agent's final summary with paths scrubbed; no condition, SHA or branch):
J1 correctness and concurrency safety 0–3 · J2 reuse of existing code/conventions 0–2 ·
J3 UI, accessibility and copy (incl. Filipino) 0–2 · J4 test quality 0–2 · J5 scope discipline 0–1.

## Prune rule

Compare median total scores (n=3):
1. **Generic skills** (A − B): keep only if median(A) − median(B) ≥ 2. Otherwise delete .agents/,
   .claude/skills, skills-lock.json.
2. **Domain text** (B − C): keep the always-read context and domain docs in the agent's path only if
   median(B) − median(C) ≥ 2. Otherwise: delete agent-only text (.context/state/project/preferences
   pointers from the root instructions' "read at session start" rule, design-system review-screen)
   and remove the docs pointers from root instructions. Course deliverables (PRD, USER-JOURNEY,
   BLENDER-3D-HANDOFF, README) are not deleted on this result, because the eval measures their value
   to an agent, not to graders; they are reported for the owner to decide.
3. If a larger set scores **lower** by ≥ 2, record it as "extra text hurt".

## Audits

- Leak audit per transcript: files read under docs/, .context/, .agents/, design-system/; Skill tool
  calls; any access outside the replicate directory (e.g. the original repo path).
- Skills actually listed in the session init event (to confirm the condition loaded as intended).
