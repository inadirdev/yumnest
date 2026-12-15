import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { useAuth } from '../auth/useAuth';
import { getAccessToken } from '../auth/tokenStorage';

export function useOrderLiveUpdates() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  useEffect(() => {
    const token = getAccessToken();
    if (!user || !token) return;
    const socket = io('http://localhost:3000/orders', {
      auth: { token },
      transports: ['websocket'],
    });
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order-details'] });
      void queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['my-deliveries'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    socket.on('order.status', refresh);
    return () => {
      socket.off('order.status', refresh);
      socket.close();
    };
  }, [queryClient, user]);
}
