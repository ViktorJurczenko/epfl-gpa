/**
 * Turns the CSV files of one study year into programs: readCourses.ts reads the
 * file of each program, readRequirements.ts reads requirements.csv, and this
 * file joins them. programs.ts gives it the real files, the tests small made-up
 * ones.
 *
 * Every value is checked, and an error names the file and line to fix: a typo
 * would otherwise silently drop a course from a bloc or a requirement.
 */
import { fail } from './catalogLine';
import { buildBlocs, buildSemesters, readCourses } from './readCourses';
import { buildRequirement, readRequirements, REQUIREMENTS_FILE } from './readRequirements';
import type { CourseLine } from './readCourses';
import type { RequirementLine } from './readRequirements';
import type { BachelorStructure, Program } from '../domain/program';

/** A program, with the codes of its courses. */
export interface CatalogProgram {
  program: Program;
  /** Course name -> course code. */
  codes: Map<string, string>;
}

/**
 * Gives the name of a program's file.
 *
 * @param program the program's name, e.g. "Computer Science"
 * @returns the file name, e.g. "computer-science.csv"
 */
export function fileNameOf(program: string): string {
  return `${program.toLowerCase().replaceAll(' ', '-')}.csv`;
}

/**
 * Checks that the catalog has the file of every program, requirements.csv, and
 * nothing else.
 *
 * @param files file name -> CSV text
 * @param programNames the programs of the catalog
 * @throws when a file is missing, or belongs to no program
 */
function checkFiles(files: Record<string, string>, programNames: string[]): void {
  const expectedFiles = [...programNames.map(fileNameOf), REQUIREMENTS_FILE];
  for (const file of expectedFiles) {
    if (files[file] === undefined) throw new Error(`${file} is missing from the catalog`);
  }
  for (const file of Object.keys(files)) {
    if (!expectedFiles.includes(file)) throw new Error(`${file} belongs to no known program`);
  }
}

/**
 * Builds one program from what its files say.
 *
 * @param name the program's name
 * @param courses every course of the program
 * @param requirements the requirements of this program only
 * @param structure the semesters and credits of a Bachelor
 * @returns the program, with the codes of its courses
 * @throws when a course names an unknown requirement, or when a bloc or a
 * requirement doesn't fit its courses
 */
function buildProgram(
  name: string,
  courses: CourseLine[],
  requirements: RequirementLine[],
  structure: BachelorStructure,
): CatalogProgram {
  const requirementNames = new Set(requirements.map((requirement) => requirement.name));
  for (const { line, requirement } of courses) {
    if (requirement && !requirementNames.has(requirement.name)) {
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

/**
 * Builds the programs of one study year.
 *
 * @param files file name -> CSV text: one file per program, and requirements.csv
 * @param programNames the programs to build. Each one's file is named by fileNameOf
 * @param structure the semesters and credits of a Bachelor, the same for every program
 * @returns the programs, in the order of `programNames`
 * @throws when a file is missing or isn't expected, or when a value is wrong.
 * The message names the file, and the line when there is one
 */
export function readCatalog(
  files: Record<string, string>,
  programNames: string[],
  structure: BachelorStructure,
): CatalogProgram[] {
  checkFiles(files, programNames);
  const requirements = readRequirements(files[REQUIREMENTS_FILE], programNames);
  return programNames.map((name) => {
    const file = fileNameOf(name);
    const ofProgram = requirements.filter(({ program }) => program === name);
    return buildProgram(name, readCourses(file, files[file], structure), ofProgram, structure);
  });
}
