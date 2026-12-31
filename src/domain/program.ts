/**
 * What the grade rules need to know about a Bachelor program. The rules in
 * gradeMath.ts take a Program as an argument instead of importing the catalog,
 * so they can be tested with a small made-up program and don't depend on how
 * the catalog is stored. src/catalog/programs.ts builds the real ones.
 */

/** A course as listed in a study plan, before any grade. */
export interface Course {
  name: string;
  credits: number;
  /** Electives are offered in the semester's search instead of being added with it. */
  optional?: boolean;
}

/** Passed when every course is added and enabled, with a weighted average that
 * rounds to 4.00 or more (from 3.995). */
export interface BlockRequirement {
  kind: 'block';
  name: string;
  courses: string[];
  /** When true, each course validates its own credits from 4.00 on, without
   * waiting for the block. The block's own status still needs every course.
   * Used for "SHS & MGT transversal", spread over BA3-BA6: its credits would
   * otherwise count only in the last semester. */
  individualCreditValidation?: boolean;
}

/** Passed when the courses individually graded >= 4.00 add up to `requiredCredits`. */
export interface GroupRequirement {
  kind: 'group';
  name: string;
  courses: string[];
  requiredCredits: number;
}

export type Requirement = BlockRequirement | GroupRequirement;

/** How a Bachelor is laid out in time, the same for every EPFL program today. */
export interface BachelorStructure {
  /** Every semester, in order. */
  semesters: string[];
  /** Semesters whose credits count toward the propedeutic cycle, the others
   * counting toward the Bachelor cycle. */
  propedeuticSemesters: string[];
  /** Credits to validate in each cycle. */
  requiredCredits: { propedeutic: number; bachelorCycle: number };
  /** Later semester -> earlier one whose courses it also offers. */
  electiveLookback: Record<string, string>;
}

export interface Program {
  name: string;
  structure: BachelorStructure;
  /** Semester -> courses offered in it. */
  courses: Record<string, Course[]>;
  /** Bloc name -> course names, in display order. */
  blocs: Record<string, string[]>;
  requirements: Requirement[];
}
