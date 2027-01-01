import { describe, expect, it } from 'vitest';
import bachelorStructure from '../../src/catalog/bachelorStructure';
import { fileNameOf, readCatalog } from '../../src/catalog/readCatalog';

/**
 * Tests the whole loader (readCatalog.ts, readCourses.ts, readRequirements.ts
 * and catalogLine.ts) through readCatalog, with small made-up files: that is how
 * the app uses it, and how an error reaches the person editing a file.
 */

const COURSE_HEADER = 'code,name,credits,semester,optional,bloc,requirement,notes';
const REQUIREMENT_HEADER = 'program,name,kind,credits,individual_validation,notes';

/**
 * Reads a catalog of one program, "Toy Program".
 *
 * @param courseLines the lines of its file, without the header
 * @param requirementLines the lines of requirements.csv, without the header
 * @returns the program and its codes
 * @throws what readCatalog throws on a wrong line
 */
function readToy(courseLines: string[], requirementLines: string[] = []) {
  const files = {
    'toy-program.csv': [COURSE_HEADER, ...courseLines].join('\n'),
    'requirements.csv': [REQUIREMENT_HEADER, ...requirementLines].join('\n'),
  };
  return readCatalog(files, ['Toy Program'], bachelorStructure)[0];
}

describe('fileNameOf', () => {
  it('writes the program name in lowercase with hyphens', () => {
    expect(fileNameOf('Life Sciences Engineering')).toBe('life-sciences-engineering.csv');
  });
});

