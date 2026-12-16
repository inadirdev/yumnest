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
  offerCode?: string;
  tableToken?: string;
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

export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: 'Placed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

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
  paymentMethod?: 'CASH_ON_DELIVERY' | 'ONLINE_CARD' | null;
  paymentId?: string | null;
  paymentStatus?:
    | 'PENDING'
    | 'PAID'
    | 'FAILED'
    | 'CANCELLED'
    | 'EXPIRED'
    | 'REFUNDED'
    | null;
  amountPaid?: string | null;
  transactionReference?: string | null;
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

const ORDER_NUMBER_PATTERN =
  /^ORD-([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export function normalizeOrderNumber(value: string): string | null {
  const match = ORDER_NUMBER_PATTERN.exec(value.trim().replace(/^#/, ''));
  if (!match) {
    return null;
  }
  return `ORD-${match[1].toLowerCase()}`;
}

export async function trackOrder(orderNumber: string): Promise<OrderDetails> {
  const response = await apiClient.get<OrderDetails>('/orders/track', {
    params: { orderNumber },
  });
  return response.data;
}

export interface KitchenOrder extends CustomerOrder {
  contactPhone: string | null;
  customerName: string;
  table: { id: string; label: string } | null;
  deliveryAssignment: {
    id: string;
    status: 'ASSIGNED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';
    deliveryPersonName: string;
  } | null;
}

export interface DeliveryPersonOption {
  id: string;
  fullName: string;
  averageRating: number | null;
  ratingCount: number;
}

export interface RiderScore {
  averageRating: number | null;
  ratingCount: number;
}

export interface OrderRiderRating {
  canRate: boolean;
  rider: ({
    id: string;
    fullName: string;
  } & RiderScore) | null;
  myRating: {
    rating: number;
    comment: string | null;
    createdAt: string;
  } | null;
}

export async function getKitchenOrders(): Promise<KitchenOrder[]> {
  const response = await apiClient.get<KitchenOrder[]>('/orders/restaurant');
  return response.data;
}

export async function updateKitchenOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<void> {
  await apiClient.patch(`/orders/${encodeURIComponent(id)}/status`, { status });
}

export async function getDeliveryPeople(): Promise<DeliveryPersonOption[]> {
  const response = await apiClient.get<DeliveryPersonOption[]>('/delivery/people');
  return response.data;
}

export async function assignDeliveryPerson(
  orderId: string,
  deliveryPersonId: string,
): Promise<void> {
  await apiClient.post('/delivery/assignments', { orderId, deliveryPersonId });
}

export interface DeliveryJob {
  id: string;
  status: 'ASSIGNED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';
  assignedAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    createdAt: string;
    paymentMethod: string | null;
    paymentStatus?: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED' | null;
    contactPhone: string | null;
    customerName: string | null;
    deliveryAddress: string;
    specialInstructions: string | null;
    total: string;
    restaurant: {
      id: string;
      name: string;
      city: string;
      address: string;
      phone: string | null;
    };
    items: Array<{
      id: string;
      name: string;
      quantity: number;
      selectedCustomizations?: OrderItemCustomizations;
    }>;
  };
}

export interface AvailableDelivery {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  total: string;
  paymentMethod: string | null;
  paymentStatus?: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED' | null;
  restaurant: { id: string; name: string; city: string; address: string };
  items: Array<{ id: string; name: string; quantity: number }>;
}

export function formatOrderReference(orderNumber: string, orderNumbers: string[] = []) {
  const identifier = orderNumber.replace(/^ORD-/i, '').replaceAll('-', '').toUpperCase();
  let length = Math.min(8, identifier.length);
  while (
    length < identifier.length &&
    orderNumbers.some((candidate) => {
      if (candidate === orderNumber) return false;
      const other = candidate.replace(/^ORD-/i, '').replaceAll('-', '').toUpperCase();
      return other.slice(0, length) === identifier.slice(0, length);
    })
  ) {
    length += 1;
  }
  return `ORD-${identifier.slice(0, length)}`;
}

export async function getMyDeliveries(): Promise<DeliveryJob[]> {
  const response = await apiClient.get<DeliveryJob[]>('/delivery/my-assignments');
  return response.data;
}

export async function getAvailableDeliveries(): Promise<AvailableDelivery[]> {
  const response = await apiClient.get<AvailableDelivery[]>('/delivery/available');
  return response.data;
}

export async function acceptAvailableDelivery(orderId: string): Promise<DeliveryJob> {
  const response = await apiClient.post<DeliveryJob>(
    `/delivery/assignments/${encodeURIComponent(orderId)}/accept`,
  );
  return response.data;
}

export async function getOrderRiderRating(
  orderId: string,
): Promise<OrderRiderRating> {
  const response = await apiClient.get<OrderRiderRating>(
    `/delivery/orders/${encodeURIComponent(orderId)}/rating`,
  );
  return response.data;
}

export async function rateRider(
  orderId: string,
  input: { rating: number; comment?: string },
): Promise<OrderRiderRating> {
  const response = await apiClient.post<OrderRiderRating>(
    `/delivery/orders/${encodeURIComponent(orderId)}/rating`,
    input,
  );
  return response.data;
}

export async function getMyRiderScore(): Promise<RiderScore> {
  const response = await apiClient.get<RiderScore>('/delivery/my-rating');
  return response.data;
}

export function riderScoreLabel(score: {
  averageRating: number | null;
  ratingCount: number;
}): string {
  if (!score.ratingCount || score.averageRating === null) {
    return 'New rider';
  }
  const reviews = score.ratingCount === 1 ? 'rating' : 'ratings';
  return `${score.averageRating.toFixed(1)} / 5 from ${score.ratingCount} ${reviews}`;
}

export async function updateDeliveryJobStatus(
  id: string,
  status: 'PICKED_UP' | 'DELIVERED',
): Promise<void> {
  await apiClient.patch(`/delivery/assignments/${encodeURIComponent(id)}/status`, {
    status,
  });
}
