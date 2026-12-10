import { toast } from 'sonner';
import type { MenuItem } from '../types/catalog';
import type { AddItemResult } from './cartTypes';

export function notifyCartAddResult(
  result: AddItemResult,
  item: MenuItem,
): void {
  if (result === 'added') {
    toast.success(`${item.name} added to your cart.`);
  } else if (result === 'unavailable') {
    toast.error('This item is no longer available.');
  } else if (result === 'quantity-limit') {
    toast.error('You have reached the maximum quantity for this item.');
  } else if (result === 'item-limit') {
    toast.error('A cart can contain no more than 50 distinct menu items.');
  } else if (result === 'storage-error') {
    toast.error('Your cart could not be saved in this browser.');
  }
}
