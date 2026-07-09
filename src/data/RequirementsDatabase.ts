// RequirementsDatabase.ts
//
// Pass/fail requirements, as distinct from the weighted averages
// BlocDatabase.ts feeds into BlocPanel. Two cycles are covered: the
// first-year/propedeutic cycle (BA1-BA2, see propedeuticRequirements()
// below -- one uniform rule for every program) and the Bachelor cycle
// (BA3-BA6), which is split into two structurally different kinds of
// requirement (see
// https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/requirements-passing-bachelor-cycle/):
//
//   - a "block" is passed when every subject in it has been taken at least
//     once AND the credit-weighted average of the block is >= 4.00;
//   - a "group" is passed when enough subjects in it are *individually*
//     graded >= 4.00 to reach the group's required credit total -- there is
//     no averaging or compensation between courses in a group.
//
// Course *membership* of named blocks/groups is visible on each program's
// official study plan (edu.epfl.ch/studyplan) -- the same source
// BachelorDatabase.tsx/BlocDatabase.ts are built from -- but the exact
// credit threshold for a group is only stated in that section's official
// "Règlement d'application du contrôle des études" (French-language PDF/doc,
// linked per-program from
// https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/).
//
// Every program's 2025-26 rulebook (linked above) has now been read at
// least once. For each, only the blocks whose course list's credit total
// *exactly* matches the credit figure the rulebook states are included
// below -- e.g. if a rulebook says "Bloc X is passed once 19 credits are
// acquired" and a candidate course list sums to exactly 19, that's strong
// evidence the grouping is right, since study plans are precise about
// credits. Where a plausible course list is 1-2 credits off, or where the
// rulebook itself describes an elective/variable pool (a "groupe" whose
// members are chosen by the student, or a block explicitly described as
// drawing from more courses than its credit target), it's deliberately left
// out rather than guessed at -- see the per-program comments below for what
// that leaves unmodeled. Mathematics, Microengineering, and Physics are not
// modeled at all: they're not currently selectable programs in this app
// (BachelorDatabase.tsx has no course data for them yet), so there is
// nothing for a requirement to check against.
import blocDatabase from './BlocDatabase';

export interface BlockRequirement {
  kind: 'block';
  name: string;
  /** Every one of these must be present (added, non-disabled) and the
   * credit-weighted average across them must be >= 4.00. */
  courses: string[];
}

export interface GroupRequirement {
  kind: 'group';
  name: string;
  /** Pool of courses to choose from; only individually-passed (>= 4.00)
   * courses count, and their credits are summed independently (no
   * averaging/compensation between them). */
  courses: string[];
  /** Total credits of individually-passed courses needed to pass the group. */
  requiredCredits: number;
}

export type Requirement = BlockRequirement | GroupRequirement;

// First-year (propedeutic) pass condition, per
// https://www.epfl.ch/education/studies/en/rules-and-procedures/pass-conditions/propedeutical-pass/:
// "obtain a weighted average grade equal or superior to 4.00 for each block
// after the summer exam session". This is the exact same block mechanic as
// the bachelor-cycle blocks above (every course present + weighted average
// >= 4.00) and, unlike those, it's a single rule that applies identically to
// every program -- there's no per-section variation to verify against a
// rulebook, so this can be generated directly from BlocDatabase.ts's
// "Propedeutics Block 1"/"Propedeutics Block 2" course lists (the winter
// 3.50 checkpoint for Block 1 is an interim mise-a-niveau trigger, not a
// final pass/fail state, so it isn't modeled here). The requirement's
// display `name` drops the "Propedeutics" prefix (just "Bloc 1"/"Bloc 2") --
// BlocPanel shows this name as-is rather than through formatBlocChip, and
// spelling out the year read as noise. No collision risk with any
// bachelor-cycle requirement name: none of those are plainly "Bloc 1"/"Bloc
// 2" (they're either lettered, like Computer Science's "Block A/B/C", or
// carry a parenthetical, like "Bloc 1 (Branches de base)").
function propedeuticRequirements(bachelor: string): Requirement[] {
  const blocs = blocDatabase[bachelor] ?? {};
  const requirements: Requirement[] = [];
  if (blocs["Propedeutics Block 1"]) {
    requirements.push({ kind: 'block', name: 'Bloc 1', courses: blocs["Propedeutics Block 1"] });
  }
  if (blocs["Propedeutics Block 2"]) {
    requirements.push({ kind: 'block', name: 'Bloc 2', courses: blocs["Propedeutics Block 2"] });
  }
  return requirements;
}

