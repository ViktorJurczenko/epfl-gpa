import { useTranslation } from '../../i18n/i18n';
import { SunIcon, MoonIcon } from '../../components/ui/icons/Icons';

interface SettingsModalProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

// Content of the roll-down panel anchored under the gear button (see
// SettingsButton.tsx, which owns the open/close state, the outside-click
// and Escape handling, and the roll-down open/close animation, and centers
// this panel under the button). Each setting is a single toggle button
// showing its *current* state (icon for theme, language code for language)
// that flips to the other state on click -- rather than a two-option
// segmented group -- so the panel stays as narrow as the gear button above
// it and the two toggles stack in a vertical column.
function SettingsModal({ theme, onToggleTheme }: SettingsModalProps) {
  const { t, language, setLanguage } = useTranslation();

  const toggleLanguage = () => setLanguage(language === 'en' ? 'fr' : 'en');

  return (
    <div className="d-flex flex-column align-items-center gap-2">
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm d-flex align-items-center justify-content-center p-0"
        style={{ width: '2.25rem', height: '2.25rem' }}
        aria-label={theme === 'light' ? t('settings.light') : t('settings.dark')}
        title={theme === 'light' ? t('settings.light') : t('settings.dark')}
        onClick={onToggleTheme}
      >
        {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
      </button>

      <button
        type="button"
        className="btn btn-outline-secondary btn-sm p-0"
        style={{ width: '2.25rem', height: '2.25rem' }}
        aria-label={t('settings.language')}
        title={language === 'en' ? 'English' : 'French'}
        onClick={toggleLanguage}
      >
        {language.toUpperCase()}
      </button>
    </div>
  );
}

export default SettingsModal;
