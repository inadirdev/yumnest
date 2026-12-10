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
const RestaurantsPage = lazy(() =>
  import('./pages/RestaurantsPage').then((module) => ({
    default: module.RestaurantsPage,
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
                <Route
                  element={<ProtectedRoute allowedRoles={['RESTAURANT']} />}
                >
                  <Route
                    element={<RestaurantDashboardPage />}
                    path="/restaurant-dashboard"
                  />
                </Route>
                <Route element={<GuestOnlyRoute />}>
                  <Route element={<LoginPage />} path="/login" />
                  <Route element={<RegisterPage />} path="/register" />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
                  <Route element={<AccountPage />} path="/account" />
                  <Route element={<CheckoutPage />} path="/checkout" />
                  <Route element={<OrdersPage />} path="/orders" />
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
