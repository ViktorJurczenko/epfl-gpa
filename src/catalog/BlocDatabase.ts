/**
 * Looks up EPFL's blocs. The blocs themselves are in the CSV files that
 * programs.ts loads.
 */
import { getProgram } from './programs';

/**
 * Finds the bloc of a course.
 *
 * @param bachelor the name of the program the course is taken in
 * @param courseName the course's exact display name
 * @returns the bloc's name as shown to the user ("Bloc A"), or null when the
 * course is in no bloc, or when the program or the course is unknown
 */
export function getBlocForCourse(bachelor: string, courseName: string): string | null {
  const blocs = Object.entries(getProgram(bachelor).blocs);
  return blocs.find(([, courses]) => courses.includes(courseName))?.[0] ?? null;
}
