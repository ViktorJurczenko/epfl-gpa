// The edits a student can make to their semesters: add or remove one, set a
// grade, turn a course off, add or remove a course. Pure functions that take
// the entries and return new ones. They never change their input, because a
// scenario duplicated from the main calculation shares its arrays. Calculator
// and SemesterCard call them and store the result.
//
// A course is found by its name within one semester, where it appears only once.
import type { Course, Program } from './program';
import type { CourseWithGrade, SemesterEntry } from './types';

const DEFAULT_GRADE = 4.0;

function isEntryOf(entry: SemesterEntry, bachelor: string, semester: string): boolean {
  return entry.bachelor === bachelor && entry.semester === semester;
}

function withDefaultGrade(course: Course): CourseWithGrade {
  return { ...course, grade: DEFAULT_GRADE, disabled: false };
}

/** The courses the study plan requires in this semester. */
function mandatoryCourses(program: Program, semester: string): Course[] {
  return (program.courses[semester] ?? []).filter((course) => !course.optional);
}

/** Keeps each course once: two semesters can offer the same one. */
function uniqueByName(courses: Course[]): Course[] {
  return Array.from(new Map(courses.map((course) => [course.name, course])).values());
}

/** Replaces the course list of one semester and leaves the other semesters as they are. */
function updateCourses(
  entries: SemesterEntry[],
  bachelor: string,
  semester: string,
  update: (courses: CourseWithGrade[]) => CourseWithGrade[],
): SemesterEntry[] {
  return entries.map((entry) =>
    isEntryOf(entry, bachelor, semester) ? { ...entry, courses: update(entry.courses) } : entry,
  );
}

/** The names of all courses added in this program, whatever the semester. */
function addedCourseNames(entries: SemesterEntry[], bachelor: string): Set<string> {
  return new Set(
    entries
      .filter((entry) => entry.bachelor === bachelor)
      .flatMap((entry) => entry.courses.map((course) => course.name)),
  );
}

/**
 * Adds a semester with its mandatory courses, each graded 4.00. Electives are
 * left for the student to pick. A mandatory course the student already picked in
 * another semester stays there with its grade and is not added a second time,
 * since its credits would count twice. A semester already added is not reloaded,
 * since that would reset its grades.
 */
export function addSemester(
  entries: SemesterEntry[],
  program: Program,
  semester: string,
): SemesterEntry[] {
  if (entries.some((entry) => isEntryOf(entry, program.name, semester))) return entries;

  // Only picked courses (`optional`) are skipped. The study plan can require the
  // same course in two semesters, like the Mathematics project in BA5 and BA6.
  const pickedNames = new Set(
    entries
      .filter((entry) => entry.bachelor === program.name)
      .flatMap((entry) => entry.courses.filter((course) => course.optional))
      .map((course) => course.name),
  );
  const courses = mandatoryCourses(program, semester)
    .filter((course) => !pickedNames.has(course.name))
    .map(withDefaultGrade);
  return [...entries, { bachelor: program.name, semester, courses }];
}

/** Removes a semester with all its courses and grades. */
export function removeSemester(
  entries: SemesterEntry[],
  bachelor: string,
  semester: string,
): SemesterEntry[] {
  return entries.filter((entry) => !isEntryOf(entry, bachelor, semester));
}

/** Sets the grade of one course. The grade is stored as given: the field checks its range. */
export function setCourseGrade(
  entries: SemesterEntry[],
  bachelor: string,
  semester: string,
  courseName: string,
  grade: number,
): SemesterEntry[] {
  return updateCourses(entries, bachelor, semester, (courses) =>
    courses.map((course) => (course.name === courseName ? { ...course, grade } : course)),
  );
}

/** Leaves a course out of the averages and credits, or counts it again. */
export function toggleCourse(
  entries: SemesterEntry[],
  bachelor: string,
  semester: string,
  courseName: string,
): SemesterEntry[] {
  return updateCourses(entries, bachelor, semester, (courses) =>
    courses.map((course) =>
      course.name === courseName ? { ...course, disabled: !course.disabled } : course,
    ),
  );
}

/**
 * Adds a course from the search to a semester, graded 4.00. Nothing changes if
 * the program already has the course in any semester, since its credits would
 * count twice.
 */
export function addCourse(
  entries: SemesterEntry[],
  program: Program,
  semester: string,
  course: Course,
): SemesterEntry[] {
  if (addedCourseNames(entries, program.name).has(course.name)) return entries;

  // A course that is mandatory in this semester comes back as if it had been
  // loaded with it. Any other is the student's choice, so it is marked optional
  // and can be removed, even if it is mandatory in its own semester.
  const ownMandatory = mandatoryCourses(program, semester).find((own) => own.name === course.name);
  const added = ownMandatory
    ? withDefaultGrade(ownMandatory)
    : { ...withDefaultGrade(course), optional: true };
  return updateCourses(entries, program.name, semester, (courses) => [...courses, added]);
}

/** Removes a course from a semester. The semester stays, even without courses. */
export function removeCourse(
  entries: SemesterEntry[],
  bachelor: string,
  semester: string,
  courseName: string,
): SemesterEntry[] {
  return updateCourses(entries, bachelor, semester, (courses) =>
    courses.filter((course) => course.name !== courseName),
  );
}

/**
 * The electives of a semester: its own, plus all the courses of the earlier
 * semester it looks back to (`electiveLookback`), mandatory ones included, since
 * a student can take or retake them.
 */
export function getElectives(program: Program, semester: string): Course[] {
  const ownElectives = (program.courses[semester] ?? []).filter((course) => course.optional);
  const lookbackSemester = program.structure.electiveLookback[semester];
  const lookbackCourses = lookbackSemester ? (program.courses[lookbackSemester] ?? []) : [];

  return uniqueByName([...ownElectives, ...lookbackCourses]);
}

/**
 * What a semester's search offers: its electives, and its own mandatory courses
 * that `addSemester` skipped, minus every course already added in the program.
 */
export function getAvailableCourses(
  entries: SemesterEntry[],
  program: Program,
  semester: string,
): Course[] {
  const addedNames = addedCourseNames(entries, program.name);
  return uniqueByName([
    ...mandatoryCourses(program, semester),
    ...getElectives(program, semester),
  ]).filter((course) => !addedNames.has(course.name));
}
