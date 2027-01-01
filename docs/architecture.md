# Architecture

How the code is organized, how data flows through it, and the EPFL rules it implements. For the database, see [`database.md`](database.md). For what is planned to change, see [`.claude/PLAN.md`](../.claude/PLAN.md).

## Overview

A single-page React app with no backend code of its own. Everything runs in the browser. Supabase provides accounts and storage for signed-in users.

```
src/catalog/  (EPFL catalog, CSV files)
    │  course lists, blocs, requirements
    ▼
Calculator ──edits──► SemesterEntry[]  (React state in usePlans)
    │                      │
    │                      ├──► src/domain/gradeMath.ts  (averages, credits, requirements)
    │                      │          │
    │                      │          ▼
    │                      │    SummaryBar, BlocPanel, semester cards, scenario list
    │                      │
    │                      └──► AccountStorage (Supabase) or GuestStorage (memory)
```

## Folders

| Path | Role |
|---|---|
| `src/app/main.tsx` | Mounts `App` and `PageViews` inside the router, and imports the Bootstrap CSS and `global.css`. |
| `src/app/App.tsx` | Everything app-wide: the page to show and the moves between pages, the scenario draft state, and the sign-out steps. |
| `src/app/pages.ts` | The address of each page, and which page an address shows. |
| `src/app/PageViews.tsx` | Counts page views with Vercel's `<Analytics />`. |
| `src/app/usePlans.ts` | The hook that holds the loaded grades (main calculation and scenarios), and whether they are loaded and saved. It hands every change to an `AccountSaver`. |
| `src/features/calculator/Calculator.tsx` | The program picker, the semester adder and the list of semester cards. It is *controlled*: it owns no grade data, only receives `semesterEntries` and a setter, so the same component edits either the main calculation or a scenario draft. |
| `src/features/calculator/` (others) | `SemesterCard` (one semester: average, credits, courses and course search), `CourseRow` (one course and its grade), `SummaryBar` (semester count, cycle credits, overall average), `BlocPanel` (bloc averages and requirement status chips), `SemesterAdder`. |
| `src/features/scenarios/` | `ScenarioList` (the saved scenarios under the calculator, with their averages), `ScenarioNameModal`, `NewScenarioMenu` / `NewScenarioButtons`, `scenarios.ts` (the `Scenario` type, ids, default names), and `scenarioFailures.ts` (which scenario changes could not be stored). |
| `src/features/auth/` | `AuthPage` (the sign-in / sign-up form), `epflEmail.ts` (which addresses the form accepts), `authService.ts` (the Supabase sign-in and sign-up calls) and `useAuth` (the signed-in user, kept in sync with the Supabase session, whether that session has been checked or the check failed, and sign-out). |
| `src/features/settings/` | `SettingsButton` (gear that opens `SettingsModal`: theme and language) and `useTheme` (light/dark, saved in `localStorage`). |
| `src/features/home/` | `HomePage` (guest or account entry). |
| `src/domain/` | The rules, with no UI, React state or Supabase call: `gradeMath.ts` (all grade/credit rules), `semesterEntries.ts` (the edits: add or remove a semester or course, set a grade), `gradeTier.ts` (grade → colour), `program.ts` (what the rules need to know about a program), `types.ts` (`CourseWithGrade`, `SemesterEntry`). |
| `src/components/ui/` | Generic pieces with no EPFL knowledge: `buttons/` (`Button`, `ToggleCourseButton`), `fields/` (`AutoCompleteField`, a fuzzy search combobox, and `IncrementField`, a grade stepper, 1.00-6.00 by 0.25, click to type), `modals/` (`ModalDialog`, the frame of every dialog, built on the browser's own `<dialog>`, and `ConfirmModal`), `icons/` (`Icons`). |
| `src/lib/` | Generic helpers: `fuzzyMatch.ts` (the search of `AutoCompleteField`), `fillPlaceholders.ts` (the `{name}` placeholders of the texts), `csv.ts` (a strict CSV parser) and `withoutUrlDetails.ts` (removes the query string and hash from the address sent to Vercel, since Supabase can put sign-in tokens there). |
| `src/i18n/` | `en.ts` and `fr.ts` (the texts), `i18n.tsx` (the provider and `useTranslation`). |
| `src/catalog/` | The EPFL catalog: the CSV files of the 2025-26 study plans in `data/`, the loader that checks them (`readCatalog.ts` and the files it uses), and `programs.ts` that serves them to the app (below). |
| `src/persistence/` | `supabaseClient.ts` (the single Supabase client, reads `.env.local`), `database.types.ts` (generated from the schema), `gradeStorage.ts` (the interface `GradeStorage`, for loading and saving a student's grades) and the two classes that implement it: `AccountStorage` in `accountStorage.ts` (signed-in users, in Supabase) and `GuestStorage` in `guestStorage.ts` (guests, in memory). `AccountSaver` in `accountSaver.ts` saves everything one account changes. It sends the scenario changes one after the other, and leaves the main calculation to `SaveQueue` in `saveQueue.ts`, which writes it 1.5 s after the last edit, one save at a time. |
| `src/styles/` | `global.css` (light/dark variables on `[data-bs-theme]`), `gradeTier.css`. |
| `supabase/migrations/` | The database schema and security rules as SQL. |
| `tests/` | Vitest unit tests, mirroring `src/` (see Tests below). |

## State

The state lives in `App.tsx`'s `AppContent` and in the hooks it calls:
- `user` (Supabase session user, or null), from `useAuth`,
- the page shown, worked out from the address (see [Pages and addresses](#pages-and-addresses)),
- `selectedBachelor` + `semesterEntries`: the main calculation, from `usePlans`,
- `scenarios`: the saved scenarios, from `usePlans`,
- `signOutStep`: saving the last edit before signing out, or asking what to do when that failed,
- `draftBachelor` + `draftEntries` + `editingScenarioId`: the scenario being created or edited,
- `theme` from `useTheme` (and `language` in `LanguageProvider`), both saved in `localStorage`.

Updates are immutable: the functions of `src/domain/semesterEntries.ts` take the entries and return new arrays and objects instead of changing them in place. This matters because "duplicate current as scenario" shares the main state's array with the draft.

A `SemesterEntry` is `{bachelor, semester, courses: CourseWithGrade[]}`, and a `CourseWithGrade` is the catalog's `{name, credits, optional?}` plus `grade` and `disabled`. This same shape is what gets stored in the database.

## Pages and addresses

React Router, a library that links addresses to pages, gives `App.tsx` the current address. `src/app/pages.ts` decides which page it shows:

| Address | Page | When it has nothing to show |
|---|---|---|
| `/` and any unknown address | home | |
| `/sign-in` | the sign-in form | the calculator, for a user already signed in |
| `/calculator` | the main calculation | |
| `/scenario` | the scenario draft | the calculator, when no draft is open |

The grades and the draft are kept above the pages, so changing page loses neither the grades nor a pending save. Leaving the scenario page drops the draft, with the browser's back button as with Cancel. A refresh starts the app again: a signed-in user's grades are loaded, a guest's are gone.

**Session check.** After a refresh, a signed-in user looks like a guest until Supabase has found their session. The calculator shows "Loading..." until then (`sessionChecked`), so nobody types a grade into a guest calculator that is about to be replaced. Guests don't wait for the network. With an expired session and a server that answers with errors, the wait is about 25 seconds.

**Vercel.** `vercel.json` answers every address with `index.html`, since only the app knows its pages. Without it, a refresh on `/calculator` would give a 404 error. `src/app/PageViews.tsx` counts each page for Vercel Web Analytics, so an address must never hold personal data.

## The catalog (`src/catalog/`)

The data is in `src/catalog/data/2025-26/`, which Excel opens and GitHub shows as tables:
- **One file per program** (14, e.g. `computer-science.csv`), with one line per course: its code, name, credits, semesters, whether it is optional, its bloc and its requirement. Optional courses (electives) are not loaded with the semester but offered in its search field. Mathematics, Microengineering and Physics have no blocs.
- **`requirements.csv`**: the formal pass rules of each program, as `block` or `group` requirements (below), with the credits its rulebook states. Only the ones whose courses match that total exactly are modeled. The others are there too, marked `not modeled`, with the reason. Mathematics, Microengineering and Physics have none modeled.

To change a course, edit its line and run `npm test`. The columns are described at the top of `readCourses.ts` and `readRequirements.ts`. The files can use `,` or `;` between columns, since Excel writes `;` with French or Swiss settings.

**Course codes.** Each course has EPFL's code (`CS-250`), or an id starting with `LOCAL-` when EPFL has no single code, such as the yearly choice of SHS courses. EPFL reuses codes: from one year to the next, the same code can mean another course, so a code identifies a course only together with its year. `getCourseCode` in `programs.ts` gives the code, but nothing in the app uses it yet.

The code around the data:
- **The loader** turns the files into programs and checks every value. A wrong one stops the app and the tests with the file and line to fix, because a typo would otherwise silently drop a course from a bloc. Each of its files uses the ones above it:

  | File | What it does |
  |---|---|
  | `catalogLine.ts` | reads the lines of any catalog file and the cells they share (name, credits, "yes"), and reports the errors |
  | `readCourses.ts` | reads a program's file, and sorts its courses by semester and by bloc |
  | `readRequirements.ts` | reads `requirements.csv`, joins each requirement with its courses, and checks that the courses of a block add up to its rulebook's total |
  | `readCatalog.ts` | joins both into one program per Bachelor |
- **`BlocDatabase.ts`** and **`RequirementsDatabase.ts`**: which bloc or group a course belongs to.
- **`bachelorStructure.ts`**: what every program shares, namely the semesters `BA1`-`BA6`, which of them are propedeutic, the credits each cycle needs, and the elective lookback pairs.
- **`programs.ts`**: loads the files once, and `getProgram(name)` gives one `Program` (`src/domain/program.ts`). Vite puts the text of the files in the app's own code when it builds it, so nothing is downloaded separately.

**Why a `Program` object.** The rules in `gradeMath.ts` take it as an argument and never import the catalog. They can be tested with a small made-up program, and a new catalog format changes only `src/catalog/`.

## The rules, as implemented

All in `src/domain/gradeMath.ts`. A course counts only if it is added and not disabled. Credits, bloc averages and requirements look only at the semesters of the given program.

- **Averages** (semester, overall, bloc, scenario): credit-weighted, rounded to 3 decimals, `null` when nothing counts.
- **Block requirement**: passed when every course of the block is present and the block's weighted average, rounded to the hundredth, is >= 4.00, so from 3.995. Compensation applies: a passed block validates all of its credits, including courses below 4.00. An unpassed or incomplete block validates none of them.
- **Group requirement**: passed when the courses individually graded >= 4.00 add up to the required credits. No compensation.
- **SHS & MGT transversal** is a block with `individualCreditValidation`: its pass status follows the block rule, but each SHS course's credits count on their own as soon as it is >= 4.00, because it is spread one course per semester over BA3-BA6.
- **Propedeutic requirements**, "Bloc 1 (Propédeutique)" and "Bloc 2 (Propédeutique)", hold the same courses as the blocs of the same name, for each program that has requirements modeled.
- **Cycle credits**: credits validated in BA1-BA2 count toward 60 (propedeutic), BA3-BA6 toward 120 (Bachelor cycle). A course outside every block validates its own credits at >= 4.00.
- **Elective lookback**: a BA5 card's search also offers every BA3 course, and BA6 every BA4 course (`electiveLookback` in `src/catalog/bachelorStructure.ts`), since those semesters run in the same season. A course already added anywhere in the program isn't offered again.
- **No course twice**: a BA3 course picked through BA5's search stays in BA5 when BA3 is added, and BA3 leaves it out (`addSemester` in `src/domain/semesterEntries.ts`), otherwise its credits would count twice. Once removed from BA5, it can be added back through BA3's search. Only picked courses are left out. A course that is required but done in either of two semesters is listed as an elective of both, so that the student picks the semester: this is the case of "Mathematics project (bachelor)" (12 credits, BA5 or BA6).

**Why averages show three decimals.** EPFL sets averages to the hundredth. The third decimal shows students how far they are from the rounding. **Known limit.** An exact average between 3.9945 and 3.995 is shown as 3.995 but doesn't pass, since it rounds to 3.99. This takes grades typed between the quarter steps. With quarter grades, no block of the 2025-26 catalog can average from 3.995 to just under 4.00.

Sources: the [ordinance on the assessment of studies](https://epfl.ch/schools/sb/sph/wp-content/uploads/Ordonnance-controle-etudes-BAMA-414.132.2.pdf) (RS 414.132.2, version of 01.09.2024: art. 6 for blocks and groups, art. 8 for grades and averages), EPFL's [Bachelor cycle requirements](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/), [propedeutic pass](https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/propedeutical-pass/), and each section's rulebook linked from the [study plans page](https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/).

## Persistence

`usePlans` creates one storage and one `AccountSaver` per account, and uses the saver only once the load has succeeded. When the account changes, the saver is closed and the grades are cleared. A closed saver sends nothing more, so an edit can never be written to another account. It also reports nothing more, so the result of a late request never appears on the next account's screen.

**Why a class and not the hook.** The order of the requests and the failures don't depend on React, so they are tested without a browser. The hook keeps only what is on screen.

Guests go through `GuestStorage`, which keeps everything in memory until the page is closed (only the theme and language are saved, in `localStorage`). Signed-in users: see [`database.md`](database.md#how-the-app-uses-it).

## Tests

Unit tests use Vitest, which reuses `vite.config.ts`, so tests import the code exactly as the app does. Tests live in `tests/`, which mirrors `src/` (`tests/domain/gradeMath.test.ts` tests `src/domain/gradeMath.ts`) and is type-checked by `npm run build` through `tsconfig.app.json`. Each test file imports `describe`, `it` and `expect` from `vitest` explicitly. Tests cover the pure logic in `src/domain/`, `src/lib/` and `src/features/scenarios/`, and the storage classes, the account saver and the save queue in `src/persistence/` (against an in-memory fake of Supabase), through their exported functions, with expected values computed by hand in a comment. `tests/domain/gradeMath.test.ts` uses a small made-up program, so the rules are tested apart from the 2025-26 data. `tests/catalog/catalog.test.ts` checks the real catalog: every course has a code, no course is mandatory in two semesters, and each modeled block adds up to the credit total its rulebook states. The checks on the files themselves (unique names and codes, known semesters...) are in the loader, tested with small made-up files in `tests/catalog/readCatalog.test.ts`. `npm test` runs them once; `npx vitest` re-runs them on every save.

## Translations

`src/i18n/en.ts` and `src/i18n/fr.ts` each hold one flat `key → string` dictionary, and `src/i18n/i18n.tsx` serves them. Components call `const { t } = useTranslation()` and `t('calc.average')`; `{name}` placeholders are filled with `t(key, { name })`. The TypeScript type of the keys comes from the `en` dictionary, so a typo in a key, or a key missing from `fr`, is a compile error. A test checks that both languages use the same placeholders. Catalog names (programs, courses, blocs) are not translated.

## Hardcoded parts

These are the places that make the app rigid today. Each is a step under "Modularisation" or "Catalog as data" in `.claude/PLAN.md`.
- The app loads one academic year, 2025-26 (the folder named in `src/catalog/programs.ts`).
- The semesters, the lookback pairs and the 60/120 thresholds are one constant shared by every program (`src/catalog/bachelorStructure.ts`).
- Course identity is the display name in the app and in saved user data, although the catalog now has course codes.
- New courses default to grade 4.00, which counts as passed.
