import { apiClient } from '../lib/apiClient';
import type { MenuItem } from '../types/catalog';
import type { UserRole } from '../types/auth';

export interface MenuCategoryOption {
  id: string;
  name: string;
}

export interface OfferRecord {
  id: string;
  code: string;
  title: string;
  description: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface TableRecord {
  id: string;
  restaurantId: string;
  restaurantName: string;
  label: string;
  seats: number;
  qrToken: string;
  isActive: boolean;
}

export interface ReservationRecord {
  id: string;
  restaurantId?: string;
  restaurantName: string;
  tableLabel: string | null;
  reservationDate: string;
  reservationTime: string;
  partySize: number;
  status: string;
  specialRequest: string | null;
  customerName?: string;
}

export interface ReviewRecord {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerName: string;
}

export interface SalesReport {
  restaurant: { id: string; name: string };
  from: string;
  to: string;
  orderCount: number;
  revenue: string;
  days: Array<{ day: string; orders: number; revenue: string }>;
  topItems: Array<{ name: string; quantity: number; revenue: string }>;
}

export interface RecommendedDish {
  item_id: string;
  name: string;
  restaurant: string;
  restaurant_id: string;
  price: number;
  score: number;
  reasons: string[];
  image_url: string | null;
  category: string | null;
  rating: number | null;
  cuisine: string;
  has_customizations: boolean;
}

export interface RecommendationResponse {
  recommendations: RecommendedDish[];
}

export interface RecommendationMetrics {
  hitRateAt10: number;
  precisionAt5: number;
  meanReciprocalRank: number;
  coverage: number;
  acceptanceRate: number;
}

export interface RecommendationEvaluation {
  dataset: {
    seed: number;
    customers: number;
    restaurants: number;
    menuItems: number;
    orders: number;
  };
  customersEvaluated: number;
  hybrid: RecommendationMetrics;
  popularityBaseline: RecommendationMetrics;
  improvement: {
    hitRateAt10PercentagePoints: number;
    precisionAt5PercentagePoints: number;
    meanReciprocalRankPercentagePoints: number;
    coveragePercentagePoints: number;
    acceptanceRatePercentagePoints: number;
  };
  note: string;
}

export interface PreferenceRecord {
  preferredCuisines: string[];
  dietaryRestrictions: string[];
  minPrice: string | null;
  maxPrice: string | null;
}

export interface AppNotification {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
}

export async function getCategories(): Promise<MenuCategoryOption[]> {
  const response = await apiClient.get<MenuCategoryOption[]>('/categories');
  return response.data;
}

export async function createMenuItem(input: {
  restaurantId: string;
  categoryId: string;
  name: string;
  price: string;
  preparationTime: number;
  description?: string;
  dietaryTags?: string[];
  isAvailable?: boolean;
  imageUrl?: string;
}): Promise<MenuItem> {
  const response = await apiClient.post<MenuItem>('/menu-items', input);
  return response.data;
}

export async function updateMenuItem(
  id: string,
  input: {
    isAvailable?: boolean;
    price?: string;
    name?: string;
    imageUrl?: string | null;
  },
): Promise<MenuItem> {
  const response = await apiClient.patch<MenuItem>(`/menu-items/${id}`, input);
  return response.data;
}

export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  const response = await apiClient.post<{ url: string }>('/uploads/image', body);
  return response.data.url;
}

export async function getOffers(restaurantId: string): Promise<OfferRecord[]> {
  const response = await apiClient.get<OfferRecord[]>('/offers', {
    params: { restaurantId },
  });
  return response.data;
}

export async function getActiveOffers(restaurantId: string): Promise<OfferRecord[]> {
  const response = await apiClient.get<OfferRecord[]>('/offers/active', {
    params: { restaurantId },
  });
  return response.data;
}

export async function createOffer(input: {
  restaurantId: string;
  code: string;
  title: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: string;
  startDate: string;
  endDate: string;
}): Promise<OfferRecord> {
  const response = await apiClient.post<OfferRecord>('/offers', input);
  return response.data;
}

export async function validateOffer(input: {
  restaurantId: string;
  code: string;
  subtotal: string;
}): Promise<{ discount: string; total: string; title: string }> {
  const response = await apiClient.post<{
    discount: string;
    total: string;
    title: string;
  }>('/offers/validate', input);
  return response.data;
}

