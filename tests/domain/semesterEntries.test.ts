import { describe, expect, it } from 'vitest';
import { computeCycleCredits } from '../../src/domain/gradeMath';
import {
  addCourse,
  addSemester,
  getAvailableCourses,
  getElectives,
  removeCourse,
  removeSemester,
  setCourseGrade,
  toggleCourse,
} from '../../src/domain/semesterEntries';
import type { Program } from '../../src/domain/program';
import type { CourseWithGrade, SemesterEntry } from '../../src/domain/types';

// A small made-up program: BA5 also offers the courses of BA3. "Robotics" is an
// elective in both.
const TEST: Program = {
  name: 'Test',
  structure: {
    semesters: ['BA3', 'BA4', 'BA5'],
    propedeuticSemesters: [],
    requiredCredits: { propedeutic: 60, bachelorCycle: 120 },
    electiveLookback: { BA5: 'BA3' },
  },
  courses: {
    BA3: [
      { name: 'Algorithms', credits: 6 },
      { name: 'Signals', credits: 4 },
      { name: 'Robotics', credits: 3, optional: true },
    ],
    BA4: [{ name: 'Statistics', credits: 5 }],
    BA5: [
      { name: 'Project', credits: 8 },
      { name: 'Robotics', credits: 3, optional: true },
      { name: 'Optics', credits: 2, optional: true },
    ],
  },
  blocs: {},
  requirements: [],
};

function course(name: string, grade = 5): CourseWithGrade {
  return { name, credits: 4, grade, disabled: false };
}

function entry(semester: string, courses: CourseWithGrade[], bachelor = 'Test'): SemesterEntry {
  return { bachelor, semester, courses };
}

const names = (courses: { name: string }[]) => courses.map((c) => c.name);

// "Signals" is in three entries, so an edit that ignored the semester or the
// program would change more than one of them.
function sampleEntries(): SemesterEntry[] {
  return [
    entry('BA3', [course('Algorithms'), course('Signals')]),
    entry('BA4', [course('Signals')]),
    entry('BA3', [course('Signals')], 'Other'),
  ];
}

describe('every edit', () => {
  const optics = { name: 'Optics', credits: 2, optional: true };

  it.each<[string, (entries: SemesterEntry[]) => SemesterEntry[]]>([
    ['addSemester', (entries) => addSemester(entries, TEST, 'BA5')],
    ['removeSemester', (entries) => removeSemester(entries, 'Test', 'BA3')],
    ['setCourseGrade', (entries) => setCourseGrade(entries, 'Test', 'BA3', 'Signals', 3)],
    ['toggleCourse', (entries) => toggleCourse(entries, 'Test', 'BA3', 'Signals')],
    ['addCourse', (entries) => addCourse(entries, TEST, 'BA3', optics)],
    ['removeCourse', (entries) => removeCourse(entries, 'Test', 'BA3', 'Signals')],
  ])('%s returns a new list and leaves its input unchanged', (_name, edit) => {
    const entries = sampleEntries();
    const before = structuredClone(entries);
    const result = edit(entries);
    expect(result).not.toEqual(before);
    expect(entries).toEqual(before);
  });
});

describe('addSemester', () => {
  it('adds the mandatory courses only, enabled and graded 4.00', () => {
    expect(addSemester([], TEST, 'BA3')).toEqual([
      entry('BA3', [
        { name: 'Algorithms', credits: 6, grade: 4, disabled: false },
        { name: 'Signals', credits: 4, grade: 4, disabled: false },
      ]),
    ]);
  });

  it('keeps the grades of a semester that is already added', () => {
    const entries = [entry('BA3', [course('Algorithms', 5.5)])];
    expect(addSemester(entries, TEST, 'BA3')).toEqual([entry('BA3', [course('Algorithms', 5.5)])]);
  });

  it('adds a semester that only another program has', () => {
    const other = entry('BA4', [course('Drawing')], 'Other');
    expect(addSemester([other], TEST, 'BA4')).toEqual([
      other,
      entry('BA4', [{ name: 'Statistics', credits: 5, grade: 4, disabled: false }]),
    ]);
  });

  it('adds an empty semester when the catalog lists no course for it', () => {
    expect(addSemester([], TEST, 'BA6')).toEqual([entry('BA6', [])]);
  });
});

describe('addSemester after a course was picked through the lookback', () => {
  // Regression: addSemester loaded every mandatory course without checking what
  // was already added, so a BA3 course picked in BA5 was listed again in BA3.
  const picked = { ...course('Algorithms', 5.5), credits: 6, disabled: true, optional: true };

  it('does not list the course a second time, and leaves the picked one as it is', () => {
    expect(addSemester([entry('BA5', [picked])], TEST, 'BA3')).toEqual([
      entry('BA5', [picked]),
      entry('BA3', [{ name: 'Signals', credits: 4, grade: 4, disabled: false }]),
    ]);
  });

  it('does not count its credits twice', () => {
    const ba5 = addSemester([], TEST, 'BA5');
    const withPicked = addCourse(ba5, TEST, 'BA5', TEST.courses.BA3[0]);
    const entries = addSemester(withPicked, TEST, 'BA3');
    // Every grade is 4.00, so all credits validate:
    // BA5 Project 8 + Algorithms 6, BA3 Signals 4 = 18 (24 with Algorithms twice)
    expect(computeCycleCredits(TEST, entries).bachelorCycleEarned).toBe(18);
  });

  it('still adds a course picked only in another program', () => {
    const result = addSemester([entry('BA5', [picked], 'Other')], TEST, 'BA3');
    expect(names(result[1].courses)).toEqual(['Algorithms', 'Signals']);
  });

  it('still adds a course the study plan requires in both semesters', () => {
    const project = { name: 'Project', credits: 8 };
    const program = { ...TEST, courses: { BA4: [project], BA5: [project] } };
    const result = addSemester(addSemester([], program, 'BA4'), program, 'BA5');
    expect(result.map((e) => names(e.courses))).toEqual([['Project'], ['Project']]);
  });
});

