import { describe, expect, it } from 'vitest';
import { gradeTier, gradeTierBadgeClass, gradeTierTextClass } from '../../src/domain/gradeTier';

describe('gradeTier', () => {
  it.each([
    [1, 'critical'],
    [2.75, 'critical'],
    [3, 'danger'],
    [3.75, 'danger'],
    // The pass line: 4.00 passes, so it is not a fail colour.
    [4, 'plain'],
    [4.75, 'plain'],
    [5, 'success'],
    [5.75, 'success'],
    [6, 'primary'],
    // An average rounds to the hundredth: 3.995 to 4.00, 3.994 to 3.99.
    [2.994, 'critical'],
    [2.995, 'danger'],
    [3.994, 'danger'],
    [3.995, 'plain'],
    [4.994, 'plain'],
    [4.995, 'success'],
    [5.994, 'success'],
    [5.995, 'primary'],
    // The highest failing course grade is still a fail.
    [3.99, 'danger'],
  ])('puts %d in the %s tier', (grade, tier) => {
    expect(gradeTier(grade)).toBe(tier);
  });
});

describe('gradeTierTextClass', () => {
  it.each([
    [2, 'text-danger-emphasis'],
    [3.5, 'text-danger'],
    [4.5, ''],
    [5.5, 'text-success'],
    [6, 'text-primary'],
  ])('colours the text of %d with "%s"', (grade, className) => {
    expect(gradeTierTextClass(grade)).toBe(className);
  });
});

describe('gradeTierBadgeClass', () => {
  it.each([
    [2, 'text-bg-critical'],
    [3.5, 'text-bg-danger'],
    [4.5, 'text-bg-secondary'],
    [5.5, 'text-bg-success'],
    [6, 'text-bg-primary'],
  ])('gives the badge of %d the class %s', (grade, className) => {
    expect(gradeTierBadgeClass(grade)).toBe(className);
  });
});
