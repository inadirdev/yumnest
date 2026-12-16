export function formatDeliveryDate(value: string | Date | null | undefined, withTime = true) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
  }).format(date);
}

export function deliveryPKR(value: string | number) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `PKR ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
    : 'PKR —';
}

export function googleMapsDirections(address: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export function isCashPayment(method: string | null | undefined) {
  return Boolean(method && /cash|cod/i.test(method));
}