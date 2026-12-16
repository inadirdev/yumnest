import { Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandProps {
  light?: boolean;
  to?: string;
}

export function Brand({ light = false, to = '/' }: BrandProps) {
  return (
    <Link
      className={`brand${light ? ' brand-light' : ''}`}
      to={to}
      aria-label={to === '/' ? 'Yumnest home' : 'Yumnest administration overview'}
    >
      <span className="brand-mark" aria-hidden="true">
        <Leaf size={17} strokeWidth={2.2} />
      </span>
      <span className="brand-name">yum<span>nest</span></span>
    </Link>
  );
}
