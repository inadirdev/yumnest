import { UserSessionRegistry } from './user-session-registry.service';

describe('UserSessionRegistry', () => {
  it('disconnects every live socket for a deactivated account', () => {
    const registry = new UserSessionRegistry();
    const first = jest.fn();
    const second = jest.fn();
    registry.register('user-id', 'socket-1', first);
    registry.register('user-id', 'socket-2', second);

    registry.disconnectUser('user-id');

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('allows disconnected sockets to be removed without affecting other users', () => {
    const registry = new UserSessionRegistry();
    const removed = jest.fn();
    const remaining = jest.fn();
    registry.register('user-a', 'socket-a', removed);
    registry.register('user-b', 'socket-b', remaining);
    registry.unregister('socket-a');

    registry.disconnectUser('user-a');
    registry.disconnectUser('user-b');

    expect(removed).not.toHaveBeenCalled();
    expect(remaining).toHaveBeenCalledTimes(1);
  });
});