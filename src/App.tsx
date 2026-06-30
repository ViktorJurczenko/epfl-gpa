import { useState } from 'react';
import HomePage from './HomePage';
import Calculator from './Calculator';
import Button from './Button';
import ScenarioNameModal from './ScenarioNameModal';
import { TrashIcon, EditIcon } from './Icons';
import { gradeTierBadgeClass } from './gradeTier';
import { computeAverageForCourses } from './gradeMath';
import { createScenarioId, nextDefaultScenarioName } from './scenarios';
import type { Scenario } from './scenarios';
import type { SemesterEntry } from './types';

function App() {
  // Three-screen flow: a landing page, the main calculator, and a scenario
  // draft (a second, disposable Calculator used to explore "what if" cases
  // before optionally saving them). No router is in use elsewhere in this
  // project, so a plain state flag is enough.
  const [page, setPage] = useState<'home' | 'calculator' | 'scenario'>('home');

  // Main calculation state.
  const [selectedBachelor, setSelectedBachelor] = useState<string>('');
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);

  // Saved scenarios. In-memory only for now — persistence is planned for
  // when accounts are introduced, not before.
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  // Scenario draft state: a second Calculator's worth of state, used while
  // creating a new scenario or re-editing a previously saved one.
  const [draftBachelor, setDraftBachelor] = useState<string>('');
  const [draftEntries, setDraftEntries] = useState<SemesterEntry[]>([]);
  // The id of the scenario currently being edited, or null while drafting a
  // brand new one. Determines whether the save modal offers "Overwrite".
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  // Start a fresh scenario draft from a blank Calculator.
  const handleCreateScenario = () => {
    setDraftBachelor('');
    setDraftEntries([]);
    setEditingScenarioId(null);
    setPage('scenario');
  };

  // Reopen a previously saved scenario into the draft Calculator for editing.
  const handleOpenScenario = (scenario: Scenario) => {
    setDraftBachelor(scenario.bachelor);
    setDraftEntries(scenario.semesterEntries);
    setEditingScenarioId(scenario.id);
    setPage('scenario');
  };

  // Leaving the scenario draft without saving discards it — there's nothing
  // to persist anyway since scenarios only exist in memory until saved.
  const handleCancelScenario = () => {
    setShowSaveModal(false);
    setPage('calculator');
  };

  const handleDeleteScenario = (id: string) => {
    setScenarios(scenarios.filter(s => s.id !== id));
  };

  const handleSaveAsNew = (name: string) => {
    const newScenario: Scenario = {
      id: createScenarioId(),
      name,
      bachelor: draftBachelor,
      semesterEntries: draftEntries,
      createdAt: Date.now(),
    };
    setScenarios([...scenarios, newScenario]);
    setShowSaveModal(false);
    setPage('calculator');
  };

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

  if (page === 'home') {
    return <HomePage onEnter={() => setPage('calculator')} />;
  }

  if (page === 'scenario') {
    // Set only when re-editing a scenario that was already saved at least
    // once — drives whether the save modal offers "Overwrite" and what name
    // it prefills.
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

        {/* "Save current scenario" sits at the end of the page, once the
            draft below it is in the shape the user wants to keep. */}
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

  return (
    <div className="container mt-4">
      <Button variant="link" className="ps-0 mb-2 text-decoration-none" onClick={() => setPage('home')}>
        &larr; Back to home
      </Button>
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

      {/* Saved scenarios live at the bottom of the main calculator page, each
          showing its GPA so different "what if" cases can be compared at a
          glance. Only rendered once at least one scenario has been saved. */}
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
                        {average !== null ? average : '—'}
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
