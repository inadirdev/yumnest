import type { ReactNode } from 'react';
import '../pages/platform.css';

export function OwnerWorkspace({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <section className="owner-studio owner-studio--workspace">
      <div className="owner-route-heading">
        <p className="role-page-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{lede}</p>
      </div>
      <div className="owner-route-content">
        {children}
      </div>
    </section>
  );
}
