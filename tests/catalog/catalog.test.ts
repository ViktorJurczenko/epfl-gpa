import { describe, expect, it } from 'vitest';
import { getCourseCode, getProgram, programNames } from '../../src/catalog/programs';
import { computeCycleCredits } from '../../src/domain/gradeMath';
import { addCourse, addSemester } from '../../src/domain/semesterEntries';

/**
 * Checks the real 2025-26 data in src/catalog/data/. That each file is well
 * formed (known semesters, unique names and codes...) is checked by
 * the loader in src/catalog/, and tested in readCatalog.test.ts.
 */

const programsWithRequirements = programNames.filter(
  (name) => getProgram(name).requirements.length > 0,
);

/**
 * Lists the credits of a program's courses.
 *
 * @param program the program's name
 * @returns course name -> ECTS credits
 */
function creditsByName(program: string): Map<string, number> {
  const courses = Object.values(getProgram(program).courses).flat();
  return new Map(courses.map(({ name, credits }) => [name, credits]));
}

// The credit total each modeled bachelor-cycle block must reach, as cited
// from the 2025-26 rulebooks in requirements.csv. Repeated here so that a wrong
// edit of that file, which could change a course and the total together, fails.
// The blocks of the first year, "(Propédeutique)", cite no figure, so they are not listed.
const RULEBOOK_BLOCK_CREDITS: Record<string, Record<string, number>> = {
  'Computer Science': { 'Bloc A': 22, 'Bloc B': 22, 'Bloc C': 18 },
  Architecture: { 'Bloc 1 (Théorie BA3-BA4)': 24, 'Bloc 2 (Pratique BA3-BA4)': 28 },
  'Civil Engineering': {
    'Bloc 1 (Branches de base)': 15,
    'Bloc 2 (Branches spécifiques A)': 17,
    'Bloc 3 (Branches spécifiques B)': 19,
    'Bloc 5 (Projet)': 5,
  },
  'Communication Systems': { 'Bloc A': 22, 'Bloc B': 24, 'Bloc C': 22 },
  Chemistry: {},
  'Chemical Engineering': {},
  'Electrical and Electronics Engineering': {
    'Bloc 2 (Matières spécifiques)': 30,
    'Bloc 3 (Tronc commun)': 31,
  },
  'Environmental Sciences and Engineering': {
    "Bloc 2 (Sciences de l'environnement I)": 20,
    "Bloc 3 (Sciences de l'ingénieur I)": 15,
    "Bloc 5 (Sciences de l'ingénieur II)": 21,
  },
  'Life Sciences Engineering': { 'Bloc 2 (Sciences du vivant et informatique)': 26 },
  'Materials Science and Engineering': { 'Bloc 2 (Bases de la science des matériaux)': 19 },
  'Mechanical Engineering': { 'Bloc 2 (BA3-BA4)': 23 },
};
const SHS_CREDITS = 8;

describe('course codes', () => {
  // The loader guarantees a well-formed code, unique in the program.
  it.each(programNames)('gives a code to each course of %s', (program) => {
    const names = [...creditsByName(program).keys()];
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => getCourseCode(program, name) === null)).toEqual([]);
  });
});

describe('courses offered in two semesters', () => {
  // Regression: the Mathematics project was mandatory in both BA5 and BA6, so
  // it loaded twice. A course taken in either semester is an elective of both.
  it.each(programNames)('makes no course of %s mandatory twice', (program) => {
    const mandatory = Object.values(getProgram(program).courses)
      .flat()
      .filter((course) => !course.optional)
      .map((course) => course.name);
    expect(mandatory.filter((name, i) => mandatory.indexOf(name) !== i)).toEqual([]);
  });

  it.each(['BA5', 'BA6'])(
    'counts the Mathematics project once, for 12 credits, in %s',
    (chosen) => {
      const program = getProgram('Mathematics');
      const name = 'Mathematics project (bachelor)';
      const project = program.courses[chosen].find((course) => course.name === name)!;
      const semesters = addSemester(addSemester([], program, 'BA5'), program, 'BA6');
      const picked = addCourse(semesters, program, chosen, project);
      const entries = addCourse(picked, program, chosen === 'BA5' ? 'BA6' : 'BA5', project);

      const holders = entries.filter((e) => e.courses.some((course) => course.name === name));
      expect(holders.map((e) => e.semester)).toEqual([chosen]);
      // SHS in BA5 2 + SHS in BA6 2 + project 12, every grade at 4.00
      expect(computeCycleCredits(program, entries).bachelorCycleEarned).toBe(16);
    },
  );
});

describe('requirements', () => {
  it('lists the rulebook figure of every modeled program', () => {
    expect(Object.keys(RULEBOOK_BLOCK_CREDITS).sort()).toEqual(
      [...programsWithRequirements].sort(),
    );
  });

  it.each(programsWithRequirements)(
    'sums each block of %s to its rulebook credit total',
    (program) => {
      const credits = creditsByName(program);
      const expected: Record<string, number> = {
        ...RULEBOOK_BLOCK_CREDITS[program],
        'SHS & MGT transversal': SHS_CREDITS,
      };
      const actual: Record<string, number> = {};
      for (const req of getProgram(program).requirements) {
        if (req.kind !== 'block' || req.name.endsWith('(Propédeutique)')) continue;
        actual[req.name] = req.courses.reduce((sum, name) => sum + credits.get(name)!, 0);
      }
      expect(actual).toEqual(expected);
    },
  );

  it('can pass the Computer Science Physics/Bio group with any one of its courses', () => {
    // Art. 8 al. 2 of the IN rulebook: 4 credits, and the comment relies on
    // every pool course being worth at least 4.
    const group = getProgram('Computer Science').requirements.find(
      (r) => r.name === 'Physics/Bio',
    )!;
    expect(group.kind).toBe('group');
    expect(group.kind === 'group' && group.requiredCredits).toBe(4);
    const credits = creditsByName('Computer Science');
    for (const name of group.courses) {
      expect(credits.get(name), name).toBeGreaterThanOrEqual(4);
    }
  });
});
