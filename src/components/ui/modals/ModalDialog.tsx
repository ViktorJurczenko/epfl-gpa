import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';

interface ModalDialogProps {
  title: string;
  /** Accessible name of the × button in the header. */
  closeLabel: string;
  /** Called for Escape and the × button. The parent then stops rendering the dialog. */
  onCancel: () => void;
  /** The element that gets the focus when the dialog opens. */
  initialFocusRef: RefObject<HTMLElement | null>;
  /** The rest of the dialog, usually a `modal-body` and a `modal-footer`. */
  children: ReactNode;
}

// The frame shared by ConfirmModal and ScenarioNameModal: the browser's own
// <dialog> with Bootstrap's modal look, open for as long as it is rendered.
// showModal() makes the browser keep the focus inside, make the page behind
// inert, and give the focus back to the previous element on close.
function ModalDialog({ title, closeLabel, onCancel, initialFocusRef, children }: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, because its cleanup runs while the dialog is still in the
  // page: close() can only give the focus back from there.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    // Not autoFocus: React applies it before showModal(), while the dialog is
    // still hidden and can't take the focus.
    initialFocusRef.current?.focus();

    return () => dialog.close();
  }, [initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(e) => {
        // The parent closes the dialog by no longer rendering it, so the
        // browser must not also close it on its own.
        e.preventDefault();
        onCancel();
      }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id={titleId}>
              {title}
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label={closeLabel}
              onClick={onCancel}
            />
          </div>
          {children}
        </div>
      </div>
    </dialog>
  );
}

export default ModalDialog;
