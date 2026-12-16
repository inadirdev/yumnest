import { Bike, UserCheck, UserX } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminDataTable } from '../../components/admin/AdminDataTable';
import type { AdminColumn } from '../../components/admin/AdminDataTable';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminPagination } from '../../components/admin/AdminPagination';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import { getAdminStats, getAdminUsers, updateAdminUser } from '../../services/platformService';
import type { AdminUser } from '../../services/platformService';
import { formatAdminDate, getInitials } from './adminUtils';

const pageSize = 12;

export function AdminRidersPage() {
  const { searchTerm, page, setPage } = useAdminSearch();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [saving, setSaving] = useState(false);

  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const ridersQuery = useQuery({
    queryKey: ['admin-users', 'riders', page, searchTerm, status],
    queryFn: () => getAdminUsers({
      page,
      limit: pageSize,
      role: 'DELIVERY',
      search: searchTerm.trim() || undefined,
      isActive: status === 'all' ? undefined : status === 'active',
    }),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateAdminUser(id, { isActive }),
  });

  async function changeStatus() {
    if (!target) return;
    setSaving(true);
    try {
      await updateMutation.mutateAsync({ id: target.id, isActive: !target.isActive });
      toast.success(`Rider account ${target.isActive ? 'deactivated' : 'activated'}.`);
      setTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
      ]);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Rider account status could not be changed.'));
      setTarget(null);
    } finally {
      setSaving(false);
    }
  }

  const columns: AdminColumn<AdminUser>[] = [
    { key: 'name', heading: 'Rider', render: (row) => <div className="admin-table-person"><span className="admin-user-avatar" aria-hidden="true">{getInitials(row.fullName)}</span><span><strong>{row.fullName}</strong><small>{row.email}</small></span></div> },
    { key: 'phone', heading: 'Phone', render: (row) => row.phone || <span className="admin-muted">Not provided</span> },
    { key: 'status', heading: 'Account status', render: (row) => <AdminStatusBadge status={row.isActive ? 'active' : 'inactive'} /> },
    { key: 'registered', heading: 'Registered', render: (row) => formatAdminDate(row.createdAt) },
    {
      key: 'actions',
      heading: 'Actions',
      className: 'admin-table-actions',
      render: (row) => <button className={`admin-button admin-button--small ${row.isActive ? 'admin-button--danger-outline' : 'admin-button--secondary'}`} disabled={updateMutation.isPending} onClick={() => setTarget(row)} type="button">{row.isActive ? <><UserX size={15} /> Deactivate</> : <><UserCheck size={15} /> Activate</>}</button>,
    },
  ];

  const data = ridersQuery.data;
  return (
    <div className="admin-page">
      <AdminPageHeader title="Delivery riders" description="Manage delivery rider accounts and platform access." />
      <section className="admin-stat-grid admin-stat-grid--compact">
        <AdminStatCard icon={<Bike size={19} />} label="Total riders" note="Registered delivery rider accounts" tone="green" value={(statsQuery.data?.users.find((item) => item.role === 'DELIVERY')?.count ?? 0).toLocaleString()} />
        <AdminStatCard icon={<UserCheck size={19} />} label="Matching filters" note="Riders in the current table view" tone="blue" value={data?.pagination.total.toLocaleString() ?? '—'} />
      </section>
      <section className="admin-card admin-list-card">
        <div className="admin-filter-toolbar">
          <span className="admin-filter-heading"><Bike size={17} /> Rider directory</span>
          <label className="admin-filter-field"><span>Status</span><select onChange={(event) => { setStatus(event.target.value as typeof status); setPage(1); }} value={status}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <span className="admin-record-count">{data?.pagination.total.toLocaleString() ?? '—'} riders</span>
        </div>
        {ridersQuery.isLoading ? <AdminLoadingSkeleton rows={5} /> : ridersQuery.isError ? (
          <div className="admin-error-panel" role="alert"><div><strong>Rider accounts couldn’t be loaded.</strong><span>{getApiErrorMessage(ridersQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void ridersQuery.refetch()} type="button">Retry</button></div>
        ) : data?.data.length ? <AdminDataTable columns={columns} rows={data.data} /> : (
          <AdminEmptyState description={searchTerm || status !== 'all' ? 'Adjust the search or status filter to see more accounts.' : 'Delivery rider accounts created for Yumnest will appear here.'} title={searchTerm || status !== 'all' ? 'No riders match these filters' : 'No delivery riders yet'} />
        )}
        {data && <AdminPagination onChange={setPage} page={data.pagination.page} total={data.pagination.total} totalPages={data.pagination.totalPages} />}
      </section>
      <p className="admin-note">Rider locations, availability, ratings, and delivery performance are not exposed by the current administrator API.</p>
      {target && <AdminConfirmDialog busy={saving || updateMutation.isPending} confirmLabel={target.isActive ? 'Deactivate rider' : 'Activate rider'} description={`Change ${target.fullName}’s account status? This will affect their ability to sign in.`} onCancel={() => setTarget(null)} onConfirm={() => void changeStatus()} title="Confirm rider account change" />}
    </div>
  );
}