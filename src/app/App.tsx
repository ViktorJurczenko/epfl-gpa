import { useState, useEffect, useLayoutEffect, useRef } from 'react';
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
import NewScenarioButtons from '../features/scenarios/NewScenarioButtons';
import { TrashIcon, EditIcon } from '../components/ui/icons/Icons';
import SettingsButton, { TOP_LEFT_CLEARANCE } from '../features/settings/SettingsButton';
import { LanguageProvider, useTranslation } from '../i18n/i18n';
import { gradeTierBadgeClass } from '../domain/gradeTier';
import {
  computeAverageForCourses,
  computeBlocAverages,
  computeRequirementStatuses,
} from '../domain/gradeMath';
import { formatBlocChip } from '../catalog/BlocDatabase';
import { getProgram } from '../catalog/programs';
import { createScenario, nextDefaultScenarioName } from '../features/scenarios/scenarios';
import type { Scenario } from '../features/scenarios/scenarios';
import type { SemesterEntry } from '../domain/types';

// Wraps AppContent in the language provider so every descendant can call
// useTranslation() -- kept as a thin wrapper rather than folding the
// provider into AppContent itself, since a component can't consume a
// context it also provides.
function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

function AppContent() {
  const { t } = useTranslation();

  const { user, sessionCheckFailed, signOut } = useAuth();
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
  //   'home'       -- landing page (two-option or welcome-back layout)
  //   'auth'       -- EPFL sign-in / sign-up form
  //   'calculator' -- main calculation view
  //   'scenario'   -- disposable "what-if" Calculator draft
  const [page, setPage] = useState<'home' | 'auth' | 'calculator' | 'scenario'>('home');

  // Every page swap here is just a conditional re-render, not a real
  // navigation -- the browser keeps whatever scroll position it already had.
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

  const finishSignOut = async () => {
    if (!userId) return;
    setSignOutStep('working');
    const signedOut = await signOut(userId);
    // On success `user` is now null, which clears the grades and this step.
    if (currentUserId.current !== userId) return;
    setSignOutFailed(!signedOut);
    setSignOutStep('idle');
  };

  const handleSignOut = async () => {
    setSignOutFailed(false);
    setSignOutStep('working');
    const saved = await saveNow();
    if (currentUserId.current !== userId) return;
    if (saved) {
      await finishSignOut();
    } else {
      setSignOutStep('unsaved');
    }
  };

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
    if (page === 'scenario') setPage('calculator');
  }

  // -- Scenario handlers ---------------------------------------------------

  const handleCreateScenario = () => {
    setDraftBachelor('');
    setDraftEntries([]);
    setEditingScenarioId(null);
    setPage('scenario');
  };

  // Seed the scenario draft with the current main calculation instead of
  // starting blank -- e.g. mid-semester, exploring "what if I get a 5
  // instead of a 4 on this final" without touching the real tracked grades.
  // Sharing the semesterEntries array reference with the draft is safe: every
  // handler in Calculator.tsx replaces it with a new array on any edit
  // (see toggleCourseDisabled/handleGradeChange) rather than mutating it in
  // place, so editing the draft afterward can never affect the main state.
  const handleDuplicateCurrentAsScenario = () => {
    setDraftBachelor(selectedBachelor);
    setDraftEntries(semesterEntries);
    setEditingScenarioId(null);
    setPage('scenario');
  };

  // Load a saved scenario into the draft Calculator for editing.
  const handleOpenScenario = (scenario: Scenario) => {
    setDraftBachelor(scenario.bachelor);
    setDraftEntries(scenario.semesterEntries);
    setEditingScenarioId(scenario.id);
    setPage('scenario');
  };

  // Discard the draft and return to the main calculator.
  const handleCancelScenario = () => {
    setShowSaveModal(false);
    setPage('calculator');
  };

  // Save the draft as a brand-new scenario.
  const handleSaveAsNew = (name: string) => {
    saveScenario(createScenario(name, draftBachelor, draftEntries));
    setShowSaveModal(false);
    setPage('calculator');
  };

  // Overwrite an existing scenario with the current draft content.
  const handleOverwrite = (name: string) => {
    const edited = scenarios.find((s) => s.id === editingScenarioId);
    if (edited) {
      // Keeps the id and createdAt, so it stays at the same place in the list.
      saveScenario({ ...edited, name, bachelor: draftBachelor, semesterEntries: draftEntries });
    }
    setShowSaveModal(false);
    setPage('calculator');
  };

  // -- Render --------------------------------------------------------------

  if (signOutStep !== 'idle') {
    return (
      <>
        {signOutStep === 'working' && (
          <p className="text-center text-secondary mt-5" role="status">
            {t('app.signingOut')}
          </p>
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
          onEnterGuest={() => setPage('calculator')}
          onGoToAuth={() => setPage('auth')}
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
        <AuthPage onBack={() => setPage('home')} onSuccess={() => setPage('calculator')} />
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
          onClick={handleCancelScenario}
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
          onClick={() => setPage('home')}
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
          {loadState === 'ready' && (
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

      {loadState === 'loading' && (
        <p className="text-secondary" role="status">
          {t('app.loading')}
        </p>
      )}
      {loadState === 'failed' && (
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
      {loadState === 'ready' && (
        <>
          <Calculator
            selectedBachelor={selectedBachelor}
            setSelectedBachelor={setSelectedBachelor}
            semesterEntries={semesterEntries}
            setSemesterEntries={setSemesterEntries}
          />

          {/* Saved scenarios list — always show the section so the create button is reachable. */}
          <div className="mb-4">
            <h3 className="h5 mb-3">{t('app.savedScenarios')}</h3>
            {scenarioError && (
              <div
                className="alert alert-danger d-flex justify-content-between align-items-center gap-2"
                role="alert"
              >
                <span>
                  {t(
                    scenarioError.action === 'save'
                      ? 'app.scenarioSaveFailed'
                      : 'app.scenarioDeleteFailed',
                    { name: scenarioError.scenario.name },
                  )}
                </span>
                <div className="d-flex gap-2 flex-shrink-0">
                  <Button variant="outline-danger" size="sm" onClick={retryScenarioChange}>
                    {t('app.retry')}
                  </Button>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label={t('app.dismiss')}
                    onClick={dismissScenarioError}
                  />
                </div>
              </div>
            )}
            <div className="card mb-3">
              <div className="card-body p-0">
                {scenarios.map((scenario, index) => {
                  const average = computeAverageForCourses(
                    scenario.semesterEntries.flatMap((e) => e.courses),
                  );
                  const program = getProgram(scenario.bachelor);
                  const blocAverages = computeBlocAverages(program, scenario.semesterEntries);
                  const requirementStatuses = computeRequirementStatuses(
                    program,
                    scenario.semesterEntries,
                  );
                  const passedRequirements = requirementStatuses.filter((r) => r.passed).length;
                  return (
                    <div
                      key={scenario.id}
                      className={`p-3 ${index < scenarios.length - 1 ? 'border-bottom' : ''}`}
                    >
                      <div className="d-flex justify-content-between align-items-center gap-2">
                        <div className="me-2" style={{ minWidth: 0 }}>
                          <div className="fw-semibold">{scenario.name}</div>
                          <div className="small text-secondary">
                            {scenario.bachelor || t('app.noBachelorSelected')}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <span
                            className={`badge rounded-pill ${average !== null ? gradeTierBadgeClass(average) : 'text-bg-secondary'}`}
                          >
                            {average !== null ? average : '--'}
                          </span>
                          <Button
                            variant="outline-secondary"
                            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
                            style={{ width: '28px', height: '28px' }}
                            ariaLabel={t('app.editScenario')}
                            onClick={() => handleOpenScenario(scenario)}
                          >
                            <EditIcon size={14} />
                          </Button>
                          <Button
                            variant="outline-danger"
                            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
                            style={{ width: '28px', height: '28px' }}
                            ariaLabel={t('app.deleteScenario')}
                            onClick={() => deleteScenario(scenario)}
                          >
                            <TrashIcon size={14} />
                          </Button>
                        </div>
                      </div>
                      {(requirementStatuses.length > 0 || blocAverages.length > 0) && (
                        <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
                          {requirementStatuses.length > 0 && (
                            <span className="badge rounded-pill bg-body-secondary border">
                              {passedRequirements}/{requirementStatuses.length}{' '}
                              {t('app.requirementsMet')}
                            </span>
                          )}
                          {blocAverages.map((b) => (
                            <span key={b.blocName} className="d-flex align-items-center gap-1">
                              <span className="small text-secondary">
                                {formatBlocChip(b.blocName)}
                              </span>
                              <span
                                className={`badge rounded-pill ${b.average !== null ? gradeTierBadgeClass(b.average) : 'text-bg-secondary'}`}
                                style={{ fontSize: '0.72rem' }}
                              >
                                {b.average !== null ? b.average : '--'}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="p-3">
                  <NewScenarioButtons
                    canDuplicate={selectedBachelor !== '' && semesterEntries.length > 0}
                    onCreateBlank={handleCreateScenario}
                    onDuplicateCurrent={handleDuplicateCurrentAsScenario}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// What went wrong with the account itself, shown on the home and calculator pages.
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
