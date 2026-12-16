export function formatAdminDate(value: string | Date | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatAdminDateTime(value: string | Date | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatPKR(value: string | number) {
  const amount = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return 'PKR —';
  const [whole, fraction = ''] = amount.split('.');
  return `PKR ${BigInt(whole).toLocaleString('en-PK')}.${fraction.padEnd(2, '0')}`;
}

export function getInitials(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const actionLabels: Record<string, string> = {
  'restaurant.approval': 'Restaurant approval updated',
  'user.create': 'Staff account created',
  'user.update': 'User account updated',
  'user.activate': 'User activated',
  'user.deactivate': 'User deactivated',
  'user.delete': 'User permanently deleted',
  'user.role.update': 'User role updated',
  'reservation.create': 'Reservation created',
  'reservation.status': 'Reservation status updated',
};

export function formatAuditAction(action: string) {
  if (actionLabels[action]) return actionLabels[action];
  return action
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function roleLabel(role: string) {
  const labels: Record<string, string> = {
    CUSTOMER: 'Customer',
    RESTAURANT: 'Restaurant owner',
    DELIVERY: 'Delivery rider',
    ADMIN: 'Administrator',
  };
  return labels[role] ?? role;
}