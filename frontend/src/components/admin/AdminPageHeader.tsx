import type { ReactNode } from 'react';

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="admin-page-heading">
      <div>
        <p className="admin-eyebrow">Yumnest administration</p>
        <h2>{title}</h2>
        <p className="admin-page-description">{description}</p>
      </div>
      {actions && <div className="admin-page-heading-actions">{actions}</div>}
    </div>
  );
}