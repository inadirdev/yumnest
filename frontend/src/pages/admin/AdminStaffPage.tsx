import { Plus, Search, ShieldCheck, UserRound } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/useAuth';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminDataTable } from '../../components/admin/AdminDataTable';
import type { AdminColumn } from '../../components/admin/AdminDataTable';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminPagination } from '../../components/admin/AdminPagination';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminUserDialog } from '../../components/admin/AdminUserDialog';
import { StaffAccountDialog } from '../../components/admin/StaffAccountDialog';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import {
  createAdminUser,
  getAdminUsers,
  updateAdminUser,
} from '../../services/platformService';
import type { AdminManagedRole, AdminUser, CreateStaffUserInput } from '../../services/platformService';
import type { UserRole } from '../../types/auth';
import { formatAdminDate, getInitials, roleLabel } from './adminUtils';

const staffPageSize = 12;

export function AdminStaffPage() {
  const { user: currentUser } = useAuth();
  const { searchTerm, setSearchTerm, page, setPage } = useAdminSearch();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'all' | AdminManagedRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [confirm, setConfirm] = useState<{
    user: AdminUser;
    action: 'deactivate' | 'activate';
    updates?: { role: UserRole; isActive: boolean };
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const staffQuery = useQuery({
    queryKey: ['admin-staff', page, searchTerm, roleFilter, statusFilter],
    queryFn: () => getAdminUsers({
      page,
      limit: staffPageSize,
      search: searchTerm.trim() || undefined,
      role: roleFilter === 'all' ? undefined : roleFilter,
      isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      staffOnly: true,
    }),
  });
  const createMutation = useMutation({ mutationFn: createAdminUser });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { role?: UserRole; isActive?: boolean } }) =>
      updateAdminUser(id, input),
  });
  const records = staffQuery.data?.data ?? [];

  async function submitStaff(input: CreateStaffUserInput) {
    try {
      await createMutation.mutateAsync(input);
      toast.success('Staff account created. Share the login details securely.');
      setDialogOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
      ]);
    } catch {
      // The form displays the API error inline.
    }
  }

  function requestEdit(updates: { role: string; isActive: boolean }) {
    if (!editingUser) return;
    if (editingUser.id === currentUser?.id) {
      toast.error('You cannot change your own administrator access.');
      return;
    }
    const role = updates.role as UserRole;
    if (role === editingUser.role && updates.isActive === editingUser.isActive) {
      setEditingUser(null);
      return;
    }
    setConfirm({
      user: editingUser,
      action: updates.isActive ? 'activate' : 'deactivate',
      updates: { role, isActive: updates.isActive },
    });
  }

  async function confirmUpdate() {
    if (!confirm) return;
    setSaving(true);
    try {
      if (confirm.updates) {
        const updates: { role?: UserRole; isActive?: boolean } = {};
        if (confirm.updates.role !== confirm.user.role) updates.role = confirm.updates.role;
        if (confirm.updates.isActive !== confirm.user.isActive) updates.isActive = confirm.updates.isActive;
        await updateMutation.mutateAsync({ id: confirm.user.id, input: updates });
      } else {
        await updateMutation.mutateAsync({ id: confirm.user.id, input: { isActive: confirm.action === 'activate' } });
      }
      toast.success('Staff account updated.');
      setConfirm(null);
      setEditingUser(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
      ]);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Staff account could not be updated.'));
      setConfirm(null);
    } finally {
      setSaving(false);
    }
  }

  const columns: AdminColumn<AdminUser>[] = [
    {
      key: 'name',
      heading: 'Staff member',
      render: (row) => <div className="admin-table-person"><span className="admin-user-avatar" aria-hidden="true">{getInitials(row.fullName)}</span><span><strong>{row.fullName}</strong><small>{row.email}</small></span></div>,
    },
    { key: 'phone', heading: 'Phone', render: (row) => row.phone || <span className="admin-muted">Not provided</span> },
    { key: 'role', heading: 'Role', render: (row) => <span className={`admin-role-badge admin-role-badge--${row.role.toLowerCase()}`}>{roleLabel(row.role)}</span> },
    { key: 'status', heading: 'Account status', render: (row) => <AdminStatusBadge status={row.isActive ? 'active' : 'inactive'} /> },
    { key: 'created', heading: 'Created', render: (row) => formatAdminDate(row.createdAt) },
    {
      key: 'actions',
      heading: 'Actions',
      className: 'admin-table-actions',
      render: (row) => (
        <div className="admin-row-actions">
          <button className="admin-button admin-button--small admin-button--secondary" onClick={() => setEditingUser(row)} type="button">Manage</button>
          {row.id !== currentUser?.id && (
            <button
              className={`admin-button admin-button--small ${row.isActive ? 'admin-button--danger-outline' : 'admin-button--secondary'}`}
              onClick={() => setConfirm({ user: row, action: row.isActive ? 'deactivate' : 'activate' })}
              type="button"
            >{row.isActive ? 'Deactivate' : 'Activate'}</button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <AdminPageHeader
        actions={<button className="admin-button admin-button--primary" onClick={() => { createMutation.reset(); setDialogOpen(true); }} type="button"><Plus size={17} /> Create staff account</button>}
        description="Manage administrator, restaurant-owner, and delivery-rider access."
        title="Staff accounts"
      />
      <div className="admin-staff-note"><ShieldCheck size={18} /><span>Staff passwords are securely hashed by the server and are never shown after account creation.</span></div>
      <section className="admin-card admin-list-card">
        <div className="admin-filter-toolbar">
          <span className="admin-filter-heading"><UserRound size={17} /> Team directory</span>
          <label className="admin-filter-field"><span>Role</span><select onChange={(event) => { setRoleFilter(event.target.value as typeof roleFilter); setPage(1); }} value={roleFilter}><option value="all">All staff roles</option><option value="RESTAURANT">Restaurant owner</option><option value="DELIVERY">Delivery rider</option><option value="ADMIN">Administrator</option></select></label>
          <label className="admin-filter-field"><span>Status</span><select onChange={(event) => { setStatusFilter(event.target.value as typeof statusFilter); setPage(1); }} value={statusFilter}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <span className="admin-record-count">{staffQuery.data?.pagination.total.toLocaleString() ?? '—'} staff accounts</span>
        </div>
        {staffQuery.isLoading ? <AdminLoadingSkeleton rows={5} /> : staffQuery.isError ? (
          <div className="admin-error-panel" role="alert"><div><strong>Staff accounts couldn’t be loaded.</strong><span>{getApiErrorMessage(staffQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void staffQuery.refetch()} type="button">Retry</button></div>
        ) : records.length ? (
          <AdminDataTable columns={columns} rows={records} />
        ) : (
          <AdminEmptyState
            action={searchTerm || roleFilter !== 'all' || statusFilter !== 'all' ? <button className="admin-button admin-button--secondary" onClick={() => { setSearchTerm(''); setRoleFilter('all'); setStatusFilter('all'); setPage(1); }} type="button"><Search size={15} /> Clear filters</button> : undefined}
            description={searchTerm || roleFilter !== 'all' || statusFilter !== 'all' ? 'Try another search or clear the current filters.' : 'Create the first staff account to provide access to your team.'}
            title={searchTerm || roleFilter !== 'all' || statusFilter !== 'all' ? 'No matching staff accounts' : 'No staff accounts yet'}
          />
        )}
        {staffQuery.data && <AdminPagination onChange={setPage} page={staffQuery.data.pagination.page} total={staffQuery.data.pagination.total} totalPages={staffQuery.data.pagination.totalPages} />}
      </section>

      {dialogOpen && <StaffAccountDialog busy={createMutation.isPending} error={createMutation.error ? getApiErrorMessage(createMutation.error, 'The account could not be created.') : null} onClose={() => setDialogOpen(false)} onSubmit={submitStaff} />}
      {editingUser && <AdminUserDialog isCurrentUser={editingUser.id === currentUser?.id} onClose={() => setEditingUser(null)} onSave={requestEdit} user={editingUser} />}
      {confirm && <AdminConfirmDialog busy={saving || updateMutation.isPending} confirmLabel={confirm.action === 'activate' ? 'Activate account' : 'Deactivate account'} description={confirm.updates ? `Save the role or status changes for ${confirm.user.fullName}? The update will be recorded in the audit log.` : `Are you sure you want to ${confirm.action} ${confirm.user.fullName}’s staff account?`} onCancel={() => setConfirm(null)} onConfirm={() => void confirmUpdate()} title="Confirm staff account change" />}
    </div>
  );
}