describe('readCatalog', () => {
  it('builds the courses, blocs, requirements and codes of a program', () => {
    const { program, codes } = readToy(
      [
        'ChE-101,Logic,6,BA1,,Bloc 1 (Propédeutique),Bloc 1,',
        'MATH-101(e),Analysis,4.5,BA1,,,,a note',
        'LOCAL-PROJECT,Project,3,BA5|BA6,yes,Bloc 2,Options,',
      ],
      [
        'Toy Program,Bloc 1,block,6,,',
        'Toy Program,Options,group,3,,',
        'Toy Program,Bloc 9,not modeled,,,why',
      ],
    );
    const logic = { name: 'Logic', credits: 6 };
    const analysis = { name: 'Analysis', credits: 4.5 };
    const project = { name: 'Project', credits: 3, optional: true };
    expect(program).toEqual({
      name: 'Toy Program',
      structure: bachelorStructure,
      courses: { BA1: [logic, analysis], BA5: [project], BA6: [project] },
      blocs: { 'Bloc 1 (Propédeutique)': ['Logic'], 'Bloc 2': ['Project'] },
      requirements: [
        { kind: 'block', name: 'Bloc 1', courses: ['Logic'] },
        { kind: 'group', name: 'Options', courses: ['Project'], requiredCredits: 3 },
      ],
    });
    expect([...codes]).toEqual([
      ['Logic', 'ChE-101'],
      ['Analysis', 'MATH-101(e)'],
      ['Project', 'LOCAL-PROJECT'],
    ]);
  });

  it('marks a block whose courses validate their own credits', () => {
    const { program } = readToy(['CS-1,A,2,BA3,,,SHS,'], ['Toy Program,SHS,block,2,yes,']);
    expect(program.requirements).toEqual([
      { kind: 'block', name: 'SHS', courses: ['A'], individualCreditValidation: true },
    ]);
  });

  it('lists the propedeutic blocs first, then by number, whatever the order of the lines', () => {
    const { program } = readToy([
      'CS-1,A,2,BA1,,Bloc 2,,',
      'CS-2,B,2,BA1,,Bloc 2 (Propédeutique),,',
      'CS-3,C,2,BA2,,Bloc 1,,',
      'CS-4,D,2,BA2,,Bloc 1 (Propédeutique),,',
      'CS-5,E,2,BA4,,Bloc 2 (2nd year),,',
    ]);
    expect(Object.keys(program.blocs)).toEqual([
      'Bloc 1 (Propédeutique)',
      'Bloc 2 (Propédeutique)',
      'Bloc 1',
      'Bloc 2',
      'Bloc 2 (2nd year)',
    ]);
  });

  it('orders the courses of a bloc or a requirement by their #place', () => {
    const { program } = readToy(
      ['CS-1,A,2,BA1,,Bloc 1 #2,Bloc 1 #3,', 'CS-2,B,2,BA1,,Bloc 1 #1,Bloc 1 #1,'].concat(
        'CS-3,C,2,BA1,,Bloc 1 #3,Bloc 1 #2,',
      ),
      ['Toy Program,Bloc 1,block,,,'],
    );
    expect(program.blocs['Bloc 1']).toEqual(['B', 'A', 'C']);
    expect(program.requirements[0].courses).toEqual(['B', 'C', 'A']);
    expect(program.courses.BA1.map(({ name }) => name)).toEqual(['A', 'B', 'C']);
  });

  const GOOD = 'CS-1,Good,2,BA1,,,,';
  it.each([
    ['an empty code', ',A,2,BA1,,,,', '"" is not a course code'],
    ['a malformed code', 'CS250,A,2,BA1,,,,', '"CS250" is not a course code'],
    ['LOCAL- followed by nothing', 'LOCAL-,A,2,BA1,,,,', '"LOCAL-" is not a course code'],
    ['an id of ours with a variant', 'LOCAL-1(e),A,2,BA1,,,,', '"LOCAL-1(e)" is not a course'],
    ['a duplicate code', 'CS-1,A,2,BA1,,,,', 'code "CS-1" is already on line 2'],
    ['a duplicate name', 'CS-2,Good,2,BA1,,,,', 'name "Good" is already on line 2'],
    ['an empty name', 'CS-2,,2,BA1,,,,', 'the name is empty'],
    ['a space around a name', 'CS-2,A ,2,BA1,,,,', '"name" starts or ends with a space'],
    ['no credits', 'CS-2,A,,BA1,,,,', 'credits must be a positive number, not ""'],
    ['zero credits', 'CS-2,A,0,BA1,,,,', 'credits must be a positive number, not "0"'],
    ['negative credits', 'CS-2,A,-3,BA1,,,,', 'credits must be a positive number, not "-3"'],
    ['credits that are no number', 'CS-2,A,2 cr,BA1,,,,', 'positive number, not "2 cr"'],
    ['an unknown semester', 'CS-2,A,2,BA7,,,,', 'unknown semester "BA7"'],
    ['no semester', 'CS-2,A,2,,,,,', 'unknown semester ""'],
    ['a repeated semester', 'CS-2,A,2,BA1|BA1,,,,', 'semester "BA1" is there twice'],
    ['an "optional" other than yes', 'CS-2,A,2,BA1,true,,,', '"optional" must be "yes" or empty'],
    ['a bloc not named like EPFL', 'CS-2,A,2,BA1,,Blok 1,,', 'unknown bloc "Blok 1"'],
    ['the English "Block"', 'CS-2,A,2,BA1,,Block 1,,', 'unknown bloc "Block 1"'],
    ['an unknown requirement', 'CS-2,A,2,BA1,,,Bloc 7,', '"Bloc 7" is not a requirement of Toy'],
    [
      'a #place that leaves a gap',
      'CS-2,A,2,BA1,,Bloc 1 #2,,',
      'no course of "Bloc 1" is marked #1',
    ],
    ['a missing field', 'CS-2,A,2,BA1,,,', '7 fields instead of 8'],
  ])('refuses %s, naming the file and line', (_, badLine, message) => {
    expect(() => readToy([GOOD, badLine])).toThrow(message);
    expect(() => readToy([GOOD, badLine])).toThrow(/^toy-program\.csv, line 3: /);
  });

  it('refuses a bloc where only some courses have a #place', () => {
    const lines = ['CS-1,A,2,BA1,,Bloc 1 #1,,', 'CS-2,B,2,BA1,,Bloc 1,,'];
    expect(() => readToy(lines)).toThrow('no course of "Bloc 1" is marked #2');
  });

  it.each([
    ['an unknown program', 'Toy,R,block,2,,', 'unknown program "Toy"'],
    ['an empty name', 'Toy Program,,block,2,,', 'the name is empty'],
    ['a duplicate name', 'Toy Program,Good,block,2,,', 'requirement "Good" is already on line 2'],
    ['an unknown kind', 'Toy Program,R,bloc,2,,', 'unknown kind "bloc"'],
    ['a group without credits', 'Toy Program,R,group,,,', 'positive number, not ""'],
    ['a group with individual validation', 'Toy Program,R,group,2,yes,', 'a group already'],
    ['a requirement without courses', 'Toy Program,R,block,2,,', 'no course counts toward "R"'],
  ])('refuses in requirements.csv %s', (_, badLine, message) => {
    const read = () => readToy(['CS-1,A,2,BA1,,,Good,'], ['Toy Program,Good,block,2,,', badLine]);
    expect(read).toThrow(message);
    expect(read).toThrow(/^requirements\.csv, line 3: /);
  });

  it('refuses a block whose courses do not add up to the credits of the rulebook', () => {
    // 2 + 3 = 5 credits
    const courses = ['CS-1,A,2,BA1,,,R,', 'CS-2,B,3,BA1,,,R,'];
    expect(() => readToy(courses, ['Toy Program,R,block,6,,'])).toThrow(
      'requirements.csv, line 2: the courses of "R" add up to 5 credits, not 6',
    );
  });

  it('refuses a group that offers fewer credits than it needs', () => {
    const courses = ['CS-1,A,2,BA1,,,R,', 'CS-2,B,3,BA1,,,R,'];
    expect(readToy(courses, ['Toy Program,R,group,5,,']).program.requirements).toHaveLength(1);
    expect(() => readToy(courses, ['Toy Program,R,group,6,,'])).toThrow(
      '"R" needs 6 credits but offers 5',
    );
  });

  it.each([
    ['a missing column', COURSE_HEADER.replace('credits,', ''), 'missing column credits'],
    ['an unknown column', `${COURSE_HEADER},teacher`, 'unknown column teacher'],
  ])('refuses %s', (_, header, message) => {
    const files = { 'toy-program.csv': header, 'requirements.csv': REQUIREMENT_HEADER };
    expect(() => readCatalog(files, ['Toy Program'], bachelorStructure)).toThrow(
      `toy-program.csv, line 1: ${message}`,
    );
  });

  it('refuses a missing file and a file of no known program', () => {
    const files = { 'requirements.csv': REQUIREMENT_HEADER };
    expect(() => readCatalog(files, ['Toy Program'], bachelorStructure)).toThrow(
      'toy-program.csv is missing',
    );
    expect(() => readCatalog({ ...files, 'typo.csv': '' }, [], bachelorStructure)).toThrow(
      'typo.csv belongs to no known program',
    );
  });
});
