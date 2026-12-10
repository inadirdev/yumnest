import type { MenuItem } from '../types/catalog';
import type { CartLine } from './cartTypes';

export interface ValidatedCartLine {
  line: CartLine;
  item: MenuItem | null;
  error: string | null;
  unitPriceCents: bigint | null;
  customizationLabels: string[];
}

export function validateCartLine(
  line: CartLine,
  item: MenuItem | undefined,
  restaurantId: string | null,
): ValidatedCartLine {
  if (!item || !item.isAvailable || item.restaurantId !== restaurantId) {
    return {
      line,
      item: item ?? null,
      error: 'This item is no longer available from the current menu.',
      unitPriceCents: null,
      customizationLabels: [],
    };
  }

  let unitPriceCents = parsePrice(item.price);
  if (unitPriceCents === null) {
    return invalidLine(line, item, 'The menu item has an invalid price.');
  }

  const selections = new Map(
    line.customizations.map((selection) => [
      selection.groupId,
      selection.optionIds,
    ]),
  );
  if (selections.size !== line.customizations.length) {
    return invalidLine(line, item, 'Customization selections are invalid.');
  }

  const labels: string[] = [];
  for (const group of item.customizationGroups) {
    const selectedIds = selections.get(group.id) ?? [];
    if (
      selectedIds.length < group.minSelections ||
      selectedIds.length > group.maxSelections
    ) {
      return invalidLine(
        line,
        item,
        `Update your selections for ${group.name}.`,
      );
    }
    selections.delete(group.id);
    const selectedIdSet = new Set(selectedIds);
    const selectedOptions = group.options.filter((option) =>
      selectedIdSet.has(option.id),
    );
    if (
      selectedOptions.length !== selectedIds.length ||
      selectedOptions.some((option) => !option.isAvailable)
    ) {
      return invalidLine(
        line,
        item,
        `A selected option for ${group.name} is no longer available.`,
      );
    }

    for (const option of selectedOptions) {
      const optionCents = parsePrice(option.price);
      if (optionCents === null) {
        return invalidLine(line, item, 'A menu option has an invalid price.');
      }
      unitPriceCents += optionCents;
      labels.push(`${group.name}: ${option.name}`);
    }
  }

  if (selections.size > 0) {
    return invalidLine(
      line,
      item,
      'A selected customization is no longer on the menu.',
    );
  }

  return {
    line,
    item,
    error: null,
    unitPriceCents,
    customizationLabels: labels,
  };
}

export function parsePrice(price: string): bigint | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(price)) {
    return null;
  }
  const [whole, fraction = ''] = price.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function formatMoney(cents: bigint): string {
  return `PKR ${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

function invalidLine(
  line: CartLine,
  item: MenuItem,
  error: string,
): ValidatedCartLine {
  return {
    line,
    item,
    error,
    unitPriceCents: null,
    customizationLabels: [],
  };
}
