import { ChevronDown, Menu, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { initials } from '../../lib/initials';

export function DeliveryHeader({ title, onToggle, onRefresh, refreshing }: {
  title: string;
  onToggle: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { user } = useAuth();
  return (
    <header className="role-topbar delivery-topbar">
      <div className="role-topbar-leading">
        <button aria-label="Toggle navigation" className="role-icon-button role-menu-toggle" onClick={onToggle} type="button"><Menu size={19} /></button>
        <div className="role-topbar-title"><p>Rider workspace <span>/</span> {title}</p><h1>{title}</h1></div>
      </div>
      <div className="role-topbar-actions">
        <button aria-label="Refresh deliveries" className="role-icon-button" disabled={refreshing} onClick={onRefresh} title="Refresh" type="button"><RefreshCw className={refreshing ? 'is-spinning' : ''} size={17} /></button>
        <details className="role-user-menu">
          <summary aria-label="Open profile menu"><span className="role-user-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</span><span className="role-user-menu-copy"><strong>{user?.fullName}</strong><small>Delivery Rider</small></span><ChevronDown aria-hidden="true" size={15} /></summary>
          <div className="role-user-menu-panel"><Link to="/delivery/profile">My profile</Link><Link to="/delivery/ratings">My ratings</Link></div>
        </details>
      </div>
    </header>
  );
}