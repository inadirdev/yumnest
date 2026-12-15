import { lazy } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './auth/AuthProvider';
import { GuestOnlyRoute, ProtectedRoute } from './auth/routeAccess';
import { CartProvider } from './cart/CartProvider';
import { AppLayout } from './layouts/AppLayout';
import { queryClient } from './lib/queryClient';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((module) => ({ default: module.HomePage })),
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((module) => ({ default: module.AccountPage })),
);
const CartPage = lazy(() =>
  import('./pages/CartPage').then((module) => ({ default: module.CartPage })),
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((module) => ({
    default: module.CheckoutPage,
  })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })),
);
const MenuPage = lazy(() =>
  import('./pages/MenuPage').then((module) => ({ default: module.MenuPage })),
);
const OrdersPage = lazy(() =>
  import('./pages/OrdersPage').then((module) => ({
    default: module.OrdersPage,
  })),
);
const OrderDetailsPage = lazy(() =>
  import('./pages/OrderDetailsPage').then((module) => ({
    default: module.OrderDetailsPage,
  })),
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((module) => ({ default: module.RegisterPage })),
);
const RestaurantDetailPage = lazy(() =>
  import('./pages/RestaurantDetailPage').then((module) => ({
    default: module.RestaurantDetailPage,
  })),
);
const RestaurantDashboardPage = lazy(() =>
  import('./pages/RestaurantDashboardPage').then((module) => ({
    default: module.RestaurantDashboardPage,
  })),
);
const KitchenOrdersPage = lazy(() =>
  import('./pages/KitchenOrdersPage').then((module) => ({
    default: module.KitchenOrdersPage,
  })),
);
const DeliveryBoardPage = lazy(() =>
  import('./pages/DeliveryBoardPage').then((module) => ({
    default: module.DeliveryBoardPage,
  })),
);
const RestaurantsPage = lazy(() =>
  import('./pages/RestaurantsPage').then((module) => ({
    default: module.RestaurantsPage,
  })),
);
const MenuManagerPage = lazy(() =>
  import('./pages/MenuManagerPage').then((module) => ({
    default: module.MenuManagerPage,
  })),
);
const OffersManagerPage = lazy(() =>
  import('./pages/OffersManagerPage').then((module) => ({
    default: module.OffersManagerPage,
  })),
);
const TablesManagerPage = lazy(() =>
  import('./pages/TablesManagerPage').then((module) => ({
    default: module.TablesManagerPage,
  })),
);
const RestaurantReservationsPage = lazy(() =>
  import('./pages/RestaurantReservationsPage').then((module) => ({
    default: module.RestaurantReservationsPage,
  })),
);
const SalesPage = lazy(() =>
  import('./pages/SalesPage').then((module) => ({
    default: module.SalesPage,
  })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const ReservationsPage = lazy(() =>
  import('./pages/ReservationsPage').then((module) => ({
    default: module.ReservationsPage,
  })),
);
const TableOrderPage = lazy(() =>
  import('./pages/TableOrderPage').then((module) => ({
    default: module.TableOrderPage,
  })),
);

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route element={<HomePage />} index />
                <Route element={<RestaurantsPage />} path="/restaurants" />
                <Route
                  element={<RestaurantDetailPage />}
                  path="/restaurants/:id"
                />
                <Route element={<MenuPage />} path="/menu/:id" />
                <Route element={<CartPage />} path="/cart" />
                <Route element={<TableOrderPage />} path="/table/:token" />
                <Route
                  element={<ProtectedRoute allowedRoles={['RESTAURANT']} />}
                >
                  <Route
                    element={<RestaurantDashboardPage />}
                    path="/restaurant-dashboard"
                  />
                  <Route
                    element={<KitchenOrdersPage />}
                    path="/restaurant-dashboard/orders"
                  />
                  <Route
                    element={<MenuManagerPage />}
                    path="/restaurant-dashboard/menu"
                  />
                  <Route
                    element={<OffersManagerPage />}
                    path="/restaurant-dashboard/offers"
                  />
                  <Route
                    element={<TablesManagerPage />}
                    path="/restaurant-dashboard/tables"
                  />
                  <Route
                    element={<RestaurantReservationsPage />}
                    path="/restaurant-dashboard/reservations"
                  />
                  <Route
                    element={<SalesPage />}
                    path="/restaurant-dashboard/sales"
                  />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                  <Route element={<AdminPage />} path="/admin" />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['DELIVERY']} />}>
                  <Route element={<DeliveryBoardPage />} path="/delivery" />
                </Route>
                <Route element={<GuestOnlyRoute />}>
                  <Route element={<LoginPage role="CUSTOMER" />} path="/login" />
                  <Route element={<LoginPage role="RESTAURANT" />} path="/owner/login" />
                  <Route element={<LoginPage role="DELIVERY" />} path="/rider/login" />
                  <Route element={<LoginPage role="ADMIN" />} path="/admin/login" />
                  <Route element={<RegisterPage />} path="/register" />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
                  <Route element={<AccountPage />} path="/account" />
                  <Route element={<CheckoutPage />} path="/checkout" />
                  <Route element={<OrdersPage />} path="/orders" />
                  <Route element={<ReservationsPage />} path="/reservations" />
                  <Route element={<OrderDetailsPage />} path="/orders/:id" />
                </Route>
              </Route>
              <Route element={<Navigate replace to="/" />} path="*" />
            </Routes>
          </BrowserRouter>
          <Toaster closeButton position="bottom-right" richColors />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
