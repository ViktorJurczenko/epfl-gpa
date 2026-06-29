import { useMemo, useState } from 'react';
import HomePage from './HomePage';
import AutoCompleteField from './AutoCompleteField';
import SemesterAdder from './SemesterAdder';
import IncrementField from './IncrementField';
import Button from './Button';
import ToggleCourseButton from './ToggleCourseButton';
import SummaryBar from './SummaryBar';
import bachelorDatabase from './BachelorDatabase';
import type { Course } from './BachelorDatabase';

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
  optional?: boolean;
}

// Interface for a semester entry (Bachelor + Semester + Courses)
interface SemesterEntry {
  bachelor: string;
  semester: string;
  courses: CourseWithGrade[];
}

function App() {
  // Simple two-screen flow: a landing page, then the calculator. No router
  // is in use elsewhere in this project, so a plain state flag is enough.
  const [page, setPage] = useState<'home' | 'calculator'>('home');
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);

  // Shared weighted-average math, used both for a single semester's courses
  // and for the overall average below. Disabled courses are excluded from both.
  const computeAverageForCourses = (courses: CourseWithGrade[]): number | null => {
    let totalWeightedSum = 0;
    let totalCredits = 0;

    courses.forEach(course => {
      if (!course.disabled) {
        totalWeightedSum += course.grade * course.credits;
        totalCredits += course.credits;
      }
    });

    if (totalCredits === 0) return null;
    return parseFloat((totalWeightedSum / totalCredits).toFixed(3));
  };

  // Derived from semesterEntries instead of tracked as its own state, so
  // every handler below only has to update semesterEntries — this always
  // stays correct automatically, with no separate "remember to resync" step.
  const weightedAverage = useMemo(
    () => computeAverageForCourses(semesterEntries.flatMap(entry => entry.courses)),
    [semesterEntries]
  );

  // Total credits counted toward that average (i.e. excluding disabled
  // courses), shown in the summary bar so progress is visible at a glance.
  const totalCredits = useMemo(
    () =>
      semesterEntries
        .flatMap(entry => entry.courses)
        .filter(course => !course.disabled)
        .reduce((sum, course) => sum + course.credits, 0),
    [semesterEntries]
  );

  // Load courses for a given Bachelor + semester, adding or refreshing its entry.
  // Only mandatory courses are loaded by default — optional/elective courses are
  // hidden until the user finds and adds them via the elective search bar.
  const loadSemester = (bachelor: string, semester: string) => {
    if (!bachelor || !semester) return;

    const allCourses = bachelorDatabase[bachelor]?.[semester] || [];
    const mandatoryCourses = allCourses.filter(course => !course.optional);
    const initializedCourses: CourseWithGrade[] = mandatoryCourses.map(course => ({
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
  };

  // Select a Bachelor. Switching to a different Bachelor clears every
  // semester added so far — mixing semesters from two different programs
  // into one average doesn't make sense, so changing program starts fresh.
  const handleSelectBachelor = (bachelor: string) => {
    if (bachelor !== selectedBachelor) {
      setSemesterEntries([]);
    }
    setSelectedBachelor(bachelor);
  };

  // Add a semester (BA1-BA6) for the currently selected Bachelor via its "+"
  // button. A no-op if no Bachelor is selected yet, or if that semester has
  // already been added — re-running loadSemester on an existing entry would
  // reset any grades the user already entered.
  const handleAddSemester = (semester: string) => {
    if (!selectedBachelor) return;
    const alreadyAdded = semesterEntries.some(
      entry => entry.bachelor === selectedBachelor && entry.semester === semester
    );
    if (alreadyAdded) return;
    loadSemester(selectedBachelor, semester);
  };

  // Toggle the disabled status of a course. Maps to a new course object
  // rather than mutating updatedCourses[courseIndex] in place — that array
  // is only a shallow copy, so its entries are still the *same* course
  // objects referenced by the previous state, and mutating one of them
  // would silently corrupt that previous state too.
  const toggleCourseDisabled = (bachelor: string, semester: string, courseIndex: number) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        const updatedCourses = entry.courses.map((course, i) =>
          i === courseIndex ? { ...course, disabled: !course.disabled } : course
        );
        return { ...entry, courses: updatedCourses };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
  };

  // Update the grade for a specific course. Same reasoning as
  // toggleCourseDisabled above: clone the course being changed instead of
  // mutating the shared object in place.
  const handleGradeChange = (bachelor: string, semester: string, courseIndex: number, newGrade: number) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        const updatedCourses = entry.courses.map((course, i) =>
          i === courseIndex ? { ...course, grade: newGrade } : course
        );
        return { ...entry, courses: updatedCourses };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
  };

  // Add an elective/optional course found via the search bar to a semester entry
  const handleAddOptionalCourse = (bachelor: string, semester: string, course: Course) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        if (entry.courses.some(c => c.name === course.name)) return entry; // already added
        const newCourse: CourseWithGrade = { ...course, grade: 4.0, disabled: false };
        return { ...entry, courses: [...entry.courses, newCourse] };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
  };

  // Remove a course entirely from a semester entry (used for added electives,
  // which then become available again in that semester's search bar)
  const handleRemoveCourse = (bachelor: string, semester: string, courseIndex: number) => {
    const updatedEntries = semesterEntries.map(entry => {
      if (entry.bachelor === bachelor && entry.semester === semester) {
        const updatedCourses = entry.courses.filter((_, i) => i !== courseIndex);
        return { ...entry, courses: updatedCourses };
      }
      return entry;
    });
    setSemesterEntries(updatedEntries);
  };

  // Remove a semester entry
  const handleRemoveSemester = (bachelor: string, semester: string) => {
    const updatedEntries = semesterEntries.filter(
      entry => !(entry.bachelor === bachelor && entry.semester === semester)
    );
    setSemesterEntries(updatedEntries);
  };

  // Display order only: group entries by Bachelor (master list order) and
  // then by semester (BA1 -> BA6), so the list stays consistently aligned
  // even if a semester is removed and later added back — it slots back into
  // its original position instead of jumping to the end as the newest entry.
  const sortedSemesterEntries = [...semesterEntries].sort((a, b) => {
    const bachelorDiff = epflBachelors.indexOf(a.bachelor) - epflBachelors.indexOf(b.bachelor);
    if (bachelorDiff !== 0) return bachelorDiff;
    return semesters.indexOf(a.semester) - semesters.indexOf(b.semester);
  });

  if (page === 'home') {
    return <HomePage onEnter={() => setPage('calculator')} />;
  }

  return (
    <div className="container mt-4">
      <Button variant="link" className="ps-0 mb-2 text-decoration-none" onClick={() => setPage('home')}>
        &larr; Back to home
      </Button>
      <h1 className="text-center mb-4">EPFL Grade Average Calculator</h1>

      <SummaryBar
        semesterCount={semesterEntries.length}
        totalCredits={totalCredits}
        average={weightedAverage}
      />

      {/* Setup: pick a Bachelor, then add its semesters. Grouped into one
          card so the two dependent setup steps read as a single unit,
          separate from the results below. */}
      <div className="card mb-4">
        <div className="card-body">
          <h3 className="h5">Select Bachelor</h3>
          <AutoCompleteField
            items={epflBachelors}
            getLabel={(b) => b}
            placeholder="Search for a Bachelor..."
            onSelect={handleSelectBachelor}
          />
          {selectedBachelor && (
            <p className="mt-2 mb-0">Selected Bachelor: <strong>{selectedBachelor}</strong></p>
          )}

          <hr />

          <h3 className="h5">Select Semester</h3>
          {selectedBachelor ? (
            <SemesterAdder
              semesters={semesters}
              addedSemesters={semesterEntries
                .filter(entry => entry.bachelor === selectedBachelor)
                .map(entry => entry.semester)}
              onAdd={handleAddSemester}
            />
          ) : (
            <p className="text-muted mb-0">Select a Bachelor first.</p>
          )}
        </div>
      </div>

      {/* Semester Entries with Courses and Grades. Laid out as a two-column
          card grid on wider screens (one column on mobile/tablet) so
          several semesters don't turn into one long single-column page. */}
      <div className="mb-4">
        <h3 className="h5 mb-3">Added Semesters and Grades</h3>
        {semesterEntries.length === 0 ? (
          <p>No semesters added yet. Select a Bachelor and semester to get started.</p>
        ) : (
          <div className="row g-3">
            {sortedSemesterEntries.map((entry) => {
              const allCourses = bachelorDatabase[entry.bachelor]?.[entry.semester] || [];
              const addedNames = new Set(entry.courses.map(c => c.name));
              const allElectives = allCourses.filter(c => c.optional);
              const availableElectives = allElectives.filter(c => !addedNames.has(c.name));
              const semesterAverage = computeAverageForCourses(entry.courses);

              return (
                <div key={`${entry.bachelor}-${entry.semester}`} className="col-lg-6">
                  <div className="card h-100">
                    <div className="card-header d-flex justify-content-between align-items-center">
                      <h4 className="h6 mb-0">{entry.bachelor} - {entry.semester}</h4>
                      <div className="d-flex align-items-center gap-3">
                        <span className="small">
                          Avg:{' '}
                          {semesterAverage !== null ? <strong>{semesterAverage}</strong> : <span className="text-muted">—</span>}
                        </span>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleRemoveSemester(entry.bachelor, entry.semester)}
                        >
                          Remove Semester
                        </Button>
                      </div>
                    </div>
                    <div className="card-body">
                      <div className="table-responsive">
                        {/* Fixed column widths (shared across every semester's table) keep the
                            Credits and Grade/buttons columns vertically aligned from one
                            semester block to the next, regardless of how long each course's
                            name is. */}
                        <table className="table table-bordered" style={{ tableLayout: 'fixed' }}>
                          <colgroup>
                            <col style={{ width: '55%' }} />
                            <col style={{ width: '15%' }} />
                            <col style={{ width: '30%' }} />
                          </colgroup>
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
                                <td>
                                  {course.name}
                                  {course.optional && <span className="badge text-bg-info ms-2">Elective</span>}
                                </td>
                                <td>{course.credits}</td>
                                <td>
                                  <div className="d-flex align-items-center gap-2 flex-wrap">
                                    <IncrementField
                                      value={course.grade}
                                      setValue={(newGrade) => handleGradeChange(entry.bachelor, entry.semester, courseIndex, newGrade)}
                                    />
                                    {course.optional ? (
                                      <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => handleRemoveCourse(entry.bachelor, entry.semester, courseIndex)}
                                      >
                                        Remove
                                      </Button>
                                    ) : (
                                      <ToggleCourseButton
                                        disabled={course.disabled}
                                        onToggle={() => toggleCourseDisabled(entry.bachelor, entry.semester, courseIndex)}
                                      />
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Elective search: optional courses are hidden until found and added here */}
                      {allElectives.length > 0 && (
                        <div className="mt-3">
                          <label className="form-label small text-muted mb-1">Add an elective</label>
                          <AutoCompleteField
                            items={availableElectives}
                            getLabel={(c) => c.name}
                            getKey={(c) => c.name}
                            getDescription={(c) => `${c.credits} ECTS`}
                            placeholder="Search optional courses to add..."
                            onSelect={(course) => handleAddOptionalCourse(entry.bachelor, entry.semester, course)}
                            closeOnSelect={false}
                            selectQueryBehavior="keep"
                            actionIcon="+"
                            actionLabel="Add elective"
                            emptyMessage={availableElectives.length === 0 ? "All electives added" : "No matches found"}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