const requirementsDatabase: Record<string, Requirement[]> = {
  // Sourced from the IN section's "Règlement d'application du contrôle des
  // études" 2025-26 (Art. 6-8): https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Computer Science": [
    ...propedeuticRequirements("Computer Science"),
    // Art. 6 al. 1: Block A, 22 credits, weighted average >= 4.00.
    { kind: 'block', name: 'Block A', courses: blocDatabase["Computer Science"]["Block A"] },
    // Art. 6 al. 2: Block B, 22 credits, weighted average >= 4.00.
    { kind: 'block', name: 'Block B', courses: blocDatabase["Computer Science"]["Block B"] },
    // Art. 7 al. 1: Block C, 18 credits, weighted average >= 4.00.
    { kind: 'block', name: 'Block C', courses: blocDatabase["Computer Science"]["Block C"] },
    // Art. 8 al. 1: "SHS et MGT transversal" block, 8 credits (four 2-credit
    // SHS courses across BA3-BA6), weighted average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Art. 8 al. 2: "Physique/Bio" group, 4 credits acquired independently
    // (each course graded >= 4.00 on its own -- no averaging). The smallest
    // course in the pool is already worth 4 credits, so passing any single
    // one of these satisfies the requirement.
    {
      kind: 'group',
      name: 'Physics/Bio',
      requiredCredits: 4,
      courses: [
        "Analytical mechanics (for SPH)",
        "General physics: electromagnetism",
        "Introduction to life sciences (for IC)",
        "Neuroscience foundations for engineers",
        "Quantum mechanics for non-physicists",
      ],
    },
    // Not modeled yet: the combined "projets, Physique/Bio et options"
    // group (50 credits total across the "projets" sub-list [8 credits,
    // solely CS-304], the Physics/Bio sub-list above, and a much larger
    // "options" sub-list) -- Art. 7 al. 2-3 and Art. 8 al. 3. The "options"
    // pool and the 12-credits-of-off-plan-courses allowance need their own
    // verification pass before being added here.
  ],

  // Sourced from the AR section's rulebook 2025-26 (Art. 5-7):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Architecture": [
    ...propedeuticRequirements("Architecture"),
    // Art. 5 al. 1: Bloc 1 "Branches théoriques" (2nd year), 24 credits,
    // weighted average >= 4.00. Course split confirmed by exact credit-sum
    // match against the study plan (24 = 5+4+2+5+4+4).
    {
      kind: 'block',
      name: 'Bloc 1 (Théorie BA3-BA4)',
      courses: [
        "Building technology III",
        "History of architecture III/IV",
        "Public law for architects",
        "Building technology IV",
        "History of Architecture V/VI",
        "Urban and territorial analysis",
      ],
    },
    // Art. 5 al. 2: Bloc 2 "Branches pratiques et projets" (2nd year), 28
    // credits, weighted average >= 4.00. Exact credit-sum match (28 =
    // 2+2+10+4+10).
    {
      kind: 'block',
      name: 'Bloc 2 (Pratique BA3-BA4)',
      courses: [
        "Advanced CAO and Integrated Modeling DIM",
        "Stereotomy",
        "Studio BA3",
        "Theory and techniques of architectural figuration",
        "Studio BA4",
      ],
    },
    // Art. 7 al. 2: "SHS et MGT transversal" bloc, 8 credits, weighted
    // average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 3 "Branches théoriques" (3rd year, 28 credits),
    // Bloc 4 "Branches pratiques et projets" (3rd year, 24 credits), and
    // Bloc 5 "Projeter ensemble" (8 credits, spans 2nd+3rd year) -- Art. 6
    // and Art. 7 al. 1. The BA5/BA6 courses sum to 56 credits total, but the
    // rulebook's Bloc3+Bloc4+Bloc5 total only 60 (28+24+8), and Bloc5 is
    // known to draw partly from the BA5/BA6 "Studio" credits (which are
    // merged with a "Projeter ensemble" component in this app's simplified
    // course list) -- there isn't enough data here to split them apart
    // exactly, so all three are left out rather than guessed at.
  ],

  // Sourced from the GC section's rulebook 2025-26 (Art. 5-8):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Civil Engineering": [
    ...propedeuticRequirements("Civil Engineering"),
    // Art. 6 al. 1: Bloc 1 "Branches de base", 15 credits, weighted average
    // >= 4.00. Exact credit-sum match (15 = 4+4+3+4).
    {
      kind: 'block',
      name: 'Bloc 1 (Branches de base)',
      courses: [
        "Analysis III",
        "Introduction to optimization and operations research",
        "Probability and statistics",
        "Analysis IV",
      ],
    },
    // Art. 6 al. 2: Bloc 2 "Branches spécifiques A", 17 credits, weighted
    // average >= 4.00. Exact credit-sum match (17 = 5+3+5+4).
    {
      kind: 'block',
      name: 'Bloc 2 (Branches spécifiques A)',
      courses: [
        "Continuum mechanics (for GC)",
        "Engineering a sustainable built environment",
        "Fluids mechanics (for GC)",
        "Structural mechanics (for GC)",
      ],
    },
    // Art. 6 al. 3: Bloc 3 "Branches spécifiques B", 19 credits, weighted
    // average >= 4.00. Exact credit-sum match (19 = 2+4+5+3+5).
    {
      kind: 'block',
      name: 'Bloc 3 (Branches spécifiques B)',
      courses: [
        "Fundamentals of indoor climate",
        "Geology",
        "Introduction to machine learning for engineers",
        "Introduction to transportation systems",
        "Soil mechanics and flow through porous media",
      ],
    },
    // Art. 7 al. 2: Bloc 5 "Projet", 5 credits, weighted average >= 4.00 --
    // a single mandatory 5-credit course, so this is an exact match by
    // construction.
    {
      kind: 'block',
      name: 'Bloc 5 (Projet)',
      courses: ["Project in civil engineering"],
    },
    // Art. 8 al. 2: "SHS et MGT transversal" bloc, 8 credits, weighted
    // average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 4 "Branches spécifiques C" (3rd year, 42 credits --
    // Art. 7 al. 1) and Bloc 6 "Branches à option" (6 credits -- Art. 7 al.
    // 3) are both elective pools (every course in this app's "Block 4"
    // bloc is marked `optional`), so which specific courses count varies
    // per student -- this app's BlockRequirement type assumes a fixed,
    // always-present course list, which doesn't fit an elective pool. Bloc
    // 7 "Projeter ensemble" (8 credits, spans 2nd+3rd year -- Art. 8 al. 1)
    // isn't identifiable from the course list available here either.
  ],

  // Sourced from the SC section's rulebook 2025-26 (Art. 5-8):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Communication Systems": [
    ...propedeuticRequirements("Communication Systems"),
    // Art. 6 al. 1: Bloc A, 22 credits, weighted average >= 4.00. Exact
    // credit-sum match (22 = 6+8+8).
    { kind: 'block', name: 'Bloc A', courses: blocDatabase["Communication Systems"]["Block A"] },
    // Art. 6 al. 2: Bloc B, 24 credits, weighted average >= 4.00. Exact
    // credit-sum match (24 = 4+6+8+6).
    { kind: 'block', name: 'Bloc B', courses: blocDatabase["Communication Systems"]["Block B"] },
    // Art. 7 al. 1: Bloc C, 22 credits, weighted average >= 4.00. Exact
    // credit-sum match (22 = 4+6+6+6).
    { kind: 'block', name: 'Bloc C', courses: blocDatabase["Communication Systems"]["Block C"] },
    // Art. 8 al. 1: "SHS et MGT transversal" bloc, 8 credits, weighted
    // average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: the "projets" group (8 credits, individually-passed --
    // Art. 7 al. 2, centered on the optional COM-307 research project) and
    // the "options" group (36 credits, individually-passed -- Art. 8 al.
    // 2) are both elective pools not captured by name in this app's course
    // list.
  ],

  // Sourced from the CGC section's rulebook 2025-26 (Art. 5-9):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  // Chemistry and Chemical Engineering share one section and one rulebook,
  // but the rulebook's 2nd-year partition (three blocks totalling 56
  // credits: 18+23+15) doesn't line up with this app's existing two-bloc
  // grouping for either program, and the entire 3rd year is organized as a
  // "choose 3 of 5 modules" system (Chimie) or a fixed-but-elective set of
  // blocks plus a 6-credit individually-passed group (Génie chimique) --
  // neither resolves to a fixed course list with the data available here.
  "Chemistry": [
    ...propedeuticRequirements("Chemistry"),
    // Art. 9: "SHS et MGT transversal" bloc, 8 credits, weighted average
    // >= 4.00. The only bachelor-cycle requirement precise enough to model
    // for this program right now -- see the comment above for what's missing.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
  ],

  // See the "Chemistry" entry above -- same section, same rulebook, same
  // gap (the CGC rulebook's block/module structure doesn't resolve to a
  // fixed course list for either program with the data available here).
  "Chemical Engineering": [
    ...propedeuticRequirements("Chemical Engineering"),
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
  ],

  // Sourced from the EL section's rulebook 2025-26 (Art. 5-8):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Electrical and Electronics Engineering": [
    ...propedeuticRequirements("Electrical and Electronics Engineering"),
    // Art. 6 al. 2: Bloc 2 "Matières spécifiques", 30 credits, weighted
    // average >= 4.00. Exact credit-sum match (30 = 3+3+4+3+3+4+3+3+4).
    { kind: 'block', name: 'Bloc 2 (Matières spécifiques)', courses: blocDatabase["Electrical and Electronics Engineering"]["Block 2"] },
    // Art. 7 al. 1: Bloc 3 "Tronc commun", 31 credits, weighted average >=
    // 4.00. Exact credit-sum match (31 = 4+4+4+4+4+4+7).
    { kind: 'block', name: 'Bloc 3 (Tronc commun)', courses: blocDatabase["Electrical and Electronics Engineering"]["Block 3"] },
    // Art. 8: Bloc 5 "SHS et MGT transversal", 8 credits (4 in 2nd year, 4
    // in 3rd year), weighted average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 1 "Sciences de base" (2nd year, 27 credits -- Art.
    // 6 al. 1) -- the most plausible course list (this app's "Block 1"
    // bloc) sums to only 25 credits, a 2-credit gap that couldn't be
    // resolved from the data available here. Groupe 1 "Options" (3rd year,
    // 9 credits minimum, individually-passed -- Art. 7 al. 2) and Bloc 4
    // "Orientations" (3rd year, 15 credits, master-prep specialization
    // courses -- Art. 7 al. 3) are both elective and not captured by name
    // in this app's course list.
  ],

  // Sourced from the SIE section's rulebook 2025-26 (Art. 5-8):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Environmental Sciences and Engineering": [
    ...propedeuticRequirements("Environmental Sciences and Engineering"),
    // Art. 6 al. 2: Bloc 2 "Sciences de l'environnement I", 20 credits,
    // weighted average >= 4.00. Exact credit-sum match (20 = 5+5+5+5).
    { kind: 'block', name: "Bloc 2 (Sciences de l'environnement I)", courses: blocDatabase["Environmental Sciences and Engineering"]["Block 2"] },
    // Art. 6 al. 3: Bloc 3 "Sciences de l'ingénieur I", 15 credits,
    // weighted average >= 4.00. Exact credit-sum match (15 = 6+4+5).
    { kind: 'block', name: "Bloc 3 (Sciences de l'ingénieur I)", courses: blocDatabase["Environmental Sciences and Engineering"]["Block 3"] },
    // Art. 7 al. 2: Bloc 5 "Sciences de l'ingénieur II", 21 credits,
    // weighted average >= 4.00. Exact credit-sum match (21 = 5+5+3+3+5).
    { kind: 'block', name: "Bloc 5 (Sciences de l'ingénieur II)", courses: blocDatabase["Environmental Sciences and Engineering"]["Block 5"] },
    // Art. 8 al. 2: "SHS et MGT transversal" bloc, 8 credits, weighted
    // average >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 1 "Sciences de base I" (2nd year, 17 credits --
    // Art. 6 al. 1) and Bloc 4 "Sciences de base et de l'environnement II"
    // (3rd year, 22 credits -- Art. 7 al. 1) -- the most plausible course
    // lists (this app's "Block 1"/"Block 4" blocs) are each 1 credit over
    // (18 and 23 respectively), a gap that couldn't be resolved from the
    // data available here. Bloc 6 "Cours optionnels SIE" (9 credits
    // minimum, elective -- Art. 7 al. 3) and Bloc 7 "Projeter ensemble" (8
    // credits, spans 2nd+3rd year -- Art. 8 al. 1) aren't modeled either.
  ],

  // Sourced from the SV section's rulebook 2025-26 (Art. 5-9):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Life Sciences Engineering": [
    ...propedeuticRequirements("Life Sciences Engineering"),
    // Art. 7 al. 2: Bloc 2 "Sciences du vivant et informatique", 26
    // credits, weighted average >= 4.00. Exact credit-sum match (26 =
    // 4+4+4+3+4+4+3).
    { kind: 'block', name: 'Bloc 2 (Sciences du vivant et informatique)', courses: blocDatabase["Life Sciences Engineering"]["Block 2"] },
    // Art. 9: "SHS et MGT transversal" bloc, 8 credits, weighted average
    // >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 1 "Mathématiques et physique" (2nd year, 30
    // credits -- Art. 7 al. 1) -- the most plausible course list (this
    // app's "Block 1" bloc) sums to only 28 credits, a 2-credit gap that
    // couldn't be resolved from the data available here. Blocs 3-7 (3rd
    // year: "Ingénierie" 16cr, "Bio-Ingénierie" 8cr, "Sciences du vivant"
    // 8cr, "Biologie quantitative et données" 8cr, "Physiologie" 16cr --
    // Art. 8) each have credit targets much smaller than the number of
    // courses this app's corresponding "Block 3"-"Block 7" blocs list,
    // strongly suggesting they're elective pools (choose enough courses to
    // hit the target) rather than fixed mandatory lists -- not modeled.
  ],

  // Sourced from the MX section's rulebook 2025-26 (Art. 5-9):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Materials Science and Engineering": [
    ...propedeuticRequirements("Materials Science and Engineering"),
    // Art. 6 al. 2: Bloc 2 "Bases de la science des matériaux", 19 credits,
    // weighted average >= 4.00. Exact credit-sum match (19 = 4+3+3+2+4+3).
    { kind: 'block', name: 'Bloc 2 (Bases de la science des matériaux)', courses: blocDatabase["Materials Science and Engineering"]["Block 2"] },
    // Art. 8: "SHS et MGT transversal" bloc, 8 credits, weighted average
    // >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 1 "Sciences de base" (2nd year, 37 credits -- Art.
    // 6 al. 1) -- the most plausible course list (this app's "Block 1"
    // bloc) sums to only 35 credits, a 2-credit gap that couldn't be
    // resolved from the data available here. Bloc 3 "Approfondissement
    // matériaux" (3rd year, 56 credits -- Art. 7) draws from a 15-course
    // list (this app's "Block 3" bloc) whose total credit weight wasn't
    // verified against that target -- left out rather than guessed at.
  ],

  // Sourced from the GM section's rulebook 2025-26 (Art. 5-9):
  // https://www.epfl.ch/education/studies/en/rules-and-procedures/study_plans/
  "Mechanical Engineering": [
    ...propedeuticRequirements("Mechanical Engineering"),
    // Art. 6 al. 2: Bloc 2, 23 credits, weighted average >= 4.00. Exact
    // credit-sum match (23 = 4+4+3+4+4+4).
    { kind: 'block', name: 'Bloc 2', courses: blocDatabase["Mechanical Engineering"]["Block 2"] },
    // Art. 9: Bloc 6 "SHS et MGT transversal", 8 credits, weighted average
    // >= 4.00.
    {
      kind: 'block',
      name: 'SHS & MGT transversal',
      courses: [
        "SHS: Bachelor cycle BA3",
        "SHS: Bachelor cycle BA4",
        "SHS: Bachelor cycle BA5",
        "SHS: Bachelor cycle BA6",
      ],
    },
    // Not modeled: Bloc 1 (2nd year, 33 credits -- Art. 6 al. 1) -- the
    // most plausible course list (this app's "Block 1" bloc) sums to only
    // 32 credits, a 1-credit gap that couldn't be resolved from the data
    // available here. Bloc 3 (3rd year, 38 credits -- Art. 8 al. 1) and
    // Bloc 5 (3rd year, 9 credits -- Art. 8 al. 3) weren't verified against
    // this app's "Block 3"/"Block 5" blocs' credit totals; Bloc 4 "Options"
    // (9 credits minimum, elective -- Art. 7 al. 1 and Art. 8 al. 2) is a
    // variable pool and isn't modeled either.
  ],
};

/**
 * Returns the name of the group requirement a course would count toward,
 * for the given bachelor -- or null if it's not part of any group pool.
 * Unlike block courses (mandatory, auto-added with their semester), group
 * pools are all electives, so this is used to hint at the connection
 * *before* a course is added -- e.g. tagging it in the elective search
 * results, alongside the bloc chip BlocDatabase.ts already provides.
 */
export function getGroupForCourse(bachelor: string, courseName: string): string | null {
  const requirements = requirementsDatabase[bachelor];
  if (!requirements) return null;
  for (const req of requirements) {
    if (req.kind === 'group' && req.courses.includes(courseName)) return req.name;
  }
  return null;
}

export default requirementsDatabase;
