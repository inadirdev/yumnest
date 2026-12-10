import { apiClient } from '../lib/apiClient';
import type { CustomizationSelection } from '../types/catalog';

export interface CreateOrderInput {
  restaurantId: string;
  items: Array<{
    menuItemId: string;
    quantity: number;
    customizations?: CustomizationSelection[];
  }>;
  deliveryAddress: string;
  contactPhone: string;
  specialInstructions?: string;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  status: string;
  subtotal: string;
  deliveryFee: string;
  total: string;
  restaurant: {
    id: string;
    name: string;
  };
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
}

export interface SelectedOrderCustomization {
  groupId: string;
  groupName: string;
  options: Array<{
    optionId: string;
    name: string;
    price: string;
  }>;
}

export interface OrderItemCustomizations {
  groups?: SelectedOrderCustomization[];
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  deliveryFee: string;
  discount: string;
  total: string;
  deliveryAddress: string;
  specialInstructions: string | null;
  restaurant: {
    id: string;
    name: string;
    cuisine: string;
    city: string;
  };
  items: Array<{
    id: string;
    menuItem: {
      id: string;
      name: string;
      imageUrl: string | null;
    };
    quantity: number;
    unitPrice: string;
    subtotal: string;
    selectedCustomizations: OrderItemCustomizations;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetails extends CustomerOrder {
  statusHistory: OrderStatusHistoryEntry[];
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<PlacedOrder> {
  const response = await apiClient.post<PlacedOrder>('/orders', input);
  return response.data;
}

export async function getMyOrders(): Promise<CustomerOrder[]> {
  const response = await apiClient.get<CustomerOrder[]>('/orders/my');
  return response.data;
}

export async function getOrderById(id: string): Promise<OrderDetails> {
  const response = await apiClient.get<OrderDetails>(
    `/orders/${encodeURIComponent(id)}`,
  );
  return response.data;
}
