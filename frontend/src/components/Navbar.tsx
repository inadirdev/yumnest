import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useCart } from '../cart/useCart';
import { Brand } from './Brand';

const links = [
  { to: '/restaurants', label: 'Explore' },
  { to: '/#featured', label: 'Restaurants' },
  { to: '/#why-yumnest', label: 'Our story' },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isLoading, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  function closeMenu() {
    setMenuOpen(false);
  }

  function signOut() {
    logout();
    closeMenu();
    navigate('/', { replace: true });
  }

  return (
    <header className="site-header">
      <div className="navbar page-container">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) =>
            link.to.startsWith('/#') ? (
              <a className="nav-link" href={link.to} key={link.label}>
                {link.label}
              </a>
            ) : (
              <NavLink
                className={({ isActive }) =>
                  `nav-link${isActive ? ' nav-link-active' : ''}`
                }
                key={link.label}
                to={link.to}
              >
                {link.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="nav-actions">
          <Link
            aria-label={`Cart, ${itemCount} items`}
            className="nav-cart-link"
            to="/cart"
          >
            <ShoppingBag aria-hidden="true" size={18} />
            <span>Cart</span>
            {itemCount > 0 && <span className="nav-cart-count">{itemCount}</span>}
          </Link>
          {user?.role === 'CUSTOMER' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/orders"
            >
              Your orders
            </NavLink>
          )}
          {user?.role === 'CUSTOMER' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/reservations"
            >
              Reservations
            </NavLink>
          )}
          {user?.role === 'ADMIN' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/admin"
            >
              Admin
            </NavLink>
          )}
          {user?.role === 'CUSTOMER' && !isLoading && (
            <Link className="nav-sign-in" to="/account">
              My account
            </Link>
          )}
          {user?.role === 'RESTAURANT' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/restaurant-dashboard/orders"
            >
              Kitchen orders
            </NavLink>
          )}
          {user?.role === 'RESTAURANT' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/restaurant-dashboard"
              end
            >
              Restaurant dashboard
            </NavLink>
          )}
          {user?.role === 'DELIVERY' && !isLoading && (
            <NavLink
              className={({ isActive }) =>
                `nav-sign-in${isActive ? ' nav-link-active' : ''}`
              }
              to="/delivery"
            >
              Deliveries
            </NavLink>
          )}
          {!isLoading && !user && (
            <Link className="nav-sign-in" to="/login">
              Sign in
            </Link>
          )}
          {!isLoading && user && (
            <button className="nav-sign-in nav-action-button" onClick={signOut} type="button">
              Sign out
            </button>
          )}
          <Link
            className="button button-green nav-cta"
            to={user?.role === 'CUSTOMER' ? '/reservations' : '/restaurants'}
          >
            Find a table
          </Link>
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="mobile-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="mobile-nav page-container" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link key={link.label} onClick={closeMenu} to={link.to}>
              {link.label}
            </Link>
          ))}
          <Link className="mobile-cart-link" onClick={closeMenu} to="/cart">
            <ShoppingBag aria-hidden="true" size={17} />
            Cart{itemCount > 0 ? ` (${itemCount})` : ''}
          </Link>
          {user?.role === 'CUSTOMER' && !isLoading && (
            <Link onClick={closeMenu} to="/orders">
              Your orders
            </Link>
          )}
          {user?.role === 'CUSTOMER' && !isLoading && (
            <Link onClick={closeMenu} to="/reservations">
              Reservations
            </Link>
          )}
          {user?.role === 'ADMIN' && !isLoading && (
            <Link onClick={closeMenu} to="/admin">
              Admin
            </Link>
          )}
          {user?.role === 'CUSTOMER' && !isLoading && (
            <Link onClick={closeMenu} to="/account">
              My account
            </Link>
          )}
          {user?.role === 'RESTAURANT' && !isLoading && (
            <Link onClick={closeMenu} to="/restaurant-dashboard/orders">
              Kitchen orders
            </Link>
          )}
          {user?.role === 'RESTAURANT' && !isLoading && (
            <Link onClick={closeMenu} to="/restaurant-dashboard">
              Restaurant dashboard
            </Link>
          )}
          {user?.role === 'DELIVERY' && !isLoading && (
            <Link onClick={closeMenu} to="/delivery">
              Deliveries
            </Link>
          )}
          {!isLoading && !user && (
            <Link onClick={closeMenu} to="/login">
              Sign in
            </Link>
          )}
          {!isLoading && user && (
            <button className="nav-action-button" onClick={signOut} type="button">
              Sign out
            </button>
          )}
          <Link
            className="button button-green"
            onClick={closeMenu}
            to={user?.role === 'CUSTOMER' ? '/reservations' : '/restaurants'}
          >
            Find a table
          </Link>
        </nav>
      )}
    </header>
  );
}
