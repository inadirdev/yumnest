import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { formatMoney } from '../cart/cartValidation';
import { useCartValidation } from '../cart/useCartValidation';
import { DataNotice } from '../components/DataNotice';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { getApiErrorMessage } from '../lib/apiError';
import { getDishImage } from '../lib/imageResolver';
import { isValidContactPhone } from '../lib/phone';
import { readRememberedTable } from './TableOrderPage';
import { getActiveOffers, validateOffer } from '../services/platformService';
import './platform.css';
import { createOrder } from '../services/orderService';
import type { PlacedOrder } from '../services/orderService';

export function CheckoutPage() {
  const { user } = useAuth();
  const { cart, clearCart, storageError } = useCart();
  const { query, validatedLines, subtotalCents, hasInvalidItems } =
    useCartValidation();
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactPhone, setContactPhone] = useState(() => {
    const savedPhone = user?.phone?.trim() ?? '';
    return isValidContactPhone(savedPhone) ? savedPhone : '';
  });
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const offersQuery = useQuery({
    queryKey: ['active-offers', cart.restaurantId],
    queryFn: () => getActiveOffers(cart.restaurantId ?? ''),
    enabled: Boolean(cart.restaurantId),
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [cartClearWarning, setCartClearWarning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !user) {
      return;
    }
    if (
      query.isError ||
      !query.isSuccess ||
      hasInvalidItems ||
      validatedLines.length === 0
    ) {
      setFormError('Please resolve the cart issues before placing your order.');
      return;
    }
    const restaurantId = cart.restaurantId;
    if (!restaurantId) {
      setFormError('Your cart has no restaurant. Return to the cart and try again.');
      return;
    }

    const trimmedAddress = deliveryAddress.trim();
    const trimmedPhone = contactPhone.trim();
    if (trimmedAddress.length === 0 || trimmedAddress.length > 1000) {
      setFormError('Enter a delivery address between 1 and 1000 characters.');
      return;
    }
    if (!isValidContactPhone(trimmedPhone)) {
      setFormError('Enter a valid contact phone number.');
      return;
    }
    if (specialInstructions.trim().length > 1000) {
      setFormError('Special instructions must be 1000 characters or fewer.');
      return;
    }
    const code = offerCode.trim().toUpperCase();
    if (code && !/^[A-Z0-9]{3,20}$/.test(code)) {
      setFormError('Offer code must be 3 to 20 letters or numbers.');
      return;
    }
    const table = readRememberedTable();
    const tableForCart =
      table && table.restaurantId === restaurantId ? table : null;

    submitting.current = true;
    setIsSubmitting(true);
    setFormError(null);
    try {
      if (code) {
        await validateOffer({
          restaurantId,
          code,
          subtotal: `${subtotalCents / 100n}.${(subtotalCents % 100n)
            .toString()
            .padStart(2, '0')}`,
        });
      }
      const order = await createOrder({
        restaurantId,
        items: validatedLines.map(({ line }) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          ...(line.customizations.length > 0
            ? { customizations: line.customizations }
            : {}),
        })),
        deliveryAddress: trimmedAddress,
        contactPhone: trimmedPhone,
        ...(specialInstructions.trim()
          ? { specialInstructions: specialInstructions.trim() }
          : {}),
        ...(code ? { offerCode: code } : {}),
        ...(tableForCart ? { tableToken: tableForCart.qrToken } : {}),
      });
      setCartClearWarning(!clearCart());
      setPlacedOrder(order);
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          'We could not place your order. Please review the details and try again.',
        ),
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  if (placedOrder) {
    return (
      <section className="checkout-page section-pad">
        <div className="checkout-success">
          <span className="checkout-success-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <span className="eyebrow">Order placed</span>
          <h1>We’ve received your order.</h1>
          <p>
            Your order from {placedOrder.restaurant.name} is confirmed for Cash
            on Delivery.
          </p>
          <div className="checkout-order-number">
            <span>Order number</span>
            <strong>{placedOrder.orderNumber}</strong>
          </div>
          <p className="checkout-success-total">
            Order total: {formatMoney(parseAmount(placedOrder.total))}
          </p>
          {(cartClearWarning || storageError) && (
            <DataNotice variant="error">
              The order was placed, but your saved cart could not be cleared
              from this browser.
            </DataNotice>
          )}
          <div className="checkout-success-actions">
            <Link className="button button-green" to={`/orders/${placedOrder.id}`}>
              Track this order
            </Link>
            <Link className="button button-outline" to="/restaurants">
              Browse more restaurants
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (cart.items.length === 0) {
    return (
      <section className="checkout-page section-pad">
        <div className="empty-state cart-empty-state">
          <h1>Your cart is empty.</h1>
          <p>Add a dish before heading to checkout.</p>
          <Link className="button button-green" to="/restaurants">
            Explore restaurants
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout-page section-pad">
      <div className="page-container">
        <Link className="text-link detail-back" to="/cart">
          <ArrowLeft size={16} />
          Back to cart
        </Link>
        <div className="cart-page-heading">
          <span className="eyebrow">Almost there</span>
          <h1>Checkout</h1>
          <p>Delivery from {cart.restaurantName}.</p>
        </div>

        {query.isLoading && (
          <div aria-busy="true" className="cart-loading">
            <span />
          </div>
        )}
        {query.isError && !query.isLoading && (
          <DataNotice onRetry={() => void query.refetch()} variant="error">
            We could not verify the current menu. Please retry before placing
            your order.
          </DataNotice>
        )}
        {query.isSuccess && hasInvalidItems && (
          <DataNotice variant="error">
            One or more cart items are no longer available or have changed.
            <Link to="/cart"> Review your cart.</Link>
          </DataNotice>
        )}

        {query.isSuccess && !hasInvalidItems && (
          <div className="checkout-layout">
            <form className="checkout-form" onSubmit={submitOrder}>
              <section className="checkout-form-section">
                <span className="eyebrow">Delivery details</span>
                <h2>Where should we bring it?</h2>
                <label className="auth-field">
                  <span>Delivery address</span>
                  <textarea
                    autoComplete="street-address"
                    maxLength={1000}
                    onChange={(event) => setDeliveryAddress(event.target.value)}
                    required
                    rows={3}
                    value={deliveryAddress}
                  />
                </label>
                <label className="auth-field">
                  <span>Contact phone</span>
                  <input
                    autoComplete="tel"
                    maxLength={32}
                    onChange={(event) => setContactPhone(event.target.value)}
                    required
                    type="tel"
                    value={contactPhone}
                  />
                </label>
                {(offersQuery.data?.length ?? 0) > 0 && (
                  <div className="checkout-offers" aria-label="Special offers">
                    {offersQuery.data?.map((offer) => {
                      const selected = offerCode.trim().toUpperCase() === offer.code;
                      const value = Number(offer.discountValue);
                      const shown = Number.isFinite(value)
                        ? value.toLocaleString('en-PK', { maximumFractionDigits: 0 })
                        : offer.discountValue;
                      const amount =
                        offer.discountType === 'PERCENTAGE' ? `${shown}% off` : `Rs ${shown} off`;
                      return (
                        <button
                          className={`checkout-offer${selected ? ' is-selected' : ''}`}
                          key={offer.id}
                          onClick={() => setOfferCode(selected ? '' : offer.code)}
                          type="button"
                        >
                          {offer.code} · {amount}
                        </button>
                      );
                    })}
                  </div>
                )}
                <label className="auth-field">
                  <span>Offer code <small>(optional)</small></span>
                  <input
                    maxLength={20}
                    onChange={(event) => setOfferCode(event.target.value.toUpperCase())}
                    placeholder="PASTA15"
                    value={offerCode}
                  />
                </label>
                <label className="auth-field">
                  <span>Special instructions <small>(optional)</small></span>
                  <textarea
                    maxLength={1000}
                    onChange={(event) =>
                      setSpecialInstructions(event.target.value)
                    }
                    rows={2}
                    value={specialInstructions}
                  />
                </label>
              </section>

              <section className="checkout-form-section">
                <span className="eyebrow">Payment</span>
                <h2>Cash on Delivery</h2>
                <p className="checkout-payment-note">
                  Pay the order total when your food is delivered. No online
                  payment is collected.
                </p>
                <div className="checkout-payment-option">
                  <span className="checkout-payment-radio" aria-hidden="true" />
                  <span>Cash on Delivery</span>
                  <strong>{formatMoney(subtotalCents)}</strong>
                </div>
              </section>

              {formError && (
                <p className="checkout-form-error" role="alert">
                  {formError}
                </p>
              )}
              <button
                className="button button-green checkout-submit"
                disabled={isSubmitting || hasInvalidItems}
                type="submit"
              >
                {isSubmitting
                  ? 'Placing your order…'
                  : `Place order · ${formatMoney(subtotalCents)}`}
              </button>
              {storageError && (
                <p className="cart-summary-warning" role="status">
                  {storageError}
                </p>
              )}
            </form>

            <aside aria-label="Order summary" className="cart-summary">
              <span className="eyebrow">Your order</span>
              <h2>{cart.restaurantName}</h2>
              <ul className="checkout-item-list">
                {validatedLines.map(({ line, item, customizationLabels, unitPriceCents }) => {
                  const name = item?.name ?? line.menuItemName;
                  return (
                    <li key={line.lineId}>
                      <ImageWithFallback
                        alt={name}
                        className="checkout-item-image"
                        src={getDishImage(
                          name,
                          item?.imageUrl ?? line.imageUrl,
                          item?.restaurant.name ?? line.restaurantName,
                        )}
                      />
                      <div>
                        <strong>{line.quantity} × {name}</strong>
                        {customizationLabels.map((label) => (
                          <small key={label}>{label}</small>
                        ))}
                      </div>
                      {unitPriceCents !== null && (
                        <strong>
                          {formatMoney(unitPriceCents * BigInt(line.quantity))}
                        </strong>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="summary-row">
                <span>Subtotal</span>
                <strong>{formatMoney(subtotalCents)}</strong>
              </div>
              <div className="summary-row">
                <span>Delivery</span>
                <strong>PKR 0.00</strong>
              </div>
              <div className="summary-row summary-total">
                <span>Total</span>
                <strong>{formatMoney(subtotalCents)}</strong>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}

function parseAmount(amount: string): bigint {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}
