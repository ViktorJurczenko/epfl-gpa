import { useState, useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import HomePage from './HomePage';
import AuthPage from './AuthPage';
import Calculator from './Calculator';
import Button from './Button';
import ScenarioNameModal from './ScenarioNameModal';
import { TrashIcon, EditIcon } from './Icons';
import { gradeTierBadgeClass } from './gradeTier';
import { computeAverageForCourses } from './gradeMath';
import { createScenario, nextDefaultScenarioName } from './scenarios';
import type { Scenario } from './scenarios';
import type { SemesterEntry, CourseWithGrade } from './types';

function App() {
  // -- Auth ----------------------------------------------------------------
  // Null while loading or when no session exists; a User object when signed in.
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Restore any existing session on first load (e.g. after a page refresh).
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Keep the UI in sync with sign-in, sign-out, and token-refresh events.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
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

  // -- Main calculation state ----------------------------------------------
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);

  // -- Saved scenarios -----------------------------------------------------
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  // -- DB sync guard -------------------------------------------------------
  // Set to true after the initial data load completes so the debounced sync
  // effect below does not fire before the data has been fetched from the DB.
  const [dataLoaded, setDataLoaded] = useState(false);

  // -- Load (or clear) data when the signed-in user changes ----------------
  // Using user?.id as the dependency means this only re-runs when the actual
  // user changes (sign-in / sign-out), NOT on every auth token refresh.
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      // Signed out or guest -- reset everything to empty.
      setDataLoaded(false);
      setSemesterEntries([]);
      setSelectedBachelor('');
      setScenarios([]);
      return;
    }

    // Signed in -- fetch semester entries and scenarios in parallel.
    setDataLoaded(false);

    Promise.all([
      supabase
        .from('semester_entries')
        .select('*')
        .order('created_at', { ascending: true }),
      supabase
        .from('scenarios')
        .select('*')
        .order('created_at', { ascending: true }),
    ]).then(([entriesResult, scenariosResult]) => {
      // Map DB rows back to the app's SemesterEntry shape.
      const entries: SemesterEntry[] = (entriesResult.data ?? []).map(row => ({
        bachelor: row.bachelor,
        semester: row.semester,
        // `courses` is stored as JSON -- cast to the runtime type.
        courses: row.courses as unknown as CourseWithGrade[],
      }));
      setSemesterEntries(entries);
      // Pre-select the bachelor from the first loaded entry.
      if (entries.length > 0) setSelectedBachelor(entries[0].bachelor);

      // Map DB rows back to the app's Scenario shape.
      setScenarios((scenariosResult.data ?? []).map(row => ({
        id: row.id,
        name: row.name,
        bachelor: row.bachelor,
        // `semester_entries` is stored as JSON -- cast to runtime type.
        semesterEntries: row.semester_entries as unknown as SemesterEntry[],
        createdAt: new Date(row.created_at).getTime(),
      })));

      // Allow the sync effect to fire from here on.
      setDataLoaded(true);
    });
  }, [userId]);

  // -- Debounce-sync semester entries to DB --------------------------------
  // Strategy: delete all current rows for the user, then re-insert the full
  // current state. Simple and correct for small datasets.
  // The 1.5 s debounce prevents a write on every keystroke while typing grades.
  useEffect(() => {
    if (!user || !dataLoaded) return;

    const timer = setTimeout(async () => {
      // Remove everything first, then re-insert current state.
      const { error } = await supabase
        .from('semester_entries')
        .delete()
        .eq('user_id', user.id);

      if (!error && semesterEntries.length > 0) {
        await supabase.from('semester_entries').insert(
          semesterEntries.map(e => ({
            user_id: user.id,
            bachelor: e.bachelor,
            semester: e.semester,
            courses: e.courses,
          }))
        );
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

  // -- Scenario handlers ---------------------------------------------------

  const handleCreateScenario = () => {
    setDraftBachelor('');
    setDraftEntries([]);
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

  const handleDeleteScenario = (id: string) => {
    setScenarios(scenarios.filter(s => s.id !== id));
    // Persist the deletion immediately if signed in.
    if (user) {
      supabase
        .from('scenarios')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
    }
  };

  // Save the draft as a brand-new scenario.
  const handleSaveAsNew = (name: string) => {
    const newScenario = createScenario(name, draftBachelor, draftEntries);
    setScenarios([...scenarios, newScenario]);
    setShowSaveModal(false);
    setPage('calculator');
    // Persist if signed in.
    if (user) {
      supabase.from('scenarios').insert({
        id: newScenario.id,
        user_id: user.id,
        name: newScenario.name,
        bachelor: newScenario.bachelor,
        semester_entries: newScenario.semesterEntries,
      });
    }
  };

  // Overwrite an existing scenario with the current draft content.
  const handleOverwrite = (name: string) => {
    setScenarios(
      scenarios.map(s =>
        s.id === editingScenarioId
          ? { ...s, name, bachelor: draftBachelor, semesterEntries: draftEntries }
          : s
      )
    );
    setShowSaveModal(false);
    setPage('calculator');
    // Persist if signed in.
    if (user && editingScenarioId) {
      supabase
        .from('scenarios')
        .update({ name, bachelor: draftBachelor, semester_entries: draftEntries })
        .eq('id', editingScenarioId)
        .eq('user_id', user.id);
    }
  };

  // -- Render --------------------------------------------------------------

  if (page === 'home') {
    return (
      <HomePage
        onEnterGuest={() => setPage('calculator')}
        onGoToAuth={() => setPage('auth')}
        userEmail={user?.email ?? null}
        onSignOut={handleSignOut}
      />
    );
  }

  if (page === 'auth') {
    return (
      <AuthPage
        onBack={() => setPage('home')}
        onSuccess={() => setPage('calculator')}
      />
    );
  }

  if (page === 'scenario') {
    const editingScenario = scenarios.find(s => s.id === editingScenarioId);

    return (
      <div className="container mt-4">
        <Button variant="link" className="ps-0 mb-2 text-decoration-none" onClick={handleCancelScenario}>
          &larr; Cancel scenario
        </Button>
        <h1 className="text-center mb-4">
          {editingScenario ? `Editing "${editingScenario.name}"` : 'New Scenario'}
        </h1>

        <Calculator
          selectedBachelor={draftBachelor}
          setSelectedBachelor={setDraftBachelor}
          semesterEntries={draftEntries}
          setSemesterEntries={setDraftEntries}
        />

        <div className="text-center mb-4">
          <Button variant="success" size="lg" onClick={() => setShowSaveModal(true)}>
            Save current scenario
          </Button>
        </div>

        {showSaveModal && (
          <ScenarioNameModal
            defaultName={editingScenario ? editingScenario.name : nextDefaultScenarioName(scenarios.map(s => s.name))}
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
        .split('@')[0]              // "jean-pierre.dupont"
        .split('.')                 // ["jean-pierre", "dupont"]
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ')                  // "Jean-Pierre Dupont"
    : null;

  // page === 'calculator'
  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <Button variant="link" className="ps-0 text-decoration-none" onClick={() => setPage('home')}>
          &larr; Back to home
        </Button>
        {user && (
          <span className="small text-secondary">{user.email}</span>
        )}
      </div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          {displayName ? (
            // Signed-in: personalised greeting derived from the EPFL email.
            <>
              <h1 className="mb-0">Welcome, {displayName}</h1>
              <p className="text-secondary mb-0" style={{ fontSize: '0.9rem' }}>
                EPFL Grade Average Calculator
              </p>
            </>
          ) : (
            // Guest: generic title.
            <h1 className="mb-0">EPFL Grade Average Calculator</h1>
          )}
        </div>
        <Button variant="outline-primary" onClick={handleCreateScenario}>
          + Create Scenario
        </Button>
      </div>

      <Calculator
        selectedBachelor={selectedBachelor}
        setSelectedBachelor={setSelectedBachelor}
        semesterEntries={semesterEntries}
        setSemesterEntries={setSemesterEntries}
      />

      {/* Saved scenarios list -- only shown when at least one exists. */}
      {scenarios.length > 0 && (
        <div className="mb-4">
          <h3 className="h5 mb-3">Saved Scenarios</h3>
          <div className="card">
            <div className="card-body p-0">
              {scenarios.map((scenario, index) => {
                const average = computeAverageForCourses(scenario.semesterEntries.flatMap(e => e.courses));
                return (
                  <div
                    key={scenario.id}
                    className={`d-flex justify-content-between align-items-center gap-2 p-3 ${
                      index < scenarios.length - 1 ? 'border-bottom' : ''
                    }`}
                  >
                    <div className="me-2" style={{ minWidth: 0 }}>
                      <div className="fw-semibold">{scenario.name}</div>
                      <div className="small text-secondary">{scenario.bachelor || 'No Bachelor selected'}</div>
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
                        ariaLabel="Edit scenario"
                        onClick={() => handleOpenScenario(scenario)}
                      >
                        <EditIcon size={14} />
                      </Button>
                      <Button
                        variant="outline-danger"
                        className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
                        style={{ width: '28px', height: '28px' }}
                        ariaLabel="Delete scenario"
                        onClick={() => handleDeleteScenario(scenario.id)}
                      >
                        <TrashIcon size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
