/**
 * Looks up the group requirements of a program. The requirements themselves are
 * in the CSV files that programs.ts loads. EPFL has two kinds:
 *
 *   - a "block" is passed when every course in it has been taken and its
 *     credit-weighted average, rounded to the hundredth, is >= 4.00;
 *   - a "group" is passed when enough courses in it are individually graded
 *     >= 4.00 to reach its credit total, without any compensation.
 *
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/
 */
import { getProgram } from './programs';

/**
 * Finds the group requirement a course counts toward. The courses of a group are
 * all electives, so the search shows this before the student adds one. Blocks
 * are left out, since their courses come with the semester.
 *
 * @param bachelor the name of the program the course is taken in
 * @param courseName the course's exact display name
 * @returns the group's name, or null when the course is in no group, or when the
 * program or the course is unknown
 */
export function getGroupForCourse(bachelor: string, courseName: string): string | null {
  const group = getProgram(bachelor).requirements.find(
    ({ kind, courses }) => kind === 'group' && courses.includes(courseName),
  );
  return group?.name ?? null;
}
