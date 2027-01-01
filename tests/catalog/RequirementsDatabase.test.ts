import { describe, expect, it } from 'vitest';
import { getGroupForCourse } from '../../src/catalog/RequirementsDatabase';

describe('getGroupForCourse', () => {
  it.each([
    ['Computer Science', 'Quantum mechanics for non-physicists', 'Physics/Bio'],
    // In a requirement, but a block and not a group.
    ['Computer Science', 'Algorithms I', null],
    // The same course, in a program that doesn't have this group.
    ['Communication Systems', 'Quantum mechanics for non-physicists', null],
    ['Unknown', 'Analysis I', null],
  ])('in %s, gives for "%s" %s', (program, course, group) => {
    expect(getGroupForCourse(program, course)).toBe(group);
  });

  it.each([
    ['2025-26', 'Physics/Bio'],
    // The same course, in a year without modeled requirements.
    ['2026-27', null],
  ])('follows the study year: %s gives %s', (year, group) => {
    const course = 'Quantum mechanics for non-physicists';
    expect(getGroupForCourse('Computer Science', course, year)).toBe(group);
  });
});
