import Button from '../buttons/Button';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before a destructive action. Same approach as ScenarioNameModal:
// Bootstrap's modal markup, shown by conditional rendering, without
// Bootstrap's JS bundle.
function ConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <>
      <div className="modal-backdrop show" />
      <div className="modal d-block" role="dialog" aria-modal="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button
                type="button"
                className="btn-close"
                aria-label={cancelLabel}
                onClick={onCancel}
              />
            </div>
            <div className="modal-body">{message}</div>
            <div className="modal-footer">
              {/* Focus on the safe choice, so Enter doesn't destroy anything. */}
              <Button type="button" variant="outline-secondary" onClick={onCancel} autoFocus>
                {cancelLabel}
              </Button>
              <Button type="button" variant="danger" onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default ConfirmModal;
