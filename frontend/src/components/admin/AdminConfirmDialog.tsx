import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef } from 'react';

export function AdminConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirm change',
  busy = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      aria-labelledby="admin-confirm-title"
      className="admin-dialog admin-confirm-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClose={onCancel}
      ref={dialogRef}
    >
      <span className="admin-dialog-alert-icon" aria-hidden="true"><AlertTriangle size={20} /></span>
      <h2 id="admin-confirm-title">{title}</h2>
      <p>{description}</p>
      <div className="admin-dialog-actions">
        <button className="admin-button admin-button--secondary" disabled={busy} onClick={onCancel} type="button">
          Cancel
        </button>
        <button className="admin-button admin-button--danger" disabled={busy} onClick={onConfirm} type="button">
          {busy ? 'Saving…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}