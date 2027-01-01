# CLAUDE.md

Guidance for agents working in this repository. How the code is organized lives in `docs/architecture.md`, the database in `docs/database.md`; read the part you need there before changing a module.

## The project

A web app for EPFL Bachelor students: pick a program, add semesters (BA1-BA6), enter grades, and see the ECTS-weighted average per semester, per bloc and overall, credit progress per cycle (60 propedeutic, 120 Bachelor cycle), and the formal block/group pass requirements. Users can save "what-if" scenarios. Guests keep everything in memory; signed-in users (`@epfl.ch` accounts) sync to Supabase.

- **Stack:** React 19, TypeScript, Vite, Bootstrap 5, Supabase (auth + Postgres). React Router for the page addresses. Vitest for tests. No state library.
- **Commands:** `npm run dev` (dev server), `npm run build` (type-check + build), `npm run lint` (ESLint), `npm test` (Vitest, runs once), `npm run test:coverage` (with coverage of the tested logic), `npm run format` / `format:check` (Prettier; Markdown is excluded).
- **CI:** `.github/workflows/ci.yml` (GitHub Actions) runs format, lint, build, tests, commitlint and the migration check on every push and pull request, and a SonarQube Cloud analysis on `main` and pull requests into it. Git hooks (Husky) run lint-staged before a commit and commitlint on its message: don't bypass them with `--no-verify`. Tool settings go in `package.json` when the tool accepts it, otherwise in `tooling/`; explained in `tooling/README.md`. Keep new config files out of the root.
- **Env:** `.env.local` (gitignored) holds `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Supabase:** project `EPFL GPA Calculator`, ref `buininrpmmdpljdwlyri` (free tier: it pauses after inactivity and must be restored before the app or any MCP query works). Schema and RLS policies are versioned in `supabase/migrations/`.
- **Deploy:** Vercel builds the `production` branch. Remotes: `origin` (GitHub) and `gitlab` (EPFL GitLab). Push to `gitlab` only when the user asks for it.

Layout: `src/app/` (`App` and the entry point), `src/features/` (one folder per feature: `calculator`, `scenarios`, `auth`, `settings`, `home`), `src/domain/` (pure grade and credit rules, shared types), `src/catalog/` (the EPFL catalog as CSV files, 2025-26, and its loader), `src/persistence/` (Supabase client and generated types), `src/i18n/` (translations), `src/components/ui/` (generic pieces with no EPFL knowledge), `src/lib/` (generic helpers), `tests/` (Vitest tests, mirroring `src/`).

## How to work here

- **Plan first.** Before a new feature or fix, add an entry to `.claude/PLAN.md`, the roadmap. Its header gives the format. The code was largely written in an earlier tool and is not assumed correct: verify behaviour against the code and EPFL's rules before building on it.
- **Explain as you go.** The user is learning web development, Supabase and SQL. Say what you are about to do and why, show every SQL query with a one-line explanation, and explain a concept (RLS, migration, upsert, ...) the first time it comes up.
- **Keep the living docs up to date in the same change.** A change is not done while one of them disagrees with the code: `.claude/PLAN.md` (tick steps, archive finished workstreams to `.claude/PLAN_ARCHIVE.md`), `README.md`, `docs/architecture.md`, `docs/database.md`.
- **Database changes** go through a new file in `supabase/migrations/` (never edited in the dashboard alone), applied with the Supabase MCP `apply_migration`, followed by regenerating `src/persistence/database.types.ts` (`generate_typescript_types`). Run `get_advisors` (security and performance) after every schema change. Show the SQL and get explicit confirmation before applying anything to the live project: it holds real users' data.
- **Git.**
  - Conventional Commits: `type(scope): description`, lowercase, imperative, subject <= 50 characters, body on why.
  - Types: feat, fix, refactor, perf, test, docs, style, chore.
  - Scopes: calc, data, db, auth, ui, i18n, docs, tooling.
  - By default, work on a branch per change, named `<type>/<what-it-does>` (`fix/failed-load-data-loss`), and open a focused pull request into `main`, written with the `write-pr` skill. The user reviews and merges it there, once the CI checks are green. Merge a pull request, or commit directly on `main`, only when the user asks for it.
  - Within a plan the user approved, commit, push the branch to `origin` and open its pull request without asking each time: the pull request is the review. Outside one, ask first.
  - Parallel tracks each get a branch in a temporary git worktree, removed as soon as its pull request is open. A branch that needs an unmerged one starts from it and targets it (a stacked pull request).
  - `production` is what Vercel deploys. It moves only through a release pull request from `main`, opened only when asked.
- **Skills.** Tests follow the `write-tests` skill: write them inline, and use `test-agent` only when the user asks. Docs, comments, plan entries and commit bodies follow the `write-docs` skill, pull requests the `write-pr` skill. Every commit is reviewed first, with the `review-changes` skill, and made only after the verdict "approve". No exception for small follow-ups, review fixes or conflict fixes: `deep-review-agent` (Sonnet) for any change to code logic or the schema, `quick-review-agent` (Haiku) for docs-only or test-only changes and small fixes after a deep review. Give the reviewer the exact check commands you ran and their results.
- **Done bar.** A change is done only when `npm run format:check`, `npm run build`, `npm run lint` and `npm test` are clean, new pure logic (`src/domain/`, `src/lib/`) has tests, the living docs are updated, and the change is in a pull request the user can review.

## Conventions

- Every UI string goes through `t()` from `src/i18n/i18n.tsx`, with a key in both `src/i18n/en.ts` and `src/i18n/fr.ts`. Catalog data (program, course, bloc names) is not translated.
- State updates are immutable: map/filter to new arrays and objects, never mutate entries in place (saved scenarios share array references with the main state).
- Grade and credit rules are pure functions in `src/domain/`, not inside components.
- The catalog is the CSV files in `src/catalog/data/`. Saved grades find their course by its exact display name, so renaming a course there orphans the grades saved under the old name.
- Named functions are declarations (`function name() {}`) with a full `/** */` doc comment, private ones included: what it does, each `@param`, `@returns` and `@throws` (`.claude/skills/write-docs/guides/code-docs.md`). This also holds for functions inside hooks and components. A component itself only needs a summary, since its props are documented in their interface. Arrow functions are for callbacks passed directly to another function. Older files are converted when they are next changed.
- Comments explain why, not what.

## Where to read more

- `docs/architecture.md`: modules, data flow, the EPFL grade/credit rules as implemented, and the hardcoded parts.
- `docs/database.md`: tables, RLS, how to change the schema, practice queries.
- `supabase/migrations/`: the schema as SQL.
- `.claude/PLAN.md`: what is being worked on and the known problems.
- `README.md`: usage and deployment.
- `.claude/skills/`: how tests, docs, reviews and pull requests are done here (`write-tests`, `write-docs`, `review-changes`, `write-pr`), and `.claude/agents/` for the agents they dispatch.
- `tooling/README.md`: the checks (Prettier, ESLint, coverage, Sonar, commitlint, hooks, CI) and where their settings live.
