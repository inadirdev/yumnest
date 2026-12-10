import { useQuery } from '@tanstack/react-query';
import {
  getMenuItem,
  getMenuItems,
  getRestaurantMenuCategories,
  type MenuItemParams,
} from '../services/catalogService';

export function useMenuItems(
  params: MenuItemParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['menu-items', params],
    queryFn: () => getMenuItems(params),
    enabled,
  });
}

export function useMenuItem(id: string) {
  return useQuery({
    queryKey: ['menu-item', id],
    queryFn: () => getMenuItem(id),
    enabled: Boolean(id),
  });
}

export function useRestaurantMenuCategories(
  restaurantId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ['restaurant-menu-categories', restaurantId],
    queryFn: () => getRestaurantMenuCategories(restaurantId),
    enabled: enabled && Boolean(restaurantId),
  });
}
