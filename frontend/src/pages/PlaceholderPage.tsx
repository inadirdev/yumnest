import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PlaceholderPage() {
  return (
    <section className="placeholder-page">
      <div className="placeholder-card">
        <span className="placeholder-icon" aria-hidden="true">
          <CircleCheck size={25} />
        </span>
        <span className="eyebrow">Your good things</span>
        <h1>Orders are coming soon.</h1>
        <p>Order history will appear here once ordering is connected.</p>
        <Link className="button button-green" to="/restaurants">
          Discover restaurants
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
