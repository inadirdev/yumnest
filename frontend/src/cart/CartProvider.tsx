import { useState } from 'react';
import type { PropsWithChildren } from 'react';
import type { CustomizationSelection, MenuItem } from '../types/catalog';
import { EMPTY_CART, getCartLineId } from './cartTypes';
import type {
  AddItemResult,
  CartLine,
  CartState,
  PendingReplacement,
} from './cartTypes';
import { CartContext } from './cartContext';
import { removePurchasedCartQuantities } from './paymentCartStorage';

const CART_STORAGE_KEY = 'yumnest-cart';

export function CartProvider({ children }: PropsWithChildren) {
  const [initial] = useState(loadCart);
  const [cart, setCart] = useState(initial.cart);
  const [storageError, setStorageError] = useState(initial.error);
  const [pendingReplacement, setPendingReplacement] =
    useState<PendingReplacement | null>(null);

  function persist(nextCart: CartState): boolean {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
    } catch {
      setStorageError(
        'Your cart could not be saved in this browser. Check storage permissions and try again.',
      );
      return false;
    }

    setCart(nextCart);
    setStorageError(null);
    return true;
  }

  function addItem(
    item: MenuItem,
    customizations: CustomizationSelection[] = [],
  ): AddItemResult {
    if (!item.isAvailable) {
      return 'unavailable';
    }

    if (cart.items.length > 0 && cart.restaurantId !== item.restaurantId) {
      setPendingReplacement({ item, customizations });
      return 'confirmation-required';
    }

    const lineId = getCartLineId(item.id, customizations);
    const existing = cart.items.find((line) => line.lineId === lineId);
    if (existing?.quantity === 99) {
      return 'quantity-limit';
    }
    if (!existing && cart.items.length >= 50) {
      return 'item-limit';
    }

    const line: CartLine = {
      lineId,
      menuItemId: item.id,
      menuItemName: item.name,
      imageUrl: item.imageUrl,
      restaurantId: item.restaurantId,
      restaurantName: item.restaurant.name,
      quantity: existing ? existing.quantity + 1 : 1,
      customizations: customizations.map((selection) => ({
        groupId: selection.groupId,
        optionIds: [...selection.optionIds],
      })),
    };
    const nextItems = existing
      ? cart.items.map((current) =>
          current.lineId === lineId ? line : current,
        )
      : [...cart.items, line];

    return persist({
      restaurantId: item.restaurantId,
      restaurantName: item.restaurant.name,
      items: nextItems,
    })
      ? 'added'
      : 'storage-error';
  }

  function confirmReplacement() {
    if (!pendingReplacement) {
      return;
    }

    const result = addItemToEmptyCart(
      pendingReplacement.item,
      pendingReplacement.customizations,
    );
    if (result === 'added') {
      setPendingReplacement(null);
    }
  }

  function addItemToEmptyCart(
    item: MenuItem,
    customizations: CustomizationSelection[],
  ): AddItemResult {
    const lineId = getCartLineId(item.id, customizations);
    return persist({
      restaurantId: item.restaurantId,
      restaurantName: item.restaurant.name,
      items: [
        {
          lineId,
          menuItemId: item.id,
          menuItemName: item.name,
          imageUrl: item.imageUrl,
          restaurantId: item.restaurantId,
          restaurantName: item.restaurant.name,
          quantity: 1,
          customizations,
        },
      ],
    })
      ? 'added'
      : 'storage-error';
  }

  function updateQuantity(lineId: string, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return;
    }
    const nextItems = cart.items.map((line) =>
      line.lineId === lineId ? { ...line, quantity } : line,
    );
    persist({ ...cart, items: nextItems });
  }

  function removeItem(lineId: string) {
    const nextItems = cart.items.filter((line) => line.lineId !== lineId);
    persist(
      nextItems.length === 0
        ? EMPTY_CART
        : { ...cart, items: nextItems },
    );
  }

  function removePurchasedItems(
    purchasedItems: Array<{ lineId: string; quantity: number }>,
  ): boolean {
    const nextCart = removePurchasedCartQuantities(cart, purchasedItems);
    if (nextCart === cart) return true;
    return persist(nextCart.items.length === 0 ? EMPTY_CART : nextCart);
  }

  function clearCart(): boolean {
    let cleared = true;
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      setStorageError(null);
    } catch {
      cleared = false;
      setStorageError(
        'Your order was placed, but the saved cart could not be cleared from this browser.',
      );
    }
    setCart(EMPTY_CART);
    return cleared;
  }

  const value = {
    cart,
    itemCount: cart.items.reduce((total, item) => total + item.quantity, 0),
    storageError,
    pendingReplacement,
    addItem,
    confirmReplacement,
    cancelReplacement: () => setPendingReplacement(null),
    updateQuantity,
    removeItem,
    removePurchasedItems,
    clearCart,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
      {pendingReplacement && (
        <div className="cart-dialog-backdrop">
          <section
            aria-labelledby="cart-replacement-title"
            aria-modal="true"
            className="cart-dialog"
            role="dialog"
          >
            <span className="eyebrow">One kitchen at a time</span>
            <h2 id="cart-replacement-title">Replace your current cart?</h2>
            <p>
              Your cart has items from {cart.restaurantName}. Replacing it will
              start a new cart with {pendingReplacement.item.restaurant.name}.
            </p>
            <div className="cart-dialog-actions">
              <button
                className="button button-outline"
                onClick={() => setPendingReplacement(null)}
                type="button"
              >
                Keep current cart
              </button>
              <button
                className="button button-green"
                onClick={confirmReplacement}
                type="button"
              >
                Replace cart
              </button>
            </div>
          </section>
        </div>
      )}
    </CartContext.Provider>
  );
}

