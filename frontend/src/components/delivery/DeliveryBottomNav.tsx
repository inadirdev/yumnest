import { Archive, ClipboardList, Home, MapPinned, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export function DeliveryBottomNav({ availableCount, activeCount }: { availableCount: number; activeCount: number }) {
  const items = [
    { to: '/delivery', label: 'Home', icon: Home, end: true },
    { to: '/delivery/available', label: 'Available', icon: MapPinned, count: availableCount },
    { to: '/delivery/active', label: 'Active', icon: ClipboardList, count: activeCount },
    { to: '/delivery/history', label: 'History', icon: Archive },
    { to: '/delivery/profile', label: 'Profile', icon: UserRound },
  ];
  return (
    <nav aria-label="Mobile rider navigation" className="delivery-bottom-nav">
      {items.map(({ to, label, icon: Icon, end, count }) => (
        <NavLink className={({ isActive }) => `delivery-bottom-link${isActive ? ' is-active' : ''}`} end={end} key={to} to={to}>
          <span className="delivery-bottom-icon"><Icon aria-hidden="true" size={19} />{count ? <small>{count > 99 ? '99+' : count}</small> : null}</span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}