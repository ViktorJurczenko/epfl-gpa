import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PAGE_PATHS, pageToShow } from './pages';
import { usePlans } from './usePlans';
import { useAuth } from '../features/auth/useAuth';
import { useTheme } from '../features/settings/useTheme';
import HomePage from '../features/home/HomePage';
import AuthPage from '../features/auth/AuthPage';
import Calculator from '../features/calculator/Calculator';
import Button from '../components/ui/buttons/Button';
import ConfirmModal from '../components/ui/modals/ConfirmModal';
import ScenarioNameModal from '../features/scenarios/ScenarioNameModal';
import NewScenarioMenu from '../features/scenarios/NewScenarioMenu';
import ScenarioList from '../features/scenarios/ScenarioList';
import SettingsButton, { TOP_LEFT_CLEARANCE } from '../features/settings/SettingsButton';
import { LanguageProvider, useTranslation } from '../i18n/i18n';
import { createScenario, nextDefaultScenarioName } from '../features/scenarios/scenarios';
import type { Scenario } from '../features/scenarios/scenarios';
import type { SemesterEntry } from '../domain/types';

/**
 * Wraps AppContent in the language provider so every descendant can call useTranslation(). It is
 * a separate component because a component can't consume a context it also provides.
 */
function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

/**
 * Shows the page of the current address. The grades, the session and the draft are kept here,
 * above the pages, so that changing page never loses them.
 */
