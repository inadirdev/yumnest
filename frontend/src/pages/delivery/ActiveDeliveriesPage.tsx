import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin, MapPinned, Phone, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/useAuth';
import { getApiErrorMessage } from '../../lib/apiError';
import { formatOrderReference, getMyDeliveries, updateDeliveryJobStatus } from '../../services/orderService';
import type { DeliveryJob } from '../../services/orderService';
import { deliveryPKR, formatDeliveryDate, googleMapsDirections, isCashPayment } from './deliveryUtils';

function ActiveJob({ job, busy, referenceOrderNumbers, onUpdate }: { job: DeliveryJob; busy: boolean; referenceOrderNumbers: string[]; onUpdate: (job: DeliveryJob) => void }) {
  const cash = isCashPayment(job.order.paymentMethod);
  const action = job.status === 'ASSIGNED' ? 'PICKED_UP' : 'DELIVERED';
  const actionLabel = job.status === 'ASSIGNED' ? 'Confirm pickup' : 'Mark as delivered';
  const collectMessage = cash ? `\n\nCash on delivery: collect ${deliveryPKR(job.order.total)} from the customer.` : '';
  function confirmAction() {
    const message = job.status === 'ASSIGNED'
      ? `Confirm that you collected order ${formatOrderReference(job.order.orderNumber, referenceOrderNumbers)} from ${job.order.restaurant.name}?`
      : `Confirm that you delivered order ${formatOrderReference(job.order.orderNumber, referenceOrderNumbers)} to the customer?${collectMessage}`;
    if (window.confirm(message)) onUpdate(job);
  }
  const pickupActive = job.status === 'ASSIGNED';

  return (
    <article className="delivery-job-card">
      <div className="delivery-job-top"><div><span className="role-page-eyebrow" title={job.order.orderNumber}>{formatOrderReference(job.order.orderNumber, referenceOrderNumbers)}</span><h3>{job.order.restaurant.name}</h3><p className="delivery-request-subtitle">Assigned {formatDeliveryDate(job.assignedAt)}</p></div><span className={`role-status-badge role-status-badge--${pickupActive ? 'warning' : 'info'}`}>{pickupActive ? 'Assigned' : 'Out for delivery'}</span></div>
      <div className="delivery-progress" aria-label={`Delivery progress: ${pickupActive ? 'assigned' : 'picked up'}`}>
        <div className="delivery-progress-step is-complete"><span>Assigned</span></div>
        <div className={`delivery-progress-step${job.status === 'PICKED_UP' ? ' is-complete' : ''}`}><span>Picked up</span></div>
        <div className="delivery-progress-step"><span>Delivered</span></div>
      </div>
      <div className="delivery-order-details">
        <div className="delivery-detail-box"><Store size={17} /><div><span>Pickup from</span><strong>{job.order.restaurant.name}<br />{job.order.restaurant.address}</strong>{pickupActive && <div className="delivery-address-actions"><a href={googleMapsDirections(job.order.restaurant.address)} rel="noreferrer" target="_blank"><MapPin size={14} /> Navigate to pickup</a>{job.order.restaurant.phone && <a href={`tel:${job.order.restaurant.phone}`}><Phone size={14} /> Call restaurant</a>}</div>}</div></div>
        <div className="delivery-detail-box"><MapPinned size={17} /><div><span>Deliver to</span><strong>{job.order.customerName || 'Customer'}<br />{job.order.deliveryAddress}</strong><div className="delivery-address-actions"><a href={googleMapsDirections(job.order.deliveryAddress)} rel="noreferrer" target="_blank"><MapPin size={14} /> Navigate to drop-off</a>{job.order.contactPhone && <a href={`tel:${job.order.contactPhone}`}><Phone size={14} /> Call customer</a>}</div></div></div>
      </div>
      <div className="delivery-order-details">
        <div className="delivery-detail-box"><CheckCircle2 size={16} /><div><span>Order contents</span><ul className="delivery-order-items">{job.order.items.map((item) => <li key={item.id}><strong>{item.quantity} × {item.name}</strong>{item.selectedCustomizations?.groups?.map((group) => <small key={group.groupId}>{group.groupName}: {group.options.map((option) => option.name).join(', ')}</small>)}</li>)}</ul>{job.order.specialInstructions && <small className="delivery-special-instructions">Note: {job.order.specialInstructions}</small>}</div></div>
        <div className="delivery-detail-box"><MapPin size={16} /><div><span>Order reference & payment</span><strong title={job.order.orderNumber}>{formatOrderReference(job.order.orderNumber, referenceOrderNumbers)}<br />{job.order.paymentMethod?.replaceAll('_', ' ') ?? 'Payment not specified'}</strong></div></div>
      </div>
      {cash ? <div className="delivery-payment-callout"><span>Collect PKR {deliveryPKR(job.order.total)} from customer.</span><strong>{deliveryPKR(job.order.total)}</strong></div> : <div className="delivery-payment-callout delivery-payment-callout--online"><span>Payment received online — No cash to collect.</span></div>}
      <div className="delivery-request-actions"><strong>Order total: {deliveryPKR(job.order.total)}</strong><button className="role-button role-button--primary" disabled={busy} onClick={confirmAction} type="button">{busy ? 'Updating…' : actionLabel}</button></div>
      <span className="sr-only">Next status: {action}</span>
    </article>
  );
}

export function ActiveDeliveriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['my-deliveries', user?.id], queryFn: getMyDeliveries, enabled: Boolean(user), refetchInterval: 5_000 });
  const active = (query.data ?? []).filter((job) => job.status === 'ASSIGNED' || job.status === 'PICKED_UP');
  const referenceOrderNumbers = active.map((job) => job.order.orderNumber);
  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'PICKED_UP' | 'DELIVERED' }) => updateDeliveryJobStatus(id, status),
    onSuccess: async (_result, variables) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['my-deliveries'] }), queryClient.invalidateQueries({ queryKey: ['available-deliveries'] })]);
      toast.success(variables.status === 'PICKED_UP' ? 'Pickup confirmed.' : 'Delivery marked complete.');
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'The delivery status could not be updated.')),
  });

  return (
    <div className="delivery-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Pickup to drop-off</p><h2>Active deliveries</h2><p>Follow the assigned order lifecycle and use the provided addresses to navigate.</p></div><button className="role-button" onClick={() => void query.refetch()} type="button">Refresh</button></div>
      {query.isLoading && <div aria-label="Loading deliveries" className="role-loading-line" />}
      {query.isError && <div className="role-empty-state"><h3>Active deliveries could not be loaded</h3><p>{getApiErrorMessage(query.error, 'Try again.')}</p><button className="role-button" onClick={() => void query.refetch()} type="button">Retry</button></div>}
      {query.isSuccess && active.length === 0 && <div className="role-empty-state"><MapPinned size={23} /><h3>No active deliveries</h3><p>Accept a ready order from Available Deliveries to see pickup and drop-off information here.</p></div>}
      <div className="delivery-job-list">{active.map((job) => <ActiveJob busy={mutation.isPending && mutation.variables?.id === job.id} job={job} key={job.id} referenceOrderNumbers={referenceOrderNumbers} onUpdate={(selected) => mutation.mutate({ id: selected.id, status: selected.status === 'ASSIGNED' ? 'PICKED_UP' : 'DELIVERED' })} />)}</div>
    </div>
  );
}