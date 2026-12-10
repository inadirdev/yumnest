import axios from 'axios';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock3,
  CookingPot,
  MapPin,
  PackageCheck,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { DataNotice } from '../components/DataNotice';
import { getApiErrorMessage } from '../lib/apiError';
import { getOrderById } from '../services/orderService';
import type {
  OrderStatus,
  OrderStatusHistoryEntry,
  SelectedOrderCustomization,
} from '../services/orderService';
import './OrderDetailsPage.css';

const statusLabels: Record<OrderStatus, string> = {
  PENDING: 'Order placed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const statusSteps: Array<{
  status: Exclude<OrderStatus, 'CANCELLED'>;
  label: string;
  Icon: typeof ShoppingBag;
}> = [
  { status: 'PENDING', label: 'Placed', Icon: ShoppingBag },
  { status: 'CONFIRMED', label: 'Confirmed', Icon: BadgeCheck },
  { status: 'PREPARING', label: 'Preparing', Icon: CookingPot },
  { status: 'READY', label: 'Ready', Icon: PackageCheck },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for delivery', Icon: Truck },
  { status: 'DELIVERED', label: 'Delivered', Icon: Check },
];

const dateFormatter = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'long',
  timeStyle: 'short',
});

const amountFormatter = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function OrderDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const orderQuery = useQuery({
    queryKey: ['order-details', user?.id, id],
    queryFn: () => getOrderById(id),
    enabled: Boolean(user && id),
  });
  const order = orderQuery.data;
  const statusHistory = order?.statusHistory ?? [];
  const errorStatus = getHttpStatus(orderQuery.error);
  const unavailable = !id || [400, 403, 404].includes(errorStatus ?? 0);
  const placedAt = order ? new Date(order.createdAt) : null;
  const placedAtLabel = placedAt && !Number.isNaN(placedAt.getTime())
    ? dateFormatter.format(placedAt)
    : 'Date unavailable';

  return (
    <main className="order-details-page">
      <header className="order-details-hero">
        <div className="page-container order-details-hero-inner">
          <Link className="order-details-back" to="/orders">
            <ArrowLeft aria-hidden="true" size={16} />
            Back to orders
          </Link>
          <span className="eyebrow">A meal made memorable</span>
          <h1>Order <em>details.</em></h1>
          {order && (
            <p>
              #{order.orderNumber} <span aria-hidden="true">·</span>{' '}
              {order.restaurant.name}
            </p>
          )}
        </div>
      </header>

      <section
        aria-label="Order details"
        className="page-container order-details-content"
      >
        {orderQuery.isLoading && <OrderDetailsLoading />}

        {!orderQuery.isLoading && !order && unavailable && (
          <div className="order-details-message">
            <span className="order-details-message-icon" aria-hidden="true">
              <XCircle size={25} />
            </span>
            <span className="eyebrow">Order unavailable</span>
            <h2>We couldn’t find this order.</h2>
            <p>
              This order link may be invalid, or the order may not be available
              to your account.
            </p>
            <Link className="button button-green" to="/orders">
              <ArrowLeft aria-hidden="true" size={16} />
              Back to orders
            </Link>
          </div>
        )}

        {orderQuery.isError && !order && !unavailable && (
          <div className="order-details-message">
            <DataNotice
              onRetry={() => void orderQuery.refetch()}
              variant="error"
            >
              {getApiErrorMessage(
                orderQuery.error,
                'Order details could not be loaded. Please try again.',
              )}
            </DataNotice>
            <Link className="button button-green" to="/orders">
              <ArrowLeft aria-hidden="true" size={16} />
              Back to orders
            </Link>
          </div>
        )}

        {orderQuery.isError && order && (
          <div className="order-details-notice">
            <DataNotice
              onRetry={() => void orderQuery.refetch()}
              variant="error"
            >
              The latest order details could not be refreshed. The previously
              loaded details are still shown.
            </DataNotice>
          </div>
        )}

        {order && (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="order-details-body"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
          >
            <section aria-label="Current order status" className="order-progress-card">
              <div className="order-progress-heading">
                <div>
                  <span className="eyebrow">Order status</span>
                  <h2>{statusLabels[order.status]}</h2>
                </div>
                <span
                  className={`order-details-status order-details-status-${order.status.toLowerCase()}`}
                >
                  {statusLabels[order.status]}
                </span>
              </div>

              {order.status === 'CANCELLED' ? (
                <div className="order-cancelled-state">
                  <XCircle aria-hidden="true" size={20} />
                  <p>This order was cancelled.</p>
                </div>
              ) : (
                <StatusProgress status={order.status} />
              )}
            </section>

            <section
              aria-labelledby="order-history-title"
              className="order-details-card order-history-card"
            >
              <div className="order-details-card-heading">
                <div>
                  <span className="eyebrow">Recorded updates</span>
                  <h2 id="order-history-title">Status timeline</h2>
                </div>
              </div>
              {statusHistory.length > 0 ? (
                <StatusTimeline
                  currentStatus={order.status}
                  events={statusHistory}
                />
              ) : (
                <p className="order-history-empty">
                  No status updates have been recorded for this order yet.
                </p>
              )}
            </section>

            <div className="order-details-grid">
              <div className="order-details-main-column">
                <section aria-labelledby="ordered-items-title" className="order-details-card">
                  <div className="order-details-card-heading">
                    <div>
                      <span className="eyebrow">From {order.restaurant.name}</span>
                      <h2 id="ordered-items-title">Your order</h2>
                    </div>
                    <span className="order-date">
                      <Clock3 aria-hidden="true" size={15} />
                      {placedAtLabel}
                    </span>
                  </div>

                  <div className="order-line-items">
                    {order.items.map((item) => (
                      <article className="order-line-item" key={item.id}>
                        <div className="order-item-copy">
                          <div className="order-item-title-row">
                            <h3>{item.menuItem.name}</h3>
                            <span className="order-item-quantity">× {item.quantity}</span>
                          </div>
                          <CustomizationList
                            customizations={item.selectedCustomizations.groups ?? []}
                          />
                          <span className="order-item-unit-price">
                            PKR {formatAmount(item.unitPrice)} each
                          </span>
                        </div>
                        <strong className="order-item-total">
                          PKR {formatAmount(item.subtotal)}
                        </strong>
                      </article>
                    ))}
                  </div>

                  <dl className="order-totals">
                    <div>
                      <dt>Subtotal</dt>
                      <dd>PKR {formatAmount(order.subtotal)}</dd>
                    </div>
                    <div>
                      <dt>Delivery fee</dt>
                      <dd>PKR {formatAmount(order.deliveryFee)}</dd>
                    </div>
                    <div>
                      <dt>Discount</dt>
                      <dd>− PKR {formatAmount(order.discount)}</dd>
                    </div>
                    <div className="order-grand-total">
                      <dt>Order total</dt>
                      <dd>PKR {formatAmount(order.total)}</dd>
                    </div>
                  </dl>
                </section>
              </div>

              <aside className="order-details-side-column">
                <section aria-labelledby="delivery-details-title" className="order-details-card delivery-details-card">
                  <div className="order-details-card-heading">
                    <div>
                      <span className="eyebrow">For this order</span>
                      <h2 id="delivery-details-title">Delivery details</h2>
                    </div>
                    <span className="order-detail-icon" aria-hidden="true">
                      <MapPin size={19} />
                    </span>
                  </div>
                  <div className="order-delivery-address">
                    <span>Delivery address</span>
                    <p>{order.deliveryAddress}</p>
                  </div>
                  {order.specialInstructions && (
                    <div className="order-special-instructions">
                      <span>Special instructions</span>
                      <p>{order.specialInstructions}</p>
                    </div>
                  )}
                  <div className="order-restaurant-summary">
                    <span>Restaurant</span>
                    <strong>{order.restaurant.name}</strong>
                    <p>{order.restaurant.cuisine} · {order.restaurant.city}</p>
                  </div>
                </section>
              </aside>
            </div>
          </motion.div>
        )}
      </section>
    </main>
  );
}

