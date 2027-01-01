# Glossary

The terms of the app and of EPFL's rules, so every doc, comment and UI string says the same thing the same way. Code names are the ones in `src/`, the French words are the ones in `src/i18n/fr.ts`. Add a row the first time a doc introduces a term.

## The study plan

| Term in docs | Code name | French (UI) | Meaning |
|---|---|---|---|
| program | `bachelor` (parameter), `Bachelor` (type), `bachelor` (column) | programme | one of EPFL's Bachelor sections, such as Computer Science. The code says "bachelor" for historical reasons. Docs say "program" |
| semester | `semester`, `'BA1'` ... `'BA6'` | semestre | one of the six Bachelor semesters |
| course | `Course` (catalog), `CourseWithGrade` (with the user's grade) | cours | identified by its exact display name, unique in its program |
| elective | `optional: true` | | a course not loaded with its semester, but offered in the semester's search field |
| ECTS credits, credits | `credits` | crédits | the course's weight, an integer. Averages are weighted by it |
| grade | `grade` | note | 1.00-6.00, by 0.25. 4.00 is the pass line |
| disabled course | `disabled: true` | désactivé | kept on the card but left out of every average and credit total |
| catalog | `src/catalog/` | | the programs, courses, blocs and requirements of 2025-26, in CSV files |

## The rules

| Term in docs | Code name | French (UI) | Meaning |
|---|---|---|---|
| bloc | `BlocDatabase.ts`, `BlocAverage`, `computeBlocAverages` | bloc | an **informational** group of courses with its own average, shown in the bloc panel. Not a pass rule |
| block requirement, block | `BlockRequirement`, `kind: 'block'` | | a **formal pass rule**: passed when every course is present and the weighted average, rounded to the hundredth, is at least 4.00 (so from 3.995). Compensation applies |
| group requirement, group | `GroupRequirement`, `kind: 'group'` | | a formal pass rule: passed when the courses graded at least 4.00 add up to the required credits. No compensation |
| requirement | `Requirement`, `RequirementStatus` | | a block or a group requirement |
| compensation | | | a grade below 4.00 balanced by others in the same block, so the block still passes |
| validated credits | `CycleCredits` | crédits validés | credits that count toward a cycle: a passed block's courses, or a course outside every block graded at least 4.00 |
| propedeutic cycle | `PROPEDEUTIC_REQUIRED_CREDITS` (60) | cycle propédeutique | BA1-BA2, passed with 60 validated credits |
| Bachelor cycle | `BACHELOR_CYCLE_REQUIRED_CREDITS` (120) | cycle bachelor | BA3-BA6, passed with 120 validated credits |
| SHS & MGT transversal | `individualCreditValidation` | | the block spread over BA3-BA6 whose courses validate their credits one by one |
| weighted average, average | `computeAverageForCourses` | moyenne | the sum of grade times credits over the courses that count, divided by the sum of their credits, rounded to 3 decimals. `null` when nothing counts |
| elective lookback | `ELECTIVE_LOOKBACK_SEMESTER` | | BA5 also offers the BA3 courses, BA6 the BA4 courses |

**Bloc or block.** The two are different things that EPFL's French calls by the same word. In English docs and code, "bloc" is the informational grouping and "block" the pass rule. Don't mix them. The names shown to the user always say "Bloc" ("Bloc A", "Bloc 1 (Propédeutique)"), for both: it is the word of the rulebooks, which exist in French. EPFL's English pages write "Block".

## The app

| Term in docs | Code name | French (UI) | Meaning |
|---|---|---|---|
| main calculation | `semesterEntries`, `semester_entries` (table) | calcul actuel | the user's real semesters and grades |
| semester entry | `SemesterEntry` | | one semester of one program with its courses: the shape stored in the database |
| scenario | `Scenario`, `scenarios` (table) | scénario | a saved "what-if" copy of a calculation, with a name |
| draft | `draftEntries`, `draftBachelor` | | the scenario being created or edited, before it is saved |
| guest | `user === null` | invité | a user without an account. Nothing is saved |
| signed-in user | `user` | | a user with an `@epfl.ch` account, whose data syncs to Supabase |

## Supabase

| Term in docs | Meaning |
|---|---|
| the live project | the Supabase project `EPFL GPA Calculator`, with real users' data |
| anon key, publishable key | the public key the browser sends. It identifies the project, not a user |
| RLS, Row Level Security | Postgres's per-row access rules, the policies on each table |
| policy | one RLS rule, for one operation (select, insert, update, delete) |
| migration | a file in `supabase/migrations/` that changes the schema, applied once and never edited |
| `anon`, `authenticated` | the database roles of a request without and with a signed-in user |
