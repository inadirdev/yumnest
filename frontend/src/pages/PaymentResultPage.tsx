import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCart } from '../cart/useCart';
import { clearCartForVerifiedPayment, transferPaymentCart } from '../cart/paymentCartStorage';
import { getApiErrorMessage } from '../lib/apiError';
import {
  getPaymentStatus,
  retryPayment,
} from '../services/paymentService';
import './platform.css';

const PAYMENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { removePurchasedItems } = useCart();
  const clearedPaymentId = useRef('');
  const [timedOutFor, setTimedOutFor] = useState<string | null>(null);
  const paymentId = searchParams.get('paymentId') ?? '';
  const validPaymentId = PAYMENT_ID_PATTERN.test(paymentId);
  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOutFor(paymentId), 60_000);
    return () => window.clearTimeout(timer);
  }, [paymentId]);
  const paymentQuery = useQuery({
    queryKey: ['payment-status', paymentId],
    queryFn: () => getPaymentStatus(paymentId),
    enabled: validPaymentId,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      query.state.data?.paymentStatus === 'PENDING' &&
      timedOutFor !== paymentId
        ? 2500
        : false,
  });
  const retryMutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      retryPayment(paymentId, idempotencyKey),
    onSuccess: async (payment) => {
      transferPaymentCart(paymentId, payment.id);
      if (payment.checkoutUrl) {
        window.location.assign(payment.checkoutUrl);
        return;
      }
      navigate(`/payment-result?paymentId=${encodeURIComponent(payment.id)}`);
    },
  });

  const payment = paymentQuery.data;
  const timedOut = timedOutFor === paymentId;
  const success = payment?.paymentStatus === 'PAID';
  const pending = payment?.paymentStatus === 'PENDING';
  const cancelled = payment?.paymentStatus === 'CANCELLED';
  const refunded = payment?.paymentStatus === 'REFUNDED';
  useEffect(() => {
    if (
      success &&
      payment &&
      clearedPaymentId.current !== payment.id &&
      clearCartForVerifiedPayment(payment.id, removePurchasedItems)
    ) {
      clearedPaymentId.current = payment.id;
    }
  }, [payment, removePurchasedItems, success]);
  const heading = success
    ? 'Payment confirmed'
    : pending
      ? 'Payment verification in progress'
      : cancelled
        ? 'Payment cancelled'
        : refunded
          ? 'Payment refunded'
          : 'Payment could not be completed';

  return (
    <section className="checkout-page section-pad">
      <div className={`checkout-success payment-result${success ? ' is-paid' : ''}`}>
        <span
          className={`checkout-success-icon payment-result-icon${success ? ' is-paid' : pending ? ' is-pending' : ' is-error'}`}
          aria-hidden="true"
        >
          {success ? (
            <CheckCircle2 size={28} />
          ) : pending ? (
            <Clock3 size={28} />
          ) : (
            <AlertCircle size={28} />
          )}
        </span>
        <span className="eyebrow">Safepay · secure card payment</span>
        <h1>{validPaymentId ? heading : 'Payment result unavailable'}</h1>

        {!validPaymentId && (
          <p>We could not identify the payment. Return to checkout to try again.</p>
        )}
        {paymentQuery.isLoading && (
          <p role="status">Checking the verified payment status with Safepay…</p>
        )}
        {paymentQuery.isError && !payment && (
          <p role="alert">
            {getApiErrorMessage(
              paymentQuery.error,
              'Payment status could not be loaded. Please refresh to try again.',
            )}
          </p>
        )}
        {pending && (
          <p role="status">
            We are checking the payment directly with Safepay. This page will
            update automatically while verification is active. You may continue
            the same secure session if a card attempt needs another try.
          </p>
        )}
        {success && <p>Your card payment was verified successfully.</p>}
        {cancelled && <p>You cancelled the hosted checkout. No success is assumed from the return link.</p>}
        {refunded && <p>Safepay has confirmed that this payment was refunded.</p>}
        {payment &&
          !success &&
          !pending &&
          !cancelled &&
          !refunded && (
            <p>
              Safepay did not confirm a successful payment. You can safely retry
              or return to checkout.
            </p>
          )}

        {payment && (
          <div className="payment-result-details">
            <div>
              <span>Order number</span>
              <strong>{payment.orderNumber}</strong>
            </div>
            <div>
              <span>{success || payment.paidAt ? 'Amount paid' : 'Order amount'}</span>
              <strong>
                {formatPaymentAmount(payment.amount)}
              </strong>
            </div>
            <div>
              <span>Payment method</span>
              <strong>Debit / Credit Card · Safepay</strong>
            </div>
            <div>
              <span>Payment status</span>
              <strong>{payment.paymentStatus}</strong>
            </div>
            {success && payment.gatewayReference && (
              <div>
                <span>Transaction reference</span>
                <strong>{payment.gatewayReference}</strong>
              </div>
            )}
          </div>
        )}

        {pending && timedOut && (
          <p className="payment-result-timeout" role="status">
            Verification is taking longer than usual. Refresh the status before
            attempting another payment.
          </p>
        )}
        {retryMutation.isError && (
          <p className="checkout-form-error" role="alert">
            {getApiErrorMessage(retryMutation.error, 'The retry could not be started.')}
          </p>
        )}
        {retryMutation.isPending && (
          <p role="status">Opening a new secure payment attempt…</p>
        )}

        <div className="checkout-success-actions">
          {success && payment && (
            <Link className="button button-green" to={`/orders/${payment.orderId}`}>
              Track this order
            </Link>
          )}
          {(payment?.paymentStatus === 'FAILED' ||
            payment?.paymentStatus === 'EXPIRED' ||
            payment?.paymentStatus === 'CANCELLED') && (
            <button
              className="button button-green"
              disabled={retryMutation.isPending}
              onClick={() => retryMutation.mutate(crypto.randomUUID())}
              type="button"
            >
              <RefreshCw size={16} /> Retry payment
            </button>
          )}
          {(cancelled ||
            !payment ||
            payment.paymentStatus === 'FAILED' ||
            payment.paymentStatus === 'EXPIRED') && (
            <Link className="button button-green" to="/checkout">
              Return to checkout
            </Link>
          )}
          {pending && (
            <>
              {timedOut && payment && !payment.gatewayReference && (
                <button
                  className="button button-green"
                  disabled={retryMutation.isPending}
                  onClick={() => retryMutation.mutate(crypto.randomUUID())}
                  type="button"
                >
                  <RefreshCw size={15} /> Retry secure session setup
                </button>
              )}
              {payment?.gatewayReference && (
                <button
                  className="button button-green"
                  disabled={retryMutation.isPending}
                  onClick={() => retryMutation.mutate(crypto.randomUUID())}
                  type="button"
                >
                  <RefreshCw size={15} /> Continue secure checkout
                </button>
              )}
              <button
                className="button button-outline"
                disabled={paymentQuery.isFetching}
                onClick={() => void paymentQuery.refetch()}
                type="button"
              >
                <RefreshCw size={15} /> Refresh status
              </button>
            </>
          )}
          <Link className="button button-outline" to="/restaurants">
            Continue browsing
          </Link>
        </div>
        <p className="payment-result-security">
          <ShieldCheck aria-hidden="true" size={15} />
          Payment status is confirmed by Yumnest’s secure backend, not by this
          page’s URL.
        </p>
      </div>
    </section>
  );
}

function formatPaymentAmount(amount: string): string {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return 'PKR —';
  const [whole, fraction = ''] = amount.split('.');
  return `PKR ${BigInt(whole).toLocaleString('en-PK')}.${fraction.padEnd(2, '0')}`;
}