export async function getTables(restaurantId: string): Promise<TableRecord[]> {
  const response = await apiClient.get<TableRecord[]>('/tables', {
    params: { restaurantId },
  });
  return response.data;
}

export async function createTable(input: {
  restaurantId: string;
  label: string;
  seats: number;
}): Promise<TableRecord> {
  const response = await apiClient.post<TableRecord>('/tables', input);
  return response.data;
}

export async function getTableByToken(token: string): Promise<TableRecord> {
  const response = await apiClient.get<TableRecord>(
    `/tables/token/${encodeURIComponent(token)}`,
  );
  return response.data;
}

export async function getMyReservations(): Promise<ReservationRecord[]> {
  const response = await apiClient.get<ReservationRecord[]>('/reservations/mine');
  return response.data;
}

export async function getRestaurantReservations(
  restaurantId: string,
): Promise<ReservationRecord[]> {
  const response = await apiClient.get<ReservationRecord[]>('/reservations', {
    params: { restaurantId },
  });
  return response.data;
}

export async function createReservation(input: {
  restaurantId: string;
  reservationDate: string;
  reservationTime: string;
  partySize: number;
  specialRequest?: string;
  tableId?: string;
}): Promise<ReservationRecord> {
  const response = await apiClient.post<ReservationRecord>('/reservations', input);
  return response.data;
}

export async function updateReservationStatus(
  id: string,
  status: string,
): Promise<ReservationRecord> {
  const response = await apiClient.patch<ReservationRecord>(
    `/reservations/${id}`,
    { status },
  );
  return response.data;
}

export async function getReviews(restaurantId: string): Promise<ReviewRecord[]> {
  const response = await apiClient.get<ReviewRecord[]>(
    `/reviews/restaurant/${restaurantId}`,
  );
  return response.data;
}

export async function createReview(input: {
  restaurantId: string;
  orderId?: string;
  rating: number;
  comment?: string;
}): Promise<void> {
  await apiClient.post('/reviews', input);
}

export interface SalesDateRange {
  from?: string;
  to?: string;
}

export async function getSales(
  restaurantId: string,
  range?: SalesDateRange,
): Promise<SalesReport> {
  const response = await apiClient.get<SalesReport>(
    `/analytics/restaurant/${restaurantId}`,
    { params: range },
  );
  return response.data;
}

export async function downloadSalesPdf(
  restaurantId: string,
  range?: SalesDateRange,
): Promise<Blob> {
  const response = await apiClient.get<Blob>(
    `/reports/restaurant/${restaurantId}/pdf`,
    { params: range, responseType: 'blob', timeout: 20000 },
  );
  return response.data;
}

export async function getRecommendations(
  limit = 10,
  refresh = false,
): Promise<RecommendationResponse> {
  const response = await apiClient.get<RecommendationResponse>('/recommendations', {
    params: {
      limit,
      ...(refresh ? { refresh: true } : {}),
    },
  });
  return response.data;
}

export async function recordRecommendationEvent(input: {
  itemId: string;
  eventType: 'CLICK' | 'ADD_TO_CART';
  score?: number;
}): Promise<void> {
  await apiClient.post('/recommendations/events', input);
}

export async function getRecommendationEvaluation(): Promise<RecommendationEvaluation> {
  const response = await apiClient.get<RecommendationEvaluation>(
    '/recommendations/evaluation',
  );
  return response.data;
}

export async function getPreferences(): Promise<PreferenceRecord> {
  const response = await apiClient.get<PreferenceRecord>('/users/preferences');
  return response.data;
}

export async function updatePreferences(
  input: PreferenceRecord,
): Promise<PreferenceRecord> {
  const response = await apiClient.patch<PreferenceRecord>(
    '/users/preferences',
    input,
  );
  return response.data;
}

export async function getNotifications(): Promise<AppNotification[]> {
  const response = await apiClient.get<AppNotification[]>('/notifications');
  return response.data;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminPage<T> {
  data: T[];
  pagination: AdminPagination;
}

export type AdminManagedRole = Exclude<UserRole, 'CUSTOMER'>;

export interface CreateStaffUserInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role: AdminManagedRole;
}

