import IncrementField from '../../components/ui/fields/IncrementField';
import Button from '../../components/ui/buttons/Button';
import ToggleCourseButton from '../../components/ui/buttons/ToggleCourseButton';
import { TrashIcon } from '../../components/ui/icons/Icons';
import { getBlocForCourse } from '../../catalog/BlocDatabase';
import { useTranslation } from '../../i18n/i18n';
import type { CourseWithGrade } from '../../domain/types';

interface CourseRowProps {
  /** The program the course is taken in, to find its bloc. */
  bachelor: string;
  course: CourseWithGrade;
  /** The last row of a card has no line under it. */
  isLast: boolean;
  onGradeChange: (grade: number) => void;
  onToggle: () => void;
  onRemove: () => void;
}

/**
 * One course of a semester card: its name, bloc and credits, and its grade. An
 * elective can be removed, a mandatory course can only be turned off.
 *
 * @param props described in CourseRowProps
 * @returns the row
 */
function CourseRow({
  bachelor,
  course,
  isLast,
  onGradeChange,
  onToggle,
  onRemove,
}: CourseRowProps) {
  const { t } = useTranslation();
  const bloc = getBlocForCourse(bachelor, course.name);

  return (
    <div
      className={`d-flex justify-content-between align-items-center gap-2 py-2 ${
        isLast ? '' : 'border-bottom'
      } ${course.disabled ? 'opacity-50' : ''}`}
    >
      <div className="me-2" style={{ minWidth: 0 }}>
        <div className="d-flex align-items-center gap-1 flex-wrap">
          <span>{course.name}</span>
          {bloc && (
            <span
              className="badge rounded-pill bg-body-secondary text-body border"
              style={{ fontSize: '0.7rem', fontWeight: 500, letterSpacing: '0.01em' }}
            >
              {bloc}
            </span>
          )}
          {course.optional && <span className="badge text-bg-info">{t('calc.elective')}</span>}
        </div>
        <div className="small text-secondary">{course.credits} ECTS</div>
      </div>
      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <IncrementField value={course.grade} setValue={onGradeChange} />
        {course.optional ? (
          <Button
            variant="outline-danger"
            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
            style={{ width: '28px', height: '28px' }}
            ariaLabel={t('calc.removeCourse')}
            onClick={onRemove}
          >
            <TrashIcon size={14} />
          </Button>
        ) : (
          <ToggleCourseButton disabled={course.disabled} onToggle={onToggle} />
        )}
      </div>
    </div>
  );
}

export default CourseRow;
