---
name: write-tests
description: Use when writing or expanding automated tests in this repo, such as Vitest unit tests for the grade and credit rules in src/domain/, a catalog integrity test for src/catalog/, tests for a pure state helper, or a regression test for a bug that was just fixed. Applies whether invoked directly or by test-agent. It requires searching for existing tests before writing, a hand-computed expected value behind every numeric check, the EPFL edge cases (the 4.00 pass line, compensation, incomplete blocks, the BA2/BA3 cycle boundary, null averages), no Supabase calls, and a tests/ tree that mirrors src/. Work happens in the checkout that holds the code under test, never in a new worktree. Trigger on "write tests", "add test coverage", "test this module", "add a regression test".
---

# Writing tests

Companion to `review-changes`, which reviews tests against this bar, and `write-docs`. Follow the sections in order.

The suite is Vitest, which reuses `vite.config.ts`, so tests import the code exactly as the app does. Tests are TypeScript and are type-checked by `npm run build` (`tsconfig.app.json` includes `tests/`), so a test with a type error breaks the build.

## 0. Where to work: the main checkout

Write tests directly in the project's working directory, on the branch that is checked out. Don't create or enter a git worktree (no `isolation: "worktree"`, no `EnterWorktree`), and don't create or switch branches. **Why.** The tests must run against the code just written, which sits uncommitted in the main checkout. A worktree starts from the last commit and doesn't see it. The exception is an agent dispatched into a worktree that already holds the code under test: it writes the tests there. Don't commit either: the dispatcher reviews and commits.

## 1. Search before you write: no duplicate checks

Before writing a test, find what already tests the same code:

1. Open the mirrored test file for the module (section 4). It is the first place a test for that code belongs.
2. Grep `tests/` for the function names under test, and for the behaviour: the name alone, since `it('...')` titles describe behaviour and rarely repeat the function name.
3. Read the matching tests. For each check you plan to add, decide:

| Existing coverage | Action |
|---|---|
| A test asserts the same behaviour on equivalent input | Don't add it. Note it in your report |
| A test covers the behaviour but misses a case (an edge, a branch) | Extend that test, or add a case to its `it.each` table |
| A test covers it weakly (only "not null", a loose `toBeCloseTo`) | Strengthen that test rather than writing a second one beside it |
| Nothing covers it | Write a new test |

**Why.** Two tests asserting the same thing double the maintenance and the noise of a failure, and give no extra protection. A suite where each behaviour is pinned once is easy to read and to change.

## 2. Every check is useful

A test that doesn't fail when the logic it targets is broken is worse than no test, because it inflates confidence for free. Coverage is a byproduct, not the goal.

- **For every test, name the behaviour that breaks if it is deleted.** If you can't, rewrite or drop it. The same goes for each `expect` inside a test: one implied by another in the same test is noise.
- **No tautological assertions:** expecting a constant you just set, expecting only `.not.toThrow()` or `.not.toBeNull()` when the function returns a value worth checking, expecting a mock's own return value instead of the code's behaviour, checking only an array's length when its contents are checkable.
- **Check against a hand-computed EPFL case, not one run's output.** Work the expected value out by hand from the rule in `docs/architecture.md` (the "rules as implemented" section), and write the arithmetic in a comment above the `expect`, as the existing tests do:

  ```ts
  // (5.00 * 6 + 4.00 * 4) / (6 + 4) = 46 / 10
  expect(computeAverageForCourses([course(5, 6), course(4, 4)])).toBe(4.6);
  ```

  Copying what the code printed into the test only proves the code returns what it returns. If the hand computation and the code disagree, one of them is wrong: find out which before going on (section 7).
