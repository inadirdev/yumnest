import { NavLink } from 'react-router-dom';

const links = [
  { to: '/restaurant-dashboard', label: 'Profile', end: true },
  { to: '/restaurant-dashboard/orders', label: 'Kitchen' },
  { to: '/restaurant-dashboard/menu', label: 'Menu' },
  { to: '/restaurant-dashboard/offers', label: 'Offers' },
  { to: '/restaurant-dashboard/tables', label: 'Tables' },
  { to: '/restaurant-dashboard/reservations', label: 'Reservations' },
  { to: '/restaurant-dashboard/sales', label: 'Sales' },
];

export function RestaurantSectionNav() {
  return (
    <nav aria-label="Restaurant tools" className="platform-nav">
      {links.map((link) => (
        <NavLink
          className={({ isActive }) => (isActive ? 'is-active' : undefined)}
          end={link.end}
          key={link.to}
          to={link.to}
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
