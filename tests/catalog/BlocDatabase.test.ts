import { describe, expect, it } from 'vitest';
import { getBlocForCourse } from '../../src/catalog/BlocDatabase';

describe('getBlocForCourse', () => {
  it.each([
    ['Computer Science', 'Algorithms I', 'Bloc A'],
    ['Computer Science', 'Analysis I', 'Bloc 1 (Propédeutique)'],
    // In no bloc of the study plan.
    ['Computer Science', 'Internet analytics', null],
    // In a bloc, but of another program.
    ['Computer Science', 'Stereotomy', null],
    ['Unknown', 'Analysis I', null],
  ])('in %s, gives for "%s" %s', (program, course, bloc) => {
    expect(getBlocForCourse(program, course)).toBe(bloc);
  });
});
