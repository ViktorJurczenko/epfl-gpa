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
import type { SemesterEntry } from './types';

function App() {
  // -- Auth -------------------------------------------------------------
  // Null while loading or when no session exists; a User object when signed in.
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Restore any existing session on first load (e.g. after a page refresh).
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Listen for sign-in, sign-out, and token-refresh events for the
    // lifetime of the app so the UI always reflects the current session.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    // Unsubscribe when the App component unmounts (rare, but clean).
    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    // onAuthStateChange above will set user to null automatically.
    setPage('home');
  };

  // -- Navigation -------------------------------------------------------
  // Four screens controlled by a single state flag -- no router needed at
  // this scale. Each branch in the render block returns a full-screen view.
  //
  //   'home'       -- landing page (two-option or welcome-back layout)
  //   'auth'       -- EPFL sign-in / sign-up form
  //   'calculator' -- main calculation view
  //   'scenario'   -- disposable "what-if" Calculator draft
  const [page, setPage] = useState<'home' | 'auth' | 'calculator' | 'scenario'>('home');

  // -- Main calculation state -------------------------------------------
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);

  // -- Saved scenarios --------------------------------------------------
  // In-memory only for now. Persistence (reading/writing to Supabase) will
  // be added once the auth layer is in place and the data model is finalised.
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  // -- Scenario draft state ---------------------------------------------
  // A second Calculator's worth of state used while creating or editing a
  // scenario, so the main calculation state is never touched during a draft.
  const [draftBachelor, setDraftBachelor] = useState<string>('');
  const [draftEntries, setDraftEntries] = useState<SemesterEntry[]>([]);
  // The id of the scenario being edited, or null for a brand-new draft.
  // Determines whether the save modal offers "Overwrite".
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  // -- Scenario handlers ------------------------------------------------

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

  // Leaving the draft without saving discards it -- nothing to persist yet.
  const handleCancelScenario = () => {
    setShowSaveModal(false);
    setPage('calculator');
  };

  const handleDeleteScenario = (id: string) => {
    setScenarios(scenarios.filter(s => s.id !== id));
  };

  // Save the draft as a brand-new scenario (always available).
  const handleSaveAsNew = (name: string) => {
    const newScenario = createScenario(name, draftBachelor, draftEntries);
    setScenarios([...scenarios, newScenario]);
    setShowSaveModal(false);
    setPage('calculator');
  };

  // Overwrite an existing scenario in-place (only available when re-editing one).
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
  };

  // -- Render -----------------------------------------------------------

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
    // Defined only when re-editing a previously saved scenario.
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

        {/* Save button at the bottom of the page, after the draft is ready. */}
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

  // page === 'calculator'
  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <Button variant="link" className="ps-0 text-decoration-none" onClick={() => setPage('home')}>
          &larr; Back to home
        </Button>
        {/* Show the signed-in email so the user knows whose session is active. */}
        {user && (
          <span className="small text-secondary">{user.email}</span>
        )}
      </div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="mb-0">EPFL Grade Average Calculator</h1>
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

      {/* Saved scenarios list -- only rendered once at least one exists. */}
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
