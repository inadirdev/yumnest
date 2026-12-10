import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';

const currentYear = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main page-container">
        <div className="footer-brand-column">
          <Brand light />
          <p>Good food has a way of bringing us home.</p>
        </div>
        <div className="footer-link-group">
          <h2>Discover</h2>
          <Link to="/restaurants">Restaurants</Link>
          <Link to="/#dishes">Popular dishes</Link>
          <Link to="/restaurants">Browse cuisines</Link>
        </div>
        <div className="footer-link-group">
          <h2>Your Yumnest</h2>
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create an account</Link>
          <Link to="/orders">Your orders</Link>
        </div>
        <div className="footer-note">
          <span className="footer-note-icon" aria-hidden="true">
            <ArrowUpRight size={19} />
          </span>
          <p>A little more joy, one lovely meal at a time.</p>
          <Link to="/restaurants">Explore Yumnest</Link>
        </div>
      </div>
      <div className="footer-bottom page-container">
        <span>© {currentYear} Yumnest</span>
        <span>Made for good food and good company.</span>
      </div>
    </footer>
  );
}
