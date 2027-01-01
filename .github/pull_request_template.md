<!--
Clear and precise: a reader should understand the change, and how it works, before opening the diff.
How to fill it in: .claude/skills/write-pr/SKILL.md
-->

## What this adds

<!-- 1 to 3 sentences: what changes for a student using the app, then for the code. -->

## Changes

<!-- One line per change, grouped by commit type (feat, fix, refactor, perf, test, docs, style, chore). Name the file, function or table it touches. -->

-

## How it works

<!-- The logic, in plain words: the steps the code follows, the choices made and why, and any new concept in a sentence. Leave it out when nothing needs explaining (a file move, a typo). -->

## Bugs found and fixed

<!-- Every bug met during this work, including ones caught by a review or by CI. Write "None." if there were none. Fix type is the commit scope: calc, data, db, auth, ui, i18n, docs or tooling. -->

| Bug | Effect | Fix type | Commit |
|---|---|---|---|
| | | | |

## How to review

<!-- Which file to read first, how it was tested, what is left out on purpose. Delete this section in a release. -->

## Before merging

- [ ] The three required CI checks pass: "Format, lint, build and test", "Commit messages" and "Migrations"
- [ ] Every migration in it is applied to the live Supabase project
- [ ] The living docs match the code
