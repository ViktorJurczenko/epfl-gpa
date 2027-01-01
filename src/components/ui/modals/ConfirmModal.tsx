import { useRef } from 'react';
import Button from '../buttons/Button';
import ModalDialog from './ModalDialog';

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Asks before a destructive action. Shown by conditional rendering.
function ConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  // Focus on the safe choice, so Enter doesn't destroy anything.
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <ModalDialog
      title={title}
      closeLabel={cancelLabel}
      onCancel={onCancel}
      initialFocusRef={cancelButtonRef}
    >
      <div className="modal-body">{message}</div>
      <div className="modal-footer">
        <Button ref={cancelButtonRef} type="button" variant="outline-secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="button" variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </ModalDialog>
  );
}

export default ConfirmModal;
