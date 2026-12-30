import type { BachelorStructure } from '../domain/program';

/**
 * The layout shared by every EPFL Bachelor. Source for the credits:
 * https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/
 */
const bachelorStructure: BachelorStructure = {
  semesters: ['BA1', 'BA2', 'BA3', 'BA4', 'BA5', 'BA6'],
  propedeuticSemesters: ['BA1', 'BA2'],
  requiredCredits: { propedeutic: 60, bachelorCycle: 120 },
  // BA3 and BA5 both run in autumn, BA4 and BA6 in spring. A BA5 student can
  // therefore still take (or retake) a BA3 course, and a BA6 student a BA4 one.
  electiveLookback: { BA5: 'BA3', BA6: 'BA4' },
};

export default bachelorStructure;
