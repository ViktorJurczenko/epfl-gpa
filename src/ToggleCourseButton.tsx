import Button from './Button';

interface ToggleCourseButtonProps {
  /** Whether the course is currently excluded from the average. */
  disabled: boolean;
  onToggle: () => void;
}

// The Disable/Enable button is the one button in the app whose label and
// color both depend on state, so that logic gets its own small wrapper
// around Button instead of living inline at the call site.
function ToggleCourseButton({ disabled, onToggle }: ToggleCourseButtonProps) {
  return (
    <Button variant={disabled ? 'success' : 'warning'} size="sm" onClick={onToggle}>
      {disabled ? 'Enable' : 'Disable'}
    </Button>
  );
}

export default ToggleCourseButton;
