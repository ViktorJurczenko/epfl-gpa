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
});
