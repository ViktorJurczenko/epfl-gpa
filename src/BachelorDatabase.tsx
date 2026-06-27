// Define the structure for a course
interface Course {
  name: string;
  credits: number;
}

// Define the structure for a semester (BA1, BA2, etc.)
interface Semester {
  [key: string]: Course[];
}

// Define the structure for a Bachelor
interface Bachelor {
  [key: string]: Semester;
}

// Database of all Bachelors, semesters, and courses
const bachelorDatabase: Bachelor = {
  "Architecture": {
    BA1: [
      { name: "Mathematics I", credits: 6 },
      { name: "Physics I", credits: 4 },
      { name: "Introduction to Architecture", credits: 8 },
    ],
    BA2: [
      { name: "Mathematics II", credits: 6 },
      { name: "History of Architecture", credits: 4 },
      { name: "Design Studio I", credits: 10 },
    ],
    BA3: [
      { name: "Structures I", credits: 6 },
      { name: "Urban Design", credits: 6 },
      { name: "Design Studio II", credits: 10 },
    ],
    BA4: [
      { name: "Structures II", credits: 6 },
      { name: "Building Technology", credits: 6 },
      { name: "Design Studio III", credits: 10 },
    ],
    BA5: [
      { name: "Landscape Architecture", credits: 6 },
      { name: "Digital Tools", credits: 4 },
      { name: "Design Studio IV", credits: 12 },
    ],
    BA6: [
      { name: "Thesis Project", credits: 18 },
      { name: "Professional Practice", credits: 4 },
    ],
  },
  "Civil Engineering": {
    BA1: [
      { name: "Mathematics I", credits: 6 },
      { name: "Physics I", credits: 4 },
      { name: "Introduction to Civil Engineering", credits: 6 },
    ],
    BA2: [
      { name: "Mathematics II", credits: 6 },
      { name: "Mechanics I", credits: 6 },
      { name: "Materials Science", credits: 4 },
    ],
    BA3: [
      { name: "Structural Analysis", credits: 6 },
      { name: "Hydraulics", credits: 6 },
      { name: "Geotechnics", credits: 4 },
    ],
    BA4: [
      { name: "Concrete Structures", credits: 6 },
      { name: "Steel Structures", credits: 6 },
      { name: "Transportation Engineering", credits: 4 },
    ],
    BA5: [
      { name: "Environmental Engineering", credits: 6 },
      { name: "Project Management", credits: 4 },
      { name: "Design Project", credits: 8 },
    ],
    BA6: [
      { name: "Bachelor Thesis", credits: 12 },
      { name: "Internship", credits: 8 },
    ],
  },
  "Computer Science": {
    BA1: [
      { name: "Analysis I", credits: 6 },
      { name: "Physics", credits: 6 },
      { name: "Linear Algebra I", credits: 6 },
      { name: "AICC I", credits: 7 },
      { name: "Introduction to Programming", credits: 5 },
    ],
    BA2: [
      { name: "Analysis II", credits: 6 },
      { name: "AICC II", credits: 7 },
      { name: "FDS", credits: 7 },
      { name: "POO", credits: 9 },
      { name: "Durabilité", credits: 2 },
    ],
    BA3: [
      { name: "Analysis III", credits: 6 },
      { name: "Probility - Statistics", credits: 6 },
      { name: "Software Construction", credits: 8 },
      { name: "Computer Architecture", credits: 8 },
      { name: "Electromagnetism", credits: 4 },
    ],
    BA4: [
      { name: "Computer Systems", credits: 8 },
      { name: "Algorithm I", credits: 8 },
      { name: "IML", credits: 6 },
      { name: "Signal Processing", credits: 8 },
      { name: "Analysis IV", credits: 4 },
    ],
    BA5: [
      { name: "Stochastic models", credits: 6 },
      { name: "Software in Enterprise", credits: 8 },
      { name: "Making intelligent Things A", credits: 12}
    ],
    BA6: [
      { name: "Bachelor Thesis", credits: 12 },
      { name: "Electives", credits: 8 },
    ],
  },
  "Environmental Sciences and Engineering": {
    BA1: [
      { name: "Mathematics I", credits: 6 },
      { name: "Chemistry I", credits: 6 },
      { name: "Introduction to Environmental Sciences", credits: 4 },
    ],
    BA2: [
      { name: "Mathematics II", credits: 6 },
      { name: "Physics I", credits: 4 },
      { name: "Ecology", credits: 6 },
    ],
    BA3: [
      { name: "Environmental Chemistry", credits: 6 },
      { name: "Hydrology", credits: 6 },
      { name: "Fieldwork", credits: 4 },
    ],
    BA4: [
      { name: "Pollution Control", credits: 6 },
      { name: "Sustainable Development", credits: 4 },
      { name: "Environmental Modeling", credits: 6 },
    ],
    BA5: [
      { name: "Climate Change", credits: 6 },
      { name: "Environmental Policy", credits: 4 },
      { name: "Research Project", credits: 8 },
    ],
    BA6: [
      { name: "Bachelor Thesis", credits: 12 },
      { name: "Internship", credits: 8 },
    ],
  },
  "Materials Science and Engineering": {
    BA1: [
      { name: "Mathematics I", credits: 6 },
      { name: "Physics I", credits: 4 },
      { name: "Introduction to Materials Science", credits: 6 },
    ],
    BA2: [
      { name: "Mathematics II", credits: 6 },
      { name: "Chemistry I", credits: 6 },
      { name: "Mechanics of Materials", credits: 4 },
    ],
    BA3: [
      { name: "Thermodynamics", credits: 6 },
      { name: "Crystallography", credits: 4 },
      { name: "Materials Characterization", credits: 6 },
    ],
    BA4: [
      { name: "Polymers", credits: 6 },
      { name: "Metals and Alloys", credits: 6 },
      { name: "Ceramics", credits: 4 },
    ],
    BA5: [
      { name: "Composite Materials", credits: 6 },
      { name: "Materials Processing", credits: 6 },
      { name: "Project in Materials Science", credits: 6 },
    ],
    BA6: [
      { name: "Bachelor Thesis", credits: 12 },
      { name: "Electives", credits: 8 },
    ],
  },
  "Mechanical Engineering": {
    BA1: [
      { name: "Mathematics I", credits: 6 },
      { name: "Physics I", credits: 4 },
      { name: "Introduction to Mechanical Engineering", credits: 6 },
    ],
    BA2: [
      { name: "Mathematics II", credits: 6 },
      { name: "Mechanics I", credits: 6 },
      { name: "Thermodynamics", credits: 4 },
    ],
    BA3: [
      { name: "Fluid Mechanics", credits: 6 },
      { name: "Mechanics of Materials", credits: 6 },
      { name: "Machine Design", credits: 6 },
    ],
    BA4: [
      { name: "Control Systems", credits: 6 },
      { name: "Manufacturing Processes", credits: 6 },
      { name: "Dynamics", credits: 4 },
    ],
    BA5: [
      { name: "Robotics", credits: 6 },
      { name: "Mechatronics", credits: 6 },
      { name: "Design Project", credits: 8 },
    ],
    BA6: [
      { name: "Bachelor Thesis", credits: 12 },
      { name: "Internship", credits: 8 },
    ],
  },
};

export default bachelorDatabase;