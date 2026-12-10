import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getMenuItems } from '../services/catalogService';
import { validateCartLine } from './cartValidation';
import { useCart } from './useCart';

export function useCartValidation() {
  const { cart } = useCart();
  const itemIds = cart.items.map((line) => line.menuItemId).sort().join(',');
  const query = useQuery({
    queryKey: ['cart-menu-validation', cart.restaurantId, itemIds],
    queryFn: () =>
      getMenuItems({
        restaurantId: cart.restaurantId ?? undefined,
        page: 1,
        limit: 100,
        includeUnavailable: true,
      }),
    enabled: cart.items.length > 0 && Boolean(cart.restaurantId),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const validatedLines = useMemo(() => {
    if (!query.data) {
      return [];
    }
    const itemsById = new Map(query.data.data.map((item) => [item.id, item]));
    return cart.items.map((line) =>
      validateCartLine(line, itemsById.get(line.menuItemId), cart.restaurantId),
    );
  }, [cart.items, cart.restaurantId, query.data]);

  const subtotalCents = validatedLines.reduce(
    (total, validated) =>
      validated.unitPriceCents === null
        ? total
        : total +
          validated.unitPriceCents * BigInt(validated.line.quantity),
    0n,
  );

  return {
    query,
    validatedLines,
    subtotalCents,
    hasInvalidItems: validatedLines.some((line) => line.error !== null),
  };
}
