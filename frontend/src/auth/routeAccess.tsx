import { ArrowLeft, LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { getLoginDestination, getRoleLoginPath } from './routeState';
import type { UserRole } from '../types/auth';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, sessionError, retrySession } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <RouteStatus message="Checking your Yumnest account…" />;
  }
  if (sessionError) {
    return (
      <RouteStatus
        message={sessionError}
        action={
          <button className="button button-green" onClick={() => void retrySession()} type="button">
            Try again
          </button>
        }
      />
    );
  }
  if (!user) {
    const loginPath =
      allowedRoles.length === 1 ? getRoleLoginPath(allowedRoles[0]) : '/login';
    return <Navigate replace state={{ from: location }} to={loginPath} />;
  }
  if (!allowedRoles.includes(user.role)) {
    if (user.role !== 'CUSTOMER') {
      return <Navigate replace to={getLoginDestination(user.role, null)} />;
    }
    return <RoleAccessDenied role={user.role} />;
  }

  return <Outlet />;
}

export function GuestOnlyRoute() {
  const { user, isLoading, sessionError, retrySession } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <RouteStatus message="Checking your Yumnest account…" />;
  }
  if (sessionError) {
    return (
      <RouteStatus
        message={sessionError}
        action={
          <button className="button button-green" onClick={() => void retrySession()} type="button">
            Try again
          </button>
        }
      />
    );
  }
  if (user) {
    const destination =
      location.pathname === '/register'
        ? '/orders'
        : getLoginDestination(user.role, location.state);
    return <Navigate replace to={destination} />;
  }

  return <Outlet />;
}

function RouteStatus({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}) {
  return (
    <section className="auth-page" role="status">
      <div className="auth-status-card">
        <span className="auth-icon" aria-hidden="true">
          <LockKeyhole size={23} />
        </span>
        <p>{message}</p>
        {action}
      </div>
    </section>
  );
}

function RoleAccessDenied({ role }: { role: UserRole }) {
  const destination = {
    ADMIN: '/admin',
    RESTAURANT: '/restaurant-dashboard',
    DELIVERY: '/delivery',
    CUSTOMER: '/orders',
  }[role];
  const workspaceName = {
    ADMIN: 'administrator',
    RESTAURANT: 'restaurant owner',
    DELIVERY: 'delivery rider',
    CUSTOMER: 'customer',
  }[role];
  return (
    <section className="auth-page">
      <div className="auth-status-card">
        <span className="auth-icon" aria-hidden="true">
          <LockKeyhole size={23} />
        </span>
        <span className="eyebrow">Account access</span>
        <h1>This area isn’t available for your account.</h1>
        <p>Return to your {workspaceName} workspace to continue.</p>
        <Link className="button button-green" to={destination}>
          <ArrowLeft size={17} aria-hidden="true" />
          Open my workspace
        </Link>
      </div>
    </section>
  );
}

