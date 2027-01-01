/**
 * The single entry point to the catalog for the rest of the app: it loads the
 * CSV files of every study year and gives one Program per Bachelor and year.
 *
 * The data comes from edu.epfl.ch/studyplan. The variants of one course (French,
 * English, German, flipped classroom) are one line, since they carry the same
 * credits. Courses not given in the year are left out, and the many studios or
 * projects a student picks one of are one line too. Only EPFL's numbered or
 * lettered blocs are kept, not "Group options", "Transverse block HSS"...
 * Mathematics, Microengineering and Physics have none in 2025-26.
 *
 * The requirements come from each section's "Règlement d'application du contrôle
 * des études" of the same year, linked from
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/, and
 * what blocks and groups mean from
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/.
 * One is modeled only when its courses add up to exactly the credits its
 * rulebook states. The others are listed in requirements.csv as "not modeled".
 * For 2026-27 that is all of them, since its rulebooks could not be read yet.
 */
import bachelorStructure from './bachelorStructure';
import { readCatalog } from './readCatalog';
import type { CatalogProgram } from './readCatalog';
import type { Program } from '../domain/program';

/** The study years of the catalog, oldest first. Each is a folder of data/. */
export const studyYears: string[] = ['2025-26', '2026-27'];

/** The year used when none is asked for: the saved grades are on it. */
export const DEFAULT_STUDY_YEAR = '2025-26';

/** Every program name, in catalog order, the same every year. */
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
const textByPath = import.meta.glob<string>('./data/*/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * Reads the files of one study year.
 *
 * @param year the year, named like its folder: "2025-26"
 * @returns program name -> the program and its codes
 * @throws when a file is missing or wrong. The message starts with the year,
 * since every year has files of the same names
 */
function readYear(year: string): Map<string, CatalogProgram> {
  const folder = `./data/${year}/`;
  const textByFile = Object.fromEntries(
    Object.entries(textByPath)
      .filter(([path]) => path.startsWith(folder))
      .map(([path, text]) => [path.slice(folder.length), text]),
  );
  try {
    const entries = readCatalog(textByFile, programNames, bachelorStructure);
    return new Map(entries.map((entry) => [entry.program.name, entry]));
  } catch (error) {
    throw new Error(`${year}: ${(error as Error).message}`, { cause: error });
  }
}

// Built once, so a program is the same object on every render and can be a
// useMemo dependency.
const catalogByYear = new Map(studyYears.map((year) => [year, readYear(year)]));

/**
 * Finds a program by its name and study year.
 *
 * @param name the exact name, one of `programNames`, or '' before one is chosen
 * @param year one of `studyYears`, 2025-26 when left out
 * @returns the program, the same object at every call. An unknown name, '' or an
 * unknown year gives a new program with no courses, blocs or requirements
 */
export function getProgram(name: string, year: string = DEFAULT_STUDY_YEAR): Program {
  return (
    catalogByYear.get(year)?.get(name)?.program ?? {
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
 * @param year one of `studyYears`, 2025-26 when left out. The same code can mean
 * another course in another year
 * @returns EPFL's code ("CS-250"), or an id of ours starting with "LOCAL-" when
 * EPFL has no single code. Null when the program, the course or the year is unknown
 */
export function getCourseCode(
  bachelor: string,
  courseName: string,
  year: string = DEFAULT_STUDY_YEAR,
): string | null {
  return catalogByYear.get(year)?.get(bachelor)?.codes.get(courseName) ?? null;
}
