export const PAYMENT_RESULT_PATH = '/payment-result';

export function getPaymentResultUrl(paymentId: string): string {
  return `${PAYMENT_RESULT_PATH}?paymentId=${encodeURIComponent(paymentId)}`;
}