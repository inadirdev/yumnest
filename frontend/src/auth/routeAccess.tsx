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
    return <RoleAccessDenied />;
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

function RoleAccessDenied() {
  return (
    <section className="auth-page">
      <div className="auth-status-card">
        <span className="auth-icon" aria-hidden="true">
          <LockKeyhole size={23} />
        </span>
        <span className="eyebrow">Account access</span>
        <h1>This area isn’t available for your account.</h1>
        <p>Sign in with a customer account to access this page.</p>
        <Link className="button button-green" to="/">
          <ArrowLeft size={17} aria-hidden="true" />
          Return home
        </Link>
      </div>
    </section>
  );
}

