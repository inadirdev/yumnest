import { apiClient } from '../lib/apiClient';
import type { MenuItem, Restaurant } from '../types/catalog';

export interface OwnerRestaurant extends Restaurant {
  menuItemCount: number;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface RestaurantProfileInput {
  name: string;
  description?: string | null;
  cuisine: string;
  address: string;
  city: string;
  phone?: string | null;
  imageUrl?: string | null;
}

export type RestaurantUpdateInput = Partial<RestaurantProfileInput>;

export async function getMyRestaurants(): Promise<OwnerRestaurant[]> {
  const response = await apiClient.get<OwnerRestaurant[]>('/restaurants/mine');
  return response.data;
}

export async function createRestaurant(
  input: RestaurantProfileInput,
): Promise<Restaurant> {
  const response = await apiClient.post<Restaurant>('/restaurants', input);
  return response.data;
}

export async function updateRestaurant(
  id: string,
  input: RestaurantUpdateInput,
): Promise<Restaurant> {
  const response = await apiClient.patch<Restaurant>(
    `/restaurants/${id}`,
    input,
  );
  return response.data;
}

export async function deactivateRestaurant(id: string): Promise<Restaurant> {
  const response = await apiClient.delete<Restaurant>(`/restaurants/${id}`);
  return response.data;
}

export async function getManagedMenuItems(
  restaurantId: string,
): Promise<MenuItem[]> {
  const response = await apiClient.get<MenuItem[]>('/menu-items/manage', {
    params: { restaurantId },
  });
  return response.data;
}