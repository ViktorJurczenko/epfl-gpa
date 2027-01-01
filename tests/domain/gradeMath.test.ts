import { describe, expect, it } from 'vitest';
import {
  computeAverageForCourses,
  computeBlocAverages,
  computeCycleCredits,
  computeRequirementStatuses,
} from '../../src/domain/gradeMath';
import type { BachelorStructure, Program } from '../../src/domain/program';
import type { CourseWithGrade, SemesterEntry } from '../../src/domain/types';
import type { BlockRequirementStatus, GroupRequirementStatus } from '../../src/domain/gradeMath';

// A small made-up program, so these tests pin the rules and keep passing when
// the catalog data changes. TEST has one ordinary block (Analysis 6 + Physics
// 4 credits), an SHS-style block whose courses validate on their own, and an
// 8-credit group. EMPTY has a semester but no blocs and no requirements, like
// Mathematics today.
const STRUCTURE: BachelorStructure = {
  semesters: ['BA1', 'BA2', 'BA3', 'BA4', 'BA5', 'BA6'],
  propedeuticSemesters: ['BA1', 'BA2'],
  requiredCredits: { propedeutic: 60, bachelorCycle: 120 },
  electiveLookback: {},
};
const TEST: Program = {
  name: 'Test',
  structure: STRUCTURE,
  courses: {
    BA1: [
      { name: 'Analysis', credits: 6 },
      { name: 'Physics', credits: 4 },
    ],
    BA3: [
      { name: 'Algorithms', credits: 6 },
      { name: 'SHS 3', credits: 2 },
      { name: 'Elective A', credits: 4, optional: true },
    ],
    BA4: [
      { name: 'SHS 4', credits: 2 },
      { name: 'Elective B', credits: 4, optional: true },
    ],
    BA5: [{ name: 'Elective C', credits: 3, optional: true }],
    // Offered again in BA6, like the electives open in both semesters of a year.
    BA6: [{ name: 'Elective C', credits: 3, optional: true }],
  },
  blocs: {
    'Bloc X': ['Analysis', 'Physics'],
    'Bloc Y': ['Algorithms', 'Elective C'],
    'Bloc Z': ['Not added'],
  },
  requirements: [
    { kind: 'block', name: 'Block P', courses: ['Analysis', 'Physics'] },
    {
      kind: 'block',
      name: 'SHS',
      courses: ['SHS 3', 'SHS 4'],
      individualCreditValidation: true,
    },
    {
      kind: 'group',
      name: 'Group G',
      courses: ['Elective A', 'Elective B', 'Elective C'],
      requiredCredits: 8,
    },
  ],
};
const EMPTY: Program = {
  name: 'Empty',
  structure: STRUCTURE,
  courses: { BA1: [{ name: 'Algebra', credits: 6 }] },
  blocs: {},
  requirements: [],
};

function course(grade: number, credits: number, disabled = false): CourseWithGrade {
  return { name: `Course ${grade}/${credits}`, credits, grade, disabled };
}

const CREDITS: Record<string, number> = {
  Analysis: 6,
  Physics: 4,
  Algorithms: 6,
  'SHS 3': 2,
  'SHS 4': 2,
  'Elective A': 4,
  'Elective B': 4,
  'Elective C': 3,
  Algebra: 6,
};

/** A catalog course of the fake program, with its catalog credits. */
function named(name: string, grade: number, disabled = false): CourseWithGrade {
  return { name, credits: CREDITS[name], grade, disabled };
}

function semester(name: string, courses: CourseWithGrade[], bachelor = 'Test'): SemesterEntry {
  return { bachelor, semester: name, courses };
}

