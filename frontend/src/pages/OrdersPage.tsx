import { ArrowLeft, ArrowRight, CalendarDays, Clock3, PackageCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { DataNotice } from '../components/DataNotice';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyOrders } from '../services/orderService';
import type { CustomerOrder, OrderStatus } from '../services/orderService';
import './OrdersPage.css';

const statusLabels: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'On its way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const dateFormatter = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const amountFormatter = new Intl.NumberFormat('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function OrdersPage() {
  const { user } = useAuth();
  const ordersQuery = useQuery({
    queryKey: ['my-orders', user?.id],
    queryFn: getMyOrders,
    enabled: Boolean(user),
  });
  const orders = ordersQuery.data ?? [];
  const activeOrders = orders.filter((order) => !isClosedOrder(order));
  const pastOrders = orders.filter(isClosedOrder);

  return (
    <main className="orders-page">
      <header className="orders-hero">
        <div className="page-container orders-hero-inner">
          <Link className="orders-back-link" to="/account">
            <ArrowLeft aria-hidden="true" size={16} />
            Your account
          </Link>
          <span className="eyebrow">A little taste of the good times</span>
          <h1>Your order <em>story.</em></h1>
          <p>Every meal you’ve loved, all in one place.</p>
        </div>
      </header>

      <section aria-label="Order history" className="orders-content page-container">
        {ordersQuery.isLoading && <OrdersLoadingState />}

        {ordersQuery.isError && !ordersQuery.data && (
          <div className="orders-notice-wrap">
            <DataNotice
              onRetry={() => void ordersQuery.refetch()}
              variant="error"
            >
              {getApiErrorMessage(
                ordersQuery.error,
                'Your order history could not be loaded. Please try again.',
              )}
            </DataNotice>
          </div>
        )}

        {ordersQuery.isError && ordersQuery.data && (
          <div className="orders-notice-wrap">
            <DataNotice
              onRetry={() => void ordersQuery.refetch()}
              variant="error"
            >
              Your latest order history could not be refreshed. The orders
              already loaded are still shown below.
            </DataNotice>
          </div>
        )}

        {!ordersQuery.isLoading &&
          !ordersQuery.isError &&
          orders.length === 0 && <OrdersEmptyState />}

        {orders.length > 0 && (
          <div className="orders-groups">
            {activeOrders.length > 0 && (
              <OrderGroup
                description="Your latest meals, from preparation to delivery."
                orders={activeOrders}
                title="In progress"
              />
            )}
            {pastOrders.length > 0 && (
              <OrderGroup
                description="The meals that made it to your table."
                orders={pastOrders}
                title="Past orders"
              />
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function OrderGroup({
  description,
  orders,
  title,
}: {
  description: string;
  orders: CustomerOrder[];
  title: string;
}) {
  return (
    <section aria-label={title} className="order-group">
      <div className="order-group-heading">
        <div>
          <span className="eyebrow">Your Yumnest</span>
          <h2>{title}</h2>
        </div>
        <p>{description}</p>
      </div>
      <div className="order-grid">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    </section>
  );
}

function OrderCard({ order }: { order: CustomerOrder }) {
  const closed = isClosedOrder(order);
  const placedDate = new Date(order.createdAt);
  const dateLabel = Number.isNaN(placedDate.getTime())
    ? 'Date unavailable'
    : dateFormatter.format(placedDate);

  return (
    <article className={`order-card${closed ? ' order-card-closed' : ''}`}>
      <div className="order-card-topline">
        <div>
          <span className="order-number-label">Order number</span>
          <h3>#{order.orderNumber}</h3>
        </div>
        <span className={`order-status order-status-${order.status.toLowerCase()}`}>
          {statusLabels[order.status]}
        </span>
      </div>

      <div className="order-restaurant">
        <span className="order-restaurant-icon" aria-hidden="true">
          <PackageCheck size={19} />
        </span>
        <div>
          <span className="order-number-label">From</span>
          <h4>{order.restaurant.name}</h4>
        </div>
      </div>

      <div className="order-card-meta">
        <span>
          <CalendarDays aria-hidden="true" size={15} />
          {dateLabel}
        </span>
        {!closed && (
          <span className="order-current-label">
            <Clock3 aria-hidden="true" size={15} />
            Current order
          </span>
        )}
      </div>

      <div className="order-card-footer">
        <div>
          <span className="order-number-label">Order total</span>
          <strong>PKR {amountFormatter.format(Number(order.total))}</strong>
        </div>
        <Link
          aria-label={`View details for order ${order.orderNumber}`}
          className="order-details-link"
          to={`/orders/${order.id}`}
        >
          View details
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </article>
  );
}

function OrdersLoadingState() {
  return (
    <div aria-busy="true" aria-label="Loading orders" className="order-grid">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="order-skeleton" key={index}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

function OrdersEmptyState() {
  return (
    <div className="orders-empty-state">
      <span className="orders-empty-icon" aria-hidden="true">
        <PackageCheck size={25} />
      </span>
      <span className="eyebrow">A fresh start</span>
      <h2>No orders just yet.</h2>
      <p>Your next favorite meal is waiting to be discovered.</p>
      <Link className="button button-green" to="/restaurants">
        Browse restaurants
        <ArrowRight aria-hidden="true" size={17} />
      </Link>
    </div>
  );
}

function isClosedOrder(order: CustomerOrder): boolean {
  return order.status === 'DELIVERED' || order.status === 'CANCELLED';
}