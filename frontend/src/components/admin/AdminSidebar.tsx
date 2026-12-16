import {
  BarChart3,
  Bike,
  BrainCircuit,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ScrollText,
  ShieldCheck,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { getAdminStats } from '../../services/platformService';
import { useAdminSearch } from './AdminSearchContext';
import { Brand } from '../Brand';

const groups = [
  {
    label: 'Main',
    links: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/users', label: 'User management', icon: Users },
      { to: '/admin/restaurants', label: 'Restaurants', icon: Store, approvals: true },
    ],
  },
  {
    label: 'Management',
    links: [
      { to: '/admin/staff', label: 'Staff accounts', icon: ShieldCheck },
      { to: '/admin/riders', label: 'Delivery riders', icon: Bike },
      { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    ],
  },
  {
    label: 'Insights',
    links: [
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/admin/ai-evaluation', label: 'AI evaluation', icon: BrainCircuit },
      { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
    ],
  },
];

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onClose: () => void;
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AdminSidebar({ collapsed, mobileOpen, onClose }: AdminSidebarProps) {
  const { user, logout } = useAuth();
  const { setPage } = useAdminSearch();
  const navigate = useNavigate();
  const statsQuery = useQuery({ queryKey: ['admin-stats'], queryFn: getAdminStats });
  const pending = statsQuery.data?.pendingRestaurants ?? 0;

  function signOut() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <aside
      aria-label="Administrator navigation"
      className={`admin-sidebar${collapsed ? ' admin-sidebar--collapsed' : ''}${mobileOpen ? ' admin-sidebar--mobile-open' : ''}`}
    >
      <div className="admin-sidebar-brand">
        <Brand to="/admin" />
        <span className="admin-brand-subtitle">Administration Console</span>
        <button
          aria-label="Close navigation"
          className="admin-sidebar-close"
          onClick={onClose}
          type="button"
        >
          <X size={19} />
        </button>
      </div>

      <nav className="admin-sidebar-nav" aria-label="Admin sections">
        {groups.map((group) => (
          <section aria-label={group.label} className="admin-nav-group" key={group.label}>
            <h2 className="admin-nav-group-title">{group.label}</h2>
            {group.links.map(({ to, label, icon: Icon, end, approvals }) => (
              <NavLink
                aria-label={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `admin-nav-link${isActive ? ' admin-nav-link--active' : ''}`
                }
                end={end}
                key={to}
                onClick={() => {
                  setPage(1);
                  onClose();
                }}
                title={collapsed ? label : undefined}
                to={to}
              >
                <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
                <span className="admin-nav-label">{label}</span>
                {approvals && pending > 0 && (
                  <span className="admin-nav-count" title={`${pending} pending approvals`}>
                    {pending > 99 ? '99+' : pending}
                  </span>
                )}
              </NavLink>
            ))}
          </section>
        ))}
      </nav>

      <div className="admin-sidebar-account">
        <div className="admin-sidebar-profile">
          <span className="admin-avatar admin-avatar--sidebar" aria-hidden="true">
            {initials(user?.fullName ?? 'Administrator')}
          </span>
          <span className="admin-sidebar-user-copy">
            <strong>{user?.fullName ?? 'Administrator'}</strong>
            <small>Administrator</small>
          </span>
        </div>
        <button className="admin-signout-link" onClick={signOut} type="button">
          <LogOut aria-hidden="true" size={18} />
          <span className="admin-nav-label">Sign out</span>
        </button>
      </div>
    </aside>
  );
}