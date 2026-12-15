import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '../auth/useAuth';
import { getApiErrorMessage } from '../lib/apiError';
import { isValidContactPhone } from '../lib/phone';

const registrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(150, 'Name must be 150 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(255, 'Email must be 255 characters or fewer.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .max(72, 'Password must be no more than 72 characters.')
    .refine(
      (password) => new TextEncoder().encode(password).length <= 72,
      'Password must use no more than 72 UTF-8 bytes.',
    ),
  phone: z
    .string()
    .trim()
    .max(32, 'Phone number must be 32 characters or fewer.')
    .refine(
      (phone) => phone.length === 0 || isValidContactPhone(phone),
      'Enter a valid phone number, or leave this blank.',
    ),
});

type RegisterFormValues = z.infer<typeof registrationSchema>;

export function RegisterPage() {
  const { register: registerCustomer, login } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: { fullName: '', email: '', password: '', phone: '' },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFormError(null);
    try {
      await registerCustomer({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone?.trim() || undefined,
      });
      try {
        await login({
          email: values.email.trim(),
          password: values.password,
        });
      } catch (error) {
        toast.success('Your account is ready. Sign in to see and track your orders.');
        navigate('/login', { replace: true });
        setFormError(
          getApiErrorMessage(error, 'Sign in to open your orders.'),
        );
        return;
      }
      toast.success('Your account is ready. You can see and track your orders here.');
      navigate('/orders', { replace: true });
    } catch (error) {
      setFormError(
        getApiErrorMessage(error, 'We could not create your account. Please try again.'),
      );
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="auth-icon" aria-hidden="true">
          <UserRound size={23} />
        </span>
        <span className="eyebrow">Make yourself at home</span>
        <h1>A little more Yumnest.</h1>
        <p className="auth-intro">
          Create your customer account to place orders, see their status, and
          track each one by its order ID.
        </p>

        <form className="auth-form" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="auth-field">
            <label htmlFor="register-name">Full name</label>
            <span className="auth-input-wrap">
              <UserRound size={17} aria-hidden="true" />
              <input
                autoComplete="name"
                id="register-name"
                maxLength={150}
                type="text"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'register-name-error' : undefined}
                {...register('fullName')}
              />
            </span>
            {errors.fullName && (
              <span className="auth-field-error" id="register-name-error">
                {errors.fullName.message}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="register-email">Email address</label>
            <span className="auth-input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                autoComplete="email"
                id="register-email"
                maxLength={255}
                type="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                {...register('email')}
              />
            </span>
            {errors.email && (
              <span className="auth-field-error" id="register-email-error">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="register-password">Password</label>
            <span className="auth-input-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                autoComplete="new-password"
                id="register-password"
                maxLength={72}
                type="password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'register-password-error' : 'register-password-hint'}
                {...register('password')}
              />
            </span>
            <span className="auth-field-hint" id="register-password-hint">
              At least 8 characters; maximum 72 UTF-8 bytes.
            </span>
            {errors.password && (
              <span className="auth-field-error" id="register-password-error">
                {errors.password.message}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="register-phone">Phone <span>(optional)</span></label>
            <span className="auth-input-wrap">
              <Phone size={17} aria-hidden="true" />
              <input
                autoComplete="tel"
                id="register-phone"
                maxLength={32}
                type="tel"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                {...register('phone')}
              />
            </span>
            {errors.phone && (
              <span className="auth-field-error" id="register-phone-error">
                {errors.phone.message}
              </span>
            )}
          </div>

          {formError && (
            <p className="auth-form-error" role="alert">
              {formError}
            </p>
          )}

          <button className="button button-green auth-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Creating account…' : 'Create account'}
            {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </section>
  );
}
