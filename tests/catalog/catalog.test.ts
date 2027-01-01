import { describe, expect, it } from 'vitest';
import bachelorDatabase from '../../src/catalog/BachelorDatabase';
import blocDatabase from '../../src/catalog/BlocDatabase';
import { getProgram } from '../../src/catalog/programs';
import requirementsDatabase from '../../src/catalog/RequirementsDatabase';
import { computeCycleCredits } from '../../src/domain/gradeMath';
import { addCourse, addSemester } from '../../src/domain/semesterEntries';

// Checks the three catalog files against each other: courses are matched by
// their exact display name across them, so a typo or a rename made in only
// one file silently drops a course from a bloc or a requirement.

/** Credits of each course of a program, from every semester it is offered in. */
function creditsByName(program: string): Map<string, number[]> {
  const credits = new Map<string, number[]>();
  for (const courses of Object.values(bachelorDatabase[program])) {
    for (const course of courses) {
      credits.set(course.name, [...(credits.get(course.name) ?? []), course.credits]);
    }
  }
  return credits;
}

// The credit total each modeled bachelor-cycle block must reach, as cited
// from the 2025-26 rulebooks in the comments of RequirementsDatabase.ts.
// The propedeutic "Bloc 1"/"Bloc 2" are generated from BlocDatabase.ts and
// cite no figure, so they are not listed.
const RULEBOOK_BLOCK_CREDITS: Record<string, Record<string, number>> = {
  'Computer Science': { 'Block A': 22, 'Block B': 22, 'Block C': 18 },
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

describe('BachelorDatabase', () => {
  it.each(Object.keys(bachelorDatabase))('gives each course of %s one credit value', (program) => {
    for (const [name, credits] of creditsByName(program)) {
      expect(new Set(credits), name).toHaveLength(1);
    }
  });

  // Regression: the Mathematics project was mandatory in both BA5 and BA6, so
  // it loaded twice. A course taken in either semester is an elective of both.
  it.each(Object.keys(bachelorDatabase))('makes no course of %s mandatory twice', (program) => {
    const mandatory = Object.values(bachelorDatabase[program])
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

describe('BlocDatabase', () => {
  it.each(Object.keys(blocDatabase))('names only courses of %s', (program) => {
    expect(bachelorDatabase[program], program).toBeDefined();
    const credits = creditsByName(program);
    for (const [bloc, courses] of Object.entries(blocDatabase[program])) {
      const missing = courses.filter((name) => !credits.has(name));
      expect(missing, `${program} / ${bloc}`).toEqual([]);
    }
  });
});

describe('RequirementsDatabase', () => {
  it.each(Object.keys(requirementsDatabase))('names only courses of %s', (program) => {
    expect(bachelorDatabase[program], program).toBeDefined();
    const credits = creditsByName(program);
    for (const req of requirementsDatabase[program]) {
      const missing = req.courses.filter((name) => !credits.has(name));
      expect(missing, `${program} / ${req.name}`).toEqual([]);
    }
  });

  it.each(Object.keys(requirementsDatabase))(
    'gives each requirement of %s its own name',
    (program) => {
      // BlocPanel keys its chips by requirement name: Mechanical Engineering's
      // bachelor-cycle block was once named "Bloc 2" like the propedeutic one,
      // which showed two indistinguishable "Bloc 2" chips.
      const names = requirementsDatabase[program].map((r) => r.name);
      expect(names).toEqual([...new Set(names)]);
    },
  );

  it('lists the rulebook figure of every modeled program', () => {
    expect(Object.keys(RULEBOOK_BLOCK_CREDITS).sort()).toEqual(
      Object.keys(requirementsDatabase).sort(),
    );
  });

  it.each(Object.keys(requirementsDatabase))(
    'sums each block of %s to its rulebook credit total',
    (program) => {
      const credits = creditsByName(program);
      const expected: Record<string, number> = {
        ...RULEBOOK_BLOCK_CREDITS[program],
        'SHS & MGT transversal': SHS_CREDITS,
      };
      const actual: Record<string, number> = {};
      for (const req of requirementsDatabase[program]) {
        if (req.kind !== 'block' || req.name === 'Bloc 1' || req.name === 'Bloc 2') continue;
        actual[req.name] = req.courses.reduce((sum, name) => sum + credits.get(name)![0], 0);
      }
      expect(actual).toEqual(expected);
    },
  );

  it('can pass the Computer Science Physics/Bio group with any one of its courses', () => {
    // Art. 8 al. 2 of the IN rulebook: 4 credits, and the comment relies on
    // every pool course being worth at least 4.
    const group = requirementsDatabase['Computer Science'].find((r) => r.name === 'Physics/Bio')!;
    expect(group.kind).toBe('group');
    expect(group.kind === 'group' && group.requiredCredits).toBe(4);
    const credits = creditsByName('Computer Science');
    for (const name of group.courses) {
      expect(credits.get(name)![0], name).toBeGreaterThanOrEqual(4);
    }
  });
});
