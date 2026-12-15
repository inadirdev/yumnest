import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyRestaurants } from '../services/restaurantManagementService';
import { createTable, getTables } from '../services/platformService';
import './platform.css';

export function TablesManagerPage() {
  const queryClient = useQueryClient();
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants'],
    queryFn: getMyRestaurants,
  });
  const [restaurantId, setRestaurantId] = useState('');
  const selectedId = restaurantId || restaurantsQuery.data?.[0]?.id || '';
  const tablesQuery = useQuery({
    queryKey: ['tables', selectedId],
    queryFn: () => getTables(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: createTable,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tables', selectedId] });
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
    try {
      await mutation.mutateAsync({ restaurantId: selectedId, label, seats });
      event.currentTarget.reset();
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'The table could not be saved.'));
    }
  }

  return (
    <OwnerWorkspace
      eyebrow="Order from the table"
      lede="Each table gets a link and a QR code. A guest who opens it orders straight from your menu."
      title="Tables and QR codes"
    >
        <div className="platform-split">
          <form className="platform-form" onSubmit={(event) => void submit(event)}>
            <label>
              Restaurant
              <select onChange={(event) => setRestaurantId(event.target.value)} value={selectedId}>
                {(restaurantsQuery.data ?? []).map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>
                ))}
              </select>
            </label>
            <label>Table name<input maxLength={40} name="label" required /></label>
            <label>Seats<input defaultValue={4} max={30} min={1} name="seats" type="number" /></label>
            {error && <p className="platform-error">{error}</p>}
            <button className="button button-green" type="submit">Add table</button>
          </form>
          {tablesQuery.isSuccess && (tablesQuery.data ?? []).length === 0 ? (
            <div className="studio-empty">
              <span className="eyebrow">No tables yet</span>
              <h2>Add the first table.</h2>
              <p>Each table gets a link guests can open to order from their seat.</p>
            </div>
          ) : (
            <div className="platform-card">
              {(tablesQuery.data ?? []).map((table) => {
                const url = `${window.location.origin}/table/${table.qrToken}`;
                return (
                  <div className="platform-row" key={table.id}>
                    <div>
                      <strong>{table.label}</strong>
                      <p className="platform-note">{table.seats} seats</p>
                      <a href={url}>{url}</a>
                    </div>
                    <img
                      alt={`QR code for ${table.label}`}
                      height={96}
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(url)}`}
                      width={96}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
    </OwnerWorkspace>
  );
}
