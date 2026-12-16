import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { useAdminSearch } from './AdminSearchContext';

const routeTitles: Record<string, string> = {
  '/admin': 'Dashboard overview',
  '/admin/users': 'User management',
  '/admin/restaurants': 'Restaurants',
  '/admin/staff': 'Staff accounts',
  '/admin/riders': 'Delivery riders',
  '/admin/analytics': 'Platform analytics',
  '/admin/ai-evaluation': 'AI recommender evaluation',
  '/admin/audit-logs': 'Audit logs',
};

const searchableRoutes = new Set([
  '/admin/users',
  '/admin/restaurants',
  '/admin/staff',
  '/admin/riders',
  '/admin/audit-logs',
]);

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface AdminHeaderProps {
  collapsed: boolean;
  onToggleSidebar: () => void;
}

export function AdminHeader({ collapsed, onToggleSidebar }: AdminHeaderProps) {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { searchTerm, setSearchTerm } = useAdminSearch();
  const [refreshing, setRefreshing] = useState(false);
  const title = routeTitles[pathname] ?? 'Administration';
  const showSearch = searchableRoutes.has(pathname);

  async function refreshPage() {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] }),
        queryClient.invalidateQueries({ queryKey: ['audit-logs'] }),
        queryClient.invalidateQueries({ queryKey: ['recommendation-evaluation'] }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  function signOut() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <header className="admin-header">
      <div className="admin-header-main">
        <button
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="admin-icon-button admin-sidebar-toggle"
          onClick={onToggleSidebar}
          type="button"
        >
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          <Menu className="admin-mobile-menu-icon" size={20} />
        </button>
        <div className="admin-header-title-group">
          <div className="admin-breadcrumbs">
            <Link to="/admin">Administration</Link>
            {pathname !== '/admin' && <ChevronRight aria-hidden="true" size={14} />}
            {pathname !== '/admin' && <span>{title}</span>}
          </div>
          <h1>{title}</h1>
        </div>
        <div className="admin-header-actions">
          {showSearch && (
            <label className="admin-header-search">
              <Search aria-hidden="true" size={17} />
              <input
                aria-label={`Search ${title.toLowerCase()}`}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={`Search ${title.toLowerCase()}…`}
                type="search"
                value={searchTerm}
              />
            </label>
          )}
          <button
            aria-label="Refresh current admin data"
            className="admin-icon-button admin-refresh-button"
            disabled={refreshing}
            onClick={() => void refreshPage()}
            title="Refresh data"
            type="button"
          >
            <RefreshCw className={refreshing ? 'admin-spin' : ''} size={18} />
            <span>Refresh</span>
          </button>
          <details className="admin-profile-menu">
            <summary aria-label="Open administrator profile menu">
              <span className="admin-avatar" aria-hidden="true">
                {getInitials(user?.fullName ?? 'Administrator')}
              </span>
              <span className="admin-profile-summary">
                <strong>{user?.fullName ?? 'Administrator'}</strong>
                <small>Administrator</small>
              </span>
              <ChevronDown aria-hidden="true" size={15} />
            </summary>
            <div className="admin-profile-dropdown">
              <div className="admin-profile-dropdown-user">
                <strong>{user?.fullName}</strong>
                <span>{user?.email}</span>
                <span className="admin-role-badge">Administrator</span>
              </div>
              <button onClick={signOut} type="button">
                <LogOut aria-hidden="true" size={16} /> Sign out
              </button>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}