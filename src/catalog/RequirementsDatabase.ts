// Looks up the group requirements of a program. The requirements themselves are
// in the CSV files that programs.ts loads. EPFL has two kinds:
//
//   - a "block" is passed when every course in it has been taken and its
//     credit-weighted average, rounded to the hundredth, is >= 4.00;
//   - a "group" is passed when enough courses in it are individually graded
//     >= 4.00 to reach its credit total, without any compensation.
//
// https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/
import { getProgram } from './programs';

/**
 * Returns the name of the group requirement a course would count toward,
 * for the given bachelor -- or null if it's not part of any group pool.
 * Unlike block courses (mandatory, auto-added with their semester), group
 * pools are all electives, so this is used to hint at the connection
 * *before* a course is added -- e.g. tagging it in the elective search
 * results, alongside the bloc chip BlocDatabase.ts already provides.
 */
export function getGroupForCourse(bachelor: string, courseName: string): string | null {
  const group = getProgram(bachelor).requirements.find(
    ({ kind, courses }) => kind === 'group' && courses.includes(courseName),
  );
  return group?.name ?? null;
}
