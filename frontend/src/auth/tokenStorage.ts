export const ACCESS_TOKEN_KEY = 'yumnest.accessToken';
export const AUTH_UNAUTHORIZED_EVENT = 'yumnest:unauthorized';

export function getAccessToken(): string | null {
  return typeof window === 'undefined'
    ? null
    : window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}
