import { Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandProps {
  light?: boolean;
}

export function Brand({ light = false }: BrandProps) {
  return (
    <Link
      className={`brand${light ? ' brand-light' : ''}`}
      to="/"
      aria-label="Yumnest home"
    >
      <span className="brand-mark" aria-hidden="true">
        <Leaf size={17} strokeWidth={2.2} />
      </span>
      <span className="brand-name">yum<span>nest</span></span>
    </Link>
  );
}
