# EPFL GPA — Calculations and Predictions

A React + TypeScript app for EPFL Bachelor students to track grades and compute a weighted average across semesters.

## What it does

- Pick a Bachelor program, then add any of its semesters (BA1–BA6).
- Each semester loads its mandatory courses automatically; electives can be found and added through a search bar.
- Enter a grade per course, or temporarily disable one to exclude it from the average without deleting it.
- See a running average per semester, per EPFL "bloc," and an overall weighted average (by ECTS credits) across everything added.
- Save the current set of semesters/grades as a named **scenario** to explore "what-if" changes without touching the main calculation, then save it as a new scenario or overwrite an existing one.
- Use the app as a guest (nothing persists after closing the tab) or sign in with an EPFL account (`name.surname@epfl.ch`) to sync grades and scenarios across sessions via Supabase.

Course data is sourced from the official EPFL study plans (edu.epfl.ch/studyplan) and lives in `src/data/BachelorDatabase.tsx` (courses) and `src/data/BlocDatabase.ts` (bloc groupings).

## Project structure

- `src/App.tsx` — top-level navigation (home / auth / calculator / scenario), auth-state tracking, and Supabase sync for semester entries and scenarios.
- `src/pages/HomePage.tsx` — landing page with Guest / EPFL Account entry points.
- `src/pages/AuthPage.tsx` — EPFL-only (`name.surname@epfl.ch`) sign-in / sign-up form backed by Supabase Auth.
- `src/components/Calculator.tsx` — the Bachelor-picker + semester-grid + summary UI; controlled via props so it can drive either the main calculation state or a scenario draft.
- `src/components/BlocPanel.tsx` — weighted average per EPFL bloc, shown once relevant courses are added.
- `src/components/SummaryBar.tsx` — overall summary (semester count, credits, average).
- `src/components/SemesterAdder.tsx` — add BA1–BA6 semesters for the selected Bachelor.
- `src/components/ScenarioNameModal.tsx` — name/save/overwrite popup for scenarios.
- `src/components/ui/AutoCompleteField.tsx` — generic fuzzy-search combobox, used for the Bachelor picker and elective search.
- `src/components/ui/Button.tsx` — generic button primitive that every button in the app renders through.
- `src/components/ui/ToggleCourseButton.tsx`, `IncrementField.tsx`, `Icons.tsx` — small, focused input/display components.
- `src/lib/fuzzyMatch.ts` — fuzzy-matching/scoring logic behind the search fields.
- `src/lib/gradeMath.ts` — average computation (overall and per-bloc).
- `src/lib/gradeTier.ts` — maps an average to a badge color tier.
- `src/lib/scenarios.ts` — `Scenario` type and helpers for creating/naming scenarios.
- `src/lib/types.ts` — shared `SemesterEntry` / `CourseWithGrade` types.
- `src/data/BachelorDatabase.tsx` — the EPFL program/semester/course data.
- `src/data/BlocDatabase.ts` — maps each program's official "blocs" to their courses.
- `src/services/supabaseClient.ts` — Supabase client singleton (reads `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from `.env.local`).
- `src/services/database.types.ts` — generated Supabase database types.

## Data persistence

Guests get in-memory-only state. Signed-in users (EPFL email) have their `semesterEntries` and `scenarios` synced to Supabase tables (`semester_entries`, `scenarios`), debounced by 1.5s on change, and reloaded on sign-in.

## Running locally

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check and build for production
npm run lint     # run ESLint
```

Requires a `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for auth/persistence to work.

Built with Vite, React 19, TypeScript, Bootstrap 5, and Supabase.
