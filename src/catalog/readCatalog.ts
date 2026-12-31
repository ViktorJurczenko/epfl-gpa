// Turns the CSV files of one study year into programs. Every value is checked,
// and an error names the file and line to fix: a typo would otherwise silently
// drop a course from a bloc or a requirement. programs.ts gives it the real
// files, the tests small made-up ones.
//
// Columns of a program's file (<program>.csv), one line per course:
//   code         EPFL's course code, or an id starting with "LOCAL-" when EPFL has no single one
//   name         the display name, unique in the program
//   credits      ECTS credits
//   semester     where it is offered. Several are written "BA5|BA6"
//   optional     "yes" for an elective, otherwise empty
//   bloc         EPFL's numbered bloc, e.g. "Propedeutics Block 1" or "Block A"
//   requirement  the name of a requirement in requirements.csv
//   notes        for the reader, not used by the app
//
// Courses are shown in the order of the lines. Where a bloc or a requirement
// lists its courses in another order, each one gives its place: "Block B #1".
//
// Columns of requirements.csv, one line per requirement, in display order:
//   program, name          the program, and a name unique in it
//   kind                   "block" or "group" (src/domain/program.ts), or "not modeled" for one
//                          EPFL has but the app leaves out. The notes say why
//   credits                the total its rulebook states
//   individual_validation  "yes" when each course of a block validates its own credits
//   notes                  the source, not used by the app
import { parseCsv } from '../lib/csv';
import type { CsvRecord } from '../lib/csv';
import type { BachelorStructure, Course, Program, Requirement } from '../domain/program';

