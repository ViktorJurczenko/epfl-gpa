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
| [Tests for the grade logic](#tests-for-the-grade-logic) | active | Decide with the user: what an ungraded course is |
| [Database review and hardening](#database-review-and-hardening) | active | Apply the hardening migration once the user confirms |
| [Modularity](#modularity) | active | Persistence behind a repository |
| [CI/CD](#cicd) | active | Decide with the user: how Dependabot's commits pass commitlint |
| [Catalog as data](#catalog-as-data) | backlog | Decide the format with the user |
| [Code comments](#code-comments) | backlog | Trim the narrative comments |

### Order of work

Across workstreams, in the order to do them. The reasons: tests before any refactor; the real-data-loss risk before anything cosmetic; CI before the refactors and the first new migration, so every later change is checked automatically; the three design decisions before the work that depends on them; the repository before the redesign, so the redesign swaps one implementation.

1. Apply the hardening migration (`rls_auto_enable`, the leftover grants, the policy performance warnings, the missing index) once the user confirms (*Database*).
2. Enforce `@epfl.ch` on the server; enable leaked-password protection (*Database*).
3. Decision session with the user: catalog format (*Catalog*), stored-data design (*Database*), what an ungraded course is (*Tests*), Dependabot's commit messages (*CI/CD*).
4. Persistence behind a repository (*Modularity*).
5. Catalog as data: course codes and conversion (*Catalog*).
6. Stored-data redesign: safe sync, migrate the existing rows, regenerate the types (*Database*).
7. The rest: remaining *Tests* and *Modularity* steps, *Code comments*, Dependabot (*CI/CD*), then 2026-27 data.

## Active

### CI/CD

**Goal:** nothing checks a change before it goes live. The done bar (build, lint, tests) is run by hand, and Vercel deploys whatever reaches `production`, broken or not. **CI** (continuous integration) means a server runs those checks on every push and pull request. **CD** (continuous delivery) means a release happens automatically once the checks pass. Vercel already does the delivery half. Chosen with the user on 17.11.2026: GitHub Actions only (the EPFL GitLab copy is a mirror without CI); `production` only moves through a pull request from `main` whose checks are green; a migration check from the start; Prettier, a coverage report, pre-commit hooks and a commit-message check as extra tools; Dependabot only after **Dependency security updates**. Migrations are still applied to the live project by hand, with the user's confirmation. CI needs no secrets, since the build and the tests never contact Supabase.

- [x] Pin the Node version
- [x] Add Prettier and format the codebase
- [x] Add the test coverage report
- [x] Add the commit-message check
- [x] Add the pre-commit hooks
- [x] Add the check workflow
- [x] Gate `production` on the checks
- [x] Add the pull request template, labels and skill
- [x] Gate on known vulnerabilities
- [ ] Decide with the user: how Dependabot's commits pass commitlint
  Dependabot writes its own commit messages: subjects such as `chore(deps): bump vite from 8.4.1 to 8.4.2` exceed 50 characters and use a scope outside `scope-enum`, and the bodies hold release notes with lines over 72. Once merged into `main`, such a commit fails commitlint in the release pull request and blocks `production`. Options: a commitlint `ignores` function for Dependabot's messages (needs a JS config file in `tooling/`, since `package.json` can't hold a function), or always squash-merging Dependabot's pull requests with a rewritten message.
- [ ] Add Dependabot
  `.github/dependabot.yml`, weekly, npm and GitHub Actions, minor and patch updates grouped. After the decision above.

### Database review and hardening

**Goal:** make the stored data safe and the schema future-proof. The schema itself is sound (RLS on both tables, one policy per operation, `auth.uid() = user_id` with `with check` on insert and update, the unique `(user_id, bachelor, semester)` exists), but the way the app writes to it can lose data, a few advisor warnings are open, and the stored JSON copies catalog values that should be looked up. Live state on 05.11.2026: 3 users (all `@epfl.ch`, all confirmed), 10 `semester_entries` rows, 3 `scenarios`. Details in `docs/database.md`.

- [x] Read the live database and bring the schema into the repo
- [ ] Lock down `rls_auto_enable` and the leftover `anon` grants
  Written with the next step as `supabase/migrations/20261204120000_harden_grants_policies_and_index.sql` (04.12.2026), not applied yet: waits for the user's confirmation, then `apply_migration`, `get_advisors`, and renaming the file to the version `apply_migration` records. Confirmed on 04.12.2026: the advisors still report all of the below, and `rls_auto_enable()` has no explicit privileges, so every role can execute it. Security advisor (WARN, x2): `public.rls_auto_enable()` is `SECURITY DEFINER` (runs with its owner's rights) and callable by `anon` and `authenticated` as `/rest/v1/rpc/rls_auto_enable`. Called outside its event trigger it should just fail, but nothing needs to call it, so revoke `EXECUTE` from `public, anon, authenticated` (its event trigger `ensure_rls` keeps working). In the same migration revoke `anon`'s leftover `REFERENCES, TRIGGER, TRUNCATE` on both tables (`TRUNCATE` ignores RLS; the REST API doesn't expose it, so this is hygiene) and `authenticated`'s `REFERENCES, TRIGGER, TRUNCATE`.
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
- [x] Confirm before changing program wipes the semesters
- [x] Surface scenario write failures
- [ ] Migrate the existing rows and regenerate the types
  A migration converting the 10 + 3 existing rows to the new design, verified by counting courses before and after, then `generate_typescript_types`.

### Tests for the grade logic

**Goal:** the grade and credit rules are the core of the app and have no tests. Add Vitest (Vite's test runner) and test `src/lib/` through its public functions against hand-computed EPFL cases, so the coming refactors can be checked. While reading the code, a few rule behaviours turned up that may be wrong: they are listed as decisions, not fixed silently.

- [x] Add Vitest
- [x] Test `gradeMath.ts`
- [x] Test `fuzzyMatch.ts` and `scenarios.ts`
- [x] Catalog integrity test
- [ ] Decide with the user: what an ungraded course is
  A newly added course gets grade 4.00 (`Calculator.tsx:78`), which counts as passed, so credit progress and requirements look validated before any exam. `disabled` currently means both "not taken yet" and "leave out of the average". A separate "no grade yet" state would fix both.
- [x] Fix group availability for a course offered in several semesters
- [ ] Filter the `byName` lookups by program
  `blockCourseSets` and `computeRequirementStatuses` (`src/lib/gradeMath.ts`) look courses up by name across every semester entry, whatever its program. Harmless today, since changing program empties the semesters, but it would mix programs if that ever changed.

### Modularity

**Goal:** split `App.tsx` (536 lines: auth, navigation, persistence, scenario list) and `Calculator.tsx` (472 lines) along clear seams, so each part can be understood, tested and changed alone. Small steps, behaviour unchanged at each one.

- [ ] Persistence behind a repository
  One interface (`load`, `saveMain`, `saveScenario`, `deleteScenario`) with a Supabase implementation and an in-memory one for guests (a `localStorage` one could then give guests persistence for free), used through a `usePlans` hook. All `supabase.from(...)` calls leave `App.tsx`.
- [x] Extract `useAuth` and `useTheme`
- [ ] Real URLs
  Replace the `page` state with a router (e.g. React Router) so the back button, refresh and links work.
- [ ] Split `Calculator.tsx`
  `SemesterCard` and `CourseRow` components; the edit handlers (add semester, set grade, add or remove an elective) as pure functions in `src/lib/` that take and return `SemesterEntry[]`, tested.
- [ ] Extract `ScenarioList` from `App.tsx`
- [ ] Move the program structure into config
  The semester list, the lookback pairs (`ELECTIVE_LOOKBACK_SEMESTER`), the propedeutic semesters and the 60/120 thresholds become program data instead of constants spread over `Calculator.tsx` and `gradeMath.ts`.

## Backlog

### Catalog as data

**Goal:** turn the hand-written catalog (`BachelorDatabase.tsx`, `BlocDatabase.ts`, `RequirementsDatabase.ts`, ~2500 lines of TS) into data per program and per academic year, with one validated loader, so 2026-27 is a data addition instead of a code edit, and courses get a stable id (the EPFL course code) instead of their display name.

**Done so far:** fixed the stale comment in `RequirementsDatabase.ts` on the programs without requirements, and renamed Mechanical Engineering's bachelor-cycle "Bloc 2" to "Bloc 2 (BA3-BA4)", since it showed as a second chip identical to the propedeutic "Bloc 2" (04.12.2026).

**Next:**
- [ ] Decide the format with the user
  JSON files in the repo (versioned with the code, works offline, reviewed in diffs) or tables in Supabase (editable without a deploy, but a network dependency and more SQL). Recommendation: JSON in the repo.
- [ ] Add course codes and convert
  One file per program and year (`code`, `name`, `credits`, `semester`, `optional`, `bloc`), plus the requirements, checked by the catalog integrity test.
- [ ] Add 2026-27

### Code comments

**Goal:** many comments in `src/` are long narratives of past decisions. Now that the rules are in `docs/architecture.md` and the schema in `docs/database.md`, cut them to the why.

**Done so far:** README, architecture and database docs written (see `.claude/PLAN_ARCHIVE.md`).

**Next:**
- [ ] Trim the narrative comments
  Starting with `App.tsx`, `Calculator.tsx`, `gradeMath.ts` and `RequirementsDatabase.ts`; point to the docs instead of repeating them.
- [ ] A short header comment for every module that lacks one
