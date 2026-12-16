import { Archive, ClipboardList, Home, LogOut, MapPinned, Star, UserRound, X } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { initials } from '../../lib/initials';
import { Brand } from '../Brand';

const links = [
  { to: '/delivery', label: 'Dashboard', icon: Home, end: true },
  { to: '/delivery/available', label: 'Available Deliveries', icon: MapPinned },
  { to: '/delivery/active', label: 'Active Deliveries', icon: ClipboardList },
  { to: '/delivery/history', label: 'Delivery History', icon: Archive },
  { to: '/delivery/ratings', label: 'My Ratings', icon: Star },
  { to: '/delivery/profile', label: 'My Profile', icon: UserRound },
];

export function DeliverySidebar({
  collapsed,
  mobileOpen,
  availableCount,
  activeCount,
  onClose,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  availableCount: number;
  activeCount: number;
  onClose: () => void;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  function signOut() {
    logout();
    navigate('/rider/login', { replace: true });
  }
  return (
    <aside className={`role-sidebar delivery-sidebar${collapsed ? ' role-sidebar--collapsed' : ''}${mobileOpen ? ' role-sidebar--mobile-open' : ''}`}>
      <div className="role-sidebar-brand">
        <Brand light to="/delivery" />
        <span className="role-brand-subtitle">Rider Workspace</span>
        <button aria-label="Close navigation" className="role-sidebar-close" onClick={onClose} type="button"><X size={19} /></button>
      </div>
      <nav aria-label="Delivery rider navigation" className="role-sidebar-nav">
        <p className="role-nav-group-title">Deliveries</p>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink aria-label={label} className={({ isActive }) => `role-nav-link${isActive ? ' is-active' : ''}`} end={end} key={to} onClick={onClose} title={collapsed ? label : undefined} to={to}>
            <Icon aria-hidden="true" size={18} /><span>{label}</span>
            {label === 'Available Deliveries' && availableCount > 0 && <span className="role-nav-badge">{availableCount > 99 ? '99+' : availableCount}</span>}
            {label === 'Active Deliveries' && activeCount > 0 && <span className="role-nav-badge">{activeCount}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="role-sidebar-account">
        <div className="role-account-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</div>
        <div className="role-account-copy"><strong>{user?.fullName ?? 'Delivery rider'}</strong><span>Delivery Rider</span></div>
        <button aria-label="Sign out" className="role-signout-icon" onClick={signOut} title="Sign out" type="button"><LogOut size={17} /></button>
      </div>
    </aside>
  );
}