/**
 * The single entry point to the catalog for the rest of the app: it loads the
 * CSV files of the 2025-26 study plans and gives one Program per Bachelor.
 *
 * The data comes from edu.epfl.ch/studyplan. The variants of one course (French,
 * English, German, flipped classroom) are one line, since they carry the same
 * credits. Courses "not given in 2025-26" are left out, and the many studios or
 * projects a student picks one of are one line too. Only EPFL's numbered or
 * lettered blocs are kept, not "Group options", "Transverse block HSS"...
 * Mathematics, Microengineering and Physics have none.
 *
 * The requirements come from each section's "Règlement d'application du contrôle
 * des études" 2025-26, linked from
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/, and
 * what blocks and groups mean from
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/.
 * One is modeled only when its courses add up to exactly the credits its
 * rulebook states. The others are listed in requirements.csv as "not modeled".
 */
import bachelorStructure from './bachelorStructure';
import { readCatalog } from './readCatalog';
import type { Program } from '../domain/program';

/** Every program name, in catalog order. */
export const programNames: string[] = [
  'Architecture',
  'Civil Engineering',
  'Communication Systems',
  'Chemistry',
  'Chemical Engineering',
  'Computer Science',
  'Electrical and Electronics Engineering',
  'Environmental Sciences and Engineering',
  'Life Sciences Engineering',
  'Materials Science and Engineering',
  'Mathematics',
  'Mechanical Engineering',
  'Microengineering',
  'Physics',
];

// Vite puts the text of every file in the bundle, so nothing is fetched later.
const textByPath = import.meta.glob<string>('./data/2025-26/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const textByFile = Object.fromEntries(
  Object.entries(textByPath).map(([path, text]) => [path.slice(path.lastIndexOf('/') + 1), text]),
);

// Built once, so a program is the same object on every render and can be a
// useMemo dependency.
const catalog = new Map(
  readCatalog(textByFile, programNames, bachelorStructure).map((entry) => [
    entry.program.name,
    entry,
  ]),
);

/**
 * Finds a program by its name.
 *
 * @param name the exact name, one of `programNames`, or '' before one is chosen
 * @returns the program, the same object at every call. An unknown name or ''
 * gives a new program with no courses, blocs or requirements
 */
export function getProgram(name: string): Program {
  return (
    catalog.get(name)?.program ?? {
      name,
      structure: bachelorStructure,
      courses: {},
      blocs: {},
      requirements: [],
    }
  );
}

/**
 * Finds the code of a course. Codes are not part of Course, because a course's
 * fields are saved with the user's grades.
 *
 * @param bachelor the name of the program the course is taken in
 * @param courseName the course's exact display name
 * @returns EPFL's code ("CS-250"), or an id of ours starting with "LOCAL-" when
 * EPFL has no single code. Null when the program or the course is unknown
 */
export function getCourseCode(bachelor: string, courseName: string): string | null {
  return catalog.get(bachelor)?.codes.get(courseName) ?? null;
}
