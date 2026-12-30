import type { CourseWithGrade, SemesterEntry } from './types';
import blocDatabase from '../catalog/BlocDatabase';
import requirementsDatabase from '../catalog/RequirementsDatabase';
import bachelorDatabase from '../catalog/BachelorDatabase';

// Shared weighted-average math, used for a single semester's courses, the
// overall average in the main calculator, and each saved scenario's GPA
// badge. Disabled courses are excluded from the average.
export function computeAverageForCourses(courses: CourseWithGrade[]): number | null {
  let totalWeightedSum = 0;
  let totalCredits = 0;

  courses.forEach((course) => {
    if (!course.disabled) {
      totalWeightedSum += course.grade * course.credits;
      totalCredits += course.credits;
    }
  });

  if (totalCredits === 0) return null;
  return parseFloat((totalWeightedSum / totalCredits).toFixed(3));
}

// -- Cycle credit progress --------------------------------------------------
// EPFL's Bachelor is split into two credit-validation cycles: the
// propedeutic cycle (BA1+BA2) requires 60 credits validated to pass, and
// the Bachelor cycle proper (BA3-BA6) requires 120.
//
// A course outside any block requirement (see RequirementsDatabase.ts)
// validates its own credits individually: added+enabled and grade >= 4.00,
// same pass rule as the group requirements below.
//
// A course that *is* part of a block, though, is entirely at the mercy of
// that block's own pass/fail status -- a block is atomic, not per-course.
// It's passed once every one of its courses is present (added+enabled) and
// the block's weighted average is >= 4.00; once passed, ALL of its courses'
// credits validate, including ones individually below 4.00 (compensation
// between courses in the block). But if the block *isn't* passed -- whether
// from a low average or simply because it's incomplete so far -- NONE of
// its courses' credits validate yet, even ones individually >= 4.00: a
// single strong grade doesn't validate its own credits in isolation if the
// block it belongs to hasn't cleared as a whole. Group requirements get no
// such treatment: they already require each course to individually clear
// 4.00, with no compensation (or entanglement) between courses in the pool.
//
// One block is the exception: "SHS & MGT transversal" (see
// RequirementsDatabase.ts's `individualCreditValidation` flag) is spread one
// course per semester across the entire bachelor cycle rather than
// clustered like every other block, so it's opted out of the
// all-or-nothing treatment above -- each of its courses validates its own
// credits individually (grade >= 4.00), same as an unblocked course, even
// while the block as a whole remains incomplete or unpassed. The block's
// own formal pass/fail status (shown as its checkmark/average elsewhere)
// still requires full completion + weighted average >= 4.00, unchanged.
const PROPEDEUTIC_SEMESTERS = new Set(['BA1', 'BA2']);

export const PROPEDEUTIC_REQUIRED_CREDITS = 60;
export const BACHELOR_CYCLE_REQUIRED_CREDITS = 120;

export interface CycleCredits {
  propedeuticEarned: number;
  bachelorCycleEarned: number;
}

interface BlockCourseSets {
  /** Every course belonging to at least one block requirement, whether or
   * not that block is currently passed -- for these, individual grade is
   * irrelevant to validation. */
  allBlockCourses: Set<string>;
  /** Subset of the above whose block is currently passed (all courses
   * present, weighted average >= 4.00) -- only these validate. */
  passedBlockCourses: Set<string>;
}

function blockCourseSets(bachelor: string, entries: SemesterEntry[]): BlockCourseSets {
  const requirements = requirementsDatabase[bachelor];
  const allBlockCourses = new Set<string>();
  const passedBlockCourses = new Set<string>();
  if (!requirements) return { allBlockCourses, passedBlockCourses };

  const byName = new Map(
    entries
      .flatMap((e) => e.courses)
      .filter((c) => !c.disabled)
      .map((c) => [c.name, c]),
  );

  for (const req of requirements) {
    if (req.kind !== 'block') continue;
    req.courses.forEach((name) => allBlockCourses.add(name));

    // SHS-style blocks: each course's credits validate on its own
    // (grade >= 4.00) without waiting for the rest of the block to be
    // complete -- see BlockRequirement.individualCreditValidation.
    if (req.individualCreditValidation) {
      for (const name of req.courses) {
        const course = byName.get(name);
        if (course && course.grade >= 4) passedBlockCourses.add(name);
      }
      continue;
    }

    const hasEveryCourse = req.courses.every((name) => byName.has(name));
    if (!hasEveryCourse) continue;

    let weightedSum = 0;
    let totalCredits = 0;
    for (const name of req.courses) {
      const course = byName.get(name)!;
      weightedSum += course.grade * course.credits;
      totalCredits += course.credits;
    }
    const average = totalCredits > 0 ? weightedSum / totalCredits : null;

    if (average !== null && average >= 4) {
      req.courses.forEach((name) => passedBlockCourses.add(name));
    }
  }

  return { allBlockCourses, passedBlockCourses };
}

