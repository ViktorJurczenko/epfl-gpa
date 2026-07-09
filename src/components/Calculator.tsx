import { useMemo, useState } from 'react';
import AutoCompleteField from './ui/AutoCompleteField';
import SemesterAdder from './SemesterAdder';
import IncrementField from './ui/IncrementField';
import Button from './ui/Button';
import ToggleCourseButton from './ui/ToggleCourseButton';
import SummaryBar from './SummaryBar';
import BlocPanel from './BlocPanel';
import bachelorDatabase from '../data/BachelorDatabase';
import type { Course } from '../data/BachelorDatabase';
import { getBlocForCourse, formatBlocChip } from '../data/BlocDatabase';
import { getGroupForCourse } from '../data/RequirementsDatabase';
import { TrashIcon, CalendarIcon } from './ui/Icons';
import { gradeTierBadgeClass } from '../lib/gradeTier';
import { computeAverageForCourses } from '../lib/gradeMath';
import { useTranslation } from '../lib/i18n';
import type { CourseWithGrade, SemesterEntry } from '../lib/types';

// List of EPFL Bachelor programs
const epflBachelors: string[] = Object.keys(bachelorDatabase);

// List of semesters (BA1 to BA6)
const semesters: string[] = ["BA1", "BA2", "BA3", "BA4", "BA5", "BA6"];

interface CalculatorProps {
  selectedBachelor: string;
  setSelectedBachelor: (bachelor: string) => void;
  semesterEntries: SemesterEntry[];
  setSemesterEntries: (entries: SemesterEntry[]) => void;
}

