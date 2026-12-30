import { useEffect, useRef, useState } from 'react';
import { GearIcon } from '../../components/ui/icons/Icons';
import SettingsModal from './SettingsModal';
import { useTranslation } from '../../i18n/i18n';

interface SettingsButtonProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

// Horizontal space the fixed gear button occupies from the left edge (16px
// offset + 40px width + a small gap), so any leading control sharing the
// top-left corner can shift right by this exact amount instead of guessing.
export const TOP_LEFT_CLEARANCE = '4rem';

// Fixed-position gear button rendered once at the App level (see App.tsx),
// pinned to the top-left corner -- pages with their own "back" button (see
// AuthPage.tsx) or a leading control (see App.tsx's "Back to home"/"Cancel
// scenario" buttons) shift that control right by the same footprint (see
// TOP_LEFT_CLEARANCE below) so nothing sits underneath it. Clicking the gear
// spins it 90deg and rolls open a small flyout panel anchored directly below
// it (see SettingsModal.tsx for the theme/language toggles inside), rather
// than opening a centered modal -- closes again on a second click, an
// outside click, or Escape.
function SettingsButton({ theme, onToggleTheme }: SettingsButtonProps) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape -- standard dropdown behavior, only
  // wired up while the panel is actually open so it doesn't add global
  // listeners for the entire lifetime of the app.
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

  return (
    <div ref={containerRef} style={{ position: 'fixed', top: '16px', left: '16px', zIndex: 1040 }}>
      <button
        type="button"
        aria-label={t('settings.openSettings')}
        title={t('settings.openSettings')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-outline-secondary rounded-circle p-0 d-flex align-items-center justify-content-center shadow-sm"
        style={{ width: '40px', height: '40px' }}
      >
        <span
          style={{
            display: 'inline-flex',
            transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: 'transform 0.3s ease',
          }}
        >
          <GearIcon size={18} />
        </span>
      </button>

      {/* Roll-down panel -- always mounted (rather than conditionally
          rendered) so the max-height/opacity transition actually animates
          both opening and closing instead of popping in/out instantly.
          Centered under the button (left: 50% + translateX(-50%)) rather
          than left-aligned, since its two stacked toggles are narrower than
          a two-option row would have been -- left-aligning would make it
          look like it's hanging off to one side instead of belonging to
          the button above it. */}
      <div
        className="bg-body border rounded-3 shadow-sm"
        aria-hidden={!open}
        style={{
          position: 'absolute',
          top: 'calc(100% + 8px)',
          left: '50%',
          transform: 'translateX(-50%)',
          overflow: 'hidden',
          maxHeight: open ? '7rem' : '0px',
          opacity: open ? 1 : 0,
          padding: '0.5rem',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'max-height 0.25s ease, opacity 0.2s ease',
        }}
      >
        <SettingsModal theme={theme} onToggleTheme={onToggleTheme} />
      </div>
    </div>
  );
}

export default SettingsButton;
