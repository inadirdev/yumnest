import {
  BarChart3,
  ClipboardList,
  CookingPot,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Percent,
  Store,
  TableProperties,
  UserRound,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { initials } from '../../lib/initials';
import { Brand } from '../Brand';

const groups = [
  {
    label: 'Overview',
    links: [
      { to: '/restaurant-dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/restaurant-dashboard/restaurants', label: 'My Restaurants', icon: Store },
    ],
  },
  {
    label: 'Operations',
    links: [
      { to: '/restaurant-dashboard/orders', label: 'Kitchen Orders', icon: CookingPot },
      { to: '/restaurant-dashboard/menu', label: 'Menu Management', icon: UtensilsCrossed },
      { to: '/restaurant-dashboard/reservations', label: 'Reservations', icon: ClipboardList },
      { to: '/restaurant-dashboard/tables', label: 'Tables & QR Codes', icon: TableProperties },
    ],
  },
  {
    label: 'Business',
    links: [
      { to: '/restaurant-dashboard/offers', label: 'Offers & Discounts', icon: Percent },
      { to: '/restaurant-dashboard/sales', label: 'Sales & Analytics', icon: BarChart3 },
      { to: '/restaurant-dashboard/reviews', label: 'Customer Reviews', icon: MessageSquareText },
    ],
  },
];

export function RestaurantSidebar({
  collapsed,
  mobileOpen,
  pendingOrders,
  pendingReservations,
  onClose,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  pendingOrders: number;
  pendingReservations: number;
  onClose: () => void;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function signOut() {
    localStorage.removeItem(`yumnest.owner.restaurant.${user?.id ?? ''}`);
    logout();
    navigate('/owner/login', { replace: true });
  }

  return (
    <aside className={`role-sidebar restaurant-sidebar${collapsed ? ' role-sidebar--collapsed' : ''}${mobileOpen ? ' role-sidebar--mobile-open' : ''}`}>
      <div className="role-sidebar-brand">
        <Brand light to="/restaurant-dashboard" />
        <span className="role-brand-subtitle">Restaurant Workspace</span>
        <button aria-label="Close navigation" className="role-sidebar-close" onClick={onClose} type="button"><X size={19} /></button>
      </div>
      <nav aria-label="Restaurant workspace navigation" className="role-sidebar-nav">
        {groups.map((group) => (
          <div className="role-nav-group" key={group.label}>
            <p className="role-nav-group-title">{group.label}</p>
            {group.links.map(({ to, label, icon: Icon, ...props }) => (
              <NavLink
                aria-label={label}
                className={({ isActive }) => `role-nav-link${isActive ? ' is-active' : ''}`}
                end={'end' in props ? props.end : false}
                key={to}
                onClick={onClose}
                title={collapsed ? label : undefined}
                to={to}
              >
                <Icon aria-hidden="true" size={18} />
                <span>{label}</span>
                {label === 'Kitchen Orders' && pendingOrders > 0 && (
                  <span className="role-nav-badge">{pendingOrders > 99 ? '99+' : pendingOrders}</span>
                )}
                {label === 'Reservations' && pendingReservations > 0 && (
                  <span className="role-nav-badge">{pendingReservations > 99 ? '99+' : pendingReservations}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="role-sidebar-account">
        <div className="role-account-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</div>
        <div className="role-account-copy">
          <strong>{user?.fullName ?? 'Restaurant owner'}</strong>
          <span>Restaurant Owner</span>
        </div>
        <button aria-label="Sign out" className="role-signout-icon" onClick={signOut} title="Sign out" type="button"><LogOut size={17} /></button>
      </div>
      <NavLink className="role-nav-link role-profile-link" onClick={onClose} to="/restaurant-dashboard/profile">
        <UserRound aria-hidden="true" size={18} /><span>My Profile</span>
      </NavLink>
    </aside>
  );
}
