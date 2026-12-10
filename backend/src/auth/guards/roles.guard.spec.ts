import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../users/entities/user.entity';
import { Roles, ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('allows a user whose role is explicitly permitted', () => {
    const handler = () => undefined;
    Reflect.defineMetadata(ROLES_KEY, [UserRole.ADMIN], handler);

    expect(
      guard.canActivate(createContext(handler, createUser(UserRole.ADMIN))),
    ).toBe(true);
  });

  it('denies users without a required role', () => {
    const handler = () => undefined;
    Roles(UserRole.ADMIN)(
      {},
      'adminOnly',
      { value: handler } as PropertyDescriptor,
    );

    expect(
      guard.canActivate(createContext(handler, createUser(UserRole.CUSTOMER))),
    ).toBe(false);
    expect(guard.canActivate(createContext(handler))).toBe(false);
  });

  it('does not impose a role restriction when no Roles metadata is present', () => {
    expect(
      guard.canActivate(createContext(() => undefined, createUser())),
    ).toBe(true);
  });
});

function createContext(
  handler: () => void,
  user?: AuthenticatedUser,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as ExecutionContext;
}

function createUser(role = UserRole.ADMIN): AuthenticatedUser {
  return {
    id: 'user-id',
    fullName: 'Alex Customer',
    email: 'alex@example.com',
    phone: null,
    role,
    isActive: true,
  };
}
