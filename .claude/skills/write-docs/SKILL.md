---
name: write-docs
description: Write, update or audit documentation in this repo, in the author's style and true to the code as it is now. Use it whenever the task touches README.md, docs/architecture.md, docs/database.md, tooling/README.md, module or function comments, comments in SQL migrations, an explanation of a concept (RLS, a migration, an EPFL rule), .claude/PLAN.md or its archive, or a commit message body. Also use it when the user asks to "document", "explain how X works", "write up", "add comments to", or "update the docs/README for" anything in this repo. It routes to one guide per kind of doc and ends with an accuracy checklist.
---

# Writing docs

Docs here usually have four readers:
- an EPFL student deciding whether to trust the app, reading the README;
- a developer (or an agent) who wants to run, change or deploy the code and needs the right command and the right file;
- the author, who is learning web development, Supabase and SQL, and reads the docs to understand a concept as much as to look something up;
- the author months from now, who needs the reasons behind a design.

A doc that is wrong about the code is worse than no doc, because people trust it. A wrong rule in `docs/architecture.md` is worse still: it is where a student's average is explained. The workflow below keeps docs true. The guides keep them readable and consistent.

## Defaults, not absolutes

The guides give defaults, each with its reason. A default exists because it usually reads better, not because it is a law. When a passage reads clearly better another way, write it that way, and keep the reason in mind so the choice is deliberate. The guides name the usual exceptions ("prefer X, because Y. Z is better when ...").

A few rules are hard, because breaking them makes a doc wrong rather than less pleasant:
- every claim matches the current code (names, commands, defaults, rules, the schema);
- no invented fact or number, and no EPFL rule stated without a source;
- tracked files never cite gitignored files (`.env.local`, `coverage/`), since other readers don't have them, and never contain a secret;
- every living doc that a change makes stale is updated in the same change (CLAUDE.md lists them).

## Which guide

Read `guides/style.md` for any doc. Then read the guide for the kind you are writing.

| Kind of doc | Typical files | Guide |
|---|---|---|
| Project md | `README.md`, `docs/architecture.md`, `docs/database.md`, `tooling/README.md` | `guides/project-md.md` |
| Code docs | module headers, doc comments on exported functions and types, constants, inline comments, SQL comments in migrations | `guides/code-docs.md` |
| Explanations | a concept taught from scratch (RLS, an upsert, a migration, an EPFL rule), as a section of a project doc or in the conversation | `guides/explanations.md` |
| Logs | `.claude/PLAN.md`, `.claude/PLAN_ARCHIVE.md`, commit messages | `guides/logs.md` |

A request that mixes kinds (a schema reference that also teaches SQL) is usually better split, with one section or doc per kind and links between them. `docs/database.md` does this: the tables are reference, "Learning SQL on this database" is explanation.

References, read when needed:
- `references/glossary.md`: the terms of the app and of EPFL's rules, their code names and their French UI words. Read it before writing about grades, credits, blocs or requirements, and add a term the first time a doc introduces one.
- `references/anti-patterns.md`: common accuracy failures. Skim it before the checklist.

## Workflow

1. **Pin the scope.** Name the code the doc covers (files, functions, tables, commands), its reader and its kind.
2. **Read the code before writing.** Open the source, `package.json`'s scripts, the migrations for anything about the database, and the tests that pin the behaviour. Tests often state a rule more precisely than the code. Treat `CLAUDE.md` and the other docs as pointers to where to look, never as proof.
3. **Check claims while drafting.** Names, signatures, commands, rules and schema facts are claims:

   | Claim | How to check it |
   |---|---|
   | function, type, constant name | read the definition |
   | npm command | the `scripts` block of `package.json`, then run the cheap ones |
   | grade or credit rule | the line in `src/domain/gradeMath.ts` that implements it, and EPFL's source linked in `docs/architecture.md` |
   | catalog fact (a program, a course's credits, a bloc) | `src/catalog/`, by exact name |
   | table, column, policy | the files in `supabase/migrations/`. For the live state (row counts, advisors), a read-only Supabase MCP query, with its date |
   | UI text | the keys in `src/i18n/en.ts` and `src/i18n/fr.ts` |
   | tool setting | `package.json`, `tooling/`, `vite.config.ts`, `eslint.config.js`, `.github/workflows/ci.yml` |

   Anything you cannot confirm goes to the user as an open question.
4. **Numbers: traceable, not bureaucratic.** A number that describes the live project (3 users, 10 rows, 24 vulnerabilities) changes without any commit, so it carries the date it was read: "on 05.11.2026". A number from the catalog or the rules (60 credits, 14 programs) comes from the code, so read it there. Illustrative values and worked examples need no source. Don't invent a number, and don't present a guess as a measurement.
5. **Write the current state.** Reference and explanation docs say what the code does now and why. How the work got there belongs in git and in `.claude/PLAN_ARCHIVE.md`.
6. **Check identifiers and links mechanically.** From the project root, run `node .claude/skills/write-docs/scripts/check-doc-claims.mjs <doc.md>`. It checks that backticked paths exist, that code names appear in the tracked source (TypeScript, SQL, CSS, config), that relative links point to an existing file and line range, and that `#section` anchors match a heading. Fix what it reports, unless the doc quotes an old name on purpose (a log entry), and say so. The script cannot judge meaning, so the checklist still applies.
7. **Show any SQL with a one-line explanation** of what it does, in the doc and in the conversation (CLAUDE.md asks for it).
8. **Run the checklist** and report what you verified, what you could not, and any open questions.

## Final checklist

- [ ] **Accurate.** Every name, path, command, rule, column and default matches the current source, `package.json` or the migrations.
- [ ] **Checker clean.** `check-doc-claims.mjs` reports nothing missing, or each report is explained.
- [ ] **Commands run** from the project root, and are the npm scripts that exist.
- [ ] **Live numbers dated.** Facts read from the live Supabase project or from `npm audit` carry the date they were read.
- [ ] **Concepts taught.** Each concept the reader may not know is explained at first use (`guides/explanations.md`), and each term matches `references/glossary.md`.
- [ ] **Consistent** with the README and the other living docs, all updated in the same change. If another doc is wrong, fix it or report it rather than diverge silently.
- [ ] **In the author's style.** Re-read `guides/style.md`'s checklist against the draft.
- [ ] **Open questions listed** for the user, not guessed.
