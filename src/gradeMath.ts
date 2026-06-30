import type { CourseWithGrade } from './types';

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
