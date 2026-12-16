import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { DeliveryBottomNav } from '../components/delivery/DeliveryBottomNav';
import { DeliveryHeader } from '../components/delivery/DeliveryHeader';
import { DeliverySidebar } from '../components/delivery/DeliverySidebar';
import { getAvailableDeliveries, getMyDeliveries } from '../services/orderService';
import '../styles/role-workspaces.css';
import '../styles/delivery.css';

const titles: Array<[string, string]> = [
  ['/delivery/available', 'Available Deliveries'],
  ['/delivery/active', 'Active Deliveries'],
  ['/delivery/history', 'Delivery History'],
  ['/delivery/ratings', 'My Ratings'],
  ['/delivery/profile', 'My Profile'],
  ['/delivery', 'Dashboard'],
];

export function DeliveryLayout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const jobsQuery = useQuery({
    queryKey: ['my-deliveries', user?.id],
    queryFn: getMyDeliveries,
    enabled: Boolean(user),
    refetchInterval: 5_000,
  });
  const availableQuery = useQuery({
    queryKey: ['available-deliveries', user?.id],
    queryFn: getAvailableDeliveries,
    enabled: Boolean(user),
    refetchInterval: 8_000,
  });
  const jobs = jobsQuery.data ?? [];
  const activeCount = jobs.filter((job) => job.status === 'ASSIGNED' || job.status === 'PICKED_UP').length;
  const title = titles.find(([path]) => path === pathname || (path !== '/delivery' && pathname.startsWith(`${path}/`)))?.[1] ?? 'Rider Workspace';
  const refreshing = jobsQuery.isFetching || availableQuery.isFetching;
  const counts = useMemo(() => ({ activeCount, availableCount: availableQuery.data?.length ?? 0 }), [activeCount, availableQuery.data?.length]);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-deliveries'] }),
      queryClient.invalidateQueries({ queryKey: ['available-deliveries'] }),
      queryClient.invalidateQueries({ queryKey: ['my-rider-score'] }),
    ]);
  }

  return (
    <div className={`role-workspace delivery-workspace${collapsed ? ' role-workspace--collapsed' : ''}`}>
      {mobileOpen && <button aria-label="Close navigation" className="role-mobile-scrim" onClick={() => setMobileOpen(false)} type="button" />}
      <DeliverySidebar collapsed={collapsed} mobileOpen={mobileOpen} availableCount={counts.availableCount} activeCount={activeCount} onClose={() => setMobileOpen(false)} />
      <div className="role-main-column">
        <DeliveryHeader onRefresh={() => void refresh()} onToggle={() => window.matchMedia('(max-width: 900px)').matches ? setMobileOpen((open) => !open) : setCollapsed((value) => !value)} refreshing={refreshing} title={title} />
        <main className="role-main-content" id="delivery-main-content"><Outlet /></main>
      </div>
      <DeliveryBottomNav availableCount={counts.availableCount} activeCount={activeCount} />
    </div>
  );
}