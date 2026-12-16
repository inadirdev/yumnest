import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock3, MapPin, Package, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/useAuth';
import { getApiErrorMessage } from '../../lib/apiError';
import { acceptAvailableDelivery, formatOrderReference, getAvailableDeliveries } from '../../services/orderService';
import { deliveryPKR, formatDeliveryDate } from './deliveryUtils';

export function AvailableDeliveriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['available-deliveries', user?.id], queryFn: getAvailableDeliveries, enabled: Boolean(user), refetchInterval: 8_000 });
  const mutation = useMutation({
    mutationFn: acceptAvailableDelivery,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['available-deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['my-deliveries'] }),
      ]);
      toast.success('Delivery accepted. Pickup details are now available.');
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'This delivery could not be accepted. Refresh and try again.')),
  });
  const references = (query.data ?? []).map((item) => item.orderNumber);

  return (
    <div className="delivery-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Ready for pickup</p><h2>Available deliveries</h2><p>Only ready delivery orders without an assigned rider appear here. Customer contact information is shown after acceptance.</p></div><button className="role-button" onClick={() => void query.refetch()} type="button">Refresh list</button></div>
      {query.isLoading && <div aria-label="Loading available deliveries" className="role-loading-line" />}
      {query.isError && <div className="role-empty-state"><Package size={23} /><h3>Deliveries could not be loaded</h3><p>{getApiErrorMessage(query.error, 'Check your connection and retry.')}</p><button className="role-button" onClick={() => void query.refetch()} type="button">Retry</button></div>}
      {query.isSuccess && query.data.length === 0 && <div className="role-empty-state"><Package size={23} /><h3>No available pickups right now</h3><p>Ready delivery orders will appear automatically. Dine-in orders are not included.</p></div>}
      <div className="delivery-request-list">
        {(query.data ?? []).map((delivery) => (
          <article className="delivery-request-card" key={delivery.id}>
            <div className="delivery-request-top">
              <div><span className="role-page-eyebrow">{formatOrderReference(delivery.orderNumber, references)}</span><h3>{delivery.restaurant.name}</h3><p className="delivery-request-subtitle">{delivery.restaurant.city} · ready for pickup</p></div>
              <span className="role-status-badge role-status-badge--success">Ready</span>
            </div>
            <div className="delivery-order-details">
              <div className="delivery-detail-box"><Store size={16} /><div><span>Pickup from</span><strong>{delivery.restaurant.address}</strong></div></div>
              <div className="delivery-detail-box"><Package size={16} /><div><span>Order contents</span><strong>{delivery.items.reduce((sum, item) => sum + item.quantity, 0)} items · {delivery.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</strong></div></div>
              <div className="delivery-detail-box"><MapPin size={16} /><div><span>Destination area</span><strong>Shown after you accept</strong></div></div>
              <div className="delivery-detail-box"><Clock3 size={16} /><div><span>Order placed</span><strong>{formatDeliveryDate(delivery.createdAt)}</strong></div></div>
            </div>
            <div className="delivery-request-actions">
              <div className="delivery-request-stats"><strong>{deliveryPKR(delivery.total)}</strong><span>{delivery.paymentMethod === 'ONLINE_CARD' && delivery.paymentStatus === 'PAID' ? 'Payment received online — No cash to collect.' : `Collect ${deliveryPKR(delivery.total)} from customer.`}</span></div>
              <button className="role-button role-button--primary" disabled={mutation.isPending} onClick={() => mutation.mutate(delivery.id)} type="button">{mutation.isPending && mutation.variables === delivery.id ? 'Accepting…' : 'Accept delivery'}</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}