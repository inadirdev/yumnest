import type { CartLine, CartState } from './cartTypes';

const CHECKOUT_IDEMPOTENCY_KEY = 'yumnest.checkout.idempotency.v1';
const ACTIVE_PAYMENT_KEY = 'yumnest.active-payment.v1';
const PAYMENT_CART_KEY_PREFIX = 'yumnest.payment-cart.v1:';

export function getCheckoutIdempotencyKey(): string {
  try {
    const stored = sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY);
    if (stored) return stored;
    const key = crypto.randomUUID();
    sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, key);
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

export function rememberPaymentCart(paymentId: string, cart: CartState): void {
  try {
    window.localStorage.setItem(ACTIVE_PAYMENT_KEY, paymentId);
    window.localStorage.setItem(
      paymentCartKey(paymentId),
      JSON.stringify(cart),
    );
    sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
  } catch {
    // Session storage is optional; the payment remains safe without it.
  }
}

export function transferPaymentCart(
  previousPaymentId: string,
  nextPaymentId: string,
): void {
  try {
    const snapshot = window.localStorage.getItem(paymentCartKey(previousPaymentId));
    if (snapshot && previousPaymentId !== nextPaymentId) {
      window.localStorage.setItem(paymentCartKey(nextPaymentId), snapshot);
      window.localStorage.removeItem(paymentCartKey(previousPaymentId));
    }
    window.localStorage.setItem(ACTIVE_PAYMENT_KEY, nextPaymentId);
  } catch {
    // A result-page retry remains available even when session storage is disabled.
  }
}

export function clearCartForVerifiedPayment(
  paymentId: string,
  removePurchasedItems: (
    items: Array<{ lineId: string; quantity: number }>,
  ) => boolean,
): boolean {
  try {
    const serialized = window.localStorage.getItem(paymentCartKey(paymentId));
    if (!serialized) return false;
    const snapshot = JSON.parse(serialized) as Partial<CartState>;
    if (!Array.isArray(snapshot.items)) return false;
    const purchasedItems = snapshot.items.filter(isCartLine);
    if (purchasedItems.length === 0) return false;
    const updated = removePurchasedItems(
      purchasedItems.map(({ lineId, quantity }) => ({ lineId, quantity })),
    );
    if (!updated) return false;
    window.localStorage.removeItem(paymentCartKey(paymentId));
    if (window.localStorage.getItem(ACTIVE_PAYMENT_KEY) === paymentId) {
      window.localStorage.removeItem(ACTIVE_PAYMENT_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function removePurchasedCartQuantities(
  cart: CartState,
  purchasedItems: Array<{ lineId: string; quantity: number }>,
): CartState {
  const purchasedQuantities = new Map<string, number>();
  for (const item of purchasedItems) {
    purchasedQuantities.set(
      item.lineId,
      (purchasedQuantities.get(item.lineId) ?? 0) + item.quantity,
    );
  }
  let changed = false;
  const nextItems = cart.items.flatMap((line) => {
    const purchasedQuantity = purchasedQuantities.get(line.lineId) ?? 0;
    if (purchasedQuantity <= 0) return [line];
    changed = true;
    const remainingQuantity = line.quantity - Math.min(line.quantity, purchasedQuantity);
    return remainingQuantity > 0
      ? [{ ...line, quantity: remainingQuantity }]
      : [];
  });
  return changed ? { ...cart, items: nextItems } : cart;
}

function paymentCartKey(paymentId: string): string {
  return `${PAYMENT_CART_KEY_PREFIX}${paymentId}`;
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) return false;
  const line = value as Partial<CartLine>;
  return (
    typeof line.lineId === 'string' &&
    line.lineId.length > 0 &&
    Number.isInteger(line.quantity) &&
    (line.quantity ?? 0) > 0
  );
}