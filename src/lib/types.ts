/**
 * Shared domain types for course/semester data.
 *
 * Pulled out of App.tsx so Calculator.tsx, gradeMath.ts, and scenarios.ts
 * can all depend on the same types without creating circular imports.
 */

/**
 * A course as it appears in the grade calculator: the static BachelorDatabase
 * fields (name, credits, optional) plus the user's live grade and on/off state.
 */
export interface CourseWithGrade {
  name: string;
  credits: number;
  grade: number;
  /** When true, this course is excluded from all average calculations. */
  disabled: boolean;
  optional?: boolean;
}

/**
 * One row in the grade calculator: a Bachelor program + semester label (e.g.
 * "BA3") + the courses the user has added to that semester.
 */
export interface SemesterEntry {
  bachelor: string;
  semester: string;
  courses: CourseWithGrade[];
}
