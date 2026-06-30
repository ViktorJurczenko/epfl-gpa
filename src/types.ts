// Shared domain types for course/semester data. Pulled out of App.tsx so
// Calculator.tsx and scenarios.ts can both depend on them without either one
// having to import the other.

// A course once it's been added to a semester, with a grade and on/off state.
export interface CourseWithGrade {
  name: string;
  credits: number;
  grade: number;
  disabled: boolean;
  optional?: boolean;
}

// A Bachelor + Semester + the courses added to it.
export interface SemesterEntry {
  bachelor: string;
  semester: string;
  courses: CourseWithGrade[];
}
