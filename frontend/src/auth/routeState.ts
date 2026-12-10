import type { UserRole } from '../types/auth';

export function getFromLocation(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return null;
  }
  const from = state.from;
  if (typeof from !== 'object' || from === null || !('pathname' in from)) {
    return null;
  }

  const pathname = from.pathname;
  if (
    typeof pathname !== 'string' ||
    !pathname.startsWith('/') ||
    pathname.startsWith('//')
  ) {
    return null;
  }

  const search = 'search' in from && typeof from.search === 'string' ? from.search : '';
  const hash = 'hash' in from && typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}

export function getLoginDestination(role: UserRole, state: unknown): string {
  const destination = getFromLocation(state);
  const pathname = destination?.split(/[?#]/, 1)[0];

  if (role === 'CUSTOMER') {
    if (
      destination &&
      (pathname === '/account' ||
        pathname === '/checkout' ||
        pathname === '/orders' ||
        pathname?.startsWith('/orders/'))
    ) {
      return destination;
    }
    return '/account';
  }

  if (role === 'RESTAURANT') {
    return pathname === '/restaurant-dashboard'
      ? destination ?? '/restaurant-dashboard'
      : '/restaurant-dashboard';
  }

  return '/';
}
