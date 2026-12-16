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
  const amount = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return 'PKR —';
  const [whole, fraction = ''] = amount.split('.');
  return `PKR ${BigInt(whole).toLocaleString('en-PK')}.${fraction.padEnd(2, '0')}`;
}

export function googleMapsDirections(address: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export function isCashPayment(method: string | null | undefined) {
  return method == null || /cash|cod/i.test(method);
}