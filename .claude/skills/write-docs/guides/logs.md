# Logs: the roadmap, its archive and commit messages

Logs are dated records. They are the right place for history ("found on", "chosen with the user on"), which reference and explanation docs leave out. This project keeps two, and has no separate bug log: known problems are steps in the roadmap.

| Log | Holds |
|---|---|
| `.claude/PLAN.md` | the active and backlog workstreams, the order of work, and the known problems as steps |
| `.claude/PLAN_ARCHIVE.md` | one short summary per finished workstream, newest first |
| git history | one commit per logical change, the message saying why |

## Formats live in the files

`.claude/PLAN.md` defines its own layout in its header ("How to use this file"), and the archive in its first lines. That header is the single source, so read it before writing an entry rather than inventing a format. Commit messages follow `.claude/CLAUDE.md` and the `commitlint` settings in `package.json`.

## Plan entries

- **The goal is a paragraph:** the problem, then the chosen approach and why. A reader who skips the steps still knows what the work is for. A concept the goal relies on (CI, an upsert) is explained there in a sentence.
- **Each open step is a title plus a line or two** on what it does and why. A finished step loses its description.
- **A known problem is concrete:** what goes wrong for the user, the `file:line` that causes it, and what it puts at risk (a wrong average, lost grades). Live facts carry their date.
- **A decision that belongs to the user says so** in the step's title: "Decide with the user: what an ungraded course is". It is not settled silently in the code.
- **A new workstream gets a row in the table and a place in "Order of work"**, with the reason for its place when it isn't obvious.
- **Finishing a workstream** means replacing its entry with a summary in the archive (dated, a few sentences on what was done and what changed for the user or the code) and removing its table row, in the same change as the last step.

## Commit messages

- **The subject** is `type(scope): description`: a type and a scope from the lists in CLAUDE.md, lowercase, imperative ("add", not "added"), at most 50 characters.
- **The body says why**, wrapped at 72 characters. What changed is in the diff. Why it changed is not. A step of the plan can be named.
- One commit per logical change. A docs update that the change makes necessary goes in the same commit, not a later one.
- The attribution trailer the session asks for ends the message.
- The user reads the messages in the pull request, so each one makes sense without the conversation behind it. The hooks run commitlint on it: never bypass them with `--no-verify`.

## Checklist

- [ ] The file's header format is followed.
- [ ] Problems are concrete, with a `file:line`, the risk for users, and the date of any live fact.
- [ ] A finished workstream is archived and its table row removed in the same change.
- [ ] The commit message passes commitlint and says why.
