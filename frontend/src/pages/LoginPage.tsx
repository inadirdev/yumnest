import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../auth/useAuth';
import { getLoginDestination } from '../auth/routeState';
import { getApiErrorMessage } from '../lib/apiError';
import type { LoginCredentials } from '../types/auth';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(255),
  password: z.string().min(1, 'Enter your password.').max(72),
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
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
          <LockKeyhole size={23} />
        </span>
        <span className="eyebrow">Welcome back</span>
        <h1>Your table is waiting.</h1>
        <p className="auth-intro">Sign in to your Yumnest customer account.</p>

        <form className="auth-form" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="auth-field">
            <label htmlFor="login-email">Email address</label>
            <span className="auth-input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                autoComplete="email"
                id="login-email"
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

        <p className="auth-switch">
          New to Yumnest? <Link to="/register">Create a customer account</Link>
        </p>
      </div>
    </section>
  );
}
