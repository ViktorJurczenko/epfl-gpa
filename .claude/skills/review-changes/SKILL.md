---
name: review-changes
description: Use when reviewing a diff, PR, or set of changes in this repo. It has two modes. Deep mode (deep-review-agent, Sonnet) hunts for bugs and runs the full checklist (EPFL grade and credit rules, numbers and nulls, React state and immutability, Supabase data safety and RLS, i18n, names, TypeScript types, docs, code smells, test quality, edge cases, diff scope, living docs, the done bar, commit rules). Quick mode (quick-review-agent, Haiku) checks docs, style, scope and reported checks for docs-only, test-only or follow-up changes. Both produce a per-point OK/ISSUE report and refuse to approve anything they cannot verify. Trigger on "review this", "review my changes", "review the PR", "code review", "quick review", "deep review".
---

# Reviewing changes

Companion to the `write-tests` skill (how tests get written) and the `write-docs` skill (how docs get written). This one covers how changes get reviewed.

## Two modes

| Mode | Agent | When | Checklist |
|---|---|---|---|
| **Deep** | `deep-review-agent` (Sonnet 5.5) | any change to code logic, a migration, or when the user asks | "Deep checklist" below |
| **Quick** | `quick-review-agent` (Haiku 5.5) | docs-only or test-only changes, and small follow-up fixes after a deep review | "Quick checklist" below |

The dispatcher's prompt names the mode. Without a stated mode, the agent's own mode applies. When unsure which mode a change needs, pick deep: a wasted deep review costs minutes, a missed bug in the grade rules or the sync costs users their data or a wrong average.

**A quick review escalates instead of guessing.** If it finds a change to code logic, an SQL change, or a likely bug it cannot judge, it marks the point **ESCALATE** with a one-line reason and returns the verdict **NEEDS DEEP REVIEW**. Judging logic it was not built to check would give false confidence.

## Ground rules (both modes)

- **Assume no prior context.** You may be run by an agent with no memory of the conversation behind the change. Read the actual diff, enough of the surrounding files to judge consistency, and `.claude/CLAUDE.md`. Verify claims against the code, not against a commit message or the dispatcher's description.
- **Read-only.** Reviewers never edit files, never commit, and never write to Supabase (no `apply_migration`, no `execute_sql`). They report, the dispatcher fixes.
- **Refuse to approve what you cannot review.** If a point needs something you don't have (the suite won't run, the Supabase project is paused so the advisors can't be read, the diff is too large to read in full), mark it **CANNOT VERIFY** with the reason. Never mark it OK on faith.
- **Don't rerun checks the dispatcher already reported.** When the prompt gives the exact commands run on the current diff and their results (`npm test` -> 42 passed, `npm run build` -> clean), use them and say the result is the dispatcher's. Check the report against `git status` and `git diff`. A file the report doesn't account for, or one changed after the run, is not covered. Only command results may be reused this way, never a description of the diff. Run a check yourself only for what the report does not cover, or for a test you have a concrete reason to doubt (skipped, `.only`, `it.todo`, unable to fail). With no reported results, run the done bar commands the change needs. Reading tests to judge their quality is never skipped.
- **Write for someone learning.** The user is learning web development, Supabase and SQL. Each ISSUE says what goes wrong for a user of the app (or for the next developer) in plain words, not only the rule it breaks: "a student whose block is incomplete would see its credits as validated", not just "wrong condition".
- **Report format.** Go through the mode's checklist in order, each point **OK**, **ISSUE** or **CANNOT VERIFY** (quick mode also **ESCALATE**). A point that doesn't apply to the diff (no SQL in the change) is **OK (n/a)**. Every ISSUE has a one-line reason and a `file:line` pointer. End with **Suggestions**, then the verdict: **APPROVE**, **REQUEST CHANGES**, **CANNOT REVIEW** (too much came back CANNOT VERIFY), or, in quick mode, **NEEDS DEEP REVIEW**.

## Deep checklist

Read every changed file in full before starting. Points 1 to 4 are the bug hunt, which is why this mode exists. Spend most of the effort there.

