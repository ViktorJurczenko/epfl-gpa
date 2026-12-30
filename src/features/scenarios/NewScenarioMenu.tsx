import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../i18n/i18n';

interface NewScenarioMenuProps {
  /** Whether there's a current calculation to duplicate (a Bachelor picked
   * and at least one semester added). The option stays visible but disabled
   * when false, rather than being hidden, so it's discoverable either way. */
  canDuplicate: boolean;
  onCreateBlank: () => void;
  onDuplicateCurrent: () => void;
}

// Top-bar "+ New scenario" trigger that rolls down a small menu offering
// either a blank scenario or a duplicate of the current calculation
// (pre-filled with today's Bachelor/semesters so it's ready to tweak before
// saving), instead of always starting blank. Mirrors SettingsButton.tsx's
// roll-down panel mechanics -- an always-mounted panel animating
// max-height/opacity so both open and close transitions actually play, plus
// outside-click/Escape to close -- rather than a native <select> or a
// Bootstrap dropdown, to stay visually consistent with the rest of the app.
// (The equivalent action at the bottom of the saved-scenarios list uses
// NewScenarioButtons.tsx instead -- two always-visible buttons rather than a
// rolldown, since it has a full card width to work with and doesn't need to
// stay this compact.)
function NewScenarioMenu({
  canDuplicate,
  onCreateBlank,
  onDuplicateCurrent,
}: NewScenarioMenuProps) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Close the panel before running the choice's own handler (which
  // navigates to the scenario page) -- otherwise it'd stay mounted (if this
  // component is ever kept alive across the navigation) in the open state.
  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-outline-secondary rounded-pill btn-scenario"
        style={{ fontSize: '13px', fontWeight: 500, padding: '5px 14px' }}
      >
        + {t('app.newScenario')}
      </button>

      {/* Roll-down panel -- always mounted so the transition actually
          animates both opening and closing. Right-aligned since this button
          sits near the right edge of the top bar, so growing leftward keeps
          the panel on-screen. */}
      <div
        className="bg-body border rounded-3 shadow-sm"
        aria-hidden={!open}
        style={{
          position: 'absolute',
          top: 'calc(100% + 8px)',
          right: 0,
          overflow: 'hidden',
          minWidth: '250px',
          maxHeight: open ? '9rem' : '0px',
          opacity: open ? 1 : 0,
          padding: open ? '0.35rem' : '0 0.35rem',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'max-height 0.25s ease, opacity 0.2s ease',
          textAlign: 'left',
          zIndex: 1030,
        }}
      >
        <button
          type="button"
          className="btn btn-light btn-sm w-100 text-start"
          onClick={() => choose(onCreateBlank)}
        >
          {t('app.newScenarioBlank')}
        </button>
        <button
          type="button"
          className="btn btn-light btn-sm w-100 text-start mt-1"
          disabled={!canDuplicate}
          title={canDuplicate ? undefined : t('app.newScenarioDuplicateDisabled')}
          onClick={() => choose(onDuplicateCurrent)}
        >
          {t('app.newScenarioDuplicate')}
        </button>
      </div>
    </div>
  );
}

export default NewScenarioMenu;
