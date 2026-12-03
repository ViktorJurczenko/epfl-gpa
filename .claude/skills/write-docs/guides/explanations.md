# Explanations: teaching a concept

The author is learning web development, Supabase and SQL, and CLAUDE.md asks for every concept to be explained the first time it comes up. An explanation teaches one concept from scratch, with this app as the example. It lives where its reader needs it: a section of a project doc (`docs/database.md`'s "What Supabase is, in this app" and "Who can read and write what"), a paragraph in a plan entry (the CI/CD goal explains CI and CD), or the conversation.

**Reader.** A programmer who knows the basics (functions, types, git) but may meet a concept for the first time: RLS, a migration, an upsert, a transaction, a React effect, a JWT. A sentence is a defect if that reader cannot follow it with only what came before it.

## What an explanation contains

| Part | Default | Why |
|---|---|---|
| The situation | the concrete problem in this app, in plain words, and why the obvious approach fails | The gap is what the rest fills |
| The idea | a plain-language version first, then the precise definition | The idea sticks before the details arrive |
| An example on this app | real tables, real files, a real course | The reader sees the concept where they will meet it |
| The code or SQL | the few lines that do it, each statement with one line on what it does, then a link to the file | The concept connects to the code the reader will change |
| What goes wrong | the mistake people make with it, and what happens then | It is the part that prevents the next bug |
| Why not X? | the obvious alternative and why it loses here | It is the first question a reader asks |

Keep it as short as it can be while skipping no step. A paragraph can be enough. A longer section that explains beats a short one that skips steps.

## An example: an upsert

~~~markdown
The sync must write the user's semesters without losing any. Deleting every row and inserting the new ones takes two requests, and if the second one fails the rows are gone.

An **upsert** ("update or insert") is one statement that inserts a row, or updates it if a row with the same key already exists. Postgres needs a unique constraint to know what "the same key" means. Here it is `UNIQUE (user_id, bachelor, semester)`.

```sql
-- Insert the semester, or replace its courses if the user already has it.
insert into semester_entries (user_id, bachelor, semester, courses)
values (auth.uid(), 'Computer Science', 'BA1', '[]')
on conflict (user_id, bachelor, semester)
do update set courses = excluded.courses;
```

`excluded` is the row that failed to insert, so `excluded.courses` is the new value.

**Why not delete then insert?** Two requests can't succeed or fail together without a transaction, and a failure between them loses the user's data.
~~~

## SQL: every query explained

CLAUDE.md asks for every SQL query to be shown with a one-line explanation. In a doc and in the conversation:

- One line before the query on what it does and what it returns, in plain words.
- A comment on each clause the reader may not know (`on conflict`, `with check`, `security definer`).
- Say whether it only reads or also writes, and on which project (a local Supabase, or the live project with real users' data). A query that writes to the live project is applied only after the user confirms.

## An EPFL rule

A rule is explained the same way: the situation ("a student failed one course of a block"), the rule ("the block passes if its credit-weighted average is at least 4.00, even with a course below 4.00"), a worked case with small numbers, the link to EPFL's source. The rule as implemented is stated once, in `docs/architecture.md`. An explanation elsewhere links to it rather than restating it.

## Bridges

A bridge from something the reader knows helps, if it is said to be a bridge and its limit is stated: "a migration is like a commit for the database schema, except that once it is applied to the live project it is never edited, only followed by a new one."

## Current state, not history

Explanations describe how things work now.

| Avoid | Instead |
|---|---|
| "After the review on 05.11 ...", "Where things stood" | State the current behaviour and its reason |
| "(A first version of this section was wrong ...)" | Write the correct statement. A likely trap becomes a caution |
| "First we tried X, then Y" | `**Why not X?**` with the reason |

## Checklist

- [ ] The concept is taught in order: situation, idea, definition, example on this app, what goes wrong.
- [ ] Nothing is used before it is taught.
- [ ] Every SQL statement has its one-line explanation, and says whether it writes.
- [ ] An EPFL rule links to its statement in `docs/architecture.md` and to EPFL's source.
- [ ] No dates or self-corrections.
