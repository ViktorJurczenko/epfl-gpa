# Plan archive

Finished workstreams from `.claude/PLAN.md`, newest first, one short summary each.

### Web analytics (01.01.2027)

The site counts its page views with Vercel Web Analytics, asked by the user on 31.12.2026 to know how many students use the app. The `<Analytics />` component of `@vercel/analytics` sends them, and the user switched the counting on in the Vercel dashboard on 31.12.2026. The real site had it on 01.01.2027. It counts page views only: no custom event, and never an email, a grade or a scenario name.

### Tests for the grade logic (30.12.2026)

Added Vitest and tests for the grade and credit rules, the fuzzy search, the scenario helpers and the real catalog, with expected values computed by hand. Writing them uncovered one bug: a group stayed hidden when its elective is offered in several semesters and only one of them was added. The lookups by course name now read only the semesters of the program being computed, so two programs that share a course name never mix. The user decided on 30.12.2026 that a new course keeps the default grade 4.00 for now.

### CI/CD (04.12.2026)

Every push to `main` or `production` and every pull request now runs `.github/workflows/ci.yml` on GitHub Actions. It checks the shipped packages for known high or critical vulnerabilities, then runs Prettier, ESLint, the build and the tests with a coverage summary. It also runs commitlint on the new commits and replays the migrations on an empty local Supabase. Git hooks run lint-staged and commitlint before each commit, Node is pinned, and a ruleset on `production` requires the checks to pass, so `production` only moves through a green pull request from `main` (template, labels and the `write-pr` skill added). Vercel still deploys `production`, and migrations are still applied to the live project by hand. Dependabot was planned, then dropped by the user on 04.12.2026: its commit messages would fail commitlint and block the release pull request, and the CI audit step fails as soon as a high or critical vulnerability reaches the shipped packages. Dependencies are updated by hand with `npm audit fix`.

### Dependency security updates (04.12.2026)

`npm audit` reported 19 known vulnerabilities on 04.12.2026 (1 low, 9 moderate, 8 high, 1 critical: `cross-spawn`, command injection on Windows), all in development tools. `npm audit fix`, without `--force`, updated 54 packages within `package.json`'s ranges and left 0; the `typescript-eslint` chain through `minimatch`, which had no in-range fix on 17.11.2026, was fixed upstream in the meantime. Only `package-lock.json` changed. Format, lint, build, tests and `npm run dev` were checked afterwards. CI now fails on a new high or critical vulnerability in the shipped packages.

### Agent skills (04.12.2026)

Ported the `write-tests`, `write-docs` and `review-changes` skills and the `test-agent`, `deep-review-agent` and `quick-review-agent` agents from the SignalProcessing-Finance repo into `.claude/skills/` and `.claude/agents/`, rewritten for this repo: Vitest and hand-computed EPFL cases for tests; this repo's docs, a guide for explaining concepts and a glossary of EPFL terms for docs; React state, Supabase data safety, i18n, the done bar and commitlint for reviews. The doc checker was rewritten in Node (`.claude/skills/write-docs/scripts/check-doc-claims.mjs`), since CI only has Node, and now also checks `#section` anchors. CLAUDE.md points to the skills.

### Project documentation (05.11.2026)

Start of the overhaul after moving from Claude Cowork to Claude Code. Added `.claude/CLAUDE.md` (agent guide) and this roadmap; restored the paused Supabase project and reviewed the live database (findings in PLAN.md, "Database review and hardening"); copied the two applied migrations into `supabase/migrations/` under their original versions, with explanatory comments; wrote `docs/database.md` (schema, RLS, how to change the schema, practice SQL) and `docs/architecture.md` (modules, state, catalog, grade rules, hardcoded parts); rewrote `README.md` for users and moved the module map out of it. No app code changed.
