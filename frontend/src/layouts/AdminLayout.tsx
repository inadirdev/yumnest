import { Suspense, useCallback, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AdminHeader } from '../components/admin/AdminHeader';
import { AdminSearchContext } from '../components/admin/AdminSearchContext';
import { AdminSidebar } from '../components/admin/AdminSidebar';
import '../styles/admin.css';

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const { pathname } = useLocation();
  const updateSearchTerm = useCallback((value: string) => {
    setSearchTerm(value);
    setPage(1);
  }, []);
  const searchValue = useMemo(
    () => ({ searchTerm, setSearchTerm: updateSearchTerm, page, setPage }),
    [page, searchTerm, updateSearchTerm],
  );

  return (
    <AdminSearchContext.Provider value={searchValue}>
      <div className={`admin-workspace${collapsed ? ' admin-workspace--collapsed' : ''}`}>
        {mobileOpen && (
          <button
            aria-label="Close navigation"
            className="admin-mobile-scrim"
            onClick={() => setMobileOpen(false)}
            type="button"
          />
        )}
        <AdminSidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />
        <div className="admin-main-column">
          <AdminHeader
            collapsed={collapsed}
            onToggleSidebar={() => {
              if (window.matchMedia('(max-width: 900px)').matches) {
                setMobileOpen((open) => !open);
              } else {
                setCollapsed((value) => !value);
              }
            }}
          />
          <main className="admin-main-content" id="admin-main-content">
            <Suspense
              fallback={
                <div className="admin-page-loading" role="status">
                  Loading administration workspace…
                </div>
              }
            >
              <Outlet key={pathname} />
            </Suspense>
          </main>
        </div>
      </div>
    </AdminSearchContext.Provider>
  );
}