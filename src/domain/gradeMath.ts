import type { CourseWithGrade, SemesterEntry } from './types';
import type { BlockRequirement, Program } from './program';

/** The entries of this program only, so that two programs sharing a course name never mix. */
function entriesOf(program: Program, entries: SemesterEntry[]): SemesterEntry[] {
  return entries.filter((entry) => entry.bachelor === program.name);
}

/** The enabled courses of these entries, by name. */
function enabledCoursesByName(entries: SemesterEntry[]): Map<string, CourseWithGrade> {
  return new Map(
    entries
      .flatMap((entry) => entry.courses)
      .filter((course) => !course.disabled)
      .map((course) => [course.name, course]),
  );
}

/** Credit-weighted average, not rounded. Null when there are no credits. */
function weightedAverage(courses: CourseWithGrade[]): number | null {
  let weightedSum = 0;
  let totalCredits = 0;
  for (const course of courses) {
    weightedSum += course.grade * course.credits;
    totalCredits += course.credits;
  }
  return totalCredits > 0 ? weightedSum / totalCredits : null;
}

// Shared weighted-average math, used for a single semester's courses, the
// overall average in the main calculator, and each saved scenario's GPA
// badge. Disabled courses are excluded from the average.
export function computeAverageForCourses(courses: CourseWithGrade[]): number | null {
  const average = weightedAverage(courses.filter((course) => !course.disabled));
  return average === null ? null : Number.parseFloat(average.toFixed(3));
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
// the block's weighted average is >= 4.00 once rounded to the hundredth, so
// from 3.995 on; once passed, ALL of its courses'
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
// still requires full completion + a rounded average >= 4.00, unchanged.
export interface CycleCredits {
  propedeuticEarned: number;
  bachelorCycleEarned: number;
}

interface BlockCourseSets {
  /** Every course belonging to at least one block requirement, whether or
   * not that block is currently passed. */
  allBlockCourses: Set<string>;
  /** Subset of the above whose credits validate. */
  validatedBlockCourses: Set<string>;
}

/** The courses of this block that are added and enabled. */
function presentCoursesOf(
  block: BlockRequirement,
  enabledCourses: Map<string, CourseWithGrade>,
): CourseWithGrade[] {
  return block.courses
    .map((name) => enabledCourses.get(name))
    .filter((course) => course !== undefined);
}

function sumCredits(courses: CourseWithGrade[]): number {
  return courses.reduce((sum, course) => sum + course.credits, 0);
}

// A block needs an average of 4.00, and EPFL rounds averages to the hundredth,
// so 3.995 passes (Ordonnance sur le contrôle des études à l'EPFL,
// RS 414.132.2, art. 6 al. 2 and art. 8 al. 5).
const BLOCK_PASS_AVERAGE_IN_THOUSANDTHS = 3995;

/** The block rule: every course present, and an average that rounds to 4.00 or more. */
function isBlockPassed(block: BlockRequirement, presentCourses: CourseWithGrade[]): boolean {
  if (presentCourses.length < block.courses.length) return false;

  // Compared in whole thousandths: with decimals, an average of exactly 4.00
  // can come out as 3.9999999999999996.
  const totalCredits = sumCredits(presentCourses);
  const weightedSum = presentCourses.reduce(
    (sum, course) => sum + Math.round(course.grade * 1000) * course.credits,
    0,
  );
  return totalCredits > 0 && weightedSum >= BLOCK_PASS_AVERAGE_IN_THOUSANDTHS * totalCredits;
}

/** The names of this block's courses whose credits validate. */
function validatedCoursesOfBlock(
  block: BlockRequirement,
  enabledCourses: Map<string, CourseWithGrade>,
): string[] {
  const presentCourses = presentCoursesOf(block, enabledCourses);

  // SHS & MGT transversal: each course validates on its own grade, without
  // waiting for the rest of the block.
  if (block.individualCreditValidation) {
    return presentCourses.filter((course) => course.grade >= 4).map((course) => course.name);
  }

  // Compensation: a passed block validates all its courses, even those below 4.00.
  return isBlockPassed(block, presentCourses) ? block.courses : [];
}

function blockCourseSets(program: Program, entries: SemesterEntry[]): BlockCourseSets {
  const allBlockCourses = new Set<string>();
  const validatedBlockCourses = new Set<string>();
  const enabledCourses = enabledCoursesByName(entries);

  for (const requirement of program.requirements) {
    if (requirement.kind !== 'block') continue;
    requirement.courses.forEach((name) => allBlockCourses.add(name));
    validatedCoursesOfBlock(requirement, enabledCourses).forEach((name) =>
      validatedBlockCourses.add(name),
    );
  }

  return { allBlockCourses, validatedBlockCourses };
}

/** Whether a course's credits count toward its cycle: decided by its block if it
 * has one, otherwise by its own grade. */
function hasValidatedCredits(course: CourseWithGrade, blockCourses: BlockCourseSets): boolean {
  if (course.disabled) return false;
  if (blockCourses.allBlockCourses.has(course.name)) {
    return blockCourses.validatedBlockCourses.has(course.name);
  }
  return course.grade >= 4;
}

/** Credits validated so far in each cycle, by the rules above. */
export function computeCycleCredits(program: Program, entries: SemesterEntry[]): CycleCredits {
  const programEntries = entriesOf(program, entries);
  const blockCourses = blockCourseSets(program, programEntries);
  let propedeuticEarned = 0;
  let bachelorCycleEarned = 0;

  for (const entry of programEntries) {
    const validatedCredits = sumCredits(
      entry.courses.filter((course) => hasValidatedCredits(course, blockCourses)),
    );

    if (program.structure.propedeuticSemesters.includes(entry.semester)) {
      propedeuticEarned += validatedCredits;
    } else {
      bachelorCycleEarned += validatedCredits;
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
 * Compute weighted averages for every bloc of the given program
 * that has at least one course present in the semester entries.
 * Disabled courses are excluded. Returns blocs in catalog order.
 */
export function computeBlocAverages(program: Program, entries: SemesterEntry[]): BlocAverage[] {
  // Flatten all courses across all semesters once.
  const allCourses = entriesOf(program, entries).flatMap((e) => e.courses);

  const result: BlocAverage[] = [];

  for (const [blocName, courseNames] of Object.entries(program.blocs)) {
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
      average: totalCredits > 0 ? Number.parseFloat((weightedSum / totalCredits).toFixed(3)) : null,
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
  /** Weighted average across the block's courses, or null if none are added yet.
   * Kept to 3 decimals so students see how far they are from the rounding: use
   * `passed`, not this value, to know whether the block passes. */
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
 * given program (see RequirementsDatabase.ts). Returns an empty
 * array for programs that don't have any requirements modeled yet.
 *
 * A course counts toward a requirement only if it has been added to the
 * calculator and is not disabled -- disabling a course represents "hasn't
 * been examined/counted", mirroring what disabling already means for the
 * averages elsewhere in the app.
 */
export function computeRequirementStatuses(
  program: Program,
  entries: SemesterEntry[],
): RequirementStatus[] {
  const programEntries = entriesOf(program, entries);
  const byName = enabledCoursesByName(programEntries);

  // Which semester (BA1-BA6) each course of this program is offered in --
  // covers mandatory and elective courses alike. Used below to tell whether
  // a group's elective pool is "available" yet, without requiring the user
  // to have already picked one of its courses.
  // A course can be offered in several semesters (an elective open in BA5
  // and BA6), so keep every one, not just the last.
  const semestersOfCourse = new Map<string, Set<string>>();
  for (const [semester, courses] of Object.entries(program.courses)) {
    for (const course of courses) {
      const semesters = semestersOfCourse.get(course.name) ?? new Set<string>();
      semesters.add(semester);
      semestersOfCourse.set(course.name, semesters);
    }
  }
  const addedSemesters = new Set(programEntries.map((e) => e.semester));

  return program.requirements.map((req): RequirementStatus => {
    if (req.kind === 'block') {
      const presentCourses = presentCoursesOf(req, byName);
      return {
        kind: 'block',
        name: req.name,
        passed: isBlockPassed(req, presentCourses),
        average: computeAverageForCourses(presentCourses),
        totalCredits: sumCredits(presentCourses),
        missingCourses: req.courses.filter((name) => !byName.has(name)),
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
