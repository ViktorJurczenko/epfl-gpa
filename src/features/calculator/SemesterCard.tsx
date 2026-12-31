import AutoCompleteField from '../../components/ui/fields/AutoCompleteField';
import Button from '../../components/ui/buttons/Button';
import { TrashIcon } from '../../components/ui/icons/Icons';
import CourseRow from './CourseRow';
import { getProgram } from '../../catalog/programs';
import { getGroupForCourse } from '../../catalog/RequirementsDatabase';
import { computeAverageForCourses } from '../../domain/gradeMath';
import { gradeTierBadgeClass } from '../../domain/gradeTier';
import {
  addCourse,
  getAvailableCourses,
  getElectives,
  removeCourse,
  removeSemester,
  setCourseGrade,
  toggleCourse,
} from '../../domain/semesterEntries';
import { useTranslation } from '../../i18n/i18n';
import type { Course } from '../../domain/program';
import type { SemesterEntry } from '../../domain/types';

interface SemesterCardProps {
  /** The semester this card shows, one of `semesterEntries`. */
  entry: SemesterEntry;
  /** Every added semester: a course taken in one is not offered in another. */
  semesterEntries: SemesterEntry[];
  /** Receives the whole new list after any edit made in this card. */
  setSemesterEntries: (entries: SemesterEntry[]) => void;
}

// One added semester: its average and credits, its courses, and the search that
// adds courses to it.
function SemesterCard({ entry, semesterEntries, setSemesterEntries }: SemesterCardProps) {
  const { t } = useTranslation();
  const { bachelor, semester, courses } = entry;
  const program = getProgram(bachelor);
  const availableCourses = getAvailableCourses(semesterEntries, program, semester);
  // A semester without electives still needs the search when one of its
  // mandatory courses is missing.
  const showSearch = getElectives(program, semester).length > 0 || availableCourses.length > 0;
  const average = computeAverageForCourses(courses);
  // Every listed course counts here, whatever its grade and even if turned off.
  // The validated credits are the ones in the summary bar.
  const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);

  const describeCourse = (course: Course) => {
    const group = getGroupForCourse(bachelor, course.name);
    return group
      ? `${course.credits} ECTS · ${t('calc.countsToward')} ${group}`
      : `${course.credits} ECTS`;
  };

  return (
    <div className="card h-100">
      <div className="card-header d-flex justify-content-between align-items-center">
        <div>
          <div className="small text-secondary">{bachelor}</div>
          <div className="d-flex align-items-center gap-2">
            <span className="fw-semibold">{semester}</span>
            <span className="d-flex align-items-center gap-1">
              <span className="text-secondary" style={{ fontSize: '0.7rem' }}>
                {t('calc.totCredit')}
              </span>
              <span
                className="badge rounded-pill text-bg-secondary"
                title={t('calc.totCreditToolTip')}
              >
                {totalCredits}
              </span>
            </span>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <div className="d-flex align-items-center gap-1">
            <span className="text-secondary" style={{ fontSize: '0.7rem' }}>
              {t('calc.average')}
            </span>
            <span
              className={`badge rounded-pill ${average === null ? 'text-bg-secondary' : gradeTierBadgeClass(average)}`}
              title={t('calc.averageTooltip')}
            >
              {average ?? '--'}
            </span>
          </div>
          <Button
            variant="outline-danger"
            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
            style={{ width: '30px', height: '30px' }}
            ariaLabel={t('calc.removeSemester')}
            onClick={() => setSemesterEntries(removeSemester(semesterEntries, bachelor, semester))}
          >
            <TrashIcon size={15} />
          </Button>
        </div>
      </div>
      <div className="card-body d-flex flex-column">
        <div className="flex-grow-1 d-flex flex-column justify-content-evenly">
          {courses.map((course, index) => (
            <CourseRow
              key={course.name}
              bachelor={bachelor}
              course={course}
              isLast={index === courses.length - 1}
              onGradeChange={(grade) =>
                setSemesterEntries(
                  setCourseGrade(semesterEntries, bachelor, semester, course.name, grade),
                )
              }
              onToggle={() =>
                setSemesterEntries(toggleCourse(semesterEntries, bachelor, semester, course.name))
              }
              onRemove={() =>
                setSemesterEntries(removeCourse(semesterEntries, bachelor, semester, course.name))
              }
            />
          ))}
        </div>

        {showSearch && (
          <div className="mt-3">
            {/* Not a <label>: AutoCompleteField has no id to link one to. */}
            <span className="d-inline-block form-label small text-muted mb-1">
              {t('calc.addElectiveLabel')}
            </span>
            <AutoCompleteField
              items={availableCourses}
              getLabel={(course) => course.name}
              getKey={(course) => course.name}
              getDescription={describeCourse}
              placeholder={t('calc.searchElectivePlaceholder')}
              onSelect={(course) =>
                setSemesterEntries(addCourse(semesterEntries, program, semester, course))
              }
              closeOnSelect={false}
              selectQueryBehavior="keep"
              actionIcon="+"
              actionLabel={t('calc.addElectiveAction')}
              emptyMessage={
                availableCourses.length === 0
                  ? t('calc.allElectivesAdded')
                  : t('calc.noMatchesFound')
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default SemesterCard;
