# Architecture

How the code is organized, how data flows through it, and the EPFL rules it implements. For the database, see [`database.md`](database.md). For what is planned to change, see [`.claude/PLAN.md`](../.claude/PLAN.md).

## Overview

A single-page React app with no router and no backend code of its own. Everything runs in the browser. Supabase provides accounts and storage for signed-in users.

```
src/catalog/  (EPFL catalog, CSV files)
    │  course lists, blocs, requirements
    ▼
Calculator ──edits──► SemesterEntry[]  (React state in App.tsx)
    │                      │
    │                      ├──► src/domain/gradeMath.ts  (averages, credits, requirements)
    │                      │          │
    │                      │          ▼
    │                      │    SummaryBar, BlocPanel, semester cards, scenario list
    │                      │
    │                      └──► Supabase (signed-in only; debounced sync in App.tsx)
```

## Folders

| Path | Role |
|---|---|
| `src/app/main.tsx` | Mounts `App` and imports the Bootstrap CSS and `global.css`. |
| `src/app/App.tsx` | Everything app-wide: the "page" state (`home` / `auth` / `calculator` / `scenario`), the main calculation and the scenario draft state, every Supabase data read and write, and the saved-scenarios list rendering. |
| `src/features/calculator/Calculator.tsx` | The program picker, the semester adder and the semester cards with their courses. It is *controlled*: it owns no grade data, only receives `semesterEntries` and a setter, so the same component edits either the main calculation or a scenario draft. |
| `src/features/calculator/` (others) | `SummaryBar` (semester count, cycle credits, overall average), `BlocPanel` (bloc averages and requirement status chips), `SemesterAdder`. |
| `src/features/scenarios/` | `ScenarioNameModal`, `NewScenarioMenu` / `NewScenarioButtons`, and `scenarios.ts` (the `Scenario` type, ids, default names). |
| `src/features/auth/` | `AuthPage` (the sign-in / sign-up form), `epflEmail.ts` (which addresses the form accepts), `authService.ts` (the Supabase sign-in and sign-up calls) and `useAuth` (the signed-in user, kept in sync with the Supabase session, and sign-out). |
| `src/features/settings/` | `SettingsButton` (gear that opens `SettingsModal`: theme and language) and `useTheme` (light/dark, saved in `localStorage`). |
| `src/features/home/` | `HomePage` (guest or account entry). |
| `src/domain/` | The rules, with no UI, React state or Supabase call: `gradeMath.ts` (all grade/credit rules), `gradeTier.ts` (grade → colour), `program.ts` (what the rules need to know about a program), `types.ts` (`CourseWithGrade`, `SemesterEntry`). |
| `src/components/ui/` | Generic pieces with no EPFL knowledge: `buttons/` (`Button`, `ToggleCourseButton`), `fields/` (`AutoCompleteField`, a fuzzy search combobox, and `IncrementField`, a grade stepper, 1.00-6.00 by 0.25, click to type), `modals/` (`ConfirmModal`), `icons/` (`Icons`). |
| `src/lib/` | Generic helpers: `fuzzyMatch.ts` (course search) and `csv.ts` (a strict CSV parser). |
| `src/i18n/` | `en.ts` and `fr.ts` (the texts), `i18n.tsx` (the provider and `useTranslation`). |
| `src/catalog/` | The EPFL catalog: the CSV files of the 2025-26 study plans in `data/`, `readCatalog.ts` that checks them, and `programs.ts` that serves them to the app (below). |
| `src/persistence/` | `supabaseClient.ts` (the single Supabase client, reads `.env.local`), `database.types.ts` (generated from the schema), `gradeStorage.ts` (the interface `GradeStorage`, for loading and saving a student's grades) and the two classes that implement it: `AccountStorage` in `accountStorage.ts` (signed-in users, in Supabase) and `GuestStorage` in `guestStorage.ts` (guests, in memory). `App.tsx` doesn't use them yet. |
| `src/styles/` | `global.css` (light/dark variables on `[data-bs-theme]`), `gradeTier.css`. |
| `supabase/migrations/` | The database schema and security rules as SQL. |
| `tests/` | Vitest unit tests, mirroring `src/` (see Tests below). |

## State

All state lives in `App.tsx`'s `AppContent` as `useState`:
- `user` (Supabase session user, or null), from `useAuth`,
- `page`: which screen is shown (a page change is a re-render, not a URL change, so the browser's back button leaves the site),
- `selectedBachelor` + `semesterEntries`: the main calculation,
- `scenarios`: the saved scenarios,
- `draftBachelor` + `draftEntries` + `editingScenarioId`: the scenario being created or edited,
- `theme` from `useTheme` (and `language` in `LanguageProvider`), both saved in `localStorage`.

Updates are immutable: handlers in `Calculator.tsx` build new arrays and objects instead of changing them in place. This matters because "duplicate current as scenario" shares the main state's array with the draft.

A `SemesterEntry` is `{bachelor, semester, courses: CourseWithGrade[]}`, and a `CourseWithGrade` is the catalog's `{name, credits, optional?}` plus `grade` and `disabled`. This same shape is what gets stored in the database.

## The catalog (`src/catalog/`)

The data is in `src/catalog/data/2025-26/`, which Excel opens and GitHub shows as tables:
- **One file per program** (14, e.g. `computer-science.csv`), with one line per course: its code, name, credits, semesters, whether it is optional, its bloc and its requirement. Optional courses (electives) are not loaded with the semester but offered in its search field. Mathematics, Microengineering and Physics have no blocs.
- **`requirements.csv`**: the formal pass rules of each program, as `block` or `group` requirements (below), with the credits its rulebook states. Only the ones whose courses match that total exactly are modeled. The others are there too, marked `not modeled`, with the reason. Mathematics, Microengineering and Physics have none modeled.

To change a course, edit its line and run `npm test`. The columns are described at the top of `readCatalog.ts`. The files can use `,` or `;` between columns, since Excel writes `;` with French or Swiss settings.

**Course codes.** Each course has EPFL's code (`CS-250`), or an id starting with `LOCAL-` when EPFL has no single code, such as the yearly choice of SHS courses. EPFL reuses codes: from one year to the next, the same code can mean another course, so a code identifies a course only together with its year. `getCourseCode` in `programs.ts` gives the code, but nothing in the app uses it yet.

The code around the data:
- **`readCatalog.ts`**: turns the files into programs and checks every value. A wrong one stops the app and the tests with the file and line to fix, because a typo would otherwise silently drop a course from a bloc. It also checks that the courses of a block add up to its rulebook's total.
- **`BlocDatabase.ts`** and **`RequirementsDatabase.ts`**: which bloc or group a course belongs to, and how a bloc's name is shown.

- **`bachelorStructure.ts`**: what every program shares, namely the semesters `BA1`-`BA6`, which of them are propedeutic, the credits each cycle needs, and the elective lookback pairs.
- **`programs.ts`**: loads the files once, and `getProgram(name)` gives one `Program` (`src/domain/program.ts`). Vite puts the text of the files in the app's own code when it builds it, so nothing is downloaded separately.

**Why a `Program` object.** The rules in `gradeMath.ts` take it as an argument and never import the catalog. They can be tested with a small made-up program, and a new catalog format changes only `src/catalog/`.

## The rules, as implemented

All in `src/domain/gradeMath.ts`. A course counts only if it is added and not disabled. Credits, bloc averages and requirements look only at the semesters of the given program.

- **Averages** (semester, overall, bloc, scenario): credit-weighted, rounded to 3 decimals, `null` when nothing counts.
- **Block requirement**: passed when every course of the block is present and the block's weighted average is >= 4.00. Compensation applies: a passed block validates all of its credits, including courses below 4.00. An unpassed or incomplete block validates none of them.
- **Group requirement**: passed when the courses individually graded >= 4.00 add up to the required credits. No compensation.
- **SHS & MGT transversal** is a block with `individualCreditValidation`: its pass status follows the block rule, but each SHS course's credits count on their own as soon as it is >= 4.00, because it is spread one course per semester over BA3-BA6.
- **Propedeutic requirements** (Bloc 1, Bloc 2) hold the same courses as the blocs `Propedeutics Block 1` and `2`, for each program that has requirements modeled.
- **Cycle credits**: credits validated in BA1-BA2 count toward 60 (propedeutic), BA3-BA6 toward 120 (Bachelor cycle). A course outside every block validates its own credits at >= 4.00.
- **Elective lookback**: a BA5 card's search also offers every BA3 course, and BA6 every BA4 course (`electiveLookback` in `src/catalog/bachelorStructure.ts`), since those semesters run in the same season. A course already added anywhere in the program isn't offered again.

Sources: EPFL's [Bachelor cycle requirements](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/), [propedeutic pass](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/propedeutical-pass/), and each section's rulebook linked from the [study plans page](https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/).

## Persistence

Guests: nothing is saved (only the theme and language, in `localStorage`). Signed-in users: see [`database.md`](database.md#how-the-app-uses-it).

## Tests

Unit tests use Vitest, which reuses `vite.config.ts`, so tests import the code exactly as the app does. Tests live in `tests/`, which mirrors `src/` (`tests/domain/gradeMath.test.ts` tests `src/domain/gradeMath.ts`) and is type-checked by `npm run build` through `tsconfig.app.json`. Each test file imports `describe`, `it` and `expect` from `vitest` explicitly. Tests cover the pure logic in `src/domain/`, `src/lib/` and `src/features/scenarios/scenarios.ts`, and the storage classes in `src/persistence/` (against an in-memory fake of Supabase), through their exported functions, with expected values computed by hand in a comment. `tests/domain/gradeMath.test.ts` uses a small made-up program, so the rules are tested apart from the 2025-26 data. `tests/catalog/catalog.test.ts` checks the real catalog: every course has a code, and each modeled block adds up to the credit total its rulebook states. The checks on the files themselves (unique names and codes, known semesters...) are in `readCatalog.ts`, tested with small made-up files. `npm test` runs them once; `npx vitest` re-runs them on every save.

## Translations

`src/i18n/en.ts` and `src/i18n/fr.ts` each hold one flat `key → string` dictionary, and `src/i18n/i18n.tsx` serves them. Components call `const { t } = useTranslation()` and `t('calc.average')`; `{name}` placeholders are filled with `t(key, { name })`. The TypeScript type of the keys comes from the `en` dictionary, so a typo in a key, or a key missing from `fr`, is a compile error. A test checks that both languages use the same placeholders. Catalog names (programs, courses, blocs) are not translated.

## Hardcoded parts

These are the places that make the app rigid today. Each is a step under "Modularisation" or "Catalog as data" in `.claude/PLAN.md`.
- The app loads one academic year, 2025-26 (the folder named in `src/catalog/programs.ts`).
- The semesters, the lookback pairs and the 60/120 thresholds are one constant shared by every program (`src/catalog/bachelorStructure.ts`).
- Course identity is the display name in the app and in saved user data, although the catalog now has course codes.
- `App.tsx` combines navigation, persistence and rendering; navigation has no URLs.
- New courses default to grade 4.00, which counts as passed.
