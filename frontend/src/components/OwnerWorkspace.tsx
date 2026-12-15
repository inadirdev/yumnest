import type { ReactNode } from 'react';
import { RestaurantSectionNav } from './RestaurantSectionNav';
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
    <section className="owner-studio">
      <header className="owner-studio-hero">
        <div className="page-container owner-studio-hero-inner">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{lede}</p>
        </div>
      </header>
      <div className="page-container owner-studio-body">
        <RestaurantSectionNav />
        {children}
      </div>
    </section>
  );
}