- **Mutation mindset.** If you can flip a `>=` to `>`, change `4` to `4.25`, or drop a `!course.disabled` and no test fails, that's a gap, even though the coverage report won't flag it. The pass line at exactly 4.00 is the classic one.
- **Pick the matcher for the number.** The averages are rounded to 3 decimals and returned through `parseFloat`, so `toBe(4.333)` is exact and right. Use `toBeCloseTo(value, digits)` only for an unrounded float, and say in a comment why that many digits (float rounding after a few operations is around `1e-15`, so 10 digits is safe). Credits are integers: always `toBe`.
- **Control what isn't deterministic.** `crypto.randomUUID()` (scenario ids) and `Date.now()` (`createdAt`) change on every run. Assert the format (a UUID regex) or stub them with `vi.spyOn(crypto, 'randomUUID')` and `vi.useFakeTimers()`, restored in `afterEach`.

## 3. Edge cases are tested

The happy path alone is not a test suite. For each function under test, go through this list and test every item that applies:

| Edge | Examples in this app |
|---|---|
| Empty and minimal input | no semesters, a semester with no courses, every course disabled, a single course |
| The pass line | a grade of exactly 4.00 (passes: the rule is `>= 4.00`), 3.75 just below, a block average of exactly 4.00 |
| Grade range | 1.00 and 6.00, quarter steps (4.25, 5.75), an average that rounds at the third decimal (13/3 = 4.333...) |
| Disabled and absent courses | a disabled course leaves every average and every credit total, a block course not added at all makes the block incomplete |
| Block requirements | passed by compensation (one course below 4.00, average above), failed on the average, incomplete with every present grade above 4.00 (validates nothing) |
| SHS & MGT transversal | each SHS course validates its own credits at 4.00 while the block is incomplete, but the block's own status still needs every course |
| Group requirements | passed credits below, exactly at, and above the target, a course below 4.00 that doesn't count (no compensation) |
| Cycle credits | a course in BA2 counts toward 60, the same in BA3 toward 120, a course outside every block validates its own credits |
| Program differences | a program with no requirements and no blocs (Mathematics, Microengineering, Physics), an unknown program name |
| Catalog consistency | a wrong value in a file of `src/catalog/data/` (an unknown semester, bloc or requirement, a duplicate name), refused with its file and line |
| Immutability | the function returns new arrays and objects and leaves its input unchanged. Saved scenarios share arrays with the main state, so an in-place change corrupts both |
| Invalid input | what the function documents it refuses or returns (`null`, an empty list, a thrown error with `expect(() => ...).toThrow(/message/)`) |

An edge case handled in the code but not tested is unprotected: the next refactor can drop the guard silently. Use `it.each` to cover several edges in one test when they share the same assertion.

**Immutability check.** Keep a `structuredClone` copy of the input and compare after the call. Here `setCourseGrade` is one of the edits in `src/domain/semesterEntries.ts`, and `semester` and `course` are local builders:

```ts
const entries = [semester('BA1', [course(5, 6)])];
const before = structuredClone(entries);
setCourseGrade(entries, 'Computer Science', 'BA1', 'Course 5/6', 4.5);
expect(entries).toEqual(before); // the input was not changed in place
```

## 4. The tests tree mirrors the source tree

Anyone should find the tests for a module without searching. `tests/` replicates the folder structure of `src/`, one test file per source module:

```
src/domain/gradeMath.ts            ->  tests/domain/gradeMath.test.ts
src/lib/fuzzyMatch.ts              ->  tests/lib/fuzzyMatch.test.ts
src/catalog/programs.ts            ->  tests/catalog/programs.test.ts
```

- **Same folders, same base name**, with a `.test.ts` suffix (`.test.tsx` only if the test itself contains JSX). Create the folder in `tests/` the first time a source folder gets tests.
- **One file per module.** Don't put several modules' tests in one file, or split one module across files. There are two exceptions in `tests/catalog/`. `catalog.test.ts` checks the real catalog data. `readCatalog.test.ts` tests the four files of the loader together through `readCatalog`, since an error only makes sense with the whole catalog.
- **Imports.** Import `describe`, `it` and `expect` (and `vi` when needed) from `vitest` explicitly, as the existing tests do: no globals are configured. Import the code by relative path (`../../src/domain/gradeMath`), and types with `import type`.
- **Test names state the behaviour** as a sentence after the function name in `describe`: `it('validates no credits of an incomplete block')`, not `it('works')` or `it('test 2')`.
- **Small builders, not copied literals.** A local helper such as `course(grade, credits, disabled)` keeps each case to one readable line. Move a builder to a shared file in `tests/` the first time a third test file would copy it. Not before.
- **What is tested today:** the pure logic in `src/domain/` and `src/lib/`, `src/features/scenarios/scenarios.ts`, and the catalog in `src/catalog/`. Components are not tested yet: the project has no DOM test environment (jsdom, Testing Library). Don't add one, or any other dependency, without asking the user. If logic you need to test sits inside a component, say so in the report: the fix is to move it to `src/domain/` as a pure function (CLAUDE.md's conventions), which is the dispatcher's call.

