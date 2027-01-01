import { useRef, useState } from 'react';
import type { SubmitEvent } from 'react';
import Button from '../../components/ui/buttons/Button';
import ModalDialog from '../../components/ui/modals/ModalDialog';
import { useTranslation } from '../../i18n/i18n';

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

// Quick popup for naming a scenario before it's saved. Shown by conditional
// rendering.
function ScenarioNameModal({
  defaultName,
  isEditingExisting,
  onSaveAsNew,
  onOverwrite,
  onCancel,
}: ScenarioNameModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(defaultName);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const trimmedName = name.trim();

  // Enter key inside the input should behave like clicking the primary
  // (success-styled) action -- "Save" for a brand-new scenario, "Save as
  // New" when re-saving an existing one -- rather than "Overwrite", so
  // wrapping the input in a <form> and giving only that button
  // type="submit" lets the browser's native Enter-submits-the-form
  // behavior drive it, instead of a manual keydown listener.
  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault();
    if (trimmedName) onSaveAsNew(trimmedName);
  };

  return (
    <ModalDialog
      title={t('scenarioModal.title')}
      closeLabel={t('scenarioModal.close')}
      onCancel={onCancel}
      initialFocusRef={nameInputRef}
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          <label className="form-label" htmlFor="scenario-name-input">
            {t('scenarioModal.nameLabel')}
          </label>
          <input
            ref={nameInputRef}
            id="scenario-name-input"
            type="text"
            className="form-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="modal-footer">
          <Button type="button" variant="outline-secondary" onClick={onCancel}>
            {t('scenarioModal.cancel')}
          </Button>
          {isEditingExisting && (
            <Button
              type="button"
              variant="outline-danger"
              disabled={!trimmedName}
              onClick={() => onOverwrite(trimmedName)}
            >
              {t('scenarioModal.overwrite')}
            </Button>
          )}
          <Button type="submit" variant="success" disabled={!trimmedName}>
            {isEditingExisting ? t('scenarioModal.saveAsNew') : t('scenarioModal.save')}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

export default ScenarioNameModal;