1. **Correctness against EPFL's rules.** Does the code compute what it claims? Check it against the rule as written in `docs/architecture.md` ("The rules, as implemented") and, where the change touches a rule, against EPFL's sources linked there. Hand-compute a small case and trace it through the changed code: two or three courses with credits and grades, one semester entry. Look for:
   - the pass line (`>= 4.00`, not `> 4.00`), applied to the right thing: a course grade as it is, or a block's weighted average rounded to the hundredth (so from 3.995);
   - compensation applied where it shouldn't be (groups have none) or missing where it should be (a passed block validates all its credits);
   - an incomplete block validating credits, or the SHS & MGT block losing its individual validation;
   - disabled or absent courses counted, or counted in one total but not another;
   - the wrong cycle for a semester (BA1-BA2 toward 60, BA3-BA6 toward 120), an off-by-one in a semester list or lookback pair;
   - a catalog course renamed in `src/catalog/data/`, which orphans the grades saved under its old name.

2. **Numbers, nulls and data shapes.** Division by zero (no credits counted must give `null`, not `NaN`), `null` against `0` (an average of `null` means "nothing counts", not "zero"), float rounding (`toFixed(3)` and `parseFloat`, values near a threshold like 3.9999), `NaN` from parsing a typed grade, grades outside 1.00-6.00 or off the 0.25 step, credits read from the wrong place (a saved `credits` copy against the catalog value), optional fields (`optional?`) treated as always present. A change to `CourseWithGrade` or `SemesterEntry` changes what is stored in the `jsonb` columns: existing rows still have the old shape (`docs/database.md`, "The JSON inside").

3. **React state and effects.** Updates are immutable: no `push`, `splice`, `sort()` in place, or assignment into an entry from state (saved scenarios share arrays with the main state, so an in-place change edits both). Also: hooks called conditionally, an effect missing a dependency or a cleanup (a debounce timer, an auth listener), a stale closure that saves old state, list keys that are array indexes where items can be removed, state duplicated where it could be derived.

4. **Supabase and users' data.** The live project holds real users' grades.
   - Every Supabase call checks `error`, and a failure is shown, never reported as saved.
   - Nothing deletes before a write has succeeded, and a sync can't wipe rows when the state is empty because it hasn't loaded yet.
   - A schema change is a new file in `supabase/migrations/`, never an edit of an applied one. A new table has RLS enabled and one policy per operation, with `(select auth.uid()) = user_id` in `using` and in `with check` on insert and update.
   - `src/persistence/database.types.ts` was regenerated in the same change, and code uses its types rather than hand-written row shapes.
   - Run the read-only `get_advisors` (security and performance) after a schema change, if the project is up. If it is paused, mark this part CANNOT VERIFY.
   - No secret in a tracked file. The anon key is public by design, but a service-role key, a password or `.env.local` must never be committed or reach the browser.

5. **Security in the browser.** No `dangerouslySetInnerHTML` with user or stored data. Input from the user (a scenario name, a typed grade) is validated before it is stored. A check that only the browser does (the `@epfl.ch` regex) is not security, since anyone can call the API directly: flag a change that relies on one.

6. **Translations.** Every new or changed UI string goes through `t()` from `src/i18n/i18n.tsx`, with both an `en` and an `fr` key, and the French is real French, not a copy of the English. Catalog names (programs, courses, blocs) are not translated.

7. **Self-explanatory names.** A reader shouldn't need to open the surrounding function to guess what a name holds. Flag opaque ones (`tmp`, `data2`, `res`, single letters outside a short callback), and a new name that contradicts the terms in `.claude/skills/write-docs/references/glossary.md` (a "block" for an informational bloc, a "bachelor" for a program).

8. **TypeScript types where they carry meaning.** No new `any`, no `as` cast or non-null `!` that hides a case the code doesn't handle (say why in a comment when one is truly safe). Exported functions have explicit parameter and return types. Prefer a union of string literals (`'BA1' | 'BA2'`) to a bare `string` when the values are fixed. Check only code the diff touches.

