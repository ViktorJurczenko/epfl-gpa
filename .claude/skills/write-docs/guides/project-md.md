# Project md: README, architecture, database and tooling

These docs present and explain the project. Each has one job, and a fact lives in the doc whose job it is, with links from the others.

| Doc | Reader | Job |
|---|---|---|
| `README.md` | a student deciding whether to use the app, a developer about to run it | what the app does, where its data comes from, how to run, check and deploy it |
| `docs/architecture.md` | a developer finding their way in the code | the module map, the state, the catalog, the EPFL rules as implemented, the hardcoded parts, how the tests are organized |
| `docs/database.md` | a developer touching the database, and the author learning SQL | the tables, RLS, how the app uses them, how to change the schema, practice SQL |
| `tooling/README.md` | a developer whose commit or CI run failed | every check, what it does, where its settings live |
| `.claude/CLAUDE.md` | an agent | the rules for working here, in short, pointing to the docs above |

**Why one home per fact.** A fact written in two docs ends up wrong in one of them. The README says the rules exist and links `docs/architecture.md`, where they are stated once.

## README.md

### Order

The README keeps this order. Put a new section in its slot rather than at the end.

| Section | What it holds |
|---|---|
| Title and pitch | 2-3 sentences on what the app does and for whom, then the link to the live site |
| Features | one bullet per feature, the feature in bold and one or two sentences on it, in a user's words |
| Data sources | where the catalog and the rules come from (the academic year, the study plans, the rulebooks), what is not modeled, and that it is not an official EPFL tool |
| Running locally | the Node version, the npm commands in one block, `.env.local`, the free-tier pause |
| Checks (CI) | what CI runs, linking `tooling/README.md` for the details |
| Deployment | `production`, Vercel, the release pull request, migrations |
| Project status | a short paragraph on where the project stands, linking `.claude/PLAN.md` |
| Documentation | one bullet per doc: the link and what it holds |

### Features: what a user can do

```markdown
- **Scenarios**: save a copy of your calculation (blank or duplicated from the current one), change grades freely, then save it as new or overwrite it.
```

Write a feature from the user's side ("enter grades", "see the results"), not the code's ("a controlled `Calculator` component"). Code names stay out of the features list.

### Status and counts

Unfinished work is flagged next to the claim it qualifies, and the flag goes away in the change that finishes the work. A test count or a line count is wrong after the next commit, so prefer a description ("unit tests for the grade rules"). A count that comes from the code and changes rarely (14 programs) is fine, and is updated with the code.

## docs/architecture.md: the map and the rules

- **The folder table: one line per file or folder.** A row says what it is for, not its API. Signatures live in the code, where they are checked by the compiler.
- **"The rules, as implemented" is the reference for every grade and credit rule.** Each rule is one bullet, stated so a student could check their own case by hand, with the threshold and what counts ("a course counts only if it is added and not disabled"). The sources (EPFL's pages and the rulebooks) are linked at the end of the section. A change to `src/domain/gradeMath.ts` that changes a rule changes this section in the same commit.
- **"Hardcoded parts"** lists what makes the code rigid, each item tied to the plan step that will remove it. An item leaves the list in the change that removes it.
- **The data-flow diagram** is a plain-text block (box-drawing characters), so it diffs and needs no tool. Update it when a module is added or the flow changes.

## docs/database.md: reference and practice

- **The schema as it is**, from the files in `supabase/migrations/`. One table per database table: column, type, notes. A constraint or a foreign key's `on delete` behaviour is stated, because it decides what happens to users' data.
- **Facts from the live project carry their date** ("State described here was read from the live project on 05.11.2026"). Row counts, users and advisor findings change without a commit.
- **RLS is explained, not only listed:** which role a request has, which policy applies, and what a request with only the anon key can do. A new policy gets a sentence on what it allows and why.
- **"Changing the schema"** is the procedure (migration file, `apply_migration` after the user confirms, regenerate the types, `get_advisors`). Keep it in step with CLAUDE.md and with CI's migration job.
- **SQL examples** each come with one line on what they do, and must run on the current schema. Read-only practice queries say so.

## tooling/README.md: the checks

One table of tools (what each does, where its settings live), then one section per tool: what it is in a sentence for someone who has never used it, the commands, the settings and why each one is set that way. A changed setting in `package.json`, `tooling/`, `vite.config.ts`, `eslint.config.js` or `.github/workflows/ci.yml` changes its section in the same commit.

## Commands in any project doc

- A fenced block, run from the project root, with an end-of-line `#` comment for what it does: `npm run build    # type-check and production build`.
- Use the npm scripts from `package.json` (`npm test`, `npm run lint`), not the raw tool (`vitest run`), unless the doc is about the tool itself. `npx` for one-off tool commands that have no script (`npx commitlint`, `npx vitest` for watch mode).
- Supabase MCP tools are named as CLAUDE.md names them (`apply_migration`, `generate_typescript_types`, `get_advisors`), since only an agent runs them.
- Placeholders in angle brackets: `VITE_SUPABASE_URL=https://<project-ref>.supabase.co`. Never a real key or password.

## Formulas

The rules are short enough to state in words ("credit-weighted: the sum of grade times credits, divided by the sum of credits"). A worked example with numbers says more than notation:

```markdown
A 6-credit course at 5.00 and a 4-credit course at 4.00 average to (5.00 · 6 + 4.00 · 4) / 10 = 4.60.
```

Write numbers and operators as plain text (`·` or `*`, `/`). No LaTeX: the docs need no notation a student wouldn't read on a transcript.
