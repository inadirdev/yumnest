import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Archive, CalendarClock, CheckCircle2, ClipboardList, MapPin, MapPinned, PackageCheck, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { getAvailableDeliveries, getMyDeliveries, getMyRiderScore, formatOrderReference } from '../../services/orderService';
import { deliveryPKR, formatDeliveryDate, googleMapsDirections } from './deliveryUtils';

const karachiDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });
const fullDateFormatter = new Intl.DateTimeFormat('en-PK', { dateStyle: 'full', timeZone: 'Asia/Karachi' });

function Stat({ icon: Icon, label, value, note, tone }: { icon: typeof Star; label: string; value: string | number; note: string; tone?: string }) {
  return <article className="delivery-stat-card"><div className="delivery-stat-top"><span>{label}</span><span className={`delivery-stat-icon${tone ? ` delivery-stat-icon--${tone}` : ''}`}><Icon size={16} /></span></div><strong>{value}</strong><small>{note}</small></article>;
}

export function DeliveryOverviewPage() {
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const jobsQuery = useQuery({ queryKey: ['my-deliveries', user?.id], queryFn: getMyDeliveries, enabled: Boolean(user), refetchInterval: 5_000 });
  const availableQuery = useQuery({ queryKey: ['available-deliveries', user?.id], queryFn: getAvailableDeliveries, enabled: Boolean(user), refetchInterval: 8_000 });
  const scoreQuery = useQuery({ queryKey: ['my-rider-score', user?.id], queryFn: getMyRiderScore, enabled: Boolean(user), refetchInterval: 60_000 });
  const jobs = jobsQuery.data ?? [];
  const active = jobs.filter((job) => job.status === 'ASSIGNED' || job.status === 'PICKED_UP');
  const completed = jobs.filter((job) => job.status === 'DELIVERED').sort((a, b) => (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''));
  const today = karachiDateFormatter.format(now);
  const completedToday = completed.filter((job) => job.deliveredAt && karachiDateFormatter.format(Date.parse(job.deliveredAt)) === today).length;
  const firstName = user?.fullName.trim().split(/\s+/)[0] ?? 'there';
  const score = scoreQuery.data?.averageRating;
  const dateLabel = fullDateFormatter.format(now);

  return (
    <div className="delivery-page">
      <div className="delivery-overview-heading">
        <div><p className="role-page-eyebrow">{dateLabel}</p><h2>Good day, {firstName}</h2><p>Here is your delivery overview.</p></div>
        <Link aria-label="View your ratings" className="delivery-rating-chip" to="/delivery/ratings"><Star fill="currentColor" size={15} />{score ? score.toFixed(1) : '—'} <span>({scoreQuery.data?.ratingCount ?? 0})</span></Link>
      </div>
      {(jobsQuery.isError || availableQuery.isError || scoreQuery.isError) && <div className="role-empty-state"><p>Some dashboard information could not be refreshed.</p><button className="role-button" onClick={() => { void jobsQuery.refetch(); void availableQuery.refetch(); void scoreQuery.refetch(); }} type="button">Retry</button></div>}
      <div className="delivery-stats-grid">
        <Stat icon={MapPinned} label="Available deliveries" value={availableQuery.data?.length ?? '—'} note="Ready for rider acceptance" tone="orange" />
        <Stat icon={ClipboardList} label="Active deliveries" value={active.length} note="Assigned and in progress" tone="blue" />
        <Stat icon={CheckCircle2} label="Completed today" value={completedToday} note="Pakistan local date" />
        <Stat icon={Archive} label="Completed deliveries" value={completed.length} note="All available history" />
        <Stat icon={Star} label="Average rating" value={score ? score.toFixed(1) : '—'} note={`${scoreQuery.data?.ratingCount ?? 0} customer ratings`} tone="orange" />
      </div>

      <div className="delivery-overview-grid">
        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Current active delivery</h3><p>Your next pickup and drop-off details.</p></div><Link className="role-button" to="/delivery/active">View active</Link></div>
          {jobsQuery.isLoading ? <div aria-label="Loading active delivery" className="role-loading-line" /> : active.length ? (
            <article className="delivery-highlight-card">
              <div className="delivery-highlight-meta"><Link className="delivery-order-ref" to="/delivery/active" title={active[0].order.orderNumber}>{formatOrderReference(active[0].order.orderNumber, active.map((job) => job.order.orderNumber))}</Link><span className={`role-status-badge role-status-badge--${active[0].status === 'PICKED_UP' ? 'info' : 'warning'}`}>{active[0].status === 'PICKED_UP' ? 'Out for delivery' : 'Assigned'}</span></div>
              <div className="delivery-order-details">
                <div className="delivery-detail-box"><MapPin size={16} /><div><span>Pickup from</span><strong>{active[0].order.restaurant.name}<br />{active[0].order.restaurant.address}</strong></div></div>
                <div className="delivery-detail-box"><MapPinned size={16} /><div><span>Deliver to</span><strong>{active[0].order.deliveryAddress}</strong></div></div>
              </div>
              <div className="delivery-request-actions"><strong>{deliveryPKR(active[0].order.total)}</strong><a className="role-button role-button--primary" href={googleMapsDirections(active[0].status === 'ASSIGNED' ? active[0].order.restaurant.address : active[0].order.deliveryAddress)} rel="noreferrer" target="_blank">Navigate</a></div>
            </article>
          ) : <div className="role-empty-state"><PackageCheck size={23} /><h3>No active delivery</h3><p>Accept an available ready order to see its pickup and drop-off instructions here.</p><Link className="role-button role-button--primary" to="/delivery/available">Find a delivery</Link></div>}
        </section>

        <section className="role-panel">
          <div className="role-panel-heading"><div><h3>Available pickup requests</h3><p>Ready delivery orders not assigned to a rider.</p></div><Link className="role-button" to="/delivery/available">View all</Link></div>
          {availableQuery.isLoading ? <div aria-label="Loading requests" className="role-loading-line" /> : availableQuery.data?.length ? (
            <div className="delivery-request-list">{availableQuery.data.slice(0, 3).map((delivery) => <article className="delivery-request-card" key={delivery.id}><div className="delivery-request-top"><div><Link className="delivery-order-ref" to="/delivery/available" title={delivery.orderNumber}>{formatOrderReference(delivery.orderNumber, availableQuery.data?.map((item) => item.orderNumber))}</Link><h3>{delivery.restaurant.name}</h3><p className="delivery-request-subtitle">{delivery.restaurant.city} · {delivery.items.reduce((sum, item) => sum + item.quantity, 0)} items</p></div><strong>{deliveryPKR(delivery.total)}</strong></div><div className="delivery-request-actions"><span className="delivery-request-subtitle">Ready · {formatDeliveryDate(delivery.createdAt)}</span><Link className="role-button" to="/delivery/available">Review request</Link></div></article>)}</div>
          ) : <div className="role-empty-state"><CalendarClock size={21} /><h3>No available pickups</h3><p>New ready deliveries will be listed here automatically.</p></div>}
        </section>
      </div>

      <section className="role-panel">
        <div className="role-panel-heading"><div><h3>Recent completed deliveries</h3><p>Only completed assignments are included.</p></div><Link className="role-button" to="/delivery/history">Full history</Link></div>
        {completed.length ? <div className="delivery-job-list">{completed.slice(0, 4).map((job) => <div className="delivery-job-card" key={job.id}><div className="delivery-job-top"><div><Link className="delivery-order-ref" to="/delivery/history" title={job.order.orderNumber}>{formatOrderReference(job.order.orderNumber, completed.map((item) => item.order.orderNumber))}</Link><h3>{job.order.restaurant.name}</h3></div><span className="role-status-badge role-status-badge--success">Delivered</span></div><div className="delivery-request-stats"><span>{formatDeliveryDate(job.deliveredAt)}</span><span>{job.order.items.reduce((sum, item) => sum + item.quantity, 0)} items</span><strong>{deliveryPKR(job.order.total)}</strong></div></div>)}</div> : <div className="role-empty-state"><Archive size={21} /><h3>No completed deliveries yet</h3><p>Your completed orders will be saved here.</p></div>}
      </section>
    </div>
  );
}