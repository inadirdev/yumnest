import axios from 'axios';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, PackageCheck, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { clearCartForVerifiedPayment } from '../cart/paymentCartStorage';
import { DataNotice } from '../components/DataNotice';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyOrders, normalizeOrderNumber, orderStatusLabels, trackOrder } from '../services/orderService';
import type { CustomerOrder } from '../services/orderService';
import './OrdersPage.css';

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
  const { removePurchasedItems } = useCart();
  const ordersQuery = useQuery({
    queryKey: ['my-orders', user?.id],
    queryFn: getMyOrders,
    enabled: Boolean(user),
  });
  const orders = ordersQuery.data ?? [];
  useEffect(() => {
    for (const order of ordersQuery.data ?? []) {
      if (order.paymentStatus === 'PAID' && order.paymentId) {
        clearCartForVerifiedPayment(order.paymentId, removePurchasedItems);
      }
    }
  }, [ordersQuery.data, removePurchasedItems]);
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
        <TrackOrderForm />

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

function TrackOrderForm() {
  const navigate = useNavigate();
  const [orderNumber, setOrderNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeOrderNumber(orderNumber);
    if (!normalized) {
      setError('Enter the order ID from your confirmation. It starts with ORD-.');
      return;
    }

    setIsTracking(true);
    setError(null);
    try {
      const order = await trackOrder(normalized);
      navigate(`/orders/${order.id}`);
    } catch (trackError) {
      const missing =
        axios.isAxiosError(trackError) && trackError.response?.status === 404;
      setError(
        missing
          ? 'We could not find that order on your account.'
          : getApiErrorMessage(
              trackError,
              'We could not find that order on your account.',
            ),
      );
    } finally {
      setIsTracking(false);
    }
  }

  return (
    <form className="order-track-form" onSubmit={(event) => void submit(event)}>
      <div>
        <span className="eyebrow">Track an order</span>
        <h2>Look up an order ID</h2>
        <p>Paste the order ID from your confirmation to see its current status.</p>
      </div>
      <label className="order-track-field">
        <span>Order ID</span>
        <input
          aria-describedby={error ? 'order-track-error' : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          maxLength={41}
          onChange={(event) => setOrderNumber(event.target.value)}
          placeholder="ORD-…"
          value={orderNumber}
        />
      </label>
      <button className="button button-green" disabled={isTracking} type="submit">
        <Search aria-hidden="true" size={16} />
        {isTracking ? 'Looking up…' : 'Track order'}
      </button>
      {error && (
        <p className="order-track-error" id="order-track-error" role="alert">
          {error}
        </p>
      )}
    </form>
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
          {order.status === 'DELIVERED' && <Check aria-hidden="true" size={13} />}
          {orderStatusLabels[order.status]}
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
          aria-label={`Track order ${order.orderNumber}, currently ${orderStatusLabels[order.status]}`}
          className="order-details-link"
          to={`/orders/${order.id}`}
        >
          Track status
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
      <p>
        Place an order and it will show here with its status. You can also
        track it anytime with the order ID from your confirmation.
      </p>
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