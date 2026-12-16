import axios from 'axios';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock3,
  CookingPot,
  LoaderCircle,
  MapPin,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { clearCartForVerifiedPayment } from '../cart/paymentCartStorage';
import { DataNotice } from '../components/DataNotice';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { getApiErrorMessage } from '../lib/apiError';
import { getDishImage } from '../lib/imageResolver';
import { isUuid } from '../lib/uuid';
import {
  getOrderById,
  getOrderRiderRating,
  orderStatusLabels,
  rateRider,
  riderScoreLabel,
} from '../services/orderService';
import { createReview } from '../services/platformService';
import { getPaymentStatus } from '../services/paymentService';
import type {
  OrderStatus,
  OrderStatusHistoryEntry,
  SelectedOrderCustomization,
} from '../services/orderService';
import './OrderDetailsPage.css';

const statusSteps: Array<{
  status: Exclude<OrderStatus, 'CANCELLED'>;
  label: string;
  Icon: typeof ShoppingBag;
}> = [
  { status: 'PENDING', label: orderStatusLabels.PENDING, Icon: ShoppingBag },
  { status: 'CONFIRMED', label: orderStatusLabels.CONFIRMED, Icon: BadgeCheck },
  { status: 'PREPARING', label: orderStatusLabels.PREPARING, Icon: CookingPot },
  { status: 'READY', label: orderStatusLabels.READY, Icon: PackageCheck },
  {
    status: 'OUT_FOR_DELIVERY',
    label: orderStatusLabels.OUT_FOR_DELIVERY,
    Icon: Truck,
  },
  { status: 'DELIVERED', label: orderStatusLabels.DELIVERED, Icon: Check },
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
  const { removePurchasedItems } = useCart();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const idIsValid = isUuid(id);
  const orderQuery = useQuery({
    queryKey: ['order-details', user?.id, id],
    refetchInterval: (query) =>
      query.state.data?.paymentMethod === 'ONLINE_CARD' &&
      query.state.data.paymentStatus === 'PENDING'
        ? 5000
        : 2000,
    queryFn: () => getOrderById(id),
    enabled: Boolean(user && idIsValid),
  });
  const order = orderQuery.data;
  const shouldPollPayment = Boolean(
    user &&
      order?.paymentMethod === 'ONLINE_CARD' &&
      order.paymentStatus === 'PENDING' &&
      order.paymentId,
  );
  const canVerifyPayment = Boolean(
    user &&
      order?.paymentMethod === 'ONLINE_CARD' &&
      order.paymentStatus !== 'PAID' &&
      order.paymentId,
  );
  const paymentPollingStartedAt = useRef<number | null>(null);
  useEffect(() => {
    paymentPollingStartedAt.current = shouldPollPayment ? Date.now() : null;
  }, [id, order?.paymentId, shouldPollPayment, user?.id]);
  const paymentQuery = useQuery({
    queryKey: ['payment-status', order?.paymentId],
    queryFn: () => getPaymentStatus(order!.paymentId!),
    enabled: canVerifyPayment,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      paymentPollingStartedAt.current !== null &&
      Date.now() - paymentPollingStartedAt.current < 60_000 &&
      (!query.state.data || query.state.data.paymentStatus === 'PENDING')
        ? 5000
        : false,
  });
  const paymentStatus = paymentQuery.data?.paymentStatus ?? order?.paymentStatus;
  const unpaidOnlineOrder =
    order?.paymentMethod === 'ONLINE_CARD' && paymentStatus !== 'PAID';
  useEffect(() => {
    if (!order?.paymentId || paymentStatus !== 'PAID') return;
    clearCartForVerifiedPayment(order.paymentId, removePurchasedItems);
    if (paymentQuery.data?.paymentStatus === 'PAID') {
      void queryClient.invalidateQueries({
        queryKey: ['order-details', user?.id, id],
      });
    }
  }, [
    id,
    order?.paymentId,
    paymentQuery.data?.paymentStatus,
    paymentStatus,
    queryClient,
    removePurchasedItems,
    user?.id,
  ]);
  const statusHistory = order?.statusHistory ?? [];
  const errorStatus = getHttpStatus(orderQuery.error);
  const unavailable = !idIsValid || [400, 403, 404].includes(errorStatus ?? 0);
  const placedAt = order ? new Date(order.createdAt) : null;
  const placedAtLabel = placedAt && !Number.isNaN(placedAt.getTime())
    ? dateFormatter.format(placedAt)
    : 'Date unavailable';

  async function refreshPaymentStatus() {
    const result = await paymentQuery.refetch();
    await orderQuery.refetch();
    if (result.isError) {
      toast.error(
        getApiErrorMessage(result.error, 'Payment status could not be refreshed.'),
      );
    }
  }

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
            {unpaidOnlineOrder ? (
              <section
                aria-label="Online payment status"
                className={`order-payment-confirmation is-${(paymentStatus ?? 'PENDING').toLowerCase()}`}
              >
                {paymentStatus === 'PENDING' ? (
                  <LoaderCircle aria-hidden="true" className="is-spinning" size={24} />
                ) : (
                  <XCircle aria-hidden="true" size={24} />
                )}
                <div>
                  <span className="eyebrow">Safepay · secure card payment</span>
                  <h2>
                    {paymentStatus === 'PENDING'
                      ? 'Confirming your payment...'
                      : paymentStatus === 'FAILED'
                        ? 'Payment could not be verified'
                        : 'Payment needs attention'}
                  </h2>
                  <p>
                    {paymentStatus === 'PENDING'
                      ? 'We are checking your existing Safepay transaction. Your order timeline will appear after payment is confirmed.'
                      : 'We will not start another charge here. Refresh the transaction status or contact support if you believe payment was completed.'}
                  </p>
                  {paymentQuery.isError && (
                    <p className="order-payment-error" role="alert">
                      {getApiErrorMessage(
                        paymentQuery.error,
                        'Payment status could not be checked right now.',
                      )}
                    </p>
                  )}
                  <button
                    className="button button-outline"
                    disabled={paymentQuery.isFetching || !order.paymentId}
                    onClick={() => void refreshPaymentStatus()}
                    type="button"
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={paymentQuery.isFetching ? 'is-spinning' : undefined}
                      size={16}
                    />
                    {paymentQuery.isFetching
                      ? 'Checking status...'
                      : 'Refresh payment status'}
                  </button>
                </div>
              </section>
            ) : (
              <>
                <section aria-label="Current order status" className="order-progress-card">
                  <div className="order-progress-heading">
                    <div>
                      <span className="eyebrow">Order status</span>
                      <h2>{orderStatusLabels[order.status]}</h2>
                    </div>
                    <span
                      className={`order-details-status order-details-status-${order.status.toLowerCase()}`}
                    >
                      {orderStatusLabels[order.status]}
                    </span>
                  </div>

                  {order.status === 'CANCELLED' ? (
                    <div className="order-cancelled-state">
                      <XCircle aria-hidden="true" size={20} />
                      <p>This order was cancelled.</p>
                    </div>
                  ) : (
                    <>
                      {order.status === 'DELIVERED' && (
                        <div className="order-delivered-confirm" role="status">
                          <span className="order-delivered-mark" aria-hidden="true">
                            <Check size={22} />
                          </span>
                          <div>
                            <strong>Order delivered</strong>
                            <p>Your rider has confirmed this order reached you.</p>
                          </div>
                        </div>
                      )}
                      <StatusProgress status={order.status} />
                    </>
                  )}

                  {order.status === 'DELIVERED' && (
                    <>
                      <RiderRating orderId={order.id} />
                      <RestaurantReview
                        orderId={order.id}
                        restaurantId={order.restaurant.id}
                      />
                    </>
                  )}

                  <div className="order-details-actions">
                    <Link className="button button-outline" to="/restaurants">
                      Browse more restaurants
                    </Link>
                    <Link className="button button-green" to="/orders">
                      All your orders
                    </Link>
                  </div>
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
              </>
            )}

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
                        <ImageWithFallback
                          alt={item.menuItem.name}
                          className="order-item-image"
                          src={getDishImage(
                            item.menuItem.name,
                            item.menuItem.imageUrl,
                            order.restaurant.name,
                          )}
                        />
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
                    <div>
                      <dt>Payment method</dt>
                      <dd>
                        {order.paymentMethod === 'ONLINE_CARD'
                          ? 'Debit / Credit Card · Safepay'
                          : 'Cash on Delivery'}
                      </dd>
                    </div>
                    <div>
                      <dt>Payment status</dt>
                      <dd>
                        {order.paymentMethod === 'CASH_ON_DELIVERY'
                          ? 'Collect on delivery'
                          : (
                              <span
                                className={`order-payment-indicator is-${(paymentStatus ?? 'PENDING').toLowerCase()}`}
                              >
                                {paymentStatus === 'PENDING' ? (
                                  <LoaderCircle
                                    aria-hidden="true"
                                    className="is-spinning"
                                    size={15}
                                  />
                                ) : paymentStatus === 'PAID' ? (
                                  <BadgeCheck aria-hidden="true" size={15} />
                                ) : (
                                  <XCircle aria-hidden="true" size={15} />
                                )}
                                {paymentStatus === 'PAID'
                                  ? 'Payment received successfully'
                                  : paymentStatus === 'PENDING'
                                    ? 'Confirming your payment...'
                                    : paymentStatus ?? 'Awaiting verification'}
                              </span>
                            )}
                      </dd>
                    </div>
                    {order.paymentMethod === 'ONLINE_CARD' && order.amountPaid && (
                      <div>
                        <dt>Amount paid</dt>
                        <dd>PKR {formatAmount(order.amountPaid)}</dd>
                      </div>
                    )}
                    {order.paymentMethod === 'ONLINE_CARD' && order.transactionReference && (
                      <div>
                        <dt>Transaction reference</dt>
                        <dd>{order.transactionReference}</dd>
                      </div>
                    )}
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
  const delivered = status === 'DELIVERED';

  return (
    <ol aria-label="Order status progression" className="order-status-progress">
      {statusSteps.map(({ status: stepStatus, label, Icon }, index) => {
        const complete = index < currentIndex || (delivered && index === currentIndex);
        const current = index === currentIndex && !delivered;
        return (
          <li
            aria-current={current ? 'step' : undefined}
            className={`order-progress-step${complete ? ' is-complete' : ''}${current ? ' is-current' : ''}${delivered && index === currentIndex ? ' is-delivered' : ''}`}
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
              <strong>{orderStatusLabels[event.status]}</strong>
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

function RiderRating({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState(0);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const ratingQuery = useQuery({
    queryKey: ['rider-rating', user?.id, orderId],
    queryFn: () => getOrderRiderRating(orderId),
    enabled: Boolean(user),
  });
  const ratingMutation = useMutation({
    mutationFn: () =>
      rateRider(orderId, {
        rating: selected,
        comment: comment.trim() || undefined,
      }),
    onSuccess: async (result) => {
      setFormError(null);
      queryClient.setQueryData(['rider-rating', user?.id, orderId], result);
      toast.success('Thanks. Your rating is now part of this rider’s score.');
    },
    onError: (error) => {
      setFormError(getApiErrorMessage(error, 'The rating could not be saved.'));
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Number.isInteger(selected) || selected < 1 || selected > 5) {
      setFormError('Choose a rating from 1 to 5 stars.');
      return;
    }
    if (comment.trim().length > 500) {
      setFormError('Comment must be 500 characters or fewer.');
      return;
    }
    setFormError(null);
    ratingMutation.mutate();
  }

  const rating = ratingQuery.data;
  if (ratingQuery.isLoading) {
    return <p className="rider-rating-loading">Loading rider rating…</p>;
  }
  if (ratingQuery.isError || !rating) {
    return (
      <p className="rider-rating-error" role="alert">
        {getApiErrorMessage(ratingQuery.error, 'The rider rating could not be loaded.')}
      </p>
    );
  }
  if (!rating.rider) {
    return null;
  }

  return (
    <section aria-labelledby="rider-rating-title" className="rider-rating">
      <div>
        <span className="eyebrow">Your rider</span>
        <h2 id="rider-rating-title">{rating.rider.fullName}</h2>
        <p>{riderScoreLabel(rating.rider)}</p>
      </div>
      {rating.myRating ? (
        <div>
          <StarRow value={rating.myRating.rating} />
          <p className="rider-rating-saved">
            You rated this delivery {rating.myRating.rating} out of 5.
          </p>
          {rating.myRating.comment && <p>{rating.myRating.comment}</p>}
        </div>
      ) : rating.canRate ? (
        <form className="rider-rating-form" onSubmit={submit}>
          <fieldset
            aria-describedby={formError ? 'rider-rating-error' : undefined}
            aria-invalid={Boolean(formError)}
          >
            <legend>Rate this rider</legend>
            <div className="rider-star-choices">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                  aria-pressed={selected >= value}
                  key={value}
                  onClick={() => {
                    setSelected(value);
                    setFormError(null);
                  }}
                  type="button"
                >
                  <Star
                    aria-hidden="true"
                    fill={selected >= value ? 'currentColor' : 'none'}
                    size={22}
                  />
                </button>
              ))}
            </div>
          </fieldset>
          <label htmlFor="rider-rating-comment">
            Comment
            <textarea
              id="rider-rating-comment"
              maxLength={500}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Optional note about the delivery"
              rows={3}
              value={comment}
            />
          </label>
          {formError && (
            <p className="rider-rating-error" id="rider-rating-error" role="alert">
              {formError}
            </p>
          )}
          <button
            className="button button-green"
            disabled={ratingMutation.isPending || selected < 1}
            type="submit"
          >
            {ratingMutation.isPending ? 'Saving…' : 'Submit rating'}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function StarRow({ value }: { value: number }) {
  return (
    <p className="rider-star-row" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          aria-hidden="true"
          fill={star <= value ? 'currentColor' : 'none'}
          key={star}
          size={18}
        />
      ))}
    </p>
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

function RestaurantReview({
  orderId,
  restaurantId,
}: {
  orderId: string;
  restaurantId: string;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError('Choose a rating from 1 to 5 stars.');
      return;
    }
    if (comment.trim().length > 1000) {
      setError('Comment must be 1000 characters or fewer.');
      return;
    }
    setError(null);
    try {
      await createReview({
        restaurantId,
        orderId,
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      setMessage('Thank you. Your restaurant review is saved.');
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The review could not be saved.'));
    }
  }

  if (message) return <p>{message}</p>;
  return (
    <form className="platform-form" onSubmit={(event) => void submit(event)}>
      <span className="eyebrow">Restaurant review</span>
      <div>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            aria-pressed={rating === value}
            key={value}
            onClick={() => setRating(value)}
            type="button"
          >
            {value} star{value === 1 ? '' : 's'}
          </button>
        ))}
      </div>
      <textarea
        maxLength={1000}
        onChange={(event) => setComment(event.target.value)}
        placeholder="How was the food?"
        value={comment}
      />
      {error && <p className="platform-error">{error}</p>}
      <button className="button button-green" disabled={rating < 1} type="submit">
        Save review
      </button>
    </form>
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