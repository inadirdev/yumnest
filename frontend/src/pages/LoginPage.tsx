import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Bike,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../auth/useAuth';
import { getLoginDestination } from '../auth/routeState';
import { getApiErrorMessage } from '../lib/apiError';
import type { LoginCredentials, UserRole } from '../types/auth';

const loginCopy: Record<
  UserRole,
  { label: string; eyebrow: string; heading: string; intro: string }
> = {
  CUSTOMER: {
    label: 'Customer',
    eyebrow: 'Welcome back',
    heading: 'Your table is waiting.',
    intro: 'Sign in to your Yumnest customer account.',
  },
  RESTAURANT: {
    label: 'Restaurant owner',
    eyebrow: 'Restaurant portal',
    heading: 'Your restaurant, ready to serve.',
    intro: 'Sign in with the restaurant account assigned to you by Yumnest.',
  },
  DELIVERY: {
    label: 'Delivery rider',
    eyebrow: 'Rider portal',
    heading: 'Ready for your next delivery?',
    intro: 'Sign in with the rider account assigned to you by Yumnest.',
  },
  ADMIN: {
    label: 'Admin',
    eyebrow: 'Yumnest administration',
    heading: 'Welcome to your workspace.',
    intro: 'Sign in with your assigned administrator account.',
  },
};

const signInOptions: { role: UserRole; path: string }[] = [
  { role: 'CUSTOMER', path: '/login' },
  { role: 'RESTAURANT', path: '/owner/login' },
  { role: 'DELIVERY', path: '/rider/login' },
  { role: 'ADMIN', path: '/admin/login' },
];

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(255, 'Email must be 255 characters or fewer.'),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(72, 'Password must be no more than 72 characters.')
    .refine(
      (password) => new TextEncoder().encode(password).length <= 72,
      'Password must use no more than 72 UTF-8 bytes.',
    ),
});

export function LoginPage({ role }: { role: UserRole }) {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = loginCopy[role];
  const RoleIcon =
    role === 'ADMIN'
      ? ShieldCheck
      : role === 'RESTAURANT'
        ? Store
        : role === 'DELIVERY'
          ? Bike
          : LockKeyhole;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentials>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(credentials: LoginCredentials) {
    setFormError(null);
    try {
      const user = await login({
        ...credentials,
        email: credentials.email.trim(),
      });
      if (user.role !== role) {
        logout();
        setFormError(
          `This sign-in page is for ${copy.label.toLowerCase()} accounts. Choose the page that matches your account.`,
        );
        return;
      }
      navigate(getLoginDestination(user.role, location.state), {
        replace: true,
      });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'We could not sign you in. Please try again.'));
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="auth-icon" aria-hidden="true">
          <RoleIcon size={23} />
        </span>
        <span className="eyebrow">{copy.eyebrow}</span>
        <h1>{copy.heading}</h1>
        <p className="auth-intro">{copy.intro}</p>

        <form className="auth-form" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="auth-field">
            <label htmlFor="login-email">Email address</label>
            <span className="auth-input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                autoComplete="email"
                id="login-email"
                maxLength={255}
                type="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                {...register('email')}
              />
            </span>
            {errors.email && (
              <span className="auth-field-error" id="login-email-error">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Password</label>
            <span className="auth-input-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                autoComplete="current-password"
                id="login-password"
                maxLength={72}
                type="password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                {...register('password')}
              />
            </span>
            {errors.password && (
              <span className="auth-field-error" id="login-password-error">
                {errors.password.message}
              </span>
            )}
          </div>

          {formError && (
            <p className="auth-form-error" role="alert">
              {formError}
            </p>
          )}

          <button className="button button-green auth-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Signing in…' : 'Sign in'}
            {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>

        {role === 'CUSTOMER' && (
          <p className="auth-switch">
            New to Yumnest? <Link to="/register">Create a customer account</Link>
          </p>
        )}

        <nav className="auth-role-options" aria-label="Sign-in pages">
          <span>Choose your sign-in</span>
          <div className="auth-role-options-list">
            {signInOptions.map((option) => (
              <Link
                aria-current={option.role === role ? 'page' : undefined}
                key={option.role}
                to={option.path}
              >
                {loginCopy[option.role].label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </section>
  );
}