export interface CatalogProgram {
  program: Program;
  /** Course name -> course code. */
  codes: Map<string, string>;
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
const REQUIREMENT_COLUMNS = [
  'program',
  'name',
  'kind',
  'credits',
  'individual_validation',
  'notes',
];
export const REQUIREMENTS_FILE = 'requirements.csv';

// "CS-250", "MATH-101(e)", "ChE-201", or "LOCAL-STUDIO-BA1".
const CODE_FORMAT = /^(?!LOCAL-)[A-Z][A-Za-z]*-\d+(\([a-z]+\))?$|^LOCAL(-[A-Z0-9]+)+$/;
const BLOC_FORMAT = /^(Propedeutics )?Block [A-Z0-9]$/;

/** A line of a file, with what is needed to report a problem in it. */
interface Line {
  file: string;
  number: number;
  values: Record<string, string>;
}

/** A course's membership of a bloc or a requirement. */
interface Membership {
  name: string;
  /** The course's place in it, when it differs from the order of the lines. */
  place: number | null;
}

interface CourseLine {
  line: Line;
  code: string;
  course: Course;
  semesters: string[];
  bloc: Membership | null;
  requirement: Membership | null;
}

interface RequirementLine {
  line: Line;
  program: string;
  name: string;
  kind: 'block' | 'group';
  /** Null when no rulebook total is cited (the propedeutic blocks). */
  credits: number | null;
  individualValidation: boolean;
}

function fail(line: Line, message: string): never {
  throw new Error(`${line.file}, line ${line.number}: ${message}`);
}

function toLine(file: string, { line, values }: CsvRecord): Line {
  const result = { file, number: line, values };
  for (const [column, value] of Object.entries(values)) {
    if (value !== value.trim()) fail(result, `"${column}" starts or ends with a space`);
  }
  return result;
}

function readLines(file: string, csv: string, expectedColumns: string[]): Line[] {
  let table;
  try {
    table = parseCsv(csv);
  } catch (error) {
    throw new Error(`${file}, ${(error as Error).message}`, { cause: error });
  }
  const { columns, records } = table;
  const missing = expectedColumns.filter((column) => !columns.includes(column));
  if (missing.length > 0) throw new Error(`${file}, line 1: missing column ${missing.join(', ')}`);
  const unknown = columns.filter((column) => !expectedColumns.includes(column));
  if (unknown.length > 0) throw new Error(`${file}, line 1: unknown column ${unknown.join(', ')}`);
  return records.map((record) => toLine(file, record));
}

function readName(line: Line): string {
  const { name } = line.values;
  if (name === '') fail(line, 'the name is empty');
  return name;
}

function readCredits(line: Line): number {
  const text = line.values.credits;
  const credits = /^\d+(\.\d+)?$/.test(text) ? Number(text) : 0;
  if (credits <= 0) fail(line, `credits must be a positive number, not "${text}"`);
  return credits;
}

function readYes(line: Line, column: string): boolean {
  const value = line.values[column];
  if (value !== '' && value !== 'yes') {
    fail(line, `"${column}" must be "yes" or empty, not "${value}"`);
  }
  return value === 'yes';
}

function readSemesters(line: Line, knownSemesters: string[]): string[] {
  const semesters = line.values.semester.split('|');
  semesters.forEach((semester, index) => {
    if (!knownSemesters.includes(semester)) fail(line, `unknown semester "${semester}"`);
    if (semesters.indexOf(semester) !== index) fail(line, `semester "${semester}" is there twice`);
  });
  return semesters;
}

/** Reads "Block B" or "Block B #1", and an empty cell as null. */
function readMembership(value: string): Membership | null {
  if (value === '') return null;
  const match = / #([1-9]\d*)$/.exec(value);
  if (!match) return { name: value, place: null };
  return { name: value.slice(0, match.index), place: Number(match[1]) };
}

function readBloc(line: Line): Membership | null {
  const bloc = readMembership(line.values.bloc);
  if (bloc && !BLOC_FORMAT.test(bloc.name)) fail(line, `unknown bloc "${bloc.name}"`);
  return bloc;
}

function readCourse(line: Line, structure: BachelorStructure): CourseLine {
  const { code } = line.values;
  if (!CODE_FORMAT.test(code)) fail(line, `"${code}" is not a course code`);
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

/** Refuses a value already used on an earlier line. */
function checkUnique<T extends { line: Line }>(
  items: T[],
  label: string,
  valueOf: (item: T) => string,
): void {
  const firstLines = new Map<string, number>();
  for (const item of items) {
    const value = valueOf(item);
    const firstLine = firstLines.get(value);
    if (firstLine !== undefined) {
      fail(item.line, `${label} "${value}" is already on line ${firstLine}`);
    }
    firstLines.set(value, item.line.number);
  }
}

function readCourses(file: string, csv: string, structure: BachelorStructure): CourseLine[] {
  const courses = readLines(file, csv, COURSE_COLUMNS).map((line) => readCourse(line, structure));
  checkUnique(courses, 'code', ({ code }) => code);
  checkUnique(courses, 'name', ({ course }) => course.name);
  return courses;
}

function readRequirement(line: Line): RequirementLine | null {
  const { program, kind, credits } = line.values;
  const name = readName(line);
  if (kind === 'not modeled') return null;
  if (kind !== 'block' && kind !== 'group') fail(line, `unknown kind "${kind}"`);
  const individualValidation = readYes(line, 'individual_validation');
  if (kind === 'group' && individualValidation) {
    fail(line, 'a group already validates each course on its own');
  }
  return {
    line,
    program,
    name,
    kind,
    credits: kind === 'block' && credits === '' ? null : readCredits(line),
    individualValidation,
  };
}

function readRequirements(csv: string, programNames: string[]): RequirementLine[] {
  const lines = readLines(REQUIREMENTS_FILE, csv, REQUIREMENT_COLUMNS);
  for (const line of lines) {
    const { program } = line.values;
    if (!programNames.includes(program)) fail(line, `unknown program "${program}"`);
  }
  const requirements = lines.map(readRequirement).filter((requirement) => requirement !== null);
  for (const program of programNames) {
    const ofProgram = requirements.filter((requirement) => requirement.program === program);
    // BlocPanel tells requirements apart by name: "Bloc 2" of the first year and
    // of the Bachelor cycle would show as two identical chips.
    checkUnique(ofProgram, 'requirement', ({ name }) => name);
  }
  return requirements;
}

/** The courses of one bloc or requirement, in display order. */
function membersOf(
  courses: CourseLine[],
  column: 'bloc' | 'requirement',
  name: string,
): CourseLine[] {
  const members = courses.filter((course) => course[column]?.name === name);
  const placed = members.filter((course) => course[column]?.place !== null);
  if (placed.length === 0) return members;

  // With places, they must be 1, 2, 3... without a gap or a repeat.
  return members.map((_, index) => {
    const place = index + 1;
    const member = members.find((course) => course[column]?.place === place);
    return member ?? fail(placed[0].line, `no course of "${name}" is marked #${place}`);
  });
}

function buildSemesters(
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

/** Propedeutic blocs first, then by number or letter. */
function compareBlocs(a: string, b: string): number {
  const isPropedeutic = (bloc: string) => Number(bloc.startsWith('Propedeutics'));
  return isPropedeutic(b) - isPropedeutic(a) || a.localeCompare(b, 'en');
}

function buildBlocs(courses: CourseLine[]): Record<string, string[]> {
  const names = new Set(courses.flatMap(({ bloc }) => (bloc ? [bloc.name] : [])));
  const blocs: Record<string, string[]> = {};
  for (const name of [...names].sort(compareBlocs)) {
    blocs[name] = membersOf(courses, 'bloc', name).map(({ course }) => course.name);
  }
  return blocs;
}

function buildRequirement(requirement: RequirementLine, courses: CourseLine[]): Requirement {
  const { line, name, kind, individualValidation } = requirement;
  const members = membersOf(courses, 'requirement', name);
  if (members.length === 0) fail(line, `no course counts toward "${name}"`);
  const memberNames = members.map(({ course }) => course.name);
  const total = members.reduce((sum, { course }) => sum + course.credits, 0);
  const requiredCredits = requirement.credits ?? total;

  if (kind === 'group') {
    if (total < requiredCredits) {
      fail(line, `"${name}" needs ${requiredCredits} credits but offers ${total}`);
    }
    return { kind, name, courses: memberNames, requiredCredits };
  }
  // A total that differs from the rulebook's means the course list is wrong.
  if (total !== requiredCredits) {
    fail(line, `the courses of "${name}" add up to ${total} credits, not ${requiredCredits}`);
  }
  if (individualValidation) {
    return { kind, name, courses: memberNames, individualCreditValidation: true };
  }
  return { kind, name, courses: memberNames };
}

function buildProgram(
  name: string,
  courses: CourseLine[],
  requirements: RequirementLine[],
  structure: BachelorStructure,
): CatalogProgram {
  const requirementNames = requirements.map((requirement) => requirement.name);
  for (const { line, requirement } of courses) {
    if (requirement && !requirementNames.includes(requirement.name)) {
      fail(line, `"${requirement.name}" is not a requirement of ${name} in ${REQUIREMENTS_FILE}`);
    }
  }
  const program: Program = {
    name,
    structure,
    courses: buildSemesters(courses, structure),
    blocs: buildBlocs(courses),
    requirements: requirements.map((requirement) => buildRequirement(requirement, courses)),
  };
  return { program, codes: new Map(courses.map(({ code, course }) => [course.name, code])) };
}

/** "Computer Science" is in computer-science.csv. */
export function fileNameOf(program: string): string {
  return `${program.toLowerCase().replaceAll(' ', '-')}.csv`;
}

/**
 * Builds the programs of one study year, in the order of `programNames`.
 *
 * @param files file name -> CSV text: one file per program, and requirements.csv
 * @throws when a file is missing or isn't expected, or when a value is wrong.
 * The message names the file and the line.
 */
export function readCatalog(
  files: Record<string, string>,
  programNames: string[],
  structure: BachelorStructure,
): CatalogProgram[] {
  const expectedFiles = [...programNames.map(fileNameOf), REQUIREMENTS_FILE];
  for (const file of expectedFiles) {
    if (files[file] === undefined) throw new Error(`${file} is missing from the catalog`);
  }
  for (const file of Object.keys(files)) {
    if (!expectedFiles.includes(file)) throw new Error(`${file} belongs to no known program`);
  }

  const requirements = readRequirements(files[REQUIREMENTS_FILE], programNames);
  return programNames.map((name) => {
    const file = fileNameOf(name);
    const ofProgram = requirements.filter(({ program }) => program === name);
    return buildProgram(name, readCourses(file, files[file], structure), ofProgram, structure);
  });
}
