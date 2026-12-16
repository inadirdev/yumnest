import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { useRestaurantWorkspace } from '../contexts/RestaurantWorkspaceContext';
import { getApiErrorMessage } from '../lib/apiError';
import {
  getRestaurantReservations,
  updateReservationStatus,
} from '../services/platformService';
import './platform.css';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Waiting',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  NO_SHOW: 'No show',
};

export function RestaurantReservationsPage() {
  const queryClient = useQueryClient();
  const { restaurants, selectedRestaurantId, selectRestaurant } = useRestaurantWorkspace();
  const selectedId = selectedRestaurantId;
  const selectedName =
    restaurants.find((restaurant) => restaurant.id === selectedId)
      ?.name ?? 'your restaurant';
  const reservationsQuery = useQuery({
    queryKey: ['restaurant-reservations', selectedId],
    queryFn: () => getRestaurantReservations(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const reservations = reservationsQuery.data ?? [];

  async function setStatus(id: string, status: string) {
    if (status === 'CANCELLED' && !window.confirm('Decline this reservation request?')) return;
    setError(null);
    try {
      await updateReservationStatus(id, status);
      await queryClient.invalidateQueries({
        queryKey: ['restaurant-reservations', selectedId],
      });
    } catch (statusError) {
      setError(getApiErrorMessage(statusError, 'The reservation could not be updated.'));
    }
  }

  return (
    <OwnerWorkspace
      eyebrow="A seat at the table"
      lede="Guests ask for a table from the restaurant page. Confirm the ones you can welcome, and the guest sees the update on their account."
      title="Reservation requests"
    >
      <label className="platform-inline studio-picker">
        Restaurant
        <select
          onChange={(event) => selectRestaurant(event.target.value)}
          value={selectedId}
        >
          <option value="">Select a restaurant</option>
          {restaurants.map((restaurant) => (
            <option key={restaurant.id} value={restaurant.id}>
              {restaurant.name}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="platform-error">{error}</p>}
      {!selectedId && <div className="role-empty-state"><h3>Select one restaurant</h3><p>Choose an individual restaurant in the workspace header to review its reservations.</p></div>}
      {reservationsQuery.isError && (
        <div className="role-empty-state">
          <h3>Reservations could not be loaded</h3>
          {getApiErrorMessage(
            reservationsQuery.error,
            'Reservation requests could not be loaded.',
          )}
          <button className="role-button" onClick={() => void reservationsQuery.refetch()} type="button">Retry</button>
        </div>
      )}
      {reservationsQuery.isSuccess && reservations.length === 0 && (
        <div className="studio-empty">
          <span className="eyebrow">Quiet for now</span>
          <h2>No one has asked for a table yet.</h2>
          <p>
            When a guest requests a seat at {selectedName}, their name, time,
            and party size will appear here.
          </p>
        </div>
      )}
      <div className="platform-list">
        {reservations.map((reservation) => (
          <article className="studio-request" key={reservation.id}>
            <div>
              <span
                className={`status-pill${
                  reservation.status === 'CONFIRMED'
                    ? ' is-confirmed'
                    : reservation.status === 'PENDING'
                      ? ' is-waiting'
                      : ''
                }`}
              >
                {STATUS_LABELS[reservation.status] ?? reservation.status}
              </span>
              <h3>{reservation.customerName}</h3>
              <p className="platform-note">
                {formatWhen(reservation.reservationDate, reservation.reservationTime)}
                {' · '}
                {reservation.partySize}{' '}
                {reservation.partySize === 1 ? 'guest' : 'guests'}
                {reservation.tableLabel ? ` · ${reservation.tableLabel}` : ''}
              </p>
              {reservation.specialRequest && (
                <p className="platform-note">“{reservation.specialRequest}”</p>
              )}
            </div>
            {reservation.status === 'PENDING' && (
              <div className="studio-actions">
                <button
                  className="button button-green"
                  onClick={() => void setStatus(reservation.id, 'CONFIRMED')}
                  type="button"
                >
                  Confirm table
                </button>
                <button
                  className="button button-outline"
                  onClick={() => void setStatus(reservation.id, 'CANCELLED')}
                  type="button"
                >
                  Decline
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </OwnerWorkspace>
  );
}

function formatWhen(date: string, time: string): string {
  const parsed = new Date(`${date}T${time.slice(0, 5)}`);
  if (Number.isNaN(parsed.getTime())) {
    return `${date} ${time}`;
  }
  return parsed.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
