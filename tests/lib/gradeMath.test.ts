import { describe, expect, it } from 'vitest';
import { computeAverageForCourses } from '../../src/lib/gradeMath';
import type { CourseWithGrade } from '../../src/lib/types';

function course(grade: number, credits: number, disabled = false): CourseWithGrade {
  return { name: `Course ${grade}/${credits}`, credits, grade, disabled };
}

describe('computeAverageForCourses', () => {
  it('weights each grade by its credits', () => {
    // (5.00 * 6 + 4.00 * 4) / (6 + 4) = 46 / 10
    expect(computeAverageForCourses([course(5, 6), course(4, 4)])).toBe(4.6);
  });

  it('leaves disabled courses out of the average', () => {
    // The disabled 1.00 would pull the average down to 2.3 if it counted.
    expect(
      computeAverageForCourses([course(5, 6), course(4, 4), course(1, 10, true)]),
    ).toBe(4.6);
  });

  it('returns null when no course counts', () => {
    expect(computeAverageForCourses([])).toBeNull();
    expect(computeAverageForCourses([course(5, 6, true)])).toBeNull();
  });

  it('rounds to 3 decimals', () => {
    // (5.00 * 1 + 4.00 * 2) / 3 = 13 / 3 = 4.3333...
    expect(computeAverageForCourses([course(5, 1), course(4, 2)])).toBe(4.333);
    // (4.00 + 4.00 + 5.25) / 3 = 13.25 / 3 = 4.41666...
    expect(computeAverageForCourses([course(4, 1), course(4, 1), course(5.25, 1)])).toBe(4.417);
  });
});
