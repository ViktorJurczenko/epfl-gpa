import { describe, expect, it } from 'vitest';
import { getProgram, programNames } from '../../src/catalog/programs';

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
  });

  it.each(['', 'Unknown'])('gives an empty program for the name "%s"', (name) => {
    expect(getProgram(name)).toMatchObject({ name, courses: {}, blocs: {}, requirements: [] });
  });

  it('lists only semesters of the structure', () => {
    for (const name of programNames) {
      const { courses, structure } = getProgram(name);
      const unknown = Object.keys(courses).filter((s) => !structure.semesters.includes(s));
      expect(unknown, name).toEqual([]);
    }
  });
});
