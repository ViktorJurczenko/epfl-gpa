---
name: write-pr
description: Use when opening or describing a pull request in this repo, either a change (a branch into main) or a release (main into production). Covers when to open one, collecting the commits and the bugs found, the title, the description from .github/pull_request_template.md (precise, with how the logic works, the bugs and their fix type), assigning the user, the labels (one per commit type), and the merge method. Trigger on "open a PR", "make a pull request", "release", "ship to production", "write the PR description".
---

# Writing pull requests

There are two kinds of pull request, and both are merged by the user once the three required CI checks pass:

| Kind | From, into | When |
|---|---|---|
| **Change** | a branch, into `main` | by default, unless the user asks to work directly on `main`. Open it without asking when it belongs to a plan the user approved |
| **Release** | `main`, into `production` (what Vercel deploys) | only when the user asks |

The sections below apply to both. Where they differ, the text says so.

**A change has one purpose.** A refactor and the bug fix found during it are two pull requests. **Why.** The user reviews on GitHub, and a diff that does one thing can be checked against one sentence.

## 1. Collect the facts

| Fact | Where to read it |
|---|---|
| What ships | `git fetch origin`, then `git log --format='%h %s' <base>..<head>` (for a release, `origin/production..origin/main`) |
| The checks | for a change, the four commands of the done bar, run on that branch alone. For a release, `gh run list --branch main --limit 1`: don't open one on a red run, fix it first |
| Bugs found | the `fix` commits in the range, plus bugs found during the work that the commit messages don't name (caught by a review, by CI, or reported by the user), from the conversation and `.claude/PLAN.md` |
| Migrations | `git diff --stat <base> <head> -- supabase/migrations/`. Each one must already be applied to the live project |

## 2. Write the description

Fill in [`.github/pull_request_template.md`](../../../.github/pull_request_template.md), keeping its sections and deleting its `<!-- -->` comments.

- **What this adds:** 1 to 3 sentences. What changes for a student using the app first, then for the code. Not a list of commits.
- **Changes:** one line per change, grouped by commit type, the most important first. Merge commits that belong together ("add X" and "fix a typo in X") into one line. Name the file, function or table: "`computeCycleCredits` counts BA3-BA6 toward 120", not "improve credit logic".
- **How it works:** the logic of the change, for someone who hasn't read the code. Say what happens step by step, which function decides what, why this approach was chosen over the obvious alternative, and what happens in the edge cases. Explain a concept (a hook, an upsert, a context) in a sentence at its first use. A short example with real values, or a few lines of code, often says more than a paragraph. When the change has several independent parts, use one bold-titled paragraph per part. Leave the section out only when there is no logic to explain, such as a file move. **Why.** The user is learning from these pull requests, and a list of changes doesn't explain the logic.
- **Bugs found and fixed:** one row per bug. *Effect* is what went wrong for a user or a developer, in plain words ("a failed save looked successful"). *Fix type* is the commit scope (`calc`, `data`, `db`, `auth`, `ui`, `i18n`, `docs`, `tooling`). *Commit* is the short hash. "None." when there were none, never an empty table.
- **How to review** (change only, delete it in a release): the file to read first, how the change was tested with the real results, and what is left out on purpose. Say when a large diff is mechanical, such as a file move.
- **Before merging:** keep the checklist and tick only what you checked.

**Length.** About 300 to 500 words, with at most 10 lines of changes. *How it works* takes the largest share, and the other sections stay short. A small fix needs less. **Why.** The user reads it to understand the change and decide whether to merge, so the reasoning belongs here, while line-by-line details stay in the commits.

**Precise, not padded.** No "this PR", no "various improvements", no restating the title. Numbers carry units and dates use DD.MM.YYYY (the `write-docs` style guide).

## 3. Title, assignee, labels

- **Title:** at most 72 characters. A change says what it does, as a sentence in the imperative: "Stop a failed load from wiping saved semesters". A release is `Release: <what it brings>`: "Release: CI checks and the production gate".
- **Assignee:** the user, with `--assignee @me` (the `gh` account is theirs).
- **Labels:** one per commit type present in the range: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `style`, `chore`. They exist on GitHub with those exact names. Don't use GitHub's default labels (`bug`, `enhancement`, ...).

## 4. Open

**A change** is opened directly, and the user gets its URL:

```bash
gh pr create --base main --head <branch> \
  --title "<what it does>" \
  --body-file <description.md> \
  --assignee @me --label fix
```

**A stacked change** needs a branch that isn't merged yet: it starts from that branch and uses it as `--base`, so its diff shows only its own commits. Its description opens with "Stacked on #<number>, merge that one first." GitHub retargets it to `main` when the first one is merged and its branch deleted.

**A release** is shown first: the title, the labels and the full description. Open it only after the user confirms. Opening it is visible on GitHub and starts a Vercel preview deployment.

```bash
gh pr create --base production --head main \
  --title "Release: <what it brings>" \
  --body-file <description.md> \
  --assignee @me --label feat --label fix
```

The description ends with the attribution line the session asks for. Give the user the pull request's URL. Merge only when asked, and only with **Create a merge commit**. **Why.** A squash or rebase merge rewrites the commits. Stacked branches would then conflict with `main`, and `production` would hold commits that `main` doesn't have.

## Checklist

- [ ] A change has one purpose and belongs to an approved plan. A release was asked for, and its text confirmed.
- [ ] The checks are green, and the migrations it contains are applied to the live project.
- [ ] The template's sections, every change naming what it touches, and *How it works* clear to someone who hasn't read the code.
- [ ] Every bug found is in the table with its effect, fix type and commit, or "None.".
- [ ] Assigned to the user, one label per commit type in the range.
