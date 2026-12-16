import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { BarChart3, CalendarClock, CheckCircle2, CookingPot, Plus, Store, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../auth/useAuth';
import { useRestaurantWorkspace } from '../../contexts/RestaurantWorkspaceContext';
import { formatOrderReference, getKitchenOrders } from '../../services/orderService';
import { getRestaurantReservations, getSales } from '../../services/platformService';

const pkr = (value: string | number) => `PKR ${Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const statusLabels: Record<string, string> = {
  PENDING: 'New', CONFIRMED: 'Confirmed', PREPARING: 'Preparing', READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
};

const karachiDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });
const fullDateFormatter = new Intl.DateTimeFormat('en-PK', { dateStyle: 'full', timeZone: 'Asia/Karachi' });

function dateInKarachi(value: string | Date | number) {
  return karachiDateFormatter.format(typeof value === 'string' ? Date.parse(value) : value);
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short' }).format(new Date(`${value}T12:00:00+05:00`));
}

function OverviewKpi({ icon: Icon, label, value, note, tone }: {
  icon: typeof Store;
  label: string;
  value: string | number;
  note: string;
  tone?: string;
}) {
  return (
    <article className="restaurant-kpi">
      <span className={`restaurant-kpi-icon${tone ? ` restaurant-kpi-icon--${tone}` : ''}`} aria-hidden="true"><Icon size={18} /></span>
      <div className="restaurant-kpi-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
    </article>
  );
}

export function RestaurantOverviewPage() {
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const { restaurants, selectedRestaurantId, selectedRestaurant, selectRestaurant, restaurantsLoading } = useRestaurantWorkspace();
  const selectedIds = selectedRestaurantId ? [selectedRestaurantId] : restaurants.map((restaurant) => restaurant.id);
  const ordersQuery = useQuery({
    queryKey: ['kitchen-orders', user?.id],
    queryFn: getKitchenOrders,
    enabled: Boolean(user),
    refetchInterval: 10_000,
  });
  const reservationsQuery = useQuery({
    queryKey: ['owner-overview-reservations', user?.id, selectedIds],
    queryFn: async () => (await Promise.all(selectedIds.map(getRestaurantReservations))).flat(),
    enabled: selectedIds.length > 0,
    refetchInterval: 30_000,
  });
  const salesQuery = useQuery({
    queryKey: ['owner-overview-sales', user?.id, selectedIds],
    queryFn: async () => Promise.all(selectedIds.map((restaurantId) => getSales(restaurantId))),
    enabled: selectedIds.length > 0,
    staleTime: 60_000,
  });
  const scopedOrders = (ordersQuery.data ?? []).filter((order) => selectedIds.includes(order.restaurant.id));
  const todayKey = dateInKarachi(now);
  const todayOrders = scopedOrders.filter((order) => dateInKarachi(order.createdAt) === todayKey);
  const pendingCount = scopedOrders.filter((order) => order.status === 'PENDING').length;
  const preparingCount = scopedOrders.filter((order) => order.status === 'PREPARING').length;
  const salesToday = scopedOrders
    .filter((order) => order.status === 'DELIVERED' && dateInKarachi(order.updatedAt) === todayKey)
    .reduce((total, order) => total + Number(order.total), 0);
  const selectedRestaurants = restaurants.filter((restaurant) => selectedIds.includes(restaurant.id));
  const averageRating = selectedRestaurants.length
    ? selectedRestaurants.reduce((sum, restaurant) => sum + Number(restaurant.rating || 0), 0) / selectedRestaurants.length
    : 0;
  const reservations = (reservationsQuery.data ?? [])
    .filter((reservation) => ['PENDING', 'CONFIRMED'].includes(reservation.status) && reservation.reservationDate >= todayKey)
    .sort((a, b) => `${a.reservationDate} ${a.reservationTime}`.localeCompare(`${b.reservationDate} ${b.reservationTime}`));
  const pendingReservations = reservations.filter((reservation) => reservation.status === 'PENDING').length;
  const salesByDay = new Map<string, { day: string; revenue: number; orders: number }>();
  for (const report of salesQuery.data ?? []) {
    for (const point of report.days) {
      const current = salesByDay.get(point.day) ?? { day: point.day, revenue: 0, orders: 0 };
      current.revenue += Number(point.revenue);
      current.orders += point.orders;
      salesByDay.set(point.day, current);
    }
  }
  const chartData = [...salesByDay.values()].sort((a, b) => a.day.localeCompare(b.day));
  const statusCounts = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']
    .map((status) => ({ status, count: scopedOrders.filter((order) => order.status === status).length }));
  const maxStatus = Math.max(1, ...statusCounts.map((item) => item.count));
  const recentOrders = [...scopedOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const dateLabel = fullDateFormatter.format(now);
  const firstName = user?.fullName.trim().split(/\s+/)[0] ?? 'there';

  if (!restaurants.length && !restaurantsLoading) {
    return (
      <div className="role-empty-state">
        <Store aria-hidden="true" size={27} />
        <h3>Start with your first restaurant</h3>
        <p>Create a restaurant profile to set up your menu, receive orders, and manage your business from this workspace.</p>
        <Link className="role-button role-button--primary" to="/restaurant-dashboard/restaurants"><Plus size={16} /> Create Restaurant</Link>
      </div>
    );
  }

  return (
    <div className="restaurant-page">
      <div className="role-page-heading">
        <div><p className="role-page-eyebrow">{dateLabel}</p><h2>Good day, {firstName}</h2><p>Your restaurant operations at a glance.</p></div>
        <span className="restaurant-overview-date">{selectedRestaurant?.name ?? 'All owned restaurants'}</span>
      </div>
      <div className="restaurant-overview-grid">
        <OverviewKpi icon={Store} label="Your restaurants" value={selectedRestaurantId ? 1 : restaurants.length} note={`${selectedRestaurants.filter((restaurant) => restaurant.isActive).length} active`} />
        <OverviewKpi icon={CookingPot} label="Today's orders" value={todayOrders.length} note="Based on Karachi local date" tone="blue" />
        <OverviewKpi icon={CalendarClock} label="Pending orders" value={pendingCount} note="Awaiting confirmation" tone="orange" />
        <OverviewKpi icon={UtensilsCrossed} label="Being prepared" value={preparingCount} note="Kitchen in progress" tone="purple" />
        <OverviewKpi icon={CheckCircle2} label="Completed sales today" value={pkr(salesToday)} note="Delivered today · PKR" />
        <OverviewKpi icon={CalendarClock} label="Pending reservations" value={pendingReservations} note="Awaiting a response" tone="blue" />
        <OverviewKpi icon={BarChart3} label="Average rating" value={averageRating ? averageRating.toFixed(1) : '—'} note={`${selectedRestaurants.length} restaurant${selectedRestaurants.length === 1 ? '' : 's'} in scope`} tone="orange" />
      </div>

      <div className="restaurant-overview-layout">
        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Sales overview</h3><p>Revenue reported by the existing sales analytics service.</p></div><Link className="role-button" to="/restaurant-dashboard/sales">View report</Link></div>
          {salesQuery.isLoading ? <div aria-label="Loading sales" className="role-loading-line" /> : salesQuery.isError ? <div className="role-empty-state"><BarChart3 size={22} /><h3>Sales could not be loaded</h3><button className="role-button" onClick={() => void salesQuery.refetch()} type="button">Retry</button></div> : chartData.length ? (
            <div className="restaurant-overview-chart">
              <ResponsiveContainer height="100%" width="100%">
                <LineChart data={chartData} margin={{ left: 5, right: 12, top: 10, bottom: 4 }}>
                  <CartesianGrid stroke="#edf1ee" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={shortDate} tickLine={false} axisLine={false} fontSize={10} />
                  <YAxis width={48} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} fontSize={10} />
                  <Tooltip formatter={(value) => [pkr(Number(value)), 'Sales']} labelFormatter={(label) => shortDate(String(label))} />
                  <Line dataKey="revenue" type="monotone" stroke="#245746" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="role-empty-state"><BarChart3 size={22} /><h3>No sales series available</h3><p>Choose an owned restaurant above to view its live sales report.</p></div>}
        </section>

        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Order status</h3><p>{scopedOrders.length} orders in selected scope</p></div></div>
          <div className="restaurant-status-list">
            {statusCounts.map(({ status, count }) => (
              <div className="restaurant-status-row" key={status}>
                <span>{statusLabels[status]}</span>
                <span className="restaurant-status-track"><span style={{ width: `${(count / maxStatus) * 100}%` }} /></span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="restaurant-overview-layout">
        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Recent orders</h3><p>Latest activity across your selected restaurant scope.</p></div><Link className="role-button" to="/restaurant-dashboard/orders">Open kitchen</Link></div>
          {ordersQuery.isLoading ? <div aria-label="Loading orders" className="role-loading-line" /> : recentOrders.length ? (
            <div className="admin-table-scroll"><table className="restaurant-recent-orders"><thead><tr><th>Order</th><th>Restaurant</th><th>Total</th><th>Status</th></tr></thead><tbody>
              {recentOrders.map((order) => <tr key={order.id}><td><Link className="restaurant-order-ref" to="/restaurant-dashboard/orders" title={order.orderNumber}>{formatOrderReference(order.orderNumber, scopedOrders.map((item) => item.orderNumber))}</Link></td><td>{order.restaurant.name}</td><td>{pkr(order.total)}</td><td><span className={`role-status-badge role-status-badge--${order.status === 'DELIVERED' ? 'success' : order.status === 'CANCELLED' ? 'danger' : 'info'}`}>{statusLabels[order.status]}</span></td></tr>)}
            </tbody></table></div>
          ) : <div className="role-empty-state"><CookingPot size={21} /><h3>No orders in this scope</h3><p>New orders will appear here when customers order from your restaurants.</p></div>}
        </section>
        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Upcoming reservations</h3><p>Pending and confirmed bookings.</p></div><Link className="role-button" to="/restaurant-dashboard/reservations">View all</Link></div>
          {reservationsQuery.isLoading ? <div aria-label="Loading reservations" className="role-loading-line" /> : reservationsQuery.isError ? <div className="role-empty-state"><CalendarClock size={21} /><h3>Reservations could not be loaded</h3><button className="role-button" onClick={() => void reservationsQuery.refetch()} type="button">Retry</button></div> : reservations.length ? (
            <div className="restaurant-reservation-list">{reservations.slice(0, 5).map((reservation) => <div className="restaurant-reservation-item" key={reservation.id}><div><strong>{reservation.customerName || 'Guest'} · {reservation.partySize} guests</strong><span>{reservation.restaurantName} · {reservation.reservationDate} at {reservation.reservationTime}</span></div><span className="role-status-badge role-status-badge--warning">{reservation.status}</span></div>)}</div>
          ) : <div className="role-empty-state"><CalendarClock size={21} /><h3>No upcoming reservations</h3><p>Reservations for your restaurants will appear here.</p></div>}
        </section>
      </div>

      <section className="role-panel">
        <div className="role-panel-heading"><div><h3>Quick actions</h3><p>Jump directly into common tasks.</p></div></div>
        <div className="restaurant-quick-actions">
          <Link className="restaurant-quick-action" to="/restaurant-dashboard/restaurants"><span><Plus size={17} /></span><strong>Create restaurant</strong></Link>
          <Link className="restaurant-quick-action" onClick={() => { if (!selectedRestaurantId) selectRestaurant(restaurants[0]?.id ?? ''); }} to="/restaurant-dashboard/menu"><span><UtensilsCrossed size={17} /></span><strong>Manage menu</strong></Link>
          <Link className="restaurant-quick-action" to="/restaurant-dashboard/orders"><span><CookingPot size={17} /></span><strong>Open kitchen</strong></Link>
          <Link className="restaurant-quick-action" to="/restaurant-dashboard/offers"><span><Plus size={17} /></span><strong>Create offer</strong></Link>
          <Link className="restaurant-quick-action" to="/restaurant-dashboard/tables"><span><Store size={17} /></span><strong>Manage tables</strong></Link>
          <Link className="restaurant-quick-action" to="/restaurant-dashboard/sales"><span><BarChart3 size={17} /></span><strong>View sales report</strong></Link>
        </div>
      </section>
    </div>
  );
}