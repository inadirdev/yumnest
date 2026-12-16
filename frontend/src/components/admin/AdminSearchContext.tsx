import { createContext, useContext } from 'react';

export interface AdminSearchContextValue {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  page: number;
  setPage: (page: number) => void;
}

export const AdminSearchContext = createContext<AdminSearchContextValue | null>(null);

export function useAdminSearch() {
  const context = useContext(AdminSearchContext);
  if (!context) throw new Error('useAdminSearch must be used within AdminLayout');
  return context;
}