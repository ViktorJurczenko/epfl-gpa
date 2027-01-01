/**
 * Reads the file of one program (<program>.csv, one line per course), and sorts
 * its courses by semester and by bloc.
 *
 * Its columns:
 *   code         EPFL's course code, or an id starting with "LOCAL-" when EPFL has no single one
 *   name         the display name, unique in the program
 *   credits      ECTS credits
 *   semester     where it is offered. Several are written "BA5|BA6"
 *   optional     "yes" for an elective, otherwise empty
 *   bloc         EPFL's numbered bloc, e.g. "Bloc 1 (Propédeutique)" or "Bloc A"
 *   requirement  the name of a requirement in requirements.csv
 *   notes        for the reader, not used by the app
 *
 * Courses are shown in the order of the lines. Where a bloc or a requirement
 * lists its courses in another order, each one gives its place: "Bloc B #1".
 */
import { checkUnique, fail, readCredits, readLines, readName, readYes } from './catalogLine';
import type { Line } from './catalogLine';
import type { BachelorStructure, Course } from '../domain/program';

/** A course's membership of a bloc or a requirement. */
interface Membership {
  name: string;
  /** The course's place in it, when it differs from the order of the lines. */
  place: number | null;
}

/** What one line of a program's file says. */
export interface CourseLine {
  line: Line;
  code: string;
  course: Course;
  semesters: string[];
  bloc: Membership | null;
  requirement: Membership | null;
}

const COURSE_COLUMNS = [
  'code',
  'name',
  'credits',
  'semester',
  'optional',
  'bloc',
  'requirement',
  'notes',
];

// "CS-250", "MATH-101(e)" or "ChE-201".
const EPFL_CODE_FORMAT = /^[A-Z][A-Za-z]*-\d+(\([a-z]+\))?$/;
// An id of ours, such as "LOCAL-STUDIO-BA1".
const LOCAL_PREFIX = 'LOCAL-';
const LOCAL_ID_FORMAT = /^LOCAL(-[A-Z0-9]+)+$/;

// EPFL numbers the blocs of the first year and of the Bachelor cycle both from
// 1, so those of the first year carry the same mark as on its website.
const PROPEDEUTIC_MARK = ' (Propédeutique)';
// Mechanical Engineering also has two blocs 3 in 2026-27, one per year of study.
const BLOC_FORMAT = /^Bloc ([A-Z0-9]|\d \((Propédeutique|2nd year)\))$/;

/**
 * Reads the "semester" cell of a course.
 *
 * @param line the line of the course
 * @param knownSemesters the semesters of a Bachelor, "BA1" to "BA6"
 * @returns the semesters that offer the course, at least one
 * @throws when one is unknown or written twice, or when the cell is empty
 */
function readSemesters(line: Line, knownSemesters: string[]): string[] {
  const semesters = line.values.semester.split('|');
  semesters.forEach((semester, index) => {
    if (!knownSemesters.includes(semester)) fail(line, `unknown semester "${semester}"`);
    if (semesters.indexOf(semester) !== index) fail(line, `semester "${semester}" is there twice`);
  });
  return semesters;
}

/**
 * Splits a "bloc" or "requirement" cell into a name and a place.
 *
 * @param value the text of the cell: "Bloc B", "Bloc B #1" or nothing
 * @returns the name, with a null place when none is written, or null for an
 * empty cell
 */
function readMembership(value: string): Membership | null {
  if (value === '') return null;
  const match = / #([1-9]\d*)$/.exec(value);
  if (!match) return { name: value, place: null };
  return { name: value.slice(0, match.index), place: Number(match[1]) };
}

/**
 * Reads the "bloc" cell of a course.
 *
 * @param line the line of the course
 * @returns the bloc and the course's place in it, or null when it is in none
 * @throws when the name is not written like "Bloc 2", "Bloc A",
 * "Bloc 1 (Propédeutique)" or "Bloc 3 (2nd year)"
 */
function readBloc(line: Line): Membership | null {
  const bloc = readMembership(line.values.bloc);
  if (bloc && !BLOC_FORMAT.test(bloc.name)) fail(line, `unknown bloc "${bloc.name}"`);
  return bloc;
}

/**
 * Tells whether a text is written like a course code.
 *
 * @param code the text of a "code" cell
 * @returns true for a code written like EPFL's ("CS-250"), or for an id of ours
 * ("LOCAL-STUDIO-BA1"). Whether EPFL really has this code is not checked
 */
