import { ArrowDownUp, ShieldCheck, SlidersHorizontal, Store, Truck, UserCheck, UserRound, UserX, Users } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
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
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminUserActionDialog } from '../../components/admin/AdminUserActionDialog';
import { AdminUserActionsMenu, type AdminUserAction } from '../../components/admin/AdminUserActionsMenu';
import { AdminUserDialog } from '../../components/admin/AdminUserDialog';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import { deleteAdminUser, getAdminStats, getAdminUsers, setAdminUserStatus, updateAdminUser } from '../../services/platformService';
import type { AdminUser } from '../../services/platformService';
import type { UserRole } from '../../types/auth';
import { formatAdminDate, getInitials, roleLabel } from './adminUtils';

const pageSize = 12;

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { searchTerm, setSearchTerm, page, setPage } = useAdminSearch();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [pendingChange, setPendingChange] = useState<{
    user: AdminUser;
    updates: { role: UserRole; isActive: boolean };
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionDialog, setActionDialog] = useState<{
    user: AdminUser;
    mode: 'details' | 'activate' | 'deactivate' | 'delete';
  } | null>(null);

  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const usersQuery = useQuery({
    queryKey: ['admin-users', page, searchTerm, role, status, sortOrder],
    queryFn: () => getAdminUsers({
      page,
      limit: pageSize,
      search: searchTerm.trim() || undefined,
      role: role || undefined,
      isActive: status === 'all' ? undefined : status === 'active',
      sortBy: sortOrder.startsWith('name') ? 'fullName' : 'createdAt',
      sortOrder: sortOrder === 'oldest' || sortOrder === 'name-asc' ? 'ASC' : 'DESC',
    }),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { role?: UserRole; isActive?: boolean } }) =>
      updateAdminUser(id, input),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setAdminUserStatus(id, isActive),
  });
  const deleteMutation = useMutation({ mutationFn: deleteAdminUser });
  const users = useMemo(() => {
    const rows = [...(usersQuery.data?.data ?? [])];
    if (sortOrder === 'name-asc') rows.sort((a, b) => a.fullName.localeCompare(b.fullName));
    if (sortOrder === 'name-desc') rows.sort((a, b) => b.fullName.localeCompare(a.fullName));
    if (sortOrder === 'oldest') rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return rows;
  }, [sortOrder, usersQuery.data?.data]);

  function clearFilters() {
    setSearchTerm('');
    setRole('');
    setStatus('all');
    setSortOrder('newest');
    setPage(1);
  }

  function requestSave(updates: { role: UserRole; isActive: boolean }) {
    if (!editingUser) return;
    const changed = updates.role !== editingUser.role || updates.isActive !== editingUser.isActive;
    if (!changed) {
      setEditingUser(null);
      return;
    }
    if (editingUser.id === currentUser?.id) {
      toast.error('You cannot change your own administrator access.');
      return;
    }
    setPendingChange({ user: editingUser, updates });
  }

  async function confirmUpdate() {
    if (!pendingChange) return;
    setSaving(true);
    const updates: { role?: UserRole; isActive?: boolean } = {};
    if (pendingChange.updates.role !== pendingChange.user.role) updates.role = pendingChange.updates.role;
    if (pendingChange.updates.isActive !== pendingChange.user.isActive) updates.isActive = pendingChange.updates.isActive;
    try {
      await updateMutation.mutateAsync({ id: pendingChange.user.id, input: updates });
      toast.success('User account updated.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-riders'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-log-filter-options'] }),
      ]);
      setPendingChange(null);
      setEditingUser(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'The user account could not be updated.'));
      setPendingChange(null);
    } finally {
      setSaving(false);
    }
  }

  function handleUserAction(action: AdminUserAction, user: AdminUser) {
    if (action === 'edit') {
      if (user.id === currentUser?.id) {
        toast.error('You cannot change your own administrator access.');
        return;
      }
      setEditingUser(user);
      return;
    }
    setActionDialog({ user, mode: action === 'details' ? 'details' : action });
  }

  async function confirmUserAction() {
    if (!actionDialog || actionDialog.mode === 'details') return;
    const { user, mode } = actionDialog;
    setSaving(true);
    try {
      if (mode === 'activate' || mode === 'deactivate') {
        const result = await statusMutation.mutateAsync({
          id: user.id,
          isActive: mode === 'activate',
        });
        toast.success(result.message);
      } else {
        const result = await deleteMutation.mutateAsync(user.id);
        toast.success(result.message);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-riders'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-log-filter-options'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-user-details', user.id] }),
      ]);
      setActionDialog(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'The requested account action could not be completed.'));
    } finally {
      setSaving(false);
    }
  }

  const columns: AdminColumn<AdminUser>[] = [
    {
      key: 'name',
      heading: 'User',
      render: (row) => (
        <div className="admin-table-person">
          <span className="admin-user-avatar" aria-hidden="true">{getInitials(row.fullName)}</span>
          <span><strong>{row.fullName}</strong><small>{row.email}</small></span>
        </div>
      ),
    },
    { key: 'phone', heading: 'Phone', render: (row) => row.phone || <span className="admin-muted">Not provided</span> },
    { key: 'role', heading: 'Role', render: (row) => <span className={`admin-role-badge admin-role-badge--${row.role.toLowerCase()}`}>{roleLabel(row.role)}</span> },
    { key: 'status', heading: 'Status', render: (row) => <AdminStatusBadge status={row.isActive ? 'active' : 'inactive'} /> },
    { key: 'created', heading: 'Registered', render: (row) => formatAdminDate(row.createdAt) },
    {
      key: 'actions',
      heading: 'Actions',
      className: 'admin-table-actions',
      render: (row) => <AdminUserActionsMenu
        isActive={row.isActive}
        isCurrentUser={row.id === currentUser?.id}
        onAction={(action) => handleUserAction(action, row)}
      />,
    },
  ];

  const data = usersQuery.data;
  const activeFilters = Boolean(searchTerm || role || status !== 'all');
  const roleCounts = new Map((statsQuery.data?.users ?? []).map((entry) => [entry.role, entry.count]));
  const accountStats = statsQuery.data?.userAccounts;
  const isActionBusy = saving || statusMutation.isPending || deleteMutation.isPending;

  return (
    <div className="admin-page">
      <AdminPageHeader title="User management" description="Search platform accounts, review access, and manage account status." />
      <section aria-label="User account summary" className="admin-user-stat-grid">
        <AdminStatCard icon={<Users size={19} />} label="Total users" note="All platform accounts" value={accountStats?.total.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<UserCheck size={19} />} label="Active users" note="Can sign in" tone="green" value={accountStats?.active.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<UserX size={19} />} label="Inactive users" note="Sign-in disabled" tone="orange" value={accountStats?.inactive.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<ShieldCheck size={19} />} label="Administrators" note="All account states" tone="purple" value={roleCounts.get('ADMIN')?.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<Store size={19} />} label="Restaurant owners" note="All account states" value={roleCounts.get('RESTAURANT')?.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<Truck size={19} />} label="Delivery riders" note="All account states" tone="blue" value={roleCounts.get('DELIVERY')?.toLocaleString() ?? '—'} />
        <AdminStatCard icon={<UserRound size={19} />} label="Customers" note="All account states" value={roleCounts.get('CUSTOMER')?.toLocaleString() ?? '—'} />
      </section>
      <section className="admin-list-summary">
        <div className="admin-list-summary-icon"><Users size={20} /></div>
        <div><strong>{data?.pagination.total.toLocaleString() ?? '—'}</strong><span>matching user accounts</span></div>
        <span className="admin-list-summary-note">Changes are recorded in the audit log.</span>
      </section>

      <section aria-label="User filters" className="admin-card admin-list-card">
        <div aria-label="Filter by account status" className="admin-user-status-tabs" role="group">
          {(['all', 'active', 'inactive'] as const).map((value) => <button
            aria-pressed={status === value}
            className={status === value ? 'is-selected' : ''}
            key={value}
            onClick={() => { setStatus(value); setPage(1); }}
            type="button"
          >{value === 'all' ? 'All Users' : value === 'active' ? 'Active Users' : 'Inactive Users'}</button>)}
        </div>
        <div className="admin-filter-toolbar">
          <span className="admin-filter-heading"><SlidersHorizontal size={17} /> Filters</span>
          <label className="admin-filter-field"><span>Role</span>
            <select onChange={(event) => { setRole(event.target.value as UserRole | ''); setPage(1); }} value={role}>
              <option value="">All roles</option>
              <option value="CUSTOMER">Customer</option>
              <option value="RESTAURANT">Restaurant owner</option>
              <option value="DELIVERY">Delivery rider</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </label>
          <label className="admin-filter-field"><span>Sort by</span>
            <select onChange={(event) => setSortOrder(event.target.value)} value={sortOrder}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
            </select>
          </label>
          <button className="admin-clear-filters" disabled={!activeFilters && sortOrder === 'newest'} onClick={clearFilters} type="button">
            <ArrowDownUp size={15} /> Clear filters
          </button>
        </div>
        {usersQuery.isLoading ? <AdminLoadingSkeleton rows={6} /> : usersQuery.isError ? (
          <div className="admin-error-panel" role="alert">
            <div><strong>Users couldn’t be loaded.</strong><span>{getApiErrorMessage(usersQuery.error, 'Please try again.')}</span></div>
            <button className="admin-button admin-button--secondary" onClick={() => void usersQuery.refetch()} type="button">Retry</button>
          </div>
        ) : data?.data.length ? (
          <AdminDataTable columns={columns} rows={users} />
        ) : (
          <AdminEmptyState
            action={activeFilters ? <button className="admin-button admin-button--secondary" onClick={clearFilters} type="button">Clear filters</button> : undefined}
            description={activeFilters ? 'Try adjusting the search or filters to find an account.' : 'User accounts will appear here as people join Yumnest.'}
            title={activeFilters ? 'No users match these filters' : 'No user accounts yet'}
          />
        )}
        {usersQuery.isError && <p className="admin-visually-hidden">{getApiErrorMessage(usersQuery.error, 'User data unavailable.')}</p>}
        {data && <AdminPagination onChange={setPage} page={data.pagination.page} total={data.pagination.total} totalPages={data.pagination.totalPages} />}
      </section>

      {editingUser && (
        <AdminUserDialog
          isCurrentUser={editingUser.id === currentUser?.id}
          onClose={() => setEditingUser(null)}
          onSave={requestSave}
          roleOnly
          user={editingUser}
        />
      )}
      {pendingChange && (
        <AdminConfirmDialog
          busy={saving}
          confirmLabel="Save account changes"
          description={`Update ${pendingChange.user.fullName}’s role or account status? This action will be recorded in the audit log.`}
          onCancel={() => setPendingChange(null)}
          onConfirm={() => void confirmUpdate()}
          title="Confirm user account change"
        />
      )}
      {actionDialog && <AdminUserActionDialog
        busy={isActionBusy}
        mode={actionDialog.mode}
        onClose={() => { if (!isActionBusy) setActionDialog(null); }}
        onConfirm={() => void confirmUserAction()}
        user={actionDialog.user}
      />}
    </div>
  );
}