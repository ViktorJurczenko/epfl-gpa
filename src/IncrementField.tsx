import Button from './Button';
import { MinusIcon, PlusIcon } from './Icons';
import { gradeTierTextClass } from './gradeTier';

interface IncrementFieldProps {
  value: number;
  setValue: (newValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

// Pill-shaped stepper: a rounded capsule holding circular +/- buttons around
// a centered value. The value's color follows gradeTier so quality reads at
// a glance, matching the average badges in the card header and summary bar.
function IncrementField({ value, setValue, min = 1.0, max = 6.0, step = 0.25 }: IncrementFieldProps) {
  const handleIncrement = () => {
    const newValue = Math.min(value + step, max);
    setValue(parseFloat(newValue.toFixed(2)));
  };

  const handleDecrement = () => {
    const newValue = Math.max(value - step, min);
    setValue(parseFloat(newValue.toFixed(2)));
  };

  return (
    <div className="d-inline-flex align-items-center gap-1 bg-body-secondary rounded-pill p-1">
      <Button
        variant="outline-secondary"
        className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
        style={{ width: '26px', height: '26px' }}
        ariaLabel="Decrease grade"
        onClick={handleDecrement}
        disabled={value <= min}
      >
        <MinusIcon />
      </Button>
      <span className={`fw-semibold ${gradeTierTextClass(value)}`} style={{ minWidth: '50px', textAlign: 'center' }}>
        {value.toFixed(2)}
      </span>
      <Button
        variant="outline-secondary"
        className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
        style={{ width: '26px', height: '26px' }}
        ariaLabel="Increase grade"
        onClick={handleIncrement}
        disabled={value >= max}
      >
        <PlusIcon />
      </Button>
    </div>
  );
}

export default IncrementField;
