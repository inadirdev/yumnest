import { createContext, useContext } from 'react';
import type { OwnerRestaurant } from '../services/restaurantManagementService';

export interface RestaurantWorkspaceValue {
  restaurants: OwnerRestaurant[];
  selectedRestaurantId: string;
  selectRestaurant: (id: string) => void;
  selectedRestaurant: OwnerRestaurant | null;
  restaurantsLoading: boolean;
  restaurantsError: unknown;
  refreshRestaurants: () => Promise<void>;
}

export const RestaurantWorkspaceContext =
  createContext<RestaurantWorkspaceValue | null>(null);

export function useRestaurantWorkspace(): RestaurantWorkspaceValue {
  const context = useContext(RestaurantWorkspaceContext);
  if (!context) {
    throw new Error('useRestaurantWorkspace must be used within RestaurantLayout');
  }
  return context;
}