export interface AdminRestaurant {
  id: string;
  name: string;
  cuisine: string;
  city: string;
  approvalStatus: string;
  isActive: boolean;
  ownerName: string;
  ownerEmail: string;
  imageUrl: string | null;
  createdAt: string;
}

export interface AdminStats {
  users: Array<{ role: string; count: number }>;
  userAccounts: { total: number; active: number; inactive: number };
  orders: number;
  revenue: string;
  restaurants: Array<{ status: string; count: number }>;
  pendingRestaurants: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  const response = await apiClient.get<AdminStats>('/admin/stats');
  return response.data;
}

export async function getAdminUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  isActive?: boolean;
  staffOnly?: boolean;
  sortBy?: 'fullName' | 'createdAt';
  sortOrder?: 'ASC' | 'DESC';
} = {}): Promise<AdminPage<AdminUser>> {
  const response = await apiClient.get<AdminPage<AdminUser>>('/admin/users', {
    params: { page: 1, limit: 20, ...params },
  });
  return response.data;
}

export async function createAdminUser(
  input: CreateStaffUserInput,
): Promise<Omit<AdminUser, 'createdAt'>> {
  const response = await apiClient.post<Omit<AdminUser, 'createdAt'>>('/admin/users', input);
  return response.data;
}

export async function updateAdminUser(
  id: string,
  input: { role?: UserRole; isActive?: boolean },
): Promise<Pick<AdminUser, 'id' | 'fullName' | 'email' | 'phone' | 'role' | 'isActive' | 'createdAt'>> {
  const response = await apiClient.patch<Pick<AdminUser, 'id' | 'fullName' | 'email' | 'phone' | 'role' | 'isActive' | 'createdAt'>>(`/admin/users/${id}`, input);
  return response.data;
}

export interface AdminUserDependencies {
  ownedRestaurants: number;
  customerOrders: number;
  deliveryAssignments: number;
  reservations: number;
  restaurantReviews: number;
  deliveryRatingsGiven: number;
  deliveryRatingsReceived: number;
  preferences: number;
  recommendationEvents: number;
  auditLogEntries: number;
  notifications: number;
}

export interface AdminUserDetails {
  user: AdminUser;
  canDelete: boolean;
  blockers: string[];
  dependencies: AdminUserDependencies;
}

export async function setAdminUserStatus(
  id: string,
  isActive: boolean,
): Promise<{ message: string; user: AdminUser }> {
  const response = await apiClient.patch<{ message: string; user: AdminUser }>(
    `/admin/users/${id}/status`,
    { isActive },
  );
  return response.data;
}

export async function getAdminUserDetails(id: string): Promise<AdminUserDetails> {
  const response = await apiClient.get<AdminUserDetails>(
    `/admin/users/${id}/deletion-check`,
  );
  return response.data;
}

export async function deleteAdminUser(
  id: string,
): Promise<{ id: string; message: string }> {
  const response = await apiClient.delete<{ id: string; message: string }>(
    `/admin/users/${id}`,
  );
  return response.data;
}

export async function getAdminRestaurants(params: {
  page?: number;
  limit?: number;
  search?: string;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
} = {}): Promise<AdminPage<AdminRestaurant>> {
  const response = await apiClient.get<AdminPage<AdminRestaurant>>(
    '/admin/restaurants',
    { params: { page: 1, limit: 20, ...params } },
  );
  return response.data;
}

export async function setRestaurantApproval(
  id: string,
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED',
): Promise<Pick<AdminRestaurant, 'id' | 'name' | 'approvalStatus' | 'isActive'>> {
  const response = await apiClient.patch<
    Pick<AdminRestaurant, 'id' | 'name' | 'approvalStatus' | 'isActive'>
  >(`/admin/restaurants/${id}/approval`, { approvalStatus });
  return response.data;
}

export interface AdminAuditLog {
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    details: Record<string, unknown> | null;
    createdAt: string;
    user: { fullName: string } | null;
}

export async function getAuditLogs(params: {
  page?: number;
  limit?: number;
  search?: string;
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
} = {}): Promise<AdminPage<AdminAuditLog>> {
  const response = await apiClient.get<AdminPage<AdminAuditLog>>(
    '/admin/audit-logs',
    { params: { page: 1, limit: 20, ...params } },
  );
  return response.data;
}
