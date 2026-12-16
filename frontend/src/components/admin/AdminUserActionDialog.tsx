import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, LoaderCircle, ShieldAlert, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AdminStatusBadge } from './AdminStatusBadge';
import { getApiErrorMessage } from '../../lib/apiError';
import {
  getAdminUserDetails,
  type AdminUser,
  type AdminUserDependencies,
} from '../../services/platformService';
import { formatAdminDate, roleLabel } from '../../pages/admin/adminUtils';

const dependencyLabels: Array<[keyof AdminUserDependencies, string]> = [
  ['ownedRestaurants', 'Owned restaurants'],
  ['customerOrders', 'Customer orders'],
  ['deliveryAssignments', 'Delivery assignments'],
  ['reservations', 'Reservations'],
  ['restaurantReviews', 'Restaurant reviews'],
  ['deliveryRatingsGiven', 'Ratings submitted'],
  ['deliveryRatingsReceived', 'Ratings received'],
  ['preferences', 'Preferences'],
  ['recommendationEvents', 'Recommendation events'],
  ['notifications', 'Notifications'],
  ['auditLogEntries', 'Audit history entries'],
];

export function AdminUserActionDialog({
  mode,
  user,
  busy,
  onClose,
  onConfirm,
}: {
  mode: 'details' | 'activate' | 'deactivate' | 'delete';
  user: AdminUser;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState('');
  const needsDependencies = mode === 'details' || mode === 'delete';
  const detailsQuery = useQuery({
    queryKey: ['admin-user-details', user.id],
    queryFn: () => getAdminUserDetails(user.id),
    enabled: needsDependencies,
  });
  const details = detailsQuery.data;
  const isStatusAction = mode === 'activate' || mode === 'deactivate';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const title = mode === 'details'
    ? 'User details'
    : mode === 'activate'
      ? 'Activate Account'
      : mode === 'deactivate'
        ? 'Deactivate Account'
        : 'Permanently Delete User';

  function submit() {
    if (mode === 'delete' && (confirmation !== 'DELETE' || !details?.canDelete)) return;
    onConfirm();
  }

  return (
    <dialog
      aria-describedby="admin-user-action-description"
      aria-labelledby="admin-user-action-title"
      className={`admin-dialog admin-user-action-dialog${mode === 'delete' ? ' admin-user-action-dialog--delete' : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="admin-dialog-header">
        <div>
          <p className="admin-eyebrow">Account management</p>
          <h2 id="admin-user-action-title">{title}</h2>
          <p id="admin-user-action-description">
            {mode === 'activate' && 'Are you sure you want to activate this account? This user will be able to sign in and access their authorized features again.'}
            {mode === 'deactivate' && 'This user will no longer be able to sign in or access protected features. Their existing records and history will be preserved.'}
            {mode === 'delete' && 'Review the account details and associated records before confirming removal.'}
            {mode === 'details' && 'Review the account profile and related records available to administrators.'}
          </p>
        </div>
        <button aria-label="Close dialog" className="admin-icon-button" disabled={busy} onClick={onClose} type="button"><X size={19} /></button>
      </div>

      <div className="admin-user-action-identity">
        <span aria-hidden="true" className="admin-user-avatar admin-user-avatar--large">{user.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</span>
        <span><strong>{user.fullName}</strong><small>{user.email}</small></span>
      </div>

      {isStatusAction && (
        <div className="admin-user-action-status">
          <AdminStatusBadge status={user.isActive ? 'active' : 'inactive'} />
          <span>{user.isActive ? 'Currently active' : 'Currently inactive'}</span>
        </div>
      )}

      {needsDependencies && detailsQuery.isLoading && <div aria-label="Loading account details" className="admin-user-details-loading"><LoaderCircle aria-hidden="true" className="is-spinning" size={18} /> Checking associated records…</div>}
      {needsDependencies && detailsQuery.isError && (
        <div className="admin-error-panel" role="alert">
          <div><strong>Account details couldn’t be loaded.</strong><span>{getApiErrorMessage(detailsQuery.error, 'Please try again.')}</span></div>
          <button className="admin-button admin-button--secondary" onClick={() => void detailsQuery.refetch()} type="button">Retry</button>
        </div>
      )}

      {mode === 'details' && details && (
        <>
          <dl className="admin-user-details-list admin-user-details-list--expanded">
            <div><dt>Phone</dt><dd>{details.user.phone || 'Not provided'}</dd></div>
            <div><dt>Role</dt><dd>{roleLabel(details.user.role)}</dd></div>
            <div><dt>Status</dt><dd>{details.user.isActive ? 'Active' : 'Inactive'}</dd></div>
            <div><dt>Registered</dt><dd>{formatAdminDate(details.user.createdAt)}</dd></div>
          </dl>
          <section aria-label="Associated records" className="admin-user-dependencies">
            <h3>Associated records</h3>
            <div>{dependencyLabels.map(([key, label]) => <span key={key}><small>{label}</small><strong>{details.dependencies[key].toLocaleString()}</strong></span>)}</div>
          </section>
          {details.blockers.length > 0 && <p className="admin-user-deletion-note"><ShieldAlert aria-hidden="true" size={16} /> Permanent deletion is blocked because this account has {details.blockers.join(', ')}.</p>}
        </>
      )}

      {mode === 'delete' && details && (
        <>
          <dl className="admin-user-details-list admin-user-details-list--expanded">
            <div><dt>Role</dt><dd>{roleLabel(details.user.role)}</dd></div>
            <div><dt>Account status</dt><dd>{details.user.isActive ? 'Active' : 'Inactive'}</dd></div>
          </dl>
          <section aria-label="Deletion dependency summary" className="admin-user-dependencies">
            <h3>Dependency check</h3>
            <div>{dependencyLabels.map(([key, label]) => <span key={key}><small>{label}</small><strong>{details.dependencies[key].toLocaleString()}</strong></span>)}</div>
          </section>
          <p className="admin-user-delete-warning"><AlertTriangle aria-hidden="true" size={18} /> This action is permanent and cannot be recovered. The selected user account will be removed from the system.</p>
          {details.blockers.length > 0 ? (
            <p className="admin-user-deletion-note" role="alert">Cannot delete this account: {details.blockers.join('; ')}.{details.dependencies.ownedRestaurants + details.dependencies.customerOrders + details.dependencies.deliveryAssignments + details.dependencies.reservations + details.dependencies.restaurantReviews + details.dependencies.deliveryRatingsGiven + details.dependencies.deliveryRatingsReceived > 0 ? ' Deactivate the account instead.' : ''}</p>
          ) : (
            <label className="admin-delete-confirm-field"><span>Type <strong>DELETE</strong> to confirm</span><input autoComplete="off" onChange={(event) => setConfirmation(event.target.value)} value={confirmation} /></label>
          )}
        </>
      )}

      <div className="admin-dialog-actions">
        <button className="admin-button admin-button--secondary" disabled={busy} onClick={onClose} type="button">{mode === 'details' ? 'Close' : 'Cancel'}</button>
        {mode !== 'details' && <button
          className={`admin-button ${mode === 'delete' ? 'admin-button--danger' : 'admin-button--primary'}`}
          disabled={busy || (mode === 'delete' && (!details?.canDelete || confirmation !== 'DELETE' || detailsQuery.isLoading || detailsQuery.isError)) || (needsDependencies && (detailsQuery.isLoading || detailsQuery.isError))}
          onClick={submit}
          type="button"
        >
          {busy ? 'Please wait…' : mode === 'activate' ? 'Activate Account' : mode === 'deactivate' ? 'Deactivate Account' : 'Delete Permanently'}
        </button>}
      </div>
    </dialog>
  );
}