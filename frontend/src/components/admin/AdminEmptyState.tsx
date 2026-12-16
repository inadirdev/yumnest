import { SearchX } from 'lucide-react';
import type { ReactNode } from 'react';

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-empty-state">
      <span className="admin-empty-icon" aria-hidden="true"><SearchX size={21} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}