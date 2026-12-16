import { apiClient } from '../lib/apiClient';
import type { CreateOrderInput } from './orderService';

export type PaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED';

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  amount: string;
  currency: 'PKR';
  paymentMethod: 'CASH_ON_DELIVERY' | 'ONLINE_CARD';
  paymentStatus: PaymentStatus | null;
  gatewayReference: string | null;
  paidAt: string | null;
  createdAt: string;
  gateway?: string | null;
  verificationStatus?: string | null;
  lastVerificationAt?: string | null;
  canReconcile?: boolean;
  verificationOutcome?: string;
  verificationReason?: string;
  checkoutUrl?: string | null;
}

export interface PaymentAvailability {
  enabled: boolean;
}

export interface AdminPaymentStats {
  verifiedOnlinePayments: number;
  amountPaidOnline: string;
  pendingPayments: number;
  pendingVerificationCount: number;
  pendingHistoricalReviewCount: number;
  failedPayments: number;
  refundedPayments: number;
}

export interface AdminPaymentsPage {
  data: PaymentRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function getPaymentAvailability(): Promise<PaymentAvailability> {
  const response = await apiClient.get<PaymentAvailability>(
    '/payments/availability',
  );
  return response.data;
}

export async function createPayment(
  input: CreateOrderInput & { idempotencyKey: string },
): Promise<PaymentRecord> {
  const response = await apiClient.post<PaymentRecord>(
    '/payments/checkout',
    input,
  );
  return response.data;
}

export async function getPaymentStatus(id: string): Promise<PaymentRecord> {
  const response = await apiClient.get<PaymentRecord>(
    `/payments/${encodeURIComponent(id)}/status`,
  );
  return response.data;
}

export async function retryPayment(
  id: string,
  idempotencyKey: string,
): Promise<PaymentRecord> {
  const response = await apiClient.post<PaymentRecord>(
    `/payments/${encodeURIComponent(id)}/retry`,
    { idempotencyKey },
  );
  return response.data;
}

export async function getAdminPaymentStats(): Promise<AdminPaymentStats> {
  const response = await apiClient.get<AdminPaymentStats>(
    '/payments/admin/stats',
  );
  return response.data;
}

export async function getAdminPayments(input: {
  page: number;
  limit: number;
  search?: string;
  status?: PaymentStatus;
  paymentMethod?: 'CASH_ON_DELIVERY' | 'ONLINE_CARD';
  from?: string;
  to?: string;
}): Promise<AdminPaymentsPage> {
  const response = await apiClient.get<AdminPaymentsPage>('/payments/admin', {
    params: input,
  });
  return response.data;
}

export async function reconcileAdminPayment(id: string): Promise<PaymentRecord> {
  const response = await apiClient.post<PaymentRecord>(
    `/payments/admin/${encodeURIComponent(id)}/reconcile`,
  );
  return response.data;
}