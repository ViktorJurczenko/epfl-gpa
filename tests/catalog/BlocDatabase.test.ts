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

  it.each([
    ['2025-26', 'Bloc 1 (Propédeutique)'],
    ['2026-27', 'Bloc 3 (Propédeutique)'],
    ['2019-20', null],
  ])('follows the study year: %s gives %s', (year, bloc) => {
    const course = 'Advanced information, computation, communication I';
    expect(getBlocForCourse('Computer Science', course, year)).toBe(bloc);
  });
});
