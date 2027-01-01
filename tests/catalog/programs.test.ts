import { describe, expect, it } from 'vitest';
import { getCourseCode, getProgram, programNames, studyYears } from '../../src/catalog/programs';

describe('getProgram', () => {
  it('joins the courses, blocs and requirements of the same program', () => {
    const program = getProgram('Computer Science');
    const courseNames = Object.values(program.courses).flatMap((c) => c.map(({ name }) => name));
    const blocCourses = Object.values(program.blocs).flat();
    expect(blocCourses.length).toBeGreaterThan(0);
    expect(program.requirements.length).toBeGreaterThan(0);
    expect(blocCourses.filter((name) => !courseNames.includes(name))).toEqual([]);
  });

  it('returns the same object every time, so it can be a memo dependency', () => {
    expect(getProgram('Physics')).toBe(getProgram('Physics'));
    expect(getProgram('Physics', '2026-27')).toBe(getProgram('Physics', '2026-27'));
  });

  it('gives the program of the asked year, and of 2025-26 by default', () => {
    // AR-219 went from 2 to 3 credits.
    const name = 'Advanced CAO and Integrated Modeling DIM';
    const creditsIn = (year?: string) =>
      getProgram('Architecture', year).courses.BA3.find((course) => course.name === name)?.credits;
    expect(creditsIn('2026-27')).toBe(3);
    expect(creditsIn('2025-26')).toBe(2);
    expect(creditsIn()).toBe(2);
  });

  it('gives an empty program for an unknown year, like for an unknown name', () => {
    const empty = { name: 'Physics', courses: {}, blocs: {}, requirements: [] };
    expect(getProgram('Physics', '2019-20')).toMatchObject(empty);
  });

  it.each(['', 'Unknown'])('gives an empty program for the name "%s"', (name) => {
    expect(getProgram(name)).toMatchObject({ name, courses: {}, blocs: {}, requirements: [] });
  });

  it.each(studyYears)('lists only semesters of the structure in %s', (year) => {
    for (const name of programNames) {
      const { courses, structure } = getProgram(name, year);
      const unknown = Object.keys(courses).filter((s) => !structure.semesters.includes(s));
      expect(unknown, name).toEqual([]);
    }
  });
});

describe('getCourseCode', () => {
  it.each([
    ['Computer Science', 'Algorithms I', 'CS-250'],
    // Two courses share this name across programs, with different credits.
    ['Civil Engineering', 'Analysis III', 'MATH-203(b)'],
    ['Mechanical Engineering', 'Analysis III', 'MATH-202(c)'],
    ['Computer Science', 'Stereotomy', null],
    ['Unknown', 'Algorithms I', null],
  ])('in %s, gives for "%s" %s', (program, course, code) => {
    expect(getCourseCode(program, course)).toBe(code);
  });

  it.each([
    // EPFL gave the code of the first course to the second one.
    ['2025-26', 'Building technology I', 'AR-105'],
    ['2026-27', 'Structural Theory and Design', 'AR-105'],
    ['2026-27', 'Building technology I', null],
    ['2019-20', 'Building technology I', null],
  ])('in Architecture %s, gives for "%s" %s', (year, course, code) => {
    expect(getCourseCode('Architecture', course, year)).toBe(code);
  });
});
