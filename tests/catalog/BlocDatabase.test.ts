import { describe, expect, it } from 'vitest';
import { formatBlocChip, getBlocForCourse } from '../../src/catalog/BlocDatabase';

describe('getBlocForCourse', () => {
  it.each([
    ['Computer Science', 'Algorithms I', 'Block A'],
    ['Computer Science', 'Analysis I', 'Propedeutics Block 1'],
    // In no bloc of the study plan.
    ['Computer Science', 'Internet analytics', null],
    // In a bloc, but of another program.
    ['Computer Science', 'Stereotomy', null],
    ['Unknown', 'Analysis I', null],
  ])('in %s, gives for "%s" %s', (program, course, bloc) => {
    expect(getBlocForCourse(program, course)).toBe(bloc);
  });
});

describe('formatBlocChip', () => {
  it.each([
    ['Propedeutics Block 1', 'Bloc 1'],
    ['Block A', 'Bloc A'],
  ])('shows "%s" as "%s"', (bloc, chip) => {
    expect(formatBlocChip(bloc)).toBe(chip);
  });
});
