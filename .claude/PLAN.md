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
| [Database review and hardening](#database-review-and-hardening) | active | Create the new tables, after the course codes |
| [Modularisation](#modularisation) | active | List the Mathematics project once |
| [Sonar findings](#sonar-findings) | active | Fix the accessibility ones |
| [Catalog as data](#catalog-as-data) | active | Add course codes and convert to CSV |
| [Web analytics](#web-analytics) | active | Switch it on in the Vercel dashboard (the user) |
| [Semester overview](#semester-overview) | backlog | Design it with the user |
| [Code comments](#code-comments) | backlog | Trim the narrative comments |

### Order of work

Across workstreams, in the order to do them. The reasons: tests before any refactor; the folder move before new modules are written; the real-data-loss risk before anything cosmetic; CI before the refactors and the first new migration, so every later change is checked automatically; the storage classes before the redesign, so the redesign changes one of them.

1. The accessibility issues Sonar found (*Sonar findings*).
2. Catalog as data: course codes and conversion to CSV (*Catalog*). The new tables identify courses by code, so it comes before them.
3. Stored-data redesign: safe sync, migrate the existing rows, regenerate the types (*Database*).
4. The rest: remaining *Modularisation* steps, 2026-27 data, then *Code comments*. Students choose their study year only once the new tables exist, because the current ones can't store it.
5. *Web analytics* can go in at any time, since it depends on nothing else.
6. Design the *Semester overview* with the user. It comes last because it is a new feature on top of the new tables.

## Active

### Database review and hardening

**Goal:** make the stored data safe and the schema future-proof. The schema itself is sound (RLS on both tables, one policy per operation, `(select auth.uid()) = user_id` with `with check` on insert and update, the unique `(user_id, bachelor, semester)` exists, and since 04.12.2026 only the grants the app needs), but the way the app writes to it can lose data, and the stored JSON copies catalog values that should be looked up. Live state on 05.11.2026: 3 users (all `@epfl.ch`, all confirmed), 10 `semester_entries` rows, 3 `scenarios`. Details in `docs/database.md`.

- [x] Read the live database and bring the schema into the repo
- [x] Lock down `rls_auto_enable` and the leftover `anon` grants
- [x] Fix the policy performance warnings and the missing index
- [x] Stop a failed load from wiping saved semesters
- [x] Don't save data that was just loaded
- [x] Enforce `@epfl.ch` on the server
- [x] Accept more address formats in the form
- [x] Check leaked-password protection: it needs Supabase's Pro plan, so it stays off (docs read on 30.12.2026)
- [x] Decide the stored-data design with the user
- [ ] Create the new tables
  Decided on 30.12.2026: typed rows instead of JSON documents, since the shape is fixed and known. `plans` (`id`, `user_id`, `name`, `bachelor`, `academic_year`, `is_main`, `created_at`, `updated_at`, at most one main plan per user) holds the main calculation and the scenarios. `plan_semesters` (`id`, `plan_id`, `position`, `semester`, unique `plan_id, position`) has one row per semester the student did, in the order of `position` (1, 2, ...), and keeps semesters that have no course. `semester` is checked `BA1`-`BA6`, or `NULL` (no value) for an extra semester. `plan_courses` (`plan_semester_id`, `course_code`, `grade numeric(3,2)` checked 1.00-6.00, `disabled`, key `plan_semester_id, course_code`) holds one grade per row. It fixes today's problems: copied `credits` that a catalog fix never reaches, courses identified by display name, a program choice lost on reload when it has no semesters, and values the database doesn't check. Storage size stays about the same. Depends on the course codes from **Catalog as data**.
  Changed on 01.01.2027: the first version allowed each course once per plan and each of `BA1`-`BA6` once. It could not store a retaken course or a second BA1, which the *Semester overview* needs. The app keeps its current screen and rules on top of these tables: it still adds each of `BA1`-`BA6` once, and its search doesn't offer a course already added.
- [x] Stop-gap: don't report a failed save as saved
- [ ] Make the main-calculation sync safe
  `saveMain` in `src/persistence/accountStorage.ts` deletes all of the user's rows, then inserts the current state. These are two separate requests with no transaction (a transaction would make them succeed or fail together): if the insert fails after the delete, the user's data is gone. Two open tabs also overwrite each other. Replace with one Postgres function, `save_plan`, that writes a whole plan in a transaction.
- [ ] Close the last gaps around signing out from another tab
  If another tab signs out while this one is between the delete and the insert of a save, the insert is refused and the semesters are lost. Signing in again at that moment can also load an account that looks empty. `save_plan` removes both, since it writes everything or nothing. Check them again once the app uses it.
- [ ] Give up on a save that never gets an answer
  Signing out waits for the pending save. If the connection hangs without an error, "Signing out…" stays on screen until the page is reloaded. Add a time limit to the requests of `AccountStorage`, so a hanging one counts as failed and the student is asked what to do.
- [x] Confirm before changing program wipes the semesters
- [x] Surface scenario write failures
- [ ] Migrate the existing rows and regenerate the types
  A migration converting the 10 + 3 existing rows to the new design, verified by counting courses before and after, then `generate_typescript_types`.

### Modularisation

**Goal:** make each part of the code easy to find, understand, test and change alone. Split `App.tsx` (navigation, sign-out, scenario draft) and `Calculator.tsx` along clear seams, and group the files by feature instead of the flat `components/` folder. Small steps, behaviour unchanged at each one. Target layout:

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
  persistence/      storage classes, Supabase client and generated types
  i18n/             provider, en, fr
  components/ui/    generic pieces, no EPFL knowledge
    buttons/        Button, ToggleCourseButton
    fields/         AutoCompleteField, IncrementField
    modals/         ConfirmModal
    icons/          Icons
  lib/              generic helpers (fuzzyMatch)
  styles/           global.css, gradeTier.css
```

- [x] Move the files into the target layout
- [x] Write the storage classes
- [x] Use the storage classes in the app
- [x] Move the saving out of `usePlans` into a tested class, `AccountSaver`
- [x] Extract `useAuth` and `useTheme`
- [ ] Real URLs
  Replace the `page` state with a router (e.g. React Router) so the back button, refresh and links work.
- [x] Don't list a course twice
- [ ] List the Mathematics project once
  The user answered on 01.01.2027 that a student takes it once, in BA5 or BA6. The catalog makes "Mathematics project (bachelor)" mandatory in both, 6 ECTS credits each, so it loads twice. EPFL's page for 2026-27 (MATH-397, read on 31.12.2026) gives 12 credits, in autumn and spring. Check first in the 2025-26 study plan whether one project gives 6 or 12 credits, since listing it once with the wrong number would give a wrong total. That plan could not be opened without signing in on 01.01.2027.
- [x] Split `Calculator.tsx`
- [x] Extract `ScenarioList` from `App.tsx`
- [x] Move the program structure into config
- [x] Pass the program rules into `gradeMath.ts`
- [x] Split the translations from the provider
- [x] Separate logic from the screen in `AuthPage.tsx`
- [x] Save an edit made just before signing out
- [ ] Fill in texts whose value contains `$`
  `t()` in `src/i18n/i18n.tsx` passes the value to `String.replace`, which gives `$&` and `$$` a special meaning, so a scenario name containing them is shown wrong. Pass a function instead, with a test.

### Sonar findings

**Goal:** deal with every issue SonarQube Cloud reports, by fixing it or by marking it "accepted" in Sonar with the reason, so that a new issue stands out. On 31.12.2026 it listed 74: 3 bugs, 5 vulnerabilities and 66 code smells (code that works but is harder to read or maintain). Each was compared with the code, and the steps below cover all 74, the most useful first. They also cover 5 more that the first scan from CI found the same day. The codes such as `S6505` are Sonar's rule names.

- [x] Send the test coverage to Sonar
- [x] Harden the package installs in CI (5 vulnerabilities, `S6505` and `S8543`)
- [ ] Use the browser's own dialog and button elements (3, `S6819`)
  `ConfirmModal` and `ScenarioNameModal` are `<div role="dialog">`, so the Tab key can leave them for the page behind. The browser's own `<dialog>` element keeps the focus inside and closes with Escape. In `src/components/ui/fields/IncrementField.tsx`, the grade you click to type is a `<span role="button">`, which should be a `<button>`.
- [ ] Remove the unused `autoFocus` option of `AutoCompleteField` (1, `S9379`)
  Nothing passes it, so it is removed instead of accepted in Sonar.
- [ ] Fix the hover contrast of the "New scenario" button (1, `S7924`)
  White on `#9ca3af` (`src/styles/global.css:113`) has a contrast of about 2.5 to 1. The accessibility guideline (WCAG AA) asks for 4.5.
- [ ] Simplify the three most complex functions (3, `S3776`)
  Two in `src/domain/gradeMath.ts` (lines 83 and 124) and the chip list in `src/features/calculator/BlocPanel.tsx:43`. Sonar scores how hard a function is to follow, with 15 as its limit. Extract named helpers. The expected values in the tests must not change.
- [x] Give the courses a stable key (1, `S6479`)
- [ ] Accept the position as key in `AutoCompleteField` (2, `S6479`)
  They are pieces of highlighted text with no state, so mixing them up has no effect.
- [ ] Stop redrawing every translated component needlessly (1, `S6481`)
  `LanguageProvider` (`src/i18n/i18n.tsx`) creates a new context object on each render, so everything that calls `useTranslation()` is drawn again. Wrap it in `useMemo`, together with the `$` fix of *Modularisation*.
- [ ] Clean up the small ones that are left (6)
  `Number.parseFloat` instead of `parseFloat` (`S7773`): 2 in `gradeMath.ts` and 4 in `IncrementField.tsx`.
- [x] Turn off the read-only props rule (28, `S6759`)
- [x] Handle a failed session check (1 bug, `S9383`)
- [x] Fix the 7 issues found in the new saving code (3 bugs, `S9383`), and leave the hooks of `src/app/` out of the coverage figure
- [ ] Replace the deprecated `FormEvent` type (2, `S1874`)
  In `ScenarioNameModal.tsx`, with `SubmitEvent` as in `AuthPage.tsx`.
- [ ] Mark the false alarms as accepted in Sonar (12)
  - Sort without a comparator (2 bugs, `S2871`, `BlocPanel.tsx:54` and `62`): the sorted names only build a text to compare two lists, so any consistent order works.
  - Click without a keyboard equivalent (1 bug, `S1082`, `AutoCompleteField.tsx:220`): the arrows and Enter are handled by the input above the list.
  - `async` without `await` (4, `S7503`, `guestStorage.ts`): the methods must return promises, like those of `AccountStorage`.
  - `autoFocus` (3, `S9379`): used on purpose, for example to put the focus on "Cancel" in a confirmation.
  - Redundant `never` (2, `S6571`, `database.types.ts`): the file is generated by Supabase.
- [ ] Reduce the duplicated code
  19% of the lines on 31.12.2026, not counted in the 74 issues. Nearly all of it is the catalog, which **Catalog as data** replaces. The `en` and `fr` texts were the rest, and are left out of the figure since 01.01.2027 because they have the same shape on purpose. Look at the figure again after the conversion.

### Catalog as data

**Goal:** turn the hand-written catalog (`BachelorDatabase.tsx`, `BlocDatabase.ts`, `RequirementsDatabase.ts`, ~2500 lines of TS) into data per program and per academic year, with one validated loader, so 2026-27 is a data addition instead of a code edit, and courses get a stable id (the EPFL course code) instead of their display name.

- [x] Fix the stale comment on the programs without requirements
- [x] Rename Mechanical Engineering's second "Bloc 2" to "Bloc 2 (BA3-BA4)"
- [x] Decide the format with the user
- [ ] Add course codes and convert to CSV
  Decided on 30.12.2026: CSV files in the repo, because the catalog must be easy to read and edit (Excel opens them, GitHub shows them as tables) and changes stay reviewed in diffs. One courses file per program and year (`code`, `name`, `credits`, `semester`, `optional`, `bloc`, `requirement`, `notes`), plus one requirements file per year. The loader accepts `,` and `;`, since Excel writes `;` with French or Swiss settings. The catalog integrity test checks the data.
- [ ] Add 2026-27
  Decided with the user on 31.12.2026: keep both years. The data comes from EPFL's pages, with pass requirements only where the 2026-27 rulebook confirms the credits.
- [ ] Let students choose their study year
  2026-27 by default, while saved data stays on 2025-26. It needs the `academic_year` column of the new tables (*Database*).

### Web analytics

**Goal:** know how many students use the app, asked by the user on 31.12.2026. Vercel Web Analytics shows page views, visitors, referrers, countries and devices in the Vercel dashboard. It counts page views only: no custom event, and never an email, a grade or a scenario name.

- [x] Add the `<Analytics />` component of `@vercel/analytics` next to `App`
- [ ] Switch Web Analytics on in the Vercel dashboard (the user)
  Nothing is recorded without it. The real site counts visits from the next release.

## Backlog

### Semester overview

**Goal:** an idea from the user (30.12.2026), not planned yet: a view of the ongoing semester with project and midterm grades per course, and what-if sliders. It would also settle what an ungraded course is. Today a new course gets 4.00, so credit progress looks validated before any exam.

On 01.01.2027 the user added a second need: a more personal view that fits any trajectory. Many students "zigzag": they fail the blocs of the first year, redo BA1, go straight to BA4 if they then pass, and continue with BA3, BA6 and BA5, sometimes with an extra semester. Today the totals can be right, because a student can overwrite a grade and add the semesters in any order. The history is lost, though: a retaken course keeps only its new grade, in its old semester. Until this view is designed, the calculator stays simple and gets no partial support for retakes.

**Done so far:** nothing.

**Next:**
- [ ] Design it with the user
  It covers the ongoing semester and the free order of semesters: a second BA1, an extra semester, a course taken again in a later one. The credits of a course passed in an extra semester count (the user, 01.01.2027). Assumed, to confirm: they go to the cycle of the course, not of the semester.
- [ ] Count only the latest attempt at a course
  The rules in `src/domain/gradeMath.ts` would use the grade of the latest semester, even when it is lower, and count the credits once. The Mathematics project, listed in both BA5 and BA6, must be listed once before that.
- [ ] Follow EPFL's rules on retakes
  Read on 01.01.2027 on EPFL's pages for the [propedeutic cycle](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/propedeutical-pass/) and the [Bachelor cycle](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/), and in the [table on repeating the first year](https://www.epfl.ch/education/studies/wp-content/uploads/2019/01/Rptition-du-cycle-propdeutique.pdf). The ordinance behind them was not read.

  | Question | Propedeutic cycle (BA1-BA2) | Bachelor cycle (BA3-BA6) |
  |---|---|---|
  | Attempts at a course | 2, the second in the next academic year | 2, the second in the next academic year |
  | Grade that counts | the second, even if lower | the second, even if lower |
  | Course of a passed block or group | can't be retaken, even if failed, except after the MAN | can't be retaken, even if failed |
  | Failed course of a failed block | must be retaken | may be retaken. An elective can be replaced by another of the same block or group |
  | Passed course of a failed block | may be retaken on request if it has an exam in the exam session, and the new grade then replaces the old one. Otherwise its grade is kept | can't be retaken |
  | Longest duration | 2 years, 3 with the MAN | 8 semesters |

  The MAN (*mise à niveau*) is the spring semester of students whose first block averages below 3.50 at the first attempt. Those who pass it retake every first-year course that has an exam in the exam session, even the passed ones, and the courses graded during the semester only if they failed them. A student who completes the first year after a winter session enters the Bachelor cycle in spring, so BA4 can come before BA3.

### Code comments

**Goal:** many comments in `src/` are long narratives of past decisions. Now that the rules are in `docs/architecture.md` and the schema in `docs/database.md`, cut them to the why.

**Done so far:** README, architecture and database docs written (see `.claude/PLAN_ARCHIVE.md`).

**Next:**
- [ ] Trim the narrative comments
  Starting with `App.tsx`, `Calculator.tsx`, `gradeMath.ts` and `RequirementsDatabase.ts`; point to the docs instead of repeating them.
- [ ] A short header comment for every module that lacks one
