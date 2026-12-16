import { useQuery } from '@tanstack/react-query';
import { Archive } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { formatOrderReference, getMyDeliveries } from '../../services/orderService';
import { deliveryPKR, formatDeliveryDate } from './deliveryUtils';

type Period = 'today' | 'yesterday' | '7d' | '30d' | 'all';
const karachiDayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });

export function DeliveryHistoryPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Period>('all');
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const query = useQuery({ queryKey: ['my-deliveries', user?.id], queryFn: getMyDeliveries, enabled: Boolean(user), refetchInterval: 30_000 });
  const completed = useMemo(() => {
    const today = karachiDayFormatter.format(now);
    const yesterday = karachiDayFormatter.format(now - 24 * 60 * 60 * 1000);
    const minDate = now - (period === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000;
    return (query.data ?? []).filter((job) => {
      if (job.status !== 'DELIVERED') return false;
      const timestamp = job.deliveredAt;
      if (!timestamp) return false;
      if (period === 'today') return karachiDayFormatter.format(Date.parse(timestamp)) === today;
      if (period === 'yesterday') return karachiDayFormatter.format(Date.parse(timestamp)) === yesterday;
      if (period !== 'all' && Date.parse(timestamp) < minDate) return false;
      const text = `${job.order.orderNumber} ${job.order.restaurant.name}`.toLowerCase();
      return text.includes(search.trim().toLowerCase());
    }).filter((job) => `${job.order.orderNumber} ${job.order.restaurant.name}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''));
  }, [now, period, query.data, search]);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(completed.length / pageSize));
  const visible = completed.slice((page - 1) * pageSize, page * pageSize);
  const references = completed.map((job) => job.order.orderNumber);

  return (
    <div className="delivery-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Completed assignments</p><h2>Delivery history</h2><p>Search your delivered orders and filter by completion date. Customer contact details are not shown here.</p></div></div>
      <section className="role-panel">
        <div className="delivery-history-controls"><input aria-label="Search delivery history" onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search order or restaurant" value={search} /><select aria-label="Filter by completion date" onChange={(event) => { setPeriod(event.target.value as Period); setPage(1); }} value={period}><option value="all">All available history</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select></div>
        {query.isLoading && <div aria-label="Loading history" className="role-loading-line" />}
        {query.isError && <div className="role-empty-state"><h3>History could not be loaded</h3><p>Refresh and try again.</p><button className="role-button" onClick={() => void query.refetch()} type="button">Retry</button></div>}
        {query.isSuccess && completed.length === 0 && <div className="role-empty-state"><Archive size={23} /><h3>No completed deliveries found</h3><p>Completed deliveries will be listed here once delivered.</p></div>}
        {query.isSuccess && completed.length > 0 && <>
          <div className="admin-table-scroll"><table className="delivery-history-table"><thead><tr><th>Order</th><th>Restaurant</th><th>Completed</th><th>Items</th><th>Order value</th><th>Status</th></tr></thead><tbody>
            {visible.map((job) => <tr key={job.id}><td title={job.order.orderNumber}>{formatOrderReference(job.order.orderNumber, references)}</td><td>{job.order.restaurant.name}</td><td>{formatDeliveryDate(job.deliveredAt)}</td><td>{job.order.items.reduce((sum, item) => sum + item.quantity, 0)}</td><td>{deliveryPKR(job.order.total)}</td><td><span className="role-status-badge role-status-badge--success">Delivered</span></td></tr>)}
          </tbody></table></div>
          <div className="delivery-history-pagination"><span>{completed.length.toLocaleString()} completed deliveries</span><div><button className="role-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button">Previous</button><span>Page {page} of {totalPages}</span><button className="role-button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} type="button">Next</button></div></div>
        </>}
      </section>
    </div>
  );
}