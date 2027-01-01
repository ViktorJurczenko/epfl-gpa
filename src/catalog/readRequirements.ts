/**
 * Reads requirements.csv, the pass requirements of every program, and joins
 * each one with its courses. What a "block" and a "group" are is explained in
 * src/domain/program.ts.
 *
 * Its columns, one line per requirement, in display order:
 *   program                the program's name
 *   name                   the requirement's name, unique in the program
 *   kind                   "block" or "group", or "not modeled" for one EPFL has but the app
 *                          leaves out. The notes say why
 *   credits                the total its rulebook states
 *   individual_validation  "yes" when each course of a block validates its own credits
 *   notes                  the source, not used by the app
 */
import { checkUnique, fail, readCredits, readLines, readName, readYes } from './catalogLine';
import { membersOf } from './readCourses';
import type { Line } from './catalogLine';
import type { CourseLine } from './readCourses';
import type { Requirement } from '../domain/program';

/** What one line of requirements.csv says. Its courses are in the program's own file. */
export interface RequirementLine {
  line: Line;
  program: string;
  name: string;
  kind: 'block' | 'group';
  /** Null when no rulebook total is cited (the propedeutic blocks). */
  credits: number | null;
  individualValidation: boolean;
}

export const REQUIREMENTS_FILE = 'requirements.csv';

const REQUIREMENT_COLUMNS = [
  'program',
  'name',
  'kind',
  'credits',
  'individual_validation',
  'notes',
];

/**
 * Reads one requirement.
 *
 * @param line the line of the requirement
 * @returns the requirement, or null when it is "not modeled"
 * @throws when a cell is wrong, or when a group has no credits
 */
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

/**
 * Reads the requirements of every program.
 *
 * @param csv the text of requirements.csv
 * @param programNames the programs of the catalog
 * @returns the modeled requirements, in the order of the lines
 * @throws when a line is wrong or names an unknown program, or when two
 * requirements of a program share a name
 */
export function readRequirements(csv: string, programNames: string[]): RequirementLine[] {
  const lines = readLines(REQUIREMENTS_FILE, csv, REQUIREMENT_COLUMNS);
  for (const line of lines) {
    const { program } = line.values;
    if (!programNames.includes(program)) fail(line, `unknown program "${program}"`);
  }
  const requirements = lines.map(readRequirement).filter((requirement) => requirement !== null);
  for (const program of programNames) {
    const ofProgram = requirements.filter((requirement) => requirement.program === program);
    // BlocPanel tells requirements apart by name, and so do students: two
    // requirements named "Bloc 2" would show as two identical chips.
    checkUnique(ofProgram, 'requirement', ({ name }) => name);
  }
  return requirements;
}

/**
 * Joins a requirement with its courses, and checks their credits against the
 * rulebook: a block must add up to exactly its total, and a group must offer at
 * least as much as it asks for.
 *
 * @param requirement the requirement, as read from requirements.csv
 * @param courses every course of the same program
 * @returns the requirement as the grade rules use it
 * @throws when it has no course, or when the credits don't match
 */
export function buildRequirement(requirement: RequirementLine, courses: CourseLine[]): Requirement {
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
