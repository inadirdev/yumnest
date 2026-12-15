import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { OwnerWorkspace } from '../components/OwnerWorkspace';
import { getApiErrorMessage } from '../lib/apiError';
import { getMyRestaurants } from '../services/restaurantManagementService';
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
  const restaurantsQuery = useQuery({
    queryKey: ['my-restaurants'],
    queryFn: getMyRestaurants,
  });
  const [restaurantId, setRestaurantId] = useState('');
  const selectedId = restaurantId || restaurantsQuery.data?.[0]?.id || '';
  const selectedName =
    restaurantsQuery.data?.find((restaurant) => restaurant.id === selectedId)
      ?.name ?? 'your restaurant';
  const reservationsQuery = useQuery({
    queryKey: ['restaurant-reservations', selectedId],
    queryFn: () => getRestaurantReservations(selectedId),
    enabled: Boolean(selectedId),
  });
  const [error, setError] = useState<string | null>(null);
  const reservations = reservationsQuery.data ?? [];

  async function setStatus(id: string, status: string) {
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
          onChange={(event) => setRestaurantId(event.target.value)}
          value={selectedId}
        >
          {(restaurantsQuery.data ?? []).map((restaurant) => (
            <option key={restaurant.id} value={restaurant.id}>
              {restaurant.name}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="platform-error">{error}</p>}
      {reservationsQuery.isError && (
        <p className="platform-error">
          {getApiErrorMessage(
            reservationsQuery.error,
            'Reservation requests could not be loaded.',
          )}
        </p>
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
