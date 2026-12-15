const CONTACT_PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*[0-9]$/;

export function isValidContactPhone(value: string): boolean {
  const trimmed = value.trim();
  const digitCount = trimmed.replace(/\D/g, '').length;
  return (
    trimmed.length > 0 &&
    trimmed.length <= 32 &&
    digitCount >= 7 &&
    digitCount <= 15 &&
    CONTACT_PHONE_PATTERN.test(trimmed)
  );
}