describe('computeAverageForCourses', () => {
  it('weights each grade by its credits', () => {
    // (5.00 * 6 + 4.00 * 4) / (6 + 4) = 46 / 10
    expect(computeAverageForCourses([course(5, 6), course(4, 4)])).toBe(4.6);
  });

  it('leaves disabled courses out of the average', () => {
    // The disabled 1.00 would pull the average down to 2.3 if it counted.
    expect(computeAverageForCourses([course(5, 6), course(4, 4), course(1, 10, true)])).toBe(4.6);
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

  it('returns the grade itself for a single course, at both ends of the scale', () => {
    expect(computeAverageForCourses([course(1, 3)])).toBe(1);
    expect(computeAverageForCourses([course(6, 3)])).toBe(6);
  });
});

describe('computeCycleCredits', () => {
  it('validates nothing without semesters', () => {
    expect(computeCycleCredits(TEST, [])).toEqual({
      propedeuticEarned: 0,
      bachelorCycleEarned: 0,
    });
  });

  it('validates a whole block passed by compensation', () => {
    // Block P: (3.50 * 6 + 5.00 * 4) / 10 = 41 / 10 = 4.1 >= 4.00, so
    // Analysis counts despite its 3.50: 6 + 4 = 10 propedeutic credits.
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 5)])];
    expect(computeCycleCredits(TEST, entries).propedeuticEarned).toBe(10);
  });

  it('passes a block whose average is exactly 4.00', () => {
    // (3.50 * 6 + 4.75 * 4) / 10 = (21 + 19) / 10 = 4.00
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 4.75)])];
    expect(computeCycleCredits(TEST, entries).propedeuticEarned).toBe(10);
  });

  it('passes a block whose courses sit in different semesters', () => {
    // (3.50 * 6 + 5.00 * 4) / 10 = 4.1, with one course in BA1 and one in BA2:
    // 6 + 4 = 10 propedeutic credits.
    const entries = [
      semester('BA1', [named('Analysis', 3.5)]),
      semester('BA2', [named('Physics', 5)]),
    ];
    expect(computeCycleCredits(TEST, entries).propedeuticEarned).toBe(10);
  });

  it('validates no course of a block failed on its average', () => {
    // (3.50 * 6 + 4.50 * 4) / 10 = (21 + 18) / 10 = 3.9 < 4.00: Physics'
    // 4.50 does not validate its own 4 credits.
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 4.5)])];
    expect(computeCycleCredits(TEST, entries).propedeuticEarned).toBe(0);
  });

  it.each([
    ['absent', [named('Physics', 6)]],
    ['disabled', [named('Analysis', 6, true), named('Physics', 6)]],
  ])('validates no credits of a block with a course %s', (_label, courses) => {
    expect(computeCycleCredits(TEST, [semester('BA1', courses)]).propedeuticEarned).toBe(0);
  });

  it.each([
    [4, 6],
    [3.99, 0],
    [3.75, 0],
  ])('validates a course outside every block on its own grade (%d gives %d)', (grade, earned) => {
    const entries = [semester('BA3', [named('Algorithms', grade)])];
    expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(earned);
  });

  it('counts a course toward the cycle of the semester it sits in', () => {
    // The same 6-credit course in BA2 is propedeutic, in BA3 Bachelor cycle.
    expect(computeCycleCredits(TEST, [semester('BA2', [named('Algorithms', 5)])])).toEqual({
      propedeuticEarned: 6,
      bachelorCycleEarned: 0,
    });
    expect(computeCycleCredits(TEST, [semester('BA3', [named('Algorithms', 5)])])).toEqual({
      propedeuticEarned: 0,
      bachelorCycleEarned: 6,
    });
  });

  it('leaves a disabled course out even when its grade passes', () => {
    const entries = [semester('BA3', [named('Algorithms', 6, true)])];
    expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(0);
  });

  it.each([
    [4, 2],
    [3.75, 0],
  ])(
    'validates an SHS course on its own while its block is incomplete (%d gives %d)',
    (grade, earned) => {
      // SHS 4 is not added, so the SHS block is incomplete.
      const entries = [semester('BA3', [named('SHS 3', grade)])];
      expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(earned);
    },
  );

  it('does not compensate between SHS courses, even once their block has passed', () => {
    // (5.00 * 2 + 3.00 * 2) / 4 = 16 / 4 = 4.00: the block passes, but SHS 4's
    // 3.00 still validates nothing, so only SHS 3's 2 credits count.
    const entries = [semester('BA3', [named('SHS 3', 5)]), semester('BA4', [named('SHS 4', 3)])];
    expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(2);
  });

  it('validates courses individually for a program without requirements', () => {
    const entries = [semester('BA1', [named('Algebra', 4)], 'Empty')];
    expect(computeCycleCredits(EMPTY, entries).propedeuticEarned).toBe(6);
  });

  it('sums the credits of every validated course across semesters', () => {
    // BA1: Block P passed (4.6) -> 10. BA3: Algorithms 6 + SHS 3 2 + Elective
    // A 4 (all >= 4.00) -> 12. BA4: Elective B 3.75 fails -> 0.
    const entries = [
      semester('BA1', [named('Analysis', 5), named('Physics', 4)]),
      semester('BA3', [named('Algorithms', 4.5), named('SHS 3', 5), named('Elective A', 4)]),
      semester('BA4', [named('Elective B', 3.75)]),
    ];
    expect(computeCycleCredits(TEST, entries)).toEqual({
      propedeuticEarned: 10,
      bachelorCycleEarned: 12,
    });
  });

  it('does not change its input', () => {
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 5)])];
    const before = structuredClone(entries);
    computeCycleCredits(TEST, entries);
    expect(entries).toEqual(before);
  });
});

