# EPFL GPA — Calculations and Predictions

A small React + TypeScript app for EPFL Bachelor students to track grades and compute a weighted average across semesters.

## What it does

- Pick a Bachelor program, then add any of its semesters (BA1–BA6).
- Each semester loads its mandatory courses automatically; electives can be found and added through a search bar.
- Enter a grade per course, or temporarily disable one to exclude it from the average without deleting it.
- See a running average per semester and an overall weighted average (by ECTS credits) across everything added.

Course data is sourced from the official EPFL study plans (edu.epfl.ch/studyplan) and lives in `src/BachelorDatabase.tsx`.

## Project structure

- `src/App.tsx` — main calculator screen and grade-averaging logic.
- `src/HomePage.tsx` — landing page shown before the calculator.
- `src/AutoCompleteField.tsx` — generic fuzzy-search combobox, used for both the Bachelor picker and elective search.
- `src/fuzzyMatch.ts` — the fuzzy-matching/scoring logic behind that search.
- `src/SemesterAdder.tsx`, `src/IncrementField.tsx` — small, focused input components.
- `src/Button.tsx` — generic button primitive (variant/size/className/style) that every button in the app renders through.
- `src/ToggleCourseButton.tsx` — the one button whose icon/color depends on state (course enabled vs. disabled).
- `src/BachelorDatabase.tsx` — the EPFL program/semester/course data.

## Running locally

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check and build for production
npm run lint     # run ESLint
```

Built with Vite, React 19, TypeScript, and Bootstrap 5.
