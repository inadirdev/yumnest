import type { ReactNode } from 'react';

export function AdminStatCard({
  label,
  value,
  note,
  icon,
  tone = 'green',
}: {
  label: string;
  value: string | number;
  note: string;
  icon: ReactNode;
  tone?: 'green' | 'orange' | 'blue' | 'purple';
}) {
  return (
    <article className="admin-stat-card">
      <div className={`admin-stat-icon admin-stat-icon--${tone}`} aria-hidden="true">
        {icon}
      </div>
      <div className="admin-stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  );
}