describe('removeSemester', () => {
  it('removes only that semester of that program', () => {
    const [, ba4, other] = sampleEntries();
    expect(removeSemester(sampleEntries(), 'Test', 'BA3')).toEqual([ba4, other]);
  });
});

describe('setCourseGrade', () => {
  it('changes only that course, in that semester of that program', () => {
    const [, ba4, other] = sampleEntries();
    expect(setCourseGrade(sampleEntries(), 'Test', 'BA3', 'Signals', 3.25)).toEqual([
      entry('BA3', [course('Algorithms'), course('Signals', 3.25)]),
      ba4,
      other,
    ]);
  });
});

describe('toggleCourse', () => {
  it('turns off only that course, and turns it on again the second time', () => {
    const [, ba4, other] = sampleEntries();
    const off = toggleCourse(sampleEntries(), 'Test', 'BA3', 'Signals');
    expect(off).toEqual([
      entry('BA3', [course('Algorithms'), { ...course('Signals'), disabled: true }]),
      ba4,
      other,
    ]);
    expect(toggleCourse(off, 'Test', 'BA3', 'Signals')).toEqual(sampleEntries());
  });
});

describe('addCourse', () => {
  it('adds a course as optional and graded 4.00, even if mandatory in its home semester', () => {
    const ba4 = entry('BA4', []);
    const other = entry('BA5', [], 'Other');
    const algorithms = TEST.courses.BA3[0];
    expect(addCourse([entry('BA5', []), ba4, other], TEST, 'BA5', algorithms)).toEqual([
      entry('BA5', [{ name: 'Algorithms', credits: 6, grade: 4, disabled: false, optional: true }]),
      ba4,
      other,
    ]);
  });

  it('does not add a course the program already has in another semester', () => {
    const entries = [entry('BA3', [course('Algorithms')]), entry('BA5', [])];
    expect(addCourse(entries, TEST, 'BA5', TEST.courses.BA3[0])).toEqual([
      entry('BA3', [course('Algorithms')]),
      entry('BA5', []),
    ]);
  });

  it('adds a course that only another program has', () => {
    const entries = [entry('BA3', [course('Algorithms')], 'Other'), entry('BA5', [])];
    const result = addCourse(entries, TEST, 'BA5', TEST.courses.BA3[0]);
    expect(names(result[1].courses)).toEqual(['Algorithms']);
  });
});

describe('addCourse for a missing mandatory course', () => {
  it('adds it back like a course loaded with the semester, not as an elective', () => {
    const entries = [entry('BA3', [course('Signals')])];
    expect(addCourse(entries, TEST, 'BA3', TEST.courses.BA3[0])).toEqual([
      entry('BA3', [
        course('Signals'),
        { name: 'Algorithms', credits: 6, grade: 4, disabled: false },
      ]),
    ]);
  });
});

describe('removeCourse', () => {
  it('removes only that course, in that semester of that program', () => {
    const [, ba4, other] = sampleEntries();
    expect(removeCourse(sampleEntries(), 'Test', 'BA3', 'Signals')).toEqual([
      entry('BA3', [course('Algorithms')]),
      ba4,
      other,
    ]);
  });

  it('keeps the semester when its last course is removed', () => {
    expect(removeCourse([entry('BA5', [course('Optics')])], 'Test', 'BA5', 'Optics')).toEqual([
      entry('BA5', []),
    ]);
  });
});

describe('getElectives', () => {
  it.each([
    ['only its own electives without a lookback', 'BA3', ['Robotics']],
    [
      'also every course of the lookback semester, each once',
      'BA5',
      ['Robotics', 'Optics', 'Algorithms', 'Signals'],
    ],
    ['nothing when the semester has no elective', 'BA4', []],
    ['nothing for a semester missing from the catalog', 'BA6', []],
  ])('offers %s', (_case, semester, expected) => {
    expect(names(getElectives(TEST, semester))).toEqual(expected);
  });
});

describe('getAvailableCourses', () => {
  it('leaves out the courses added in any semester of the program, but not of another', () => {
    const entries = [
      entry('BA3', [course('Algorithms')]),
      entry('BA5', [course('Project'), course('Optics')]),
      entry('BA5', [course('Signals')], 'Other'),
    ];
    expect(names(getAvailableCourses(entries, TEST, 'BA5'))).toEqual(['Robotics', 'Signals']);
  });

  it('offers a skipped mandatory course only once it is removed from the other semester', () => {
    // BA4 has no elective, so the search has nothing else to offer there.
    const program = {
      ...TEST,
      structure: { ...TEST.structure, electiveLookback: { BA5: 'BA4' } },
    };
    const picked = addCourse([entry('BA5', [])], program, 'BA5', TEST.courses.BA4[0]);
    const entries = addSemester(picked, program, 'BA4');
    expect(getAvailableCourses(entries, program, 'BA4')).toEqual([]);

    const removed = removeCourse(entries, 'Test', 'BA5', 'Statistics');
    expect(names(getAvailableCourses(removed, program, 'BA4'))).toEqual(['Statistics']);
  });
});
