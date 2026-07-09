import type { CourseWithGrade, SemesterEntry } from './types';
import blocDatabase from '../data/BlocDatabase';
import requirementsDatabase from '../data/RequirementsDatabase';
import bachelorDatabase from '../data/BachelorDatabase';

// Shared weighted-average math, used for a single semester's courses, the
// overall average in the main calculator, and each saved scenario's GPA
// badge. Disabled courses are excluded from the average.
export function computeAverageForCourses(courses: CourseWithGrade[]): number | null {
  let totalWeightedSum = 0;
  let totalCredits = 0;

  courses.forEach(course => {
    if (!course.disabled) {
      totalWeightedSum += course.grade * course.credits;
      totalCredits += course.credits;
    }
  });

  if (totalCredits === 0) return null;
  return parseFloat((totalWeightedSum / totalCredits).toFixed(3));
}

export interface BlocAverage {
  blocName: string;
  average: number | null;
  /** Total credits of enabled (active) courses in this bloc. */
  totalCredits: number;
}

/**
 * Compute weighted averages for every bloc of the given bachelor program
 * that has at least one course present in the semester entries.
 * Disabled courses are excluded. Returns blocs in BlocDatabase insertion order.
 */
export function computeBlocAverages(
  bachelor: string,
  entries: SemesterEntry[],
): BlocAverage[] {
  const blocs = blocDatabase[bachelor];
  if (!blocs || Object.keys(blocs).length === 0) return [];

  // Flatten all courses across all semesters once.
  const allCourses = entries.flatMap(e => e.courses);

  const result: BlocAverage[] = [];

  for (const [blocName, courseNames] of Object.entries(blocs)) {
    // Enabled courses in this bloc that the user has added.
    const activeCourses = allCourses.filter(
      c => !c.disabled && courseNames.includes(c.name),
    );

    // Skip blocs with no courses added yet.
    if (activeCourses.length === 0) continue;

    let weightedSum = 0;
    let totalCredits = 0;
    for (const c of activeCourses) {
      weightedSum += c.grade * c.credits;
      totalCredits += c.credits;
    }

    result.push({
      blocName,
      average: totalCredits > 0
        ? parseFloat((weightedSum / totalCredits).toFixed(3))
        : null,
      totalCredits,
    });
  }

  return result;
}

// -- Bachelor's-cycle pass/fail requirements --------------------------------
// See RequirementsDatabase.ts for what "block" and "group" mean and where
// the numbers come from -- this is a different mechanic from the bloc
// averages above (which are informational only, with no pass/fail notion).

export interface BlockRequirementStatus {
  kind: 'block';
  name: string;
  passed: boolean;
  /** Weighted average across the block's courses, or null if none are added yet. */
  average: number | null;
  /** Credits of the block's courses added so far (mirrors BlocAverage.totalCredits). */
  totalCredits: number;
  /** Required courses not yet added (or disabled) -- a block can't be
   * passed until this is empty, regardless of the average. */
  missingCourses: string[];
}

export interface GroupRequirementStatus {
  kind: 'group';
  name: string;
  passed: boolean;
  /** Sum of credits from individually-passed (>= 4.00) courses in the pool. */
  earnedCredits: number;
  requiredCredits: number;
  /** Which courses in the pool are currently counting toward the total. */
  passedCourses: { name: string; credits: number }[];
  /** Whether the user has added a semester in which at least one pool course
   * is offered -- even if they haven't picked one yet. Unlike blocks (whose
   * courses are mandatory and get auto-added with the semester), group pools
   * are all electives, so this is what tells callers when to start showing
   * the requirement instead of waiting for the course itself to be added. */
  hasAvailableSemester: boolean;
}

export type RequirementStatus = BlockRequirementStatus | GroupRequirementStatus;

/**
 * Compute pass/fail status for every formal requirement defined for the
 * given bachelor program (see RequirementsDatabase.ts). Returns an empty
 * array for programs that don't have any requirements modeled yet.
 *
 * A course counts toward a requirement only if it has been added to the
 * calculator and is not disabled -- disabling a course represents "hasn't
 * been examined/counted", mirroring what disabling already means for the
 * averages elsewhere in the app.
 */
export function computeRequirementStatuses(
  bachelor: string,
  entries: SemesterEntry[],
): RequirementStatus[] {
  const requirements = requirementsDatabase[bachelor];
  if (!requirements || requirements.length === 0) return [];

  // Map by name for quick lookup. If the same course name were ever added
  // twice (it shouldn't be, within one bachelor's semesters), the last one
  // wins -- acceptable here since this is a lookup by name, not a list.
  const byName = new Map(
    entries.flatMap(e => e.courses).filter(c => !c.disabled).map(c => [c.name, c]),
  );

  // Which semester (BA1-BA6) each course of this bachelor is offered in --
  // covers mandatory and elective courses alike. Used below to tell whether
  // a group's elective pool is "available" yet, without requiring the user
  // to have already picked one of its courses.
  const semesterOfCourse = new Map<string, string>();
  for (const [semester, courses] of Object.entries(bachelorDatabase[bachelor] ?? {})) {
    for (const course of courses) semesterOfCourse.set(course.name, semester);
  }
  const addedSemesters = new Set(
    entries.filter(e => e.bachelor === bachelor).map(e => e.semester),
  );

  return requirements.map((req): RequirementStatus => {
    if (req.kind === 'block') {
      const missingCourses = req.courses.filter(name => !byName.has(name));

      let weightedSum = 0;
      let totalCredits = 0;
      for (const name of req.courses) {
        const course = byName.get(name);
        if (course) {
          weightedSum += course.grade * course.credits;
          totalCredits += course.credits;
        }
      }
      const average = totalCredits > 0
        ? parseFloat((weightedSum / totalCredits).toFixed(3))
        : null;

      return {
        kind: 'block',
        name: req.name,
        passed: missingCourses.length === 0 && average !== null && average >= 4,
        average,
        totalCredits,
        missingCourses,
      };
    }

    // req.kind === 'group'
    const passedCourses = req.courses
      .map(name => byName.get(name))
      .filter((course): course is CourseWithGrade => !!course && course.grade >= 4)
      .map(course => ({ name: course.name, credits: course.credits }));
    const earnedCredits = passedCourses.reduce((sum, c) => sum + c.credits, 0);

    return {
      kind: 'group',
      name: req.name,
      passed: earnedCredits >= req.requiredCredits,
      earnedCredits,
      requiredCredits: req.requiredCredits,
      passedCourses,
      hasAvailableSemester: req.courses.some(name => {
        const semester = semesterOfCourse.get(name);
        return semester !== undefined && addedSemesters.has(semester);
      }),
    };
  });
}
