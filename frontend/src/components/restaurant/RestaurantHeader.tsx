import { ChevronDown, Menu, RefreshCw, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { useRestaurantWorkspace } from '../../contexts/RestaurantWorkspaceContext';
import { initials } from '../../lib/initials';

export function RestaurantHeader({
  title,
  onToggleSidebar,
  onRefresh,
  refreshing,
}: {
  title: string;
  onToggleSidebar: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { user } = useAuth();
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  return (
    <header className="role-topbar restaurant-topbar">
      <div className="role-topbar-leading">
        <button aria-label="Toggle sidebar" className="role-icon-button role-menu-toggle" onClick={onToggleSidebar} type="button"><Menu size={19} /></button>
        <div className="role-topbar-title">
          <p>Restaurant workspace <span>/</span> {title}</p>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="role-topbar-actions">
        <label className="restaurant-select-control">
          <Store aria-hidden="true" size={16} />
          <span className="sr-only">Select restaurant</span>
          <select aria-label="Select restaurant" onChange={(event) => selectRestaurant(event.target.value)} value={selectedRestaurantId || 'all'}>
            <option value="all">All restaurants</option>
            {restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={15} />
        </label>
        <button aria-label="Refresh workspace data" className="role-icon-button" disabled={refreshing} onClick={onRefresh} title="Refresh" type="button">
          <RefreshCw className={refreshing ? 'is-spinning' : ''} size={17} />
        </button>
        <details className="role-user-menu">
          <summary aria-label="Open profile menu">
            <span className="role-user-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</span>
            <span className="role-user-menu-copy"><strong>{user?.fullName}</strong><small>Restaurant Owner</small></span>
            <ChevronDown aria-hidden="true" size={15} />
          </summary>
          <div className="role-user-menu-panel">
            <Link to="/restaurant-dashboard/profile">Account profile</Link>
            <button onClick={() => document.querySelector<HTMLButtonElement>('.role-signout-icon')?.click()} type="button">Sign out</button>
          </div>
        </details>
      </div>
    </header>
  );
}