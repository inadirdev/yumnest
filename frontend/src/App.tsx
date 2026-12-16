import { lazy, Suspense } from 'react';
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
const PaymentResultPage = lazy(() =>
  import('./pages/PaymentResultPage').then((module) => ({
    default: module.PaymentResultPage,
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
const RestaurantLayout = lazy(() =>
  import('./layouts/RestaurantLayout').then((module) => ({ default: module.RestaurantLayout })),
);
const RestaurantOverviewPage = lazy(() =>
  import('./pages/restaurant/RestaurantOverviewPage').then((module) => ({ default: module.RestaurantOverviewPage })),
);
const RestaurantReviewsPage = lazy(() =>
  import('./pages/restaurant/RestaurantReviewsPage').then((module) => ({ default: module.RestaurantReviewsPage })),
);
const OwnerProfilePage = lazy(() =>
  import('./pages/restaurant/OwnerProfilePage').then((module) => ({ default: module.OwnerProfilePage })),
);
const KitchenOrdersPage = lazy(() =>
  import('./pages/KitchenOrdersPage').then((module) => ({
    default: module.KitchenOrdersPage,
  })),
);
const DeliveryLayout = lazy(() =>
  import('./layouts/DeliveryLayout').then((module) => ({ default: module.DeliveryLayout })),
);
const DeliveryOverviewPage = lazy(() =>
  import('./pages/delivery/DeliveryOverviewPage').then((module) => ({ default: module.DeliveryOverviewPage })),
);
const AvailableDeliveriesPage = lazy(() =>
  import('./pages/delivery/AvailableDeliveriesPage').then((module) => ({ default: module.AvailableDeliveriesPage })),
);
const ActiveDeliveriesPage = lazy(() =>
  import('./pages/delivery/ActiveDeliveriesPage').then((module) => ({ default: module.ActiveDeliveriesPage })),
);
const DeliveryHistoryPage = lazy(() =>
  import('./pages/delivery/DeliveryHistoryPage').then((module) => ({ default: module.DeliveryHistoryPage })),
);
const RiderRatingsPage = lazy(() =>
  import('./pages/delivery/RiderRatingsPage').then((module) => ({ default: module.RiderRatingsPage })),
);
const RiderProfilePage = lazy(() =>
  import('./pages/delivery/RiderProfilePage').then((module) => ({ default: module.RiderProfilePage })),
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
const AdminLayout = lazy(() =>
  import('./layouts/AdminLayout').then((module) => ({ default: module.AdminLayout })),
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((module) => ({
    default: module.AdminOverviewPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((module) => ({
    default: module.AdminUsersPage,
  })),
);
const AdminRestaurantsPage = lazy(() =>
  import('./pages/admin/AdminRestaurantsPage').then((module) => ({
    default: module.AdminRestaurantsPage,
  })),
);
const AdminStaffPage = lazy(() =>
  import('./pages/admin/AdminStaffPage').then((module) => ({
    default: module.AdminStaffPage,
  })),
);
const AdminRidersPage = lazy(() =>
  import('./pages/admin/AdminRidersPage').then((module) => ({
    default: module.AdminRidersPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import('./pages/admin/AdminAuditLogsPage').then((module) => ({
    default: module.AdminAuditLogsPage,
  })),
);
const AdminAIEvaluationPage = lazy(() =>
  import('./pages/admin/AdminAIEvaluationPage').then((module) => ({
    default: module.AdminAIEvaluationPage,
  })),
);
const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((module) => ({
    default: module.AdminAnalyticsPage,
  })),
);
const AdminPaymentsPage = lazy(() =>
  import('./pages/admin/AdminPaymentsPage').then((module) => ({
    default: module.AdminPaymentsPage,
  })),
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
            <Suspense fallback={<div className="route-loading" role="status">Loading your workspace…</div>}>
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
                  <Route element={<PaymentResultPage />} path="/payment-result" />
                  <Route element={<OrdersPage />} path="/orders" />
                  <Route element={<ReservationsPage />} path="/reservations" />
                  <Route element={<OrderDetailsPage />} path="/orders/:id" />
                </Route>
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['RESTAURANT']} />}>
                <Route element={<RestaurantLayout />} path="/restaurant-dashboard">
                  <Route element={<RestaurantOverviewPage />} index />
                  <Route element={<RestaurantDashboardPage />} path="restaurants" />
                  <Route element={<KitchenOrdersPage />} path="orders" />
                  <Route element={<MenuManagerPage />} path="menu" />
                  <Route element={<OffersManagerPage />} path="offers" />
                  <Route element={<TablesManagerPage />} path="tables" />
                  <Route element={<RestaurantReservationsPage />} path="reservations" />
                  <Route element={<SalesPage />} path="sales" />
                  <Route element={<RestaurantReviewsPage />} path="reviews" />
                  <Route element={<OwnerProfilePage />} path="profile" />
                </Route>
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['DELIVERY']} />}>
                <Route element={<DeliveryLayout />} path="/delivery">
                  <Route element={<DeliveryOverviewPage />} index />
                  <Route element={<AvailableDeliveriesPage />} path="available" />
                  <Route element={<ActiveDeliveriesPage />} path="active" />
                  <Route element={<DeliveryHistoryPage />} path="history" />
                  <Route element={<RiderRatingsPage />} path="ratings" />
                  <Route element={<RiderProfilePage />} path="profile" />
                </Route>
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route element={<AdminLayout />} path="/admin">
                  <Route element={<AdminOverviewPage />} index />
                  <Route element={<AdminUsersPage />} path="users" />
                  <Route element={<AdminRestaurantsPage />} path="restaurants" />
                  <Route element={<AdminStaffPage />} path="staff" />
                  <Route element={<AdminRidersPage />} path="riders" />
                  <Route element={<AdminAnalyticsPage />} path="analytics" />
                  <Route element={<AdminPaymentsPage />} path="payments" />
                  <Route element={<AdminAIEvaluationPage />} path="ai-evaluation" />
                  <Route element={<AdminAuditLogsPage />} path="audit-logs" />
                </Route>
              </Route>
              <Route element={<Navigate replace to="/" />} path="*" />
            </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster closeButton position="bottom-right" richColors />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