export function computeCycleCredits(bachelor: string, entries: SemesterEntry[]): CycleCredits {
  const { allBlockCourses, passedBlockCourses } = blockCourseSets(bachelor, entries);
  let propedeuticEarned = 0;
  let bachelorCycleEarned = 0;

  for (const entry of entries) {
    const isPropedeutic = PROPEDEUTIC_SEMESTERS.has(entry.semester);
    for (const course of entry.courses) {
      if (course.disabled) continue;
      const validated = allBlockCourses.has(course.name)
        ? passedBlockCourses.has(course.name)
        : course.grade >= 4;
      if (!validated) continue;
      if (isPropedeutic) propedeuticEarned += course.credits;
      else bachelorCycleEarned += course.credits;
    }
  }

  return { propedeuticEarned, bachelorCycleEarned };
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
export function computeBlocAverages(bachelor: string, entries: SemesterEntry[]): BlocAverage[] {
  const blocs = blocDatabase[bachelor];
  if (!blocs || Object.keys(blocs).length === 0) return [];

  // Flatten all courses across all semesters once.
  const allCourses = entries.flatMap((e) => e.courses);

  const result: BlocAverage[] = [];

  for (const [blocName, courseNames] of Object.entries(blocs)) {
    // Enabled courses in this bloc that the user has added.
    const activeCourses = allCourses.filter((c) => !c.disabled && courseNames.includes(c.name));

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
      average: totalCredits > 0 ? parseFloat((weightedSum / totalCredits).toFixed(3)) : null,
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
    entries
      .flatMap((e) => e.courses)
      .filter((c) => !c.disabled)
      .map((c) => [c.name, c]),
  );

  // Which semester (BA1-BA6) each course of this bachelor is offered in --
  // covers mandatory and elective courses alike. Used below to tell whether
  // a group's elective pool is "available" yet, without requiring the user
  // to have already picked one of its courses.
  // A course can be offered in several semesters (an elective open in BA5
  // and BA6), so keep every one, not just the last.
  const semestersOfCourse = new Map<string, Set<string>>();
  for (const [semester, courses] of Object.entries(bachelorDatabase[bachelor] ?? {})) {
    for (const course of courses) {
      const semesters = semestersOfCourse.get(course.name) ?? new Set<string>();
      semesters.add(semester);
      semestersOfCourse.set(course.name, semesters);
    }
  }
  const addedSemesters = new Set(
    entries.filter((e) => e.bachelor === bachelor).map((e) => e.semester),
  );

  return requirements.map((req): RequirementStatus => {
    if (req.kind === 'block') {
      const missingCourses = req.courses.filter((name) => !byName.has(name));

      let weightedSum = 0;
      let totalCredits = 0;
      for (const name of req.courses) {
        const course = byName.get(name);
        if (course) {
          weightedSum += course.grade * course.credits;
          totalCredits += course.credits;
        }
      }
      const average = totalCredits > 0 ? parseFloat((weightedSum / totalCredits).toFixed(3)) : null;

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
      .map((name) => byName.get(name))
      .filter((course): course is CourseWithGrade => !!course && course.grade >= 4)
      .map((course) => ({ name: course.name, credits: course.credits }));
    const earnedCredits = passedCourses.reduce((sum, c) => sum + c.credits, 0);

    return {
      kind: 'group',
      name: req.name,
      passed: earnedCredits >= req.requiredCredits,
      earnedCredits,
      requiredCredits: req.requiredCredits,
      passedCourses,
      hasAvailableSemester: req.courses.some((name) =>
        [...(semestersOfCourse.get(name) ?? [])].some((semester) => addedSemesters.has(semester)),
      ),
    };
  });
}