// The full Bachelor-picker + semester-grid + summary calculator. Controlled
// entirely via props so App.tsx can point it at either the main calculation
// state or a scenario draft's state -- this component has no idea which one
// it's editing, which is what lets the same UI serve both.
function Calculator({ selectedBachelor, setSelectedBachelor, semesterEntries, setSemesterEntries }: CalculatorProps) {
  const { t } = useTranslation();
  // When false (default), show the compact "Program: X [Change]" row if a
  // bachelor is already selected. When true, expand the full search picker.
  const [changingBachelor, setChangingBachelor] = useState(false);

  // Derived from semesterEntries instead of tracked as its own state, so
  // every handler below only has to update semesterEntries -- this always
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
  // Only mandatory courses are loaded by default -- optional/elective courses are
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
  // semester added so far -- mixing semesters from two programs doesn't
  // make sense, so changing program starts fresh.
  const handleSelectBachelor = (bachelor: string) => {
    if (bachelor !== selectedBachelor) {
      setSemesterEntries([]);
    }
    setSelectedBachelor(bachelor);
    setChangingBachelor(false); // Collapse the picker once a choice is made
  };

  // Add a semester (BA1-BA6) for the currently selected Bachelor via its "+"
  // button. A no-op if no Bachelor is selected yet, or if that semester has
  // already been added -- re-running loadSemester on an existing entry would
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
  // rather than mutating updatedCourses[courseIndex] in place -- that array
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
  // even if a semester is removed and later added back.
  const sortedSemesterEntries = [...semesterEntries].sort((a, b) => {
    const bachelorDiff = epflBachelors.indexOf(a.bachelor) - epflBachelors.indexOf(b.bachelor);
    if (bachelorDiff !== 0) return bachelorDiff;
    return semesters.indexOf(a.semester) - semesters.indexOf(b.semester);
  });

  return (
    <>
      <SummaryBar
        semesterCount={semesterEntries.length}
        totalCredits={totalCredits}
        average={weightedAverage}
      />

      {/* Setup: pick a Bachelor, then add its semesters. */}
      <div className="card mb-4">
        <div className="card-body">

          {/* Bachelor selection -- collapsed once a program is chosen. */}
          {selectedBachelor && !changingBachelor ? (
            // Compact mode: show the chosen program with a "Change" escape hatch.
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="text-secondary small">{t('calc.bachelorProgram')} </span>
                <strong>{selectedBachelor}</strong>
              </div>
              <Button
                variant="link"
                className="p-0"
                style={{ fontSize: '0.875rem' }}
                onClick={() => setChangingBachelor(true)}
              >
                {t('calc.change')}
              </Button>
            </div>
          ) : (
            // Full picker: shown when no program is selected yet, or when
            // the user clicks "Change" to switch to a different one.
            <>
              <h3 className="h5">{t('calc.selectBachelor')}</h3>
              <AutoCompleteField
                items={epflBachelors}
                getLabel={(b) => b}
                placeholder={t('calc.searchBachelorPlaceholder')}
                onSelect={handleSelectBachelor}
              />
              {selectedBachelor && (
                <p className="mt-2 mb-0">
                  {t('calc.selected')} <strong>{selectedBachelor}</strong>
                  <Button
                    variant="link"
                    className="ms-2 p-0"
                    style={{ fontSize: '0.875rem' }}
                    onClick={() => setChangingBachelor(false)}
                  >
                    {t('calc.cancel')}
                  </Button>
                </p>
              )}
            </>
          )}

          <hr />

          <h3 className="h5">{t('calc.selectSemester')}</h3>
          {selectedBachelor ? (
            <SemesterAdder
              semesters={semesters}
              addedSemesters={semesterEntries
                .filter(entry => entry.bachelor === selectedBachelor)
                .map(entry => entry.semester)}
              onAdd={handleAddSemester}
            />
          ) : (
            <p className="text-muted mb-0">{t('calc.selectBachelorFirst')}</p>
          )}
        </div>
      </div>

      {/* Bloc averages panel — also folds in each bloc's formal pass/fail
          status where the program has one modeled (RequirementsDatabase.ts).
          Only visible once semesters with blocs/requirements are added. */}
      {selectedBachelor && semesterEntries.length > 0 && (
        <BlocPanel bachelor={selectedBachelor} semesterEntries={semesterEntries} />
      )}

      {/* Semester Entries with Courses and Grades. */}
      <div className="mb-4">
        <h3 className="h5 mb-3">{t('calc.addedSemestersTitle')}</h3>
        {semesterEntries.length === 0 ? (
          <div
            className="text-center py-5 text-secondary"
            style={{ border: '1.5px dashed var(--app-input-border)', borderRadius: '0.75rem' }}
          >
            <CalendarIcon size={28} />
            <p className="mb-0 mt-2">{t('calc.noSemestersTitle')}</p>
            <p className="small mb-0">{t('calc.noSemestersSubtitle')}</p>
          </div>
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
                      <div>
                        <div className="small text-secondary">{entry.bachelor}</div>
                        <div className="fw-semibold">{entry.semester}</div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <div className="d-flex align-items-center gap-1">
                          <span className="text-secondary" style={{ fontSize: '0.7rem' }}>{t('calc.average')}</span>
                          <span
                            className={`badge rounded-pill ${semesterAverage !== null ? gradeTierBadgeClass(semesterAverage) : 'text-bg-secondary'}`}
                            title={t('calc.averageTooltip')}
                          >
                            {semesterAverage !== null ? semesterAverage : '--'}
                          </span>
                        </div>
                        <Button
                          variant="outline-danger"
                          className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
                          style={{ width: '30px', height: '30px' }}
                          ariaLabel={t('calc.removeSemester')}
                          onClick={() => handleRemoveSemester(entry.bachelor, entry.semester)}
                        >
                          <TrashIcon size={15} />
                        </Button>
                      </div>
                    </div>
                    <div className="card-body d-flex flex-column">
                      <div className="flex-grow-1 d-flex flex-column justify-content-evenly">
                        {entry.courses.map((course, courseIndex) => (
                          <div
                            key={courseIndex}
                            className={`d-flex justify-content-between align-items-center gap-2 py-2 ${
                              courseIndex < entry.courses.length - 1 ? 'border-bottom' : ''
                            } ${course.disabled ? 'opacity-50' : ''}`}
                          >
                            <div className="me-2" style={{ minWidth: 0 }}>
                              <div className="d-flex align-items-center gap-1 flex-wrap">
                                <span>{course.name}</span>
                                {(() => {
                                  const bloc = getBlocForCourse(entry.bachelor, course.name);
                                  return bloc ? (
                                    <span
                                      className="badge rounded-pill bg-body-secondary border"
                                      style={{ fontSize: '0.7rem', fontWeight: 500, letterSpacing: '0.01em' }}
                                    >
                                      {formatBlocChip(bloc)}
                                    </span>
                                  ) : null;
                                })()}
                                {course.optional && <span className="badge text-bg-info">{t('calc.elective')}</span>}
                              </div>
                              <div className="small text-secondary">{course.credits} ECTS</div>
                            </div>
                            <div className="d-flex align-items-center gap-2 flex-shrink-0">
                              <IncrementField
                                value={course.grade}
                                setValue={(newGrade) => handleGradeChange(entry.bachelor, entry.semester, courseIndex, newGrade)}
                              />
                              {course.optional ? (
                                <Button
                                  variant="outline-danger"
                                  className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
                                  style={{ width: '28px', height: '28px' }}
                                  ariaLabel={t('calc.removeCourse')}
                                  onClick={() => handleRemoveCourse(entry.bachelor, entry.semester, courseIndex)}
                                >
                                  <TrashIcon size={14} />
                                </Button>
                              ) : (
                                <ToggleCourseButton
                                  disabled={course.disabled}
                                  onToggle={() => toggleCourseDisabled(entry.bachelor, entry.semester, courseIndex)}
                                />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {allElectives.length > 0 && (
                        <div className="mt-3">
                          <label className="form-label small text-muted mb-1">{t('calc.addElectiveLabel')}</label>
                          <AutoCompleteField
                            items={availableElectives}
                            getLabel={(c) => c.name}
                            getKey={(c) => c.name}
                            getDescription={(c) => {
                              const group = getGroupForCourse(entry.bachelor, c.name);
                              return group ? `${c.credits} ECTS · ${t('calc.countsToward')} ${group}` : `${c.credits} ECTS`;
                            }}
                            placeholder={t('calc.searchElectivePlaceholder')}
                            onSelect={(course) => handleAddOptionalCourse(entry.bachelor, entry.semester, course)}
                            closeOnSelect={false}
                            selectQueryBehavior="keep"
                            actionIcon="+"
                            actionLabel={t('calc.addElectiveAction')}
                            emptyMessage={availableElectives.length === 0 ? t('calc.allElectivesAdded') : t('calc.noMatchesFound')}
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
    </>
  );
}

export default Calculator;
