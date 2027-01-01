# EPFL GPA: Calculations and Predictions

A web app for EPFL Bachelor students to track their grades and see where they stand: the ECTS-weighted average per semester, per bloc and overall, the credits validated toward each cycle, and whether each formal pass requirement of their program is met. "What-if" scenarios let you try out grades without touching your real ones.

Click [here](https://epfl-gpa.vercel.app) to see the site

## Features

- **Pick your program, add your semesters.** Choose one of 14 Bachelor programs, then add BA1-BA6. Each semester loads its mandatory courses, except those you already picked in another semester. Other courses are found with a fuzzy search field. In BA5/BA6 you can also pick up BA3/BA4 courses, which run in the same season.
- **Enter grades** (1.00-6.00, by 0.25, or type the value). A course can be switched off to leave it out of every average without removing it.
- **See the results**: average per semester, per bloc and overall; credits validated toward the propedeutic cycle (60) and the Bachelor cycle (120); and pass/fail status for the program's blocks and groups, following EPFL's rules (block compensation, group credits passed individually).
- **Scenarios**: save a copy of your calculation (blank or duplicated from the current one), change grades freely, then save it as new or overwrite it.
- **Guest or account**: use the app as a guest (nothing is kept after closing the tab), or sign in with a `name.surname@epfl.ch` account to keep your grades and scenarios across devices.
- English and French, light and dark theme.

The rules as implemented, and their sources, are in [`docs/architecture.md`](docs/architecture.md#the-rules-as-implemented).

## Data sources

Courses, credits and blocs are transcribed by hand from the official [EPFL study plans](https://edu.epfl.ch/studyplan) for **2025-26**. Pass requirements come from each section's "Règlement d'application du contrôle des études", and a requirement is only included when its course list matches the rulebook's credit total exactly. Some programs therefore have only part of their requirements modeled; Mathematics, Microengineering and Physics have none yet. This is a student project, not an official EPFL tool: always check against IS-Academia.

## Running locally

Needs Node.js 24 (`engines` in `package.json`) and access to a Supabase project.

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # type-check and production build
npm run lint     # ESLint
npm test         # unit tests (Vitest)
npm run format   # format the code with Prettier (format:check only checks)
npm run test:coverage  # unit tests, with the share of the tested logic they cover
```

`npm install` also turns on two Git hooks: before each commit, ESLint and Prettier run on the staged files, and commitlint checks the message. Every tool, its settings and why it is set up that way are explained in [`tooling/README.md`](tooling/README.md).

Create `.env.local` (gitignored) at the project root:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>
```

Both values are in the Supabase dashboard under Project Settings > API. The anon key is public by design; the data is protected by Row Level Security ([`docs/database.md`](docs/database.md)). The app refuses to start without these two variables.

The project is on Supabase's free tier, which **pauses after a week without traffic**. If sign-in fails with a network error, restore the project from the Supabase dashboard.

## Checks (CI)

Every push to `main` or `production` and every pull request runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on GitHub Actions: known vulnerabilities in the shipped packages, formatting, lint, build and tests with coverage; commit messages; and the migrations, replayed on an empty local Supabase. On `main` and pull requests into it, it also runs a [SonarQube Cloud](https://sonarcloud.io/project/overview?id=ViktorJurczenko_epfl-gpa) analysis. The results are on the repository's Actions tab. Its only secret is `SONAR_TOKEN`, for Sonar, and it never touches the live Supabase project. Details in [`tooling/README.md`](tooling/README.md#ci-githubworkflowsciyml).

## Deployment

Vercel builds and serves the `production` branch (`npm run build`, output `dist/`), with the two `VITE_` variables set in the Vercel project settings. A change usually gets its own branch, named after its type and purpose (`fix/failed-load-data-loss`), and reaches `main` through a pull request. A small one can also go to `main` directly. `production` only moves through a release.

To release:
1. Check that the latest CI run on `main` is green, and that every new migration is applied to the live Supabase project.
2. Open a pull request from `main` into `production`. Its description starts from [`.github/pull_request_template.md`](.github/pull_request_template.md): what the release adds, the changes, and the bugs found with their fix type. Assign yourself, and add one label per commit type it ships (`feat`, `fix`, `docs`, ...).
3. Vercel builds a preview deployment (a temporary URL) for the pull request, to try the release before it goes live.
4. Once the three checks pass, merge with **Create a merge commit**. Vercel deploys `production` a few minutes later.

A GitHub ruleset on `production` enforces this: no direct push, the three required CI jobs must pass, merge commits only, no force push and no deletion. **Why merge commits only.** A squash or rebase merge would give `production` commits that `main` doesn't have, and the next release would conflict.

[`vercel.json`](vercel.json) tells Vercel how to serve the files. Besides sending `index.html` for every page address, it sets response headers, the instructions a server sends along with a file:

| Header | Files | Effect |
|---|---|---|
| `Cache-Control` | `/assets/` | The browser keeps the file for a year without asking again. Vite puts a hash of the content in these names, so a changed file has a new name. `index.html` is still checked on every visit, and it points to the current names |
| `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options` | all | No other site can show the app inside its own page and trick a student into clicking on it. The second is for older browsers |
| `X-Content-Type-Options` | all | The browser trusts the file type Vercel gives, and doesn't guess another one |
| `Referrer-Policy` | all | A link to another site passes on the site's name only, never the full address |

Database changes are SQL files in [`supabase/migrations/`](supabase/migrations/), applied to the Supabase project; see [`docs/database.md`](docs/database.md#changing-the-schema).

## Visitor statistics

The site counts its page views with [Vercel Web Analytics](https://vercel.com/docs/analytics/privacy-policy). For each view, Vercel records the time, the page's address (without its query string or hash), the referring site, the approximate location (country, region, city), and the browser, operating system and device type. It uses no cookies, and the app never sends it an email address, a grade or a scenario name.

The numbers are in the Vercel dashboard (project > Analytics). Web Analytics has to be switched on there, and it starts counting with the next deployment.

## Project status

Working, and at the start of an overhaul: making the code modular (navigation split out of `App.tsx`), adding tests for the grade rules, and hardening the database sync. The roadmap and the known problems are in [`.claude/PLAN.md`](.claude/PLAN.md).

## Documentation

- [`docs/architecture.md`](docs/architecture.md): code layout, data flow, the grade and credit rules, the hardcoded parts.
- [`docs/database.md`](docs/database.md): tables, security rules, how to change the schema, SQL to explore it.
- [`.claude/PLAN.md`](.claude/PLAN.md): roadmap.

Built with React 19, TypeScript, Vite, Bootstrap 5 and Supabase.
