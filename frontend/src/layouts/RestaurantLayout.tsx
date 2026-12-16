import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { RestaurantHeader } from '../components/restaurant/RestaurantHeader';
import { RestaurantSidebar } from '../components/restaurant/RestaurantSidebar';
import { RestaurantWorkspaceContext } from '../contexts/RestaurantWorkspaceContext';
import { getKitchenOrders } from '../services/orderService';
import { getMyRestaurants } from '../services/restaurantManagementService';
import { getRestaurantReservations } from '../services/platformService';
import '../styles/role-workspaces.css';
import '../styles/restaurant.css';

const pageTitles: Array<[string, string]> = [
  ['/restaurant-dashboard/restaurants', 'My Restaurants'],
  ['/restaurant-dashboard/orders', 'Kitchen Orders'],
  ['/restaurant-dashboard/menu', 'Menu Management'],
  ['/restaurant-dashboard/offers', 'Offers & Discounts'],
  ['/restaurant-dashboard/tables', 'Tables & QR Codes'],
  ['/restaurant-dashboard/reservations', 'Reservations'],
  ['/restaurant-dashboard/sales', 'Sales & Analytics'],
  ['/restaurant-dashboard/reviews', 'Customer Reviews'],
  ['/restaurant-dashboard/profile', 'My Profile'],
  ['/restaurant-dashboard', 'Dashboard'],
];

export function RestaurantLayout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selection, setSelection] = useState<{ ownerId: string; value: string | null }>(() => ({
    ownerId: user?.id ?? '',
    value: user ? localStorage.getItem(`yumnest.owner.restaurant.${user.id}`) : null,
  }));
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants', user?.id],
    queryFn: getMyRestaurants,
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const restaurants = useMemo(() => restaurantsQuery.data ?? [], [restaurantsQuery.data]);
  const savedSelection = selection.ownerId === user?.id
    ? selection.value
    : user ? localStorage.getItem(`yumnest.owner.restaurant.${user.id}`) : null;
  const selectedRestaurantId = savedSelection === 'all'
    ? ''
    : savedSelection && restaurants.some((restaurant) => restaurant.id === savedSelection)
      ? savedSelection
      : restaurantsQuery.isSuccess ? restaurants[0]?.id ?? '' : '';
  const ordersQuery = useQuery({
    queryKey: ['kitchen-orders', user?.id],
    queryFn: getKitchenOrders,
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });
  const pendingOrders = (ordersQuery.data ?? []).filter((order) =>
    order.status === 'PENDING',
  ).length;
  const reservationIds = selectedRestaurantId ? [selectedRestaurantId] : restaurants.map((restaurant) => restaurant.id);
  const reservationsQuery = useQuery({
    queryKey: ['owner-pending-reservations', user?.id, reservationIds],
    queryFn: async () => (await Promise.all(reservationIds.map(getRestaurantReservations))).flat(),
    enabled: reservationIds.length > 0,
    refetchInterval: 30_000,
  });
  const pendingReservations = (reservationsQuery.data ?? []).filter((reservation) => reservation.status === 'PENDING').length;

  const selectRestaurant = useCallback((id: string) => {
    const value = id || 'all';
    setSelection({ ownerId: user?.id ?? '', value });
    if (user) localStorage.setItem(`yumnest.owner.restaurant.${user.id}`, value);
  }, [user]);
  const selectedRestaurant = restaurants.find((restaurant) => restaurant.id === selectedRestaurantId) ?? null;
  const refreshRestaurants = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-restaurants', user?.id] });
  }, [queryClient, user?.id]);
  const value = useMemo(() => ({
    restaurants,
    selectedRestaurantId,
    selectRestaurant,
    selectedRestaurant,
    restaurantsLoading: restaurantsQuery.isLoading,
    restaurantsError: restaurantsQuery.error,
    refreshRestaurants,
  }), [restaurants, selectedRestaurantId, selectRestaurant, selectedRestaurant, restaurantsQuery.isLoading, restaurantsQuery.error, refreshRestaurants]);
  const title = pageTitles.find(([path]) => pathname === path || (path !== '/restaurant-dashboard' && pathname.startsWith(`${path}/`)))?.[1] ?? 'Restaurant Workspace';

  async function refreshWorkspace() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-restaurants'] }),
      queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['managed-menu'] }),
      queryClient.invalidateQueries({ queryKey: ['offers'] }),
      queryClient.invalidateQueries({ queryKey: ['tables'] }),
      queryClient.invalidateQueries({ queryKey: ['restaurant-reservations'] }),
      queryClient.invalidateQueries({ queryKey: ['sales'] }),
    ]);
  }

  return (
    <RestaurantWorkspaceContext.Provider value={value}>
      <div className={`role-workspace restaurant-workspace${collapsed ? ' role-workspace--collapsed' : ''}`}>
        {mobileOpen && <button aria-label="Close navigation" className="role-mobile-scrim" onClick={() => setMobileOpen(false)} type="button" />}
        <RestaurantSidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} pendingOrders={pendingOrders} pendingReservations={pendingReservations} />
        <div className="role-main-column">
          <RestaurantHeader
            onRefresh={() => void refreshWorkspace()}
            onToggleSidebar={() => window.matchMedia('(max-width: 900px)').matches ? setMobileOpen((open) => !open) : setCollapsed((value) => !value)}
            refreshing={restaurantsQuery.isFetching || ordersQuery.isFetching}
            title={title}
          />
          <main className="role-main-content" id="restaurant-main-content"><Outlet /></main>
        </div>
      </div>
    </RestaurantWorkspaceContext.Provider>
  );
}