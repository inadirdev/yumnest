import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { TableQrCard } from '../components/restaurant/TableQrCard';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import { createTable, getTables } from '../services/platformService';
import './platform.css';

export function TablesManagerPage() {
  const queryClient = useQueryClient();
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  const selectedId = selectedRestaurantId;
  const [search, setSearch] = useState('');
  const tablesQuery = useQuery({
    queryKey: ['tables', selectedId],
    queryFn: () => getTables(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const mutation = useMutation({
    mutationFn: createTable,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tables', selectedId] });
      setCreated(true);
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const label = String(form.get('label') ?? '').trim();
    const seats = Number(form.get('seats'));
    if (!label || label.length > 40) {
      setError('Enter a table name up to 40 characters.');
      return;
    }
    if (!Number.isInteger(seats) || seats < 1 || seats > 30) {
      setError('Seats must be a whole number from 1 to 30.');
      return;
    }
    setError(null);
    setCreated(false);
    try {
      await mutation.mutateAsync({ restaurantId: selectedId, label, seats });
      event.currentTarget.reset();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The table could not be saved.'));
    }
  }

  const tables = useMemo(() => (tablesQuery.data ?? []).filter((table) =>
    `${table.label} ${table.restaurantName}`.toLowerCase().includes(search.trim().toLowerCase()),
  ), [search, tablesQuery.data]);
  const customerAppUrl = import.meta.env.VITE_APP_URL?.trim() || window.location.origin;

  return (
    <OwnerWorkspace
      eyebrow="Order from the table"
      lede="Each table gets a link and a QR code. A guest who opens it orders straight from your menu."
      title="Tables and QR codes"
    >
        <div className="table-manager-layout">
          <form className="platform-form table-create-form" onSubmit={(event) => void submit(event)}>
            <label>
              Restaurant
              <select onChange={(event) => selectRestaurant(event.target.value)} value={selectedId}>
                <option value="">Select a restaurant</option>
                {restaurants.map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
                ))}
              </select>
            </label>
            <label>Table name<input maxLength={40} name="label" required /></label>
            <label>Seats<input defaultValue={4} max={30} min={1} name="seats" type="number" /></label>
            {error && <p className="platform-error">{error}</p>}
            {created && <p className="platform-success" role="status">Table created. Its QR code is ready below.</p>}
            <button className="button button-green" disabled={!selectedId || mutation.isPending} type="submit">Add table</button>
          </form>
          <section className="table-manager-records">
            <div className="role-panel-heading"><div><h3>Restaurant tables</h3><p>QR codes are generated in this browser; table tokens are not sent to an external QR service.</p></div><button className="role-button" disabled={!selectedId || tablesQuery.isFetching} onClick={() => void tablesQuery.refetch()} type="button">Refresh</button></div>
            {!selectedId && <div className="role-empty-state"><h3>Select one restaurant</h3><p>Choose an individual restaurant in the workspace header before viewing or creating its tables.</p></div>}
            {tablesQuery.isLoading && <div aria-label="Loading tables" className="role-loading-line" />}
            {tablesQuery.isError && <div className="role-empty-state"><h3>Tables could not be loaded</h3><p>{getApiErrorMessage(tablesQuery.error, 'Try again.')}</p><button className="role-button" onClick={() => void tablesQuery.refetch()} type="button">Retry</button></div>}
            {tablesQuery.isSuccess && !tablesQuery.data.length && <div className="role-empty-state"><h3>No tables yet</h3><p>Create a table to generate its ordering link and QR card.</p></div>}
            {tablesQuery.isSuccess && tablesQuery.data.length > 0 && <>
              <input aria-label="Search tables" className="table-search" onChange={(event) => setSearch(event.target.value)} placeholder="Search table label" value={search} />
              {tables.length ? <div className="table-qr-grid">{tables.map((table) => <TableQrCard appUrl={customerAppUrl} key={table.id} table={table} />)}</div> : <div className="role-empty-state"><h3>No matching tables</h3><p>Try a different table name.</p></div>}
            </>}
          </section>
        </div>
    </OwnerWorkspace>
  );
}