## 5. Never hit Supabase or the network

The tests must pass offline, in CI with no secrets, and never touch the live project, which holds real users' data.

- Importing `src/persistence/supabaseClient.ts` throws without the two `VITE_` variables. A test that imports it, directly or through another module, has the seam in the wrong place. Test the pure logic the module calls instead, or replace the client with `vi.mock('../../src/persistence/supabaseClient', () => ({ supabase: fake }))`.
- Prefer a small in-memory fake with real behaviour (rows kept in an array, filtered by `user_id`) over a mock that only returns canned values, when the logic around the call is worth exercising. For code that loads or saves grades, `GuestStorage` (`src/persistence/guestStorage.ts`) is that fake.
- Add at least one test of the failure path whenever code handles a Supabase error: the call returns `{ data: null, error }`, and the code must not report a failed save as saved, and must not delete before a write has succeeded.
- What a test can't check is RLS or a migration. Those are checked by CI's migration job and by `get_advisors`, not by Vitest.

## 6. Regression tests for fixed bugs

When a bug is fixed, add a test that fails without the fix:

- Put it in the mirrored test file of the module that had the bug, not in a `regressions.test.ts` dumping ground.
- Name it after the wrong behaviour it guards against: `it('does not count an incomplete block toward the cycle credits')`.
- Add a one-line comment on what broke and why. The why is not obvious from the assertions, and it stops the bug from coming back.
- Check it fails without the fix: revert the fix locally (or flip the condition), run the test, see it fail, restore.

## 7. Run and check

- Run `npm test` and fix failures before finishing. A failure caused by a bug in the code under test is reported, not worked around: keep the test, mark it `it.fails(...)` or `it.todo(...)` with the reason in a comment, and tell the dispatcher. A test that disagrees with the code may also mean the rule as implemented differs from EPFL's: compare with `docs/architecture.md` and its sources, and report it as a question for the user rather than picking a side.
- Run `npm run build` too: it type-checks the tests. Then `npm run lint` and `npm run format:check` (`npm run format` fixes formatting).
- Check coverage with `npm run test:coverage` (lines and branches of the pure logic listed in `vite.config.ts`). Use the uncovered lines and branches as a list of gaps, not the percentage as a target.
- Property-based testing (`fast-check`: an invariant checked on many generated inputs, such as "an average always lies between the lowest and highest counted grade") would need a new dev dependency. Propose it to the user when a function has an invariant worth it. Don't install it.
- Note the exact commands and their results for the report: a reviewer reuses them instead of running the suite again.

## Checklist

- [ ] Worked in the checkout that holds the code under test, no new worktree, no new branch, no commit.
- [ ] Searched `tests/` first. No new test duplicates an existing check, and weak existing tests were strengthened rather than shadowed.
- [ ] Every test and every `expect` names a behaviour that breaks if it is deleted.
- [ ] Every expected number is computed by hand, with the arithmetic in a comment.
- [ ] The edge cases from section 3 that apply are tested, the 4.00 pass line above all.
- [ ] Each test file sits at the mirrored path of its source module.
- [ ] No Supabase or network call, ids and time stubbed or checked by format, no new dependency.
- [ ] `npm test`, `npm run build`, `npm run lint` and `npm run format:check` pass, or each failure is a reported bug.
