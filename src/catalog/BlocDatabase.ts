/**
 * Looks up EPFL's blocs. The blocs themselves are in the CSV files that
 * programs.ts loads.
 */
import { DEFAULT_STUDY_YEAR, getProgram } from './programs';

/**
 * Finds the bloc of a course.
 *
 * @param bachelor the name of the program the course is taken in
 * @param courseName the course's exact display name
 * @param year one of `studyYears`, 2025-26 when left out
 * @returns the bloc's name as shown to the user ("Bloc A"), or null when the
 * course is in no bloc, or when the program, the course or the year is unknown
 */
export function getBlocForCourse(
  bachelor: string,
  courseName: string,
  year: string = DEFAULT_STUDY_YEAR,
): string | null {
  const blocs = Object.entries(getProgram(bachelor, year).blocs);
  return blocs.find(([, courses]) => courses.includes(courseName))?.[0] ?? null;
}
