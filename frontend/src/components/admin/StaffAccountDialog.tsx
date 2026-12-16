import { Eye, EyeOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { CreateStaffUserInput } from '../../services/platformService';

const phonePattern = /^(?=(?:\D*\d){7,15}\D*$)\+?[0-9][0-9\s().-]*[0-9]$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function StaffAccountDialog({
  busy,
  error,
  onClose,
  onSubmit,
}: {
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: CreateStaffUserInput) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [input, setInput] = useState<CreateStaffUserInput>({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'RESTAURANT',
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!input.fullName.trim()) errors.fullName = 'Enter the staff member’s full name.';
    if (!emailPattern.test(input.email.trim())) errors.email = 'Enter a valid email address.';
    if (input.password.length < 8) errors.password = 'Use at least 8 characters.';
    if (new TextEncoder().encode(input.password).length > 72) {
      errors.password = 'Password must be no more than 72 UTF-8 bytes.';
    }
    if (input.phone?.trim() && !phonePattern.test(input.phone.trim())) {
      errors.phone = 'Enter a valid phone number.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    await onSubmit({
      ...input,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() || undefined,
    });
  }

  return (
    <dialog
      aria-describedby="staff-dialog-intro"
      aria-labelledby="staff-dialog-title"
      className="admin-dialog admin-form-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="admin-dialog-header">
        <div>
          <p className="admin-eyebrow">Team access</p>
          <h2 id="staff-dialog-title">Create staff account</h2>
          <p id="staff-dialog-intro">Add an authorized team member to Yumnest.</p>
        </div>
        <button aria-label="Close dialog" className="admin-icon-button" disabled={busy} onClick={onClose} type="button">
          <X size={19} />
        </button>
      </div>
      <form className="admin-form" noValidate onSubmit={(event) => void submit(event)}>
        <label className="admin-form-field">
          <span>Full name <b aria-hidden="true">*</b></span>
          <input
            autoComplete="name"
            maxLength={150}
            onChange={(event) => setInput({ ...input, fullName: event.target.value })}
            required
            value={input.fullName}
          />
          {fieldErrors.fullName && <small className="admin-field-error">{fieldErrors.fullName}</small>}
        </label>
        <label className="admin-form-field">
          <span>Email address <b aria-hidden="true">*</b></span>
          <input
            autoComplete="email"
            maxLength={255}
            onChange={(event) => setInput({ ...input, email: event.target.value })}
            required
            type="email"
            value={input.email}
          />
          {fieldErrors.email && <small className="admin-field-error">{fieldErrors.email}</small>}
        </label>
        <label className="admin-form-field">
          <span>Initial password <b aria-hidden="true">*</b></span>
          <span className="admin-password-input">
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              onChange={(event) => setInput({ ...input, password: event.target.value })}
              required
              type={showPassword ? 'text' : 'password'}
              value={input.password}
            />
            <button
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              type="button"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
          <small className="admin-field-hint">At least 8 characters; maximum 72 UTF-8 bytes.</small>
          {fieldErrors.password && <small className="admin-field-error">{fieldErrors.password}</small>}
        </label>
        <label className="admin-form-field">
          <span>Phone number <small>(optional)</small></span>
          <input
            autoComplete="tel"
            maxLength={32}
            onChange={(event) => setInput({ ...input, phone: event.target.value })}
            type="tel"
            value={input.phone}
          />
          {fieldErrors.phone && <small className="admin-field-error">{fieldErrors.phone}</small>}
        </label>
        <label className="admin-form-field">
          <span>Account role <b aria-hidden="true">*</b></span>
          <select
            onChange={(event) => setInput({ ...input, role: event.target.value as CreateStaffUserInput['role'] })}
            value={input.role}
          >
            <option value="RESTAURANT">Restaurant owner</option>
            <option value="DELIVERY">Delivery rider</option>
            <option value="ADMIN">Administrator</option>
          </select>
        </label>
        {error && <p className="admin-inline-error" role="alert">{error}</p>}
        <div className="admin-dialog-actions">
          <button className="admin-button admin-button--secondary" disabled={busy} onClick={onClose} type="button">
            Cancel
          </button>
          <button className="admin-button admin-button--primary" disabled={busy} type="submit">
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </div>
      </form>
    </dialog>
  );
}