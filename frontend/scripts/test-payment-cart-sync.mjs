import assert from 'node:assert/strict';
import * as paymentCartStorage from '../src/cart/paymentCartStorage.ts';

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

const localStorage = new MemoryStorage();
globalThis.window = { localStorage };
globalThis.sessionStorage = new MemoryStorage();

const purchasedCart = {
  restaurantId: 'restaurant-1',
  restaurantName: 'Restaurant',
  items: [
    { lineId: 'purchased-line', quantity: 2 },
    { lineId: 'fully-purchased-line', quantity: 1 },
  ],
};
paymentCartStorage.rememberPaymentCart('payment-1', purchasedCart);
assert.equal(
  localStorage.getItem('yumnest.payment-cart.v1:payment-1'),
  JSON.stringify(purchasedCart),
  'checkout cart snapshot is saved in durable local storage',
);

const currentCart = {
  ...purchasedCart,
  items: [
    { lineId: 'purchased-line', quantity: 4 },
    { lineId: 'fully-purchased-line', quantity: 1 },
    { lineId: 'added-after-checkout', quantity: 1 },
  ],
};
const afterPurchase = paymentCartStorage.removePurchasedCartQuantities(
  currentCart,
  purchasedCart.items,
);
assert.deepEqual(
  afterPurchase.items.map(({ lineId, quantity }) => ({ lineId, quantity })),
  [
    { lineId: 'purchased-line', quantity: 2 },
    { lineId: 'added-after-checkout', quantity: 1 },
  ],
  'only purchased quantities are removed; later additions remain',
);

let liveCart = currentCart;
assert.equal(
  paymentCartStorage.clearCartForVerifiedPayment('payment-1', (items) => {
    liveCart = paymentCartStorage.removePurchasedCartQuantities(liveCart, items);
    return true;
  }),
  true,
  'verified payment consumes its stored cart snapshot',
);
assert.deepEqual(liveCart.items, afterPurchase.items);
assert.equal(localStorage.getItem('yumnest.payment-cart.v1:payment-1'), null);

paymentCartStorage.rememberPaymentCart('payment-2', purchasedCart);
assert.equal(
  paymentCartStorage.clearCartForVerifiedPayment('payment-2', () => false),
  false,
  'a failed cart persistence does not consume the recovery snapshot',
);
assert.notEqual(localStorage.getItem('yumnest.payment-cart.v1:payment-2'), null);

console.log('Payment cart synchronization checks passed.');