describe('computeBlocAverages', () => {
  it('averages each bloc with an added course, in catalog order, skipping the others', () => {
    // Bloc X: (5.00 * 6 + 4.00 * 4) / 10 = 4.6. Bloc Y: Algorithms alone.
    // (Elective C, its other course, is not added.) Bloc Z has no added
    // course, so it is left out.
    const entries = [
      semester('BA1', [named('Analysis', 5), named('Physics', 4)]),
      semester('BA3', [named('Algorithms', 4.25)]),
    ];
    expect(computeBlocAverages(TEST, entries)).toEqual([
      { blocName: 'Bloc X', average: 4.6, totalCredits: 10 },
      { blocName: 'Bloc Y', average: 4.25, totalCredits: 6 },
    ]);
  });

  it('leaves disabled courses out of the average and the credits', () => {
    const entries = [semester('BA1', [named('Analysis', 1, true), named('Physics', 4)])];
    expect(computeBlocAverages(TEST, entries)).toEqual([
      { blocName: 'Bloc X', average: 4, totalCredits: 4 },
    ]);
  });

  it('rounds the average to 3 decimals', () => {
    // Bloc Y: (5.00 * 6 + 4.00 * 3) / 9 = 42 / 9 = 4.6666...
    const entries = [
      semester('BA3', [named('Algorithms', 5)]),
      semester('BA5', [named('Elective C', 4)]),
    ];
    expect(computeBlocAverages(TEST, entries)).toEqual([
      { blocName: 'Bloc Y', average: 4.667, totalCredits: 9 },
    ]);
  });

  it('returns no blocs for a program without blocs', () => {
    const entries = [semester('BA1', [named('Algebra', 5)], 'Empty')];
    expect(computeBlocAverages(EMPTY, entries)).toEqual([]);
  });
});

