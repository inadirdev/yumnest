import type { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import { UserSessionRegistry } from '../users/user-session-registry.service';
import { UsersService } from '../users/users.service';
import { OrderEvents } from './order-events';
import { OrdersGateway } from './orders.gateway';

describe('OrdersGateway account status', () => {
  const usersService = { findById: jest.fn() };
  const jwtService = { verify: jest.fn(() => ({ sub: 'user-id' })) };
  const sessions = {
    register: jest.fn(),
    unregister: jest.fn(),
  };
  const gateway = new OrdersGateway(
    { subscribe: jest.fn() } as unknown as OrderEvents,
    jwtService as unknown as JwtService,
    usersService as unknown as UsersService,
    sessions as unknown as UserSessionRegistry,
  );

  function createSocket() {
    return {
      id: 'socket-id',
      handshake: { auth: { token: 'valid-token' } },
      join: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    };
  }

  beforeEach(() => jest.clearAllMocks());

  it('rejects a new connection for an inactive account', async () => {
    usersService.findById.mockResolvedValue({ isActive: false });
    const socket = createSocket();

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalled();
    expect(socket.join).not.toHaveBeenCalled();
    expect(sessions.register).not.toHaveBeenCalled();
  });

  it('removes a socket if the account is deactivated during the handshake', async () => {
    usersService.findById
      .mockResolvedValueOnce({ isActive: true })
      .mockResolvedValueOnce({ isActive: false });
    const socket = createSocket();

    await gateway.handleConnection(socket as unknown as Socket);

    expect(socket.join).toHaveBeenCalledWith('user:user-id');
    expect(sessions.register).toHaveBeenCalledWith(
      'user-id',
      'socket-id',
      expect.any(Function),
    );
    expect(sessions.unregister).toHaveBeenCalledWith('socket-id');
    expect(socket.disconnect).toHaveBeenCalled();
  });
});