9. **Documentation present and useful.** New or changed modules and functions follow `.claude/skills/write-docs/guides/code-docs.md`: a `/** */` module header, and on every named function, private ones included, a full doc comment (what it does, each `@param`, `@returns`, `@throws`). A component only needs the summary, with its less obvious props documented in their interface. A missing part is an ISSUE, and so is one that only repeats the name or says something the code doesn't do. The doc covers what a caller could get wrong (`null` returns, units, what counts, whether the input is changed). Comments explain why, not what, and don't narrate history.

10. **No code smells.** Grade or credit logic inside a component instead of a pure function in `src/domain/` (CLAUDE.md's conventions). Duplicated logic that should be a shared helper, weighed against overengineering (three similar simple lines beat a premature abstraction). Also: needless nesting, unexplained magic numbers (4, 60, 120 belong in named constants), a silent `catch {}`, dead code, `console.log` left in, a component or function doing several separable things.

11. **Tests actually test something, and pass.** New pure logic (`src/domain/`, `src/lib/`) has tests (the done bar). Tests assert real values, with the arithmetic of each expected number in a comment, not a count, a non-null check or "no exception". Ids and time are stubbed or checked by format. Ask of each test "what breaks if it is deleted?", and try one mental mutation of the code (`>=` to `>`, drop the `disabled` check) to see whether a test would catch it. No new test duplicates an existing one. Test files sit where `write-tests` (section 4) says. The full bar is `.claude/skills/write-tests/SKILL.md`.

12. **Error handling and edge cases.** New code handles its failure modes explicitly: a clear error state in the UI, a thrown error with a message in `src/domain/` or `src/catalog/` (as `c()` does for a course without credits), never a silent fallback to a plausible-looking value. The edge cases that matter for the change (no semesters, every course disabled, a grade of exactly 4.00, a program without requirements) are exercised by a test, not only handled in the code.

13. **Diff is bounded.** A single-purpose change doesn't touch unrelated files. Formatting churn outside the changed lines, or a diff spanning unrelated areas, is flagged with a recommendation to split it.

14. **Living docs agree with the code.** `README.md`, `docs/architecture.md`, `docs/database.md`, `tooling/README.md` and `.claude/PLAN.md` (steps ticked, finished workstreams archived to `.claude/PLAN_ARCHIVE.md`) still hold after the change. A claim the change makes stale is an ISSUE. Run `node .claude/skills/write-docs/scripts/check-doc-claims.mjs` on each changed Markdown file.

15. **The done bar.** `npm run format:check`, `npm run build` (type-check, tests included), `npm run lint` and `npm test` are clean on the current diff, from the reported results or your own run.

16. **Commit rules.** A commit follows `.claude/CLAUDE.md`: `type(scope): description`, a type and scope from its lists, lowercase, imperative, subject at most 50 characters, body lines at most 72 and saying why, and the attribution trailer the session asks for. `echo "<message>" | npx commitlint` checks the format. With only a working-tree diff and no commit yet, mark this **CANNOT VERIFY** and say it should be checked at commit time.

## Quick checklist

1. **Scope.** The diff is what the dispatcher says: docs, tests, or a small follow-up. A change to code logic beyond a follow-up fix, or any SQL, is **ESCALATE**.
2. **Doc accuracy.** For each changed Markdown file, run `node .claude/skills/write-docs/scripts/check-doc-claims.mjs <file>` and report what it finds. Spot-check names, commands, numbers and rules in the changed lines against the code.
3. **Style.** Changed docs follow `.claude/skills/write-docs/guides/style.md` and the guide for their kind. The guides give defaults, so flag a departure only when the passage reads worse for it.
4. **Tests.** Reported results cover the current diff (same rule as above). Changed or added tests assert real values computed by hand, don't duplicate existing ones, cover the edge cases, and stub ids and time.
5. **Follow-up fixes.** When the prompt lists the findings of an earlier deep review, each one the follow-up claims to fix is actually fixed, and nothing else changed.
6. **Living docs and done bar.** README, `docs/` and `.claude/PLAN.md` agree with the change, and the reported `format:check`, `build`, `lint` and `test` results are clean.

## Suggestions

Close with **Suggestions**, separate from the checklist: a clearer name, an optional simplification, a test case worth adding, a concept worth explaining to the user. They don't block approval. The dispatcher proposes them to the user, who decides.
