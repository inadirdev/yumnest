import type { UserRole } from '../types/auth';

const loginPaths: Record<UserRole, string> = {
  CUSTOMER: '/login',
  RESTAURANT: '/owner/login',
  DELIVERY: '/rider/login',
  ADMIN: '/admin/login',
};

export function getRoleLoginPath(role: UserRole): string {
  return loginPaths[role];
}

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
        pathname === '/reservations' ||
        pathname?.startsWith('/orders/'))
    ) {
      return destination;
    }
    return '/account';
  }

  if (role === 'RESTAURANT') {
    return pathname === '/restaurant-dashboard' ||
      pathname?.startsWith('/restaurant-dashboard/')
      ? destination ?? '/restaurant-dashboard'
      : '/restaurant-dashboard';
  }

  if (role === 'DELIVERY') {
    return pathname === '/delivery' ? destination ?? '/delivery' : '/delivery';
  }

  if (role === 'ADMIN') {
    return pathname === '/admin' ? destination ?? '/admin' : '/admin';
  }

  return '/';
}
