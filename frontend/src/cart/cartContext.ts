import { createContext } from 'react';
import type { CustomizationSelection, MenuItem } from '../types/catalog';
import type {
  AddItemResult,
  CartState,
  PendingReplacement,
} from './cartTypes';

export interface CartContextValue {
  cart: CartState;
  itemCount: number;
  storageError: string | null;
  pendingReplacement: PendingReplacement | null;
  addItem: (
    item: MenuItem,
    customizations?: CustomizationSelection[],
  ) => AddItemResult;
  confirmReplacement: () => void;
  cancelReplacement: () => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeItem: (lineId: string) => void;
  removePurchasedItems: (
    items: Array<{ lineId: string; quantity: number }>,
  ) => boolean;
  clearCart: () => boolean;
}

export const CartContext = createContext<CartContextValue | null>(null);
