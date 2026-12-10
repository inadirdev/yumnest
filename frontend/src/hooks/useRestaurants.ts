import { useQuery } from '@tanstack/react-query';
import {
  getRestaurant,
  getRestaurantCuisines,
  getRestaurants,
  type RestaurantParams,
} from '../services/catalogService';

export function useRestaurants(params: RestaurantParams = {}) {
  return useQuery({
    queryKey: ['restaurants', params],
    queryFn: () => getRestaurants(params),
  });
}

export function useRestaurant(id: string) {
  return useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => getRestaurant(id),
    enabled: Boolean(id),
  });
}

export function useRestaurantCuisines() {
  return useQuery({
    queryKey: ['restaurant-cuisines'],
    queryFn: getRestaurantCuisines,
  });
}
