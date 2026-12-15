import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LogOut, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { getNotifications } from '../services/platformService';
import './platform.css';

export function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return null;
  }

  function signOut() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <section className="auth-page">
      <div className="account-card">
        <span className="auth-icon" aria-hidden="true">
          <UserRound size={23} />
        </span>
        <span className="eyebrow">Your Yumnest</span>
        <h1>Welcome, {user.fullName.split(' ')[0]}.</h1>
        <p className="auth-intro">Your profile details are securely loaded from your account.</p>

        <dl className="account-details">
          <div>
            <dt>Name</dt>
            <dd>{user.fullName}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{user.phone || 'Not provided'}</dd>
          </div>
          <div>
            <dt>Account type</dt>
            <dd>Customer</dd>
          </div>
        </dl>

        <NotificationList />
        <Link className="button button-green account-orders" to="/orders">
          View your orders
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link className="button button-outline account-orders" to="/reservations">
          Reserve a table
        </Link>
        <button className="account-logout" onClick={signOut} type="button">
          <LogOut size={16} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </section>
  );
}

function NotificationList() {
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
  });
  const items = notificationsQuery.data ?? [];
  if (items.length === 0) return null;
  return (
    <div className="platform-card">
      <span className="eyebrow">Updates</span>
      {items.slice(0, 5).map((item) => (
        <p key={item.id}>
          <strong>{item.subject}</strong> {item.body}
        </p>
      ))}
    </div>
  );
}
