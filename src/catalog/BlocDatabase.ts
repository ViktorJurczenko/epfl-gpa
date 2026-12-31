// Looks up and labels EPFL's blocs. The blocs themselves are in the CSV files
// that programs.ts loads.
import { getProgram } from './programs';

/**
 * Returns the bloc name for a course within a given bachelor program,
 * or null if the course is not assigned to any bloc.
 */
export function getBlocForCourse(bachelor: string, courseName: string): string | null {
  const blocs = Object.entries(getProgram(bachelor).blocs);
  return blocs.find(([, courses]) => courses.includes(courseName))?.[0] ?? null;
}

/**
 * Display label for a bloc name, using EPFL's "Bloc" spelling.
 * The "Propedeutics" prefix is stripped since it's clear from context.
 *   "Propedeutics Block 1" → "Bloc 1"
 *   "Block A"              → "Bloc A"
 *   "Block 2"              → "Bloc 2"
 */
export function formatBlocChip(blocName: string): string {
  return blocName.replace('Propedeutics Block', 'Bloc').replace('Block', 'Bloc');
}