function loadCart(): { cart: CartState; error: string | null } {
  if (typeof window === 'undefined') {
    return { cart: EMPTY_CART, error: null };
  }
  try {
    const saved = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!saved) {
      return { cart: EMPTY_CART, error: null };
    }

    const parsed: unknown = JSON.parse(saved);
    if (!isCartState(parsed)) {
      return {
        cart: EMPTY_CART,
        error: 'The saved cart data is invalid. Add your items again.',
      };
    }
    return { cart: parsed, error: null };
  } catch {
    return {
      cart: EMPTY_CART,
      error: 'The saved cart could not be read from this browser.',
    };
  }
}

function isCartState(value: unknown): value is CartState {
  if (typeof value !== 'object' || value === null || !('items' in value)) {
    return false;
  }
  const cart = value as { restaurantId?: unknown; restaurantName?: unknown; items?: unknown };
  if (!Array.isArray(cart.items) || cart.items.length > 50) {
    return false;
  }
  if (cart.items.length === 0) {
    return cart.restaurantId === null && cart.restaurantName === null;
  }
  return (
    typeof cart.restaurantId === 'string' &&
    typeof cart.restaurantName === 'string' &&
    cart.items.every(isCartLine)
  );
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const line = value as Record<string, unknown>;
  return (
    typeof line.lineId === 'string' &&
    typeof line.menuItemId === 'string' &&
    typeof line.menuItemName === 'string' &&
    (typeof line.imageUrl === 'string' || line.imageUrl === null) &&
    typeof line.restaurantId === 'string' &&
    typeof line.restaurantName === 'string' &&
    Number.isInteger(line.quantity) &&
    Number(line.quantity) >= 1 &&
    Number(line.quantity) <= 99 &&
    Array.isArray(line.customizations) &&
    line.customizations.every(isCustomizationSelection)
  );
}

function isCustomizationSelection(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const selection = value as Record<string, unknown>;
  return (
    typeof selection.groupId === 'string' &&
    Array.isArray(selection.optionIds) &&
    selection.optionIds.every((id) => typeof id === 'string')
  );
}
