export function AdminStatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase().replaceAll('_', ' ');
  const tone =
    normalized === 'approved' || normalized === 'active' || normalized === 'completed'
      ? 'success'
      : normalized === 'pending' || normalized === 'inactive'
        ? 'warning'
        : normalized === 'rejected' || normalized === 'cancelled'
          ? 'danger'
          : 'neutral';
  const label = normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());

  return <span className={`admin-status-badge admin-status-badge--${tone}`}>{label}</span>;
}