import type { CustomizationSelection } from '../types/catalog';

export interface CartLine {
  lineId: string;
  menuItemId: string;
  menuItemName: string;
  imageUrl: string | null;
  restaurantId: string;
  restaurantName: string;
  quantity: number;
  customizations: CustomizationSelection[];
}

export interface CartState {
  restaurantId: string | null;
  restaurantName: string | null;
  items: CartLine[];
}

export type AddItemResult =
  | 'added'
  | 'confirmation-required'
  | 'unavailable'
  | 'quantity-limit'
  | 'item-limit'
  | 'storage-error';

export interface PendingReplacement {
  item: import('../types/catalog').MenuItem;
  customizations: CustomizationSelection[];
}

export const EMPTY_CART: CartState = {
  restaurantId: null,
  restaurantName: null,
  items: [],
};

export function getCartLineId(
  menuItemId: string,
  selections: CustomizationSelection[],
): string {
  const canonicalSelections = selections
    .map((selection) => ({
      groupId: selection.groupId,
      optionIds: [...selection.optionIds].sort(),
    }))
    .sort((left, right) => left.groupId.localeCompare(right.groupId));

  return JSON.stringify([menuItemId, canonicalSelections]);
}
