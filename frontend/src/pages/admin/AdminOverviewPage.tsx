import {
  Activity,
  ArrowRight,
  Bike,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../auth/useAuth';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import {
  getAdminRestaurants,
  getAdminStats,
  getAuditLogs,
  setRestaurantApproval,
} from '../../services/platformService';
import type { AdminRestaurant } from '../../services/platformService';
import { formatAuditAction, formatAdminDateTime, formatPKR, roleLabel } from './adminUtils';

const roleColors = ['#245746', '#f4a261', '#2563eb', '#8b5cf6'];
const dashboardDate = new Intl.DateTimeFormat('en-PK', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date());

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function AdminOverviewPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reviewTarget, setReviewTarget] = useState<AdminRestaurant | null>(null);
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const restaurantQuery = useQuery({
    queryKey: ['admin-restaurants', 'overview-pending'],
    queryFn: () => getAdminRestaurants({ page: 1, limit: 5, approvalStatus: 'PENDING' }),
  });
  const activityQuery = useQuery({
    queryKey: ['audit-logs', 'overview-recent'],
    queryFn: () => getAuditLogs({ page: 1, limit: 5 }),
  });
  const approvalMutation = useMutation({
    mutationFn: (restaurant: AdminRestaurant) =>
      setRestaurantApproval(restaurant.id, 'APPROVED'),
    onSuccess: async () => {
      toast.success('Restaurant approved.');
      setReviewTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
      ]);
    },
    onError: () => toast.error('The restaurant approval could not be updated.'),
  });

  const stats = statsQuery.data;
  const userRoles = ['CUSTOMER', 'RESTAURANT', 'DELIVERY', 'ADMIN'];
  const roleData = userRoles.map((role) => ({
    name: roleLabel(role),
    count: stats?.users.find((item) => item.role === role)?.count ?? 0,
  }));
  const restaurantStatuses = ['APPROVED', 'PENDING', 'REJECTED'];
  const restaurantData = restaurantStatuses.map((status) => ({
    name: status[0] + status.slice(1).toLowerCase(),
    count: stats?.restaurants.find((item) => item.status === status)?.count ?? 0,
  }));
  const totalUsers = roleData.reduce((total, item) => total + item.count, 0);
  const totalRestaurants = restaurantData.reduce((total, item) => total + item.count, 0);
  const riders = stats?.users.find((item) => item.role === 'DELIVERY')?.count ?? 0;

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Dashboard overview"
        description="A live operational summary of your restaurant and food ordering platform."
      />
      <section aria-label="Administrator welcome" className="admin-welcome-strip">
        <div>
          <span>{greeting()}, {user?.fullName?.split(' ')[0] ?? 'Administrator'}</span>
          <p>Here’s the latest view of your Yumnest platform.</p>
        </div>
        <span className="admin-current-date">
          {dashboardDate}
        </span>
      </section>

      {statsQuery.isError && (
        <div className="admin-error-panel" role="alert">
          <div><strong>Dashboard statistics couldn’t be loaded.</strong><span>Check your connection and try again.</span></div>
          <button className="admin-button admin-button--secondary" onClick={() => void statsQuery.refetch()} type="button">Retry</button>
        </div>
      )}

      {statsQuery.isLoading ? <AdminLoadingSkeleton rows={2} /> : stats && (
        <section aria-label="Platform key statistics" className="admin-stat-grid">
          <AdminStatCard icon={<Users size={20} />} label="Total users" note="Across all account roles" tone="green" value={totalUsers.toLocaleString()} />
          <AdminStatCard icon={<Store size={20} />} label="Restaurants" note={`${stats.pendingRestaurants} pending approval`} tone="orange" value={totalRestaurants.toLocaleString()} />
          <AdminStatCard icon={<ShoppingBag size={20} />} label="Total orders" note="All recorded order statuses" tone="blue" value={stats.orders.toLocaleString()} />
          <AdminStatCard icon={<DollarSign size={20} />} label="Order value" note="Excludes cancelled orders" tone="purple" value={formatPKR(stats.revenue)} />
          <AdminStatCard icon={<ClipboardList size={20} />} label="Pending approvals" note="Restaurants awaiting review" tone="orange" value={stats.pendingRestaurants.toLocaleString()} />
          <AdminStatCard icon={<Bike size={20} />} label="Delivery riders" note="Registered rider accounts" tone="blue" value={riders.toLocaleString()} />
        </section>
      )}

      <section className="admin-overview-chart-grid" aria-label="Platform distributions">
        <article className="admin-card admin-chart-card">
          <div className="admin-card-heading">
            <div><h3>User distribution</h3><p>Accounts by platform role</p></div>
            <Link className="admin-text-link" to="/admin/users">Manage users <ArrowRight size={15} /></Link>
          </div>
          {statsQuery.isLoading ? <AdminLoadingSkeleton rows={3} /> : statsQuery.isError ? <p className="admin-chart-unavailable">Role distribution is unavailable.</p> : (
            <div className="admin-user-chart">
              <ResponsiveContainer height="100%" minHeight={220} width="100%">
                <PieChart>
                  <Pie data={roleData} dataKey="count" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={3} stroke="none">
                    {roleData.map((item, index) => <Cell fill={roleColors[index]} key={item.name} />)}
                  </Pie>
                  <Tooltip formatter={(value) => [Number(value).toLocaleString(), 'Accounts']} />
                  <Legend align="right" layout="vertical" verticalAlign="middle" />
                </PieChart>
              </ResponsiveContainer>
              <div aria-label={`${totalUsers} total accounts`} className="admin-chart-center">
                <strong>{totalUsers.toLocaleString()}</strong><span>users</span>
              </div>
            </div>
          )}
        </article>

        <article className="admin-card admin-chart-card">
          <div className="admin-card-heading">
            <div><h3>Restaurant approvals</h3><p>Current onboarding status</p></div>
            <Link className="admin-text-link" to="/admin/restaurants">Review all <ArrowRight size={15} /></Link>
          </div>
          {statsQuery.isLoading ? <AdminLoadingSkeleton rows={3} /> : statsQuery.isError ? <p className="admin-chart-unavailable">Approval counts are unavailable.</p> : (
            <div className="admin-approval-chart">
              <ResponsiveContainer height="100%" minHeight={220} width="100%">
                <BarChart data={restaurantData} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 6 }}>
                  <CartesianGrid stroke="#edf0ee" strokeDasharray="3 3" horizontal={false} />
                  <XAxis allowDecimals={false} axisLine={false} tickLine={false} type="number" />
                  <YAxis axisLine={false} dataKey="name" tickLine={false} type="category" width={78} />
                  <Tooltip cursor={{ fill: '#f5f7f6' }} />
                  <Bar dataKey="count" fill="#245746" radius={[0, 5, 5, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      <section className="admin-overview-bottom-grid">
        <article className="admin-card">
          <div className="admin-card-heading">
            <div><h3>Pending restaurant approvals</h3><p>Applications requiring administrator attention</p></div>
            <Link className="admin-text-link" to="/admin/restaurants">View all <ArrowRight size={15} /></Link>
          </div>
          {restaurantQuery.isLoading ? <AdminLoadingSkeleton rows={3} /> : restaurantQuery.isError ? (
            <div className="admin-inline-error-block" role="alert">
              <span>Pending approvals could not be loaded.</span>
              <button onClick={() => void restaurantQuery.refetch()} type="button">Try again</button>
            </div>
          ) : (restaurantQuery.data?.data.length ?? 0) === 0 ? (
            <AdminEmptyState title="You’re all caught up" description="There are no restaurants waiting for approval." />
          ) : (
            <div className="admin-approval-list">
              {(restaurantQuery.data?.data ?? []).map((restaurant) => (
                <div className="admin-approval-row" key={restaurant.id}>
                  <span className="admin-restaurant-avatar" aria-hidden="true">{restaurant.name.slice(0, 1).toUpperCase()}</span>
                  <div className="admin-approval-copy">
                    <strong>{restaurant.name}</strong>
                    <span>{restaurant.ownerName} · {restaurant.city}</span>
                  </div>
                  <button
                    className="admin-button admin-button--small admin-button--primary"
                    disabled={approvalMutation.isPending}
                    onClick={() => setReviewTarget(restaurant)}
                    type="button"
                  >
                    <CheckCircle2 size={15} /> Approve
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="admin-card">
          <div className="admin-card-heading">
            <div><h3>Recent activity</h3><p>Latest administrator and platform events</p></div>
            <Link className="admin-text-link" to="/admin/audit-logs">View all <ArrowRight size={15} /></Link>
          </div>
          {activityQuery.isLoading ? <AdminLoadingSkeleton rows={4} /> : activityQuery.isError ? (
            <div className="admin-inline-error-block" role="alert">
              <span>Recent activity could not be loaded.</span>
              <button onClick={() => void activityQuery.refetch()} type="button">Try again</button>
            </div>
          ) : (activityQuery.data?.data.length ?? 0) === 0 ? (
            <AdminEmptyState title="No activity recorded" description="New administrator events will appear here." />
          ) : (
            <div className="admin-activity-list">
              {(activityQuery.data?.data ?? []).map((entry) => (
                <div className="admin-activity-item" key={entry.id}>
                  <span className="admin-activity-icon" aria-hidden="true"><Activity size={16} /></span>
                  <div><strong>{entry.user?.fullName ?? 'System'}</strong><p>{formatAuditAction(entry.action)} · {entry.entityType}</p></div>
                  <time dateTime={entry.createdAt}>{formatAdminDateTime(entry.createdAt)}</time>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section aria-label="Quick actions" className="admin-quick-actions">
        <div className="admin-section-title"><h3>Quick actions</h3><p>Common administration tasks</p></div>
        <div className="admin-quick-action-grid">
          <Link to="/admin/staff"><span className="admin-quick-icon"><Users size={19} /></span><span><strong>Create staff account</strong><small>Grant a new team member access</small></span><ArrowRight size={16} /></Link>
          <Link to="/admin/users"><span className="admin-quick-icon"><Users size={19} /></span><span><strong>Manage users</strong><small>Review roles and account status</small></span><ArrowRight size={16} /></Link>
          <Link to="/admin/restaurants"><span className="admin-quick-icon"><Store size={19} /></span><span><strong>Review restaurants</strong><small>Process approval applications</small></span><ArrowRight size={16} /></Link>
          <Link to="/admin/audit-logs"><span className="admin-quick-icon"><ClipboardList size={19} /></span><span><strong>View audit logs</strong><small>Inspect administrator activity</small></span><ArrowRight size={16} /></Link>
          <Link to="/admin/ai-evaluation"><span className="admin-quick-icon"><Activity size={19} /></span><span><strong>AI evaluation</strong><small>Compare recommender models</small></span><ArrowRight size={16} /></Link>
        </div>
      </section>

      {reviewTarget && (
        <AdminConfirmDialog
          busy={approvalMutation.isPending}
          confirmLabel="Approve restaurant"
          description={`Approve ${reviewTarget.name}? It will become active and visible as an approved restaurant.`}
          onCancel={() => setReviewTarget(null)}
          onConfirm={() => approvalMutation.mutate(reviewTarget)}
          title="Approve restaurant"
        />
      )}
    </div>
  );
}