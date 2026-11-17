# Roadmap

What is being worked on and what comes next. Finished workstreams move to `.claude/PLAN_ARCHIVE.md`.

**How to use this file**
- One `###` entry per workstream, under **Active** or **Backlog**, and one row in the table below. Before starting new work, add its entry here first.
- An entry has a **Goal** (the problem and the chosen approach, in a paragraph), then its steps. Each open step is `- [ ] Title` with an indented line or two on what it does and why. A finished step becomes `- [x] Title`, and its description is dropped.
- A **Backlog** entry has a **Done so far** summary instead of ticked steps, then the **Next** steps.
- When every step is done, replace the entry with a short summary in `.claude/PLAN_ARCHIVE.md` and remove its table row.
- Every workstream also follows CLAUDE.md's done bar (build and lint clean, tests once they exist, living docs updated, reviewed with the user), so those steps are not repeated in each entry.
- Pick the next item from **Order of work**; update it when priorities change.

| Workstream | Status | Next step |
|---|---|---|
| [Tests for the grade logic](#tests-for-the-grade-logic) | active | Test `gradeMath.ts` |
| [Database review and hardening](#database-review-and-hardening) | active | Confirm before changing program wipes the semesters |
| [Modularity](#modularity) | active | Persistence behind a repository |
| [CI/CD](#cicd) | backlog | Decide the CI host and the release flow with the user |
| [Catalog as data](#catalog-as-data) | backlog | Decide the format with the user |
| [Code comments](#code-comments) | backlog | Trim the narrative comments |
| [Dependency security updates](#dependency-security-updates) | backlog | Run `npm audit fix` |

### Order of work

Across workstreams, in the order to do them. The reasons: tests before any refactor; the real-data-loss risk before anything cosmetic; CI before the refactors and the first new migration, so every later change is checked automatically; the three design decisions before the work that depends on them; the repository before the redesign, so the redesign swaps one implementation.

1. Test `gradeMath.ts` (*Tests*).
2. Confirm before changing program wipes the semesters; surface scenario write failures (*Database*).
3. CI/CD: decide the host and release flow, pin Node, the check workflow, gate `production` on it, the migration check (*CI/CD*).
4. One hardening migration: lock down `rls_auto_enable` and the leftover grants, fix the policy performance warnings and the missing index (*Database*).
5. Enforce `@epfl.ch` on the server; enable leaked-password protection (*Database*).
6. Decision session with the user: catalog format (*Catalog*), stored-data design (*Database*), what an ungraded course is (*Tests*).
7. Persistence behind a repository (*Modularity*).
8. Catalog as data: course codes and conversion, catalog integrity test, stale comment (*Catalog*, *Tests*).
9. Stored-data redesign: safe sync, migrate the existing rows, regenerate the types (*Database*).
10. The rest: remaining *Tests* and *Modularity* steps, *Code comments*, *Dependency security updates* (then Dependabot and the audit gate, *CI/CD*), then 2026-27 data.

## Active

### Database review and hardening

**Goal:** make the stored data safe and the schema future-proof. The schema itself is sound (RLS on both tables, one policy per operation, `auth.uid() = user_id` with `with check` on insert and update, the unique `(user_id, bachelor, semester)` exists), but the way the app writes to it can lose data, a few advisor warnings are open, and the stored JSON copies catalog values that should be looked up. Live state on 2026-11-05: 3 users (all `@epfl.ch`, all confirmed), 10 `semester_entries` rows, 3 `scenarios`. Details in `docs/database.md`.

- [x] Read the live database and bring the schema into the repo
- [ ] Lock down `rls_auto_enable` and the leftover `anon` grants
  Security advisor (WARN, x2): `public.rls_auto_enable()` is `SECURITY DEFINER` (runs with its owner's rights) and callable by `anon` and `authenticated` as `/rest/v1/rpc/rls_auto_enable`. Called outside its event trigger it should just fail, but nothing needs to call it, so revoke `EXECUTE` from `public, anon, authenticated` (its event trigger `ensure_rls` keeps working). In the same migration revoke `anon`'s leftover `REFERENCES, TRIGGER, TRUNCATE` on both tables (`TRUNCATE` ignores RLS; the REST API doesn't expose it, so this is hygiene) and `authenticated`'s `REFERENCES, TRIGGER, TRUNCATE`.
- [ ] Fix the policy performance warnings and the missing index
  Performance advisor: all 8 policies call `auth.uid()` once per row (WARN `auth_rls_initplan`); write it `(select auth.uid())` so Postgres evaluates it once per query. `scenarios.user_id` has no index (INFO `unindexed_foreign_keys`), so add one; `semester_entries` is covered by its unique constraint. Negligible at 13 rows; this is about learning the right pattern while it's cheap.
- [ ] Enforce `@epfl.ch` on the server
  The restriction is only the browser regex `EPFL_EMAIL_RE` (`src/pages/AuthPage.tsx:11`); nothing in the database checks it, so anyone can sign up through the API with any email. First check the dashboard's Authentication settings for an existing hook. If there is none, add a "before user created" Auth hook (or a trigger on `auth.users`) that rejects other domains. At the same time, check the regex against real EPFL address formats: it rejects digits and more than one dot in the local part (e.g. `jean.de.la.fontaine@epfl.ch`).
- [ ] Enable leaked-password protection
  Security advisor (WARN): Supabase Auth can reject passwords found in data breaches (HaveIBeenPwned). It's a dashboard setting; check whether the free plan offers it.
- [ ] Decide the stored-data design with the user
  Problems with today's design: each saved course copies `credits` and `optional`, so a catalog credit fix never reaches saved data; courses are identified by display name, so a catalog rename orphans grades; the JSON has no version, so its shape can't evolve safely; the chosen program isn't stored (it's inferred from the first loaded row, `src/App.tsx:157`, so choosing a program with no semesters is lost on reload); `semester` and the JSON shape aren't checked by the database; there is no `updated_at`. Proposal to discuss: one `plans` table where the main calculation is a plan flagged `is_main` and scenarios are the others, each holding one versioned JSON document `{schema_version, bachelor, academic_year, entries: [{semester, courses: [{id, grade, disabled}]}]}`, with credits read from the catalog at runtime, `updated_at`, and `check` constraints. Depends on the course ids from **Catalog as data**.
- [x] Stop-gap: don't report a failed save as saved
- [ ] Make the main-calculation sync safe
  `src/App.tsx:178` deletes all of the user's rows, then inserts the current state. These are two separate requests with no transaction (a transaction would make them succeed or fail together): if the insert fails after the delete, the user's data is gone. The insert's error is ignored, "Saved" is shown even on failure, and two open tabs overwrite each other. Replace with an upsert (insert-or-update by key) of the changed rows plus deletes of the removed ones, or one Postgres function doing both in a transaction, according to the design above. Show a real error state.
- [ ] Confirm before changing program wipes the semesters
  `handleSelectBachelor` (`src/components/Calculator.tsx:102`) empties every semester when another program is picked, with no confirmation, and the sync then deletes them from the database.
- [ ] Surface scenario write failures
  Saving, overwriting and deleting a scenario (`src/App.tsx:252-313`) update the screen first and only `console.error` on failure, so the screen and the database can silently disagree. Roll back or retry, and tell the user.
- [ ] Migrate the existing rows and regenerate the types
  A migration converting the 10 + 3 existing rows to the new design, verified by counting courses before and after, then `generate_typescript_types`.

### Tests for the grade logic

**Goal:** the grade and credit rules are the core of the app and have no tests. Add Vitest (Vite's test runner) and test `src/lib/` through its public functions against hand-computed EPFL cases, so the coming refactors can be checked. While reading the code, a few rule behaviours turned up that may be wrong: they are listed as decisions, not fixed silently.

- [x] Add Vitest
- [ ] Test `gradeMath.ts`
  Weighted averages (disabled courses, empty input, 3-decimal rounding); a block passed by compensation, failed, and incomplete; the SHS block's individual validation; groups below, at and above their credit target; the cycle credits per semester.
- [ ] Test `fuzzyMatch.ts` and `scenarios.ts`
  Ranking (substring before subsequence, word starts), empty query; `nextDefaultScenarioName` after deletions.
- [ ] Catalog integrity test
  Every bloc and requirement course exists in its program's `BachelorDatabase.tsx` semesters, and each modeled requirement's credit total equals the rulebook figure cited in its comment in `RequirementsDatabase.ts`. Today a missing credit entry only shows up as a crash at import (`c()`, `src/data/BachelorDatabase.tsx:493`).
- [ ] Decide with the user: what an ungraded course is
  A newly added course gets grade 4.00 (`Calculator.tsx:78`), which counts as passed, so credit progress and requirements look validated before any exam. `disabled` currently means both "not taken yet" and "leave out of the average". A separate "no grade yet" state would fix both.
- [ ] Check two smaller rule details
  In `computeRequirementStatuses` (`src/lib/gradeMath.ts:258`) a course offered in several semesters keeps only the last one, which can hide a group requirement's chip. The `byName` lookups in `gradeMath.ts` don't filter by program; harmless today, since switching program empties the semesters, but fragile.

### Modularity

**Goal:** split `App.tsx` (536 lines: auth, navigation, persistence, scenario list) and `Calculator.tsx` (472 lines) along clear seams, so each part can be understood, tested and changed alone. Small steps, behaviour unchanged at each one.

- [ ] Persistence behind a repository
  One interface (`load`, `saveMain`, `saveScenario`, `deleteScenario`) with a Supabase implementation and an in-memory one for guests (a `localStorage` one could then give guests persistence for free), used through a `usePlans` hook. All `supabase.from(...)` calls leave `App.tsx`.
- [ ] Extract `useAuth` and `useTheme`
  The session listener and the sign-out, and the theme state, as hooks next to `useTranslation`.
- [ ] Real URLs
  Replace the `page` state with a router (e.g. React Router) so the back button, refresh and links work.
- [ ] Split `Calculator.tsx`
  `SemesterCard` and `CourseRow` components; the edit handlers (add semester, set grade, add or remove an elective) as pure functions in `src/lib/` that take and return `SemesterEntry[]`, tested.
- [ ] Extract `ScenarioList` from `App.tsx`
- [ ] Move the program structure into config
  The semester list, the lookback pairs (`ELECTIVE_LOOKBACK_SEMESTER`), the propedeutic semesters and the 60/120 thresholds become program data instead of constants spread over `Calculator.tsx` and `gradeMath.ts`.

## Backlog

### CI/CD

**Goal:** nothing checks a change before it goes live. The done bar (build, lint, tests) is run by hand, and Vercel deploys whatever reaches `production`, broken or not. **CI** (continuous integration) means a server runs those checks on every push and pull request. **CD** (continuous delivery) means a release happens automatically once the checks pass. Vercel already does the delivery half, since a push to `production` triggers a deploy. What's missing is the checks, and making sure only checked code reaches `production`. Chosen approach: a GitHub Actions workflow (YAML files in `.github/workflows/` that GitHub runs on its own machines) for lint, build and test. Then branch protection on `production`, so it only moves through a pull request whose checks are green, which means Vercel only ever builds tested code. A second job checks that the migrations apply cleanly to an empty database. Migrations are still applied to the live project by hand, because it holds real users' data and CLAUDE.md requires a confirmation for each one. CI needs no secrets: the build and the tests don't contact Supabase, since `supabaseClient.ts` only throws for missing env vars when the app runs.

**Done so far:** nothing.

**Next:**
- [ ] Decide the CI host and the release flow with the user
  Vercel is presumably connected to the `github` remote; check that in the Vercel project settings. Recommendation: GitHub Actions only, with the EPFL GitLab copy as a mirror. Adding GitLab CI (`.gitlab-ci.yml`) would mean maintaining the same checks twice. Releasing changes from "merge locally, push `production`" to "open a pull request `main` → `production` on GitHub and merge it when green".
- [ ] Pin the Node version
  Add `.nvmrc` (`24`, today's local version) and `"engines": {"node": ">=24"}` in `package.json`, and set the same major version in Vercel's settings. This way the local machine, CI and Vercel build with the same Node.
- [ ] Add the check workflow
  `.github/workflows/ci.yml`, run on every push to `main` and `production` and on every pull request. One job on `ubuntu-latest`: `actions/checkout`, `actions/setup-node` (reads `.nvmrc`, caches npm), `npm ci` (a clean install that follows `package-lock.json` exactly), `npm run lint`, `npm run build`, `npm test`. A `concurrency` group cancels a run that a newer push to the same branch has made obsolete. Verify it by pushing once with a deliberately failing test.
- [ ] Gate `production` on the checks
  In the GitHub repository settings, add a branch rule (or ruleset) on `production`: require a pull request and the `ci` check passing before merging, and block force pushes. Vercel's preview deployments (one URL per branch or PR) can then be used to try a change before merging. Document the release steps in `README.md`'s Deployment section.
- [ ] Check the migrations in CI
  A second job that runs the Supabase CLI (`supabase/setup-cli` action) with `supabase start`, which runs a local Postgres in Docker on the runner, then `supabase db reset`, which replays every file in `supabase/migrations/` on an empty database. It fails if a migration has an SQL error or depends on something only the live project has. It then runs `supabase gen types typescript --local` and fails if the result differs from `src/services/database.types.ts`, which catches a forgotten type regeneration. Needs `supabase init` first, to create `supabase/config.toml`. Do this before the hardening migration, so that migration is the first one checked.
- [ ] Add Dependabot
  `.github/dependabot.yml`: a weekly pull request for outdated npm packages and GitHub Actions versions, each one tested by the check workflow. Group the minor and patch updates into one PR to keep the noise down. Do this after **Dependency security updates**, so it starts from a clean state.
- [ ] Gate on known vulnerabilities
  Add `npm audit --omit=dev --audit-level=high` to the workflow. It fails only on high-severity issues in the packages shipped to the browser (today: none, all 18 are development tools). Possibly also a non-blocking full `npm audit` for visibility.

### Catalog as data

**Goal:** turn the hand-written catalog (`BachelorDatabase.tsx`, `BlocDatabase.ts`, `RequirementsDatabase.ts`, ~2500 lines of TS) into data per program and per academic year, with one validated loader, so 2026-27 is a data addition instead of a code edit, and courses get a stable id (the EPFL course code) instead of their display name.

**Done so far:** nothing.

**Next:**
- [ ] Decide the format with the user
  JSON files in the repo (versioned with the code, works offline, reviewed in diffs) or tables in Supabase (editable without a deploy, but a network dependency and more SQL). Recommendation: JSON in the repo.
- [ ] Add course codes and convert
  One file per program and year (`code`, `name`, `credits`, `semester`, `optional`, `bloc`), plus the requirements, checked by the catalog integrity test.
- [ ] Add 2026-27
- [ ] Fix the stale comment in `RequirementsDatabase.ts:35-39`
  It says Mathematics, Microengineering and Physics have no course data, but `BachelorDatabase.tsx` has all three (they have no blocs and no requirements).

### Code comments

**Goal:** many comments in `src/` are long narratives of past decisions. Now that the rules are in `docs/architecture.md` and the schema in `docs/database.md`, cut them to the why.

**Done so far:** README, architecture and database docs written (see `.claude/PLAN_ARCHIVE.md`).

**Next:**
- [ ] Trim the narrative comments
  Starting with `App.tsx`, `Calculator.tsx`, `gradeMath.ts` and `RequirementsDatabase.ts`; point to the docs instead of repeating them.
- [ ] A short header comment for every module that lacks one

### Dependency security updates

**Goal:** `npm audit` reports 18 known vulnerabilities (1 low, 9 moderate, 8 high) in the installed packages, all of them already present before Vitest was added (checked against the previous lockfile on 2026-11-06). They are in development tools, not in the code shipped to the site: Vite's dev server and its `launch-editor` (Windows command-execution and file-access issues, relevant while `npm run dev` runs), `zod` under `eslint-plugin-react-hooks`, and Babel, PostCSS, `minimatch`, `brace-expansion`, `js-yaml`, `nanoid` and others. All 8 high and the low one have a fix within the allowed version ranges. 6 moderate ones in the `typescript-eslint` chain (via `minimatch`) don't: npm's only offer is `--force`, which would *downgrade* `typescript-eslint` from 8.58 to 8.36.

**Done so far:** nothing.

**Next:**
- [ ] Run `npm audit fix`
  Without `--force`, so only versions allowed by `package.json`'s ranges are installed (no breaking upgrades). Then check what `npm audit` still reports, check that `npm run build`, `npm run lint` and `npm test` still pass, and try `npm run dev` once.
- [ ] Resolve the `typescript-eslint` chain
  Not with `--force`. Check whether a newer `typescript-eslint` has fixed its `minimatch` range. If not, decide with the user between an `overrides` entry in `package.json` (forces a patched `minimatch` version) and accepting a lint-only, moderate risk until upstream fixes it.
