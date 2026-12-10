import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  light?: boolean;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  actionLabel,
  actionTo,
  light = false,
}: SectionHeadingProps) {
  return (
    <div className={`section-heading${light ? ' section-heading-light' : ''}`}>
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actionLabel && actionTo && (
        <Link className="text-link section-heading-link" to={actionTo}>
          {actionLabel}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