function isCourseCode(code: string): boolean {
  const format = code.startsWith(LOCAL_PREFIX) ? LOCAL_ID_FORMAT : EPFL_CODE_FORMAT;
  return format.test(code);
}

/**
 * Reads one course. Whether its requirement exists is checked later, by
 * readCatalog.ts, since this file doesn't know the requirements.
 *
 * @param line the line of the course
 * @param structure gives the semesters a course can be in
 * @returns the course with its code, semesters, bloc and requirement
 * @throws when a cell is wrong
 */
function readCourse(line: Line, structure: BachelorStructure): CourseLine {
  const { code } = line.values;
  if (!isCourseCode(code)) fail(line, `"${code}" is not a course code`);
  const course: Course = { name: readName(line), credits: readCredits(line) };
  if (readYes(line, 'optional')) course.optional = true;
  return {
    line,
    code,
    course,
    semesters: readSemesters(line, structure.semesters),
    bloc: readBloc(line),
    requirement: readMembership(line.values.requirement),
  };
}

/**
 * Reads every course of a program.
 *
 * @param file the name of the program's file, for the error messages
 * @param csv the text of the file
 * @param structure gives the semesters a course can be in
 * @returns the courses, in the order of the lines
 * @throws when a line is wrong, or when two courses share a code or a name
 */
export function readCourses(file: string, csv: string, structure: BachelorStructure): CourseLine[] {
  const courses = readLines(file, csv, COURSE_COLUMNS).map((line) => readCourse(line, structure));
  checkUnique(courses, 'code', ({ code }) => code);
  checkUnique(courses, 'name', ({ course }) => course.name);
  return courses;
}

/**
 * Finds the courses of one bloc or requirement, in display order: by their
 * places when they have some, otherwise in the order of the lines.
 *
 * @param courses every course of the program
 * @param column whether `name` is a bloc or a requirement
 * @param name the name of the bloc or requirement
 * @returns its courses, or an empty array when no course names it
 * @throws when the places are not exactly 1, 2, 3... with one course each
 */
export function membersOf(
  courses: CourseLine[],
  column: 'bloc' | 'requirement',
  name: string,
): CourseLine[] {
  const members = courses.filter((course) => course[column]?.name === name);
  const placed = members.filter((course) => course[column]?.place !== null);
  if (placed.length === 0) return members;

  return members.map((_, index) => {
    const place = index + 1;
    const member = members.find((course) => course[column]?.place === place);
    return member ?? fail(placed[0].line, `no course of "${name}" is marked #${place}`);
  });
}

/**
 * Groups the courses of a program by semester.
 *
 * @param courses every course of the program
 * @param structure gives the semesters, in order
 * @returns semester -> its courses. A course offered in two semesters is in
 * both, and a semester without courses is left out
 */
export function buildSemesters(
  courses: CourseLine[],
  structure: BachelorStructure,
): Record<string, Course[]> {
  const semesters: Record<string, Course[]> = {};
  for (const semester of structure.semesters) {
    const offered = courses.filter((course) => course.semesters.includes(semester));
    if (offered.length > 0) semesters[semester] = offered.map(({ course }) => course);
  }
  return semesters;
}

/**
 * Orders two blocs for display, as Array.sort expects: those of the first year
 * first, then by number or letter.
 *
 * @param a the name of a bloc
 * @param b the name of another bloc
 * @returns a negative number when `a` comes first, a positive one when `b` does
 */
function compareBlocs(a: string, b: string): number {
  const aIsFirstYear = a.endsWith(PROPEDEUTIC_MARK);
  const bIsFirstYear = b.endsWith(PROPEDEUTIC_MARK);
  if (aIsFirstYear !== bIsFirstYear) return aIsFirstYear ? -1 : 1;
  return a.localeCompare(b, 'en');
}

/**
 * Groups the courses of a program by bloc.
 *
 * @param courses every course of the program
 * @returns bloc name -> the names of its courses, both in display order. A
 * course without a bloc is left out
 * @throws when the places of a bloc have a gap or a repeat
 */
export function buildBlocs(courses: CourseLine[]): Record<string, string[]> {
  const names = new Set(courses.flatMap(({ bloc }) => (bloc ? [bloc.name] : [])));
  const blocs: Record<string, string[]> = {};
  for (const name of [...names].sort(compareBlocs)) {
    blocs[name] = membersOf(courses, 'bloc', name).map(({ course }) => course.name);
  }
  return blocs;
}
