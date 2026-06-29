import Button from './Button';

interface IncrementFieldProps {
  value: number;
  setValue: (newValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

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
    <div className="d-flex align-items-center gap-2">
      <Button variant="outline-secondary" size="sm" onClick={handleIncrement} disabled={value >= max}>
        <span>&#9650;</span> {/* Up arrow */}
      </Button>
      <span className="fs-5 fw-bold">{value.toFixed(2)}</span>
      <Button variant="outline-secondary" size="sm" onClick={handleDecrement} disabled={value <= min}>
        <span>&#9660;</span> {/* Down arrow */}
      </Button>
    </div>
  );
}

export default IncrementField;