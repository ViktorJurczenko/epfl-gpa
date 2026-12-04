---
name: write-pr
description: Use when opening or describing a pull request in this repo, most often the release pull request from main into production. Covers when to open one (only when the user asks), collecting the commits and the bugs found, the title, the description from .github/pull_request_template.md (short, precise, with the bugs and their fix type), assigning the user, the labels (one per commit type), and the merge method. Trigger on "open a PR", "make a pull request", "release", "ship to production", "write the PR description".
---

# Writing pull requests

Work happens on `main`. `production` is what Vercel deploys, and a ruleset on GitHub lets it change only through a pull request whose three CI checks pass, merged with a merge commit. So in practice every pull request here is a **release**: `main` into `production`. Open one only when the user asks (CLAUDE.md).

## 1. Collect the facts

| Fact | Where to read it |
|---|---|
| What ships | `git fetch origin`, then `git log --format='%h %s' origin/production..origin/main` |
| The checks on `main` | `gh run list --branch main --limit 1`. Don't open a release on a red run: fix it first |
| Bugs found | the `fix` commits in the range, plus bugs found during the work that the commit messages don't name (caught by a review, by CI, or reported by the user), from the conversation and `.claude/PLAN.md` |
| Migrations | `git diff --stat origin/production origin/main -- supabase/migrations/`. Each one must already be applied to the live project |

## 2. Write the description

Fill in [`.github/pull_request_template.md`](../../../.github/pull_request_template.md), keeping its four sections and deleting its `<!-- -->` comments.

- **What this adds:** 1 to 3 sentences. What changes for a student using the app first, then for the code. Not a list of commits.
- **Changes:** one line per change, grouped by commit type, the most important first. Merge commits that belong together ("add X" and "fix a typo in X") into one line. Name the file, function or table: "`computeCycleCredits` counts BA3-BA6 toward 120", not "improve credit logic".
- **Bugs found and fixed:** one row per bug. *Effect* is what went wrong for a user or a developer, in plain words ("a failed save looked successful"). *Fix type* is the commit scope (`calc`, `data`, `db`, `auth`, `ui`, `i18n`, `docs`, `tooling`). *Commit* is the short hash. "None." when there were none, never an empty table.
- **Before merging:** keep the checklist and tick only what you checked.

**Length.** The whole description fits on one screen: about 25 lines and 250 words, with at most 10 lines of changes. **Why.** The user reads it to decide whether to merge. Every detail is already in the commits, which GitHub lists under the pull request.

**Precise, not padded.** No "this PR", no "various improvements", no restating the title. Numbers carry units and dates use DD.MM.YYYY (the `write-docs` style guide).

## 3. Title, assignee, labels

- **Title:** `Release: <what it brings>`, at most 72 characters: "Release: CI checks and the production gate".
- **Assignee:** the user, with `--assignee @me` (the `gh` account is theirs).
- **Labels:** one per commit type present in the range: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `style`, `chore`. They exist on GitHub with those exact names. Don't use GitHub's default labels (`bug`, `enhancement`, ...).

## 4. Show, then open

Show the user the title, the labels and the full description, and open the pull request only after they confirm. Opening it is visible on GitHub and starts a Vercel preview deployment.

```bash
gh pr create --base production --head main \
  --title "Release: <what it brings>" \
  --body-file <description.md> \
  --assignee @me --label feat --label fix
```

The description ends with the attribution line the session asks for. Give the user the pull request's URL. Merge only when asked, and only with **Create a merge commit** (the only method the ruleset allows). **Why.** A squash or rebase merge would give `production` commits that `main` doesn't have, and every later release would conflict.

## Checklist

- [ ] The user asked for the pull request, and confirmed the text.
- [ ] CI on `main` is green, and the release's migrations are applied to the live project.
- [ ] Four sections, under one screen, every change naming what it touches.
- [ ] Every bug found is in the table with its effect, fix type and commit, or "None.".
- [ ] Assigned to the user, one label per commit type in the range.
