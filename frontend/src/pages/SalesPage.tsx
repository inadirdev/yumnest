import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import { downloadSalesPdf, getSales } from '../services/platformService';
import './platform.css';

export function SalesPage() {
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  const [period, setPeriod] = useState<'30d' | '7d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [now] = useState(() => Date.now());
  const selectedId = selectedRestaurantId;
  const range = useMemo(() => {
    if (period === 'custom') {
      return customFrom && customTo && customFrom <= customTo
        ? { from: customFrom, to: customTo }
        : undefined;
    }
    if (period === '7d') {
      const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });
      return { from: formatter.format(now - 6 * 24 * 60 * 60 * 1000), to: formatter.format(now) };
    }
    return undefined;
  }, [customFrom, customTo, now, period]);
  const customRangeReady = period !== 'custom' || Boolean(range);
  const salesQuery = useQuery({
    queryKey: ['sales', selectedId, period, range],
    queryFn: () => getSales(selectedId, range),
    enabled: Boolean(selectedId) && customRangeReady,
  });
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  async function download() {
    if (!selectedId) return;
    setError(null);
    setDownloading(true);
    try {
      const blob = await downloadSalesPdf(selectedId, range);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'yumnest-sales.pdf';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setError(getApiErrorMessage(downloadError, 'The PDF could not be downloaded.'));
    } finally {
      setDownloading(false);
    }
  }

  const report = salesQuery.data;
  return (
    <OwnerWorkspace
      eyebrow="How the kitchen is doing"
      lede="See which days were busy and which dishes guests ordered most, then download the same numbers as a PDF."
      title="Sales"
    >
        <div className="sales-toolbar">
        <label className="platform-inline studio-picker">
          Restaurant
          <select onChange={(event) => selectRestaurant(event.target.value)} value={selectedId}>
            <option value="">Select a restaurant</option>
            {restaurants.map((restaurant) => (
              <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
            ))}
          </select>
        </label>
        <div className="sales-range-controls">
          <label>Reporting period<select onChange={(event) => setPeriod(event.target.value as '30d' | '7d' | 'custom')} value={period}><option value="30d">Last 30 days</option><option value="7d">Last 7 days</option><option value="custom">Custom range</option></select></label>
          {period === 'custom' && <><label>From<input aria-label="Sales from date" max={customTo || undefined} onChange={(event) => setCustomFrom(event.target.value)} type="date" value={customFrom} /></label><label>To<input aria-label="Sales to date" min={customFrom || undefined} onChange={(event) => setCustomTo(event.target.value)} type="date" value={customTo} /></label></>}
        </div>
        <button className="role-button" disabled={!selectedId || !customRangeReady || salesQuery.isFetching} onClick={() => void salesQuery.refetch()} type="button">Refresh report</button>
        </div>
        {period === 'custom' && !customRangeReady && <p className="platform-note">Select a valid start and end date to load the custom report.</p>}
        {!selectedId && <div className="role-empty-state"><h3>Select one restaurant</h3><p>Choose an individual restaurant in the workspace header to load its sales report.</p></div>}
        {salesQuery.isLoading && <div aria-label="Loading sales report" className="role-loading-line" />}
        {report && (
          <div className="sales-report-content">
            <div className="role-page-heading"><div><p className="role-page-eyebrow">{report.from} – {report.to}</p><h2>{report.restaurant.name}</h2><p>Existing analytics period · non-cancelled order totals, not net profit or rider earnings.</p></div><button className="role-button role-button--primary" disabled={downloading} onClick={() => void download()} type="button">{downloading ? 'Preparing PDF…' : 'Download PDF'}</button></div>
            <div className="restaurant-overview-grid">
              <article className="restaurant-kpi"><span className="restaurant-kpi-icon"><span aria-hidden="true">₨</span></span><div className="restaurant-kpi-copy"><span>Total order value</span><strong>{formatPKR(report.revenue)}</strong><small>Excludes cancelled orders</small></div></article>
              <article className="restaurant-kpi"><span className="restaurant-kpi-icon restaurant-kpi-icon--blue"><BarChart3 size={18} /></span><div className="restaurant-kpi-copy"><span>Orders</span><strong>{report.orderCount.toLocaleString()}</strong><small>In the reported period</small></div></article>
              <article className="restaurant-kpi"><span className="restaurant-kpi-icon restaurant-kpi-icon--orange"><TrendingUp size={18} /></span><div className="restaurant-kpi-copy"><span>Average order value</span><strong>{formatPKR(report.orderCount ? Number(report.revenue) / report.orderCount : 0)}</strong><small>Order value ÷ order count</small></div></article>
            </div>
            <div className="sales-charts-grid">
              <section className="role-panel"><div className="role-panel-heading"><div><h3>Daily sales and orders</h3><p>Actual daily order value and count from the analytics API.</p></div></div><div className="sales-chart">
                <ResponsiveContainer height="100%" width="100%"><ComposedChart data={report.days} margin={{ left: 5, right: 5, top: 8, bottom: 3 }}>
                  <CartesianGrid stroke="#edf1ee" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={10} /><YAxis yAxisId="orders" tickLine={false} axisLine={false} fontSize={10} /><YAxis yAxisId="value" orientation="right" tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} tickLine={false} axisLine={false} fontSize={10} /><Tooltip formatter={(value, name) => [name === 'revenue' ? formatPKR(Number(value)) : Number(value).toLocaleString(), name === 'revenue' ? 'Order value' : 'Orders']} /><Bar dataKey="orders" fill="#dcebe1" radius={[4, 4, 0, 0]} yAxisId="orders" /><Line dataKey="revenue" dot={false} stroke="#245746" strokeWidth={2.5} type="monotone" yAxisId="value" />
                </ComposedChart></ResponsiveContainer>
              </div></section>
              <section className="role-panel"><div className="role-panel-heading"><div><h3>Best-selling menu items</h3><p>Sorted by units sold in this period.</p></div></div>{report.topItems.length ? <div className="sales-top-items">{report.topItems.map((item, index) => <div className="sales-top-item" key={item.name}><span>{index + 1}</span><div><strong>{item.name}</strong><small>{item.quantity.toLocaleString()} sold · {formatPKR(item.revenue)}</small></div></div>)}</div> : <div className="role-empty-state"><h3>No item sales in this period</h3><p>Items appear here when non-cancelled orders include them.</p></div>}</section>
            </div>
          </div>
        )}
        {error && <p className="platform-error">{error}</p>}
        {salesQuery.isError && (
          <div className="role-empty-state"><h3>Sales report could not be loaded</h3><p>{getApiErrorMessage(salesQuery.error, 'Sales could not be loaded.')}</p><button className="role-button" onClick={() => void salesQuery.refetch()} type="button">Retry</button></div>
        )}
    </OwnerWorkspace>
  );
}

function formatPKR(value: string | number) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `PKR ${amount.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`
    : 'PKR —';
}
