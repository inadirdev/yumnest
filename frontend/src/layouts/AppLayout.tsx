import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { useOrderLiveUpdates } from '../hooks/useOrderLiveUpdates';

export function AppLayout() {
  useOrderLiveUpdates();
  return (
    <div className="app-shell">
      <Navbar />
      <main>
        <Suspense
          fallback={
            <div className="route-loading" role="status">
              One moment, setting the table...
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
