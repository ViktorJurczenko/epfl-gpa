import Button from './Button';
import { EyeIcon, EyeOffIcon } from '../icons/Icons';
import { useTranslation } from '../../../i18n/i18n';

interface ToggleCourseButtonProps {
  /** Whether the course is currently excluded from the average. */
  disabled: boolean;
  onToggle: () => void;
}

// Compact icon toggle for the list-row layout: an open eye means the course
// counts toward the average, a crossed-out eye means it's excluded. Swapping
// the icon (rather than a color change alone) keeps the state readable
// without relying on color perception.
function ToggleCourseButton({ disabled, onToggle }: ToggleCourseButtonProps) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline-secondary"
      className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
      style={{ width: '28px', height: '28px' }}
      ariaLabel={disabled ? t('course.enable') : t('course.disable')}
      onClick={onToggle}
    >
      {disabled ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
    </Button>
  );
}

export default ToggleCourseButton;
