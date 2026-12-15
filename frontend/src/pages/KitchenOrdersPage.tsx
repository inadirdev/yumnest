import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bike, MapPin, Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../auth/useAuth';
import { DataNotice } from '../components/DataNotice';
import { getApiErrorMessage } from '../lib/apiError';
import { isUuid } from '../lib/uuid';
import {
  assignDeliveryPerson,
  getDeliveryPeople,
  getKitchenOrders,
  orderStatusLabels,
  riderScoreLabel,
  updateKitchenOrderStatus,
} from '../services/orderService';
import type { DeliveryPersonOption } from '../services/orderService';
import type { KitchenOrder, OrderStatus } from '../services/orderService';
import './KitchenOrdersPage.css';

const dateFormatter = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const amountFormatter = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const NEXT_STEP: Partial<
  Record<OrderStatus, { status: OrderStatus; label: string }>
> = {
  PENDING: { status: 'CONFIRMED', label: 'Confirm order' },
  CONFIRMED: { status: 'PREPARING', label: 'Start preparing' },
  PREPARING: { status: 'READY', label: 'Mark ready' },
};

const CAN_CANCEL = new Set<OrderStatus>([
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
]);

export function KitchenOrdersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [cardError, setCardError] = useState<{
    orderId: string;
    message: string;
  } | null>(null);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [riderByOrder, setRiderByOrder] = useState<Record<string, string>>({});
  const ordersQuery = useQuery({
    queryKey: ['kitchen-orders', user?.id],
    refetchInterval: 2000,
    queryFn: getKitchenOrders,
    enabled: Boolean(user),
  });
  const peopleQuery = useQuery({
    queryKey: ['delivery-people', user?.id],
    queryFn: getDeliveryPeople,
    enabled: Boolean(user),
  });
  const orders = ordersQuery.data ?? [];
  const openOrders = orders.filter((order) => !isClosed(order.status));
  const closedOrders = orders.filter((order) => isClosed(order.status));

  async function refreshOrders() {
    await queryClient.invalidateQueries({ queryKey: ['kitchen-orders', user?.id] });
  }

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      updateKitchenOrderStatus(id, status),
    onSuccess: async (_result, variables) => {
      setCardError(null);
      setCancelOrderId(null);
      await refreshOrders();
      toast.success(
        variables.status === 'CANCELLED'
          ? 'Order cancelled.'
          : `Order marked ${orderStatusLabels[variables.status].toLowerCase()}.`,
      );
    },
    onError: (error, variables) => {
      setCardError({
        orderId: variables.id,
        message: getApiErrorMessage(error, 'That status change could not be saved.'),
      });
    },
  });
  const assignMutation = useMutation({
    mutationFn: ({
      orderId,
      deliveryPersonId,
    }: {
      orderId: string;
      deliveryPersonId: string;
    }) => assignDeliveryPerson(orderId, deliveryPersonId),
    onSuccess: async () => {
      setCardError(null);
      await refreshOrders();
      toast.success('Delivery person assigned. The order stays Ready until pickup.');
    },
    onError: (error, variables) => {
      setCardError({
        orderId: variables.orderId,
        message: getApiErrorMessage(error, 'The rider could not be assigned.'),
      });
    },
  });

  function changeStatus(orderId: string, status: OrderStatus) {
    const order = orders.find((candidate) => candidate.id === orderId);
    const allowed =
      status === 'CANCELLED'
        ? Boolean(order && CAN_CANCEL.has(order.status))
        : order !== undefined && NEXT_STEP[order.status]?.status === status;
    if (!allowed) {
      setCardError({
        orderId,
        message: 'That status change is not available for this order.',
      });
      return;
    }
    setCardError(null);
    statusMutation.mutate({ id: orderId, status });
  }

  return (
    <main className="kitchen-page">
      <header className="kitchen-hero">
        <div className="page-container kitchen-hero-inner">
          <Link className="kitchen-back-link" to="/restaurant-dashboard">
            <ArrowLeft aria-hidden="true" size={16} />
            Restaurant dashboard
          </Link>
          <span className="eyebrow">Kitchen</span>
          <h1>
            Move each order <em>forward.</em>
          </h1>
          <p>
            Confirm the order, cook it, mark it ready, then hand it to a rider.
            The customer’s tracker follows these steps.
          </p>
        </div>
      </header>

      <section className="page-container kitchen-content">
        {ordersQuery.isLoading && <p className="kitchen-loading">Loading orders…</p>}

        {ordersQuery.isError && !ordersQuery.data && (
          <DataNotice onRetry={() => void ordersQuery.refetch()} variant="error">
            {getApiErrorMessage(
              ordersQuery.error,
              'Kitchen orders could not be loaded. Please try again.',
            )}
          </DataNotice>
        )}

        {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && (
          <div className="kitchen-empty">
            <h2>No orders yet</h2>
            <p>When a customer checks out from one of your restaurants, the order appears here at Placed.</p>
          </div>
        )}

        {openOrders.length > 0 && (
          <OrderGroup title="Open orders">
            {openOrders.map((order) => (
              <KitchenOrderCard
                key={order.id}
                assignError={
                  cardError?.orderId === order.id ? cardError.message : null
                }
                assigning={
                  assignMutation.isPending &&
                  assignMutation.variables?.orderId === order.id
                }
                cancelOpen={cancelOrderId === order.id}
                changing={
                  statusMutation.isPending &&
                  statusMutation.variables?.id === order.id
                }
                onAssign={(deliveryPersonId) => {
                  if (!isUuid(deliveryPersonId)) {
                    setCardError({
                      orderId: order.id,
                      message: 'Choose a delivery person before assigning.',
                    });
                    return;
                  }
                  setCardError(null);
                  assignMutation.mutate({
                    orderId: order.id,
                    deliveryPersonId,
                  });
                }}
                onCancel={() => changeStatus(order.id, 'CANCELLED')}
                onNext={(status) => changeStatus(order.id, status)}
                onRiderChange={(deliveryPersonId) =>
                  setRiderByOrder((current) => ({
                    ...current,
                    [order.id]: deliveryPersonId,
                  }))
                }
                onToggleCancel={() =>
                  setCancelOrderId((current) =>
                    current === order.id ? null : order.id,
                  )
                }
                people={peopleQuery.data ?? []}
                peopleError={
                  peopleQuery.isError
                    ? getApiErrorMessage(
                        peopleQuery.error,
                        'Delivery people could not be loaded.',
                      )
                    : null
                }
                riderId={riderByOrder[order.id] ?? ''}
                order={order}
              />
            ))}
          </OrderGroup>
        )}

        {closedOrders.length > 0 && (
          <OrderGroup title="Finished">
            {closedOrders.map((order) => (
              <KitchenOrderCard
                key={order.id}
                assignError={null}
                assigning={false}
                cancelOpen={false}
                changing={false}
                onAssign={() => undefined}
                onCancel={() => undefined}
                onNext={() => undefined}
                onRiderChange={() => undefined}
                onToggleCancel={() => undefined}
                people={[]}
                peopleError={null}
                riderId=""
                order={order}
              />
            ))}
          </OrderGroup>
        )}
      </section>
    </main>
  );
}

function OrderGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="kitchen-group">
      <h2>{title}</h2>
      <div className="kitchen-list">{children}</div>
    </div>
  );
}

function KitchenOrderCard({
  order,
  people,
  peopleError,
  riderId,
  changing,
  assigning,
  cancelOpen,
  assignError,
  onNext,
  onToggleCancel,
  onCancel,
  onRiderChange,
  onAssign,
}: {
  order: KitchenOrder;
  people: DeliveryPersonOption[];
  peopleError: string | null;
  riderId: string;
  changing: boolean;
  assigning: boolean;
  cancelOpen: boolean;
  assignError: string | null;
  onNext: (status: OrderStatus) => void;
  onToggleCancel: () => void;
  onCancel: () => void;
  onRiderChange: (deliveryPersonId: string) => void;
  onAssign: (deliveryPersonId: string) => void;
}) {
  const next = NEXT_STEP[order.status];
  const canCancel = CAN_CANCEL.has(order.status);
  const needsRider =
    order.status === 'READY' &&
    (!order.deliveryAssignment ||
      order.deliveryAssignment.status === 'CANCELLED');
  const busy = changing || assigning;

  return (
    <article className="kitchen-card">
      <div className="kitchen-card-top">
        <div>
          <span className="kitchen-kicker">{order.restaurant.name}</span>
          <h3>{order.orderNumber}</h3>
        </div>
        <span className={`order-status order-status-${order.status.toLowerCase()}`}>
          {orderStatusLabels[order.status]}
        </span>
      </div>

      <p className="kitchen-meta">
        {order.customerName} · {dateFormatter.format(new Date(order.createdAt))} · Rs{' '}
        {amountFormatter.format(Number(order.total))}
      </p>

      <ul className="kitchen-items">
        {order.items.map((item) => (
          <li key={item.id}>
            {item.quantity} × {item.menuItem.name}
          </li>
        ))}
      </ul>

      <p className="kitchen-address">
        <MapPin aria-hidden="true" size={16} />
        <span>{order.deliveryAddress}</span>
      </p>
      <p className="kitchen-address">
        <Phone aria-hidden="true" size={16} />
        <span>{order.contactPhone || 'No phone on this order'}</span>
      </p>
      {order.specialInstructions && (
        <p className="kitchen-note">Note: {order.specialInstructions}</p>
      )}

      {order.deliveryAssignment &&
        order.deliveryAssignment.status !== 'CANCELLED' && (
          <p className="kitchen-rider">
            <Bike aria-hidden="true" size={16} />
            <span>
              {order.deliveryAssignment.deliveryPersonName}
              {order.status === 'READY' && ' is assigned. Waiting for pickup.'}
              {order.status === 'OUT_FOR_DELIVERY' && ' has the order.'}
              {order.status === 'DELIVERED' && ' delivered this order.'}
            </span>
          </p>
        )}

      {next && (
        <div className="kitchen-actions">
          <button
            className="button button-green"
            disabled={busy}
            onClick={() => onNext(next.status)}
            type="button"
          >
            {changing ? 'Saving…' : next.label}
          </button>
          {canCancel && (
            <button
              className="button button-outline"
              disabled={busy}
              onClick={onToggleCancel}
              type="button"
            >
              Cancel order
            </button>
          )}
        </div>
      )}

      {!next && canCancel && (
        <div className="kitchen-actions">
          <button
            className="button button-outline"
            disabled={busy}
            onClick={onToggleCancel}
            type="button"
          >
            Cancel order
          </button>
        </div>
      )}

      {cancelOpen && (
        <div className="kitchen-confirm">
          <p>Cancel this order? The customer will see Cancelled, and it cannot be reopened.</p>
          <div className="kitchen-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={onToggleCancel}
              type="button"
            >
              Keep order
            </button>
            <button
              className="button kitchen-cancel"
              disabled={busy}
              onClick={onCancel}
              type="button"
            >
              {changing ? 'Cancelling…' : 'Confirm cancel'}
            </button>
          </div>
        </div>
      )}

      {needsRider && (
        <form
          className="kitchen-assign"
          onSubmit={(event) => {
            event.preventDefault();
            onAssign(riderId);
          }}
        >
          <label htmlFor={`rider-${order.id}`}>Delivery person</label>
          <div className="kitchen-assign-row">
            <select
              id={`rider-${order.id}`}
              disabled={busy || people.length === 0}
              onChange={(event) => onRiderChange(event.target.value)}
              value={riderId}
            >
              <option value="">Choose a rider</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.fullName} · {riderScoreLabel(person)}
                </option>
              ))}
            </select>
            <button
              className="button button-green"
              disabled={busy || people.length === 0}
              type="submit"
            >
              {assigning ? 'Assigning…' : 'Assign rider'}
            </button>
          </div>
          {people.length === 0 && !peopleError && (
            <p>No delivery person is available to assign yet.</p>
          )}
          {peopleError && <p role="alert">{peopleError}</p>}
        </form>
      )}

      {assignError && (
        <p className="kitchen-error" role="alert">
          {assignError}
        </p>
      )}
    </article>
  );
}

function isClosed(status: OrderStatus): boolean {
  return status === 'DELIVERED' || status === 'CANCELLED';
}
