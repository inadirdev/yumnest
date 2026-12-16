import { Bike, CircleDollarSign, ClipboardList, Store, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingSkeleton } from '../../components/admin/AdminLoadingSkeleton';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { getApiErrorMessage } from '../../lib/apiError';
import { getAdminStats } from '../../services/platformService';
import { formatPKR, roleLabel } from './adminUtils';

const roleColors = ['#245746', '#f4a261', '#2563eb', '#8b5cf6'];

export function AdminAnalyticsPage() {
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const stats = statsQuery.data;
  const roleData = (stats?.users ?? []).map((item) => ({ name: roleLabel(item.role), count: item.count }));
  const restaurantData = (stats?.restaurants ?? []).map((item) => ({
    name: item.status[0] + item.status.slice(1).toLowerCase(),
    count: item.count,
  }));
  const totalUsers = roleData.reduce((sum, item) => sum + item.count, 0);
  const totalRestaurants = restaurantData.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="admin-page">
      <AdminPageHeader title="Platform analytics" description="Operational totals and platform composition from the administrator statistics API." />
      {statsQuery.isLoading ? <AdminLoadingSkeleton rows={5} /> : statsQuery.isError ? (
        <div className="admin-error-panel" role="alert"><div><strong>Analytics couldn’t be loaded.</strong><span>{getApiErrorMessage(statsQuery.error, 'Please try again.')}</span></div><button className="admin-button admin-button--secondary" onClick={() => void statsQuery.refetch()} type="button">Retry</button></div>
      ) : !stats ? (
        <AdminEmptyState title="Analytics unavailable" description="The administrator statistics endpoint returned no data." />
      ) : (
        <>
          <section aria-label="Platform totals" className="admin-stat-grid">
            <AdminStatCard icon={<Users size={20} />} label="Total users" note="Across all account roles" tone="green" value={totalUsers.toLocaleString()} />
            <AdminStatCard icon={<Store size={20} />} label="Restaurants" note={`${stats.pendingRestaurants} pending approval`} tone="orange" value={totalRestaurants.toLocaleString()} />
            <AdminStatCard icon={<ClipboardList size={20} />} label="Total orders" note="All recorded order statuses" tone="blue" value={stats.orders.toLocaleString()} />
            <AdminStatCard icon={<CircleDollarSign size={20} />} label="Order value" note="Cancelled orders excluded" tone="purple" value={formatPKR(stats.revenue)} />
            <AdminStatCard icon={<Bike size={20} />} label="Delivery riders" note="Registered rider accounts" tone="blue" value={(stats.users.find((item) => item.role === 'DELIVERY')?.count ?? 0).toLocaleString()} />
          </section>
          <section className="admin-overview-chart-grid admin-analytics-grid">
            <article className="admin-card admin-chart-card">
              <div className="admin-card-heading"><div><h3>Accounts by role</h3><p>Current account distribution</p></div></div>
              {totalUsers === 0 ? <AdminEmptyState title="No user data" description="Account totals will appear after users register." /> : (
                <div className="admin-user-chart"><ResponsiveContainer height="100%" minHeight={250} width="100%"><PieChart><Pie data={roleData} dataKey="count" nameKey="name" innerRadius={66} outerRadius={96} paddingAngle={3} stroke="none">{roleData.map((item, index) => <Cell fill={roleColors[index % roleColors.length]} key={item.name} />)}</Pie><Tooltip formatter={(value) => [Number(value).toLocaleString(), 'Accounts']} /></PieChart></ResponsiveContainer><div className="admin-chart-center"><strong>{totalUsers.toLocaleString()}</strong><span>users</span></div></div>
              )}
            </article>
            <article className="admin-card admin-chart-card">
              <div className="admin-card-heading"><div><h3>Restaurant approval status</h3><p>All registered restaurant applications</p></div></div>
              {totalRestaurants === 0 ? <AdminEmptyState title="No restaurant data" description="Restaurant status totals will appear here." /> : (
                <div className="admin-approval-chart"><ResponsiveContainer height="100%" minHeight={250} width="100%"><BarChart data={restaurantData} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}><CartesianGrid stroke="#edf0ee" strokeDasharray="3 3" horizontal={false} /><XAxis allowDecimals={false} axisLine={false} tickLine={false} type="number" /><YAxis axisLine={false} dataKey="name" tickLine={false} type="category" width={78} /><Tooltip /><Bar dataKey="count" fill="#245746" radius={[0, 5, 5, 0]} barSize={18} /></BarChart></ResponsiveContainer></div>
              )}
            </article>
          </section>
          <div className="admin-methodology-note"><ClipboardList size={19} /><div><strong>Data available today</strong><p>The current admin API provides platform-wide order and non-cancelled order-value totals, account-role counts, and restaurant approval counts. Historical order/revenue time-series and an admin order list are not exposed, so no trend chart or order-management section is shown.</p></div></div>
        </>
      )}
    </div>
  );
}