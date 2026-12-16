import { ArrowLeft, ArrowRight, Minus, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataNotice } from '../components/DataNotice';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useCart } from '../cart/useCart';
import { formatMoney } from '../cart/cartValidation';
import { useCartValidation } from '../cart/useCartValidation';
import { getDishImage } from '../lib/imageResolver';

export function CartPage() {
  const { cart, storageError, updateQuantity, removeItem } = useCart();
  const { query, validatedLines, subtotalCents, hasInvalidItems } =
    useCartValidation();

  return (
    <section className="cart-page section-pad">
      <div className="page-container">
        <Link className="text-link detail-back" to="/restaurants">
          <ArrowLeft size={16} />
          Continue exploring
        </Link>
        <div className="cart-page-heading">
          <span className="eyebrow">Your order</span>
          <h1>Your cart</h1>
          {cart.restaurantName && (
            <p>Everything in this cart is from {cart.restaurantName}.</p>
          )}
        </div>

        {storageError && (
          <DataNotice variant="error">{storageError}</DataNotice>
        )}

        {cart.items.length === 0 && (
          <div className="empty-state cart-empty-state">
            <h2>Your cart is waiting for something lovely.</h2>
            <p>Add a dish from a restaurant to get started.</p>
            <Link className="button button-green" to="/restaurants">
              Explore restaurants
            </Link>
          </div>
        )}

        {cart.items.length > 0 && query.isLoading && (
          <div aria-busy="true" className="cart-loading">
            <span />
            <span />
          </div>
        )}

        {cart.items.length > 0 && query.isError && !query.isLoading && (
          <DataNotice onRetry={() => void query.refetch()} variant="error">
            We could not verify your cart against the live menu. Please try
            again before checkout.
          </DataNotice>
        )}

        {query.isSuccess && cart.items.length > 0 && (
          <div className="cart-layout">
            <div className="cart-lines">
              {validatedLines.map((validated) => {
                const { line, item, error, unitPriceCents } = validated;
                const image = getDishImage(
                  item?.name ?? line.menuItemName,
                  item?.imageUrl ?? line.imageUrl,
                  item?.restaurant.name ?? line.restaurantName,
                );
                const unavailable = error !== null;
                return (
                  <article
                    className={`cart-line${unavailable ? ' cart-line-invalid' : ''}`}
                    key={line.lineId}
                  >
                    <ImageWithFallback
                      alt={item?.name ?? line.menuItemName}
                      className="cart-line-image"
                      src={image}
                    />
                    <div className="cart-line-copy">
                      <span className="eyebrow">
                        {item?.category.name ?? 'Menu item'}
                      </span>
                      <h2>{item?.name ?? line.menuItemName}</h2>
                      {validated.customizationLabels.length > 0 && (
                        <ul className="cart-customization-summary">
                          {validated.customizationLabels.map((label) => (
                            <li key={label}>{label}</li>
                          ))}
                        </ul>
                      )}
                      {error && (
                        <p className="cart-line-error" role="status">
                          {error}
                        </p>
                      )}
                      {!error && unitPriceCents !== null && (
                        <strong className="cart-line-price">
                          {formatMoney(unitPriceCents)} each
                        </strong>
                      )}
                    </div>
                    <div className="cart-line-controls">
                      <div
                        aria-label={`Quantity for ${item?.name ?? line.menuItemName}`}
                        className="quantity-control"
                      >
                        <button
                          aria-label="Decrease quantity"
                          disabled={line.quantity <= 1}
                          onClick={() =>
                            updateQuantity(line.lineId, line.quantity - 1)
                          }
                          type="button"
                        >
                          <Minus size={14} />
                        </button>
                        <span>{line.quantity}</span>
                        <button
                          aria-label="Increase quantity"
                          disabled={line.quantity >= 99}
                          onClick={() =>
                            updateQuantity(line.lineId, line.quantity + 1)
                          }
                          type="button"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      {unitPriceCents !== null && (
                        <strong className="cart-line-total">
                          {formatMoney(unitPriceCents * BigInt(line.quantity))}
                        </strong>
                      )}
                      <button
                        aria-label={`Remove ${item?.name ?? line.menuItemName}`}
                        className="cart-remove-button"
                        onClick={() => removeItem(line.lineId)}
                        type="button"
                      >
                        <Trash2 size={15} />
                        Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside aria-label="Order summary" className="cart-summary">
              <span className="eyebrow">Order summary</span>
              <h2>At a glance</h2>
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
              {hasInvalidItems && (
                <p className="cart-summary-warning" role="status">
                  Remove or update unavailable items before checkout.
                </p>
              )}
              {storageError && (
                <p className="cart-summary-warning" role="status">
                  Cart changes may not persist until browser storage is
                  available.
                </p>
              )}
              {hasInvalidItems ? (
                <button
                  className="button button-green cart-checkout-button button-disabled"
                  disabled
                  type="button"
                >
                  Resolve cart issues
                </button>
              ) : (
                <Link
                  className="button button-green cart-checkout-button"
                  to="/checkout"
                >
                  Continue to checkout
                  <ArrowRight size={17} />
                </Link>
              )}
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
