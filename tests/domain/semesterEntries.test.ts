import { describe, expect, it } from 'vitest';
import {
  addElective,
  addSemester,
  getAvailableElectives,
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
    ['addElective', (entries) => addElective(entries, 'Test', 'BA3', optics)],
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

describe('addElective', () => {
  it('adds a course as optional and graded 4.00, even if mandatory in its home semester', () => {
    const ba4 = entry('BA4', []);
    const other = entry('BA5', [], 'Other');
    const algorithms = TEST.courses.BA3[0];
    expect(addElective([entry('BA5', []), ba4, other], 'Test', 'BA5', algorithms)).toEqual([
      entry('BA5', [{ name: 'Algorithms', credits: 6, grade: 4, disabled: false, optional: true }]),
      ba4,
      other,
    ]);
  });

  it('does not add a course the program already has in another semester', () => {
    const entries = [entry('BA3', [course('Algorithms')]), entry('BA5', [])];
    expect(addElective(entries, 'Test', 'BA5', TEST.courses.BA3[0])).toEqual([
      entry('BA3', [course('Algorithms')]),
      entry('BA5', []),
    ]);
  });

  it('adds a course that only another program has', () => {
    const entries = [entry('BA3', [course('Algorithms')], 'Other'), entry('BA5', [])];
    const result = addElective(entries, 'Test', 'BA5', TEST.courses.BA3[0]);
    expect(names(result[1].courses)).toEqual(['Algorithms']);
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

describe('getAvailableElectives', () => {
  it('leaves out the courses added in any semester of the program, but not of another', () => {
    const entries = [
      entry('BA3', [course('Algorithms')]),
      entry('BA5', [course('Optics')]),
      entry('BA5', [course('Signals')], 'Other'),
    ];
    expect(names(getAvailableElectives(entries, TEST, 'BA5'))).toEqual(['Robotics', 'Signals']);
  });
});
