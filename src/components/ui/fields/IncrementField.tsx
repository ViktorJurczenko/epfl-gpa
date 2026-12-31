import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import Button from '../buttons/Button';
import { MinusIcon, PlusIcon } from '../icons/Icons';
import { gradeTierTextClass } from '../../../domain/gradeTier';
import { useTranslation } from '../../../i18n/i18n';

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
// The value itself is also click-to-edit -- entering many grades one +/-
// click at a time is slow, so clicking the number swaps it for a plain text
// input (committed on blur/Enter, discarded on Escape) without disturbing
// the pill's layout.
function IncrementField({
  value,
  setValue,
  min = 1.0,
  max = 6.0,
  step = 0.25,
}: IncrementFieldProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const handleIncrement = () => {
    const newValue = Math.min(value + step, max);
    setValue(parseFloat(newValue.toFixed(2)));
  };

  const handleDecrement = () => {
    const newValue = Math.max(value - step, min);
    setValue(parseFloat(newValue.toFixed(2)));
  };

  const startEditing = () => {
    setDraft(value.toFixed(2));
    setEditing(true);
  };

  const commitDraft = () => {
    const parsed = parseFloat(draft.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      setValue(parseFloat(clamped.toFixed(2)));
    }
    setEditing(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDraft();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(false);
    }
  };

  return (
    <div className="d-inline-flex align-items-center gap-1 bg-body-secondary rounded-pill p-1">
      <Button
        variant="outline-secondary"
        className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
        style={{ width: '26px', height: '26px' }}
        ariaLabel={t('grade.decrease')}
        onClick={handleDecrement}
        disabled={value <= min}
      >
        <MinusIcon />
      </Button>
      {editing ? (
        <input
          type="text"
          inputMode="decimal"
          className={`fw-semibold border-0 bg-transparent p-0 ${gradeTierTextClass(value)}`}
          style={{ width: '50px', textAlign: 'center' }}
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={handleKeyDown}
        />
      ) : (
        <span
          role="button"
          tabIndex={0}
          aria-label={t('grade.editLabel')}
          title={t('grade.editTooltip')}
          className={`fw-semibold ${gradeTierTextClass(value)}`}
          style={{ minWidth: '50px', textAlign: 'center', cursor: 'text' }}
          onClick={startEditing}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              startEditing();
            }
          }}
        >
          {value.toFixed(2)}
        </span>
      )}
      <Button
        variant="outline-secondary"
        className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
        style={{ width: '26px', height: '26px' }}
        ariaLabel={t('grade.increase')}
        onClick={handleIncrement}
        disabled={value >= max}
      >
        <PlusIcon />
      </Button>
    </div>
  );
}

export default IncrementField;
