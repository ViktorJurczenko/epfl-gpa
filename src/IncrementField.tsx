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
      <button
        className="btn btn-sm btn-outline-secondary"
        onClick={handleIncrement}
        disabled={value >= max}
      >
        <span>&#9650;</span> {/* Up arrow */}
      </button>
      <span className="fs-5 fw-bold">{value.toFixed(2)}</span>
      <button
        className="btn btn-sm btn-outline-secondary"
        onClick={handleDecrement}
        disabled={value <= min}
      >
        <span>&#9660;</span> {/* Down arrow */}
      </button>
    </div>
  );
}

export default IncrementField;