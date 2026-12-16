import { useQuery } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { initials } from '../../lib/initials';
import { getMyRiderScore } from '../../services/orderService';

export function RiderProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const scoreQuery = useQuery({ queryKey: ['my-rider-score', user?.id], queryFn: getMyRiderScore, enabled: Boolean(user) });
  function signOut() {
    logout();
    navigate('/rider/login', { replace: true });
  }
  return (
    <div className="delivery-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Account</p><h2>My profile</h2><p>Delivery rider account information and account status.</p></div></div>
      <section className="role-panel delivery-profile-card">
        <span className="delivery-profile-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</span>
        <div className="delivery-profile-fields">
          <div><span>Full name</span><strong>{user?.fullName ?? '—'}</strong></div>
          <div><span>Email address</span><strong>{user?.email ?? '—'}</strong></div>
          <div><span>Phone number</span><strong>{user?.phone || 'Not provided'}</strong></div>
          <div><span>Workspace role</span><strong>Delivery Rider</strong></div>
          <div><span>Account status</span><strong>{user?.isActive ? 'Active' : 'Inactive'}</strong></div>
          <div><span>Average rating</span><strong>{scoreQuery.data?.averageRating?.toFixed(1) ?? '—'} ({scoreQuery.data?.ratingCount ?? 0} ratings)</strong></div>
        </div>
        <p className="owner-profile-note">Profile editing is not available through the current authorized rider account API.</p>
        <button className="role-button role-button--danger" onClick={signOut} type="button"><LogOut size={16} /> Sign out</button>
      </section>
    </div>
  );
}