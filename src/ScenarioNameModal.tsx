import { useState } from 'react';
import Button from './Button';

interface ScenarioNameModalProps {
  /** Name to prefill the input with: the next default name for a brand new
   * scenario, or the scenario's current name when re-saving one that
   * already exists. */
  defaultName: string;
  /** When true, this is a re-save of an existing scenario: show both
   * "Save as New" and "Overwrite" instead of a single "Save" button. */
  isEditingExisting: boolean;
  onSaveAsNew: (name: string) => void;
  onOverwrite: (name: string) => void;
  onCancel: () => void;
}

// Quick popup for naming a scenario before it's saved. Built from Bootstrap's
// modal markup/classes but shown and hidden purely through conditional
// rendering rather than Bootstrap's JS — the project doesn't load Bootstrap's
// JS bundle anywhere else, so this avoids being the one place that needs it.
function ScenarioNameModal({ defaultName, isEditingExisting, onSaveAsNew, onOverwrite, onCancel }: ScenarioNameModalProps) {
  const [name, setName] = useState(defaultName);
  const trimmedName = name.trim();

  return (
    <>
      <div className="modal-backdrop show" />
      <div className="modal d-block" role="dialog" aria-modal="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Save Scenario</h5>
              <button type="button" className="btn-close" aria-label="Close" onClick={onCancel} />
            </div>
            <div className="modal-body">
              <label className="form-label" htmlFor="scenario-name-input">Scenario name</label>
              <input
                id="scenario-name-input"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="modal-footer">
              <Button variant="outline-secondary" onClick={onCancel}>
                Cancel
              </Button>
              {isEditingExisting && (
                <Button variant="outline-danger" disabled={!trimmedName} onClick={() => onOverwrite(trimmedName)}>
                  Overwrite
                </Button>
              )}
              <Button variant="success" disabled={!trimmedName} onClick={() => onSaveAsNew(trimmedName)}>
                {isEditingExisting ? 'Save as New' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default ScenarioNameModal;
