import { apiClient } from '../lib/apiClient';
import type { MenuItem, PaginatedResponse, Restaurant } from '../types/catalog';

export interface RestaurantParams {
  page?: number;
  limit?: number;
  search?: string;
  cuisine?: string;
  sort?: 'newest' | 'name' | 'rating';
}

export interface MenuItemParams {
  page?: number;
  limit?: number;
  restaurantId?: string;
  categoryId?: string;
  search?: string;
  includeUnavailable?: boolean;
  minPrice?: string;
  maxPrice?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name';
}

export async function getRestaurants(
  params: RestaurantParams = {},
): Promise<PaginatedResponse<Restaurant>> {
  const response = await apiClient.get<PaginatedResponse<Restaurant>>(
    '/restaurants',
    { params },
  );
  return response.data;
}

export async function getRestaurant(id: string): Promise<Restaurant> {
  const response = await apiClient.get<Restaurant>(`/restaurants/${id}`);
  return response.data;
}

export async function getRestaurantCuisines(): Promise<string[]> {
  const pageSize = 100;
  const firstPage = await getRestaurants({ page: 1, limit: pageSize });
  const remainingPages = await Promise.all(
    Array.from(
      { length: Math.max(0, firstPage.pagination.totalPages - 1) },
      (_, index) =>
        getRestaurants({ page: index + 2, limit: pageSize }),
    ),
  );
  const restaurants = [firstPage, ...remainingPages].flatMap(
    (page) => page.data,
  );

  return [...new Set(
    restaurants
      .map((restaurant) => restaurant.cuisine.trim())
      .filter(Boolean),
  )].sort((a, b) => a.localeCompare(b));
}

export async function getMenuItems(
  params: MenuItemParams = {},
): Promise<PaginatedResponse<MenuItem>> {
  const response = await apiClient.get<PaginatedResponse<MenuItem>>(
    '/menu-items',
    { params },
  );
  return response.data;
}

export async function getRestaurantMenuCategories(
  restaurantId: string,
): Promise<Array<Pick<MenuItem['category'], 'id' | 'name'>>> {
  const pageSize = 100;
  const firstPage = await getMenuItems({
    page: 1,
    limit: pageSize,
    restaurantId,
    includeUnavailable: true,
  });
  const remainingPages = await Promise.all(
    Array.from(
      { length: Math.max(0, firstPage.pagination.totalPages - 1) },
      (_, index) =>
        getMenuItems({
          page: index + 2,
          limit: pageSize,
          restaurantId,
          includeUnavailable: true,
        }),
    ),
  );
  const items = [firstPage, ...remainingPages].flatMap((page) => page.data);
  const categories = new Map(
    items.map((item) => [
      item.category.id,
      { id: item.category.id, name: item.category.name },
    ]),
  );

  return [...categories.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export async function getMenuItem(id: string): Promise<MenuItem> {
  const response = await apiClient.get<MenuItem>(`/menu-items/${id}`);
  return response.data;
}
