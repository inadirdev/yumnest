import { ArrowRight, Check, Eye, SlidersHorizontal, Store, X } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminDataTable } from '../../components/admin/AdminDataTable';
import type { AdminColumn } from '../../components/admin/AdminDataTable';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminPagination } from '../../components/admin/AdminPagination';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useAdminSearch } from '../../components/admin/AdminSearchContext';
import { getApiErrorMessage } from '../../lib/apiError';
import {
  getRestaurantImage,
  restaurantPlaceholderImage,
} from '../../lib/imageResolver';
import {
  getAdminRestaurants,
  getAdminStats,
  setRestaurantApproval,
} from '../../services/platformService';
import type { AdminRestaurant } from '../../services/platformService';
import { formatAdminDate } from './adminUtils';

type ApprovalFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type ApprovalAction = 'APPROVED' | 'REJECTED';
const pageSize = 12;

function RestaurantDetailsDialog({
  restaurant,
  onClose,
}: {
  restaurant: AdminRestaurant;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog aria-labelledby="restaurant-dialog-title" className="admin-dialog admin-form-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose} ref={dialogRef}>
      <div className="admin-dialog-header">
        <div><p className="admin-eyebrow">Restaurant profile</p><h2 id="restaurant-dialog-title">Restaurant details</h2></div>
        <button aria-label="Close dialog" className="admin-icon-button" onClick={onClose} type="button"><X size={19} /></button>
      </div>
      <div className="admin-restaurant-detail-hero">
        <span className="admin-restaurant-avatar admin-restaurant-avatar--large">
          <ImageWithFallback
            alt=""
            className="admin-restaurant-avatar-image"
            fallback={restaurantPlaceholderImage}
            src={getRestaurantImage(restaurant.name, restaurant.imageUrl)}
          />
          <span>{restaurant.name.slice(0, 1).toUpperCase()}</span>
        </span>
        <div><h3>{restaurant.name}</h3><AdminStatusBadge status={restaurant.approvalStatus} /></div>
      </div>
      <dl className="admin-details-grid">
        <div><dt>Owner</dt><dd>{restaurant.ownerName}</dd></div>
        <div><dt>Owner email</dt><dd>{restaurant.ownerEmail}</dd></div>
        <div><dt>City</dt><dd>{restaurant.city}</dd></div>
        <div><dt>Cuisine</dt><dd>{restaurant.cuisine || 'Not specified'}</dd></div>
        <div><dt>Active status</dt><dd><AdminStatusBadge status={restaurant.isActive ? 'active' : 'inactive'} /></dd></div>
        <div><dt>Added</dt><dd>{formatAdminDate(restaurant.createdAt)}</dd></div>
      </dl>
      <div className="admin-dialog-actions"><button className="admin-button admin-button--secondary" onClick={onClose} type="button">Close</button></div>
    </dialog>
  );
}

function TabButton({
  active,
  children,
  count,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button aria-pressed={active} className={`admin-tab${active ? ' admin-tab--active' : ''}`} onClick={onClick} type="button">
      {children}{count !== undefined && <span>{count}</span>}
    </button>
  );
}