describe('computeRequirementStatuses', () => {
  function block(statuses: ReturnType<typeof computeRequirementStatuses>, name: string) {
    return statuses.find((s) => s.name === name) as BlockRequirementStatus;
  }
  function group(statuses: ReturnType<typeof computeRequirementStatuses>) {
    return statuses.find((s) => s.name === 'Group G') as GroupRequirementStatus;
  }

  it('passes a complete block at an average of exactly 4.00', () => {
    // (3.50 * 6 + 4.75 * 4) / 10 = 4.00
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 4.75)])];
    expect(block(computeRequirementStatuses(TEST, entries), 'Block P')).toEqual({
      kind: 'block',
      name: 'Block P',
      passed: true,
      average: 4,
      totalCredits: 10,
      missingCourses: [],
    });
  });

  it('fails a complete block whose average is below 4.00', () => {
    // (3.50 * 6 + 4.50 * 4) / 10 = 3.9
    const entries = [semester('BA1', [named('Analysis', 3.5), named('Physics', 4.5)])];
    const status = block(computeRequirementStatuses(TEST, entries), 'Block P');
    expect(status.average).toBe(3.9);
    expect(status.passed).toBe(false);
  });

  it('fails an incomplete block whatever its average, and names what is missing', () => {
    // Analysis is disabled, so only Physics counts: average 6.00 over 4 credits.
    const entries = [semester('BA1', [named('Analysis', 6, true), named('Physics', 6)])];
    expect(block(computeRequirementStatuses(TEST, entries), 'Block P')).toEqual({
      kind: 'block',
      name: 'Block P',
      passed: false,
      average: 6,
      totalCredits: 4,
      missingCourses: ['Analysis'],
    });
  });

  it('gives a block with no added course a null average', () => {
    const status = block(computeRequirementStatuses(TEST, []), 'Block P');
    expect(status.average).toBeNull();
    expect(status.totalCredits).toBe(0);
  });

  it('still needs every SHS course for the SHS block itself to pass', () => {
    // SHS 3 validates its credits on its own, but the block lacks SHS 4.
    const entries = [semester('BA3', [named('SHS 3', 6)])];
    const status = block(computeRequirementStatuses(TEST, entries), 'SHS');
    expect(status.passed).toBe(false);
    expect(status.missingCourses).toEqual(['SHS 4']);
  });

  it.each([
    // Elective A alone: 4 < 8.
    ['below', [named('Elective A', 5)], [], 4, false],
    // A + B: 4 + 4 = 8, exactly the target.
    ['at', [named('Elective A', 4)], [named('Elective B', 4)], 8, true],
    // A + B + C: 4 + 4 + 3 = 11 > 8.
    ['above', [named('Elective A', 5)], [named('Elective B', 6), named('Elective C', 4)], 11, true],
  ])('passes a group only from its target on (%s)', (_label, ba3, ba4, earned, passed) => {
    const entries = [semester('BA3', ba3), semester('BA4', ba4)];
    const status = group(computeRequirementStatuses(TEST, entries));
    expect(status.earnedCredits).toBe(earned);
    expect(status.passed).toBe(passed);
  });

  it('counts no group course below 4.00, with no compensation', () => {
    // B at 3.75 would make 8 credits, and A's 6.00 would lift a (4 * 6 + 4 *
    // 3.75) / 8 = 4.875 average, but groups do not average.
    const entries = [
      semester('BA3', [named('Elective A', 6)]),
      semester('BA4', [named('Elective B', 3.75)]),
    ];
    const status = group(computeRequirementStatuses(TEST, entries));
    expect(status.passedCourses).toEqual([{ name: 'Elective A', credits: 4 }]);
    expect(status.earnedCredits).toBe(4);
    expect(status.passed).toBe(false);
  });

  it('marks a group available once a semester offering one of its courses is added', () => {
    // BA1 offers no elective of the group; BA5 offers Elective C, even empty.
    const withoutPool = computeRequirementStatuses(TEST, [semester('BA1', [])]);
    expect(group(withoutPool).hasAvailableSemester).toBe(false);
    const withPool = computeRequirementStatuses(TEST, [semester('BA1', []), semester('BA5', [])]);
    expect(group(withPool).hasAvailableSemester).toBe(true);
  });

  it.each(['BA5', 'BA6'])(
    'marks a group available from any semester offering its course (%s)',
    (offered) => {
      // Elective C is offered in BA5 and BA6. Only the last semester of a
      // course used to be remembered, so adding BA5 alone hid the group.
      const statuses = computeRequirementStatuses(TEST, [semester(offered, [])]);
      expect(group(statuses).hasAvailableSemester).toBe(true);
    },
  );

  it('returns the requirements in catalog order', () => {
    expect(computeRequirementStatuses(TEST, []).map((s) => s.name)).toEqual([
      'Block P',
      'SHS',
      'Group G',
    ]);
  });

  it('returns no requirements for a program without requirements', () => {
    expect(computeRequirementStatuses(EMPTY, [semester('BA1', [], 'Empty')])).toEqual([]);
  });
});

