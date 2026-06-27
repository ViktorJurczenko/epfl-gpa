import { useState } from 'react';
import AutoCompleteField from './AutoCompleteField';
import AccordionSelect from './AccordionSelect';
import IncrementField from './IncrementField';
import bachelorDatabase from './BachelorDatabase';

// List of EPFL Bachelor programs
const epflBachelors: string[] = Object.keys(bachelorDatabase);

// List of semesters (BA1 to BA6)
const semesters: string[] = ["BA1", "BA2", "BA3", "BA4", "BA5", "BA6"];

// Interface for a course with a grade
interface CourseWithGrade {
  name: string;
  credits: number;
  grade: number;
  disabled: boolean;
}

// Interface for a semester entry (Bachelor + Semester + Courses)
interface SemesterEntry {
  bachelor: string;
  semester: string;
  courses: CourseWithGrade[];
}

function App() {
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);
  const [weightedAverage, setWeightedAverage] = useState<number | null>(null);

  // Compute the weighted average across all entries
  const computeWeightedAverage = (entries: SemesterEntry[]) => {
    if (entries.length === 0) {
      setWeightedAverage(null);
      return;
    }

    let totalWeightedSum = 0;
    let totalCredits = 0;

    entries.forEach(entry => {
      entry.courses.forEach(course => {
        if(!course.disabled) {
          totalWeightedSum += course.grade * course.credits;
          totalCredits += course.credits;
        }
      });
    });

    if (totalCredits === 0) {
      setWeightedAverage(null);
      return;
    }

    const average = totalWeightedSum / totalCredits;
    setWeightedAverage(parseFloat(average.toFixed(3)));
  };

  // Load courses for a given Bachelor + semester, adding or refreshing its entry
  const loadSemester = (bachelor: string, semester: string) => {
    if (!bachelor || !semester) return;

    const courses = bachelorDatabase[bachelor]?.[semester] || [];
    const initializedCourses: CourseWithGrade[] = courses.map(course => ({
      ...course,
      grade: 4.0, // Default grade
      disabled: false,
    }));

    // Check if this semester entry already exists
    const existingEntryIndex = semesterEntries.findIndex(
      entry => entry.bachelor === bachelor && entry.semester === semester
    );

    const updatedEntries =
      existingEntryIndex >= 0
        ? // Update existing entry
          semesterEntries.map((entry, index) =>
            index === existingEntryIndex ? { ...entry, courses: initializedCourses } : entry
          )
        : // Add new entry
          [...semesterEntries, { bachelor, semester, courses: initializedCourses }];

    setSemesterEntries(updatedEntries);
    computeWeightedAverage(updatedEntries);
  };

  // Select a Bachelor and (re)load its courses if a semester is already chosen
  const handleSelectBachelor = (bachelor: string) => {
    setSelectedBachelor(bachelor);
    loadSemester(bachelor, selectedSemester);
  };

  // Select a semester and (re)load its courses if a Bachelor is already chosen
  const handleSelectSemester = (semester: string) => {
    setSelectedSemester(semester);
    loadSemester(selectedBachelor, semester);
  };

  // Toggle the disabled status of a course
  const toggleCourseDisabled = (bachelor: string, semester: string, courseIndex: number) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        const updatedCourses = [...entry.courses];
        updatedCourses[courseIndex].disabled = !updatedCourses[courseIndex].disabled;
        return { ...entry, courses: updatedCourses };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
    computeWeightedAverage(updatedEntries);
  };

  // Update the grade for a specific course
  const handleGradeChange = (bachelor: string, semester: string, courseIndex: number, newGrade: number) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        const updatedCourses = [...entry.courses];
        updatedCourses[courseIndex].grade = newGrade;
        return { ...entry, courses: updatedCourses };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
    computeWeightedAverage(updatedEntries);
  };

  // Remove a semester entry
  const handleRemoveSemester = (bachelor: string, semester: string) => {
    const updatedEntries = semesterEntries.filter(
      entry => !(entry.bachelor === bachelor && entry.semester === semester)
    );
    setSemesterEntries(updatedEntries);
    computeWeightedAverage(updatedEntries);
  };

  return (
    <div className="container mt-4">
      <h1 className="text-center mb-4">EPFL Grade Average Calculator</h1>

      {/* Bachelor Selection */}
      <div className="mb-4">
        <h3>Select Bachelor</h3>
        <AutoCompleteField
          suggestions={epflBachelors}
          placeholder="Search for a Bachelor..."
          selectedItem={selectedBachelor}
          setSelectedItem={handleSelectBachelor}
        />
        {selectedBachelor && (
          <p className="mt-2">Selected Bachelor: <strong>{selectedBachelor}</strong></p>
        )}
      </div>

      {/* Semester Selection */}
      <div className="mb-4">
        <h3>Select Semester</h3>
        <AccordionSelect
          items={semesters}
          header="Select a semester"
          selectedItem={selectedSemester}
          setSelectedItem={handleSelectSemester}
        />
      </div>

      {/* Semester Entries with Courses and Grades */}
      <div className="mb-4">
        <h3>Added Semesters and Grades</h3>
        {semesterEntries.length === 0 ? (
          <p>No semesters added yet. Select a Bachelor and semester to get started.</p>
        ) : (
          semesterEntries.map((entry, ) => (
            <div key={`${entry.bachelor}-${entry.semester}`} className="mb-4 p-3 border rounded">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h4>{entry.bachelor} - {entry.semester}</h4>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => handleRemoveSemester(entry.bachelor, entry.semester)}
                >
                  Remove Semester
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-bordered">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Credits</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.courses.map((course, courseIndex) => (
                      <tr 
                        key={courseIndex}
                        className={course.disabled ? "opacity-50" : ""} // Fade out disabled courses
                      >
                        <td>{course.name}</td>
                        <td>{course.credits}</td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <IncrementField
                              value={course.grade}
                              setValue={(newGrade) => handleGradeChange(entry.bachelor, entry.semester, courseIndex, newGrade)}
                            />
                            <button
                              className={`btn btn-sm ${course.disabled ? "btn-success" : "btn-warning"}`}
                              onClick={() => toggleCourseDisabled(entry.bachelor, entry.semester, courseIndex)}
                            >
                              {course.disabled ? "Enable" : "Disable"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Weighted Average */}
      <div className="mt-4">
        <h3>Weighted Average Grade</h3>
        {weightedAverage !== null ? (
          <p className="fs-4">
            Your weighted average grade is: <strong>{weightedAverage}</strong>
          </p>
        ) : (
          <p>No grades to compute average.</p>
        )}
      </div>
    </div>
  );
}

export default App;