export function AdminRestaurantsPage() {
  const { searchTerm, page, setPage } = useAdminSearch();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ApprovalFilter>('ALL');
  const [details, setDetails] = useState<AdminRestaurant | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    restaurant: AdminRestaurant;
    status: ApprovalAction;
  } | null>(null);
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });

  const restaurantsQuery = useQuery({
    queryKey: ['admin-restaurants', page, searchTerm, filter],
    queryFn: () => getAdminRestaurants({
      page,
      limit: pageSize,
      search: searchTerm.trim() || undefined,
      approvalStatus: filter === 'ALL' ? undefined : filter,
    }),
  });
  const approvalMutation = useMutation({
    mutationFn: ({ restaurant, status }: { restaurant: AdminRestaurant; status: ApprovalAction }) =>
      setRestaurantApproval(restaurant.id, status),
    onSuccess: async (_result, variables) => {
      toast.success(`${variables.restaurant.name} ${variables.status === 'APPROVED' ? 'approved' : 'rejected'}.`);
      setConfirmAction(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
      ]);
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Restaurant status could not be updated.')),
  });

  const countForStatus = (status: string) =>
    statsQuery.data?.restaurants.find((item) => item.status === status)?.count ?? 0;
  const total = (statsQuery.data?.restaurants ?? []).reduce((sum, item) => sum + item.count, 0);

  const columns: AdminColumn<AdminRestaurant>[] = [
    {
      key: 'name',
      heading: 'Restaurant',
      render: (row) => (
        <div className="admin-table-person">
          <span className="admin-restaurant-avatar">
            <ImageWithFallback
              alt=""
              className="admin-restaurant-avatar-image"
              fallback={restaurantPlaceholderImage}
              src={getRestaurantImage(row.name, row.imageUrl)}
            />
            <span>{row.name.slice(0, 1).toUpperCase()}</span>
          </span>
          <span><strong>{row.name}</strong><small>Added {formatAdminDate(row.createdAt)}</small></span>
        </div>
      ),
    },
    { key: 'owner', heading: 'Owner', render: (row) => <span className="admin-cell-stack"><strong>{row.ownerName}</strong><small>{row.ownerEmail}</small></span> },
    { key: 'city', heading: 'City', render: (row) => row.city || '—' },
    { key: 'cuisine', heading: 'Cuisine', render: (row) => row.cuisine || '—' },
    { key: 'approval', heading: 'Approval', render: (row) => <AdminStatusBadge status={row.approvalStatus} /> },
    { key: 'active', heading: 'Active', render: (row) => <AdminStatusBadge status={row.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      heading: 'Actions',
      className: 'admin-table-actions',
      render: (row) => (
        <div className="admin-row-actions">
          <button aria-label={`View ${row.name} details`} className="admin-icon-button" onClick={() => setDetails(row)} title="View details" type="button"><Eye size={16} /></button>
          {row.approvalStatus !== 'APPROVED' && (
            <button
              className="admin-button admin-button--small admin-button--primary"
              disabled={approvalMutation.isPending}
              onClick={() => setConfirmAction({ restaurant: row, status: 'APPROVED' })}
              type="button"
            ><Check size={14} /> Approve</button>
          )}
          {row.approvalStatus !== 'REJECTED' && (
            <button
              className="admin-button admin-button--small admin-button--secondary"
              disabled={approvalMutation.isPending}
              onClick={() => setConfirmAction({ restaurant: row, status: 'REJECTED' })}
              type="button"
            ><X size={14} /> Reject</button>
          )}
        </div>
      ),
    },
  ];
  const data = restaurantsQuery.data;

  return (
    <div className="admin-page">
      <AdminPageHeader title="Restaurant management" description="Review restaurant applications and manage approval status." />
      {statsQuery.isError && <div className="admin-error-panel" role="alert"><div><strong>Restaurant summary unavailable.</strong><span>{getApiErrorMessage(statsQuery.error, 'Try refreshing the data.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void statsQuery.refetch()} type="button">Retry</button></div>}
      <section aria-label="Restaurant summary" className="admin-stat-grid admin-stat-grid--compact">
        <AdminStatCard icon={<Store size={19} />} label="Total restaurants" note="All registered locations" tone="green" value={statsQuery.isLoading ? '—' : total.toLocaleString()} />
        <AdminStatCard icon={<Check size={19} />} label="Approved" note="Approved for the platform" tone="blue" value={countForStatus('APPROVED').toLocaleString()} />
        <AdminStatCard icon={<SlidersHorizontal size={19} />} label="Pending" note="Awaiting administrator review" tone="orange" value={countForStatus('PENDING').toLocaleString()} />
        <AdminStatCard icon={<X size={19} />} label="Rejected" note="Not currently approved" tone="purple" value={countForStatus('REJECTED').toLocaleString()} />
      </section>

      <section className="admin-card admin-list-card">
        <div className="admin-card-heading admin-restaurant-list-heading">
          <div><h3>Restaurants</h3><p>Search by name, owner, cuisine, or city.</p></div>
          <span className="admin-record-count">{data?.pagination.total.toLocaleString() ?? '—'} records</span>
        </div>
        <div aria-label="Filter by approval status" className="admin-tabs" role="tablist">
          <TabButton active={filter === 'ALL'} onClick={() => { setFilter('ALL'); setPage(1); }}>All restaurants <span>{total}</span></TabButton>
          <TabButton active={filter === 'PENDING'} count={countForStatus('PENDING')} onClick={() => { setFilter('PENDING'); setPage(1); }}>Pending approval</TabButton>
          <TabButton active={filter === 'APPROVED'} count={countForStatus('APPROVED')} onClick={() => { setFilter('APPROVED'); setPage(1); }}>Approved</TabButton>
          <TabButton active={filter === 'REJECTED'} count={countForStatus('REJECTED')} onClick={() => { setFilter('REJECTED'); setPage(1); }}>Rejected</TabButton>
        </div>
        {restaurantsQuery.isLoading ? <AdminLoadingSkeleton rows={6} /> : restaurantsQuery.isError ? (
          <div className="admin-error-panel" role="alert"><div><strong>Restaurants couldn’t be loaded.</strong><span>{getApiErrorMessage(restaurantsQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void restaurantsQuery.refetch()} type="button">Retry</button></div>
        ) : data?.data.length ? (
          <AdminDataTable columns={columns} rows={data.data} />
        ) : (
          <AdminEmptyState
            description={searchTerm ? 'Try another search or choose a different status tab.' : filter === 'PENDING' ? 'There are no restaurants waiting for approval.' : 'No restaurants are available in this view yet.'}
            title={searchTerm ? 'No matching restaurants' : `No ${filter === 'ALL' ? '' : filter.toLowerCase() + ' '}restaurants`}
          />
        )}
        {data && <AdminPagination onChange={setPage} page={data.pagination.page} total={data.pagination.total} totalPages={data.pagination.totalPages} />}
      </section>

      {details && <RestaurantDetailsDialog onClose={() => setDetails(null)} restaurant={details} />}
      {confirmAction && (
        <AdminConfirmDialog
          busy={approvalMutation.isPending}
          confirmLabel={confirmAction.status === 'APPROVED' ? 'Approve restaurant' : 'Reject restaurant'}
          description={confirmAction.status === 'APPROVED'
            ? `Approve ${confirmAction.restaurant.name}? This will make the restaurant active on Yumnest.`
            : `Reject ${confirmAction.restaurant.name}? This will make the restaurant inactive. You can approve it later if its status changes.`}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => approvalMutation.mutate(confirmAction)}
          title={confirmAction.status === 'APPROVED' ? 'Confirm restaurant approval' : 'Confirm restaurant rejection'}
        />
      )}
      <Link className="admin-bottom-link" to="/admin/audit-logs">Approval decisions are tracked in the audit log <ArrowRight size={15} /></Link>
    </div>
  );
}