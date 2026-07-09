// BlocDatabase.ts
// Maps each EPFL bachelor program to its official blocs and the courses in each.
// Sourced from edu.epfl.ch/studyplan (2025-26 study plans).
//
// Only actual numbered/lettered bloc headings are included ("Block 1", "Block A", etc.).
// Sections named "Group options", "Transverse block HSS", "Specializations", etc. are excluded.
// Course names match exactly those in BachelorDatabase.tsx.
//
// Propedeutics blocs (BA1-BA2) are prefixed with "Propedeutics" to distinguish from
// bachelor-cycle blocs that share the same numbering (e.g. both use "Block 1").
// A bloc may span multiple semesters — matching is done across all SemesterEntries.

export type BlocMap = Record<string, string[]>; // bloc label → course names

const blocDatabase: Record<string, BlocMap> = {

  "Architecture": {
    "Propedeutics Block 1": [
      "Architectural Tomography",
      "Building technology I",
      "Digital models",
      "Geometry for architects I",
      "Mathematics",
      "Building physics",
      "Building technology II",
      "Geometry for architects II",
    ],
    "Propedeutics Block 2": [
      "Architectural theory, initiation",
      "Fundamentals of figurative arts",
      "History of Architecture I, II",
      "Studio BA1",
      "Studio BA2",
      "Why do we live together?",
    ],
    "Block 1": [
      "Building technology III",
      "History of architecture III/IV",
      "Public law for architects",
      "Building technology IV",
      "History of Architecture V/VI",
      "Urban and territorial analysis",
    ],
    "Block 2": [
      "Advanced CAO and Integrated Modeling DIM",
      "Stereotomy",
      "Studio BA3",
      "Theory and techniques of architectural figuration",
      "Studio BA4",
    ],
    "Block 3": [
      "Architecture in the age of acceleration",
      "Building technology V",
      "Constructing the view: built images",
      "Theory of urbanism",
      "Building technology VI",
      "Construction project management",
      "Designing built heritage: Tools and methods",
      "History of park and garden design",
      "Introduction to computational architecture",
    ],
    "Block 4": [
      "Studio BA5",
      "Studio BA6",
    ],
  },

  "Civil Engineering": {
    "Propedeutics Block 1": [
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Drawing structures",
      "General chemistry",
      "Information, Computation, Communication",
      "Fundamentals of geomatics",
      "Materials",
      "Programming and software development for engineers",
      "Statics (for GC)",
    ],
    "Block 1": [
      "Analysis III",
      "Introduction to optimization and operations research",
      "Probability and statistics",
      "Analysis IV",
    ],
    "Block 2": [
      "Continuum mechanics (for GC)",
      "Engineering a sustainable built environment",
      "Fluids mechanics (for GC)",
      "Structural mechanics (for GC)",
    ],
    "Block 3": [
      "Fundamentals of indoor climate",
      "Geology",
      "Introduction to machine learning for engineers",
      "Introduction to transportation systems",
      "Soil mechanics and flow through porous media",
    ],
    "Block 4": [
      "Hydraulic engineering and infrastructures",
      "Numerical analysis",
      "Reinforced concrete structures",
      "Rock mechanics",
      "Traffic engineering",
      "Urban thermodynamics",
      "Design of steel structures",
      "Geotechnical engineering",
      "Numerical modelling of solids and structures",
      "Urban public transport systems",
    ],
    "Block 5": [
      "Project in civil engineering",
    ],
    "Block 6": [
      "Dimensioning of Timber structures",
      "Estimation methods",
      "Hydrology for engineers",
      "Data Science for infrastructure condition monitoring",
      "Geographic information system (GIS)",
      "Heat and mass transfer",
      "Numerical representation / BIM",
      "Signals, instruments and systems",
    ],
  },

  "Communication Systems": {
    "Propedeutics Block 1": [
      "Advanced information, computation, communication I",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Advanced information, computation, communication II",
      "Analysis II",
    ],
    "Propedeutics Block 2": [
      "Introduction to programming",
      "Fundamentals of digital systems",
      "Practice of object-oriented programming",
    ],
    "Block A": [
      "Analysis III (for IC)",
      "Algorithms I",
      "Signal processing",
    ],
    "Block B": [
      "General physics: electromagnetism",
      "Probability and statistics (for IC)",
      "Computer systems",
      "Introduction to machine learning",
    ],
    "Block C": [
      "Algebra",
      "Computer security and privacy",
      "Stochastic models in communication",
      "Principles of digital communications",
    ],
  },

  "Chemistry": {
    "Propedeutics Block 1": [
      "Advanced general chemistry I",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Advanced general chemistry II",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Chemistry Laboratory Work I",
      "Chemistry Laboratory Work II",
      "Information, Computation, Communication",
    ],
    "Block 1": [
      "Chemistry of elements s and p",
      "Organic chemistry laboratory work",
      "Organic functions and reactions I",
      "Analytical separation methods",
      "Coordination chemistry",
      "Experimental analytical chemistry",
      "Organometallic chemistry",
    ],
    "Block 2": [
      "General physics: electromagnetism",
      "Quantum chemistry",
      "Mathematical methods in chemistry",
      "Practical programming in Chemistry",
      "Spectroscopy",
      "Statistical mechanics for chemistry",
    ],
    "Block 3": [
      "Biochemistry",
      "Introduction to chemical engineering",
      "Probability and statistics",
      "Introduction to chemical engineering Laboratory Works",
      "Introduction to transport phenomena",
    ],
    "Block 4": [
      "Dynamics and kinetics",
      "Experimental physical chemistry",
      "Modeling lab",
      "Organic functions and reactions II",
      "Preparative chemistry I",
      "Structural analysis",
    ],
  },

  "Chemical Engineering": {
    "Propedeutics Block 1": [
      "Advanced general chemistry I",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Advanced general chemistry II",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Chemistry Laboratory Work I",
      "Chemistry Laboratory Work II",
      "Information, Computation, Communication",
    ],
    "Block 1": [
      "Chemistry of elements s and p",
      "Organic chemistry laboratory work",
      "Organic functions and reactions I",
      "Analytical separation methods",
      "Coordination chemistry",
      "Experimental analytical chemistry",
      "Organometallic chemistry",
    ],
    "Block 2": [
      "General physics: electromagnetism",
      "Quantum chemistry",
      "Mathematical methods in chemistry",
      "Practical programming in Chemistry",
      "Spectroscopy",
      "Statistical mechanics for chemistry",
    ],
    "Block 3": [
      "Biochemistry",
      "Introduction to chemical engineering",
      "Probability and statistics",
      "Introduction to chemical engineering Laboratory Works",
      "Introduction to transport phenomena",
    ],
    "Block 4": [
      "Dynamics and kinetics",
      "Electrochemistry of solutions",
      "Modeling lab",
      "Structural analysis",
      "Experimental physical chemistry",
    ],
    "Block 5": [
      "Fluid mechanics and transport phenomena",
      "Biochemical engineering",
      "Bioreactor modeling and simulation",
      "Fundamentals of separation processes",
      "Numerical methods",
    ],
    "Block 6": [
      "Chemical process control",
      "Chemical engineering practice",
      "Energy systems engineering",
      "The engineering of chemical reactions",
      "Unit operation and process technology",
    ],
  },

  "Computer Science": {
    "Propedeutics Block 1": [
      "Advanced information, computation, communication I",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Advanced information, computation, communication II",
      "Analysis II",
    ],
    "Propedeutics Block 2": [
      "Introduction to programming",
      "Fundamentals of digital systems",
      "Practice of object-oriented programming",
    ],
    "Block A": [
      "Analysis III (for IC)",
      "Software construction",
      "Algorithms I",
    ],
    "Block B": [
      "Probability and statistics (for IC)",
      "Computer architecture",
      "Computer systems",
    ],
    "Block C": [
      "Computer security and privacy",
      "Data-intensive systems",
      "Theory of computation",
    ],
  },

  "Electrical and Electronics Engineering": {
    "Propedeutics Block 1": [
      "Analysis I",
      "Electrical engineering science & technology",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Information, Computation, Communication",
      "Circuits and systems",
      "Introduction to mechanical design",
      "Materials: from chemistry to properties",
      "Project oriented programming",
    ],
    "Block 1": [
      "Analysis III",
      "General physics: electromagnetism",
      "Probability and statistics",
      "Analysis IV (for EL, GM, MX)",
      "General physics: quanta",
      "Numerical analysis",
    ],
    "Block 2": [
      "Data science for engineers with Python",
      "Electromagnetics I: Transmission lines and waves",
      "Electronics I",
      "Logic systems (for EL)",
      "Electromagnetics II: field computation",
      "Electronics II (for EL)",
      "Elements of statistics for data science",
      "Microcontrollers and digital systems",
      "Signals and systems (for EL)",
    ],
    "Block 3": [
      "Control systems + TP",
      "Digital systems design",
      "Energy conversion",
      "Microprogrammed Embedded Systems",
      "Signal processing",
      "Matrix analysis",
      "Project in Electrical Engineering",
    ],
  },

  "Environmental Sciences and Engineering": {
    "Propedeutics Block 1": [
      "Advanced general chemistry",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Introduction to environmental engineering",
      "Biology",
      "Fundamentals of geomatics",
      "Information, Computation, Communication",
      "Probability and statistics",
    ],
    "Block 1": [
      "Analysis III",
      "General physics: electromagnetism",
      "Analysis IV",
      "Fluid mechanics (for SIE)",
    ],
    "Block 2": [
      "Environmental chemistry",
      "Soil sciences",
      "Fundamentals in ecology",
      "Microbiology for engineers",
    ],
    "Block 3": [
      "Computational methods and tools",
      "Estimation methods",
      "Geographic information system (GIS)",
    ],
    "Block 4": [
      "Environmental and construction law",
      "Hydrology for engineers",
      "Numerical analysis",
      "Environmental system analysis and assessment",
      "Physics and chemistry of the atmosphere",
    ],
    "Block 5": [
      "Hydraulic engineering and infrastructures",
      "Treatment and valorization of water and waste",
      "Introduction to control of dynamical systems",
      "Remote sensing",
      "Signals, instruments and systems",
    ],
    "Block 6": [
      "Introduction to optimization and operations research",
      "Pollutants analysis in the environment",
      "Prototyping at the interface between disciplines",
      "Aquatic ecosystems",
      "Construction contracts and liability",
      "Introduction to machine learning",
      "Urban and regional planning and Management",
    ],
  },

  "Life Sciences Engineering": {
    "Propedeutics Block 1": [
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "General chemistry for SV",
      "Information, Computation, Communication",
      "Bio-organic chemistry",
      "General Biology",
      "Object oriented programming",
    ],
    "Block 1": [
      "Analysis III (for SV, MT)",
      "General physics: electromagnetism",
      "Probability and statistics (for SV)",
      "Analysis IV (for SV, MT)",
      "Biological data science I: statistical learning",
      "Fluid mechanics (for SV)",
      "Numerical analysis",
    ],
    "Block 2": [
      "Applied software engineering for life sciences",
      "Biological chemistry I",
      "Cellular and molecular biology I",
      "Integrated labo in Life sciences I",
      "Biological chemistry II",
      "Cellular and molecular biology II",
      "Integrated labo in Life sciences II",
    ],
    "Block 3": [
      "Dynamical systems in biology",
      "Electrical systems and electronics I",
      "Signals and systems I (for SV)",
      "Signals and systems II (for SV)",
    ],
    "Block 4": [
      "Cell and developmental biology for engineers",
      "Structural mechanics for SV",
      "Electrical systems and electronics II",
      "Immunoengineering",
      "Synthetic biology",
    ],
    "Block 5": [
      "Immunology",
      "Morphology I",
      "Neuroscience",
      "Microbiology",
      "Morphology II",
      "Oncology",
    ],
    "Block 6": [
      "Biological data science II: machine learning",
      "Genetics and genomics",
      "Mechanics of cells and tissues",
      "Randomness and information in biological data",
    ],
    "Block 7": [
      "Bachelor project in Life sciences",
      "Genomic solutions to sustainable development",
      "Physiology by systems",
      "Physiology lab I",
      "Physiology lab II",
    ],
  },

  "Materials Science and Engineering": {
    "Propedeutics Block 1": [
      "Advanced general chemistry",
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
      "Introduction to materials science",
    ],
    "Propedeutics Block 2": [
      "Information, Computation, Communication",
      "Electrical engineering science and technology (Spring)",
      "Introduction to mechanical design",
    ],
    "Block 1": [
      "Analysis III",
      "General physics: electromagnetism",
      "Organic chemistry",
      "Probability and statistics for materials science",
      "Thermodynamics for materials science",
      "Analysis IV (for EL, GM, MX)",
      "Biology for engineers",
      "General physics: quanta",
      "Numerical analysis",
    ],
    "Block 2": [
      "Continuum mechanics",
      "Materials mechanics",
      "Metals and alloys",
      "Practice in materials",
      "Rheology and fluid mechanics",
      "Structure of materials",
    ],
    "Block 3": [
      "Ceramic and colloidal processing",
      "Deformation of materials",
      "Finite element theory and practice",
      "Functional properties of materials",
      "Introduction to microscopy + Laboratory work",
      "Polymer composites + Laboratory Work",
      "Polymer science + TP",
      "Surfaces and interfaces",
      "Building materials + Laboratory work",
      "Corrosion and protection of metals + Laboratory Work",
      "Crystalline materials: structures and properties",
      "Introduction to atomic-scale modeling",
      "Materials project",
      "Phase transformations",
      "Sustainability and materials",
    ],
  },

  "Mechanical Engineering": {
    "Propedeutics Block 1": [
      "Analysis I",
      "General physics: mechanics",
      "Linear Algebra",
      "Analysis II",
      "General physics: thermodynamics",
    ],
    "Propedeutics Block 2": [
      "Electrical engineering science & technology",
      "Materials: from chemistry to properties",
      "Mechanical construction I (for ME)",
      "Information, Computation, Communication",
      "Introduction to structural mechanics",
      "Mechanical construction II (for ME)",
    ],
    "Block 1": [
      "Analysis III",
      "General physics: electromagnetism",
      "Mechanics of structures (for GM)",
      "Thermodynamics and energetics I",
      "Analysis IV (for EL, GM, MX)",
      "Numerical analysis",
      "Probability and statistics",
      "Sustainable products and supply chains",
    ],
    "Block 2": [
      "Mechanical behaviour of materials",
      "Programmation pour ingénieur",
      "Dynamical systems",
      "Fluid mechanics (for GM)",
      "Industrial production processes",
      "Mechanical systems",
    ],
    "Block 3": [
      "Control systems + TP",
      "Electrical machines (for ME)",
      "Electronics",
      "Finite element method",
      "Foundations of artificial intelligence",
      "Introduction to optimization and operations research",
      "Mechanical vibrations",
      "Product development and engineering design",
      "Dynamical effects in mechanical design",
      "Heat and mass transfer",
      "Solid mechanics",
    ],
    "Block 4": [
      "Compressible-fluid dynamics",
      "Discrete-time control of dynamical systems",
      "Discretization methods in fluids",
      "Elements of statistics for data science",
      "Experimental methods in biomechanics",
      "Finite element modelling and simulation",
      "General physics: quanta",
      "Introduction to turbomachinery",
      "Matrix analysis",
      "Microinformatique (pour GM)",
      "Thermodynamics and energetics II",
    ],
    "Block 5": [
      "Concurrent engineering project",
      "Measurement techniques",
    ],
  },

  // Mathematics, Microengineering, and Physics do not use numbered/lettered
  // bloc headings in their official study plans.
  "Mathematics": {},
  "Microengineering": {},
  "Physics": {},
};

/**
 * Returns the bloc name for a course within a given bachelor program,
 * or null if the course is not assigned to any bloc.
 */
export function getBlocForCourse(bachelor: string, courseName: string): string | null {
  const blocs = blocDatabase[bachelor];
  if (!blocs) return null;
  for (const [blocName, courses] of Object.entries(blocs)) {
    if (courses.includes(courseName)) return blocName;
  }
  return null;
}

/**
 * Returns the ordered list of bloc names defined for a bachelor program.
 */
export function getBlocsForBachelor(bachelor: string): string[] {
  return Object.keys(blocDatabase[bachelor] ?? {});
}

/**
 * Display label for a bloc name, using EPFL's "Bloc" spelling.
 * The "Propedeutics" prefix is stripped since it's clear from context.
 *   "Propedeutics Block 1" → "Bloc 1"
 *   "Block A"              → "Bloc A"
 *   "Block 2"              → "Bloc 2"
 */
export function formatBlocChip(blocName: string): string {
  return blocName.replace("Propedeutics Block", "Bloc").replace("Block", "Bloc");
}

export default blocDatabase;
