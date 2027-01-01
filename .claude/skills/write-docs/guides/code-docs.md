# Code docs: comments in TypeScript and SQL

Comments state the contract and the why. The rules themselves are explained in `docs/architecture.md`, the schema in `docs/database.md`, and the history in git. **Why split them.** A comment is read at the call site, where the reader wants the contract fast. A long design essay there hides it and goes stale without anyone noticing. Many comments in `src/` are still such essays: `.claude/PLAN.md` ("Code comments") plans to trim them.

Lines wrap at Prettier's `printWidth` (100, in `package.json`). TypeScript already states the types, so comments there never repeat them.

## Module header: one short block

Every module starts with a `/** */` comment saying what it is for and where it sits: what feeds it, what uses it.

```ts
/**
 * The EPFL grade and credit rules: averages, cycle credits, bloc averages and
 * requirement statuses. Pure functions over SemesterEntry[]; the components
 * only display what these return. The rules are explained in docs/architecture.md.
 */
```

Keep it to what a reader needs before reading the code. A list of the module's concepts, or the format of the file it reads, can follow when the module can't be used without it.

**`/** */` or `//`.** A comment that describes a module, function, type or field is a `/** */` block, and so is any comment that runs over a paragraph. `//` is for a short note of a few lines inside the code or above a constant.

## Functions: a full doc comment

Every named function gets a full `/** */` doc comment: exported or private, a method, a helper in a test or a hook. Components have a lighter form (below). The editor shows it on hover wherever the function is used:

```ts
/**
 * Computes the credit-weighted average of the courses that count (added and not
 * disabled).
 *
 * @param courses the courses of one or several semesters. They are not changed
 * @returns the average rounded to 3 decimals, or null when no course counts, so
 * that "no average yet" is not shown as 0
 */
export function computeAverageForCourses(courses: CourseWithGrade[]): number | null {
```

| Part | What it says | Left out when |
|---|---|---|
| Summary | 1-2 sentences, starting with a verb: what the function does or computes | never |
| `@param` | one line per parameter: what it holds, with its units, valid range or an example value | the function has no parameter |
| `@returns` | what comes back, with the special values (`null`, an empty array), the order and the rounding | the function returns nothing (`void`) |
| `@throws` | the condition of the error | the function never throws |

**Why every function.** A function that can be used from its doc alone is easier to maintain. It is also a test of the function. When its summary needs an "and" between two unrelated things, or its doc is hard to write, the function does too much and should be split.

**Say what the type doesn't.** `@param courses the courses` is noise. `@param courses every course of the program, in the order of the lines` tells the reader what to pass.

**What a caller could get wrong goes in.** Whether the input is changed (it never should be: state is immutable), what counts toward a total (disabled courses, incomplete blocks), units (ECTS credits, grades 1.00-6.00), the program the data must belong to, and the order of calls.

**When a short why belongs in the comment.** When the caller needs it to use the function correctly. A sentence is enough, with a pointer to the doc that has the full reasoning ("see docs/architecture.md, the rules as implemented").

**Components** get a sentence or two on what they show, without `@param`. Their props are documented field by field in the props interface ("Types, interfaces and props" below). `@returns` stays only when it says something, such as "null while there is nothing to show". **Why.** Every component takes props and returns what it displays, so a line saying so tells the reader nothing.

**Callbacks** passed directly to another function (`courses.map(({ name }) => name)`) need no doc.

**Plain JavaScript** (`.mjs` in `tooling/`) has no types, so there the tags carry them: `@param {string} page a path under STUDY_PLAN_URL`.

## Types, interfaces and props

A field gets a `/** */` comment when its name and type don't say what it holds or what a value means:

```ts
export interface CourseWithGrade extends Course {
  grade: number;
  /** Left out of every average and credit total, but kept on the card. */
  disabled: boolean;
}
```

A component's props interface follows the same rule. A union of literal values (`'block' | 'group'`) documents itself, so explain only what each value means when the name doesn't.

## Constants

A constant gets a comment on where its value comes from:

```ts
// EPFL's propedeutic cycle is passed with 60 credits validated in BA1-BA2.
export const PROPEDEUTIC_REQUIRED_CREDITS = 60;
```

The catalog files cite their source (the study plan, the rulebook) per program, since a reader checks a credit value against it.

## Inline comments: moderate

- **A short header per logical block** of a long function or component: `// Validate each block, then credit the courses outside every block.` It lets a reader skim the structure.
- **The why on anything a reader would question:** a guard, an EPFL exception (the SHS block), a workaround, an eslint-disable (always with its reason).
- **Not a narration of what the next line does.** `// set the grade` adds nothing.
- **Not history.** "The previous Date.now()-based scheme broke inserts" belongs in the commit message. The comment says the current reason: "must be a UUID, since `scenarios.id` is a `uuid` column".

## SQL migrations

A migration is read by the next person changing the schema, and by CI. Its comments say:

- at the top, what the migration changes and why, in a few lines;
- before each policy, grant or revoke, who it allows to do what, in plain words ("a signed-in user can read only their own rows");
- before anything surprising (a `security definer` function, a revoke), the reason.

An applied migration is never edited, even to fix a comment: its file must stay what was run.

## Existing comments

Don't rewrite comments in a change that only passes by. When you change a file's code, bring the docs of all its functions to this form, and move any long reasoning it drops to `docs/architecture.md` or `docs/database.md` if it is not already there, so it is not lost.

## Checklist

- [ ] Every new or changed module has a `/** */` header, and every new or changed function a full doc comment: summary, `@param`, `@returns`, `@throws`. A component has its summary, and its props are documented in their interface.
- [ ] Comments state special returns, what counts, units and whether input is changed, where a caller could get them wrong.
- [ ] No comment repeats a type or narrates history.
- [ ] Comments explain why and head long blocks.
