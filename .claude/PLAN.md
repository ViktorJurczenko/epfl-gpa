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
| [Tests for the grade logic](#tests-for-the-grade-logic) | active | Filter the `byName` lookups by program |
| [Database review and hardening](#database-review-and-hardening) | active | Stop a failed load from wiping saved semesters |
| [Modularisation](#modularisation) | active | Move the files into the target layout |
| [Catalog as data](#catalog-as-data) | backlog | Add course codes and convert to CSV |
| [Semester overview](#semester-overview) | backlog | Design it with the user |
| [Code comments](#code-comments) | backlog | Trim the narrative comments |

### Order of work

Across workstreams, in the order to do them. The reasons: tests before any refactor; the folder move before new modules are written; the real-data-loss risk before anything cosmetic; CI before the refactors and the first new migration, so every later change is checked automatically; the repository before the redesign, so the redesign swaps one implementation.

1. Stop a failed load from wiping saved semesters (*Database*).
2. Enforce `@epfl.ch` on the server (*Database*).
3. Move the files into the target layout (*Modularisation*).
4. Persistence behind a repository (*Modularisation*).
5. Pass the program rules into `gradeMath.ts`, and split `App.tsx`, `Calculator.tsx`, `i18n.tsx` and `AuthPage.tsx` (*Modularisation*).
6. Catalog as data: course codes and conversion to CSV (*Catalog*). The new tables identify courses by code, so it comes before them.
7. Stored-data redesign: safe sync, migrate the existing rows, regenerate the types (*Database*).
8. The rest: remaining *Tests* and *Modularisation* steps, *Code comments*, then 2026-27 data.
9. Design the *Semester overview* with the user. It comes last because it is a new feature on top of the new tables.

## Active

### Database review and hardening

**Goal:** make the stored data safe and the schema future-proof. The schema itself is sound (RLS on both tables, one policy per operation, `(select auth.uid()) = user_id` with `with check` on insert and update, the unique `(user_id, bachelor, semester)` exists, and since 04.12.2026 only the grants the app needs), but the way the app writes to it can lose data, and the stored JSON copies catalog values that should be looked up. Live state on 05.11.2026: 3 users (all `@epfl.ch`, all confirmed), 10 `semester_entries` rows, 3 `scenarios`. Details in `docs/database.md`.

- [x] Read the live database and bring the schema into the repo
- [x] Lock down `rls_auto_enable` and the leftover `anon` grants
- [x] Fix the policy performance warnings and the missing index
- [ ] Stop a failed load from wiping saved semesters
  The load effect in `src/App.tsx` ignores the read errors: a failed read of `semester_entries` looks like an empty account and still sets `dataLoaded`, so 1.5 s later the sync deletes all of the user's rows (if the connection is back). Found by reading the code on 30.12.2026, not reproduced. On a read error, show it and leave syncing off.
- [ ] Don't save data that was just loaded
  The sync effect in `src/App.tsx` also runs when `dataLoaded` turns true, so every sign-in deletes and re-inserts all of the user's rows without any edit. Each one is a needless chance to lose data, since the save is not atomic. A load still in flight at sign-out can also put the previous user's data back on screen.
- [ ] Enforce `@epfl.ch` on the server
  The restriction was only a check in the browser. The migration `restrict_signup_to_epfl` adds the Auth hook function that refuses other domains. Left to do: apply it to the live project, then switch the hook on in the dashboard (Authentication > Hooks).
- [ ] Accept more address formats in the form
  `EPFL_EMAIL_RE` (`src/pages/AuthPage.tsx:11`) rejects digits and more than one dot before the `@` (e.g. `jean.de.la.fontaine@epfl.ch`), so a student with such an address couldn't sign up. Whether EPFL gives out such addresses isn't confirmed: accepting them costs nothing, refusing a real one locks a student out.
- [x] Check leaked-password protection: it needs Supabase's Pro plan, so it stays off (docs read on 30.12.2026)
- [x] Decide the stored-data design with the user
- [ ] Create the new tables
  Decided on 30.12.2026: typed rows instead of JSON documents, since the shape is fixed and known. `plans` (`id`, `user_id`, `name`, `bachelor`, `academic_year`, `is_main`, `created_at`, `updated_at`, at most one main plan per user) holds the main calculation and the scenarios. `plan_semesters` (`plan_id`, `semester`, checked `BA1`-`BA6`) keeps semesters that have no course. `plan_courses` (`plan_id`, `semester`, `course_code`, `grade numeric(3,2)` checked 1.00-6.00, `disabled`, key `plan_id, course_code`) holds one grade per row. It fixes today's problems: copied `credits` that a catalog fix never reaches, courses identified by display name, a program choice lost on reload when it has no semesters, and values the database doesn't check. Storage size stays about the same. Depends on the course codes from **Catalog as data**.
- [x] Stop-gap: don't report a failed save as saved
- [ ] Make the main-calculation sync safe
  The sync effect in `src/App.tsx` deletes all of the user's rows, then inserts the current state. These are two separate requests with no transaction (a transaction would make them succeed or fail together): if the insert fails after the delete, the user's data is gone. Two open tabs also overwrite each other. Replace with one Postgres function, `save_plan`, that writes a whole plan in a transaction.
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
- [x] Decide with the user: an ungraded course keeps the default 4.00 for now (see **Semester overview**)
- [x] Fix group availability for a course offered in several semesters
- [ ] Filter the `byName` lookups by program
  `blockCourseSets` and `computeRequirementStatuses` (`src/lib/gradeMath.ts`) look courses up by name across every semester entry, whatever its program. Harmless today, since changing program empties the semesters, but it would mix programs if that ever changed.

### Modularisation

**Goal:** make each part of the code easy to find, understand, test and change alone. Split `App.tsx` (613 lines: navigation, persistence, scenario list) and `Calculator.tsx` (560 lines) along clear seams, and group the files by feature instead of the flat `components/` folder. Small steps, behaviour unchanged at each one. Target layout:

```
src/
  app/              App, main
  features/
    calculator/     Calculator, SemesterCard, CourseRow, SemesterAdder, SummaryBar, BlocPanel
    scenarios/      ScenarioList, ScenarioNameModal, NewScenarioMenu, NewScenarioButtons, scenarios.ts
    auth/           AuthPage, useAuth
    settings/       SettingsButton, SettingsModal, useTheme
    home/           HomePage
  domain/           gradeMath, gradeTier, types
  catalog/          program data and lookups
  persistence/      repository, Supabase client and generated types
  i18n/             provider, en, fr
  components/ui/    generic pieces, no EPFL knowledge
    buttons/        Button, ToggleCourseButton
    fields/         AutoCompleteField, IncrementField
    modals/         ConfirmModal
    icons/          Icons
  lib/              generic helpers (fuzzyMatch)
  styles/           global.css, gradeTier.css
```

- [ ] Move the files into the target layout
  One commit of `git mv` and import updates, no code changes, so later steps put new code in the right place. `tests/` follows `src/`; update the coverage settings (today `src/lib/` only), `.claude/CLAUDE.md`, `README.md`, `docs/architecture.md`, `docs/database.md` and the skills that name these paths, including CLAUDE.md's rule that grade and credit rules live in `src/lib/` (they move to `domain/`).

- [ ] Persistence behind a repository
  One interface (`load`, `saveMain`, `saveScenario`, `deleteScenario`) with a Supabase implementation and an in-memory one for guests (a `localStorage` one could then give guests persistence for free), used through a `usePlans` hook. All `supabase.from(...)` calls leave `App.tsx`.
- [x] Extract `useAuth` and `useTheme`
- [ ] Real URLs
  Replace the `page` state with a router (e.g. React Router) so the back button, refresh and links work.
- [ ] Don't list a course twice
  `loadSemester` (`src/components/Calculator.tsx:80`) loads every mandatory course without checking what is already added. A BA3 course picked through BA5's search is listed again when BA3 is added, and its credits count twice. The same happens with BA4 and BA6. Skip the courses already added in the program.
- [ ] Split `Calculator.tsx`
  `SemesterCard` and `CourseRow` components; the edit handlers (add semester, set grade, add or remove an elective) as pure functions in `src/lib/` that take and return `SemesterEntry[]`, tested.
- [ ] Extract `ScenarioList` from `App.tsx`
- [ ] Move the program structure into config
  The semester list, the lookback pairs (`ELECTIVE_LOOKBACK_SEMESTER`), the propedeutic semesters and the 60/120 thresholds become program data instead of constants spread over `Calculator.tsx` and `gradeMath.ts`.
- [ ] Pass the program rules into `gradeMath.ts`
  It imports the three catalog files directly, so its tests have to mock them and a new catalog format would reach into the rules. Take the blocs, requirements and courses as arguments.
- [ ] Split the translations from the provider
  `i18n.tsx` holds both dictionaries and the React provider: `en.ts`, `fr.ts` and the provider, keeping the key type from `en`.
- [ ] Separate logic from the screen in `AuthPage.tsx`
  The email validation becomes a tested pure function and the Supabase auth calls move to the auth feature, leaving the page with the form.

## Backlog

### Catalog as data

**Goal:** turn the hand-written catalog (`BachelorDatabase.tsx`, `BlocDatabase.ts`, `RequirementsDatabase.ts`, ~2500 lines of TS) into data per program and per academic year, with one validated loader, so 2026-27 is a data addition instead of a code edit, and courses get a stable id (the EPFL course code) instead of their display name.

**Done so far:** fixed the stale comment in `RequirementsDatabase.ts` on the programs without requirements, and renamed Mechanical Engineering's bachelor-cycle "Bloc 2" to "Bloc 2 (BA3-BA4)", since it showed as a second chip identical to the propedeutic "Bloc 2" (04.12.2026).

**Next:**
- [x] Decide the format with the user
- [ ] Add course codes and convert to CSV
  Decided on 30.12.2026: CSV files in the repo, because the catalog must be easy to read and edit (Excel opens them, GitHub shows them as tables) and changes stay reviewed in diffs. One courses file per program and year (`code`, `name`, `credits`, `semester`, `optional`, `bloc`, `requirement`, `notes`), plus one requirements file per year. The loader accepts `,` and `;`, since Excel writes `;` with French or Swiss settings. The catalog integrity test checks the data.
- [ ] Add 2026-27

### Semester overview

**Goal:** an idea from the user (30.12.2026), not planned yet: a view of the ongoing semester with project and midterm grades per course, and what-if sliders. It would also settle what an ungraded course is. Today a new course gets 4.00, so credit progress looks validated before any exam.

**Done so far:** nothing.

**Next:**
- [ ] Design it with the user

### Code comments

**Goal:** many comments in `src/` are long narratives of past decisions. Now that the rules are in `docs/architecture.md` and the schema in `docs/database.md`, cut them to the why.

**Done so far:** README, architecture and database docs written (see `.claude/PLAN_ARCHIVE.md`).

**Next:**
- [ ] Trim the narrative comments
  Starting with `App.tsx`, `Calculator.tsx`, `gradeMath.ts` and `RequirementsDatabase.ts`; point to the docs instead of repeating them.
- [ ] A short header comment for every module that lacks one