function AppContent() {
  const { t } = useTranslation();

  const { user, sessionChecked, sessionCheckFailed, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  // Compared by id, because every token refresh brings a new `user` object.
  const userId = user?.id ?? null;
  const {
    selectedBachelor,
    setSelectedBachelor,
    semesterEntries,
    setSemesterEntries,
    scenarios,
    saveScenario,
    deleteScenario,
    scenarioError,
    retryScenarioChange,
    dismissScenarioError,
    loadState,
    retryLoad,
    saveStatus,
    saveNow,
  } = usePlans(userId);

  // -- Navigation ----------------------------------------------------------
  const location = useLocation();
  // Its result is ignored with `void`: in BrowserRouter, a move has nothing to wait for.
  const navigate = useNavigate();
  // Whether the scenario page has a draft to show. The draft itself is below.
  const [draftOpen, setDraftOpen] = useState(false);
  const page = pageToShow(location.pathname, draftOpen, user !== null);
  const pagePath = PAGE_PATHS[page];

  // Correct an address that leads to another page, such as an unknown one. It is replaced, so the
  // back button doesn't return to it. The query and hash stay: Supabase can put sign-in tokens there.
  useEffect(() => {
    if (location.pathname !== pagePath) {
      void navigate({ ...location, pathname: pagePath }, { replace: true });
    }
  }, [location, pagePath, navigate]);

  // Changing page doesn't load a new document, so the browser keeps whatever
  // scroll position it already had.
  // That's most noticeable going into the scenario view, since its "+ New
  // scenario" entry points sit near the bottom of a possibly long calculator
  // page: without this, the scenario view would open still scrolled down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  // -- Sign-out ------------------------------------------------------------
  // Anything but 'idle' replaces the whole page, so no edit and no second click
  // can slip in while the last edit is being saved.
  //   'working' -- saving the last edit, then signing out
  //   'unsaved' -- that save failed, asking whether to sign out anyway
  const [signOutStep, setSignOutStep] = useState<'idle' | 'working' | 'unsaved'>('idle');
  const [signOutFailed, setSignOutFailed] = useState(false);

  // Another tab can change the account while the functions below are waiting.
  // They then stop, since the new account's screen isn't theirs to change. A
  // ref, because they only see the `userId` of the moment they were started.
  const currentUserId = useRef(userId);
  useLayoutEffect(() => {
    currentUserId.current = userId;
  }, [userId]);

  /** Signs out without saving. If that fails, back to the page with a message. */
  async function finishSignOut() {
    if (!userId) return;
    setSignOutStep('working');
    const signedOut = await signOut(userId);
    // On success `user` is now null, which clears the grades and this step.
    if (currentUserId.current !== userId) return;
    setSignOutFailed(!signedOut);
    setSignOutStep('idle');
  }

  /** Saves what is pending, then signs out, or asks first if something can't be saved. */
  async function handleSignOut() {
    if (!userId) return;
    setSignOutFailed(false);
    setSignOutStep('working');
    const saved = await saveNow();
    if (currentUserId.current !== userId) return;
    if (saved) {
      await finishSignOut();
    } else {
      setSignOutStep('unsaved');
    }
  }

  // -- Scenario draft state ------------------------------------------------
  // A second Calculator's worth of state for creating / editing a scenario
  // without touching the main calculation state.
  const [draftBachelor, setDraftBachelor] = useState<string>('');
  const [draftEntries, setDraftEntries] = useState<SemesterEntry[]>([]);
  // The id of the scenario being edited, or null when starting a new draft.
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  // A draft belongs to the account it was started in. When the account changes
  // (also from another tab), drop it, so it can't be saved into the next one.
  const [draftUserId, setDraftUserId] = useState(userId);
  if (draftUserId !== userId) {
    setDraftUserId(userId);
    setDraftBachelor('');
    setDraftEntries([]);
    setEditingScenarioId(null);
    setShowSaveModal(false);
    setSignOutStep('idle');
    setSignOutFailed(false);
    setDraftOpen(false);
  }

  // Leaving the scenario page drops the draft, also with the browser's back
  // button. Going forward again then shows the calculator, not an old draft.
  useEffect(() => {
    if (page !== 'scenario') return;
    return () => {
      setDraftOpen(false);
      setShowSaveModal(false);
    };
  }, [page]);

  // -- Scenario handlers ---------------------------------------------------

  /** Goes to the scenario page, once the draft is filled in. */
  function openDraft() {
    setDraftOpen(true);
    void navigate(PAGE_PATHS.scenario);
  }

  /**
   * Returns to the main calculator without saving the draft. A draft is only ever opened from the
   * calculator, so this goes back like the browser's button, and leaves no extra step in the history.
   */
  function leaveDraft() {
    // Going back takes effect a moment later. Closing the draft shows the calculator at once, so a
    // second click can't go back twice or save twice.
    setDraftOpen(false);
    setShowSaveModal(false);
    void navigate(-1);
  }

  /** Opens an empty draft. */
  function handleCreateScenario() {
    setDraftBachelor('');
    setDraftEntries([]);
    setEditingScenarioId(null);
    openDraft();
  }

  /**
   * Opens a draft that starts from the main calculation, to explore "what if I
   * get a 5 instead of a 4 on this final" without touching the real grades.
   *
   * Sharing the array with the draft is safe: every edit in the calculator
   * replaces it with a new one instead of changing it in place.
   */
  function handleDuplicateCurrentAsScenario() {
    setDraftBachelor(selectedBachelor);
    setDraftEntries(semesterEntries);
    setEditingScenarioId(null);
    openDraft();
  }

  /**
   * Loads a saved scenario into the draft Calculator for editing.
   *
   * @param scenario the saved scenario. It is not changed
   */
  function handleOpenScenario(scenario: Scenario) {
    setDraftBachelor(scenario.bachelor);
    setDraftEntries(scenario.semesterEntries);
    setEditingScenarioId(scenario.id);
    openDraft();
  }

  /**
   * Saves the draft as a brand-new scenario.
   *
   * @param name the name chosen for it
   */
  function handleSaveAsNew(name: string) {
    saveScenario(createScenario(name, draftBachelor, draftEntries));
    leaveDraft();
  }

  /**
   * Overwrites the scenario being edited with the current draft.
   *
   * @param name its name, which may be a new one
   */
  function handleOverwrite(name: string) {
    const edited = scenarios.find((s) => s.id === editingScenarioId);
    if (edited) {
      // Keeps the id and createdAt, so it stays at the same place in the list.
      saveScenario({ ...edited, name, bachelor: draftBachelor, semesterEntries: draftEntries });
    }
    leaveDraft();
  }

  // -- Render --------------------------------------------------------------

  if (signOutStep !== 'idle') {
    return (
      <>
        {signOutStep === 'working' && (
          <output className="d-block text-center text-secondary mt-5 mb-3">
            {t('app.signingOut')}
          </output>
        )}
        {signOutStep === 'unsaved' && (
          <ConfirmModal
            title={t('app.signOutUnsavedTitle')}
            message={t('app.signOutUnsavedMessage')}
            confirmLabel={t('app.signOutUnsavedConfirm')}
            cancelLabel={t('app.signOutUnsavedCancel')}
            onConfirm={finishSignOut}
            onCancel={() => setSignOutStep('idle')}
          />
        )}
      </>
    );
  }

  if (page === 'home') {
    return (
      <>
        <SettingsButton theme={theme} onToggleTheme={toggleTheme} />
        <AccountAlerts sessionCheckFailed={sessionCheckFailed} signOutFailed={signOutFailed} />
        <HomePage
          onEnterGuest={() => navigate(PAGE_PATHS.calculator)}
          onGoToAuth={() => navigate(PAGE_PATHS.auth)}
          userEmail={user?.email ?? null}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  if (page === 'auth') {
    return (
      <>
        <SettingsButton theme={theme} onToggleTheme={toggleTheme} />
        <AuthPage
          onBack={() => navigate(PAGE_PATHS.home)}
          // Replaced, so the back button doesn't return to the form.
          onSuccess={() => navigate(PAGE_PATHS.calculator, { replace: true })}
        />
      </>
    );
  }

  if (page === 'scenario') {
    const editingScenario = scenarios.find((s) => s.id === editingScenarioId);

    return (
      <div className="container mt-4">
        <SettingsButton theme={theme} onToggleTheme={toggleTheme} />
        <Button
          variant="link"
          className="ps-0 mb-2 text-decoration-none"
          style={{ marginLeft: TOP_LEFT_CLEARANCE }}
          onClick={leaveDraft}
        >
          &larr; {t('app.cancelScenario')}
        </Button>
        <h1 className="text-center mb-4">
          {editingScenario
            ? t('app.editingScenario', { name: editingScenario.name })
            : t('app.newScenarioTitle')}
        </h1>

        <Calculator
          selectedBachelor={draftBachelor}
          setSelectedBachelor={setDraftBachelor}
          semesterEntries={draftEntries}
          setSemesterEntries={setDraftEntries}
        />

        <div className="text-center mb-4">
          <Button variant="success" size="lg" onClick={() => setShowSaveModal(true)}>
            {t('app.saveCurrentScenario')}
          </Button>
        </div>

        {showSaveModal && (
          <ScenarioNameModal
            defaultName={
              editingScenario
                ? editingScenario.name
                : nextDefaultScenarioName(scenarios.map((s) => s.name))
            }
            isEditingExisting={editingScenario !== undefined}
            onSaveAsNew={handleSaveAsNew}
            onOverwrite={handleOverwrite}
            onCancel={() => setShowSaveModal(false)}
          />
        )}
      </div>
    );
  }

  // Extract display name from name.surname@epfl.ch.
  // Split the local part on "." to get first and last name segments,
  // then capitalise the first letter of each (handles hyphenated names like
  // "jean-pierre" correctly -- only the first character is uppercased).
  const displayName = user?.email
    ? user.email
        .split('@')[0] // "jean-pierre.dupont"
        .split('.') // ["jean-pierre", "dupont"]
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ') // "Jean-Pierre Dupont"
    : null;

  // Until the session is checked, a signed-in user looks like a guest. An empty calculator would
  // then show for a moment, and a grade entered in it would be lost.
  const shownLoadState = sessionChecked ? loadState : 'loading';

  // page === 'calculator'
  return (
    <div className="container mt-4">
      <SettingsButton theme={theme} onToggleTheme={toggleTheme} />
      <AccountAlerts sessionCheckFailed={sessionCheckFailed} signOutFailed={signOutFailed} />
      <div className="d-flex justify-content-between align-items-center mb-4">
        <Button
          variant="link"
          className="ps-0 text-decoration-none"
          style={{ marginLeft: TOP_LEFT_CLEARANCE }}
          onClick={() => navigate(PAGE_PATHS.home)}
        >
          &larr; {t('app.backToHome')}
        </Button>
        <div className="d-flex align-items-center gap-3">
          {user && (
            <span className="small text-secondary d-flex align-items-center gap-1">
              {user.email}
              {saveStatus === 'saving' && (
                <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                  · {t('app.saving')}
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="text-success" style={{ fontSize: '0.75rem' }}>
                  · {t('app.saved')}
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="text-danger" style={{ fontSize: '0.75rem' }}>
                  · {t('app.saveFailed')}
                </span>
              )}
            </span>
          )}
          {shownLoadState === 'ready' && (
            <NewScenarioMenu
              canDuplicate={selectedBachelor !== '' && semesterEntries.length > 0}
              onCreateBlank={handleCreateScenario}
              onDuplicateCurrent={handleDuplicateCurrentAsScenario}
            />
          )}
        </div>
      </div>
      <div className="mb-4">
        {displayName ? (
          // Signed-in: personalised greeting derived from the EPFL email.
          <>
            <h1 className="mb-0">
              {t('app.welcome')} {displayName}
            </h1>
            <p className="text-secondary mb-0" style={{ fontSize: '0.9rem' }}>
              {t('app.subtitle')}
            </p>
          </>
        ) : (
          // Guest: generic title.
          <h1 className="mb-0">{t('app.subtitle')}</h1>
        )}
      </div>

      {shownLoadState === 'loading' && (
        <output className="d-block text-secondary mb-3">{t('app.loading')}</output>
      )}
      {shownLoadState === 'failed' && (
        <div
          className="alert alert-danger d-flex justify-content-between align-items-center gap-2"
          role="alert"
        >
          <span>{t('app.loadFailed')}</span>
          <Button variant="outline-danger" size="sm" className="flex-shrink-0" onClick={retryLoad}>
            {t('app.retry')}
          </Button>
        </div>
      )}
      {shownLoadState === 'ready' && (
        <>
          <Calculator
            selectedBachelor={selectedBachelor}
            setSelectedBachelor={setSelectedBachelor}
            semesterEntries={semesterEntries}
            setSemesterEntries={setSemesterEntries}
          />

          <ScenarioList
            scenarios={scenarios}
            error={scenarioError}
            onRetry={retryScenarioChange}
            onDismissError={dismissScenarioError}
            onOpen={handleOpenScenario}
            onDelete={deleteScenario}
            canDuplicate={selectedBachelor !== '' && semesterEntries.length > 0}
            onCreateBlank={handleCreateScenario}
            onDuplicateCurrent={handleDuplicateCurrentAsScenario}
          />
        </>
      )}
    </div>
  );
}

/** What went wrong with the account itself, shown on the home and calculator pages. */
function AccountAlerts({
  sessionCheckFailed,
  signOutFailed,
}: {
  sessionCheckFailed: boolean;
  signOutFailed: boolean;
}) {
  const { t } = useTranslation();
  if (!sessionCheckFailed && !signOutFailed) return null;
  return (
    // The top margin keeps it clear of the fixed settings button.
    <div className="container mt-5 pt-3">
      <div className="alert alert-danger" role="alert">
        {t(sessionCheckFailed ? 'app.sessionCheckFailed' : 'app.signOutFailed')}
      </div>
    </div>
  );
}

export default App;
