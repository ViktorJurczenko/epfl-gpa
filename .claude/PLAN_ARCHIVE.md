# Plan archive

Finished workstreams from `.claude/PLAN.md`, newest first, one short summary each.

### Dependency security updates (04.12.2026)

`npm audit` reported 19 known vulnerabilities on 04.12.2026 (1 low, 9 moderate, 8 high, 1 critical: `cross-spawn`, command injection on Windows), all in development tools. `npm audit fix`, without `--force`, updated 54 packages within `package.json`'s ranges and left 0; the `typescript-eslint` chain through `minimatch`, which had no in-range fix on 17.11.2026, was fixed upstream in the meantime. Only `package-lock.json` changed. Format, lint, build, tests and `npm run dev` were checked afterwards. CI now fails on a new high or critical vulnerability in the shipped packages.

### Agent skills (04.12.2026)

Ported the `write-tests`, `write-docs` and `review-changes` skills and the `test-agent`, `deep-review-agent` and `quick-review-agent` agents from the SignalProcessing-Finance repo into `.claude/skills/` and `.claude/agents/`, rewritten for this repo: Vitest and hand-computed EPFL cases for tests; this repo's docs, a guide for explaining concepts and a glossary of EPFL terms for docs; React state, Supabase data safety, i18n, the done bar and commitlint for reviews. The doc checker was rewritten in Node (`.claude/skills/write-docs/scripts/check-doc-claims.mjs`), since CI only has Node, and now also checks `#section` anchors. CLAUDE.md points to the skills.

### Project documentation (05.11.2026)

Start of the overhaul after moving from Claude Cowork to Claude Code. Added `.claude/CLAUDE.md` (agent guide) and this roadmap; restored the paused Supabase project and reviewed the live database (findings in PLAN.md, "Database review and hardening"); copied the two applied migrations into `supabase/migrations/` under their original versions, with explanatory comments; wrote `docs/database.md` (schema, RLS, how to change the schema, practice SQL) and `docs/architecture.md` (modules, state, catalog, grade rules, hardcoded parts); rewrote `README.md` for users and moved the module map out of it. No app code changed.
