# Anti-patterns

Common accuracy failures, the ones that make a doc wrong rather than less pleasant. Add a row when a new one shows up in this project.

| Anti-pattern | Example | Instead |
|---|---|---|
| A rule stated from memory | "a course validates its credits at 4.00" for a course inside an incomplete block | Read `src/domain/gradeMath.ts` and `docs/architecture.md`. A block course validates only when its block passes |
| A live number without a date | "the database has 10 rows" | "10 `semester_entries` rows on 05.11.2026", or a description |
| A hard-coded count that goes stale | "12 tests pass", "App.tsx is 536 lines" | A description, or the count with its date in a log |
| A command that doesn't exist | `npm run test:watch` | The scripts in `package.json`. `npx vitest` for watch mode |
| A wrong identifier | `computeCycleCredit`, an old file name | Grep every identifier, or run the checker |
| A schema fact from the dashboard, not the migrations | a column that was added by hand and has no migration | The files in `supabase/migrations/` are the schema. A difference with the live project is a problem to report |
| A status that went stale | "no tests yet" after the tests exist | Status sits next to the claim it qualifies and goes away in the change that finishes the work |
| A path that no longer exists | a doc naming a moved file | Fine in the archive. Current-state docs use current paths |
| One doc updated, its twin not | the rule changed in `docs/architecture.md` but not in the README's features | Grep the docs for the changed name or number before finishing |
| A term used two ways | "block" for an informational bloc | `references/glossary.md` |
| A tracked file citing a gitignored one | a doc pointing to `coverage/index.html` or quoting `.env.local` | State the fact, or cite a tracked file |
| A secret in a doc | a real anon key, a password, a service-role key | Placeholders: `<publishable key>` |
| Facts copied from `CLAUDE.md` | a step that was wrong there | Use CLAUDE.md as a pointer, never as proof |
| An unexplained concept | "RLS blocks it" in a doc for a reader who has never met RLS | Explain it at first use (`guides/explanations.md`), or link where it is explained |
| SQL without its explanation | a bare `revoke ... from anon` | One line on what it does, and whether it writes |
| Agent-context density in a human doc | CLAUDE.md-style paragraphs packing commands, history and rules together | Commands in the README, rules in `docs/architecture.md`, history in the archive |
