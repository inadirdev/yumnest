import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { UserRole } from '../../types/auth';
import type { AdminUser } from '../../services/platformService';
import { formatAdminDate, roleLabel } from '../../pages/admin/adminUtils';

export function AdminUserDialog({
  user,
  isCurrentUser,
  roleOnly = false,
  onClose,
  onSave,
}: {
  user: AdminUser;
  isCurrentUser: boolean;
  roleOnly?: boolean;
  onClose: () => void;
  onSave: (updates: { role: UserRole; isActive: boolean }) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [role, setRole] = useState(user.role);
  const [isActive, setIsActive] = useState(user.isActive);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ role, isActive });
  }

  return (
    <dialog
      aria-describedby="admin-user-dialog-description"
      aria-labelledby="admin-user-dialog-title"
      className="admin-dialog admin-form-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="admin-dialog-header">
        <div>
          <p className="admin-eyebrow">Account details</p>
          <h2 id="admin-user-dialog-title">Manage user</h2>
          <p id="admin-user-dialog-description">Review account information and access.</p>
        </div>
        <button aria-label="Close dialog" className="admin-icon-button" onClick={onClose} type="button"><X size={19} /></button>
      </div>
      <div className="admin-user-detail-card">
        <span className="admin-user-avatar admin-user-avatar--large" aria-hidden="true">
          {user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}
        </span>
        <div><strong>{user.fullName}</strong><span>{user.email}</span></div>
      </div>
      <dl className="admin-user-details-list">
        <div><dt>Phone</dt><dd>{user.phone || 'Not provided'}</dd></div>
        <div><dt>Registered</dt><dd>{formatAdminDate(user.createdAt)}</dd></div>
      </dl>
      {isCurrentUser && <p className="admin-field-hint">Your own administrator role and account status cannot be changed here.</p>}
      <form className="admin-form" onSubmit={submit}>
        <label className="admin-form-field">
          <span>Role</span>
          <select disabled={isCurrentUser} onChange={(event) => setRole(event.target.value as UserRole)} value={role}>
            <option value="CUSTOMER">Customer</option>
            <option value="RESTAURANT">Restaurant owner</option>
            <option value="DELIVERY">Delivery rider</option>
            <option value="ADMIN">Administrator</option>
          </select>
        </label>
        {!roleOnly && <label className={`admin-toggle-field${isCurrentUser ? ' admin-toggle-field--disabled' : ''}`}>
          <span><strong>Account active</strong><small>Inactive accounts cannot sign in.</small></span>
          <input checked={isActive} disabled={isCurrentUser} onChange={(event) => setIsActive(event.target.checked)} type="checkbox" />
        </label>}
        <p className="admin-field-hint">Current role: {roleLabel(user.role)}</p>
        <div className="admin-dialog-actions">
          <button className="admin-button admin-button--secondary" onClick={onClose} type="button">Cancel</button>
          <button className="admin-button admin-button--primary" disabled={isCurrentUser} type="submit">Review changes</button>
        </div>
      </form>
    </dialog>
  );
}