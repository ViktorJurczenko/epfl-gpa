import Button from '../../components/ui/buttons/Button';
import { useTranslation } from '../../i18n/i18n';

interface SemesterAdderProps {
  /** Ordered list of selectable semesters, e.g. ["BA1", ..., "BA6"]. */
  semesters: string[];
  /** Semesters already added (for the currently selected Bachelor). */
  addedSemesters: string[];
  /** Called when the user clicks "+" on a not-yet-added semester. */
  onAdd: (semester: string) => void;
  /** Disables every "+" button, e.g. while no Bachelor is selected yet. */
  disabled?: boolean;
}

// Renders one small card per semester (BA1-BA6) with a "+" button to add it
// to the grade calculation. Already-added semesters show an "Added" badge
// instead, since removing them is handled separately by each semester
// entry's own "Remove Semester" button.
function SemesterAdder({ semesters, addedSemesters, onAdd, disabled = false }: SemesterAdderProps) {
  const { t } = useTranslation();
  const addedSet = new Set(addedSemesters);

  return (
    <div className="d-flex flex-wrap gap-2">
      {semesters.map((semester) => {
        const added = addedSet.has(semester);
        return (
          <div
            key={semester}
            className={`d-flex align-items-center gap-2 border rounded px-3 py-2 ${added ? 'bg-body-secondary' : ''}`}
          >
            <span className={added ? 'text-muted' : ''}>{semester}</span>
            {added ? (
              <span className="badge text-bg-success">{t('semesterAdder.added')}</span>
            ) : (
              <Button
                variant="outline-primary"
                size="sm"
                ariaLabel={t('semesterAdder.add', { semester })}
                onClick={() => onAdd(semester)}
                disabled={disabled}
              >
                +
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default SemesterAdder;