describe('the pass line of a block average', () => {
  // A program with a single block, made of one course per [grade, credits] pair.
  function blockResult(courses: [grade: number, credits: number][]) {
    const added = courses.map(([grade, credits], index) => ({
      ...course(grade, credits),
      name: `Course ${index}`,
    }));
    const program: Program = {
      ...EMPTY,
      requirements: [{ kind: 'block', name: 'Block', courses: added.map((c) => c.name) }],
    };
    const entries = [semester('BA1', added, 'Empty')];
    const [status] = computeRequirementStatuses(program, entries) as BlockRequirementStatus[];
    return {
      average: status.average,
      passed: status.passed,
      credits: computeCycleCredits(program, entries).propedeuticEarned,
    };
  }

  // EPFL rounds averages to the hundredth, so a block passes from 3.995 on. The
  // checkmark used to compare the average rounded to 3 decimals with 4, and the
  // credits the exact one, so a block could show as passed without its credits.
  it('passes a block at exactly 3.995, which is still shown as 3.995', () => {
    // (3.97 * 2 + 4.00 * 10) / 12 = 47.94 / 12 = 3.995. Divided as decimals,
    // the same grades give 3.9949999999999997.
    const courses: [number, number][] = [
      [3.97, 2],
      [4, 3],
      [4, 7],
    ];
    expect(blockResult(courses)).toEqual({ average: 3.995, passed: true, credits: 12 });
  });

  it('fails a block at 3.994', () => {
    // (3.99 * 3 + 4.00 * 2) / 5 = 19.97 / 5 = 3.994, rounded to 3.99
    const courses: [number, number][] = [
      [3.99, 3],
      [4, 2],
    ];
    expect(blockResult(courses)).toEqual({ average: 3.994, passed: false, credits: 0 });
  });

  it('rounds the exact average, not the one shown', () => {
    // (3.99 * 7 + 4.00 * 6) / 13 = 51.93 / 13 = 3.99461... It is shown as
    // 3.995 but rounds to 3.99, so rounding twice would wrongly pass it.
    const courses: [number, number][] = [
      [3.99, 7],
      [4, 6],
    ];
    expect(blockResult(courses)).toEqual({ average: 3.995, passed: false, credits: 0 });
  });

  it('validates the credits at exactly 4.00, whatever the grades', () => {
    // (3.98 * 2 + 4.01 * 4) / 6 = (7.96 + 16.04) / 6 = 4.00
    const simple: [number, number][] = [
      [3.98, 2],
      [4.01, 4],
    ];
    expect(blockResult(simple)).toEqual({ average: 4, passed: true, credits: 6 });
    // (3.94 * 2 + 4.02 * 6) / 8 = (7.88 + 24.12) / 8 = 4.00. Divided as
    // decimals, the same grades give 3.9999999999999996.
    const inexact: [number, number][] = [
      [3.94, 2],
      [4.02, 6],
    ];
    expect(blockResult(inexact)).toEqual({ average: 4, passed: true, credits: 8 });
  });

  it('does not pass a block whose courses have no credits, so no average', () => {
    expect(blockResult([[5, 0]])).toEqual({ average: null, passed: false, credits: 0 });
  });

  it('rounds the average of the SHS block, not the grades of its courses', () => {
    // (3.99 * 2 + 4.00 * 2) / 4 = 3.995: the block passes. SHS 3's own 3.99
    // still validates nothing, so only SHS 4's 2 credits count.
    const entries = [semester('BA3', [named('SHS 3', 3.99)]), semester('BA4', [named('SHS 4', 4)])];
    const shs = computeRequirementStatuses(TEST, entries).find((s) => s.name === 'SHS');
    expect(shs).toMatchObject({ average: 3.995, passed: true });
    expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(2);
  });
});

describe('entries of another program', () => {
  // Both programs have an "Analysis". Lookups by name alone would let the
  // other program's grade complete or replace this one's.
  const other = semester('BA1', [named('Analysis', 6)], 'Other');
  const own = semester('BA1', [named('Physics', 5)]);

  it('validates none of their credits', () => {
    expect(computeCycleCredits(TEST, [own, other]).propedeuticEarned).toBe(0);
  });

  it('leaves them out of the bloc averages', () => {
    expect(computeBlocAverages(TEST, [own, other])).toEqual([
      { blocName: 'Bloc X', average: 5, totalCredits: 4 },
    ]);
  });

  it('does not complete a block with their courses', () => {
    const [blockP] = computeRequirementStatuses(TEST, [own, other]);
    expect(blockP).toMatchObject({ passed: false, average: 5, missingCourses: ['Analysis'] });
  });
});