function StatusProgress({ status }: { status: Exclude<OrderStatus, 'CANCELLED'> }) {
  const currentIndex = statusSteps.findIndex((step) => step.status === status);

  return (
    <ol aria-label="Order status progression" className="order-status-progress">
      {statusSteps.map(({ status: stepStatus, label, Icon }, index) => {
        const complete = index < currentIndex;
        const current = index === currentIndex;
        return (
          <li
            aria-current={current ? 'step' : undefined}
            className={`order-progress-step${complete ? ' is-complete' : ''}${current ? ' is-current' : ''}`}
            key={stepStatus}
          >
            <span className="order-progress-marker">
              {complete ? <Check aria-hidden="true" size={17} /> : <Icon aria-hidden="true" size={17} />}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function StatusTimeline({
  currentStatus,
  events,
}: {
  currentStatus: OrderStatus;
  events: OrderStatusHistoryEntry[];
}) {
  const currentEventIndex = events.reduce(
    (lastIndex, event, index) =>
      event.status === currentStatus ? index : lastIndex,
    -1,
  );
  const cancelledEventIndex = currentStatus === 'CANCELLED'
    ? events.reduce(
      (lastIndex, event, index) =>
        event.status === 'CANCELLED' ? index : lastIndex,
      -1,
    )
    : -1;

  return (
    <ol aria-label="Chronological order status history" className="order-history-timeline">
      {events.map((event, index) => {
        const isCurrent = index === currentEventIndex;
        const afterCancellation = cancelledEventIndex >= 0 && index > cancelledEventIndex;
        const isComplete = !isCurrent && !afterCancellation && (
          currentEventIndex < 0 || index < currentEventIndex
        );
        const changedAt = parseOrderTimestamp(event.changedAt);

        return (
          <li
            aria-current={isCurrent ? 'step' : undefined}
            className={`order-history-event${isComplete ? ' is-complete' : ''}${isCurrent ? ' is-current' : ''}${afterCancellation ? ' is-after-cancellation' : ''}`}
            key={`${event.status}-${event.changedAt}-${index}`}
          >
            <span aria-hidden="true" className="order-history-marker" />
            <div className="order-history-event-content">
              <strong>{statusLabels[event.status]}</strong>
              {changedAt && (
                <time dateTime={changedAt.toISOString()}>
                  {dateFormatter.format(changedAt)}
                </time>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function CustomizationList({
  customizations,
}: {
  customizations: SelectedOrderCustomization[];
}) {
  if (customizations.length === 0) {
    return null;
  }

  return (
    <ul className="order-customizations">
      {customizations.map((group) => (
        <li key={group.groupId}>
          <span>{group.groupName}:</span>{' '}
          {group.options.map((option) => option.name).join(', ')}
        </li>
      ))}
    </ul>
  );
}

function OrderDetailsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading order details" className="order-details-skeleton">
      <span />
      <span />
      <span />
    </div>
  );
}

function formatAmount(amount: string): string {
  const numericAmount = Number(amount);
  return Number.isFinite(numericAmount) ? amountFormatter.format(numericAmount) : '—';
}

function parseOrderTimestamp(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getHttpStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}