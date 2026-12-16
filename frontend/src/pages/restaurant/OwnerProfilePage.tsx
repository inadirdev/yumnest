import { useAuth } from '../../auth/useAuth';
import { initials } from '../../lib/initials';

export function OwnerProfilePage() {
  const { user } = useAuth();
  return (
    <div className="restaurant-page">
      <div className="role-page-heading"><div><p className="role-page-eyebrow">Account</p><h2>My profile</h2><p>Your authenticated restaurant owner account details.</p></div></div>
      <section className="role-panel owner-profile-card">
        <span className="owner-profile-avatar" aria-hidden="true">{initials(user?.fullName ?? '')}</span>
        <div className="owner-profile-fields">
          <div><span>Full name</span><strong>{user?.fullName ?? '—'}</strong></div>
          <div><span>Email address</span><strong>{user?.email ?? '—'}</strong></div>
          <div><span>Phone number</span><strong>{user?.phone || 'Not provided'}</strong></div>
          <div><span>Workspace role</span><strong>Restaurant Owner</strong></div>
          <div><span>Account status</span><strong>{user?.isActive ? 'Active' : 'Inactive'}</strong></div>
        </div>
        <p className="owner-profile-note">Profile editing is not exposed by the current authorized account API.</p>
      </section>
    </div>
  );
}