export const CONTACT_PHONE_PATTERN =
  /^(?=(?:\D*\d){7,15}\D*$)\+?[0-9][0-9\s().-]*[0-9]$/;

export const CONTACT_PHONE_MESSAGE = 'phone must be a valid phone number';

export function emptyPhoneToNull(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}
