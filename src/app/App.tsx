import { useState, useEffect, useRef } from 'react';
import { supabase } from '../persistence/supabaseClient';
import { useAuth } from '../features/auth/useAuth';
import { useTheme } from '../features/settings/useTheme';
import HomePage from '../features/home/HomePage';
import AuthPage from '../features/auth/AuthPage';
import Calculator from '../features/calculator/Calculator';
import Button from '../components/ui/buttons/Button';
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
import type { SemesterEntry, CourseWithGrade } from '../domain/types';
import type { Json } from '../persistence/database.types';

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

  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleSignOut = async () => {
    await signOut();
    // onAuthStateChange will set user to null, which triggers the load
    // effect below to clear all state automatically.
    setPage('home');
  };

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

  // -- Main calculation state ----------------------------------------------
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);

  // -- Saved scenarios -----------------------------------------------------
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  // -- DB sync guard -------------------------------------------------------
  // Set to true after the initial data load completes so the debounced sync
  // effect below does not fire before the data has been fetched from the DB.
  const [dataLoaded, setDataLoaded] = useState(false);
  // True when the saved data couldn't be read. The calculator is hidden then:
  // an empty one would look like an empty account.
  const [loadFailed, setLoadFailed] = useState(false);
  // Incremented by the Retry button to run the load again.
  const [loadAttempt, setLoadAttempt] = useState(0);
  // The entries exactly as they came from the database. While the state is
  // still this same array, nothing was edited and there is nothing to save.
  const loadedEntries = useRef<SemesterEntry[] | null>(null);

  // -- Save status indicator ------------------------------------------------
  // Surfaces the debounced sync below in the header, since it otherwise
  // happens silently: 'saving' as soon as a change is pending (during the
  // debounce window), 'saved' once the write completes, then back to
  // 'idle' a couple seconds later so it doesn't linger indefinitely.
  // 'error' stays until the next change, which retries the whole save from
  // the in-memory state.
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (saveStatus !== 'saved') return;
    const timer = setTimeout(() => setSaveStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  // -- Load (or clear) data when the signed-in user changes ----------------
  // Using user?.id as the dependency means this only re-runs when the actual
  // user changes (sign-in / sign-out), NOT on every auth token refresh.
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      // Signed out or guest -- reset everything to empty.
      setLoadFailed(false);
      setDataLoaded(false);
      setSemesterEntries([]);
      setSelectedBachelor('');
      setScenarios([]);
      return;
    }

    // Signed in -- fetch semester entries and scenarios in parallel.
    setDataLoaded(false);
    // Set when the user changes before the answer arrives, so one account's
    // data never shows up after signing out or in another account.
    let cancelled = false;

    // The error stays on screen during a retry: an empty calculator would
    // accept edits that the answer then replaces.
    const showLoadError = (error: unknown) => {
      console.error('Loading saved data failed:', error);
      setLoadFailed(true);
    };

    Promise.all([
      supabase.from('semester_entries').select('*').order('created_at', { ascending: true }),
      supabase.from('scenarios').select('*').order('created_at', { ascending: true }),
    ])
      .then(([entriesResult, scenariosResult]) => {
        if (cancelled) return;

        // A failed read has no rows, like an empty account. Stop here, with
        // dataLoaded still false: otherwise the sync below would save that empty
        // state, deleting everything the user has.
        const loadError = entriesResult.error ?? scenariosResult.error;
        if (loadError) {
          showLoadError(loadError);
          return;
        }

        // Map DB rows back to the app's SemesterEntry shape.
        const entries: SemesterEntry[] = (entriesResult.data ?? []).map((row) => ({
          bachelor: row.bachelor,
          semester: row.semester,
          // `courses` is stored as JSON -- cast to the runtime type.
          courses: row.courses as unknown as CourseWithGrade[],
        }));
        loadedEntries.current = entries;
        setSemesterEntries(entries);
        // Pre-select the bachelor from the first loaded entry.
        if (entries.length > 0) setSelectedBachelor(entries[0].bachelor);

        // Map DB rows back to the app's Scenario shape.
        setScenarios(
          (scenariosResult.data ?? []).map((row) => ({
            id: row.id,
            name: row.name,
            bachelor: row.bachelor,
            // `semester_entries` is stored as JSON -- cast to runtime type.
            semesterEntries: row.semester_entries as unknown as SemesterEntry[],
            createdAt: new Date(row.created_at).getTime(),
          })),
        );

        // Allow the sync effect to fire from here on.
        setLoadFailed(false);
        setDataLoaded(true);
      })
      .catch((error: unknown) => {
        // Supabase returns its errors, so this is an unexpected one, such as a
        // stored row the mapping above can't read.
        if (!cancelled) showLoadError(error);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, loadAttempt]);

  // -- Debounce-sync semester entries to DB --------------------------------
  // Strategy: delete all current rows for the user, then re-insert the full
  // current state. Simple and correct for small datasets.
  // The 1.5 s debounce prevents a write on every keystroke while typing grades.
  useEffect(() => {
    if (!user || !dataLoaded) return;
    // Relies on every edit producing a new array (see CLAUDE.md): one made in
    // place would never be saved.
    if (semesterEntries === loadedEntries.current) return;

    setSaveStatus('saving');
    const timer = setTimeout(async () => {
      // Remove everything first, then re-insert current state.
      // Not atomic: if the insert fails after the delete, the database is
      // empty until the next successful save (see .claude/PLAN.md).
      const { error: deleteError } = await supabase
        .from('semester_entries')
        .delete()
        .eq('user_id', user.id);
      let error = deleteError;

      if (!error && semesterEntries.length > 0) {
        const { error: insertError } = await supabase.from('semester_entries').insert(
          semesterEntries.map((e) => ({
            user_id: user.id,
            bachelor: e.bachelor,
            semester: e.semester,
            courses: e.courses as unknown as Json,
          })),
        );
        error = insertError;
      }

      if (error) {
        console.error('Saving semester entries failed:', error);
        setSaveStatus('error');
      } else {
        setSaveStatus('saved');
      }
    }, 1500);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semesterEntries, userId, dataLoaded]);

  // -- Scenario draft state ------------------------------------------------
  // A second Calculator's worth of state for creating / editing a scenario
  // without touching the main calculation state.
  const [draftBachelor, setDraftBachelor] = useState<string>('');
  const [draftEntries, setDraftEntries] = useState<SemesterEntry[]>([]);
  // The id of the scenario being edited, or null when starting a new draft.
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  // The last scenario write that failed, shown above the list. `retry` is set
  // when the scenario is only on screen and sending it again can fix that.
  const [scenarioError, setScenarioError] = useState<{
    message: string;
    retry: (() => void) | null;
  } | null>(null);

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

  // Scenario writes update the screen first and the database after. On a
  // failure the user is told: a failed delete puts the scenario back (the
  // database still has it); a failed save keeps it on screen, with a retry,
  // so the user's work isn't thrown away.
  const handleDeleteScenario = (id: string) => {
    const removed = scenarios.find((s) => s.id === id);
    if (!removed) return;
    setScenarios(scenarios.filter((s) => s.id !== id));
    setScenarioError(null);
    // supabase-js's query builder is a thenable: the request is only sent
    // once something consumes it via .then()/await, so it can't be a bare
    // fire-and-forget statement.
    if (user) {
      supabase
        .from('scenarios')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)
        .then(({ error }) => {
          if (!error) return;
          console.error('Failed to delete scenario:', error);
          setScenarios((prev) => [...prev, removed].sort((a, b) => a.createdAt - b.createdAt));
          setScenarioError({
            message: t('app.scenarioDeleteFailed', { name: removed.name }),
            retry: null,
          });
        });
    }
  };

  // Upsert (insert, or update if the id already exists) rather than insert,
  // so a retry after a lost response doesn't fail on the duplicate id.
  const persistNewScenario = (scenario: Scenario) => {
    if (!user) return;
    supabase
      .from('scenarios')
      .upsert({
        id: scenario.id,
        user_id: user.id,
        name: scenario.name,
        bachelor: scenario.bachelor,
        semester_entries: scenario.semesterEntries as unknown as Json,
      })
      .then(({ error }) => {
        if (!error) return;
        console.error('Failed to save scenario:', error);
        setScenarioError({
          message: t('app.scenarioSaveFailed', { name: scenario.name }),
          retry: () => persistNewScenario(scenario),
        });
      });
  };

  const persistScenarioUpdate = (
    id: string,
    name: string,
    bachelor: string,
    entries: SemesterEntry[],
  ) => {
    if (!user) return;
    supabase
      .from('scenarios')
      .update({ name, bachelor, semester_entries: entries as unknown as Json })
      .eq('id', id)
      .eq('user_id', user.id)
      .then(({ error }) => {
        if (!error) return;
        console.error('Failed to update scenario:', error);
        setScenarioError({
          message: t('app.scenarioSaveFailed', { name }),
          retry: () => persistScenarioUpdate(id, name, bachelor, entries),
        });
      });
  };

  // Save the draft as a brand-new scenario.
  const handleSaveAsNew = (name: string) => {
    const newScenario = createScenario(name, draftBachelor, draftEntries);
    setScenarios([...scenarios, newScenario]);
    setShowSaveModal(false);
    setPage('calculator');
    setScenarioError(null);
    persistNewScenario(newScenario);
  };

  // Overwrite an existing scenario with the current draft content.
  const handleOverwrite = (name: string) => {
    setScenarios(
      scenarios.map((s) =>
        s.id === editingScenarioId
          ? { ...s, name, bachelor: draftBachelor, semesterEntries: draftEntries }
          : s,
      ),
    );
    setShowSaveModal(false);
    setPage('calculator');
    setScenarioError(null);
    if (editingScenarioId) {
      persistScenarioUpdate(editingScenarioId, name, draftBachelor, draftEntries);
    }
  };

  // -- Render --------------------------------------------------------------

  if (page === 'home') {
    return (
      <>
        <SettingsButton theme={theme} onToggleTheme={toggleTheme} />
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
          {!loadFailed && (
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

      {loadFailed ? (
        <div
          className="alert alert-danger d-flex justify-content-between align-items-center gap-2"
          role="alert"
        >
          <span>{t('app.loadFailed')}</span>
          <Button
            variant="outline-danger"
            size="sm"
            className="flex-shrink-0"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          >
            {t('app.retry')}
          </Button>
        </div>
      ) : (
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
                <span>{scenarioError.message}</span>
                <div className="d-flex gap-2 flex-shrink-0">
                  {scenarioError.retry && (
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => {
                        const retry = scenarioError.retry;
                        setScenarioError(null);
                        retry?.();
                      }}
                    >
                      {t('app.retry')}
                    </Button>
                  )}
                  <button
                    type="button"
                    className="btn-close"
                    aria-label={t('app.dismiss')}
                    onClick={() => setScenarioError(null)}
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
                            onClick={() => handleDeleteScenario(scenario.id)}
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

export default App;
