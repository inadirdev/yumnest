import { Injectable } from '@nestjs/common';

@Injectable()
export class UserSessionRegistry {
  private readonly disconnectors = new Map<string, Map<string, () => void>>();

  register(userId: string, sessionId: string, disconnect: () => void) {
    const sessions = this.disconnectors.get(userId) ?? new Map();
    sessions.set(sessionId, disconnect);
    this.disconnectors.set(userId, sessions);
  }

  unregister(sessionId: string) {
    for (const [userId, sessions] of this.disconnectors) {
      sessions.delete(sessionId);
      if (sessions.size === 0) this.disconnectors.delete(userId);
    }
  }

  disconnectUser(userId: string) {
    const sessions = this.disconnectors.get(userId);
    if (!sessions) return;
    this.disconnectors.delete(userId);
    for (const disconnect of sessions.values()) disconnect();
  }
}